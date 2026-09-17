import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { describe, expect, it, afterEach, vi } from 'vitest';

import { AuthService, type AuthRepository } from './auth.service.js';
import { JwtTokenService } from './jwt-token.service.js';
import type { AuthUserRecord } from './auth.types.js';

function activeUser(overrides: Partial<AuthUserRecord> = {}): AuthUserRecord {
  return {
    userId: 7,
    username: 'SIM-OP-01',
    email: 'operator@example.test',
    displayName: 'Synthetic Operator',
    roleCode: 'OPERATOR',
    statusCode: 'ACTIVE',
    passwordHash: null,
    ...overrides,
  };
}

function repositoryFor(user: AuthUserRecord | null): AuthRepository {
  return {
    findByUsername: vi.fn(async (username: string) =>
      user && username === user.username ? user : null,
    ),
    findActiveById: vi.fn().mockResolvedValue(user?.statusCode === 'ACTIVE' ? user : null),
    updateLastLogin: vi.fn().mockResolvedValue(undefined),
  };
}

function configureJwt(): void {
  vi.stubEnv('RESQCITY_JWT_SECRET', randomBytes(32).toString('base64url'));
  vi.stubEnv('RESQCITY_JWT_TTL_SECONDS', '300');
}

describe('AuthService', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('verifies a bcrypt password, updates login time, and returns a safe actor/token DTO', async () => {
    configureJwt();
    const password = randomUUID();
    const user = activeUser({ passwordHash: await bcrypt.hash(password, 4) });
    const repository = repositoryFor(user);
    const service = new AuthService(repository, new JwtTokenService());

    const result = await service.login({ username: user.username, password });

    expect(result.tokenType).toBe('Bearer');
    expect(result.expiresIn).toBe(300);
    expect(result.accessToken.split('.')).toHaveLength(3);
    expect(result.user).toEqual({
      userId: 7,
      username: 'SIM-OP-01',
      email: 'operator@example.test',
      displayName: 'Synthetic Operator',
      role: 'OPERATOR',
    });
    expect(result).not.toHaveProperty('passwordHash');
    expect(repository.updateLastLogin).toHaveBeenCalledWith(7);
  });

  it('rejects invalid credentials without revealing whether the account exists', async () => {
    configureJwt();
    const password = randomUUID();
    const user = activeUser({ passwordHash: await bcrypt.hash(password, 4) });
    const service = new AuthService(repositoryFor(user), new JwtTokenService());

    await expect(
      service.login({ username: user.username, password: randomUUID() }),
    ).rejects.toMatchObject({ getStatus: expect.any(Function) });

    await expect(
      service.login({ username: 'missing-user', password }),
    ).rejects.toMatchObject({ getStatus: expect.any(Function) });
  });

  it('rejects inactive users even when their stored bcrypt hash matches', async () => {
    configureJwt();
    const password = randomUUID();
    const user = activeUser({
      passwordHash: await bcrypt.hash(password, 4),
      statusCode: 'INACTIVE',
    });
    const service = new AuthService(repositoryFor(user), new JwtTokenService());

    await expect(
      service.login({ username: user.username, password }),
    ).rejects.toMatchObject({ getStatus: expect.any(Function) });
  });

  it('does not update login time when JWT configuration is unavailable', async () => {
    const password = randomUUID();
    const user = activeUser({ passwordHash: await bcrypt.hash(password, 4) });
    const repository = repositoryFor(user);
    const service = new AuthService(repository, new JwtTokenService());

    await expect(
      service.login({ username: user.username, password }),
    ).rejects.toMatchObject({ getStatus: expect.any(Function) });
    expect(repository.updateLastLogin).not.toHaveBeenCalled();
  });

  it('revalidates the current active Oracle role instead of trusting token claims', async () => {
    configureJwt();
    const user = activeUser({ passwordHash: await bcrypt.hash(randomUUID(), 4) });
    const repository = repositoryFor(user);
    const service = new AuthService(repository, new JwtTokenService());
    const token = await service.issueToken(user);
    const changed = activeUser({ roleCode: 'RESOURCE_MANAGER' });
    vi.mocked(repository.findActiveById).mockResolvedValue(changed);

    const actor = await service.authenticateToken(token);

    expect(actor.userId).toBe(7);
    expect(actor.role).toBe('RESOURCE_MANAGER');
    expect(repository.findActiveById).toHaveBeenCalledWith(7);
  });
});
