import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { INestApplication, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppModule } from './../src/app.module.js';
import {
  AUTH_REPOSITORY,
  type AuthRepository,
} from './../src/auth/auth.service.js';
import type { AuthUserRecord } from './../src/auth/auth.types.js';
import { JwtTokenService } from './../src/auth/jwt-token.service.js';
import { OperationsService } from './../src/sos/operations.service.js';
import { SosService } from './../src/sos/sos.service.js';

const validPayload = {
  clientReportId: '9f0b4d0a-4e3e-4e51-9a65-4f36b2d2c6c1',
  emergencyType: 'FIRE',
  peopleCount: 2,
  reportedAt: '2026-09-02T08:00:00.000Z',
  latitude: 14.676,
  longitude: 121.0437,
  gpsAccuracyMeters: 8.5,
  description: 'Smoke is visible near the east stairwell.',
};

const createdResponse = {
  sosReportId: 101,
  sosReference: 'SOS-20260902-000101',
  clientReportId: validPayload.clientReportId,
  status: 'RECEIVED',
  trackingToken: 'a'.repeat(64),
  emergencyType: validPayload.emergencyType,
  peopleCount: validPayload.peopleCount,
  reportedAt: validPayload.reportedAt,
  latitude: validPayload.latitude,
  longitude: validPayload.longitude,
};

const citizenStatusResponse = {
  sosReportId: 101,
  sosReference: 'SOS-20260902-000101',
  emergencyType: 'FIRE',
  peopleCount: 2,
  reportedAt: '2026-09-02T08:00:00.000Z',
  receivedAt: '2026-09-02T08:00:01.000Z',
  currentStage: 'VERIFIED',
  stages: [
    { stage: 'RECEIVED', reached: true, reachedAt: '2026-09-02T08:00:01.000Z' },
    { stage: 'VERIFIED', reached: true, reachedAt: '2026-09-02T08:02:00.000Z' },
    { stage: 'DISPATCHED', reached: false, reachedAt: null },
    { stage: 'EN_ROUTE', reached: false, reachedAt: null },
    { stage: 'ON_SCENE', reached: false, reachedAt: null },
    { stage: 'RESOLVED', reached: false, reachedAt: null },
  ],
  updatedAt: '2026-09-02T08:02:00.000Z',
};

const snapshotResponse = {
  sosInbox: [createdResponse],
  responders: [
    {
      id: 33,
      teamId: 7,
      status: 'AVAILABLE',
      coordinates: { latitude: 14.68, longitude: 121.05 },
    },
  ],
  evacuationCenters: [
    {
      id: 44,
      name: 'District 4 Covered Court',
      coordinates: { latitude: 14.675, longitude: 121.045 },
    },
  ],
  hospitals: [
    {
      id: 55,
      name: 'Quezon City General Hospital',
      coordinates: { latitude: 14.65, longitude: 121.04 },
    },
  ],
  statusCounts: { RECEIVED: 1 },
};

const publicFacilitiesResponse = {
  evacuationCenters: snapshotResponse.evacuationCenters,
  hospitals: snapshotResponse.hospitals,
};

class InMemoryAuthRepository implements AuthRepository {
  constructor(public readonly users: AuthUserRecord[]) {}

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

  async incrementTokenVersion(userId: number): Promise<void> {
    const user = this.users.find((candidate) => candidate.userId === userId);
    if (user) {
      user.tokenVersion = (user.tokenVersion ?? 1) + 1;
    }
  }
}

describe('M3-M5 API endpoint contract', () => {
  let app: INestApplication | undefined;
  let authRepository: InMemoryAuthRepository;
  let jwtTokens: JwtTokenService;
  let password: string;
  let operatorToken: string;
  const { trackingToken: _trackingToken, ...verifiedBase } = createdResponse;
  const sosServiceMock = {
    createReport: vi.fn().mockResolvedValue(createdResponse),
    acknowledge: vi
      .fn()
      .mockResolvedValue({ ...verifiedBase, status: 'VERIFIED' }),
    getCitizenStatus: vi.fn(async (_id: number, token: string) => {
      if (token !== createdResponse.trackingToken) {
        throw new NotFoundException('Report status is unavailable');
      }
      return citizenStatusResponse;
    }),
  };
  const operationsServiceMock = {
    getSnapshot: vi.fn().mockResolvedValue(snapshotResponse),
    getPublicFacilities: vi.fn().mockResolvedValue(publicFacilitiesResponse),
  };

  beforeEach(async () => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('RESQCITY_JWT_SECRET', randomBytes(32).toString('base64url'));
    vi.stubEnv('RESQCITY_JWT_TTL_SECONDS', '300');
    vi.clearAllMocks();
    password = randomUUID();
    authRepository = new InMemoryAuthRepository([
      {
        userId: 7,
        username: 'SIM-OP-01',
        email: 'operator@example.test',
        displayName: 'Synthetic Operator',
        roleCode: 'OPERATOR',
        statusCode: 'ACTIVE',
        passwordHash: await bcrypt.hash(password, 4),
        tokenVersion: 1,
      },
      {
        userId: 8,
        username: 'SIM-CITIZEN-01',
        email: 'citizen@example.test',
        displayName: 'Synthetic Citizen',
        roleCode: 'CITIZEN',
        statusCode: 'ACTIVE',
        passwordHash: await bcrypt.hash(password, 4),
        tokenVersion: 1,
      },
    ]);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AUTH_REPOSITORY)
      .useValue(authRepository)
      .overrideProvider(SosService)
      .useValue(sosServiceMock)
      .overrideProvider(OperationsService)
      .useValue(operationsServiceMock)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    jwtTokens = moduleFixture.get(JwtTokenService);

    const operatorLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'SIM-OP-01', password });
    operatorToken = operatorLogin.body.accessToken as string;
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
    vi.unstubAllEnvs();
  });

  it('POST /api/sos accepts JSON, returns 201, and exposes the persisted report', async () => {
    await request(app!.getHttpServer())
      .post('/api/sos')
      .set('Origin', 'http://localhost:8081')
      .send(validPayload)
      .expect(201)
      .expect('Content-Type', /json/)
      .expect((response) => {
        expect(response.body).toEqual(expect.objectContaining(createdResponse));
        expect(JSON.stringify(response.body)).not.toMatch(
          /password|secret|connectionString|privateKey/i,
        );
      });

    expect(sosServiceMock.createReport).toHaveBeenCalledWith(validPayload);
  });

  it('GET /api/sos/:id/status requires X-SOS-Tracking-Token and returns uniform 404 on missing or invalid token', async () => {
    await request(app!.getHttpServer())
      .get('/api/sos/101/status')
      .expect(404);

    await request(app!.getHttpServer())
      .get('/api/sos/101/status')
      .set('X-SOS-Tracking-Token', 'invalid-token')
      .expect(404);

    await request(app!.getHttpServer())
      .get('/api/sos/101/status')
      .set('X-SOS-Tracking-Token', createdResponse.trackingToken)
      .expect(200)
      .expect(citizenStatusResponse);
  });

  it('GET /api/operations/snapshot requires staff authentication while GET /api/public/facilities stays public', async () => {
    await request(app!.getHttpServer())
      .get('/api/operations/snapshot')
      .set('Origin', 'http://localhost:3001')
      .expect(401);
    expect(operationsServiceMock.getSnapshot).not.toHaveBeenCalled();

    await request(app!.getHttpServer())
      .get('/api/operations/snapshot')
      .set('Origin', 'http://localhost:3001')
      .set('Authorization', `Bearer ${operatorToken}`)
      .expect(200)
      .expect('Content-Type', /json/)
      .expect(snapshotResponse);
    expect(operationsServiceMock.getSnapshot).toHaveBeenCalledOnce();

    await request(app!.getHttpServer())
      .get('/api/public/facilities')
      .set('Origin', 'http://localhost:8081')
      .expect(200)
      .expect(publicFacilitiesResponse);
    expect(operationsServiceMock.getPublicFacilities).toHaveBeenCalledOnce();
  });

  it('requires authentication before acknowledging a report', async () => {
    await request(app!.getHttpServer())
      .post('/api/sos/101/acknowledge')
      .set('Origin', 'http://localhost:3001')
      .send({})
      .expect(401);

    expect(sosServiceMock.acknowledge).not.toHaveBeenCalled();
  });

  it('rejects a citizen login and forged citizen token before acknowledging a report', async () => {
    const citizenLogin = await request(app!.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'SIM-CITIZEN-01', password });
    expect(citizenLogin.status).toBe(401);

    const forgedCitizenToken = await jwtTokens.sign(8, 1);
    await request(app!.getHttpServer())
      .post('/api/sos/101/acknowledge')
      .set('Authorization', `Bearer ${forgedCitizenToken}`)
      .send({})
      .expect(401);

    expect(sosServiceMock.acknowledge).not.toHaveBeenCalled();
  });

  it('acknowledges with the authenticated actor and rejects client actor identity', async () => {
    await request(app!.getHttpServer())
      .post('/api/sos/101/acknowledge')
      .set('Origin', 'http://localhost:3001')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ actorUserId: 999 })
      .expect(400);

    expect(sosServiceMock.acknowledge).not.toHaveBeenCalled();

    await request(app!.getHttpServer())
      .post('/api/sos/101/acknowledge')
      .set('Origin', 'http://localhost:3001')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({})
      .expect(200)
      .expect('Content-Type', /json/)
      .expect((response) => {
        expect(response.body).toEqual(
          expect.objectContaining({ sosReportId: 101, status: 'VERIFIED' }),
        );
        expect(JSON.stringify(response.body)).not.toMatch(
          /password|token|secret|connectionString|privateKey/i,
        );
      });

    expect(sosServiceMock.acknowledge).toHaveBeenCalledWith(101, 7);
  });

  it('returns 400 for invalid input without invoking persistence', async () => {
    await request(app!.getHttpServer())
      .post('/api/sos')
      .send({ ...validPayload, peopleCount: 0, unexpected: true })
      .expect(400)
      .expect('Content-Type', /json/)
      .expect((response) => {
        expect(JSON.stringify(response.body)).not.toMatch(
          /password|token|secret|connectionString|privateKey/i,
        );
      });

    expect(sosServiceMock.createReport).not.toHaveBeenCalled();
  });

  it('maps a persistence failure to a safe 5xx response with no phantom event or secret leak', async () => {
    sosServiceMock.createReport.mockRejectedValueOnce(
      new Error('Oracle transaction failed'),
    );

    await request(app!.getHttpServer())
      .post('/api/sos')
      .send(validPayload)
      .expect(500)
      .expect('Content-Type', /json/)
      .expect((response) => {
        expect(JSON.stringify(response.body)).not.toMatch(
          /password|token|secret|connectionString|privateKey|Oracle transaction failed/i,
        );
      });
  });
});
