import { randomBytes } from 'node:crypto';
import { describe, expect, it, afterEach, vi } from 'vitest';

import { JwtTokenService } from './jwt-token.service.js';

describe('JwtTokenService', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('issues a signed short-lived token whose subject is the Oracle USER_ID', async () => {
    vi.stubEnv('RESQCITY_JWT_SECRET', randomBytes(32).toString('base64url'));
    vi.stubEnv('RESQCITY_JWT_TTL_SECONDS', '120');
    const service = new JwtTokenService();

    const token = await service.sign(42);
    const claims = await service.verify(token);

    expect(claims.userId).toBe(42);
    expect(claims.expiresAt - claims.issuedAt).toBe(120);
  });

  it('rejects tampered tokens and does not return their claims', async () => {
    vi.stubEnv('RESQCITY_JWT_SECRET', randomBytes(32).toString('base64url'));
    const service = new JwtTokenService();
    const token = await service.sign(42);
    const tampered = `${token.slice(0, -1)}${token.endsWith('a') ? 'b' : 'a'}`;

    await expect(service.verify(tampered)).rejects.toMatchObject({
      getStatus: expect.any(Function),
    });
  });
});
