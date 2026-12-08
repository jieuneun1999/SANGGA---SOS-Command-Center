import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import type { AiAssessmentService } from './ai-assessment.service.js';
import type { DeterministicVerificationService } from './deterministic-verification.service.js';
import type { EmbeddingService } from './embedding.service.js';
import type { ExternalEvidenceService } from './external-evidence.service.js';
import { IntelligenceIntegrationController } from './intelligence-integration.controller.js';
import { IntelligenceService } from './intelligence.service.js';
import type {
  AiAssessmentResult,
  CompleteAssessmentResult,
  DeterministicVerificationResult,
  ExternalEvidenceBundle,
  IntelligenceRepository,
  IntelligenceWorkContext,
  IntelligenceWorkItem,
  RagCitation,
} from './intelligence.types.js';

function makeWorkItem(
  overrides: Partial<IntelligenceWorkItem> = {},
): IntelligenceWorkItem {
  return {
    workItemId: 55,
    workKey: 'sos-assess:101',
    sosReportId: 101,
    statusCode: 'PROCESSING',
    attemptCount: 1,
    maxAttempts: 5,
    leaseToken: 'lease-tok-101',
    leaseOwner: 'n8n-sangga-worker',
    leaseExpiresAt: new Date(Date.now() + 120_000).toISOString(),
    nextRetryAt: null,
    lastError: null,
    correlationId: 'corr-101',
    completedAt: null,
    createdAt: '2026-12-08T06:00:00.000Z',
    updatedAt: '2026-12-08T06:01:00.000Z',
    ...overrides,
  };
}

function makeContext(
  workItem: IntelligenceWorkItem = makeWorkItem(),
): IntelligenceWorkContext {
  return {
    workItem,
    report: {
      sosReportId: workItem.sosReportId,
      sosReference: `SOS-${workItem.sosReportId}`,
      emergencyType: 'FLOOD',
      peopleCount: 4,
      description: 'Waist-deep flood near creek',
      statusCode: 'RECEIVED',
      reportedAt: '2026-12-08T05:58:00.000Z',
      receivedAt: '2026-12-08T05:59:00.000Z',
      gpsAccuracyMeters: 12,
      connectivityCode: 'ONLINE',
      transportCode: 'HTTPS',
      latitude: 14.676,
      longitude: 121.0437,
      barangayId: 1,
      barangayDisplayName: 'Bagong Pag-asa',
      districtNo: 1,
    },
    linkedIncident: null,
    spatialContext: {
      queryMode: 'REPORT_COORDINATES_SPATIAL',
      barangayResolution: {
        matchStatus: 'NO_BOUNDARY_DATA',
        barangayId: null,
        barangayDisplayName: null,
        districtNo: null,
      },
      nearbyReportCount: 0,
      nearbyReports: [],
      nearbyIncidents: [],
      suitableTeams: [
        {
          teamId: 10,
          teamCode: 'QC-WR-01',
          teamName: 'Water Rescue 1',
          statusCode: 'ACTIVE',
          distanceMeters: 420,
          availableResponderCount: 4,
          capabilityCode: 'WATER_RESCUE',
        },
      ],
      teamCapabilityFilter: 'WATER_RESCUE',
      teamFilterFallbackUsed: false,
      nearbyHospitals: [
        {
          hospitalId: 20,
          hospitalCode: 'QCGH',
          hospitalName: 'Quezon City General Hospital',
          ownershipCode: 'PUBLIC',
          addressText: 'Seminary Rd, Quezon City',
          barangayDisplayName: 'Bahay Toro',
          distanceMeters: 1800,
        },
      ],
      suitableEvacuationCenters: [],
      limitations: ['BARANGAY_BOUNDARIES table is unseeded (NO_BOUNDARY_DATA).'],
    },
  };
}

function makeExternalBundle(sosReportId: number): ExternalEvidenceBundle {
  return {
    status: 'AVAILABLE',
    sosReportId,
    retrievalTime: '2026-12-08T06:01:05.000Z',
    weather: {
      status: 'AVAILABLE',
      provider: 'Open-Meteo',
      sourceClass: 'WEATHER_MODEL',
      synthetic: false,
      sourceUrl: 'https://api.open-meteo.com/v1/forecast',
      observationTime: '2026-12-08T06:00:00.000Z',
      retrievalTime: '2026-12-08T06:01:05.000Z',
      geographicScope: {
        latitude: 14.676,
        longitude: 121.0437,
        timezone: 'Asia/Manila',
      },
      normalizedFacts: null,
      freshness: 'CURRENT',
      limitations: [],
    },
    flood: {
      status: 'UNAVAILABLE',
      provider: 'Open-Meteo Flood / GloFAS',
      sourceClass: 'WEATHER_MODEL',
      synthetic: false,
      sourceUrl: 'https://flood-api.open-meteo.com/v1/flood',
      observationTime: null,
      retrievalTime: '2026-12-08T06:01:05.000Z',
      geographicScope: null,
      normalizedFacts: null,
      freshness: 'UNKNOWN',
      limitations: [],
    },
    gdacs: {
      status: 'AVAILABLE',
      matchStatus: 'NO_MATCHING_ALERT',
      provider: 'GDACS',
      sourceClass: 'INTERNATIONAL_AUTH',
      synthetic: false,
      sourceUrl: 'https://www.gdacs.org/',
      observationTime: null,
      retrievalTime: '2026-12-08T06:01:05.000Z',
      geographicScope: null,
      normalizedFacts: null,
      freshness: 'CURRENT',
      limitations: [],
    },
    seismic: {
      status: 'AVAILABLE',
      provider: 'USGS Earthquake Hazards Program',
      sourceClass: 'INTERNATIONAL_AUTH',
      synthetic: false,
      sourceUrl: 'https://earthquake.usgs.gov/',
      observationTime: null,
      retrievalTime: '2026-12-08T06:01:05.000Z',
      geographicScope: null,
      normalizedFacts: null,
      freshness: 'RECENT_7D',
      limitations: [],
    },
    syntheticSensors: null,
    evidenceItems: [],
    limitations: [],
  };
}

function makeVerification(): DeterministicVerificationResult {
  return {
    ruleVersion: 'sangga-verify-v2.0.0',
    assessedAt: '2026-12-08T06:01:06.000Z',
    verificationState: 'PARTIAL_EVIDENCE',
    priorityIndicator: 'HIGH',
    urgencyLevel: 'HIGH',
    credibilityLevel: 'MEDIUM',
    abuseRiskLevel: 'LOW',
    evidenceQuality: 'MODERATE',
    inferredHazardSubtype: 'FLOOD',
    subtypeConfidence: 'EXPLICIT',
    ruleResults: [],
    supportingReasons: ['Explicit flood report with GPS coordinates'],
    missingEvidence: [],
    limitations: ['Deterministic verification is advisory only.'],
    autoVerified: false,
  };
}

function makeAiResult(): AiAssessmentResult {
  return {
    status: 'AVAILABLE',
    advisoryOnly: true,
    modelProvider: 'openrouter',
    modelName: 'deepseek/deepseek-v4.1-flash',
    assessedAt: '2026-12-08T06:01:07.000Z',
    assessment: {
      incidentSummary: 'Flooding reported in Bagong Pag-asa.',
      suggestedPriority: 'HIGH',
      supportingReasons: ['4 people affected'],
      relevantEvidence: ['Open-Meteo available'],
      uncertainty: [],
      recommendedConsiderations: ['Dispatch water rescue assessment'],
      eligibleResourceCandidates: [
        {
          resourceKind: 'TEAM',
          candidateId: 10,
          label: 'Water Rescue 1',
          rationale: 'Closest active water rescue team',
        },
      ],
      knowledgeCitations: [
        {
          chunkKey: 'SOP-QC-FLD-03#1',
          relevanceNote: 'Flood evacuation SOP',
        },
      ],
      limitations: [],
    },
    limitations: [],
  };
}

function makeCitation(overrides: Partial<RagCitation> = {}): RagCitation {
  return {
    chunkId: 5,
    chunkKey: 'SOP-QC-FLD-03#1',
    chunkIndex: 0,
    chunkText: 'Flood rescue protocol',
    documentId: 3,
    documentKey: 'SOP-QC-FLD-03',
    title: 'Flood Rescue SOP',
    categoryCode: 'FLOOD',
    sourceName: 'QCDRRMO',
    sourceUrl: null,
    versionTag: '1.0.0',
    distance: 0.14,
    similarityScore: 0.86,
    embeddingModel: 'nvidia/nemotron-3.5-embed-8b',
    embeddingDimensions: 2048,
    matchQuality: 'STRONG',
    isAcademicAdaptation: false,
    ...overrides,
  };
}

function buildHarness(overrides: {
  repository?: Partial<IntelligenceRepository>;
  deterministic?: Partial<DeterministicVerificationService>;
  externalEvidence?: Partial<ExternalEvidenceService>;
  embedding?: Partial<EmbeddingService>;
  aiAssessment?: Partial<AiAssessmentService>;
} = {}) {
  const workItem = makeWorkItem();
  const context = makeContext(workItem);
  const externalBundle = makeExternalBundle(101);
  const verification = makeVerification();
  const aiResult = makeAiResult();

  const repository: IntelligenceRepository = {
    enqueueWorkItem: vi.fn().mockResolvedValue({ ...workItem, statusCode: 'PENDING', attemptCount: 0 }),
    claimNextWorkItem: vi.fn().mockResolvedValue(workItem),
    claimSpecificWorkItem: vi.fn().mockResolvedValue(workItem),
    renewWorkItemLease: vi.fn().mockResolvedValue(workItem),
    verifyActiveLease: vi.fn().mockResolvedValue(workItem),
    getWorkItemContext: vi.fn().mockResolvedValue(context),
    getReportCoordinates: vi.fn().mockResolvedValue({
      sosReportId: 101,
      latitude: 14.676,
      longitude: 121.0437,
      emergencyType: 'FLOOD',
    }),
    upsertKnowledgeChunks: vi.fn().mockResolvedValue({
      upsertedDocuments: 1,
      upsertedChunks: 1,
      embeddingModels: ['nvidia/nemotron-3.5-embed-8b'],
      embeddingDimensions: [2048],
    }),
    searchKnowledgeVectors: vi.fn().mockResolvedValue({
      citations: [makeCitation()],
      embeddedChunkCount: 24,
      storedDimensions: 2048,
      storedModels: ['nvidia/nemotron-3.5-embed-8b'],
      droppedWeakCount: 0,
    }),
    completeAssessment: vi.fn(
      async (workItemId, input): Promise<CompleteAssessmentResult> => ({
        deduplicated: false,
        workItem: {
          ...workItem,
          workItemId,
          statusCode: 'COMPLETED',
          leaseToken: null,
          leaseOwner: null,
          leaseExpiresAt: null,
        },
        assessment: {
          assessmentId: 77,
          workItemId,
          sosReportId: 101,
          assessmentStatus: input.assessmentStatus,
          ruleVersion: input.ruleVersion,
          verification: input.verification,
          externalEvidence: input.externalEvidence,
          spatialContext: input.spatialContext,
          ragCitations: input.ragCitations,
          aiAssessment: input.aiAssessment,
          limitations: input.limitations,
          modelProvider: input.modelProvider,
          modelName: input.modelName,
          assessedAt: input.assessedAt,
          createdAt: '2026-12-08T06:01:08.000Z',
          updatedAt: '2026-12-08T06:01:08.000Z',
        },
      }),
    ),
    failWorkItem: vi.fn().mockResolvedValue({
      ...workItem,
      statusCode: 'RETRYABLE',
      leaseToken: null,
    }),
    findAssessmentByReportId: vi.fn().mockResolvedValue({
      sosReportId: 101,
      sosReference: 'SOS-101',
      sosStatus: 'RECEIVED',
      status: 'PROCESSING',
      workItem,
      assessment: null,
    }),
    retryByReportId: vi.fn().mockResolvedValue({
      ...workItem,
      statusCode: 'PENDING',
      attemptCount: 0,
    }),
    ...overrides.repository,
  };

  const deterministic = {
    evaluate: vi.fn().mockReturnValue(verification),
    ...overrides.deterministic,
  } as unknown as DeterministicVerificationService;

  const externalEvidence = {
    fetchEvidence: vi.fn().mockResolvedValue(externalBundle),
    ...overrides.externalEvidence,
  } as unknown as ExternalEvidenceService;

  const embedding = {
    resolveQueryEmbedding: vi.fn().mockResolvedValue({
      status: 'AVAILABLE',
      vector: [0.1, 0.2, 0.3],
      dimensions: 2048,
      model: 'nvidia/nemotron-3.5-embed-8b',
      provider: 'nvidia-nim',
    }),
    embedPassages: vi.fn(),
    ...overrides.embedding,
  } as unknown as EmbeddingService;

  const aiAssessment = {
    assess: vi.fn().mockResolvedValue(aiResult),
    ...overrides.aiAssessment,
  } as unknown as AiAssessmentService;

  const correlation = {
    current: vi.fn().mockReturnValue('corr-101'),
  };

  const service = new IntelligenceService(
    repository,
    deterministic,
    externalEvidence,
    embedding,
    aiAssessment,
    correlation as never,
  );

  return {
    service,
    repository,
    deterministic,
    externalEvidence,
    embedding,
    aiAssessment,
    context,
    workItem,
    externalBundle,
    verification,
    aiResult,
  };
}

describe('IntelligenceService & IntelligenceIntegrationController', () => {
  it('returns alreadyProcessing=true with zero competing external/AI calls when n8n holds an active lease during runOnceDirectFallback', async () => {
    const activeWorkerItem = makeWorkItem({
      leaseOwner: 'n8n-sangga-worker',
      leaseToken: 'n8n-active-lease',
    });
    const harness = buildHarness({
      repository: {
        enqueueWorkItem: vi.fn().mockResolvedValue(activeWorkerItem),
        claimSpecificWorkItem: vi.fn().mockResolvedValue(null),
        findAssessmentByReportId: vi.fn().mockResolvedValue({
          sosReportId: 101,
          sosReference: 'SOS-101',
          sosStatus: 'RECEIVED',
          status: 'PROCESSING',
          workItem: activeWorkerItem,
          assessment: null,
        }),
      },
    });

    const result = await harness.service.runOnceDirectFallback(101);
    expect(result).toEqual({
      executionMode: 'DIRECT_FALLBACK',
      deduplicated: true,
      alreadyProcessing: true,
      workItem: activeWorkerItem,
      assessment: null,
    });
    expect(harness.repository.getWorkItemContext).not.toHaveBeenCalled();
    expect(harness.externalEvidence.fetchEvidence).not.toHaveBeenCalled();
    expect(harness.deterministic.evaluate).not.toHaveBeenCalled();
    expect(harness.repository.searchKnowledgeVectors).not.toHaveBeenCalled();
    expect(harness.aiAssessment.assess).not.toHaveBeenCalled();
  });

  it('passes claimed leaseToken and attemptCount through runOnceDirectFallback completion and failure paths', async () => {
    const claimedItem = makeWorkItem({
      leaseOwner: 'api-direct-fallback',
      leaseToken: 'direct-lease-99',
      attemptCount: 2,
    });
    const harnessOk = buildHarness({
      repository: {
        claimSpecificWorkItem: vi.fn().mockResolvedValue(claimedItem),
        getWorkItemContext: vi.fn().mockResolvedValue(makeContext(claimedItem)),
      },
    });

    const ok = await harnessOk.service.runOnceDirectFallback(101);
    expect(ok.deduplicated).toBe(false);
    expect(harnessOk.repository.completeAssessment).toHaveBeenCalledWith(
      claimedItem.workItemId,
      expect.anything(),
      expect.objectContaining({
        leaseToken: 'direct-lease-99',
        attemptCount: 2,
      }),
    );

    const harnessFail = buildHarness({
      repository: {
        claimSpecificWorkItem: vi.fn().mockResolvedValue(claimedItem),
        getWorkItemContext: vi.fn().mockResolvedValue(makeContext(claimedItem)),
      },
      aiAssessment: {
        assess: vi.fn().mockRejectedValue(new Error('OpenRouter down')),
      },
    });

    await expect(harnessFail.service.runOnceDirectFallback(101)).rejects.toThrow(
      'OpenRouter down',
    );
    expect(harnessFail.repository.failWorkItem).toHaveBeenCalledWith(
      claimedItem.workItemId,
      'OpenRouter down',
      true,
      expect.objectContaining({
        leaseToken: 'direct-lease-99',
        attemptCount: 2,
      }),
    );
  });

  it('always loads authoritative Oracle context and rejects cross-report externalEvidence, context, and ungrounded AI candidates', async () => {
    const harness = buildHarness();

    // Tampered coordinates in body.context or body.latitude must NEVER override Oracle coordinates
    await harness.service.fetchExternalEvidenceForWorkItem(55, {
      sosReportId: 101,
      latitude: 0,
      longitude: 0,
      leaseToken: 'lease-tok-101',
      attemptCount: 1,
    });
    expect(harness.externalEvidence.fetchEvidence).toHaveBeenCalledWith({
      sosReportId: 101,
      workItemId: 55,
      latitude: 14.676,
      longitude: 121.0437,
      emergencyType: 'FLOOD',
      reportedAt: '2026-12-08T05:58:00.000Z',
    });

    // Cross-report externalEvidence.sosReportId rejected with 400 BadRequestException
    await expect(
      harness.service.verifyWorkItem(55, {
        externalEvidence: makeExternalBundle(999),
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      harness.service.runAiAssessmentForWorkItem(55, {
        externalEvidence: makeExternalBundle(999),
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      harness.service.completeWorkItemResult(55, {
        externalEvidence: makeExternalBundle(999),
      }),
    ).rejects.toThrow(BadRequestException);

    // Cross-report context rejected with 400
    await expect(
      harness.service.verifyWorkItem(55, {
        context: {
          ...makeContext(),
          report: { ...makeContext().report, sosReportId: 999 },
        },
      }),
    ).rejects.toThrow(BadRequestException);

    // Tampered autoVerified=true verification rejected with 400
    await expect(
      harness.service.completeWorkItemResult(55, {
        verification: { ...makeVerification(), autoVerified: true },
      }),
    ).rejects.toThrow(BadRequestException);

    // Ungrounded resource candidate from another report rejected with 400
    await expect(
      harness.service.completeWorkItemResult(55, {
        externalEvidence: makeExternalBundle(101),
        verification: makeVerification(),
        ragResult: {
          status: 'AVAILABLE',
          retrievalMethod: 'ORACLE_VECTOR_COSINE',
          queryEmbeddingModel: 'nvidia/nemotron-3.5-embed-8b',
          queryDimensions: 2048,
          citations: [makeCitation()],
          limitations: [],
        },
        aiResult: {
          ...makeAiResult(),
          assessment: {
            ...makeAiResult().assessment!,
            eligibleResourceCandidates: [
              {
                resourceKind: 'TEAM',
                candidateId: 9999,
                label: 'Injected Team',
                rationale: 'Cross-report injection',
              },
            ],
          },
        },
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects stale/expired worker callbacks via verifyActiveLease and preserves idempotent retry on matching completed attempt', async () => {
    const staleHarness = buildHarness({
      repository: {
        verifyActiveLease: vi
          .fn()
          .mockRejectedValue(new ConflictException('STALE_OR_EXPIRED_LEASE')),
      },
    });

    await expect(
      staleHarness.service.verifyWorkItem(55, {
        leaseToken: 'expired-token',
        attemptCount: 1,
      }),
    ).rejects.toThrow(ConflictException);
    expect(staleHarness.deterministic.evaluate).not.toHaveBeenCalled();

    await expect(
      staleHarness.service.fetchExternalEvidenceForWorkItem(55, {
        leaseToken: 'expired-token',
        attemptCount: 1,
      }),
    ).rejects.toThrow(ConflictException);
    expect(staleHarness.externalEvidence.fetchEvidence).not.toHaveBeenCalled();

    await expect(
      staleHarness.service.searchRagForWorkItem(55, {
        topK: 5,
        queryText: 'flood',
        leaseToken: 'expired-token',
        attemptCount: 1,
      }),
    ).rejects.toThrow(ConflictException);

    // Completed work item: matching attemptCount returns deduplicated=true, superseded attemptCount throws 409
    const completedWorkItem = makeWorkItem({
      statusCode: 'COMPLETED',
      attemptCount: 2,
      leaseToken: null,
      leaseOwner: null,
      leaseExpiresAt: null,
    });
    const completedContext = makeContext(completedWorkItem);
    const idempotentHarness = buildHarness({
      repository: {
        getWorkItemContext: vi.fn().mockResolvedValue(completedContext),
        completeAssessment: vi.fn().mockResolvedValue({
          deduplicated: true,
          workItem: completedWorkItem,
          assessment: {
            assessmentId: 77,
            workItemId: 55,
            sosReportId: 101,
            assessmentStatus: 'AVAILABLE',
            ruleVersion: 'sangga-verify-v2.0.0',
            verification: makeVerification(),
            externalEvidence: makeExternalBundle(101),
            spatialContext: completedContext.spatialContext,
            ragCitations: [makeCitation()],
            aiAssessment: makeAiResult(),
            limitations: [],
            modelProvider: 'openrouter',
            modelName: 'deepseek/deepseek-v4.1-flash',
            assessedAt: '2026-12-08T06:01:07.000Z',
            createdAt: '2026-12-08T06:01:08.000Z',
            updatedAt: '2026-12-08T06:01:08.000Z',
          },
        }),
      },
    });

    const retryResult = await idempotentHarness.service.completeWorkItemResult(
      55,
      {
        externalEvidence: makeExternalBundle(101),
        verification: makeVerification(),
        ragResult: {
          status: 'AVAILABLE',
          retrievalMethod: 'ORACLE_VECTOR_COSINE',
          queryEmbeddingModel: 'nvidia/nemotron-3.5-embed-8b',
          queryDimensions: 2048,
          citations: [makeCitation()],
          limitations: [],
        },
        aiResult: makeAiResult(),
        leaseToken: 'attempt-2-token',
        attemptCount: 2,
      },
    );
    expect(retryResult.deduplicated).toBe(true);
    expect(idempotentHarness.repository.verifyActiveLease).not.toHaveBeenCalled();

    await expect(
      idempotentHarness.service.completeWorkItemResult(55, {
        leaseToken: 'attempt-1-token',
        attemptCount: 1,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('passes embeddingModel to searchKnowledgeVectors, detects model mismatch, and surfaces droppedWeakCount limitations', async () => {
    const mismatchHarness = buildHarness({
      repository: {
        searchKnowledgeVectors: vi.fn().mockResolvedValue({
          citations: [],
          embeddedChunkCount: 24,
          storedDimensions: 2048,
          storedModels: ['nvidia/nemotron-3.5-embed-8b'],
          droppedWeakCount: 0,
        }),
      },
      embedding: {
        resolveQueryEmbedding: vi.fn().mockResolvedValue({
          status: 'AVAILABLE',
          vector: Array(2048).fill(0.1),
          dimensions: 2048,
          model: 'gemini-embedding-001',
          provider: 'gemini-fallback',
        }),
      },
    });

    const mismatchRes = await mismatchHarness.service.searchRagForWorkItem(55, {
      topK: 5,
      queryText: 'flood rescue',
    });
    expect(mismatchHarness.repository.searchKnowledgeVectors).toHaveBeenCalledWith(
      expect.any(Array),
      2048,
      'gemini-embedding-001',
      null,
      5,
    );
    expect(mismatchRes.status).toBe('UNAVAILABLE');
    expect(mismatchRes.storedModels).toEqual(['nvidia/nemotron-3.5-embed-8b']);
    expect(mismatchRes.reason).toContain('does not match stored Oracle knowledge model');

    const weakFilterHarness = buildHarness({
      repository: {
        searchKnowledgeVectors: vi.fn().mockResolvedValue({
          citations: [makeCitation()],
          embeddedChunkCount: 24,
          storedDimensions: 2048,
          storedModels: ['nvidia/nemotron-3.5-embed-8b'],
          droppedWeakCount: 2,
        }),
      },
    });

    const filteredRes = await weakFilterHarness.service.searchRagForWorkItem(55, {
      topK: 5,
      queryText: 'flood rescue',
    });
    expect(filteredRes.status).toBe('AVAILABLE');
    expect(filteredRes.droppedWeakCount).toBe(2);
    expect(
      filteredRes.limitations.some((line) => line.includes('Dropped 2 weak RAG')),
    ).toBe(true);
  });

  it('exposes renew-lease endpoint and forwards lease metadata on fail endpoint in controller', async () => {
    const renewedItem = makeWorkItem({
      leaseExpiresAt: new Date(Date.now() + 240_000).toISOString(),
    });
    const harness = buildHarness({
      repository: {
        renewWorkItemLease: vi
          .fn()
          .mockResolvedValueOnce(renewedItem)
          .mockRejectedValueOnce(new ConflictException('STALE_OR_EXPIRED_LEASE'))
          .mockRejectedValueOnce(new NotFoundException('Work item missing')),
      },
    });
    const controller = new IntelligenceIntegrationController(harness.service);

    const renewed = await controller.renewLease('55', {
      leaseToken: 'lease-tok-101',
      leaseSeconds: 240,
    });
    expect(renewed.workItemId).toBe(55);
    expect(harness.repository.renewWorkItemLease).toHaveBeenCalledWith(
      55,
      'lease-tok-101',
      240,
    );

    await expect(
      controller.renewLease('55', {
        leaseToken: 'expired-tok',
        leaseSeconds: 120,
      }),
    ).rejects.toThrow(ConflictException);

    await expect(
      controller.renewLease('999', {
        leaseToken: 'lease-tok-101',
        leaseSeconds: 120,
      }),
    ).rejects.toThrow(NotFoundException);

    expect(() => controller.renewLease('55', { leaseSeconds: 120 })).toThrow(
      BadRequestException,
    );

    await controller.fail('55', {
      errorMessage: 'OpenRouter HTTP 502',
      retryable: true,
      leaseToken: 'lease-tok-101',
      attemptCount: 1,
    });
    expect(harness.repository.failWorkItem).toHaveBeenCalledWith(
      55,
      'OpenRouter HTTP 502',
      true,
      { leaseToken: 'lease-tok-101', attemptCount: 1 },
    );
  });
});
