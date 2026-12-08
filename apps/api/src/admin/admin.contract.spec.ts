import { describe, expect, it } from 'vitest';

import {
  parsePositiveAdminId,
  validateAuditQuery,
  validateCreateResourcePayload,
  validateCreateStaffPayload,
  validateCreateTeamPayload,
  validateCreateVehiclePayload,
  validateResetPasswordPayload,
  validateStaffQuery,
  validateUpdateResourcePayload,
  validateUpdateStaffPayload,
  validateUpdateTeamPayload,
  validateUpdateVehiclePayload,
} from './admin.contract.js';

describe('Admin boundary contracts', () => {
  it('validates staff queries and rejects non-staff roles', () => {
    expect(
      validateStaffQuery({ search: 'op-1', role: 'operator', status: 'active' }),
    ).toEqual({
      success: true,
      data: { search: 'op-1', role: 'OPERATOR', status: 'ACTIVE' },
    });

    expect(validateStaffQuery({ role: 'CITIZEN' }).success).toBe(false);
    expect(validateStaffQuery({ extra: 'x' }).success).toBe(false);
  });

  it('validates create/update/reset-password staff payloads strictly', () => {
    const valid = validateCreateStaffPayload({
      username: 'dispatcher.one',
      password: 'strong-password-1',
      roleCode: 'operator',
      displayName: 'Dispatcher One',
      email: 'Dispatcher@Example.Test',
    });
    expect(valid).toEqual({
      success: true,
      data: {
        username: 'dispatcher.one',
        password: 'strong-password-1',
        roleCode: 'OPERATOR',
        displayName: 'Dispatcher One',
        email: 'dispatcher@example.test',
      },
    });

    expect(
      validateCreateStaffPayload({
        username: 'citizen',
        password: 'strong-password-1',
        roleCode: 'CITIZEN',
      }).success,
    ).toBe(false);
    expect(
      validateCreateStaffPayload({
        username: 'op2',
        password: 'short',
        roleCode: 'OPERATOR',
      }).success,
    ).toBe(false);

    expect(validateUpdateStaffPayload({}).success).toBe(false);
    expect(
      validateUpdateStaffPayload({
        roleCode: 'ADMIN',
        statusCode: 'DISABLED',
      }),
    ).toEqual({
      success: true,
      data: { roleCode: 'ADMIN', statusCode: 'DISABLED' },
    });

    expect(
      validateResetPasswordPayload({ password: 'new-password-123' }),
    ).toEqual({
      success: true,
      data: { password: 'new-password-123' },
    });
    expect(
      validateResetPasswordPayload({ newPassword: 'new-password-123' }),
    ).toEqual({
      success: true,
      data: { password: 'new-password-123' },
    });
    expect(
      validateResetPasswordPayload({
        password: 'new-password-123',
        newPassword: 'new-password-123',
      }).success,
    ).toBe(false);
  });

  it('validates audit queries and resource master-data payloads', () => {
    expect(
      validateAuditQuery({
        entityType: 'user',
        actionType: 'create_staff',
        limit: '25',
      }),
    ).toEqual({
      success: true,
      data: { entityType: 'USER', actionType: 'CREATE_STAFF', limit: 25 },
    });
    expect(validateAuditQuery({ entityType: 'SOS_REPORT' }).success).toBe(
      false,
    );

    expect(
      validateCreateTeamPayload({
        teamCode: 'team-alpha',
        teamName: 'Alpha Rescue',
        baseLatitude: 14.676,
        baseLongitude: 121.0437,
      }).success,
    ).toBe(true);
    expect(
      validateUpdateTeamPayload({ baseLatitude: 14.676 }).success,
    ).toBe(false);

    expect(
      validateCreateVehiclePayload({
        vehicleCode: 'veh-01',
        vehicleType: 'ambulance',
        plateNumber: 'abc-123',
        teamId: 3,
        capacity: 4,
      }).success,
    ).toBe(true);
    expect(
      validateUpdateVehiclePayload({ statusCode: 'MAINTENANCE' }).success,
    ).toBe(true);

    expect(
      validateCreateResourcePayload({
        resourceCode: 'res-water',
        resourceName: 'Potable Water',
        categoryCode: 'water',
        unitOfMeasure: 'liter',
        minimumStock: 50,
      }).success,
    ).toBe(true);
    expect(
      validateUpdateResourcePayload({ isActive: false }).success,
    ).toBe(true);
    expect(parsePositiveAdminId('42')).toBe(42);
    expect(parsePositiveAdminId('0')).toBeNull();
  });
});
