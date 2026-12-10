import { describe, expect, it, vi } from 'vitest';

import type { OracleConnection } from '../oracle-feasibility.service.js';
import {
  ALLOCATION_LIST_SQL,
  APPROVE_DISPATCH_SQL,
  CANCEL_DISPATCH_SQL,
  COMPLETE_DISPATCH_SQL,
  CREATE_RECOMMENDATION_SQL,
  DISPATCH_DETAIL_SQL,
  DISPATCH_LIST_SQL,
  DISPATCH_TIMELINE_SQL,
  IDEMPOTENCY_LOOKUP_SQL,
  IDEMPOTENCY_INSERT_SQL,
  LOCK_APPROVAL_DISPATCH_SQL,
  LOCK_APPROVAL_INCIDENT_SQL,
  LOCK_APPROVAL_INVENTORY_SQL,
  LOCK_APPROVAL_RESPONDER_SQL,
  LOCK_APPROVAL_TEAM_SQL,
  LOCK_APPROVAL_VEHICLE_SQL,
  MARK_ARRIVED_SQL,
  MARK_EN_ROUTE_SQL,
  OracleDispatchRepository,
  RESERVE_FOR_DISPATCH_SQL,
} from './dispatch.repository.js';

const baseRow = {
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
  requestedAt: new Date('2026-09-13T00:00:00.000Z'),
  recommendedByUserId: 7,
  approvedByUserId: null,
  approvedAt: null,
  departedAt: null,
  arrivedAt: null,
  completedAt: null,
  notes: null,
  createdAt: new Date('2026-09-13T00:00:00.000Z'),
  updatedAt: new Date('2026-09-13T00:00:00.000Z'),
};

const allocationRow = {
  allocationId: 901,
  dispatchId: 44,
  inventoryId: 201,
  quantityReserved: 2,
  quantityIssued: 0,
  statusCode: 'PENDING',
  reservedAt: null,
  issuedAt: null,
  releasedAt: null,
  updatedAt: new Date('2026-09-13T00:00:00.000Z'),
};

const timelineRow = {
  eventId: 1001,
  eventType: 'AUDIT',
  actionType: 'CREATE_RECOMMENDATION',
  statusCode: 'RECOMMENDED',
  priorStatusCode: null,
  occurredAt: new Date('2026-09-13T00:00:00.000Z'),
  actorUserId: 7,
  actorUsername: 'SIM-OP-01',
  reason: null,
  correlationId: 'corr-1',
};

function connectionFor(rowsBySql: Map<string, unknown[]>) {
  const execute = vi.fn(async (sql: string) => ({
    rows: rowsBySql.get(sql) ?? [],
  }));
  const connection = {
    execute,
    close: vi.fn().mockResolvedValue(undefined),
    commit: vi.fn().mockResolvedValue(undefined),
    rollback: vi.fn().mockResolvedValue(undefined),
  } as unknown as OracleConnection;
  return { connection, execute };
}

function repositoryFor(connection: OracleConnection) {
  return new OracleDispatchRepository({
    getConnection: vi.fn().mockResolvedValue(connection),
  } as never);
}

function approvalConnectionFor(assetTeams: {
  responderTeamId: number | null;
  vehicleTeamId: number | null;
}) {
  const approvedRow = {
    ...baseRow,
    statusCode: 'APPROVED',
    teamStatusCode: 'DEPLOYED',
    responderId: 9,
    responderStatusCode: 'ASSIGNED',
    vehicleId: 12,
    vehicleStatusCode: 'ASSIGNED',
    incidentStatusCode: 'IN_PROGRESS',
  };
  const execute = vi.fn(async (sql: string) => {
    if (sql === LOCK_APPROVAL_DISPATCH_SQL) {
      return {
        rows: [
          {
            dispatchStatus: 'RECOMMENDED',
            incidentId: 7,
            teamId: 3,
            responderId: 9,
            vehicleId: 12,
          },
        ],
      };
    }
    if (sql === LOCK_APPROVAL_INCIDENT_SQL)
      return { rows: [{ incidentStatus: 'OPEN' }] };
    if (sql === LOCK_APPROVAL_TEAM_SQL)
      return { rows: [{ teamStatus: 'ACTIVE' }] };
    if (sql === LOCK_APPROVAL_RESPONDER_SQL)
      return {
        rows: [
          {
            responderTeamId: assetTeams.responderTeamId,
            responderStatus: 'AVAILABLE',
          },
        ],
      };
    if (sql === LOCK_APPROVAL_VEHICLE_SQL)
      return {
        rows: [
          {
            vehicleTeamId: assetTeams.vehicleTeamId,
            vehicleStatus: 'AVAILABLE',
          },
        ],
      };
    if (sql === APPROVE_DISPATCH_SQL) return { rows: [] };
    if (sql === DISPATCH_DETAIL_SQL) return { rows: [approvedRow] };
    if (sql === ALLOCATION_LIST_SQL) return { rows: [] };
    if (sql === DISPATCH_TIMELINE_SQL) return { rows: [] };
    return { rows: [] };
  });
  const connection = {
    execute,
    close: vi.fn().mockResolvedValue(undefined),
    commit: vi.fn().mockResolvedValue(undefined),
    rollback: vi.fn().mockResolvedValue(undefined),
  } as unknown as OracleConnection;
  return { connection, execute };
}

describe('OracleDispatchRepository', () => {
  it('reads lists through a pooled connection and closes it without a transaction', async () => {
    const { connection, execute } = connectionFor(
      new Map([[DISPATCH_LIST_SQL, [baseRow]]]),
    );
    const repository = repositoryFor(connection);

    const result = await repository.list();

    expect(result[0]).toMatchObject({
      dispatchId: 44,
      dispatchReference: 'DSP-44',
      statusCode: 'RECOMMENDED',
    });
    expect(execute).toHaveBeenCalledWith(
      DISPATCH_LIST_SQL,
      {},
      { outFormat: expect.any(Number) },
    );
    expect(connection.close).toHaveBeenCalledOnce();
    expect(connection.commit).not.toHaveBeenCalled();
  });

  it('creates with PKG_DISPATCH and reads authoritative detail, allocations, and audit timeline on the same connection', async () => {
    const { connection, execute } = connectionFor(
      new Map([
        [CREATE_RECOMMENDATION_SQL, []],
        [DISPATCH_DETAIL_SQL, [baseRow]],
        [ALLOCATION_LIST_SQL, [allocationRow]],
        [DISPATCH_TIMELINE_SQL, [timelineRow]],
      ]),
    );
    execute.mockImplementationOnce(async () => ({
      rows: [],
      outBinds: { dispatchId: 44, dispatchReference: 'DSP-44' },
    }));
    const repository = repositoryFor(connection);

    const result = await repository.createRecommendation(
      connection,
      {
        incidentId: 7,
        teamId: 3,
        responderId: 11,
        vehicleId: 12,
        resourceRequests: [{ inventoryId: 201, quantity: 2 }],
      },
      7,
      'corr-1',
    );

    expect(result.dispatchId).toBe(44);
    expect(execute.mock.calls[0]).toEqual([
      CREATE_RECOMMENDATION_SQL,
      expect.objectContaining({
        incidentId: 7,
        teamId: 3,
        responderId: 11,
        vehicleId: 12,
        actorUserId: 7,
        correlationId: 'corr-1',
        dispatchId: expect.objectContaining({ dir: expect.anything() }),
      }),
    ]);
    expect(execute).toHaveBeenCalledWith(
      DISPATCH_DETAIL_SQL,
      { dispatchId: 44 },
      { outFormat: expect.any(Number) },
    );
    expect(execute).toHaveBeenCalledWith(
      ALLOCATION_LIST_SQL,
      { dispatchId: 44 },
      { outFormat: expect.any(Number) },
    );
    expect(execute).toHaveBeenCalledWith(
      DISPATCH_TIMELINE_SQL,
      { dispatchId: 44 },
      { outFormat: expect.any(Number) },
    );
    expect(connection.close).not.toHaveBeenCalled();
  });

  it('fills a blank responder and vehicle from the team so the recommendation can be approved', async () => {
    const { connection, execute } = connectionFor(
      new Map([
        [DISPATCH_DETAIL_SQL, [baseRow]],
        [ALLOCATION_LIST_SQL, [allocationRow]],
        [DISPATCH_TIMELINE_SQL, [timelineRow]],
      ]),
    );
    execute
      .mockImplementationOnce(async () => ({ rows: [{ id: 21 }] }))
      .mockImplementationOnce(async () => ({ rows: [{ id: 22 }] }))
      .mockImplementationOnce(async () => ({ rows: [], outBinds: { dispatchId: 44, dispatchReference: 'DSP-44' } }));
    const repository = repositoryFor(connection);

    await repository.createRecommendation(
      connection,
      { incidentId: 7, teamId: 3, responderId: null, vehicleId: null, resourceRequests: [] },
      7,
      'corr-1',
    );

    expect(execute.mock.calls[2]).toEqual([
      CREATE_RECOMMENDATION_SQL,
      expect.objectContaining({ teamId: 3, responderId: 21, vehicleId: 22 }),
    ]);
  });

  it('refuses a team with no available vehicle instead of creating an unapprovable recommendation', async () => {
    const { connection, execute } = connectionFor(new Map());
    execute
      .mockImplementationOnce(async () => ({ rows: [{ id: 21 }] }))
      .mockImplementationOnce(async () => ({ rows: [{ id: null }] }));
    const repository = repositoryFor(connection);

    await expect(
      repository.createRecommendation(
        connection,
        { incidentId: 7, teamId: 3, responderId: null, vehicleId: null, resourceRequests: [] },
        7,
        'corr-1',
      ),
    ).rejects.toThrow('This team has no available vehicle. Choose another team.');
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it('reuses the caller transaction for every legal progression package command', async () => {
    const { connection, execute } = connectionFor(
      new Map([
        [DISPATCH_DETAIL_SQL, [baseRow]],
        [ALLOCATION_LIST_SQL, [allocationRow]],
        [DISPATCH_TIMELINE_SQL, [timelineRow]],
      ]),
    );
    const repository = repositoryFor(connection);

    await repository.markEnRoute(connection, 44, 7, 'corr-en-route');
    await repository.markArrived(connection, 44, 7, 'corr-arrived');
    await repository.complete(connection, 44, 7, 'corr-complete');
    await repository.cancel(connection, 44, 'Stopped.', 7, 'corr-cancel');

    expect(execute).toHaveBeenCalledWith(
      MARK_EN_ROUTE_SQL,
      expect.objectContaining({
        dispatchId: 44,
        actorUserId: 7,
        correlationId: 'corr-en-route',
      }),
    );
    expect(execute).toHaveBeenCalledWith(
      MARK_ARRIVED_SQL,
      expect.objectContaining({
        dispatchId: 44,
        actorUserId: 7,
        correlationId: 'corr-arrived',
      }),
    );
    expect(execute).toHaveBeenCalledWith(
      COMPLETE_DISPATCH_SQL,
      expect.objectContaining({
        dispatchId: 44,
        actorUserId: 7,
        correlationId: 'corr-complete',
      }),
    );
    expect(execute).toHaveBeenCalledWith(
      CANCEL_DISPATCH_SQL,
      expect.objectContaining({
        dispatchId: 44,
        reason: 'Stopped.',
        actorUserId: 7,
        correlationId: 'corr-cancel',
      }),
    );
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.close).not.toHaveBeenCalled();
  });

  it('uses direct audit rows for dispatch timeline correlation without heuristic history joins', () => {
    expect(DISPATCH_TIMELINE_SQL).toContain('AUDIT_LOG');
    expect(DISPATCH_TIMELINE_SQL).toContain('a.CORRELATION_ID');
    expect(DISPATCH_TIMELINE_SQL).toContain('DISPATCH_RESOURCE_ALLOCATIONS');
    expect(DISPATCH_TIMELINE_SQL).not.toMatch(
      /BETWEEN\s+.*CORRELATION|MAX\(a\.CORRELATION_ID\)/is,
    );
  });

  it('keeps selected-row locking bounded and rejects queue-style SKIP LOCKED semantics', () => {
    for (const sql of [
      LOCK_APPROVAL_DISPATCH_SQL,
      LOCK_APPROVAL_INCIDENT_SQL,
      LOCK_APPROVAL_TEAM_SQL,
      LOCK_APPROVAL_RESPONDER_SQL,
      LOCK_APPROVAL_VEHICLE_SQL,
      LOCK_APPROVAL_INVENTORY_SQL,
      IDEMPOTENCY_LOOKUP_SQL,
    ]) {
      expect(sql).toMatch(/FOR UPDATE NOWAIT/);
      expect(sql).not.toMatch(/SKIP LOCKED/i);
    }
    expect(APPROVE_DISPATCH_SQL).toContain('PKG_DISPATCH.APPROVE_DISPATCH');
    expect(RESERVE_FOR_DISPATCH_SQL).toContain(
      'PKG_RESOURCE.RESERVE_FOR_DISPATCH',
    );
  });

  it('locks approval rows in deterministic order, reserves sorted inventory once, and approves on the same connection', async () => {
    const approvedRow = {
      ...baseRow,
      statusCode: 'APPROVED',
      teamStatusCode: 'DEPLOYED',
      responderId: 9,
      responderStatusCode: 'ASSIGNED',
      vehicleId: 12,
      vehicleStatusCode: 'ASSIGNED',
      incidentStatusCode: 'IN_PROGRESS',
    };
    const approvedAllocationRow = {
      ...allocationRow,
      statusCode: 'RESERVED',
      quantityReserved: 2,
    };
    const execute = vi.fn(async (sql: string) => {
      if (sql === LOCK_APPROVAL_DISPATCH_SQL) {
        return {
          rows: [
            {
              dispatchStatus: 'RECOMMENDED',
              incidentId: 7,
              teamId: 3,
              responderId: 9,
              vehicleId: 12,
            },
          ],
        };
      }
      if (sql === LOCK_APPROVAL_INCIDENT_SQL)
        return { rows: [{ incidentStatus: 'OPEN' }] };
      if (sql === LOCK_APPROVAL_TEAM_SQL)
        return { rows: [{ teamStatus: 'ACTIVE' }] };
      if (sql === LOCK_APPROVAL_RESPONDER_SQL)
        return { rows: [{ responderTeamId: 3, responderStatus: 'AVAILABLE' }] };
      if (sql === LOCK_APPROVAL_VEHICLE_SQL)
        return { rows: [{ vehicleTeamId: 3, vehicleStatus: 'AVAILABLE' }] };
      if (sql === LOCK_APPROVAL_INVENTORY_SQL)
        return {
          rows: [{ resourceId: 1, quantityOnHand: 10, quantityReserved: 0 }],
        };
      if (sql === RESERVE_FOR_DISPATCH_SQL)
        return { rows: [], outBinds: { allocationId: 901 } };
      if (sql === APPROVE_DISPATCH_SQL) return { rows: [] };
      if (sql === DISPATCH_DETAIL_SQL) return { rows: [approvedRow] };
      if (sql === ALLOCATION_LIST_SQL)
        return {
          rows: [
            approvedAllocationRow,
            {
              ...approvedAllocationRow,
              allocationId: 902,
              inventoryId: 305,
              quantityReserved: 1,
            },
          ],
        };
      if (sql === DISPATCH_TIMELINE_SQL) return { rows: [timelineRow] };
      return { rows: [] };
    });
    const connection = {
      execute,
      close: vi.fn().mockResolvedValue(undefined),
      commit: vi.fn().mockResolvedValue(undefined),
      rollback: vi.fn().mockResolvedValue(undefined),
    } as unknown as OracleConnection;
    const repository = repositoryFor(connection);

    const result = await repository.approve(
      connection,
      44,
      {
        resourceRequests: [
          { inventoryId: 305, quantity: 1 },
          { inventoryId: 201, quantity: 2 },
        ],
      },
      7,
      'corr-approve',
    );

    expect(result.statusCode).toBe('APPROVED');
    const calls = execute.mock.calls as unknown as Array<
      [string, Record<string, unknown> | undefined]
    >;
    const sqlCalls = calls.map(([sql]) => sql);
    expect(sqlCalls.indexOf(LOCK_APPROVAL_DISPATCH_SQL)).toBeLessThan(
      sqlCalls.indexOf(LOCK_APPROVAL_INCIDENT_SQL),
    );
    expect(sqlCalls.indexOf(LOCK_APPROVAL_INCIDENT_SQL)).toBeLessThan(
      sqlCalls.indexOf(LOCK_APPROVAL_TEAM_SQL),
    );
    expect(sqlCalls.indexOf(LOCK_APPROVAL_TEAM_SQL)).toBeLessThan(
      sqlCalls.indexOf(LOCK_APPROVAL_RESPONDER_SQL),
    );
    expect(sqlCalls.indexOf(LOCK_APPROVAL_RESPONDER_SQL)).toBeLessThan(
      sqlCalls.indexOf(LOCK_APPROVAL_VEHICLE_SQL),
    );
    const inventoryCalls = calls
      .filter(([sql]) => sql === LOCK_APPROVAL_INVENTORY_SQL)
      .map(([, binds]) => (binds as { inventoryId: number }).inventoryId);
    expect(inventoryCalls).toEqual([201, 305]);
    const reserveCalls = calls
      .filter(([sql]) => sql === RESERVE_FOR_DISPATCH_SQL)
      .map(([, binds]) => (binds as { inventoryId: number }).inventoryId);
    expect(reserveCalls).toEqual([201, 305]);
    expect(
      calls.filter(([sql]) => sql === RESERVE_FOR_DISPATCH_SQL),
    ).toHaveLength(2);
    expect(calls.filter(([sql]) => sql === APPROVE_DISPATCH_SQL)).toHaveLength(
      1,
    );
  });

  it('accepts selected responder and vehicle rows with NULL team assignments', async () => {
    const { connection, execute } = approvalConnectionFor({
      responderTeamId: null,
      vehicleTeamId: null,
    });
    const repository = repositoryFor(connection);

    await expect(
      repository.approve(
        connection,
        44,
        { resourceRequests: [] },
        7,
        'corr-null-asset-teams',
      ),
    ).resolves.toMatchObject({ statusCode: 'APPROVED' });

    expect(execute).toHaveBeenCalledWith(
      APPROVE_DISPATCH_SQL,
      expect.objectContaining({
        dispatchId: 44,
        actorUserId: 7,
        correlationId: 'corr-null-asset-teams',
      }),
    );
  });

  it('rejects a non-null responder team mismatch before locking the vehicle', async () => {
    const { connection, execute } = approvalConnectionFor({
      responderTeamId: 99,
      vehicleTeamId: null,
    });
    const repository = repositoryFor(connection);

    await expect(
      repository.approve(
        connection,
        44,
        { resourceRequests: [] },
        7,
        'corr-responder-team-mismatch',
      ),
    ).rejects.toMatchObject({ errorNum: 20520 });

    expect(execute).not.toHaveBeenCalledWith(
      LOCK_APPROVAL_VEHICLE_SQL,
      expect.anything(),
      expect.anything(),
    );
    expect(execute).not.toHaveBeenCalledWith(
      APPROVE_DISPATCH_SQL,
      expect.anything(),
    );
  });

  it('rejects a non-null vehicle team mismatch after locking the responder', async () => {
    const { connection, execute } = approvalConnectionFor({
      responderTeamId: null,
      vehicleTeamId: 99,
    });
    const repository = repositoryFor(connection);

    await expect(
      repository.approve(
        connection,
        44,
        { resourceRequests: [] },
        7,
        'corr-vehicle-team-mismatch',
      ),
    ).rejects.toMatchObject({ errorNum: 20521 });

    expect(execute).toHaveBeenCalledWith(
      LOCK_APPROVAL_RESPONDER_SQL,
      { responderId: 9 },
      { outFormat: expect.any(Number) },
    );
    expect(execute).not.toHaveBeenCalledWith(
      APPROVE_DISPATCH_SQL,
      expect.anything(),
    );
  });

  it('claims a new idempotency key and replays a completed command without a second claim insert', async () => {
    const { connection, execute } = connectionFor(new Map());
    execute.mockResolvedValueOnce({ rowsAffected: 1 } as never);
    const repository = repositoryFor(connection);
    const command = {
      idempotencyKey: '550e8400-e29b-41d4-a716-446655440000',
      commandType: 'DISPATCH_APPROVE' as const,
      actorUserId: 7,
      requestFingerprint: 'a'.repeat(64),
      correlationId: 'corr-1',
    };

    await expect(
      repository.claimIdempotency(connection, command),
    ).resolves.toEqual({
      replay: false,
      resultEntityId: null,
      resultStatusCode: null,
    });
    expect(execute).toHaveBeenCalledWith(
      IDEMPOTENCY_INSERT_SQL,
      expect.objectContaining(command),
    );

    execute.mockReset();
    execute.mockRejectedValueOnce({
      errorNum: 1,
      message: 'ORA-00001 unique constraint',
    });
    execute.mockResolvedValueOnce({
      rows: [
        {
          actorUserId: 7,
          commandType: 'DISPATCH_APPROVE',
          requestFingerprint: 'a'.repeat(64),
          statusCode: 'COMPLETED',
          resultEntityId: 44,
          resultStatusCode: 'APPROVED',
        },
      ],
    });
    await expect(
      repository.claimIdempotency(connection, command),
    ).resolves.toEqual({
      replay: true,
      resultEntityId: 44,
      resultStatusCode: 'APPROVED',
    });
    expect(execute).toHaveBeenCalledWith(
      IDEMPOTENCY_LOOKUP_SQL,
      expect.objectContaining({ idempotencyKey: command.idempotencyKey }),
      { outFormat: expect.any(Number) },
    );
  });

  it('rejects idempotency-key reuse when actor, command, or payload changes', async () => {
    const command = {
      idempotencyKey: '550e8400-e29b-41d4-a716-446655440000',
      commandType: 'DISPATCH_APPROVE' as const,
      actorUserId: 7,
      requestFingerprint: 'a'.repeat(64),
      correlationId: 'corr-1',
    };
    const variants = [
      {
        actorUserId: 8,
        commandType: command.commandType,
        requestFingerprint: command.requestFingerprint,
      },
      {
        actorUserId: command.actorUserId,
        commandType: 'DISPATCH_EN_ROUTE',
        requestFingerprint: command.requestFingerprint,
      },
      {
        actorUserId: command.actorUserId,
        commandType: command.commandType,
        requestFingerprint: 'b'.repeat(64),
      },
    ];

    for (const variant of variants) {
      const { connection, execute } = connectionFor(new Map());
      execute.mockRejectedValueOnce({
        errorNum: 1,
        message: 'ORA-00001 unique constraint',
      });
      execute.mockResolvedValueOnce({
        rows: [
          {
            ...variant,
            statusCode: 'COMPLETED',
            resultEntityId: 44,
            resultStatusCode: 'APPROVED',
          },
        ],
      });
      const repository = repositoryFor(connection);

      await expect(
        repository.claimIdempotency(connection, command),
      ).rejects.toMatchObject({ errorNum: 20540 });
    }
  });
});
