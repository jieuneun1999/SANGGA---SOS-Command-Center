import { describe, expect, it, vi } from 'vitest';

import {
  CLAIM_CANDIDATE_IDS_SQL,
  COMPLETE_WORK_ITEM_SQL,
  ENQUEUE_WORK_ITEM_SQL,
  LOCK_CLAIMABLE_WORK_ITEM_SQL,
  OracleIntelligenceRepository,
  POINT_EVACUATION_SQL,
  POINT_HOSPITAL_CANDIDATES_SQL,
  POINT_SUITABLE_TEAMS_SQL,
  REPORT_FACT_BY_ID_SQL,
  SEARCH_KNOWLEDGE_VECTORS_SQL,
} from './oracle-intelligence.repository.js';
import type { SpatialService } from '../spatial/spatial.service.js';
import type { CompleteAssessmentInput } from './intelligence.types.js';

type Row = Record<string, unknown>;
type ExecuteFn = (
  sql: string,
  binds: Record<string, unknown> | readonly unknown[],
  options?: { outFormat?: number },
) => Promise<{ rows?: Row[]; rowsAffected?: number }>;

function makePoolAndTx(execute: ExecuteFn) {
  const connection = {
    execute,
    commit: vi.fn().mockResolvedValue(undefined),
    rollback: vi.fn().mockResolvedValue(undefined),
    close: vi.fn().mockResolvedValue(undefined),
  };
  const pool = {
    getConnection: vi.fn().mockResolvedValue(connection),
  };
  const transactions = {
    runInTransaction: vi.fn(
      async (
        _ctx: unknown,
        work: (conn: typeof connection) => Promise<unknown>,
      ) => work(connection),
    ),
  };
  return { connection, pool, transactions };
}

function makeSpatialStub(overrides: Partial<SpatialService> = {}): SpatialService {
  return {
    resolveBarangay: vi.fn().mockResolvedValue({
      matchStatus: 'NO_BOUNDARY_DATA',
      barangayId: null,
      barangayDisplayName: null,
      districtNo: null,
    }),
    nearbyReports: vi.fn().mockResolvedValue([]),
    nearbyIncidents: vi.fn().mockResolvedValue([]),
    suitableTeams: vi.fn().mockResolvedValue([]),
    nearbyHospitals: vi.fn().mockResolvedValue([]),
    suitableEvacuationCenters: vi.fn().mockResolvedValue([]),
    ...overrides,
  } as unknown as SpatialService;
}

describe('OracleIntelligenceRepository', () => {
  it('enforces Oracle Vector SQL, FOR UPDATE SKIP LOCKED, and zero citizen PII contracts', () => {
    expect(ENQUEUE_WORK_ITEM_SQL).toContain('MERGE INTO RESQCITY_APP.INTELLIGENCE_WORK_ITEMS');
    expect(LOCK_CLAIMABLE_WORK_ITEM_SQL).toContain('FOR UPDATE SKIP LOCKED');
    expect(CLAIM_CANDIDATE_IDS_SQL).toContain("STATUS_CODE = 'PENDING'");
    expect(CLAIM_CANDIDATE_IDS_SQL).toContain("STATUS_CODE = 'RETRYABLE'");
    expect(CLAIM_CANDIDATE_IDS_SQL).toContain("STATUS_CODE = 'PROCESSING'");

    expect(SEARCH_KNOWLEDGE_VECTORS_SQL).toContain('VECTOR_DISTANCE(');
    expect(SEARCH_KNOWLEDGE_VECTORS_SQL).toContain(
      'TO_VECTOR(:queryVector, :dimensions, FLOAT32)',
    );
    expect(SEARCH_KNOWLEDGE_VECTORS_SQL).toContain('COSINE');
    expect(SEARCH_KNOWLEDGE_VECTORS_SQL).toContain(
      'c.EMBEDDING_DIMENSIONS = :dimensions',
    );
    expect(SEARCH_KNOWLEDGE_VECTORS_SQL).toContain("d.IS_ACTIVE = 'Y'");
    expect(SEARCH_KNOWLEDGE_VECTORS_SQL).toContain('FETCH FIRST :topK ROWS ONLY');
    expect(SEARCH_KNOWLEDGE_VECTORS_SQL).not.toMatch(/\bLIKE\b/i);

    expect(REPORT_FACT_BY_ID_SQL).not.toMatch(
      /CITIZENS|USERS|CONTACT_NUMBER|PASSWORD_HASH/i,
    );
    expect(POINT_SUITABLE_TEAMS_SQL).toContain('SDO_NN');
    expect(POINT_HOSPITAL_CANDIDATES_SQL).toContain('SDO_NN');
    expect(POINT_EVACUATION_SQL).toContain('SDO_NN');
  });

  it('atomically claims the next claimable work item or returns null when queue is empty', async () => {
    const claimedRow = {
      workItemId: 41,
      workKey: 'sos-assess:101',
      sosReportId: 101,
      statusCode: 'PROCESSING',
      attemptCount: 1,
      maxAttempts: 5,
      leaseOwner: 'n8n-sangga-worker',
      leaseExpiresAt: new Date('2026-12-02T06:30:00Z'),
      nextRetryAt: null,
      lastError: null,
      correlationId: 'corr-1',
      completedAt: null,
      createdAt: new Date('2026-12-02T06:20:00Z'),
      updatedAt: new Date('2026-12-02T06:20:05Z'),
    };

    const execute = vi
      .fn<ExecuteFn>()
      .mockResolvedValueOnce({ rows: [{ workItemId: 41 }] })
      .mockResolvedValueOnce({ rows: [claimedRow] })
      .mockResolvedValueOnce({ rowsAffected: 1 })
      .mockResolvedValueOnce({ rows: [claimedRow] });

    const { pool, transactions } = makePoolAndTx(execute);
    const repo = new OracleIntelligenceRepository(
      pool as never,
      transactions as never,
      makeSpatialStub(),
    );

    const item = await repo.claimNextWorkItem('n8n-sangga-worker', 120);
    expect(item?.workItemId).toBe(41);
    expect(item?.statusCode).toBe('PROCESSING');

    execute.mockResolvedValueOnce({ rows: [] });
    await expect(
      repo.claimNextWorkItem('n8n-sangga-worker', 120),
    ).resolves.toBeNull();
  });

  it('deduplicates completeAssessment when the work item is already COMPLETED', async () => {
    const completedWorkRow = {
      workItemId: 41,
      workKey: 'sos-assess:101',
      sosReportId: 101,
      statusCode: 'COMPLETED',
      attemptCount: 1,
      maxAttempts: 5,
      leaseOwner: null,
      leaseExpiresAt: null,
      nextRetryAt: null,
      lastError: null,
      correlationId: 'corr-1',
      completedAt: new Date('2026-12-02T06:21:00Z'),
      createdAt: new Date('2026-12-02T06:20:00Z'),
      updatedAt: new Date('2026-12-02T06:21:00Z'),
    };
    const existingAssessmentRow = {
      assessmentId: 9,
      workItemId: 41,
      sosReportId: 101,
      assessmentStatus: 'AVAILABLE',
      ruleVersion: 'sangga-verify-v1.0.0',
      verificationJson: JSON.stringify({ verificationState: 'CORROBORATED' }),
      externalEvidenceJson: JSON.stringify({ status: 'AVAILABLE' }),
      spatialContextJson: JSON.stringify({ queryMode: 'REPORT_COORDINATES_SPATIAL' }),
      ragCitationsJson: JSON.stringify([]),
      aiAssessmentJson: JSON.stringify({ status: 'AVAILABLE' }),
      limitationsJson: JSON.stringify([]),
      modelProvider: 'google-gemini',
      modelName: 'gemini-2.5-flash',
      assessedAt: new Date('2026-12-02T06:21:00Z'),
      createdAt: new Date('2026-12-02T06:21:00Z'),
      updatedAt: new Date('2026-12-02T06:21:00Z'),
    };

    const execute = vi
      .fn<ExecuteFn>()
      .mockResolvedValueOnce({ rows: [completedWorkRow] })
      .mockResolvedValueOnce({ rows: [existingAssessmentRow] });

    const { pool, transactions } = makePoolAndTx(execute);
    const repo = new OracleIntelligenceRepository(
      pool as never,
      transactions as never,
      makeSpatialStub(),
    );

    const result = await repo.completeAssessment(41, {
      assessmentStatus: 'AVAILABLE',
      ruleVersion: 'sangga-verify-v1.0.0',
      verification: {} as CompleteAssessmentInput['verification'],
      externalEvidence: {} as CompleteAssessmentInput['externalEvidence'],
      spatialContext: {} as CompleteAssessmentInput['spatialContext'],
      ragCitations: [],
      aiAssessment: {} as CompleteAssessmentInput['aiAssessment'],
      limitations: [],
      modelProvider: 'google-gemini',
      modelName: 'gemini-2.5-flash',
      assessedAt: '2026-12-02T06:21:00.000Z',
    });

    expect(result.deduplicated).toBe(true);
    expect(result.assessment.assessmentId).toBe(9);
    expect(execute).toHaveBeenCalledTimes(2);
    expect(
      execute.mock.calls.some(([sql]) => sql === COMPLETE_WORK_ITEM_SQL),
    ).toBe(false);
  });

  it('reads CLOB LOBs and returns native cosine vector citations without falling back to keyword search', async () => {
    const execute = vi
      .fn<ExecuteFn>()
      .mockResolvedValueOnce({
        rows: [{ embeddedCount: 24, storedDimensions: 4 }],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            chunkId: 100,
            chunkKey: 'SOP-QC-MED-01#1',
            chunkIndex: 0,
            chunkText: {
              getData: async () => 'Prioritize ABC stabilization before transport.',
            },
            embeddingDimensions: 4,
            embeddingModel: 'nvidia/nemotron-3.5-embed-8b',
            documentId: 1,
            documentKey: 'SOP-QC-MED-01',
            title: 'Medical Triage SOP',
            categoryCode: 'MEDICAL',
            sourceName: 'QCDRRMO',
            sourceUrl: 'https://quezoncity.gov.ph/',
            versionTag: '1.0.0',
            distance: 0.08,
          },
        ],
      });

    const { pool, transactions, connection } = makePoolAndTx(execute);
    const repo = new OracleIntelligenceRepository(
      pool as never,
      transactions as never,
      makeSpatialStub(),
    );

    const result = await repo.searchKnowledgeVectors(
      [0.1, 0.2, 0.3, 0.4],
      4,
      'MEDICAL',
      5,
    );

    expect(result.embeddedChunkCount).toBe(24);
    expect(result.citations).toHaveLength(1);
    expect(result.citations[0]?.chunkText).toBe(
      'Prioritize ABC stabilization before transport.',
    );
    expect(result.citations[0]?.similarityScore).toBeCloseTo(0.92, 5);
    expect(connection.close).toHaveBeenCalledOnce();
  });

  it('transitions failed work items to RETRYABLE or FAILED without mutating SOS_REPORTS', async () => {
    const processingRow = {
      workItemId: 41,
      workKey: 'sos-assess:101',
      sosReportId: 101,
      statusCode: 'PROCESSING',
      attemptCount: 1,
      maxAttempts: 5,
      leaseOwner: 'n8n-worker',
      leaseExpiresAt: new Date('2026-12-02T06:25:00Z'),
      nextRetryAt: null,
      lastError: null,
      correlationId: 'corr-1',
      completedAt: null,
      createdAt: new Date('2026-12-02T06:20:00Z'),
      updatedAt: new Date('2026-12-02T06:20:00Z'),
    };
    const retryableRow = {
      ...processingRow,
      statusCode: 'RETRYABLE',
      leaseOwner: null,
      leaseExpiresAt: null,
      nextRetryAt: new Date('2026-12-02T06:20:15Z'),
      lastError: 'Upstream timeout',
    };

    const execute = vi
      .fn<ExecuteFn>()
      .mockResolvedValueOnce({ rows: [processingRow] })
      .mockResolvedValueOnce({ rowsAffected: 1 })
      .mockResolvedValueOnce({ rows: [retryableRow] });

    const { pool, transactions } = makePoolAndTx(execute);
    const repo = new OracleIntelligenceRepository(
      pool as never,
      transactions as never,
      makeSpatialStub(),
    );

    const updated = await repo.failWorkItem(41, 'Upstream timeout', true);
    expect(updated.statusCode).toBe('RETRYABLE');
    expect(updated.lastError).toBe('Upstream timeout');
    for (const [sql] of execute.mock.calls) {
      expect(sql).not.toMatch(/\bUPDATE\s+RESQCITY_APP\.SOS_REPORTS\b/i);
      expect(sql).not.toMatch(/\bDELETE\s+FROM\s+RESQCITY_APP\.SOS_REPORTS\b/i);
    }
  });
});
