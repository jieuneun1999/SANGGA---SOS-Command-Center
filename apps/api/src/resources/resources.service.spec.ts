import { describe, expect, it, vi } from 'vitest';

import { Role } from '../auth/auth.types.js';
import { CorrelationContext } from '../common/correlation-context.js';
import type { OracleConnection } from '../oracle-feasibility.service.js';
import { OracleTransactionService } from '../oracle/oracle-transaction.service.js';
import type { CommittedEventPublisher } from '../realtime/realtime-publisher.js';
import { ResourcesService } from './resources.service.js';
import type {
  InventoryDetail,
  ResourceAllocation,
  ResourcesRepository,
} from './resources.types.js';

const actor = {
  userId: 7,
  username: 'SIM-RM-01',
  email: 'resource@example.test',
  displayName: 'Resource Manager',
  role: Role.RESOURCE_MANAGER,
};

function publisherMock() {
  return { publish: vi.fn().mockResolvedValue(null) };
}

function asPublisher(publisher: unknown): CommittedEventPublisher {
  return publisher as unknown as CommittedEventPublisher;
}

function inventoryDetail(
  inventoryId: number,
  updatedAt: string | null,
  quantityOnHand = 100,
  quantityReserved = 10,
): InventoryDetail {
  return {
    inventoryId,
    resourceId: 1,
    resourceCode: 'SIM-RES-WATER',
    resourceName: 'Drinking water',
    categoryCode: 'WATER',
    categoryLabel: 'Water',
    unitOfMeasure: 'LITER',
    holderType: 'EVACUATION_CENTER',
    holderCode: 'SIM-EVC-D1-01',
    holderName: 'Synthetic Evacuation Center',
    quantityOnHand,
    quantityReserved,
    availableQuantity: quantityOnHand - quantityReserved,
    updatedAt,
    movements: [],
  };
}

function allocation(
  allocationId: number,
  updatedAt: string | null,
  timestamps: Pick<
    ResourceAllocation,
    'reservedAt' | 'issuedAt' | 'releasedAt'
  >,
  statusCode = 'RESERVED',
): ResourceAllocation {
  return {
    allocationId,
    dispatchId: 44,
    inventoryId: 201,
    quantityReserved: 2,
    quantityIssued: statusCode === 'ISSUED' ? 2 : 0,
    statusCode,
    reservedAt: timestamps.reservedAt,
    issuedAt: timestamps.issuedAt,
    releasedAt: timestamps.releasedAt,
    updatedAt,
  };
}

describe('ResourcesService', () => {
  it('uses the authenticated actor and correlation context for caller-owned stock transactions', async () => {
    const detail = { inventoryId: 201 } as never;
    const repository: ResourcesRepository = {
      listInventory: vi.fn().mockResolvedValue([]),
      findInventory: vi.fn().mockResolvedValue(null),
      listMovements: vi.fn().mockResolvedValue([]),
      receiveStock: vi.fn().mockResolvedValue(detail),
      issueStock: vi.fn().mockResolvedValue(detail),
      transferStock: vi
        .fn()
        .mockResolvedValue({ source: detail, destination: detail }),
      reserveForDispatch: vi.fn(),
      issueReserved: vi.fn(),
      releaseReservation: vi.fn(),
      assertAllocationForDispatch: vi.fn(),
      loadTeamAndReserve: vi.fn(),
    };
    const runInTransaction = vi.fn(
      async (
        context: unknown,
        work: (connection: OracleConnection) => Promise<unknown>,
      ) => {
        expect(context).toEqual({
          actorUserId: 7,
          correlationId: 'resource-correlation-1',
          module: 'resources',
          operation: 'receive-stock',
        });
        return work({} as OracleConnection);
      },
    );
    const correlation = new CorrelationContext();
    const correlatedService = new ResourcesService(
      repository,
      { runInTransaction } as unknown as OracleTransactionService,
      correlation,
      asPublisher(publisherMock()),
    );
    await correlation.run('resource-correlation-1', () =>
      correlatedService.receiveStock(
        { inventoryId: 201, quantity: 2, movementReference: 'RECEIVE-001' },
        actor,
      ),
    );

    expect(runInTransaction).toHaveBeenCalledOnce();
    expect(repository.receiveStock).toHaveBeenCalledWith(
      expect.anything(),
      { inventoryId: 201, quantity: 2, movementReference: 'RECEIVE-001' },
      7,
      'resource-correlation-1',
    );
    expect(repository.receiveStock).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ actorUserId: 999 }),
      expect.anything(),
      expect.anything(),
    );
  });

  it('exposes reservation primitives that reuse a dispatch caller connection without starting a nested transaction', async () => {
    const allocation = { allocationId: 901 } as never;
    const repository: ResourcesRepository = {
      listInventory: vi.fn(),
      findInventory: vi.fn(),
      listMovements: vi.fn(),
      receiveStock: vi.fn(),
      issueStock: vi.fn(),
      transferStock: vi.fn(),
      reserveForDispatch: vi.fn().mockResolvedValue(allocation),
      issueReserved: vi.fn().mockResolvedValue(allocation),
      releaseReservation: vi.fn().mockResolvedValue(allocation),
      assertAllocationForDispatch: vi.fn(),
      loadTeamAndReserve: vi.fn(),
    };
    const runInTransaction = vi.fn();
    const service = new ResourcesService(
      repository,
      { runInTransaction } as unknown as OracleTransactionService,
      new CorrelationContext(),
      asPublisher(publisherMock()),
    );
    const connection = {} as OracleConnection;

    await expect(
      service.reserveForDispatchOnConnection(
        connection,
        { dispatchId: 44, inventoryId: 201, quantity: 1 },
        actor,
        'corr-1',
      ),
    ).resolves.toBe(allocation);
    await expect(
      service.issueReservedOnConnection(
        connection,
        { allocationId: 901, quantity: 1 },
        actor,
        'corr-2',
      ),
    ).resolves.toBe(allocation);
    await expect(
      service.releaseReservationOnConnection(
        connection,
        { allocationId: 901 },
        actor,
        'corr-3',
      ),
    ).resolves.toBe(allocation);
    expect(runInTransaction).not.toHaveBeenCalled();
    expect(repository.reserveForDispatch).toHaveBeenCalledWith(
      connection,
      { dispatchId: 44, inventoryId: 201, quantity: 1 },
      7,
      'corr-1',
    );
  });

  it('locks dispatch ownership before issuing a reserved allocation and publishes only after commit', async () => {
    const result = allocation(901, '2026-09-14T03:00:00.000Z', {
      reservedAt: '2026-09-14T02:00:00.000Z',
      issuedAt: '2026-09-14T03:00:00.000Z',
      releasedAt: null,
    }, 'ISSUED');
    const repository: ResourcesRepository = {
      listInventory: vi.fn(),
      findInventory: vi.fn(),
      listMovements: vi.fn(),
      receiveStock: vi.fn(),
      issueStock: vi.fn(),
      transferStock: vi.fn(),
      reserveForDispatch: vi.fn(),
      issueReserved: vi.fn().mockResolvedValue(result),
      releaseReservation: vi.fn(),
      assertAllocationForDispatch: vi.fn().mockResolvedValue(undefined),
      loadTeamAndReserve: vi.fn(),
    };
    const publisher = publisherMock();
    const runInTransaction = vi.fn(async (_context: unknown, work: (connection: OracleConnection) => Promise<unknown>) => work({} as OracleConnection));
    const service = new ResourcesService(
      repository,
      { runInTransaction } as unknown as OracleTransactionService,
      new CorrelationContext(),
      asPublisher(publisher),
    );

    await expect(service.issueReservedForDispatch({ dispatchId: 44, allocationId: 901, quantity: 2 }, actor)).resolves.toBe(result);
    expect(repository.assertAllocationForDispatch).toHaveBeenCalledWith(expect.anything(), 44, 901);
    expect(repository.issueReserved).toHaveBeenCalledWith(expect.anything(), { allocationId: 901, quantity: 2 }, 7, expect.any(String));
    expect(publisher.publish).toHaveBeenCalledWith(expect.objectContaining({ eventName: 'resource.allocation.updated', entityId: 901 }));
  });

  it('locks dispatch ownership before releasing a reserved allocation', async () => {
    const result = allocation(901, '2026-09-14T03:00:00.000Z', {
      reservedAt: '2026-09-14T02:00:00.000Z',
      issuedAt: null,
      releasedAt: '2026-09-14T03:00:00.000Z',
    }, 'RELEASED');
    const repository: ResourcesRepository = {
      listInventory: vi.fn(),
      findInventory: vi.fn(),
      listMovements: vi.fn(),
      receiveStock: vi.fn(),
      issueStock: vi.fn(),
      transferStock: vi.fn(),
      reserveForDispatch: vi.fn(),
      issueReserved: vi.fn(),
      releaseReservation: vi.fn().mockResolvedValue(result),
      assertAllocationForDispatch: vi.fn().mockResolvedValue(undefined),
      loadTeamAndReserve: vi.fn(),
    };
    const runInTransaction = vi.fn(async (_context: unknown, work: (connection: OracleConnection) => Promise<unknown>) => work({} as OracleConnection));
    const service = new ResourcesService(
      repository,
      { runInTransaction } as unknown as OracleTransactionService,
      new CorrelationContext(),
      asPublisher(publisherMock()),
    );

    await expect(service.releaseReservationForDispatch({ dispatchId: 44, allocationId: 901 }, actor)).resolves.toBe(result);
    expect(repository.assertAllocationForDispatch).toHaveBeenCalledWith(expect.anything(), 44, 901);
    expect(repository.releaseReservation).toHaveBeenCalledWith(expect.anything(), { allocationId: 901 }, 7, expect.any(String));
  });

  it('commits a successful stock command once and rolls back a failed command once', async () => {
    const detail = inventoryDetail(201, '2026-09-14T00:00:00.000Z');
    const publisher = publisherMock();
    const connection = {
      commit: vi.fn().mockResolvedValue(undefined),
      rollback: vi.fn().mockResolvedValue(undefined),
      close: vi.fn().mockResolvedValue(undefined),
    } as unknown as OracleConnection;
    const repository: ResourcesRepository = {
      listInventory: vi.fn(),
      findInventory: vi.fn(),
      listMovements: vi.fn(),
      receiveStock: vi.fn().mockResolvedValue(detail),
      issueStock: vi.fn().mockRejectedValue({ errorNum: 20430 }),
      transferStock: vi.fn(),
      reserveForDispatch: vi.fn(),
      issueReserved: vi.fn(),
      releaseReservation: vi.fn(),
      assertAllocationForDispatch: vi.fn(),
      loadTeamAndReserve: vi.fn(),
    };
    const transactions = new OracleTransactionService({
      getConnection: vi.fn().mockResolvedValue(connection),
    });
    const service = new ResourcesService(
      repository,
      transactions,
      new CorrelationContext(),
      asPublisher(publisher),
    );

    await expect(
      service.receiveStock(
        { inventoryId: 201, quantity: 1, movementReference: 'RECEIVE-001' },
        actor,
      ),
    ).resolves.toBe(detail);
    expect(connection.commit).toHaveBeenCalledOnce();
    expect(connection.rollback).not.toHaveBeenCalled();

    await expect(
      service.issueStock(
        { inventoryId: 201, quantity: 1, movementReference: 'ISSUE-001' },
        actor,
      ),
    ).rejects.toMatchObject({ errorNum: 20430 });
    expect(connection.commit).toHaveBeenCalledOnce();
    expect(connection.rollback).toHaveBeenCalledOnce();
    expect(connection.close).toHaveBeenCalledTimes(2);
    expect(publisher.publish).toHaveBeenCalledOnce();
  });

  it('publishes one inventory event only after the receive transaction resolves', async () => {
    const detail = inventoryDetail(201, '2026-09-14T01:02:03.000Z', 120, 12);
    let releaseCommit!: () => void;
    const commitResolved = new Promise<void>((resolve) => {
      releaseCommit = resolve;
    });
    let workCompleted!: () => void;
    const workResolved = new Promise<void>((resolve) => {
      workCompleted = resolve;
    });
    let transactionResolved = false;
    const repository: ResourcesRepository = {
      listInventory: vi.fn(),
      findInventory: vi.fn(),
      listMovements: vi.fn(),
      receiveStock: vi.fn().mockImplementation(async () => {
        workCompleted();
        return detail;
      }),
      issueStock: vi.fn(),
      transferStock: vi.fn(),
      reserveForDispatch: vi.fn(),
      issueReserved: vi.fn(),
      releaseReservation: vi.fn(),
      assertAllocationForDispatch: vi.fn(),
      loadTeamAndReserve: vi.fn(),
    };
    const runInTransaction = vi.fn(
      async (
        _context: unknown,
        work: (connection: OracleConnection) => Promise<InventoryDetail>,
      ) => {
        const result = await work({} as OracleConnection);
        await commitResolved;
        transactionResolved = true;
        return result;
      },
    );
    const publisher = {
      publish: vi.fn(async () => {
        expect(transactionResolved).toBe(true);
        return null;
      }),
    };
    const correlation = new CorrelationContext();
    const service = new ResourcesService(
      repository,
      { runInTransaction } as unknown as OracleTransactionService,
      correlation,
      asPublisher(publisher),
    );

    const command = correlation.run('resource-correlation-receive', () =>
      service.receiveStock(
        { inventoryId: 201, quantity: 20, movementReference: 'PRIVATE-REF' },
        actor,
      ),
    );

    await workResolved;
    expect(publisher.publish).not.toHaveBeenCalled();

    releaseCommit();
    await expect(command).resolves.toBe(detail);
    expect(publisher.publish).toHaveBeenCalledOnce();
    expect(publisher.publish).toHaveBeenCalledWith({
      eventName: 'resource.inventory.updated',
      entityId: 201,
      correlationId: 'resource-correlation-receive',
      updatedAt: detail.updatedAt,
      payload: {
        inventoryId: 201,
        resourceId: 1,
        quantityOnHand: 120,
        quantityReserved: 12,
        availableQuantity: 108,
      },
    });
  });

  it('maps issue and transfer results to safe inventory events with transfer IDs sorted', async () => {
    const issued = inventoryDetail(201, '2026-09-14T02:00:00.000Z', 96, 8);
    const source = inventoryDetail(305, '2026-09-14T02:01:00.000Z', 20, 4);
    const destination = inventoryDetail(201, '2026-09-14T02:02:00.000Z', 96, 8);
    const publisher = publisherMock();
    const repository: ResourcesRepository = {
      listInventory: vi.fn(),
      findInventory: vi.fn(),
      listMovements: vi.fn(),
      receiveStock: vi.fn(),
      issueStock: vi.fn().mockResolvedValue(issued),
      transferStock: vi.fn().mockResolvedValue({ source, destination }),
      reserveForDispatch: vi.fn(),
      issueReserved: vi.fn(),
      releaseReservation: vi.fn(),
      assertAllocationForDispatch: vi.fn(),
      loadTeamAndReserve: vi.fn(),
    };
    const runInTransaction = vi.fn(
      async (
        _context: unknown,
        work: (connection: OracleConnection) => Promise<unknown>,
      ) => work({} as OracleConnection),
    );
    const correlation = new CorrelationContext();
    const correlatedService = new ResourcesService(
      repository,
      { runInTransaction } as unknown as OracleTransactionService,
      correlation,
      asPublisher(publisher),
    );
    await correlation.run('issue-correlation', () =>
      correlatedService.issueStock(
        { inventoryId: 201, quantity: 4, movementReference: 'PRIVATE-ISSUE' },
        actor,
      ),
    );
    await correlation.run('transfer-correlation', () =>
      correlatedService.transferStock(
        {
          sourceInventoryId: 305,
          destinationInventoryId: 201,
          quantity: 2,
          transferReference: 'PRIVATE-TRANSFER',
        },
        actor,
      ),
    );

    const events = publisher.publish.mock.calls.map(([event]) => event);
    expect(events.map((event) => event.eventName)).toEqual([
      'resource.inventory.updated',
      'resource.inventory.updated',
      'resource.inventory.updated',
    ]);
    expect(events.map((event) => event.entityId)).toEqual([201, 201, 305]);
    expect(events.map((event) => event.updatedAt)).toEqual([
      issued.updatedAt,
      destination.updatedAt,
      source.updatedAt,
    ]);
    expect(events[0].correlationId).toBe('issue-correlation');
    expect(
      events
        .slice(1)
        .every((event) => event.correlationId === 'transfer-correlation'),
    ).toBe(true);
    expect(events[0].payload).toEqual({
      inventoryId: 201,
      resourceId: 1,
      quantityOnHand: 96,
      quantityReserved: 8,
      availableQuantity: 88,
    });
    for (const event of events) {
      expect(event.payload).not.toHaveProperty('movementReference');
      expect(event.payload).not.toHaveProperty('transferReference');
      expect(event.payload).not.toHaveProperty('notes');
      expect(event.payload).not.toHaveProperty('password');
    }
  });

  it('publishes allocation then inventory events using operation timestamp fallbacks', async () => {
    const reserved = allocation(901, null, {
      reservedAt: '2026-09-14T03:00:01.000Z',
      issuedAt: null,
      releasedAt: null,
    });
    const issued = allocation(
      901,
      '2026-09-14T03:01:02.000Z',
      {
        reservedAt: reserved.reservedAt,
        issuedAt: '2026-09-14T03:01:01.000Z',
        releasedAt: null,
      },
      'ISSUED',
    );
    const released = allocation(
      901,
      null,
      {
        reservedAt: reserved.reservedAt,
        issuedAt: issued.issuedAt,
        releasedAt: '2026-09-14T03:02:01.000Z',
      },
      'RELEASED',
    );
    const publisher = publisherMock();
    const repository: ResourcesRepository = {
      listInventory: vi.fn(),
      findInventory: vi.fn(),
      listMovements: vi.fn(),
      receiveStock: vi.fn(),
      issueStock: vi.fn(),
      transferStock: vi.fn(),
      reserveForDispatch: vi.fn().mockResolvedValue(reserved),
      issueReserved: vi.fn().mockResolvedValue(issued),
      releaseReservation: vi.fn().mockResolvedValue(released),
      assertAllocationForDispatch: vi.fn(),
      loadTeamAndReserve: vi.fn(),
    };
    const runInTransaction = vi.fn(
      async (
        _context: unknown,
        work: (connection: OracleConnection) => Promise<unknown>,
      ) => work({} as OracleConnection),
    );
    const correlation = new CorrelationContext();
    const service = new ResourcesService(
      repository,
      { runInTransaction } as unknown as OracleTransactionService,
      correlation,
      asPublisher(publisher),
    );

    await correlation.run('reserve-correlation', () =>
      service.reserveForDispatch(
        { dispatchId: 44, inventoryId: 201, quantity: 2 },
        actor,
      ),
    );
    await correlation.run('issue-correlation', () =>
      service.issueReserved({ allocationId: 901, quantity: 2 }, actor),
    );
    await correlation.run('release-correlation', () =>
      service.releaseReservation({ allocationId: 901 }, actor),
    );

    const events = publisher.publish.mock.calls.map(([event]) => event);
    expect(events.map((event) => event.eventName)).toEqual([
      'resource.allocation.updated',
      'resource.inventory.updated',
      'resource.allocation.updated',
      'resource.inventory.updated',
      'resource.allocation.updated',
      'resource.inventory.updated',
    ]);
    expect(events.map((event) => event.entityId)).toEqual([
      901, 201, 901, 201, 901, 201,
    ]);
    expect(events.map((event) => event.updatedAt)).toEqual([
      reserved.reservedAt,
      reserved.reservedAt,
      issued.updatedAt,
      issued.updatedAt,
      released.releasedAt,
      released.releasedAt,
    ]);
    expect(
      events
        .slice(0, 2)
        .every((event) => event.correlationId === 'reserve-correlation'),
    ).toBe(true);
    expect(
      events
        .slice(2, 4)
        .every((event) => event.correlationId === 'issue-correlation'),
    ).toBe(true);
    expect(
      events
        .slice(4)
        .every((event) => event.correlationId === 'release-correlation'),
    ).toBe(true);
    expect(events[0].payload).toEqual({
      allocationId: 901,
      dispatchId: 44,
      inventoryId: 201,
      quantityReserved: 2,
      quantityIssued: 0,
      statusCode: 'RESERVED',
    });
    expect(events[1].payload).toEqual({
      allocationId: 901,
      dispatchId: 44,
      inventoryId: 201,
      quantityReserved: 2,
      quantityIssued: 0,
      statusCode: 'RESERVED',
    });
    expect(events[2].payload).toEqual({
      allocationId: 901,
      dispatchId: 44,
      inventoryId: 201,
      quantityReserved: 2,
      quantityIssued: 2,
      statusCode: 'ISSUED',
    });
    for (const event of events) {
      expect(event.payload).not.toHaveProperty('movementReference');
      expect(event.payload).not.toHaveProperty('notes');
      expect(event.payload).not.toHaveProperty('password');
    }
  });

  it('does not publish from caller-owned reservation connection primitives', async () => {
    const result = allocation(902, '2026-09-14T04:00:00.000Z', {
      reservedAt: '2026-09-14T04:00:00.000Z',
      issuedAt: null,
      releasedAt: null,
    });
    const publisher = publisherMock();
    const repository: ResourcesRepository = {
      listInventory: vi.fn(),
      findInventory: vi.fn(),
      listMovements: vi.fn(),
      receiveStock: vi.fn(),
      issueStock: vi.fn(),
      transferStock: vi.fn(),
      reserveForDispatch: vi.fn().mockResolvedValue(result),
      issueReserved: vi.fn().mockResolvedValue(result),
      releaseReservation: vi.fn().mockResolvedValue(result),
      assertAllocationForDispatch: vi.fn(),
      loadTeamAndReserve: vi.fn(),
    };
    const runInTransaction = vi.fn();
    const service = new ResourcesService(
      repository,
      { runInTransaction } as unknown as OracleTransactionService,
      new CorrelationContext(),
      asPublisher(publisher),
    );
    const connection = {} as OracleConnection;

    await service.reserveForDispatchOnConnection(
      connection,
      { dispatchId: 44, inventoryId: 201, quantity: 1 },
      actor,
      'caller-correlation-1',
    );
    await service.issueReservedOnConnection(
      connection,
      { allocationId: 902, quantity: 1 },
      actor,
      'caller-correlation-2',
    );
    await service.releaseReservationOnConnection(
      connection,
      { allocationId: 902 },
      actor,
      'caller-correlation-3',
    );

    expect(runInTransaction).not.toHaveBeenCalled();
    expect(publisher.publish).not.toHaveBeenCalled();
  });

  it('does not publish when a transaction rejects and preserves the committed result when publication fails', async () => {
    const rejectedPublisher = publisherMock();
    const rejectedRepository: ResourcesRepository = {
      listInventory: vi.fn(),
      findInventory: vi.fn(),
      listMovements: vi.fn(),
      receiveStock: vi
        .fn()
        .mockResolvedValue(inventoryDetail(201, '2026-09-14T05:00:00.000Z')),
      issueStock: vi.fn(),
      transferStock: vi.fn(),
      reserveForDispatch: vi.fn(),
      issueReserved: vi.fn(),
      releaseReservation: vi.fn(),
      assertAllocationForDispatch: vi.fn(),
      loadTeamAndReserve: vi.fn(),
    };
    const rejectedService = new ResourcesService(
      rejectedRepository,
      {
        runInTransaction: vi.fn().mockRejectedValue({ errorNum: 20430 }),
      } as unknown as OracleTransactionService,
      new CorrelationContext(),
      asPublisher(rejectedPublisher),
    );

    await expect(
      rejectedService.receiveStock(
        {
          inventoryId: 201,
          quantity: 1,
          movementReference: 'PRIVATE-REJECTED',
        },
        actor,
      ),
    ).rejects.toMatchObject({ errorNum: 20430 });
    expect(rejectedPublisher.publish).not.toHaveBeenCalled();

    const detail = inventoryDetail(201, '2026-09-14T05:01:00.000Z');
    const failingPublisher = {
      publish: vi.fn().mockRejectedValue(new Error('transport unavailable')),
    };
    const successfulRepository: ResourcesRepository = {
      listInventory: vi.fn(),
      findInventory: vi.fn(),
      listMovements: vi.fn(),
      receiveStock: vi.fn().mockResolvedValue(detail),
      issueStock: vi.fn(),
      transferStock: vi.fn(),
      reserveForDispatch: vi.fn(),
      issueReserved: vi.fn(),
      releaseReservation: vi.fn(),
      assertAllocationForDispatch: vi.fn(),
      loadTeamAndReserve: vi.fn(),
    };
    const successfulService = new ResourcesService(
      successfulRepository,
      {
        runInTransaction: vi.fn(
          async (
            _context: unknown,
            work: (connection: OracleConnection) => Promise<InventoryDetail>,
          ) => work({} as OracleConnection),
        ),
      } as unknown as OracleTransactionService,
      new CorrelationContext(),
      asPublisher(failingPublisher),
    );

    await expect(
      successfulService.receiveStock(
        { inventoryId: 201, quantity: 1, movementReference: 'PRIVATE-SUCCESS' },
        actor,
      ),
    ).resolves.toBe(detail);
    expect(failingPublisher.publish).toHaveBeenCalledOnce();

    const throwingPublisher = {
      publish: vi.fn(() => {
        throw new Error('event construction failed');
      }),
    };
    const throwingService = new ResourcesService(
      successfulRepository,
      {
        runInTransaction: vi.fn(
          async (
            _context: unknown,
            work: (connection: OracleConnection) => Promise<InventoryDetail>,
          ) => work({} as OracleConnection),
        ),
      } as unknown as OracleTransactionService,
      new CorrelationContext(),
      asPublisher(throwingPublisher),
    );

    await expect(
      throwingService.receiveStock(
        {
          inventoryId: 201,
          quantity: 1,
          movementReference: 'PRIVATE-CONSTRUCTION',
        },
        actor,
      ),
    ).resolves.toBe(detail);
    expect(throwingPublisher.publish).toHaveBeenCalledOnce();
  });
});
