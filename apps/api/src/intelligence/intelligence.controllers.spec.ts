import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import type { AuthRepository } from '../auth/auth.service.js';
import type { AuthUserRecord } from '../auth/auth.types.js';
import { OracleAuthRepository } from '../auth/oracle-auth.repository.js';
import type { OperationalEventEnvelope } from '../realtime/realtime.contract.js';
import { OPERATIONAL_EVENT_TRANSPORT } from '../realtime/realtime.tokens.js';
import {
  SPATIAL_REPOSITORY,
  type SpatialRepository,
} from '../spatial/spatial.types.js';
import { IntelligenceModule } from './intelligence.module.js';
import {
  INTELLIGENCE_FETCH,
  INTELLIGENCE_REPOSITORY,
  type CompleteAssessmentResult,
  type IntelligenceRepository,
  type IntelligenceWorkContext,
  type IntelligenceWorkItem,
} from './intelligence.types.js';

class InMemoryAuthRepository implements AuthRepository {
  constructor(private readonly users: AuthUserRecord[]) {}
  async findByUsername(username: string): Promise<AuthUserRecord | null> {
    return this.users.find((user) => user.username === username) ?? null;
  }
  async findActiveById(userId: number): Promise<AuthUserRecord | null> {
    return (
      this.users.find(
        (user) => user.userId === userId && user.statusCode === 'ACTIVE',
      ) ?? null
    );
  }
  async updateLastLogin(): Promise<void> {}
}

describe('Intelligence HTTP Controllers (machine, staff, and admin)', () => {
  let app: INestApplication;
  let adminToken: string;
  let operatorToken: string;
  let password: string;
  let publishedEvents: OperationalEventEnvelope[];
  let intelligenceRepo: IntelligenceRepository;
  const serviceToken = 'sangga-integration-test-token-2026';

  const sampleWorkItem: IntelligenceWorkItem = {
    workItemId: 10,
    workKey: 'sos-assess:101',
    sosReportId: 101,
    statusCode: 'PROCESSING',
    attemptCount: 1,
    maxAttempts: 5,
    leaseToken: 'lease-token-10',
    leaseOwner: 'n8n-sangga-worker',
    leaseExpiresAt: '2026-12-09T06:30:00.000Z',
    nextRetryAt: null,
    lastError: null,
    correlationId: '11111111-1111-4111-8111-111111111111',
    completedAt: null,
    createdAt: '2026-12-02T06:20:00.000Z',
    updatedAt: '2026-12-02T06:20:00.000Z',
  };

  const sampleContext: IntelligenceWorkContext = {
    workItem: sampleWorkItem,
    report: {
      sosReportId: 101,
      sosReference: 'SOS-101',
      emergencyType: 'FLOOD',
      peopleCount: 3,
      description: 'Floodwater rising near creek',
      statusCode: 'RECEIVED',
      reportedAt: '2026-12-02T06:18:00.000Z',
      receivedAt: '2026-12-02T06:19:00.000Z',
      gpsAccuracyMeters: 15,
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
        matchStatus: 'MATCH',
        barangayId: 1,
        barangayDisplayName: 'Bagong Pag-asa',
        districtNo: 1,
      },
      nearbyReportCount: 0,
      nearbyReports: [],
      nearbyIncidents: [],
      suitableTeams: [],
      teamCapabilityFilter: 'WATER_RESCUE',
      teamFilterFallbackUsed: false,
      nearbyHospitals: [],
      suitableEvacuationCenters: [],
      limitations: [],
    },
  };

  beforeAll(async () => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('RESQCITY_JWT_SECRET', randomBytes(32).toString('base64url'));
    vi.stubEnv('SANGGA_N8N_SERVICE_TOKEN', serviceToken);
    vi.stubEnv('NVIDIA_API_KEY', '');
    vi.stubEnv('GEMINI_API_KEY', '');

    password = randomUUID();
    const passwordHash = await bcrypt.hash(password, 4);
    const authRepository = new InMemoryAuthRepository([
      {
        userId: 1,
        username: 'SIM-ADMIN-01',
        email: null,
        displayName: 'Admin',
        roleCode: 'ADMIN',
        statusCode: 'ACTIVE',
        passwordHash,
        tokenVersion: 1,
      },
      {
        userId: 2,
        username: 'SIM-OP-01',
        email: null,
        displayName: 'Operator',
        roleCode: 'OPERATOR',
        statusCode: 'ACTIVE',
        passwordHash,
        tokenVersion: 1,
      },
      {
        userId: 3,
        username: 'SIM-CITIZEN-01',
        email: null,
        displayName: 'Citizen',
        roleCode: 'CITIZEN',
        statusCode: 'ACTIVE',
        passwordHash,
        tokenVersion: 1,
      },
    ]);

    const spatialRepo: SpatialRepository = {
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
    };

    publishedEvents = [];
    const transport = {
      publish: vi.fn(async (event: OperationalEventEnvelope) => {
        publishedEvents.push(event);
      }),
    };

    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('flood-api.open-meteo.com')) {
        return new Response(
          JSON.stringify({
            daily: {
              time: ['2026-12-01', '2026-12-02', '2026-12-03'],
              river_discharge: [1.1, 1.2, 1.5],
              river_discharge_mean: [1.1, 1.2, 1.4],
              river_discharge_max: [1.3, 1.4, 1.9],
              river_discharge_min: [0.9, 1.0, 1.1],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('api.open-meteo.com')) {
        return new Response(
          JSON.stringify({
            current: {
              time: '2026-12-02T14:00',
              temperature_2m: 27,
              precipitation: 15,
              rain: 15,
              weather_code: 65,
              wind_speed_10m: 30,
              wind_gusts_10m: 45,
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('gdacs.org')) {
        return new Response(
          JSON.stringify({ type: 'FeatureCollection', features: [] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({
          type: 'FeatureCollection',
          metadata: { generated: Date.now() },
          features: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    intelligenceRepo = {
      enqueueWorkItem: vi.fn().mockResolvedValue({
        ...sampleWorkItem,
        statusCode: 'PENDING',
        attemptCount: 0,
      }),
      claimNextWorkItem: vi.fn().mockResolvedValue(sampleWorkItem),
      claimSpecificWorkItem: vi.fn().mockResolvedValue(sampleWorkItem),
      renewWorkItemLease: vi.fn().mockResolvedValue(sampleWorkItem),
      verifyActiveLease: vi.fn().mockResolvedValue(sampleWorkItem),
      getWorkItemContext: vi.fn().mockResolvedValue(sampleContext),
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
        embeddingDimensions: [3],
      }),
      searchKnowledgeVectors: vi.fn().mockResolvedValue({
        citations: [
          {
            chunkId: 5,
            chunkKey: 'SOP-QC-FLD-03#1',
            chunkIndex: 0,
            chunkText: 'PAGASA rainfall flood rescue guidance',
            documentId: 3,
            documentKey: 'SOP-QC-FLD-03',
            title: 'Flood Rescue SOP',
            categoryCode: 'FLOOD',
            sourceName: 'PAGASA',
            sourceUrl: null,
            versionTag: '1.0.0',
            distance: 0.1,
            similarityScore: 0.9,
            embeddingModel: 'nvidia/nemotron-3.5-embed-8b',
            embeddingDimensions: 3,
            matchQuality: 'STRONG',
            isAcademicAdaptation: false,
          },
        ],
        embeddedChunkCount: 24,
        storedDimensions: 3,
        storedModels: ['nvidia/nemotron-3.5-embed-8b'],
        droppedWeakCount: 0,
      }),
      completeAssessment: vi.fn(
        async (workItemId, input): Promise<CompleteAssessmentResult> => ({
          deduplicated: false,
          workItem: { ...sampleWorkItem, workItemId, statusCode: 'COMPLETED' },
          assessment: {
            assessmentId: 50,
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
            createdAt: '2026-12-02T06:21:00.000Z',
            updatedAt: '2026-12-02T06:21:00.000Z',
          },
        }),
      ),
      failWorkItem: vi.fn().mockResolvedValue({
        ...sampleWorkItem,
        statusCode: 'RETRYABLE',
      }),
      findAssessmentByReportId: vi.fn().mockResolvedValue({
        sosReportId: 101,
        sosReference: 'SOS-101',
        sosStatus: 'RECEIVED',
        status: 'PENDING',
        workItem: { ...sampleWorkItem, statusCode: 'PENDING', attemptCount: 0 },
        assessment: null,
      }),
      retryByReportId: vi.fn().mockResolvedValue({
        ...sampleWorkItem,
        statusCode: 'PENDING',
        attemptCount: 0,
      }),
    };

    const fixture: TestingModule = await Test.createTestingModule({
      imports: [IntelligenceModule],
    })
      .overrideProvider(OracleAuthRepository)
      .useValue(authRepository)
      .overrideProvider(SPATIAL_REPOSITORY)
      .useValue(spatialRepo)
      .overrideProvider(INTELLIGENCE_REPOSITORY)
      .useValue(intelligenceRepo)
      .overrideProvider(INTELLIGENCE_FETCH)
      .useValue(fetchMock)
      .overrideProvider(OPERATIONAL_EVENT_TRANSPORT)
      .useValue(transport)
      .compile();

    app = fixture.createNestApplication();
    await app.init();

    adminToken = (
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: 'SIM-ADMIN-01', password })
        .expect(200)
    ).body.accessToken as string;
    operatorToken = (
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: 'SIM-OP-01', password })
        .expect(200)
    ).body.accessToken as string;
  }, 60_000);

  beforeEach(() => {
    publishedEvents = [];
    vi.stubEnv('SANGGA_N8N_SERVICE_TOKEN', serviceToken);
    vi.stubEnv('NVIDIA_API_KEY', '');
    vi.stubEnv('GEMINI_API_KEY', '');
  });

  afterAll(async () => {
    await app?.close();
    vi.unstubAllEnvs();
  });

  it('enforces ServiceTokenGuard on machine endpoints and rejects staff JWTs', async () => {
    await request(app.getHttpServer())
      .post('/api/integration/intelligence/claim')
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/integration/intelligence/claim')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(401);

    const ok = await request(app.getHttpServer())
      .post('/api/integration/intelligence/claim')
      .set('X-Sangga-Service-Token', serviceToken)
      .send({ leaseOwner: 'n8n-test', leaseSeconds: 60 })
      .expect(200);

    expect(ok.body.claimed).toBe(true);
    expect(ok.body.workItem.workItemId).toBe(10);
  });

  it('supports n8n precomputed Nemotron RAG vectors and returns UNAVAILABLE when vectors are absent', async () => {
    const ragOk = await request(app.getHttpServer())
      .post('/api/integration/intelligence/work/10/rag')
      .set('X-Sangga-Service-Token', serviceToken)
      .send({
        queryVector: [0.1, 0.2, 0.3],
        embeddingModel: 'nvidia/nemotron-3.5-embed-8b',
        topK: 5,
      })
      .expect(200);

    expect(ragOk.body.status).toBe('AVAILABLE');
    expect(ragOk.body.retrievalMethod).toBe('ORACLE_VECTOR_COSINE');
    expect(ragOk.body.citations).toHaveLength(1);

    const ragMissing = await request(app.getHttpServer())
      .post('/api/integration/intelligence/work/10/rag')
      .set('X-Sangga-Service-Token', serviceToken)
      .send({ topK: 5 })
      .expect(200);

    expect(ragMissing.body.status).toBe('UNAVAILABLE');
    expect(ragMissing.body.citations).toEqual([]);
  });

  it('serves the 12-document Quezon City SOP corpus through the machine endpoint', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/integration/intelligence/knowledge/corpus')
      .set('X-Sangga-Service-Token', serviceToken)
      .expect(200);

    expect(res.body.documentCount).toBe(12);
    expect(res.body.chunkCount).toBeGreaterThanOrEqual(24);
  });

  it('enforces staff-only auth on /api/intelligence and Admin-only RBAC on /api/admin/intelligence/ingest-knowledge', async () => {
    await request(app.getHttpServer())
      .get('/api/intelligence/reports/101')
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'SIM-CITIZEN-01', password })
      .expect(401);

    await request(app.getHttpServer())
      .get('/api/intelligence/reports/101')
      .set('Authorization', `Bearer ${operatorToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/admin/intelligence/ingest-knowledge')
      .set('Authorization', `Bearer ${operatorToken}`)
      .expect(403);

    const adminIngest = await request(app.getHttpServer())
      .post('/api/admin/intelligence/ingest-knowledge')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(adminIngest.body.status).toBe('MANUAL_N8N_REQUIRED');
    expect(adminIngest.body.workflowName).toBe(
      'SANGGA — Knowledge Ingestion (NVIDIA Nemotron)',
    );
  });

  it('executes DIRECT_FALLBACK run-once and safely emits intelligence.updated', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/intelligence/reports/101/run-once')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({})
      .expect(200);

    expect(res.body.executionMode).toBe('DIRECT_FALLBACK');
    expect(res.body.workItem.statusCode).toBe('COMPLETED');
    expect(res.body.assessment.verification.autoVerified).toBe(false);
    expect(
      res.body.assessment.limitations.some((l: string) =>
        l.includes('DIRECT_FALLBACK'),
      ),
    ).toBe(true);
    expect(publishedEvents).toHaveLength(1);
    expect(publishedEvents[0]?.eventName).toBe('intelligence.updated');
    expect(publishedEvents[0]?.entityId).toBe(101);
  });
});
