import { describe, expect, it, vi } from 'vitest';

import { Role } from '../auth/auth.types.js';
import { CorrelationContext } from '../common/correlation-context.js';
import type { OracleConnection } from '../oracle-feasibility.service.js';
import { OracleTransactionService } from '../oracle/oracle-transaction.service.js';
import type { CommittedEventPublisher } from '../realtime/realtime-publisher.js';
import { DispatchService } from './dispatch.service.js';
import type { DispatchDetail, DispatchRepository } from './dispatch.types.js';

const detail = {
  dispatchId: 44,
  dispatchReference: 'DSP-44',
  incidentId: 7,
  incidentReference: 'INC-7',
  incidentTypeCode: 'FLOOD',
  incidentStatusCode: 'OPEN',
  teamId: 3,
  teamCode: 'TEAM-3',
  teamName: 'Team 3',
  teamStatusCode: 'ACTIVE',
  responderId: null,
  responderCode: null,
  responderDisplayName: null,
  responderStatusCode: null,
  vehicleId: null,
  vehicleCode: null,
  vehicleType: null,
  vehicleStatusCode: null,
  statusCode: 'RECOMMENDED',
  statusLabel: 'Recommended',
  requestedAt: '2026-09-13T00:00:00.000Z',
  recommendedByUserId: 7,
  approvedByUserId: null,
  approvedAt: null,
  departedAt: null,
  arrivedAt: null,
  completedAt: null,
  notes: null,
  createdAt: '2026-09-13T00:00:00.000Z',
  updatedAt: '2026-09-13T00:00:00.000Z',
  resourceAllocations: [],
  timeline: [],
} satisfies DispatchDetail;

const actor = {
  userId: 7,
  username: 'operator',
  email: 'operator@example.test',
  displayName: 'Operator',
  role: Role.OPERATOR,
};

function publisherMock() {
  return { publish: vi.fn().mockResolvedValue(null) };
}

function asPublisher(publisher: unknown): CommittedEventPublisher {
  return publisher as unknown as CommittedEventPublisher;
}

describe('DispatchService', () => {
  it('uses the authenticated actor, correlation context, and one caller transaction for recommendation creation', async () => {
    const publisher = publisherMock();
    const repository: Pick<
      DispatchRepository,
      | 'createRecommendation'
      | 'claimIdempotency'
      | 'completeIdempotency'
      | 'readDetail'
    > = {
      createRecommendation: vi.fn().mockResolvedValue(detail),
      claimIdempotency: vi.fn().mockResolvedValue({
        replay: false,
        resultEntityId: null,
        resultStatusCode: null,
      }),
      completeIdempotency: vi.fn().mockResolvedValue(undefined),
      readDetail: vi.fn(),
    };
    const runInTransaction = vi.fn(
      async (
        context: unknown,
        work: (connection: OracleConnection) => Promise<DispatchDetail>,
      ) => {
        expect(context).toEqual({
          actorUserId: 7,
          correlationId: 'dispatch-correlation-1',
          module: 'dispatches',
          operation: 'create-recommendation',
        });
        return work({} as OracleConnection);
      },
    );
    const correlation = new CorrelationContext();
    const service = new DispatchService(
      repository as DispatchRepository,
      { runInTransaction } as unknown as OracleTransactionService,
      correlation,
      asPublisher(publisher),
    );

    const result = await correlation.run('dispatch-correlation-1', () =>
      service.createRecommendation(
        {
          incidentId: 7,
          teamId: 3,
          responderId: null,
          vehicleId: null,
          resourceRequests: [{ inventoryId: 201, quantity: 2 }],
        },
        actor,
        '550e8400-e29b-41d4-a716-446655440100',
      ),
    );

    expect(result).toEqual({
      dispatch: detail,
      pendingResourceRequests: [{ inventoryId: 201, quantity: 2 }],
    });
    expect(repository.createRecommendation).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ incidentId: 7, teamId: 3 }),
      7,
      'dispatch-correlation-1',
    );
    expect(repository.createRecommendation).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ actorUserId: 999 }),
      expect.anything(),
      expect.anything(),
    );
    expect(publisher.publish).toHaveBeenCalledTimes(1);
    expect(publisher.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        eventName: 'dispatch.created',
        entityId: 44,
        correlationId: 'dispatch-correlation-1',
        updatedAt: detail.createdAt,
      }),
    );
  });

  it('does not publish before the transaction runner resolves after commit', async () => {
    let releaseCommit!: () => void;
    const commitResolved = new Promise<void>((resolve) => {
      releaseCommit = resolve;
    });
    let workResolved!: () => void;
    const workCompleted = new Promise<void>((resolve) => {
      workResolved = resolve;
    });
    let transactionResolved = false;
    const repository: Pick<
      DispatchRepository,
      | 'createRecommendation'
      | 'claimIdempotency'
      | 'completeIdempotency'
      | 'readDetail'
    > = {
      createRecommendation: vi.fn().mockResolvedValue(detail),
      claimIdempotency: vi.fn().mockResolvedValue({
        replay: false,
        resultEntityId: null,
        resultStatusCode: null,
      }),
      completeIdempotency: vi.fn().mockResolvedValue(undefined),
      readDetail: vi.fn(),
    };
    const runInTransaction = vi.fn(
      async (
        _context: unknown,
        work: (connection: OracleConnection) => Promise<unknown>,
      ) => {
        const result = await work({} as OracleConnection);
        workResolved();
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
    const service = new DispatchService(
      repository as DispatchRepository,
      { runInTransaction } as unknown as OracleTransactionService,
      new CorrelationContext(),
      asPublisher(publisher),
    );

    const command = service.createRecommendation(
      {
        incidentId: 7,
        teamId: 3,
        responderId: null,
        vehicleId: null,
        resourceRequests: [],
      },
      actor,
      '550e8400-e29b-41d4-a716-446655440116',
    );

    await workCompleted;
    expect(publisher.publish).not.toHaveBeenCalled();

    releaseCommit();
    await expect(command).resolves.toMatchObject({ dispatch: detail });
    expect(publisher.publish).toHaveBeenCalledOnce();
  });

  it('runs lifecycle commands through the same transaction abstraction', async () => {
    const publisher = publisherMock();
    const repository: DispatchRepository = {
      list: vi.fn(),
      findById: vi.fn(),
      getTimeline: vi.fn(),
      readDetail: vi.fn(),
      claimIdempotency: vi.fn().mockResolvedValue({
        replay: false,
        resultEntityId: null,
        resultStatusCode: null,
      }),
      completeIdempotency: vi.fn().mockResolvedValue(undefined),
      createRecommendation: vi.fn(),
      approve: vi.fn(),
      markEnRoute: vi.fn().mockResolvedValue(detail),
      markArrived: vi.fn().mockResolvedValue(detail),
      complete: vi.fn().mockResolvedValue(detail),
      cancel: vi.fn().mockResolvedValue(detail),
    };
    const runInTransaction = vi.fn(
      async (
        _context: unknown,
        work: (connection: OracleConnection) => Promise<DispatchDetail>,
      ) => work({} as OracleConnection),
    );
    const service = new DispatchService(
      repository,
      { runInTransaction } as unknown as OracleTransactionService,
      new CorrelationContext(),
      asPublisher(publisher),
    );

    await service.markEnRoute(
      44,
      actor,
      '550e8400-e29b-41d4-a716-446655440101',
    );
    await service.markArrived(
      44,
      actor,
      '550e8400-e29b-41d4-a716-446655440102',
    );
    await service.complete(44, actor, '550e8400-e29b-41d4-a716-446655440103');
    await service.cancel(
      44,
      { reason: 'Stopped by operator.' },
      actor,
      '550e8400-e29b-41d4-a716-446655440104',
    );

    expect(runInTransaction).toHaveBeenCalledTimes(4);
    expect(repository.markEnRoute).toHaveBeenCalledWith(
      expect.anything(),
      44,
      7,
      expect.any(String),
    );
    expect(repository.markArrived).toHaveBeenCalledWith(
      expect.anything(),
      44,
      7,
      expect.any(String),
    );
    expect(repository.complete).toHaveBeenCalledWith(
      expect.anything(),
      44,
      7,
      expect.any(String),
    );
    expect(repository.cancel).toHaveBeenCalledWith(
      expect.anything(),
      44,
      'Stopped by operator.',
      7,
      expect.any(String),
    );
  });

  it('commits a successful recommendation once and rolls back a failed progression', async () => {
    const publisher = publisherMock();
    const connection = {
      commit: vi.fn().mockResolvedValue(undefined),
      rollback: vi.fn().mockResolvedValue(undefined),
      close: vi.fn().mockResolvedValue(undefined),
    } as unknown as OracleConnection;
    const repository: DispatchRepository = {
      list: vi.fn(),
      findById: vi.fn(),
      getTimeline: vi.fn(),
      readDetail: vi.fn(),
      claimIdempotency: vi.fn().mockResolvedValue({
        replay: false,
        resultEntityId: null,
        resultStatusCode: null,
      }),
      completeIdempotency: vi.fn().mockResolvedValue(undefined),
      createRecommendation: vi.fn().mockResolvedValue(detail),
      approve: vi.fn(),
      markEnRoute: vi.fn().mockRejectedValue({ errorNum: 20519 }),
      markArrived: vi.fn(),
      complete: vi.fn(),
      cancel: vi.fn(),
    };
    const transactions = new OracleTransactionService({
      getConnection: vi.fn().mockResolvedValue(connection),
    });
    const service = new DispatchService(
      repository,
      transactions,
      new CorrelationContext(),
      asPublisher(publisher),
    );

    await expect(
      service.createRecommendation(
        {
          incidentId: 7,
          teamId: 3,
          responderId: null,
          vehicleId: null,
          resourceRequests: [],
        },
        actor,
        '550e8400-e29b-41d4-a716-446655440105',
      ),
    ).resolves.toMatchObject({ dispatch: detail });
    expect(connection.commit).toHaveBeenCalledOnce();
    expect(connection.rollback).not.toHaveBeenCalled();
    expect(publisher.publish).toHaveBeenCalledTimes(1);

    await expect(
      service.markEnRoute(44, actor, '550e8400-e29b-41d4-a716-446655440106'),
    ).rejects.toMatchObject({ errorNum: 20519 });
    expect(connection.commit).toHaveBeenCalledOnce();
    expect(connection.rollback).toHaveBeenCalledOnce();
    expect(connection.close).toHaveBeenCalledTimes(2);
    expect(publisher.publish).toHaveBeenCalledTimes(1);
  });

  it('atomically approves sorted resource requests and replays the same idempotent command without mutating twice', async () => {
    const publisher = publisherMock();
    const approved = {
      ...detail,
      responderId: 9,
      vehicleId: 12,
      statusCode: 'APPROVED',
    } satisfies DispatchDetail;
    const repository: DispatchRepository = {
      list: vi.fn(),
      findById: vi.fn(),
      getTimeline: vi.fn(),
      readDetail: vi.fn().mockResolvedValue(approved),
      claimIdempotency: vi
        .fn()
        .mockResolvedValueOnce({
          replay: false,
          resultEntityId: null,
          resultStatusCode: null,
        })
        .mockResolvedValueOnce({
          replay: true,
          resultEntityId: 44,
          resultStatusCode: 'APPROVED',
        }),
      completeIdempotency: vi.fn().mockResolvedValue(undefined),
      createRecommendation: vi.fn(),
      approve: vi.fn().mockResolvedValue(approved),
      markEnRoute: vi.fn(),
      markArrived: vi.fn(),
      complete: vi.fn(),
      cancel: vi.fn(),
    };
    const runInTransaction = vi.fn(
      async (
        _context: unknown,
        work: (connection: OracleConnection) => Promise<unknown>,
      ) => work({} as OracleConnection),
    );
    const service = new DispatchService(
      repository,
      { runInTransaction } as unknown as OracleTransactionService,
      new CorrelationContext(),
      asPublisher(publisher),
    );
    const key = '550e8400-e29b-41d4-a716-446655440000';
    const input = { resourceRequests: [{ inventoryId: 201, quantity: 2 }] };

    await expect(service.approve(44, input, actor, key)).resolves.toEqual(
      approved,
    );
    await expect(service.approve(44, input, actor, key)).resolves.toEqual(
      approved,
    );

    expect(repository.approve).toHaveBeenCalledTimes(1);
    expect(repository.completeIdempotency).toHaveBeenCalledTimes(1);
    expect(repository.readDetail).toHaveBeenCalledWith(expect.anything(), 44);
    expect(runInTransaction).toHaveBeenCalledTimes(2);
    expect(publisher.publish).toHaveBeenCalledTimes(3);
    expect(publisher.publish).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ eventName: 'dispatch.updated' }),
    );
    expect(publisher.publish).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ eventName: 'asset.team.updated' }),
    );
    expect(publisher.publish).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({ eventName: 'asset.vehicle.updated' }),
    );
  });

  it('rolls back an approval when a reservation or package step fails', async () => {
    const publisher = publisherMock();
    const connection = {
      commit: vi.fn().mockResolvedValue(undefined),
      rollback: vi.fn().mockResolvedValue(undefined),
      close: vi.fn().mockResolvedValue(undefined),
    } as unknown as OracleConnection;
    const failure = { errorNum: 20430, message: 'reservation exceeds stock' };
    const repository: DispatchRepository = {
      list: vi.fn(),
      findById: vi.fn(),
      getTimeline: vi.fn(),
      readDetail: vi.fn(),
      claimIdempotency: vi.fn().mockResolvedValue({
        replay: false,
        resultEntityId: null,
        resultStatusCode: null,
      }),
      completeIdempotency: vi.fn(),
      createRecommendation: vi.fn(),
      approve: vi.fn().mockRejectedValue(failure),
      markEnRoute: vi.fn(),
      markArrived: vi.fn(),
      complete: vi.fn(),
      cancel: vi.fn(),
    };
    const service = new DispatchService(
      repository,
      new OracleTransactionService({
        getConnection: vi.fn().mockResolvedValue(connection),
      }),
      new CorrelationContext(),
      asPublisher(publisher),
    );

    await expect(
      service.approve(
        44,
        { resourceRequests: [{ inventoryId: 201, quantity: 7 }] },
        actor,
        '550e8400-e29b-41d4-a716-446655440001',
      ),
    ).rejects.toMatchObject(failure);
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.rollback).toHaveBeenCalledOnce();
    expect(repository.completeIdempotency).not.toHaveBeenCalled();
    expect(publisher.publish).not.toHaveBeenCalled();
  });

  it('fans out an approval in deterministic order and deduplicates affected inventories', async () => {
    const publisher = publisherMock();
    const approved = {
      ...detail,
      responderId: 9,
      vehicleId: 12,
      statusCode: 'APPROVED',
      approvedAt: '2026-09-13T00:01:00.000Z',
      updatedAt: '2026-09-13T00:01:00.000Z',
      resourceAllocations: [
        {
          allocationId: 92,
          dispatchId: 44,
          inventoryId: 203,
          quantityReserved: 1,
          quantityIssued: 0,
          statusCode: 'RESERVED',
          reservedAt: '2026-09-13T00:01:02.000Z',
          issuedAt: null,
          releasedAt: null,
          updatedAt: '2026-09-13T00:01:02.000Z',
        },
        {
          allocationId: 91,
          dispatchId: 44,
          inventoryId: 201,
          quantityReserved: 2,
          quantityIssued: 0,
          statusCode: 'RESERVED',
          reservedAt: '2026-09-13T00:01:01.000Z',
          issuedAt: null,
          releasedAt: null,
          updatedAt: null,
        },
        {
          allocationId: 95,
          dispatchId: 44,
          inventoryId: 201,
          quantityReserved: 3,
          quantityIssued: 0,
          statusCode: 'RESERVED',
          reservedAt: '2026-09-13T00:01:05.000Z',
          issuedAt: null,
          releasedAt: null,
          updatedAt: '2026-09-13T00:01:05.000Z',
        },
      ],
    } satisfies DispatchDetail;
    const repository: DispatchRepository = {
      list: vi.fn(),
      findById: vi.fn(),
      getTimeline: vi.fn(),
      readDetail: vi.fn(),
      claimIdempotency: vi.fn().mockResolvedValue({
        replay: false,
        resultEntityId: null,
        resultStatusCode: null,
      }),
      completeIdempotency: vi.fn().mockResolvedValue(undefined),
      createRecommendation: vi.fn(),
      approve: vi.fn().mockResolvedValue(approved),
      markEnRoute: vi.fn(),
      markArrived: vi.fn(),
      complete: vi.fn(),
      cancel: vi.fn(),
    };
    const runInTransaction = vi.fn(
      async (
        _context: unknown,
        work: (connection: OracleConnection) => Promise<unknown>,
      ) => work({} as OracleConnection),
    );
    const service = new DispatchService(
      repository,
      { runInTransaction } as unknown as OracleTransactionService,
      new CorrelationContext(),
      asPublisher(publisher),
    );

    await service.approve(
      44,
      { resourceRequests: [{ inventoryId: 201, quantity: 2 }] },
      actor,
      '550e8400-e29b-41d4-a716-446655440110',
    );

    const events = publisher.publish.mock.calls.map(([event]) => event);
    expect(events.map((event) => event.eventName)).toEqual([
      'dispatch.updated',
      'asset.team.updated',
      'asset.vehicle.updated',
      'resource.allocation.updated',
      'resource.allocation.updated',
      'resource.allocation.updated',
      'resource.inventory.updated',
      'resource.inventory.updated',
    ]);
    expect(events.map((event) => event.entityId)).toEqual([
      44, 3, 12, 91, 92, 95, 201, 203,
    ]);
    expect(events[0].correlationId).toEqual(expect.any(String));
    for (const event of events) {
      expect(event.correlationId).toBe(events[0].correlationId);
    }
    expect(events[0]).toEqual(
      expect.objectContaining({
        correlationId: expect.any(String),
        updatedAt: approved.approvedAt,
        payload: expect.objectContaining({
          dispatchId: 44,
          statusCode: 'APPROVED',
        }),
      }),
    );
    expect(events[3]).toEqual(
      expect.objectContaining({
        updatedAt: approved.resourceAllocations[1].reservedAt,
        payload: expect.objectContaining({
          allocationId: 91,
          dispatchId: 44,
          inventoryId: 201,
        }),
      }),
    );
    expect(events[6]).toEqual(
      expect.objectContaining({
        updatedAt: approved.resourceAllocations[1].reservedAt,
        payload: expect.objectContaining({
          dispatchId: 44,
          inventoryId: 201,
          allocationCount: 2,
        }),
      }),
    );
    for (const event of events) {
      expect(event.payload).not.toHaveProperty('notes');
      expect(event.payload).not.toHaveProperty('reason');
      expect(event.payload).not.toHaveProperty('description');
    }
  });

  it('maps lifecycle mutations to safe events using returned timestamps and assigned assets', async () => {
    const publisher = publisherMock();
    const enRoute = {
      ...detail,
      statusCode: 'EN_ROUTE',
      departedAt: '2026-09-13T00:02:00.000Z',
      updatedAt: '2026-09-13T00:02:00.000Z',
      responderId: 9,
      vehicleId: 12,
    } satisfies DispatchDetail;
    const arrived = {
      ...enRoute,
      statusCode: 'ARRIVED',
      arrivedAt: '2026-09-13T00:03:00.000Z',
      updatedAt: '2026-09-13T00:03:00.000Z',
    } satisfies DispatchDetail;
    const completed = {
      ...arrived,
      statusCode: 'COMPLETED',
      completedAt: '2026-09-13T00:04:00.000Z',
      updatedAt: '2026-09-13T00:04:00.000Z',
      resourceAllocations: [
        {
          allocationId: 90,
          dispatchId: 44,
          inventoryId: 202,
          quantityReserved: 2,
          quantityIssued: 0,
          statusCode: 'RELEASED',
          reservedAt: '2026-09-13T00:01:00.000Z',
          issuedAt: null,
          releasedAt: '2026-09-13T00:04:01.000Z',
          updatedAt: '2026-09-13T00:04:01.000Z',
        },
      ],
    } satisfies DispatchDetail;
    const cancelled = {
      ...detail,
      statusCode: 'CANCELLED',
      updatedAt: '2026-09-13T00:05:00.000Z',
      responderId: 9,
      vehicleId: 12,
      notes: 'private cancellation details',
      resourceAllocations: [
        {
          allocationId: 91,
          dispatchId: 44,
          inventoryId: 201,
          quantityReserved: 2,
          quantityIssued: 0,
          statusCode: 'RELEASED',
          reservedAt: '2026-09-13T00:01:00.000Z',
          issuedAt: null,
          releasedAt: '2026-09-13T00:05:01.000Z',
          updatedAt: null,
        },
      ],
    } satisfies DispatchDetail;
    const repository: DispatchRepository = {
      list: vi.fn(),
      findById: vi.fn(),
      getTimeline: vi.fn(),
      readDetail: vi.fn(),
      claimIdempotency: vi.fn().mockResolvedValue({
        replay: false,
        resultEntityId: null,
        resultStatusCode: null,
      }),
      completeIdempotency: vi.fn().mockResolvedValue(undefined),
      createRecommendation: vi.fn(),
      approve: vi.fn(),
      markEnRoute: vi.fn().mockResolvedValue(enRoute),
      markArrived: vi.fn().mockResolvedValue(arrived),
      complete: vi.fn().mockResolvedValue(completed),
      cancel: vi.fn().mockResolvedValue(cancelled),
    };
    const runInTransaction = vi.fn(
      async (
        _context: unknown,
        work: (connection: OracleConnection) => Promise<unknown>,
      ) => work({} as OracleConnection),
    );
    const service = new DispatchService(
      repository,
      { runInTransaction } as unknown as OracleTransactionService,
      new CorrelationContext(),
      asPublisher(publisher),
    );

    await service.markEnRoute(
      44,
      actor,
      '550e8400-e29b-41d4-a716-446655440111',
    );
    await service.markArrived(
      44,
      actor,
      '550e8400-e29b-41d4-a716-446655440112',
    );
    await service.complete(44, actor, '550e8400-e29b-41d4-a716-446655440113');
    await service.cancel(
      44,
      { reason: 'operator supplied secret-like reason' },
      actor,
      '550e8400-e29b-41d4-a716-446655440114',
    );

    const events = publisher.publish.mock.calls.map(([event]) => event);
    expect(events.map((event) => event.eventName)).toEqual([
      'dispatch.updated',
      'asset.team.updated',
      'asset.vehicle.updated',
      'dispatch.updated',
      'asset.team.updated',
      'dispatch.updated',
      'asset.team.updated',
      'asset.vehicle.updated',
      'resource.allocation.updated',
      'resource.inventory.updated',
      'dispatch.updated',
      'asset.team.updated',
      'asset.vehicle.updated',
      'resource.allocation.updated',
      'resource.inventory.updated',
    ]);
    expect(
      events
        .slice(0, 3)
        .every((event) => event.correlationId === events[0].correlationId),
    ).toBe(true);
    expect(events[0]).toEqual(
      expect.objectContaining({
        updatedAt: enRoute.departedAt,
      }),
    );
    expect(events[3]).toEqual(
      expect.objectContaining({
        updatedAt: arrived.arrivedAt,
      }),
    );
    expect(events[5]).toEqual(
      expect.objectContaining({
        updatedAt: completed.completedAt,
      }),
    );
    expect(events[8]).toEqual(
      expect.objectContaining({
        updatedAt: completed.resourceAllocations[0].releasedAt,
      }),
    );
    expect(events[10]).toEqual(
      expect.objectContaining({
        updatedAt: cancelled.updatedAt,
      }),
    );
    for (const event of events) {
      expect(event.payload).not.toHaveProperty('notes');
      expect(event.payload).not.toHaveProperty('reason');
      expect(event.payload).not.toHaveProperty('description');
    }
  });

  it('returns the committed result when event construction or transport fails', async () => {
    const publisher = {
      publish: vi.fn().mockRejectedValue(new Error('transport unavailable')),
    };
    const repository: DispatchRepository = {
      list: vi.fn(),
      findById: vi.fn(),
      getTimeline: vi.fn(),
      readDetail: vi.fn(),
      claimIdempotency: vi.fn().mockResolvedValue({
        replay: false,
        resultEntityId: null,
        resultStatusCode: null,
      }),
      completeIdempotency: vi.fn().mockResolvedValue(undefined),
      createRecommendation: vi.fn().mockResolvedValue(detail),
      approve: vi.fn(),
      markEnRoute: vi.fn(),
      markArrived: vi.fn(),
      complete: vi.fn(),
      cancel: vi.fn(),
    };
    const runInTransaction = vi.fn(
      async (
        _context: unknown,
        work: (connection: OracleConnection) => Promise<unknown>,
      ) => work({} as OracleConnection),
    );
    const service = new DispatchService(
      repository,
      { runInTransaction } as unknown as OracleTransactionService,
      new CorrelationContext(),
      asPublisher(publisher),
    );

    await expect(
      service.createRecommendation(
        {
          incidentId: 7,
          teamId: 3,
          responderId: null,
          vehicleId: null,
          resourceRequests: [],
        },
        actor,
        '550e8400-e29b-41d4-a716-446655440115',
      ),
    ).resolves.toEqual({ dispatch: detail, pendingResourceRequests: [] });
    expect(publisher.publish).toHaveBeenCalledOnce();
  });

  it('skips an event with no authoritative timestamp without replacing the committed result', async () => {
    const publisher = publisherMock();
    const malformedDetail = {
      ...detail,
      requestedAt: null,
      createdAt: null,
      updatedAt: null,
    } satisfies DispatchDetail;
    const repository: DispatchRepository = {
      list: vi.fn(),
      findById: vi.fn(),
      getTimeline: vi.fn(),
      readDetail: vi.fn(),
      claimIdempotency: vi.fn().mockResolvedValue({
        replay: false,
        resultEntityId: null,
        resultStatusCode: null,
      }),
      completeIdempotency: vi.fn().mockResolvedValue(undefined),
      createRecommendation: vi.fn().mockResolvedValue(malformedDetail),
      approve: vi.fn(),
      markEnRoute: vi.fn(),
      markArrived: vi.fn(),
      complete: vi.fn(),
      cancel: vi.fn(),
    };
    const runInTransaction = vi.fn(
      async (
        _context: unknown,
        work: (connection: OracleConnection) => Promise<unknown>,
      ) => work({} as OracleConnection),
    );
    const service = new DispatchService(
      repository,
      { runInTransaction } as unknown as OracleTransactionService,
      new CorrelationContext(),
      asPublisher(publisher),
    );

    await expect(
      service.createRecommendation(
        {
          incidentId: 7,
          teamId: 3,
          responderId: null,
          vehicleId: null,
          resourceRequests: [],
        },
        actor,
        '550e8400-e29b-41d4-a716-446655440117',
      ),
    ).resolves.toEqual({
      dispatch: malformedDetail,
      pendingResourceRequests: [],
    });
    expect(publisher.publish).not.toHaveBeenCalled();
  });
});
