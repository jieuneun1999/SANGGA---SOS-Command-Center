import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { describe, expect, it, afterEach, vi } from 'vitest';

import { AuthService, type AuthRepository } from './auth.service.js';
import { JwtTokenService } from './jwt-token.service.js';
import { SessionRevocationService } from './session-revocation.service.js';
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
    tokenVersion: 1,
    ...overrides,
  };
}

function repositoryFor(user: AuthUserRecord | null): AuthRepository {
  return {
    findByUsername: vi.fn(async (username: string) =>
      user && username === user.username ? user : null,
    ),
    findActiveById: vi.fn(async (userId: number) =>
      user && user.userId === userId && user.statusCode === 'ACTIVE'
        ? user
        : null,
    ),
    updateLastLogin: vi.fn().mockResolvedValue(undefined),
    incrementTokenVersion: vi.fn().mockResolvedValue(undefined),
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
      statusCode: 'DISABLED',
    });
    const service = new AuthService(repositoryFor(user), new JwtTokenService());

    await expect(
      service.login({ username: user.username, password }),
    ).rejects.toMatchObject({ getStatus: expect.any(Function) });
  });

  it('rejects CITIZEN and RESOURCE_MANAGER roles on login and token authentication', async () => {
    configureJwt();
    const password = randomUUID();
    const hash = await bcrypt.hash(password, 4);
    const tokens = new JwtTokenService();

    for (const nonStaffRole of ['CITIZEN', 'RESOURCE_MANAGER']) {
      const user = activeUser({
        roleCode: nonStaffRole,
        passwordHash: hash,
      });
      const repository = repositoryFor(user);
      const service = new AuthService(repository, tokens);

      await expect(
        service.login({ username: user.username, password }),
      ).rejects.toMatchObject({ status: 401 });
      expect(repository.updateLastLogin).not.toHaveBeenCalled();

      const mintedToken = await tokens.sign(user.userId, 1);
      await expect(service.authenticateToken(mintedToken)).rejects.toMatchObject(
        { status: 401 },
      );
    }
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

  it('revalidates the current active Oracle staff role instead of trusting token claims', async () => {
    configureJwt();
    const user = activeUser({ passwordHash: await bcrypt.hash(randomUUID(), 4) });
    const repository = repositoryFor(user);
    const service = new AuthService(repository, new JwtTokenService());
    const token = await service.issueToken(user);
    const promoted = activeUser({ roleCode: 'ADMIN' });
    vi.mocked(repository.findActiveById).mockResolvedValue(promoted);

    const actor = await service.authenticateToken(token);

    expect(actor.userId).toBe(7);
    expect(actor.role).toBe('ADMIN');
    expect(repository.findActiveById).toHaveBeenCalledWith(7);
  });

  it('rejects tokens whose tokenVersion no longer matches the persisted user record', async () => {
    configureJwt();
    const user = activeUser({ tokenVersion: 2 });
    const repository = repositoryFor(user);
    const service = new AuthService(repository, new JwtTokenService());
    const token = await service.issueToken(user);

    vi.mocked(repository.findActiveById).mockResolvedValue(
      activeUser({ tokenVersion: 3 }),
    );

    await expect(service.authenticateToken(token)).rejects.toMatchObject({
      status: 401,
    });
  });

  it('increments tokenVersion and revokes active sockets on logout', async () => {
    configureJwt();
    const repository = repositoryFor(activeUser());
    const revocation = new SessionRevocationService();
    const disconnectSpy = vi.fn();
    revocation.registerDisconnectHandler(disconnectSpy);
    const service = new AuthService(
      repository,
      new JwtTokenService(),
      revocation,
    );

    const result = await service.logout(7);

    expect(result).toEqual({ status: 'ok' });
    expect(repository.incrementTokenVersion).toHaveBeenCalledWith(7);
    expect(disconnectSpy).toHaveBeenCalledWith(7);
  });
});
