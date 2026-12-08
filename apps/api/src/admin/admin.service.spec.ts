import { ConflictException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { describe, expect, it, vi } from 'vitest';

import { Role, type AuthenticatedActor } from '../auth/auth.types.js';
import { CorrelationContext } from '../common/correlation-context.js';
import type { AdminRepository, StaffUser } from './admin.types.js';
import { AdminService } from './admin.service.js';
import { OracleAdminRepository } from './oracle-admin.repository.js';

const adminActor: AuthenticatedActor = {
  userId: 1,
  username: 'SIM-ADMIN-01',
  email: 'admin@example.test',
  displayName: 'Lead Admin',
  role: Role.ADMIN,
};

function makeStaff(overrides: Partial<StaffUser> = {}): StaffUser {
  return {
    userId: 12,
    username: 'dispatcher.one',
    email: 'dispatcher@example.test',
    displayName: 'Dispatcher One',
    roleCode: 'OPERATOR',
    statusCode: 'ACTIVE',
    tokenVersion: 1,
    lastLoginAt: null,
    createdAt: '2026-12-02T00:00:00.000Z',
    updatedAt: '2026-12-02T00:00:00.000Z',
    ...overrides,
  };
}

function mockAdminRepo(): AdminRepository {
  return {
    listStaff: vi.fn().mockResolvedValue([]),
    findStaffById: vi.fn().mockResolvedValue(null),
    createStaff: vi.fn().mockResolvedValue(makeStaff()),
    updateStaff: vi.fn().mockResolvedValue({
      staff: makeStaff({ statusCode: 'DISABLED', tokenVersion: 2 }),
      sessionRevoked: true,
    }),
    resetStaffPassword: vi.fn().mockResolvedValue({
      userId: 12,
      resetAt: '2026-12-02T01:00:00.000Z',
      status: 'ok',
    }),
    listAudit: vi.fn().mockResolvedValue([]),
    createTeam: vi.fn(),
    updateTeam: vi.fn(),
    createVehicle: vi.fn(),
    updateVehicle: vi.fn(),
    listResources: vi.fn().mockResolvedValue([]),
    createResource: vi.fn(),
    updateResource: vi.fn(),
  };
}

describe('AdminService', () => {
  it('hashes staff passwords with bcrypt cost >= 10 and never forwards plaintext passwords', async () => {
    const repo = mockAdminRepo();
    const service = new AdminService(repo, new CorrelationContext());

    const created = await service.createStaff(
      {
        username: 'dispatcher.one',
        password: 'super-secret-password',
        roleCode: 'OPERATOR',
        displayName: 'Dispatcher One',
        email: 'dispatcher@example.test',
      },
      adminActor,
    );

    expect(created).not.toHaveProperty('passwordHash');
    const [persisted] = vi.mocked(repo.createStaff).mock.calls[0];
    expect(persisted.passwordHash).not.toBe('super-secret-password');
    expect(bcrypt.getRounds(persisted.passwordHash)).toBeGreaterThanOrEqual(10);
    await expect(
      bcrypt.compare('super-secret-password', persisted.passwordHash),
    ).resolves.toBe(true);
  });

  it('disconnects active sockets via SosGateway when disabling/demoting staff or resetting password', async () => {
    const repo = mockAdminRepo();
    const sosGateway = { disconnectUser: vi.fn() };
    const service = new AdminService(
      repo,
      new CorrelationContext(),
      sosGateway as never,
    );

    await service.updateStaff(12, { statusCode: 'DISABLED' }, adminActor);
    expect(sosGateway.disconnectUser).toHaveBeenCalledWith(12);

    await service.resetStaffPassword(12, 'new-strong-password', adminActor);
    expect(sosGateway.disconnectUser).toHaveBeenCalledTimes(2);
    const [, hash] = vi.mocked(repo.resetStaffPassword).mock.calls[0];
    expect(bcrypt.getRounds(hash)).toBeGreaterThanOrEqual(10);
  });

  it('does not disconnect sockets when non-revoking staff update occurs', async () => {
    const repo = mockAdminRepo();
    vi.mocked(repo.updateStaff).mockResolvedValueOnce({
      staff: makeStaff({ displayName: 'Renamed Dispatcher' }),
      sessionRevoked: false,
    });
    const sosGateway = { disconnectUser: vi.fn() };
    const service = new AdminService(
      repo,
      new CorrelationContext(),
      sosGateway as never,
    );

    await service.updateStaff(
      12,
      { displayName: 'Renamed Dispatcher' },
      adminActor,
    );
    expect(sosGateway.disconnectUser).not.toHaveBeenCalled();
  });
});

describe('OracleAdminRepository invariants', () => {
  it('locks active admins and rejects disabling or demoting the last active ADMIN with 409 Conflict', async () => {
    const execute = vi.fn(async (sql: string) => {
      if (sql.includes('FOR UPDATE')) {
        return {
          rows: [
            {
              userId: 1,
              username: 'SIM-ADMIN-01',
              email: 'admin@example.test',
              displayName: 'Lead Admin',
              roleCode: 'ADMIN',
              statusCode: 'ACTIVE',
              tokenVersion: 1,
            },
          ],
        };
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    });
    const transactions = {
      runInTransaction: vi.fn(
        async (_ctx: unknown, work: (conn: unknown) => Promise<unknown>) =>
          work({ execute }),
      ),
    };
    const repo = new OracleAdminRepository(
      { getConnection: vi.fn() } as never,
      transactions as never,
    );

    await expect(
      repo.updateStaff(1, { statusCode: 'DISABLED' }, 1, 'corr-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      repo.updateStaff(1, { roleCode: 'OPERATOR' }, 1, 'corr-2'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects modifying a team or vehicle that has active dispatches', async () => {
    const execute = vi.fn(async (sql: string) => {
      if (sql.includes('FROM RESQCITY_APP.RESPONDER_TEAMS')) {
        return {
          rows: [
            {
              teamId: 3,
              teamCode: 'TEAM-3',
              teamName: 'Alpha',
              statusCode: 'DEPLOYED',
              baseLatitude: 14.67,
              baseLongitude: 121.04,
            },
          ],
        };
      }
      if (sql.includes('FROM RESQCITY_APP.VEHICLES')) {
        return {
          rows: [
            {
              vehicleId: 21,
              vehicleCode: 'VEH-21',
              vehicleType: 'AMBULANCE',
              plateNumber: 'ABC-123',
              teamId: 3,
              statusCode: 'ASSIGNED',
              capacity: 4,
              currentLatitude: null,
              currentLongitude: null,
            },
          ],
        };
      }
      if (sql.includes('FROM RESQCITY_APP.DISPATCHES')) {
        return { rows: [{ activeCount: 1 }] };
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    });
    const transactions = {
      runInTransaction: vi.fn(
        async (_ctx: unknown, work: (conn: unknown) => Promise<unknown>) =>
          work({ execute }),
      ),
    };
    const repo = new OracleAdminRepository(
      { getConnection: vi.fn() } as never,
      transactions as never,
    );

    await expect(
      repo.updateTeam(3, { statusCode: 'UNAVAILABLE' }, 1, 'corr-3'),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      repo.updateVehicle(21, { statusCode: 'MAINTENANCE' }, 1, 'corr-4'),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
