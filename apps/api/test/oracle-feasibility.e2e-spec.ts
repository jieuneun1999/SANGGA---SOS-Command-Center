import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppModule } from './../src/app.module.js';
import {
  AUTH_REPOSITORY,
  type AuthRepository,
} from './../src/auth/auth.service.js';
import type { AuthUserRecord } from './../src/auth/auth.types.js';
import { OracleService } from './../src/oracle-feasibility.service.js';

class InMemoryAuthRepository implements AuthRepository {
  constructor(private readonly users: AuthUserRecord[]) {}

  async findByUsername(username: string): Promise<AuthUserRecord | null> {
    return this.users.find((u) => u.username === username) ?? null;
  }

  async findActiveById(userId: number): Promise<AuthUserRecord | null> {
    return (
      this.users.find(
        (u) => u.userId === userId && u.statusCode === 'ACTIVE',
      ) ?? null
    );
  }

  async updateLastLogin(): Promise<void> {}
}

describe('Oracle feasibility routes (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let operatorToken: string;
  const oracleServiceMock = {
    getHealth: vi.fn().mockResolvedValue({
      database: 'oracle',
      dbName: 'FREE',
      driver: 'oracledb',
      mode: 'thin',
      serviceName: 'FREEPDB1',
      serverTime: '2026-09-02T00:00:00.000Z',
      status: 'ok',
    }),
    runReadWriteProbe: vi.fn().mockResolvedValue({
      deletedRows: 1,
      probeId: 'mock-probe-id',
      probeValue: 'mock-probe-value',
      status: 'ok',
    }),
    runSpatialProbe: vi.fn().mockResolvedValue({
      distance: 1.25,
      from: { latitude: 14.676, longitude: 121.0437 },
      status: 'ok',
      to: { latitude: 14.6507, longitude: 121.0494 },
      units: 'KM',
    }),
    runVectorProbe: vi.fn().mockResolvedValue({
      dimensions: 3,
      distance: 1,
      metric: 'COSINE',
      status: 'ok',
    }),
  };

  beforeEach(async () => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('RESQCITY_JWT_SECRET', randomBytes(32).toString('base64url'));
    vi.clearAllMocks();
    const password = randomUUID();
    const passwordHash = await bcrypt.hash(password, 4);
    const authRepo = new InMemoryAuthRepository([
      {
        userId: 1,
        username: 'SIM-ADMIN-01',
        email: 'admin@example.test',
        displayName: 'Admin',
        roleCode: 'ADMIN',
        statusCode: 'ACTIVE',
        passwordHash,
        tokenVersion: 1,
      },
      {
        userId: 7,
        username: 'SIM-OP-01',
        email: 'operator@example.test',
        displayName: 'Dispatcher',
        roleCode: 'OPERATOR',
        statusCode: 'ACTIVE',
        passwordHash,
        tokenVersion: 1,
      },
    ]);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AUTH_REPOSITORY)
      .useValue(authRepo)
      .overrideProvider(OracleService)
      .useValue(oracleServiceMock)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    adminToken = (
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: 'SIM-ADMIN-01', password })
    ).body.accessToken as string;

    operatorToken = (
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: 'SIM-OP-01', password })
    ).body.accessToken as string;
  });

  afterEach(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  it('preserves the existing API health route', async () => {
    await request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect({ status: 'ok', service: 'resqcity-api' });
  });

  it('serves the Oracle health route through the injected service', async () => {
    await request(app.getHttpServer())
      .get('/oracle/health')
      .expect(200)
      .expect({
        database: 'oracle',
        dbName: 'FREE',
        driver: 'oracledb',
        mode: 'thin',
        serviceName: 'FREEPDB1',
        serverTime: '2026-09-02T00:00:00.000Z',
        status: 'ok',
      });

    expect(oracleServiceMock.getHealth).toHaveBeenCalledOnce();
  });

  it('requires ADMIN authentication for POST /oracle/feasibility/read-write', async () => {
    await request(app.getHttpServer())
      .post('/oracle/feasibility/read-write')
      .send({ ignored: true })
      .expect(401);

    await request(app.getHttpServer())
      .post('/oracle/feasibility/read-write')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ ignored: true })
      .expect(403);

    expect(oracleServiceMock.runReadWriteProbe).not.toHaveBeenCalled();

    await request(app.getHttpServer())
      .post('/oracle/feasibility/read-write')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ignored: true })
      .expect(201)
      .expect({
        deletedRows: 1,
        probeId: 'mock-probe-id',
        probeValue: 'mock-probe-value',
        status: 'ok',
      });

    expect(oracleServiceMock.runReadWriteProbe).toHaveBeenCalledOnce();
  });

  it('serves the fixed Spatial and Vector routes', async () => {
    await request(app.getHttpServer())
      .get('/oracle/feasibility/spatial')
      .expect(200)
      .expect({
        distance: 1.25,
        from: { latitude: 14.676, longitude: 121.0437 },
        status: 'ok',
        to: { latitude: 14.6507, longitude: 121.0494 },
        units: 'KM',
      });
    await request(app.getHttpServer())
      .get('/oracle/feasibility/vector')
      .expect(200)
      .expect({ dimensions: 3, distance: 1, metric: 'COSINE', status: 'ok' });

    expect(oracleServiceMock.runSpatialProbe).toHaveBeenCalledOnce();
    expect(oracleServiceMock.runVectorProbe).toHaveBeenCalledOnce();
  });
});
