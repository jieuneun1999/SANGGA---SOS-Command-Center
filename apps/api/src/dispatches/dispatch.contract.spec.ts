import { describe, expect, it } from 'vitest';

import {
  canonicalDispatchCommandFingerprint,
  normalizeIdempotencyKey,
  parsePositiveDispatchId,
  validateApproveDispatchPayload,
  validateCreateDispatchPayload,
  validateLifecycleCommandPayload,
  validateCancelDispatchPayload,
} from './dispatch.contract.js';

describe('dispatch request contracts', () => {
  it('accepts a recommendation and sorts distinct resource requests in id order', () => {
    expect(
      validateCreateDispatchPayload({
        incidentId: 44,
        teamId: 7,
        responderId: null,
        vehicleId: 12,
        resourceRequests: [
          { inventoryId: 305, quantity: 5 },
          { inventoryId: 201, quantity: 2.5 },
          { inventoryId: 402, quantity: 1.25 },
        ],
      }),
    ).toEqual({
      success: true,
      data: {
        incidentId: 44,
        teamId: 7,
        responderId: null,
        vehicleId: 12,
        resourceRequests: [
          { inventoryId: 201, quantity: 2.5 },
          { inventoryId: 305, quantity: 5 },
          { inventoryId: 402, quantity: 1.25 },
        ],
      },
    });
  });

  it('rejects duplicate inventory ids rather than silently combining reservations', () => {
    const result = validateApproveDispatchPayload({
      resourceRequests: [
        { inventoryId: 305, quantity: 1 },
        { inventoryId: 305, quantity: 0.5 },
      ],
    });

    expect(result.success).toBe(false);
    if (!result.success)
      expect(result.errors).toContain(
        'resourceRequests contains duplicate inventoryId values',
      );
  });

  it('allows an explicit empty approval resource list and canonicalizes idempotency inputs', () => {
    expect(validateApproveDispatchPayload({})).toEqual({
      success: true,
      data: { resourceRequests: [] },
    });
    expect(
      normalizeIdempotencyKey('550E8400-E29B-41D4-A716-446655440000'),
    ).toBe('550e8400-e29b-41d4-a716-446655440000');
    expect(
      canonicalDispatchCommandFingerprint('DISPATCH_APPROVE', 44, {
        resourceRequests: [{ inventoryId: 201, quantity: 2 }],
      }),
    ).toMatch(/^[0-9a-f]{64}$/);
  });

  it('fingerprints equivalent resource-request orderings identically', () => {
    const first = canonicalDispatchCommandFingerprint('DISPATCH_APPROVE', 44, {
      resourceRequests: [
        { inventoryId: 305, quantity: 1 },
        { inventoryId: 201, quantity: 2 },
      ],
    });
    const second = canonicalDispatchCommandFingerprint('DISPATCH_APPROVE', 44, {
      resourceRequests: [
        { inventoryId: 201, quantity: 2 },
        { inventoryId: 305, quantity: 1 },
      ],
    });

    expect(first).toBe(second);
  });

  it('treats optional asset ids as nullable and rejects client actor identity', () => {
    const missingTeam = validateCreateDispatchPayload({ incidentId: 44 });
    const actor = validateCreateDispatchPayload({
      incidentId: 44,
      teamId: 7,
      responderId: null,
      vehicleId: null,
      actorUserId: 999,
    });

    expect(missingTeam.success).toBe(false);
    expect(actor.success).toBe(false);
    if (!actor.success)
      expect(actor.errors).toContain('body contains unsupported fields');
  });

  it('rejects malformed resources, unsafe ids, and unsupported lifecycle command fields', () => {
    expect(parsePositiveDispatchId('0')).toBeNull();
    expect(parsePositiveDispatchId('9007199254740992')).toBeNull();
    expect(parsePositiveDispatchId('12.5')).toBeNull();
    expect(parsePositiveDispatchId('12')).toBe(12);

    const malformed = validateCreateDispatchPayload({
      incidentId: 44,
      teamId: 7,
      responderId: null,
      vehicleId: null,
      resourceRequests: [{ inventoryId: 201, quantity: 0 }],
    });
    const lifecycle = validateLifecycleCommandPayload({ actorUserId: 999 });

    expect(malformed.success).toBe(false);
    expect(lifecycle.success).toBe(false);
  });

  it('requires a bounded cancellation reason and accepts an empty lifecycle command', () => {
    expect(validateLifecycleCommandPayload({})).toEqual({
      success: true,
      data: {},
    });
    expect(validateLifecycleCommandPayload(null).success).toBe(false);
    expect(
      validateCancelDispatchPayload({
        reason: '  Operator stopped the response.  ',
      }),
    ).toEqual({
      success: true,
      data: { reason: 'Operator stopped the response.' },
    });
    expect(
      validateCancelDispatchPayload({ reason: 'x'.repeat(1001) }).success,
    ).toBe(false);
  });
});
