import { describe, expect, it, vi } from 'vitest';

import type { OracleConnection } from '../oracle-feasibility.service.js';
import {
  ALLOCATION_DETAIL_SQL,
  LOCK_ISSUE_RESERVED_ALLOCATION_SQL,
  LOCK_ISSUE_RESERVED_DISPATCH_SQL,
  INVENTORY_DETAIL_SQL,
  INVENTORY_LIST_SQL,
  ISSUE_RESERVED_SQL,
  ISSUE_STOCK_SQL,
  MOVEMENT_LIST_SQL,
  RECEIVE_STOCK_SQL,
  RELEASE_RESERVATION_SQL,
  RESERVE_FOR_DISPATCH_SQL,
  TRANSFER_STOCK_SQL,
  OracleResourcesRepository,
} from './resources.repository.js';

const inventoryRow = {
  inventoryId: 201,
  resourceId: 1,
  resourceCode: 'SIM-RES-WATER',
  resourceName: 'Drinking water',
  categoryCode: 'WATER',
  categoryLabel: 'Water',
  unitOfMeasure: 'LITER',
  holderType: 'EVACUATION_CENTER',
  holderCode: 'SIM-EVC-D1-01',
  holderName: 'Synthetic Center',
  quantityOnHand: 100,
  quantityReserved: 10,
  availableQuantity: 90,
  updatedAt: new Date('2026-09-13T00:00:00.000Z'),
};

const movementRow = {
  movementId: 1,
  movementReference: 'SIM-RMOV-001',
  resourceId: 1,
  inventoryId: 201,
  movementTypeCode: 'RECEIPT',
  movementTypeLabel: 'Receipt',
  quantity: 100,
  movedAt: new Date('2026-09-12T00:00:00.000Z'),
  movedByUserId: 7,
  movedByUsername: 'SIM-RM-01',
  notes: 'Synthetic receipt',
};

const allocationRow = {
  allocationId: 901,
  dispatchId: 44,
  inventoryId: 201,
  quantityReserved: 5,
  quantityIssued: 0,
  statusCode: 'RESERVED',
  reservedAt: new Date('2026-09-13T00:00:00.000Z'),
  issuedAt: null,
  releasedAt: null,
  updatedAt: new Date('2026-09-13T00:00:00.000Z'),
};

function repositoryFor(rowsBySql: Map<string, unknown[]>) {
  const execute = vi.fn(async (sql: string): Promise<Record<string, unknown>> => ({ rows: rowsBySql.get(sql) ?? [] }));
  const connection = {
    execute,
    close: vi.fn().mockResolvedValue(undefined),
    commit: vi.fn().mockResolvedValue(undefined),
    rollback: vi.fn().mockResolvedValue(undefined),
  } as unknown as OracleConnection;
  const repository = new OracleResourcesRepository({
    getConnection: vi.fn().mockResolvedValue(connection),
  } as never);
  return { connection, execute, repository };
}

describe('OracleResourcesRepository', () => {
  it('locks the dispatch before the allocation and rejects ownership/state mismatches', async () => {
    const { connection, execute, repository } = repositoryFor(new Map());
    execute
      .mockResolvedValueOnce({ rows: [{ statusCode: 'EN_ROUTE' }] })
      .mockResolvedValueOnce({ rows: [{ allocationId: 901 }] });

    await expect(repository.assertAllocationForDispatch(connection, 44, 901)).resolves.toBeUndefined();
    expect(execute.mock.calls[0]).toEqual([
      LOCK_ISSUE_RESERVED_DISPATCH_SQL,
      { dispatchId: 44 },
      { outFormat: expect.any(Number) },
    ]);
    expect(execute.mock.calls[1]).toEqual([
      LOCK_ISSUE_RESERVED_ALLOCATION_SQL,
      { dispatchId: 44, allocationId: 901 },
      { outFormat: expect.any(Number) },
    ]);

    execute.mockResolvedValueOnce({ rows: [{ statusCode: 'COMPLETED' }] });
    await expect(repository.assertAllocationForDispatch(connection, 44, 901)).rejects.toMatchObject({ errorNum: 20423 });

    execute.mockResolvedValueOnce({ rows: [{ statusCode: 'EN_ROUTE' }] });
    execute.mockResolvedValueOnce({ rows: [] });
    await expect(repository.assertAllocationForDispatch(connection, 44, 901)).rejects.toBeInstanceOf(Error);
  });

  it('reads inventory and movement history from the pooled connection without owning a transaction', async () => {
    const { connection, execute, repository } = repositoryFor(
      new Map([
        [INVENTORY_LIST_SQL, [inventoryRow]],
        [INVENTORY_DETAIL_SQL, [inventoryRow]],
        [MOVEMENT_LIST_SQL, [movementRow]],
      ]),
    );

    const list = await repository.listInventory({ holderType: 'EVACUATION_CENTER' });
    const detail = await repository.findInventory(201);
    const movements = await repository.listMovements(201);

    expect(list[0]).toMatchObject({ inventoryId: 201, availableQuantity: 90 });
    expect(detail).toMatchObject({ inventoryId: 201, movements: [{ movementId: 1, movementTypeCode: 'RECEIPT' }] });
    expect(movements).toHaveLength(1);
    expect(execute).toHaveBeenCalledWith(INVENTORY_LIST_SQL, { holderType: 'EVACUATION_CENTER', resourceCode: null }, { outFormat: expect.any(Number) });
    expect(connection.close).toHaveBeenCalledTimes(3);
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.rollback).not.toHaveBeenCalled();
  });

  it('calls each stock package with bound actor/correlation values and reads authoritative state on the same connection', async () => {
    const { connection, execute, repository } = repositoryFor(
      new Map([
        [INVENTORY_DETAIL_SQL, [inventoryRow]],
        [MOVEMENT_LIST_SQL, [movementRow]],
      ]),
    );

    await repository.receiveStock(connection, { inventoryId: 201, quantity: 2, movementReference: 'RECEIVE-001' }, 7, 'corr-receive');
    await repository.issueStock(connection, { inventoryId: 201, quantity: 1, movementReference: 'ISSUE-001' }, 7, 'corr-issue');
    await repository.transferStock(connection, { sourceInventoryId: 201, destinationInventoryId: 202, quantity: 1, transferReference: 'TRANSFER-001' }, 7, 'corr-transfer');

    expect(execute).toHaveBeenCalledWith(RECEIVE_STOCK_SQL, { inventoryId: 201, quantity: 2, movementReference: 'RECEIVE-001', actorUserId: 7, correlationId: 'corr-receive' });
    expect(execute).toHaveBeenCalledWith(ISSUE_STOCK_SQL, { inventoryId: 201, quantity: 1, movementReference: 'ISSUE-001', actorUserId: 7, correlationId: 'corr-issue' });
    expect(execute).toHaveBeenCalledWith(TRANSFER_STOCK_SQL, { sourceInventoryId: 201, destinationInventoryId: 202, quantity: 1, transferReference: 'TRANSFER-001', actorUserId: 7, correlationId: 'corr-transfer' });
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.rollback).not.toHaveBeenCalled();
  });

  it('uses package reservation primitives with an out bind and same-transaction allocation readback', async () => {
    const { connection, execute, repository } = repositoryFor(
      new Map([[ALLOCATION_DETAIL_SQL, [allocationRow]]]),
    );
    execute.mockImplementationOnce(async () => ({ outBinds: { allocationId: 901 } }));

    const result = await repository.reserveForDispatch(connection, { dispatchId: 44, inventoryId: 201, quantity: 5 }, 7, 'corr-reserve');
    await repository.issueReserved(connection, { allocationId: 901, quantity: 2 }, 7, 'corr-issue-reserved');
    await repository.releaseReservation(connection, { allocationId: 901 }, 7, 'corr-release');

    expect(result).toMatchObject({ allocationId: 901, dispatchId: 44, statusCode: 'RESERVED' });
    expect(execute.mock.calls[0]).toEqual([
      RESERVE_FOR_DISPATCH_SQL,
      expect.objectContaining({ dispatchId: 44, inventoryId: 201, actorUserId: 7, correlationId: 'corr-reserve', allocationId: expect.objectContaining({ dir: expect.anything() }) }),
    ]);
    expect(execute).toHaveBeenCalledWith(ISSUE_RESERVED_SQL, { allocationId: 901, quantity: 2, actorUserId: 7, correlationId: 'corr-issue-reserved' });
    expect(execute).toHaveBeenCalledWith(RELEASE_RESERVATION_SQL, { allocationId: 901, actorUserId: 7, correlationId: 'corr-release' });
    expect(connection.commit).not.toHaveBeenCalled();
  });
});
