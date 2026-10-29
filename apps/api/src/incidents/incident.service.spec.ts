import { describe, expect, it, vi } from 'vitest';

import { IncidentService } from './incident.service.js';
import type { IncidentDetail, IncidentRepository } from './incident.types.js';
import { CorrelationContext } from '../common/correlation-context.js';
import { Role } from '../auth/auth.types.js';
import type { OracleConnection } from '../oracle-feasibility.service.js';
import type { OracleTransactionService } from '../oracle/oracle-transaction.service.js';
import { CommittedEventPublisher } from '../realtime/realtime-publisher.js';

const detail: IncidentDetail = {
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
  coordinates: { latitude: 14.676, longitude: 121.0437 },
  barangayId: 7,
  barangayDisplayName: 'Pansol',
  districtNo: 3,
  openedAt: '2026-09-13T00:00:00.000Z',
  acknowledgedAt: null,
  resolvedAt: null,
  closedAt: null,
  createdAt: '2026-09-13T00:00:00.000Z',
  updatedAt: '2026-09-13T00:00:00.000Z',
  linkedReportCount: 1,
  linkedReportIds: [],
  activeDispatchCount: 0,
  latestStatusChangeAt: '2026-09-13T00:00:00.000Z',
  linkedReports: [],
  timeline: [],
};

const actor = {
  userId: 7,
  username: 'operator',
  email: 'operator@example.test',
  displayName: 'Operator',
  role: Role.OPERATOR,
};

function transactionDouble() {
  const runInTransaction = vi.fn(
    async (
      context: unknown,
      work: (connection: OracleConnection) => Promise<IncidentDetail>,
    ) => {
      expect(context).toEqual({
        actorUserId: 7,
        correlationId: 'incident-correlation-1',
        module: 'incidents',
        operation: 'create-from-report',
      });
      return work({} as OracleConnection);
    },
  );
  return { runInTransaction } as unknown as Pick<
    OracleTransactionService,
    'runInTransaction'
  >;
}

function immediateTransactionDouble() {
  const runInTransaction = vi.fn(
    async (
      _context: unknown,
      work: (connection: OracleConnection) => Promise<IncidentDetail>,
    ) => work({} as OracleConnection),
  );
  return { runInTransaction } as unknown as Pick<
    OracleTransactionService,
    'runInTransaction'
  >;
}

function createPublisherDouble() {
  return {
    publish: vi.fn().mockResolvedValue(null),
  };
}

function createService(
  repository: IncidentRepository,
  transactions: OracleTransactionService,
  correlation: CorrelationContext,
  publisher: Pick<CommittedEventPublisher, 'publish'>,
): IncidentService {
  return new IncidentService(
    repository,
    transactions,
    correlation,
    publisher as unknown as CommittedEventPublisher,
  );
}

describe('IncidentService', () => {
  it('uses the revalidated request actor and correlation context for a package-backed command', async () => {
    const repository: Pick<IncidentRepository, 'createFromReport'> = {
      createFromReport: vi.fn().mockResolvedValue(detail),
    };
    const transactions = transactionDouble();
    const correlation = new CorrelationContext();
    const service = new IncidentService(
      repository as IncidentRepository,
      transactions as unknown as OracleTransactionService,
      correlation,
      createPublisherDouble() as unknown as CommittedEventPublisher,
    );

    const result = await correlation.run('incident-correlation-1', () =>
      service.createFromReport(
        {
          sosReportId: 101,
          title: 'Flooding near creek',
          summary: 'Water is rising.',
          priorityCode: 'HIGH',
        },
        actor,
      ),
    );

    expect(result).toBe(detail);
    expect(repository.createFromReport).toHaveBeenCalledWith(
      expect.anything(),
      {
        sosReportId: 101,
        title: 'Flooding near creek',
        summary: 'Water is rising.',
        priorityCode: 'HIGH',
      },
      7,
      'incident-correlation-1',
    );
  });

  it('does not derive the command actor from a caller-supplied payload field', async () => {
    const repository: Pick<IncidentRepository, 'createFromReport'> = {
      createFromReport: vi.fn().mockResolvedValue(detail),
    };
    const transactions = transactionDouble();
    const correlation = new CorrelationContext();
    const service = new IncidentService(
      repository as IncidentRepository,
      transactions as unknown as OracleTransactionService,
      correlation,
      createPublisherDouble() as unknown as CommittedEventPublisher,
    );

    await correlation.run('incident-correlation-1', () =>
      service.createFromReport(
        {
          sosReportId: 101,
          title: 'Flooding near creek',
          summary: 'Water is rising.',
          priorityCode: 'HIGH',
        },
        actor,
      ),
    );

    expect(repository.createFromReport).toHaveBeenCalledWith(
      expect.anything(),
      expect.not.objectContaining({ actorUserId: 999 }),
      7,
      'incident-correlation-1',
    );
  });

  it('publishes a create event only after the caller-owned transaction resolves', async () => {
    let releaseCommit!: () => void;
    const commitResolved = new Promise<void>((resolve) => {
      releaseCommit = resolve;
    });
    const repository: Pick<IncidentRepository, 'createFromReport'> = {
      createFromReport: vi.fn().mockResolvedValue(detail),
    };
    const runInTransaction = vi.fn(
      async (
        _context: unknown,
        work: (connection: OracleConnection) => Promise<IncidentDetail>,
      ) => {
        const result = await work({} as OracleConnection);
        await commitResolved;
        return result;
      },
    );
    const publisher = createPublisherDouble();
    const correlation = new CorrelationContext();
    const service = createService(
      repository as IncidentRepository,
      { runInTransaction } as unknown as OracleTransactionService,
      correlation,
      publisher,
    );

    const command = correlation.run('incident-correlation-1', () =>
      service.createFromReport(
        {
          sosReportId: 101,
          title: 'Flooding near creek',
          summary: 'Water is rising.',
          priorityCode: 'HIGH',
        },
        actor,
      ),
    );

    await Promise.resolve();
    expect(publisher.publish).not.toHaveBeenCalled();

    releaseCommit();
    await expect(command).resolves.toBe(detail);
    expect(publisher.publish).toHaveBeenCalledOnce();
  });

  it.each([
    {
      operation: 'createFromReport',
      eventName: 'incident.created',
      invoke: (service: IncidentService) =>
        service.createFromReport(
          {
            sosReportId: 101,
            title: 'Do not publish this title',
            summary: 'Do not publish this summary',
            priorityCode: 'HIGH',
          },
          actor,
        ),
      payload: {
        incidentReference: 'INC-44',
        incidentTypeCode: 'FLOOD',
        statusCode: 'OPEN',
        priorityCode: 'HIGH',
        linkedReportCount: 1,
        sosReportId: 101,
      },
    },
    {
      operation: 'linkReport',
      eventName: 'incident.report-linked',
      invoke: (service: IncidentService) =>
        service.linkReport(
          44,
          { sosReportId: 101, linkType: 'PRIMARY' },
          actor,
        ),
      payload: {
        incidentReference: 'INC-44',
        statusCode: 'OPEN',
        priorityCode: 'HIGH',
        linkedReportCount: 1,
        sosReportId: 101,
        linkType: 'PRIMARY',
      },
    },
    {
      operation: 'setPriority',
      eventName: 'incident.updated',
      invoke: (service: IncidentService) =>
        service.setPriority(44, { priorityCode: 'HIGH' }, actor),
      payload: {
        incidentReference: 'INC-44',
        statusCode: 'OPEN',
        priorityCode: 'HIGH',
        activeDispatchCount: 0,
      },
    },
    {
      operation: 'transitionStatus',
      eventName: 'incident.updated',
      invoke: (service: IncidentService) =>
        service.transitionStatus(
          44,
          { statusCode: 'OPEN', changeReason: 'operator action' },
          actor,
        ),
      payload: {
        incidentReference: 'INC-44',
        statusCode: 'OPEN',
        priorityCode: 'HIGH',
        activeDispatchCount: 0,
      },
    },
  ])(
    'maps $operation to a committed event with an authoritative payload and correlation',
    async ({ invoke, eventName, payload }) => {
      const repository = {
        createFromReport: vi.fn().mockResolvedValue(detail),
        linkReport: vi.fn().mockResolvedValue(detail),
        setPriority: vi.fn().mockResolvedValue(detail),
        transitionStatus: vi.fn().mockResolvedValue(detail),
      } as unknown as IncidentRepository;
      const publisher = createPublisherDouble();
      const correlation = new CorrelationContext();
      const service = createService(
        repository,
        immediateTransactionDouble() as unknown as OracleTransactionService,
        correlation,
        publisher,
      );

      await correlation.run('incident-correlation-1', () => invoke(service));

      expect(publisher.publish).toHaveBeenCalledOnce();
      expect(publisher.publish).toHaveBeenCalledWith({
        eventName,
        correlationId: 'incident-correlation-1',
        entityId: 44,
        updatedAt: '2026-09-13T00:00:00.000Z',
        payload,
      });
    },
  );

  it('does not publish when the caller-owned transaction rejects', async () => {
    const transactionError = new Error('transaction rejected');
    const repository = {
      createFromReport: vi.fn().mockResolvedValue(detail),
    } as unknown as IncidentRepository;
    const publisher = createPublisherDouble();
    const correlation = new CorrelationContext();
    const service = createService(
      repository,
      {
        runInTransaction: vi.fn().mockRejectedValue(transactionError),
      } as unknown as OracleTransactionService,
      correlation,
      publisher,
    );

    await expect(
      correlation.run('incident-correlation-1', () =>
        service.setPriority(44, { priorityCode: 'CRITICAL' }, actor),
      ),
    ).rejects.toBe(transactionError);
    expect(publisher.publish).not.toHaveBeenCalled();
  });

  it('preserves the committed result when the concrete event transport fails', async () => {
    const transport = {
      publish: vi.fn().mockRejectedValue(new Error('transport unavailable')),
    };
    const publisher = new CommittedEventPublisher(transport, {
      error: vi.fn(),
    });
    const repository = {
      transitionStatus: vi.fn().mockResolvedValue(detail),
    } as unknown as IncidentRepository;
    const correlation = new CorrelationContext();
    const service = createService(
      repository,
      immediateTransactionDouble() as unknown as OracleTransactionService,
      correlation,
      publisher,
    );

    await expect(
      correlation.run('incident-correlation-1', () =>
        service.transitionStatus(
          44,
          { statusCode: 'OPEN', changeReason: 'transport failure test' },
          actor,
        ),
      ),
    ).resolves.toBe(detail);
    expect(transport.publish).toHaveBeenCalledOnce();
  });

  it('falls back to another authoritative timestamp without inventing an entity version', async () => {
    const fallbackDetail = {
      ...detail,
      updatedAt: null,
      latestStatusChangeAt: '2026-09-13T00:01:00.000Z',
    };
    const repository = {
      setPriority: vi.fn().mockResolvedValue(fallbackDetail),
    } as unknown as IncidentRepository;
    const publisher = createPublisherDouble();
    const correlation = new CorrelationContext();
    const service = createService(
      repository,
      immediateTransactionDouble() as unknown as OracleTransactionService,
      correlation,
      publisher,
    );

    await correlation.run('incident-correlation-1', () =>
      service.setPriority(44, { priorityCode: 'HIGH' }, actor),
    );

    expect(publisher.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        updatedAt: '2026-09-13T00:01:00.000Z',
      }),
    );
    expect(publisher.publish.mock.calls[0]?.[0]).not.toHaveProperty(
      'entityVersion',
    );
  });
});
