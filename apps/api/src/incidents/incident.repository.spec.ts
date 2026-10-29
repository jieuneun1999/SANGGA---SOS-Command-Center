import { describe, expect, it, vi } from 'vitest';

import {
  CREATE_FROM_REPORT_SQL,
  INCIDENT_DETAIL_SQL,
  INCIDENT_LINKED_REPORTS_SQL,
  INCIDENT_LIST_SQL,
  INCIDENT_TIMELINE_SQL,
  LINK_REPORT_SQL,
  SET_PRIORITY_SQL,
  TRANSITION_STATUS_SQL,
  OracleIncidentRepository,
} from './incident.repository.js';
import type { OracleConnection } from '../oracle-feasibility.service.js';

const baseRow = {
  incidentId: 44,
  incidentReference: 'INC-44',
  incidentTypeCode: 'FLOOD',
  incidentTypeLabel: 'Flood',
  title: 'Flooding near creek',
  summary: 'Water is rising.',
  statusCode: 'OPEN',
  statusLabel: 'Open',
  priorityCode: 'HIGH',
  priorityLabel: 'High',
  latitude: 14.676,
  longitude: 121.0437,
  barangayId: 7,
  barangayDisplayName: 'Pansol',
  districtNo: 3,
  openedAt: new Date('2026-09-13T00:00:00.000Z'),
  acknowledgedAt: null,
  resolvedAt: null,
  closedAt: null,
  createdAt: new Date('2026-09-13T00:00:00.000Z'),
  updatedAt: new Date('2026-09-13T00:00:00.000Z'),
  linkedReportCount: 1,
  activeDispatchCount: 0,
  latestStatusChangeAt: new Date('2026-09-13T00:00:00.000Z'),
};

const reportRow = {
  sosReportId: 101,
  sosReference: 'SOS-101',
  clientReportId: 'client-101',
  emergencyType: 'FLOOD',
  statusCode: 'LINKED',
  peopleCount: 2,
  description: 'Water is rising.',
  reportedAt: new Date('2026-09-13T00:00:00.000Z'),
  receivedAt: new Date('2026-09-13T00:00:01.000Z'),
  latitude: 14.676,
  longitude: 121.0437,
  barangayId: 7,
  barangayDisplayName: 'Pansol',
  linkType: 'PRIMARY',
  linkedAt: new Date('2026-09-13T00:00:02.000Z'),
  linkedByUserId: 7,
};

const historyRow = {
  eventId: 1,
  eventType: 'STATUS',
  actionType: 'CREATE_FROM_REPORT',
  statusCode: 'OPEN',
  priorStatusCode: null,
  occurredAt: new Date('2026-09-13T00:00:00.000Z'),
  actorUserId: 7,
  actorUsername: 'SIM-OP-01',
  reason: 'Incident created from SOS report',
  correlationId: 'corr-1',
};

function connectionFor(rowsBySql: Map<string, unknown[]>) {
  const execute = vi.fn();
  execute.mockImplementation(async (sql: string) => ({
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
  return new OracleIncidentRepository({
    getConnection: vi.fn().mockResolvedValue(connection),
  } as never);
}

describe('OracleIncidentRepository', () => {
  it('returns authoritative report identities for every linked report independent of title text', async () => {
    const { connection, execute } = connectionFor(new Map());
    execute.mockImplementation(async (sql: string) => ({
      rows: sql === INCIDENT_LIST_SQL ? [baseRow] : [
        { incidentId: 44, sosReportId: 101 },
        { incidentId: 44, sosReportId: 102 },
        { incidentId: 45, sosReportId: 103 },
      ],
    }));

    expect(await repositoryFor(connection).list()).toEqual([
      expect.objectContaining({ incidentId: 44, linkedReportIds: [101, 102] }),
    ]);
    expect(connection.close).toHaveBeenCalledOnce();
    expect(connection.commit).not.toHaveBeenCalled();
  });

  it('reads incident lists through a pooled connection and always closes it', async () => {
    const { connection, execute } = connectionFor(
      new Map([[INCIDENT_LIST_SQL, [baseRow]]]),
    );
    const repository = repositoryFor(connection);

    const result = await repository.list();

    expect(result[0]).toMatchObject({
      incidentId: 44,
      incidentReference: 'INC-44',
      coordinates: { latitude: 14.676, longitude: 121.0437 },
      linkedReportCount: 1,
    });
    expect(execute).toHaveBeenCalledWith(INCIDENT_LIST_SQL, {}, { outFormat: expect.any(Number) });
    expect(connection.close).toHaveBeenCalledOnce();
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.rollback).not.toHaveBeenCalled();
  });

  it('executes create-from-report with the package binds and reads the committed shape back on the same connection', async () => {
    const { connection, execute } = connectionFor(
      new Map([
        [CREATE_FROM_REPORT_SQL, []],
        [INCIDENT_DETAIL_SQL, [baseRow]],
        [INCIDENT_LINKED_REPORTS_SQL, [reportRow]],
        [INCIDENT_TIMELINE_SQL, [historyRow]],
      ]),
    );
    execute.mockImplementationOnce(async () => ({
      outBinds: { incidentId: 44, incidentReference: 'INC-44' },
    }));
    const repository = repositoryFor(connection);

    const result = await repository.createFromReport(
      connection,
      {
        sosReportId: 101,
        title: 'Flooding near creek',
        summary: 'Water is rising.',
        priorityCode: 'HIGH',
      },
      7,
      'corr-1',
    );

    expect(result.incidentId).toBe(44);
    expect(execute.mock.calls[0]).toEqual([
      CREATE_FROM_REPORT_SQL,
      expect.objectContaining({
        sosReportId: 101,
        title: 'Flooding near creek',
        priorityCode: 'HIGH',
        actorUserId: 7,
        correlationId: 'corr-1',
        incidentId: expect.objectContaining({ dir: expect.anything() }),
      }),
    ]);
    expect(execute).toHaveBeenCalledWith(INCIDENT_DETAIL_SQL, { incidentId: 44 }, { outFormat: expect.any(Number) });
    expect(execute).toHaveBeenCalledWith(INCIDENT_LINKED_REPORTS_SQL, { incidentId: 44 }, { outFormat: expect.any(Number) });
    expect(execute).toHaveBeenCalledWith(INCIDENT_TIMELINE_SQL, { incidentId: 44 }, { outFormat: expect.any(Number) });
    expect(connection.close).not.toHaveBeenCalled();
  });

  it('reuses the caller transaction for link, priority, and status package commands', async () => {
    const { connection, execute } = connectionFor(
      new Map([
        [INCIDENT_DETAIL_SQL, [baseRow]],
        [INCIDENT_LINKED_REPORTS_SQL, [reportRow]],
        [INCIDENT_TIMELINE_SQL, [historyRow]],
      ]),
    );
    const repository = repositoryFor(connection);

    await repository.linkReport(connection, 44, { sosReportId: 102, linkType: 'RELATED' }, 7, 'corr-link');
    await repository.setPriority(connection, 44, { priorityCode: 'CRITICAL' }, 7, 'corr-priority');
    await repository.transitionStatus(connection, 44, { statusCode: 'ACKNOWLEDGED', changeReason: 'Confirmed.' }, 7, 'corr-status');

    expect(execute).toHaveBeenCalledWith(LINK_REPORT_SQL, expect.objectContaining({ incidentId: 44, sosReportId: 102, linkType: 'RELATED', actorUserId: 7, correlationId: 'corr-link' }));
    expect(execute).toHaveBeenCalledWith(SET_PRIORITY_SQL, expect.objectContaining({ incidentId: 44, priorityCode: 'CRITICAL', actorUserId: 7, correlationId: 'corr-priority' }));
    expect(execute).toHaveBeenCalledWith(TRANSITION_STATUS_SQL, expect.objectContaining({ incidentId: 44, newStatusCode: 'ACKNOWLEDGED', changeReason: 'Confirmed.', actorUserId: 7, correlationId: 'corr-status' }));
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.close).not.toHaveBeenCalled();
  });

  it('closes a detail read connection when any readback query fails', async () => {
    const { connection, execute } = connectionFor(new Map());
    execute.mockRejectedValueOnce(new Error('query failed'));
    const repository = repositoryFor(connection);

    await expect(repository.findById(44)).rejects.toThrow('query failed');
    expect(connection.close).toHaveBeenCalledOnce();
  });
});
