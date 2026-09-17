import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { RolesGuard } from './roles.guard.js';
import { Role } from './auth.types.js';

function contextFor(role: Role): ExecutionContext {
  return {
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({
      getRequest: () => ({ user: { userId: 7, role } }),
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  it('rejects an authenticated actor whose server-revalidated role is not allowed', () => {
    const reflector = {
      getAllAndOverride: () => [Role.OPERATOR],
    };
    const guard = new RolesGuard(reflector as never);

    expect(() => guard.canActivate(contextFor(Role.CITIZEN))).toThrow(
      ForbiddenException,
    );
  });

  it('allows an actor with one of the declared exact roles', () => {
    const reflector = {
      getAllAndOverride: () => [Role.OPERATOR, Role.ADMIN],
    };
    const guard = new RolesGuard(reflector as never);

    expect(guard.canActivate(contextFor(Role.ADMIN))).toBe(true);
  });
});
