import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Test, type TestingModule } from '@nestjs/testing';
import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppModule } from './../src/app.module.js';
import { OracleAuthRepository } from './../src/auth/oracle-auth.repository.js';
import type { AuthRepository } from './../src/auth/auth.service.js';
import type { AuthUserRecord } from './../src/auth/auth.types.js';
import { ASSETS_REPOSITORY, type AssetsRepository } from './../src/assets/assets.types.js';

class InMemoryAuthRepository implements AuthRepository {
  constructor(public readonly user: AuthUserRecord) {}

  async findByUsername(username: string): Promise<AuthUserRecord | null> {
    return this.user.username === username ? { ...this.user } : null;
  }

  async findActiveById(userId: number): Promise<AuthUserRecord | null> {
    return this.user.userId === userId && this.user.statusCode === 'ACTIVE'
      ? { ...this.user }
      : null;
  }

  async updateLastLogin(): Promise<void> {}
}

describe('M6 asset read routes', () => {
  let app: INestApplication;
  let password: string;
  let repository: InMemoryAuthRepository;
  let assetsRepository: AssetsRepository;
  let token: string;

  beforeEach(async () => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('RESQCITY_JWT_SECRET', randomBytes(32).toString('base64url'));
    vi.stubEnv('RESQCITY_JWT_TTL_SECONDS', '300');
    password = randomUUID();
    repository = new InMemoryAuthRepository({
      userId: 7,
      username: 'SIM-OP-01',
      email: 'operator@example.test',
      displayName: 'Synthetic Operator',
      roleCode: 'OPERATOR',
      statusCode: 'ACTIVE',
      passwordHash: await bcrypt.hash(password, 4),
    });
    assetsRepository = {
      listTeams: vi.fn().mockResolvedValue([]),
      listResponders: vi.fn().mockResolvedValue([]),
      listVehicles: vi.fn().mockResolvedValue([]),
      listEvacuationCenters: vi.fn().mockResolvedValue([]),
      listHospitals: vi.fn().mockResolvedValue([]),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(OracleAuthRepository)
      .useValue(repository)
      .overrideProvider(ASSETS_REPOSITORY)
      .useValue(assetsRepository)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: repository.user.username, password });
    expect(login.status).toBe(200);
    token = login.body.accessToken as string;
  });

  afterEach(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  it('requires authentication for every asset and facility read route', async () => {
    const responses = await Promise.all([
      request(app.getHttpServer()).get('/api/assets/teams'),
      request(app.getHttpServer()).get('/api/assets/responders'),
      request(app.getHttpServer()).get('/api/assets/vehicles'),
      request(app.getHttpServer()).get('/api/facilities/evacuation-centers'),
      request(app.getHttpServer()).get('/api/facilities/hospitals'),
    ]);

    expect(responses.map((response) => response.status)).toEqual([
      401,
      401,
      401,
      401,
      401,
    ]);
  });

  it('returns the server-backed team, responder, vehicle, evacuation, and hospital read models', async () => {
    const responses = await Promise.all([
      request(app.getHttpServer())
        .get('/api/assets/teams')
        .set('Authorization', `Bearer ${token}`),
      request(app.getHttpServer())
        .get('/api/assets/responders')
        .set('Authorization', `Bearer ${token}`),
      request(app.getHttpServer())
        .get('/api/assets/vehicles')
        .set('Authorization', `Bearer ${token}`),
      request(app.getHttpServer())
        .get('/api/facilities/evacuation-centers')
        .set('Authorization', `Bearer ${token}`),
      request(app.getHttpServer())
        .get('/api/facilities/hospitals')
        .set('Authorization', `Bearer ${token}`),
    ]);

    expect(responses.every((response) => response.status === 200)).toBe(true);
    expect(responses.every((response) => Array.isArray(response.body))).toBe(true);
  });

  it('allows resource managers to read operational assets but rejects citizens', async () => {
    repository.user.roleCode = 'RESOURCE_MANAGER';
    const manager = await request(app.getHttpServer())
      .get('/api/assets/teams')
      .set('Authorization', `Bearer ${token}`);
    expect(manager.status).toBe(200);

    repository.user.roleCode = 'CITIZEN';
    const citizen = await request(app.getHttpServer())
      .get('/api/assets/teams')
      .set('Authorization', `Bearer ${token}`);
    expect(citizen.status).toBe(403);
    expect(assetsRepository.listTeams).toHaveBeenCalledTimes(1);
  });
});
