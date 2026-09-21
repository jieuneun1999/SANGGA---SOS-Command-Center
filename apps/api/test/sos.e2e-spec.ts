import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppModule } from './../src/app.module.js';
import {
  AUTH_REPOSITORY,
  type AuthRepository,
} from './../src/auth/auth.service.js';
import type { AuthUserRecord } from './../src/auth/auth.types.js';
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
  emergencyType: validPayload.emergencyType,
  peopleCount: validPayload.peopleCount,
  reportedAt: validPayload.reportedAt,
  latitude: validPayload.latitude,
  longitude: validPayload.longitude,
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
}

describe('M3-M5 API endpoint contract', () => {
  let app: INestApplication | undefined;
  let authRepository: InMemoryAuthRepository;
  let password: string;
  let operatorToken: string;
  let citizenToken: string;
  const sosServiceMock = {
    createReport: vi.fn().mockResolvedValue(createdResponse),
    acknowledge: vi
      .fn()
      .mockResolvedValue({ ...createdResponse, status: 'VERIFIED' }),
  };
  const operationsServiceMock = {
    getSnapshot: vi.fn().mockResolvedValue(snapshotResponse),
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
      },
      {
        userId: 8,
        username: 'SIM-CITIZEN-01',
        email: 'citizen@example.test',
        displayName: 'Synthetic Citizen',
        roleCode: 'CITIZEN',
        statusCode: 'ACTIVE',
        passwordHash: await bcrypt.hash(password, 4),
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

    const operatorLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'SIM-OP-01', password });
    operatorToken = operatorLogin.body.accessToken as string;

    const citizenLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'SIM-CITIZEN-01', password });
    citizenToken = citizenLogin.body.accessToken as string;
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
    vi.unstubAllEnvs();
  });

  it('POST /api/sos accepts JSON, returns 201, and exposes only the persisted report', async () => {
    await request(app!.getHttpServer())
      .post('/api/sos')
      .set('Origin', 'http://localhost:8081')
      .send(validPayload)
      .expect(201)
      .expect('Content-Type', /json/)
      .expect((response) => {
        expect(response.body).toEqual(expect.objectContaining(createdResponse));
        expect(JSON.stringify(response.body)).not.toMatch(
          /password|token|secret|connectionString|privateKey/i,
        );
      });

    expect(sosServiceMock.createReport).toHaveBeenCalledWith(validPayload);
  });

  it('GET /api/operations/snapshot returns the browser-safe operational snapshot', async () => {
    await request(app!.getHttpServer())
      .get('/api/operations/snapshot')
      .set('Origin', 'http://localhost:3001')
      .expect(200)
      .expect('Content-Type', /json/)
      .expect(snapshotResponse);

    expect(operationsServiceMock.getSnapshot).toHaveBeenCalledOnce();
  });

  it('requires authentication before acknowledging a report', async () => {
    await request(app!.getHttpServer())
      .post('/api/sos/101/acknowledge')
      .set('Origin', 'http://localhost:3001')
      .send({})
      .expect(401);

    expect(sosServiceMock.acknowledge).not.toHaveBeenCalled();
  });

  it('rejects a citizen role before acknowledging a report', async () => {
    await request(app!.getHttpServer())
      .post('/api/sos/101/acknowledge')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({})
      .expect(403);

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
