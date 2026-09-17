import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { JwtAuthGuard } from './jwt-auth.guard.js';
import { Role, type AuthenticatedActor } from './auth.types.js';

const actor: AuthenticatedActor = {
  userId: 7,
  username: 'SIM-OP-01',
  email: 'operator@example.test',
  displayName: 'Synthetic Operator',
  role: Role.OPERATOR,
};

function contextFor(authorization?: string): ExecutionContext {
  const request: { headers: Record<string, string>; user?: AuthenticatedActor } = {
    headers: authorization ? { authorization } : {},
  };
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard', () => {
  it('returns 401 when the authorization header is missing', async () => {
    const authService = { authenticateToken: vi.fn() };
    const guard = new JwtAuthGuard(authService as never);

    await expect(guard.canActivate(contextFor())).rejects.toThrow(
      UnauthorizedException,
    );
    expect(authService.authenticateToken).not.toHaveBeenCalled();
  });

  it('attaches the actor returned by Oracle-backed revalidation for a valid bearer token', async () => {
    const authService = {
      authenticateToken: vi.fn().mockResolvedValue(actor),
    };
    const guard = new JwtAuthGuard(authService as never);
    const context = contextFor('Bearer signed-token');

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(authService.authenticateToken).toHaveBeenCalledWith('signed-token');
  });
});
