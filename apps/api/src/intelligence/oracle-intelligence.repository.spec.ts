import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import {
  ACTIVE_KNOWLEDGE_CHUNK_MODELS_SQL,
  CLAIM_CANDIDATE_IDS_SQL,
  CLAIM_SPECIFIC_UPDATE_SQL,
  CLAIM_UPDATE_SQL,
  COMPLETE_WORK_ITEM_SQL,
  COMPLETE_WORK_ITEM_WITH_LEASE_SQL,
  ENQUEUE_WORK_ITEM_SQL,
  FAIL_WORK_ITEM_RETRYABLE_WITH_LEASE_SQL,
  LOCK_CLAIMABLE_WORK_ITEM_SQL,
  OracleIntelligenceRepository,
  POINT_EVACUATION_SQL,
  POINT_HOSPITAL_CANDIDATES_SQL,
  POINT_SUITABLE_TEAMS_SQL,
  RENEW_WORK_ITEM_LEASE_SQL,
  REPORT_FACT_BY_ID_SQL,
  SEARCH_KNOWLEDGE_VECTORS_SQL,
} from './oracle-intelligence.repository.js';
import type { SpatialService } from '../spatial/spatial.service.js';
import type { CompleteAssessmentInput, UpsertKnowledgeChunkInput } from './intelligence.types.js';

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
    expect(SEARCH_KNOWLEDGE_VECTORS_SQL).toContain(
      '(:embeddingModel IS NULL OR c.EMBEDDING_MODEL = :embeddingModel)',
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

  it('atomically claims the next claimable work item with a leaseToken or returns null when queue is empty', async () => {
    const claimedRow = {
      workItemId: 41,
      workKey: 'sos-assess:101',
      sosReportId: 101,
      statusCode: 'PROCESSING',
      attemptCount: 1,
      maxAttempts: 5,
      leaseToken: '11111111-1111-4111-8111-111111111111',
      leaseOwner: 'n8n-sangga-worker',
      leaseExpiresAt: new Date(Date.now() + 120_000),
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
    expect(item?.leaseToken).toBe('11111111-1111-4111-8111-111111111111');
    const claimCall = execute.mock.calls.find(([sql]) => sql === CLAIM_UPDATE_SQL);
    expect(claimCall?.[1]).toMatchObject({
      workItemId: 41,
      leaseOwner: 'n8n-sangga-worker',
      leaseSeconds: 120,
    });
    expect(typeof (claimCall?.[1] as Record<string, unknown>)?.leaseToken).toBe('string');

    execute.mockResolvedValueOnce({ rows: [] });
    await expect(
      repo.claimNextWorkItem('n8n-sangga-worker', 120),
    ).resolves.toBeNull();
  });

  it('skips locked/active candidates in claimNextWorkItem and rejects active leases in claimSpecificWorkItem', async () => {
    const futureExpiry = new Date(Date.now() + 120_000);
    const secondClaimed = {
      workItemId: 42,
      workKey: 'sos-assess:102',
      sosReportId: 102,
      statusCode: 'PROCESSING',
      attemptCount: 1,
      maxAttempts: 5,
      leaseToken: '22222222-2222-4222-8222-222222222222',
      leaseOwner: 'worker-b',
      leaseExpiresAt: futureExpiry,
      nextRetryAt: null,
      lastError: null,
      correlationId: null,
      completedAt: null,
      createdAt: new Date('2026-12-08T06:20:00Z'),
      updatedAt: new Date('2026-12-08T06:20:05Z'),
    };

    const execute = vi
      .fn<ExecuteFn>()
      // worker-b sees 41 & 42, 41 is SKIP LOCKED (empty), 42 succeeds
      .mockResolvedValueOnce({ rows: [{ workItemId: 41 }, { workItemId: 42 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [secondClaimed] })
      .mockResolvedValueOnce({ rowsAffected: 1 })
      .mockResolvedValueOnce({ rows: [secondClaimed] });

    const { pool, transactions } = makePoolAndTx(execute);
    const repo = new OracleIntelligenceRepository(
      pool as never,
      transactions as never,
      makeSpatialStub(),
    );

    const claimed = await repo.claimNextWorkItem('worker-b', 120);
    expect(claimed?.workItemId).toBe(42);

    // claimSpecificWorkItem returns null when row has an active PROCESSING lease
    execute.mockResolvedValueOnce({
      rows: [{ ...secondClaimed, leaseExpired: 0 }],
    });
    await expect(
      repo.claimSpecificWorkItem(42, 'api-direct-fallback', 120),
    ).resolves.toBeNull();

    // claimSpecificWorkItem reclaims when PROCESSING lease has expired (crash recovery)
    const reclaimedRow = {
      ...secondClaimed,
      attemptCount: 2,
      leaseToken: 'new-reclaimed-token',
      leaseOwner: 'api-direct-fallback',
    };
    execute
      .mockResolvedValueOnce({
        rows: [
          {
            ...secondClaimed,
            leaseExpiresAt: new Date(Date.now() - 30_000),
            leaseExpired: 1,
          },
        ],
      })
      .mockResolvedValueOnce({ rowsAffected: 1 })
      .mockResolvedValueOnce({ rows: [reclaimedRow] });

    const reclaimed = await repo.claimSpecificWorkItem(
      42,
      'api-direct-fallback',
      120,
    );
    expect(reclaimed?.attemptCount).toBe(2);
    expect(
      execute.mock.calls.some(([sql]) => sql === CLAIM_SPECIFIC_UPDATE_SQL),
    ).toBe(true);
  });

  it('renews active leases, verifies active leases, and rejects expired or mismatched leases', async () => {
    const activeRow = {
      workItemId: 41,
      workKey: 'sos-assess:101',
      sosReportId: 101,
      statusCode: 'PROCESSING',
      attemptCount: 1,
      maxAttempts: 5,
      leaseToken: 'lease-tok-1',
      leaseOwner: 'n8n-worker',
      leaseExpiresAt: new Date(Date.now() + 60_000),
      leaseExpired: 0,
      nextRetryAt: null,
      lastError: null,
      correlationId: 'corr-1',
      completedAt: null,
      createdAt: new Date('2026-12-08T06:20:00Z'),
      updatedAt: new Date('2026-12-08T06:20:05Z'),
    };
    const renewedRow = {
      ...activeRow,
      leaseExpiresAt: new Date(Date.now() + 180_000),
    };

    const execute = vi
      .fn<ExecuteFn>()
      // renewWorkItemLease active success
      .mockResolvedValueOnce({ rows: [activeRow] })
      .mockResolvedValueOnce({ rowsAffected: 1 })
      .mockResolvedValueOnce({ rows: [renewedRow] })
      // renewWorkItemLease missing work item
      .mockResolvedValueOnce({ rows: [] })
      // renewWorkItemLease expired lease
      .mockResolvedValueOnce({
        rows: [
          {
            ...activeRow,
            leaseExpiresAt: new Date(Date.now() - 5_000),
            leaseExpired: 1,
          },
        ],
      })
      // renewWorkItemLease token mismatch
      .mockResolvedValueOnce({ rows: [activeRow] })
      // verifyActiveLease success
      .mockResolvedValueOnce({ rows: [activeRow] })
      // verifyActiveLease attemptCount mismatch (superseded worker)
      .mockResolvedValueOnce({ rows: [{ ...activeRow, attemptCount: 2 }] });

    const { pool, transactions } = makePoolAndTx(execute);
    const repo = new OracleIntelligenceRepository(
      pool as never,
      transactions as never,
      makeSpatialStub(),
    );

    const renewed = await repo.renewWorkItemLease(41, 'lease-tok-1', 180);
    expect(renewed.leaseToken).toBe('lease-tok-1');
    expect(
      execute.mock.calls.some(([sql]) => sql === RENEW_WORK_ITEM_LEASE_SQL),
    ).toBe(true);

    await expect(
      repo.renewWorkItemLease(999, 'lease-tok-1', 120),
    ).rejects.toThrow(NotFoundException);

    await expect(
      repo.renewWorkItemLease(41, 'lease-tok-1', 120),
    ).rejects.toThrow(ConflictException);

    await expect(
      repo.renewWorkItemLease(41, 'wrong-token', 120),
    ).rejects.toThrow(ConflictException);

    const verified = await repo.verifyActiveLease(41, 'lease-tok-1', 1);
    expect(verified.attemptCount).toBe(1);

    await expect(
      repo.verifyActiveLease(41, 'lease-tok-1', 1),
    ).rejects.toThrow(ConflictException);
  });

  it('deduplicates completeAssessment for matching attempt, rejects stale completions with 409, and clears leaseToken on completion', async () => {
    const completedWorkRow = {
      workItemId: 41,
      workKey: 'sos-assess:101',
      sosReportId: 101,
      statusCode: 'COMPLETED',
      attemptCount: 2,
      maxAttempts: 5,
      leaseToken: null,
      leaseOwner: null,
      leaseExpiresAt: null,
      nextRetryAt: null,
      lastError: null,
      correlationId: 'corr-1',
      completedAt: new Date('2026-12-08T06:21:00Z'),
      createdAt: new Date('2026-12-08T06:20:00Z'),
      updatedAt: new Date('2026-12-08T06:21:00Z'),
    };
    const existingAssessmentRow = {
      assessmentId: 9,
      workItemId: 41,
      sosReportId: 101,
      assessmentStatus: 'AVAILABLE',
      ruleVersion: 'sangga-verify-v2.0.0',
      verificationJson: JSON.stringify({ verificationState: 'CORROBORATED' }),
      externalEvidenceJson: JSON.stringify({ status: 'AVAILABLE' }),
      spatialContextJson: JSON.stringify({ queryMode: 'REPORT_COORDINATES_SPATIAL' }),
      ragCitationsJson: JSON.stringify([]),
      aiAssessmentJson: JSON.stringify({ status: 'AVAILABLE' }),
      limitationsJson: JSON.stringify([]),
      modelProvider: 'openrouter',
      modelName: 'deepseek/deepseek-v4.1-flash',
      assessedAt: new Date('2026-12-08T06:21:00Z'),
      createdAt: new Date('2026-12-08T06:21:00Z'),
      updatedAt: new Date('2026-12-08T06:21:00Z'),
    };

    const sampleInput: CompleteAssessmentInput = {
      assessmentStatus: 'AVAILABLE',
      ruleVersion: 'sangga-verify-v2.0.0',
      verification: {} as CompleteAssessmentInput['verification'],
      externalEvidence: {} as CompleteAssessmentInput['externalEvidence'],
      spatialContext: {} as CompleteAssessmentInput['spatialContext'],
      ragCitations: [],
      aiAssessment: {} as CompleteAssessmentInput['aiAssessment'],
      limitations: [],
      modelProvider: 'openrouter',
      modelName: 'deepseek/deepseek-v4.1-flash',
      assessedAt: '2026-12-08T06:21:00.000Z',
    };

    const execute = vi
      .fn<ExecuteFn>()
      // 1. Legacy idempotent call without lease
      .mockResolvedValueOnce({ rows: [completedWorkRow] })
      .mockResolvedValueOnce({ rows: [existingAssessmentRow] })
      // 2. Duplicate retry from winning attemptCount=2
      .mockResolvedValueOnce({ rows: [completedWorkRow] })
      .mockResolvedValueOnce({ rows: [existingAssessmentRow] })
      // 3. Stale completion from superseded attemptCount=1 after attemptCount=2 completed
      .mockResolvedValueOnce({ rows: [completedWorkRow] })
      .mockResolvedValueOnce({ rows: [existingAssessmentRow] })
      // 4. Stale completion against active PROCESSING with different leaseToken
      .mockResolvedValueOnce({
        rows: [
          {
            ...completedWorkRow,
            statusCode: 'PROCESSING',
            leaseToken: 'winner-token',
            leaseExpiresAt: new Date(Date.now() + 60_000),
            leaseExpired: 0,
          },
        ],
      })
      // 5. Successful leased completion clears LEASE_TOKEN
      .mockResolvedValueOnce({
        rows: [
          {
            ...completedWorkRow,
            statusCode: 'PROCESSING',
            leaseToken: 'winner-token',
            leaseExpiresAt: new Date(Date.now() + 60_000),
            leaseExpired: 0,
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rowsAffected: 1 })
      .mockResolvedValueOnce({ rowsAffected: 1 })
      .mockResolvedValueOnce({ rows: [existingAssessmentRow] })
      .mockResolvedValueOnce({ rows: [completedWorkRow] });

    const { pool, transactions } = makePoolAndTx(execute);
    const repo = new OracleIntelligenceRepository(
      pool as never,
      transactions as never,
      makeSpatialStub(),
    );

    const legacyResult = await repo.completeAssessment(41, sampleInput);
    expect(legacyResult.deduplicated).toBe(true);
    expect(legacyResult.assessment.assessmentId).toBe(9);
    expect(
      execute.mock.calls.some(([sql]) => sql === COMPLETE_WORK_ITEM_SQL),
    ).toBe(false);

    const idempotentRetry = await repo.completeAssessment(41, sampleInput, {
      leaseToken: 'winner-token',
      attemptCount: 2,
    });
    expect(idempotentRetry.deduplicated).toBe(true);

    await expect(
      repo.completeAssessment(41, sampleInput, {
        leaseToken: 'stale-token',
        attemptCount: 1,
      }),
    ).rejects.toThrow(ConflictException);

    await expect(
      repo.completeAssessment(41, sampleInput, {
        leaseToken: 'stale-token',
        attemptCount: 1,
      }),
    ).rejects.toThrow(ConflictException);

    const leasedComplete = await repo.completeAssessment(41, sampleInput, {
      leaseToken: 'winner-token',
      attemptCount: 2,
    });
    expect(leasedComplete.deduplicated).toBe(false);
    expect(leasedComplete.workItem.leaseToken).toBeNull();
    expect(
      execute.mock.calls.some(([sql]) => sql === COMPLETE_WORK_ITEM_WITH_LEASE_SQL),
    ).toBe(true);
  });

  it('filters weak RAG matches (> 0.65), rejects mismatched embedding models, and enforces homogeneous upsert corpus', async () => {
    const execute = vi
      .fn<ExecuteFn>()
      // 1. Model matches, 1 strong + 1 moderate + 1 weak (>0.65 dropped)
      .mockResolvedValueOnce({
        rows: [
          {
            embeddedCount: 24,
            storedDimensions: 4,
            embeddingModel: 'nvidia/nemotron-3.5-embed-8b',
          },
        ],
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
            sourceName: 'QCDRRMO (Academic Adaptation)',
            sourceUrl: 'https://quezoncity.gov.ph/',
            versionTag: '1.0.0',
            distance: 0.08,
          },
          {
            chunkId: 101,
            chunkKey: 'SOP-QC-MED-01#2',
            chunkIndex: 1,
            chunkText: 'Distant unrelated chunk',
            embeddingDimensions: 4,
            embeddingModel: 'nvidia/nemotron-3.5-embed-8b',
            documentId: 1,
            documentKey: 'SOP-QC-MED-01',
            title: 'Medical Triage SOP',
            categoryCode: 'MEDICAL',
            sourceName: 'QCDRRMO',
            sourceUrl: null,
            versionTag: '1.0.0',
            distance: 0.72,
          },
        ],
      })
      // 2. Model mismatch short-circuits without running VECTOR_DISTANCE
      .mockResolvedValueOnce({
        rows: [
          {
            embeddedCount: 24,
            storedDimensions: 4,
            embeddingModel: 'nvidia/nemotron-3.5-embed-8b',
          },
        ],
      })
      // 3. upsertKnowledgeChunks rejects partial upsert mixing another model
      .mockResolvedValueOnce({
        rows: [
          {
            chunkKey: 'OTHER-DOC#1',
            embeddingModel: 'nvidia/nemotron-3.5-embed-8b',
            embeddingDimensions: 2048,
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
      'nvidia/nemotron-3.5-embed-8b',
      'MEDICAL',
      5,
    );

    expect(result.embeddedChunkCount).toBe(24);
    expect(result.storedModels).toEqual(['nvidia/nemotron-3.5-embed-8b']);
    expect(result.droppedWeakCount).toBe(1);
    expect(result.citations).toHaveLength(1);
    expect(result.citations[0]?.chunkText).toBe(
      'Prioritize ABC stabilization before transport.',
    );
    expect(result.citations[0]?.similarityScore).toBeCloseTo(0.92, 5);
    expect(result.citations[0]?.matchQuality).toBe('STRONG');
    expect(result.citations[0]?.isAcademicAdaptation).toBe(true);
    expect(connection.close).toHaveBeenCalledOnce();

    const mismatch = await repo.searchKnowledgeVectors(
      [0.1, 0.2, 0.3, 0.4],
      4,
      'text-embedding-004',
      'MEDICAL',
      5,
    );
    expect(mismatch.citations).toEqual([]);
    expect(mismatch.storedModels).toEqual(['nvidia/nemotron-3.5-embed-8b']);
    expect(mismatch.droppedWeakCount).toBe(0);

    const makeChunk = (
      chunkKey: string,
      embeddingModel: string,
      embedding: number[],
    ): UpsertKnowledgeChunkInput => ({
      documentKey: 'DOC-1',
      title: 'Doc 1',
      categoryCode: 'FLOOD',
      sourceName: 'QCDRRMO',
      sourceUrl: null,
      versionTag: '1.0.0',
      chunkKey,
      chunkIndex: 0,
      text: 'Flood response SOP.',
      embedding,
      embeddingModel,
    });

    await expect(
      repo.upsertKnowledgeChunks([
        makeChunk('DOC-1#1', 'model-a', [0.1, 0.2]),
        makeChunk('DOC-1#2', 'model-b', [0.3, 0.4]),
      ]),
    ).rejects.toThrow(ConflictException);

    await expect(
      repo.upsertKnowledgeChunks([
        makeChunk('DOC-1#1', '', [0.1, 0.2]),
      ]),
    ).rejects.toThrow(BadRequestException);

    await expect(
      repo.upsertKnowledgeChunks([
        makeChunk('DOC-1#1', 'gemini-embedding-001', Array(768).fill(0.1)),
      ]),
    ).rejects.toThrow(ConflictException);
    expect(
      execute.mock.calls.some(([sql]) => sql === ACTIVE_KNOWLEDGE_CHUNK_MODELS_SQL),
    ).toBe(true);
  });

  it('transitions failed work items with valid lease and rejects stale failure callbacks with 409 without mutating SOS_REPORTS', async () => {
    const processingRow = {
      workItemId: 41,
      workKey: 'sos-assess:101',
      sosReportId: 101,
      statusCode: 'PROCESSING',
      attemptCount: 2,
      maxAttempts: 5,
      leaseToken: 'active-lease-token',
      leaseOwner: 'n8n-worker',
      leaseExpiresAt: new Date(Date.now() + 60_000),
      leaseExpired: 0,
      nextRetryAt: null,
      lastError: null,
      correlationId: 'corr-1',
      completedAt: null,
      createdAt: new Date('2026-12-08T06:20:00Z'),
      updatedAt: new Date('2026-12-08T06:20:00Z'),
    };
    const retryableRow = {
      ...processingRow,
      statusCode: 'RETRYABLE',
      leaseToken: null,
      leaseOwner: null,
      leaseExpiresAt: null,
      nextRetryAt: new Date(Date.now() + 30_000),
      lastError: 'Upstream timeout',
    };

    const execute = vi
      .fn<ExecuteFn>()
      // 1. Stale worker failure callback (wrong token) -> 409
      .mockResolvedValueOnce({ rows: [processingRow] })
      // 2. Stale worker failure callback (already COMPLETED) -> 409 when lease supplied
      .mockResolvedValueOnce({
        rows: [{ ...processingRow, statusCode: 'COMPLETED', leaseToken: null }],
      })
      // 3. Valid leased failure transitions to RETRYABLE and clears LEASE_TOKEN
      .mockResolvedValueOnce({ rows: [processingRow] })
      .mockResolvedValueOnce({ rowsAffected: 1 })
      .mockResolvedValueOnce({ rows: [retryableRow] });

    const { pool, transactions } = makePoolAndTx(execute);
    const repo = new OracleIntelligenceRepository(
      pool as never,
      transactions as never,
      makeSpatialStub(),
    );

    await expect(
      repo.failWorkItem(41, 'Stale timeout', true, {
        leaseToken: 'old-lease-token',
        attemptCount: 1,
      }),
    ).rejects.toThrow(ConflictException);

    await expect(
      repo.failWorkItem(41, 'Late failure after completion', true, {
        leaseToken: 'active-lease-token',
        attemptCount: 2,
      }),
    ).rejects.toThrow(ConflictException);

    const updated = await repo.failWorkItem(41, 'Upstream timeout', true, {
      leaseToken: 'active-lease-token',
      attemptCount: 2,
    });
    expect(updated.statusCode).toBe('RETRYABLE');
    expect(updated.leaseToken).toBeNull();
    expect(updated.lastError).toBe('Upstream timeout');
    expect(
      execute.mock.calls.some(([sql]) => sql === FAIL_WORK_ITEM_RETRYABLE_WITH_LEASE_SQL),
    ).toBe(true);
    for (const [sql] of execute.mock.calls) {
      expect(sql).not.toMatch(/\bUPDATE\s+RESQCITY_APP\.SOS_REPORTS\b/i);
      expect(sql).not.toMatch(/\bDELETE\s+FROM\s+RESQCITY_APP\.SOS_REPORTS\b/i);
    }
  });
});
