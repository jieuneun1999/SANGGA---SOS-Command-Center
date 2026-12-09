import { describe, expect, it } from 'vitest';

import {
  validateCreateVehiclePayload,
  validateUpdateResourcePayload,
  validateUpdateTeamPayload,
  validateUpdateVehiclePayload,
} from './admin.contract.js';
import {
  parseCapabilityCode,
  validateAssignCapabilityPayload,
  validateCreateHoldingPayload,
  validateCreateResponderPayload,
  validateUpdateResponderPayload,
} from './admin-master.contract.js';

describe('admin update contracts reject creation-only codes', () => {
  it('rejects immutable codes on update and accepts the mutable fields alone', () => {
    expect(validateUpdateTeamPayload({ teamCode: 'X', teamName: 'A' })).toEqual({
      success: false,
      errors: ['unsupported field: teamCode'],
    });
    expect(validateUpdateVehiclePayload({ vehicleCode: 'X', capacity: 2 }).success).toBe(false);
    expect(validateUpdateResourcePayload({ resourceCode: 'X', resourceName: 'A' }).success).toBe(false);
    expect(validateUpdateTeamPayload({ teamName: 'A' }).success).toBe(true);
  });

  it('preserves descriptive vehicle type casing instead of uppercasing it', () => {
    const created = validateCreateVehiclePayload({ vehicleCode: 'v-1', vehicleType: 'Rescue utility vehicle', plateNumber: 'abc' });
    expect(created.success && created.data.vehicleType).toBe('Rescue utility vehicle');
    const updated = validateUpdateVehiclePayload({ vehicleType: 'Ambulance response vehicle' });
    expect(updated.success && updated.data.vehicleType).toBe('Ambulance response vehicle');
  });
});

describe('responder contracts', () => {
  it('normalizes a valid responder and defaults to AVAILABLE with no team', () => {
    expect(validateCreateResponderPayload({ responderCode: 'demo-rsp-01', displayName: ' Ana ' })).toEqual({
      success: true,
      data: { responderCode: 'DEMO-RSP-01', displayName: 'Ana', teamId: null, statusCode: 'AVAILABLE', contactNumber: null },
    });
  });

  it('rejects dispatch-driven statuses and malformed codes', () => {
    expect(validateCreateResponderPayload({ responderCode: 'A B', displayName: 'x' }).success).toBe(false);
    expect(validateUpdateResponderPayload({ statusCode: 'EN_ROUTE' }).success).toBe(false);
    expect(validateUpdateResponderPayload({}).success).toBe(false);
    expect(validateUpdateResponderPayload({ teamId: null }).success).toBe(true);
  });

  it('validates capability metadata and codes', () => {
    expect(parseCapabilityCode('water_rescue')).toBe('WATER_RESCUE');
    expect(parseCapabilityCode('drop table')).toBeNull();
    expect(validateAssignCapabilityPayload(undefined).success).toBe(true);
    expect(validateAssignCapabilityPayload({ proficiencyLevel: 6 }).success).toBe(false);
    expect(
      validateAssignCapabilityPayload({ certifiedAt: '2026-05-01', expiresAt: '2026-01-01' }).success,
    ).toBe(false);
  });
});

describe('inventory holding contract', () => {
  it('requires a resource and a typed holder', () => {
    expect(validateCreateHoldingPayload({ resourceId: 3, holderType: 'TEAM', holderId: 41 }).success).toBe(true);
    expect(validateCreateHoldingPayload({ resourceId: 3, holderType: 'WAREHOUSE', holderId: 41 }).success).toBe(false);
    expect(
      validateCreateHoldingPayload({ resourceId: 3, holderType: 'TEAM', holderId: 41, quantityOnHand: 50 }).success,
    ).toBe(false);
  });
});
