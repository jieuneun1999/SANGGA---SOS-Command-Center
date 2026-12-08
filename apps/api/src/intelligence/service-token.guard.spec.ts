import type { ExecutionContext } from '@nestjs/common';
import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  ServiceTokenGuard,
  verifyServiceTokenValue,
} from './service-token.guard.js';

function mockContext(
  headers: Record<string, string | string[] | undefined>,
): { context: ExecutionContext; request: Record<string, unknown> } {
  const request: Record<string, unknown> = { headers };
  const context = {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
  return { context, request };
}

describe('ServiceTokenGuard', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('rejects requests with 503 when SANGGA_N8N_SERVICE_TOKEN is unconfigured', () => {
    vi.stubEnv('SANGGA_N8N_SERVICE_TOKEN', '');
    const guard = new ServiceTokenGuard();
    const { context } = mockContext({
      'x-sangga-service-token': 'some-token',
    });

    expect(() => guard.canActivate(context)).toThrow(
      ServiceUnavailableException,
    );
  });

  it('rejects missing, empty, or mismatched tokens and never accepts staff Bearer JWTs', () => {
    const env = { SANGGA_N8N_SERVICE_TOKEN: 'sangga-secret-token-123456' };

    expect(() => verifyServiceTokenValue(undefined, env)).toThrow(
      UnauthorizedException,
    );
    expect(() => verifyServiceTokenValue('', env)).toThrow(
      UnauthorizedException,
    );
    expect(() =>
      verifyServiceTokenValue(['sangga-secret-token-123456'], env),
    ).toThrow(UnauthorizedException);
    expect(() => verifyServiceTokenValue('wrong-token', env)).toThrow(
      UnauthorizedException,
    );
    expect(() =>
      verifyServiceTokenValue('sangga-secret-token-123457', env),
    ).toThrow(UnauthorizedException);

    vi.stubEnv('SANGGA_N8N_SERVICE_TOKEN', 'sangga-secret-token-123456');
    const guard = new ServiceTokenGuard();
    const { context } = mockContext({
      authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.staff-jwt.sig',
    });
    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it('accepts an exact matching service token without granting request.user privileges', () => {
    vi.stubEnv('SANGGA_N8N_SERVICE_TOKEN', 'sangga-secret-token-123456');
    const guard = new ServiceTokenGuard();
    const { context, request } = mockContext({
      'x-sangga-service-token': 'sangga-secret-token-123456',
    });

    expect(guard.canActivate(context)).toBe(true);
    expect(request.user).toBeUndefined();
  });
});
