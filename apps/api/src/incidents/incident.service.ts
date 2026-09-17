import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import type { AuthenticatedActor } from '../auth/auth.types.js';
import { CorrelationContext } from '../common/correlation-context.js';
import {
  OracleTransactionService,
  type OperationContext,
} from '../oracle/oracle-transaction.service.js';
import { CommittedEventPublisher } from '../realtime/realtime-publisher.js';
import type { OperationalEventName } from '../realtime/realtime.contract.js';
import { INCIDENT_REPOSITORY } from './incident.types.js';
import type {
  CreateFromReportInput,
  IncidentDetail,
  IncidentListItem,
  IncidentRepository,
  IncidentTimelineResponse,
  LinkReportInput,
  SetPriorityInput,
  TransitionStatusInput,
} from './incident.types.js';
import type { OracleConnection } from '../oracle-feasibility.service.js';

@Injectable()
export class IncidentService {
  constructor(
    @Inject(INCIDENT_REPOSITORY)
    private readonly repository: IncidentRepository,
    private readonly transactions: OracleTransactionService,
    private readonly correlation: CorrelationContext,
    private readonly publisher: CommittedEventPublisher,
  ) {}

  list(): Promise<IncidentListItem[]> {
    return this.repository.list();
  }

  findById(incidentId: number): Promise<IncidentDetail | null> {
    return this.repository.findById(incidentId);
  }

  getTimeline(incidentId: number): Promise<IncidentTimelineResponse | null> {
    return this.repository.getTimeline(incidentId);
  }

  createFromReport(
    input: CreateFromReportInput,
    actor: AuthenticatedActor,
  ): Promise<IncidentDetail> {
    return this.runCommand(
      'create-from-report',
      actor,
      'incident.created',
      (detail) => ({
        ...incidentStatePayload(detail),
        incidentTypeCode: detail.incidentTypeCode,
        linkedReportCount: detail.linkedReportCount,
        sosReportId: input.sosReportId,
      }),
      (connection, correlationId) =>
        this.repository.createFromReport(
          connection,
          input,
          actor.userId,
          correlationId,
        ),
    );
  }

  linkReport(
    incidentId: number,
    input: LinkReportInput,
    actor: AuthenticatedActor,
  ): Promise<IncidentDetail> {
    return this.runCommand(
      'link-report',
      actor,
      'incident.report-linked',
      (detail) => ({
        ...incidentStatePayload(detail),
        linkedReportCount: detail.linkedReportCount,
        sosReportId: input.sosReportId,
        linkType: input.linkType,
      }),
      (connection, correlationId) =>
        this.repository.linkReport(
          connection,
          incidentId,
          input,
          actor.userId,
          correlationId,
        ),
    );
  }

  setPriority(
    incidentId: number,
    input: SetPriorityInput,
    actor: AuthenticatedActor,
  ): Promise<IncidentDetail> {
    return this.runCommand(
      'set-priority',
      actor,
      'incident.updated',
      (detail) => ({
        ...incidentStatePayload(detail),
        activeDispatchCount: detail.activeDispatchCount,
      }),
      (connection, correlationId) =>
        this.repository.setPriority(
          connection,
          incidentId,
          input,
          actor.userId,
          correlationId,
        ),
    );
  }

  transitionStatus(
    incidentId: number,
    input: TransitionStatusInput,
    actor: AuthenticatedActor,
  ): Promise<IncidentDetail> {
    return this.runCommand(
      'transition-status',
      actor,
      'incident.updated',
      (detail) => ({
        ...incidentStatePayload(detail),
        activeDispatchCount: detail.activeDispatchCount,
      }),
      (connection, correlationId) =>
        this.repository.transitionStatus(
          connection,
          incidentId,
          input,
          actor.userId,
          correlationId,
        ),
    );
  }

  private async runCommand(
    operation: string,
    actor: AuthenticatedActor,
    eventName: OperationalEventName,
    payload: (detail: IncidentDetail) => Record<string, unknown>,
    work: (
      connection: OracleConnection,
      correlationId: string,
    ) => Promise<IncidentDetail>,
  ): Promise<IncidentDetail> {
    const correlationId = this.correlation.current() ?? randomUUID();
    const context: OperationContext = {
      actorUserId: actor.userId,
      correlationId,
      module: 'incidents',
      operation,
    };
    const detail = await this.transactions.runInTransaction(
      context,
      (connection) => work(connection, correlationId),
    );

    // The transaction runner resolves only after COMMIT.  Keep publication
    // outside its callback so a transport cannot become part of Oracle's
    // commit/rollback outcome.
    const updatedAt = authoritativeIncidentTimestamp(detail);
    if (updatedAt) {
      try {
        await this.publisher.publish({
          eventName,
          correlationId,
          entityId: detail.incidentId,
          updatedAt,
          payload: payload(detail),
        });
      } catch {
        // Realtime is advisory; a committed API result must remain usable even
        // when an injected transport rejects unexpectedly.
      }
    }

    return detail;
  }
}

function incidentStatePayload(detail: IncidentDetail): Record<string, unknown> {
  return {
    incidentReference: detail.incidentReference,
    statusCode: detail.statusCode,
    priorityCode: detail.priorityCode,
  };
}

function authoritativeIncidentTimestamp(detail: IncidentDetail): string | null {
  return detail.updatedAt ?? detail.latestStatusChangeAt ?? detail.createdAt;
}
