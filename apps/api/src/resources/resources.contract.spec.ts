import { describe, expect, it } from 'vitest';

import {
  parsePositiveInventoryId,
  parsePositiveAllocationId,
  validateInventoryQuery,
  validateIssueReservedPayload,
  validateIssueReservedQuantityPayload,
  validateIssueStockPayload,
  validateReceiveStockPayload,
  validateReleaseReservationPayload,
  validateReserveForDispatchPayload,
  validateTransferStockPayload,
} from './resources.contract.js';

describe('resource request contracts', () => {
  it('accepts and normalizes stock operation payloads', () => {
    expect(
      validateReceiveStockPayload({
        inventoryId: 201,
        quantity: 10.25,
        movementReference: '  RECEIVE-001 ',
      }),
    ).toEqual({
      success: true,
      data: { inventoryId: 201, quantity: 10.25, movementReference: 'RECEIVE-001' },
    });
    expect(
      validateTransferStockPayload({
        sourceInventoryId: 201,
        destinationInventoryId: 202,
        quantity: 5,
        transferReference: 'TRANSFER-001',
      }),
    ).toEqual({
      success: true,
      data: { sourceInventoryId: 201, destinationInventoryId: 202, quantity: 5, transferReference: 'TRANSFER-001' },
    });
  });

  it('rejects actor identity, unsupported fields, invalid quantities, and same-row transfers', () => {
    const received = validateReceiveStockPayload({
      inventoryId: 201,
      quantity: 1,
      movementReference: 'RECEIVE-001',
      actorUserId: 999,
    });
    const quantity = validateIssueStockPayload({ inventoryId: 201, quantity: 1.001, movementReference: 'ISSUE-001' });
    const transfer = validateTransferStockPayload({ sourceInventoryId: 201, destinationInventoryId: 201, quantity: 1, transferReference: 'TRANSFER-001' });

    expect(received.success).toBe(false);
    expect(quantity.success).toBe(false);
    expect(transfer.success).toBe(false);
    if (!transfer.success) expect(transfer.errors).toContain('sourceInventoryId and destinationInventoryId must differ');
  });

  it('validates reservation primitives for the later dispatch transaction', () => {
    expect(validateReserveForDispatchPayload({ dispatchId: 44, inventoryId: 201, quantity: 2 })).toEqual({
      success: true,
      data: { dispatchId: 44, inventoryId: 201, quantity: 2 },
    });
    expect(validateIssueReservedPayload({ allocationId: 901, quantity: 2 })).toEqual({
      success: true,
      data: { allocationId: 901, quantity: 2 },
    });
    expect(validateIssueReservedQuantityPayload({ quantity: 2 })).toEqual({
      success: true,
      data: { quantity: 2 },
    });
    expect(validateReleaseReservationPayload({ allocationId: 901 })).toEqual({
      success: true,
      data: { allocationId: 901 },
    });
    expect(parsePositiveInventoryId('9007199254740992')).toBeNull();
    expect(parsePositiveInventoryId('201')).toBe(201);
    expect(parsePositiveAllocationId('901')).toBe(901);
    expect(parsePositiveAllocationId('0')).toBeNull();
  });

  it('rejects allocation issue bodies that try to override the path identity', () => {
    expect(validateIssueReservedQuantityPayload({ allocationId: 902, quantity: 2 })).toEqual({
      success: false,
      errors: ['body contains unsupported fields'],
    });
  });

  it('restricts inventory query vocabulary and normalizes filter values', () => {
    expect(validateInventoryQuery({ holderType: 'responder_team', resourceCode: ' sim-res-water ' })).toEqual({
      success: true,
      data: { holderType: 'RESPONDER_TEAM', resourceCode: 'SIM-RES-WATER' },
    });
    const invalid = validateInventoryQuery({ holderType: 'WAREHOUSE', actorUserId: '7' });
    expect(invalid.success).toBe(false);
  });
});
