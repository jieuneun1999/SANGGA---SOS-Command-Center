import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Test, type TestingModule } from '@nestjs/testing';
import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppModule } from './../src/app.module.js';
import {
  AUTH_REPOSITORY,
  type AuthRepository,
} from './../src/auth/auth.service.js';
import type { AuthUserRecord } from './../src/auth/auth.types.js';
import { JwtTokenService } from './../src/auth/jwt-token.service.js';

class InMemoryAuthRepository implements AuthRepository {
  public lastLoginUserId: number | undefined;
  public users: AuthUserRecord[];

  constructor(user: AuthUserRecord, extraUsers: AuthUserRecord[] = []) {
    this.users = [user, ...extraUsers];
  }

  get user(): AuthUserRecord {
    return this.users[0];
  }

  async findByUsername(username: string): Promise<AuthUserRecord | null> {
    const found = this.users.find((u) => u.username === username);
    return found ? { ...found } : null;
  }

  async findActiveById(userId: number): Promise<AuthUserRecord | null> {
    const found = this.users.find(
      (u) => u.userId === userId && u.statusCode === 'ACTIVE',
    );
    return found ? { ...found } : null;
  }

  async updateLastLogin(userId: number): Promise<void> {
    this.lastLoginUserId = userId;
  }

  async incrementTokenVersion(userId: number): Promise<void> {
    const found = this.users.find((u) => u.userId === userId);
    if (found) {
      found.tokenVersion = (found.tokenVersion ?? 1) + 1;
    }
  }
}

describe('CP2 authentication routes (e2e)', () => {
  let app: INestApplication;
  let repository: InMemoryAuthRepository;
  let jwtTokens: JwtTokenService;
  let password: string;

  beforeEach(async () => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('RESQCITY_JWT_SECRET', randomBytes(32).toString('base64url'));
    vi.stubEnv('RESQCITY_JWT_TTL_SECONDS', '300');
    vi.stubEnv('RESQCITY_LOGIN_RATE_MAX_ATTEMPTS', '3');
    vi.stubEnv('RESQCITY_LOGIN_RATE_WINDOW_SECONDS', '1');
    password = randomUUID();
    const passwordHash = await bcrypt.hash(password, 4);
    repository = new InMemoryAuthRepository(
      {
        userId: 7,
        username: 'SIM-OP-01',
        email: 'operator@example.test',
        displayName: 'Synthetic Operator',
        roleCode: 'OPERATOR',
        statusCode: 'ACTIVE',
        passwordHash,
        tokenVersion: 1,
      },
      [
        {
          userId: 8,
          username: 'SIM-CITIZEN-01',
          email: 'citizen@example.test',
          displayName: 'Synthetic Citizen',
          roleCode: 'CITIZEN',
          statusCode: 'ACTIVE',
          passwordHash,
          tokenVersion: 1,
        },
        {
          userId: 9,
          username: 'SIM-RM-01',
          email: 'rm@example.test',
          displayName: 'Synthetic RM',
          roleCode: 'RESOURCE_MANAGER',
          statusCode: 'ACTIVE',
          passwordHash,
          tokenVersion: 1,
        },
      ],
    );

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AUTH_REPOSITORY)
      .useValue(repository)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    jwtTokens = moduleFixture.get(JwtTokenService);
  });

  afterEach(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  it('logs in with a bcrypt password and returns a safe user DTO', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('X-Correlation-Id', 'auth-login-001')
      .send({ username: repository.user.username, password });

    expect(response.status).toBe(200);
    expect(response.headers['x-correlation-id']).toBe('auth-login-001');
    expect(response.body).toEqual({
      accessToken: expect.stringMatching(/^[^.]+\.[^.]+\.[^.]+$/),
      expiresIn: 300,
      tokenType: 'Bearer',
      user: {
        userId: 7,
        username: 'SIM-OP-01',
        email: 'operator@example.test',
        displayName: 'Synthetic Operator',
        role: 'OPERATOR',
      },
    });
    expect(JSON.stringify(response.body)).not.toMatch(/passwordHash|password/i);
    expect(repository.lastLoginUserId).toBe(7);
  });

  it('rejects CITIZEN and RESOURCE_MANAGER roles at login and token authentication', async () => {
    for (const [userId, username] of [
      [8, 'SIM-CITIZEN-01'],
      [9, 'SIM-RM-01'],
    ] as const) {
      const login = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username, password });
      expect(login.status).toBe(401);
      expect(login.body.error.code).toBe('AUTH_REQUIRED');

      const minted = await jwtTokens.sign(userId, 1);
      const me = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${minted}`);
      expect(me.status).toBe(401);
      expect(me.body.error.code).toBe('AUTH_REQUIRED');
    }
  });

  it('returns one safe 401 contract for a wrong password and a missing account', async () => {
    const wrong = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: repository.user.username, password: randomUUID() });
    const missing = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'missing-user', password });

    expect(wrong.status).toBe(401);
    expect(missing.status).toBe(401);
    expect(wrong.body.error.code).toBe('AUTH_REQUIRED');
    expect(missing.body.error.code).toBe('AUTH_REQUIRED');
    expect(wrong.body).toEqual({
      error: {
        code: 'AUTH_REQUIRED',
        correlationId: expect.any(String),
        message: 'Authentication is required.',
        retryable: false,
      },
    });
    expect(JSON.stringify(wrong.body)).not.toMatch(/passwordHash|password|bcrypt/i);
  });

  it('counts malformed and invalid attempts together, returns a safe 429, and recovers after the window', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const malformed = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: repository.user.username });
      const invalidOne = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: repository.user.username, password: randomUUID() });
      const invalidTwo = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: repository.user.username, password: randomUUID() });
      const limited = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: repository.user.username, password: randomUUID() });

      expect(malformed.status).toBe(400);
      expect(invalidOne.status).toBe(401);
      expect(invalidTwo.status).toBe(401);
      expect(limited.status).toBe(429);
      expect(limited.headers['retry-after']).toBe('1');
      expect(limited.body).toEqual({
        error: {
          code: 'AUTH_RATE_LIMITED',
          correlationId: expect.any(String),
          message: 'Too many login attempts. Try again later.',
          retryable: true,
        },
      });
      expect(JSON.stringify(limited.body)).not.toMatch(
        /password|token|secret|connectionString|privateKey/i,
      );

      vi.setSystemTime(Date.now() + 1_000);
      const recovered = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: repository.user.username, password });
      expect(recovered.status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });

  it('requires a valid bearer token for the current-user route', async () => {
    const missing = await request(app.getHttpServer()).get('/api/auth/me');
    const invalid = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not-a-signed-token');

    expect(missing.status).toBe(401);
    expect(invalid.status).toBe(401);
    expect(missing.body.error.code).toBe('AUTH_REQUIRED');
    expect(invalid.body.error.code).toBe('AUTH_REQUIRED');
  });

  it('returns the server-derived active actor, invalidates tokens on logout, and rejects deactivation', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: repository.user.username, password });
    const token = login.body.accessToken as string;

    const current = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(current.status).toBe(200);
    expect(current.body).toEqual({
      user: {
        userId: 7,
        username: 'SIM-OP-01',
        email: 'operator@example.test',
        displayName: 'Synthetic Operator',
        role: 'OPERATOR',
      },
    });

    const logout = await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logout.status).toBe(200);
    expect(repository.user.tokenVersion).toBe(2);

    const revokedAfterLogout = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(revokedAfterLogout.status).toBe(401);
    expect(revokedAfterLogout.body.error.code).toBe('AUTH_REQUIRED');

    const relogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: repository.user.username, password });
    const nextToken = relogin.body.accessToken as string;

    repository.user.statusCode = 'DISABLED';
    const inactive = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${nextToken}`);
    expect(inactive.status).toBe(401);
    expect(inactive.body.error.code).toBe('AUTH_REQUIRED');
  });
});
