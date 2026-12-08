import { randomBytes } from 'node:crypto';
import { SignJWT } from 'jose';
import { describe, expect, it, afterEach, vi } from 'vitest';

import { JwtTokenService } from './jwt-token.service.js';

describe('JwtTokenService', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('issues a signed short-lived token whose subject is the Oracle USER_ID and includes tokenVersion', async () => {
    vi.stubEnv('RESQCITY_JWT_SECRET', randomBytes(32).toString('base64url'));
    vi.stubEnv('RESQCITY_JWT_TTL_SECONDS', '120');
    const service = new JwtTokenService();

    const token = await service.sign(42, 3);
    const claims = await service.verify(token);

    expect(claims.userId).toBe(42);
    expect(claims.tokenVersion).toBe(3);
    expect(claims.expiresAt - claims.issuedAt).toBe(120);
  });

  it('rejects tampered tokens and tokens missing a valid tokenVersion claim', async () => {
    const secret = randomBytes(32).toString('base64url');
    vi.stubEnv('RESQCITY_JWT_SECRET', secret);
    const service = new JwtTokenService();
    const token = await service.sign(42);
    const [header, payload, signature] = token.split('.');
    const tamperedSignature = `${signature[0] === 'a' ? 'b' : 'a'}${signature.slice(1)}`;
    const tampered = `${header}.${payload}.${tamperedSignature}`;

    await expect(service.verify(tampered)).rejects.toMatchObject({
      getStatus: expect.any(Function),
    });

    const legacyToken = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject('42')
      .setIssuedAt()
      .setExpirationTime('120s')
      .sign(new TextEncoder().encode(secret));

    await expect(service.verify(legacyToken)).rejects.toMatchObject({
      status: 401,
    });
  });
});
