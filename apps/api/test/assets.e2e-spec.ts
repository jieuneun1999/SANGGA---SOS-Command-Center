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
import { JwtTokenService } from './../src/auth/jwt-token.service.js';
import { ASSETS_REPOSITORY, type AssetsRepository } from './../src/assets/assets.types.js';

class InMemoryAuthRepository implements AuthRepository {
  constructor(public readonly users: AuthUserRecord[]) {}

  get user(): AuthUserRecord {
    return this.users[0];
  }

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

describe('M6 asset read routes', () => {
  let app: INestApplication;
  let password: string;
  let repository: InMemoryAuthRepository;
  let jwtTokens: JwtTokenService;
  let assetsRepository: AssetsRepository;
  let token: string;

  beforeEach(async () => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('RESQCITY_JWT_SECRET', randomBytes(32).toString('base64url'));
    vi.stubEnv('RESQCITY_JWT_TTL_SECONDS', '300');
    password = randomUUID();
    const hash = await bcrypt.hash(password, 4);
    repository = new InMemoryAuthRepository([
      {
        userId: 7,
        username: 'SIM-OP-01',
        email: 'operator@example.test',
        displayName: 'Synthetic Operator',
        roleCode: 'OPERATOR',
        statusCode: 'ACTIVE',
        passwordHash: hash,
        tokenVersion: 1,
      },
      {
        userId: 8,
        username: 'SIM-RM-01',
        email: 'rm@example.test',
        displayName: 'Legacy RM',
        roleCode: 'RESOURCE_MANAGER',
        statusCode: 'ACTIVE',
        passwordHash: hash,
        tokenVersion: 1,
      },
      {
        userId: 9,
        username: 'SIM-CITIZEN-01',
        email: 'citizen@example.test',
        displayName: 'Citizen',
        roleCode: 'CITIZEN',
        statusCode: 'ACTIVE',
        passwordHash: hash,
        tokenVersion: 1,
      },
    ]);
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
    jwtTokens = moduleFixture.get(JwtTokenService);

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

  it('allows ADMIN and OPERATOR but rejects RESOURCE_MANAGER and CITIZEN', async () => {
    repository.user.roleCode = 'ADMIN';
    const adminRes = await request(app.getHttpServer())
      .get('/api/assets/teams')
      .set('Authorization', `Bearer ${token}`);
    expect(adminRes.status).toBe(200);

    const forgedRmToken = await jwtTokens.sign(8, 1);
    const rmRes = await request(app.getHttpServer())
      .get('/api/assets/teams')
      .set('Authorization', `Bearer ${forgedRmToken}`);
    expect(rmRes.status).toBe(401);

    const forgedCitizenToken = await jwtTokens.sign(9, 1);
    const citizenRes = await request(app.getHttpServer())
      .get('/api/assets/teams')
      .set('Authorization', `Bearer ${forgedCitizenToken}`);
    expect(citizenRes.status).toBe(401);
    expect(assetsRepository.listTeams).toHaveBeenCalledTimes(1);
  });
});
