import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import type { AuthenticatedActor } from '../auth/auth.types.js';
import { CorrelationContext } from '../common/correlation-context.js';
import type { OracleConnection } from '../oracle-feasibility.service.js';
import {
  OracleTransactionService,
  type OperationContext,
} from '../oracle/oracle-transaction.service.js';
import {
  canonicalDispatchCommandFingerprint,
  normalizeIdempotencyKey,
} from './dispatch.contract.js';
import { CommittedEventPublisher } from '../realtime/realtime-publisher.js';
import type {
  OperationalEventInput,
  OperationalEventName,
} from '../realtime/realtime.contract.js';
import { DISPATCH_REPOSITORY } from './dispatch.types.js';
import type {
  ApproveDispatchInput,
  CancelDispatchInput,
  CreateDispatchRecommendationInput,
  CreateDispatchRecommendationResponse,
  DispatchDetail,
  DispatchListItem,
  DispatchRepository,
  DispatchTimelineResponse,
  DispatchCommandType,
} from './dispatch.types.js';

type DispatchCommandResult =
  DispatchDetail | CreateDispatchRecommendationResponse;

type DispatchOperation =
  | 'create-recommendation'
  | 'approve'
  | 'mark-en-route'
  | 'mark-arrived'
  | 'complete'
  | 'cancel';

type CommandMutationResult<T> = {
  result: T;
  committedMutation: boolean;
};

type CommandExecution<T> = CommandMutationResult<T> & {
  correlationId: string;
};

function positiveId(value: number | null | undefined): number | null {
  return value !== null &&
    value !== undefined &&
    Number.isSafeInteger(value) &&
    value > 0
    ? value
    : null;
}

function authoritativeTimestamp(
  value: string | null | undefined,
): value is string {
  return (
    typeof value === 'string' &&
    value.includes('T') &&
    !Number.isNaN(Date.parse(value))
  );
}

function firstAuthoritativeTimestamp(
  values: readonly (string | null | undefined)[],
): string | null {
  return values.find(authoritativeTimestamp) ?? null;
}

function resultDispatch(result: DispatchCommandResult): DispatchDetail {
  return 'dispatch' in result ? result.dispatch : result;
}

@Injectable()
export class DispatchService {
  constructor(
    @Inject(DISPATCH_REPOSITORY)
    private readonly repository: DispatchRepository,
    private readonly transactions: OracleTransactionService,
    private readonly correlation: CorrelationContext,
    private readonly events: CommittedEventPublisher,
  ) {}

  list(): Promise<DispatchListItem[]> {
    return this.repository.list();
  }

  findById(dispatchId: number): Promise<DispatchDetail | null> {
    return this.repository.findById(dispatchId);
  }

  getTimeline(dispatchId: number): Promise<DispatchTimelineResponse | null> {
    return this.repository.getTimeline(dispatchId);
  }

  createRecommendation(
    input: CreateDispatchRecommendationInput,
    actor: AuthenticatedActor,
    idempotencyKey: string,
  ): Promise<CreateDispatchRecommendationResponse> {
    return this.runIdempotentCommand(
      'create-recommendation',
      'DISPATCH_CREATE_RECOMMENDATION',
      null,
      input,
      actor,
      idempotencyKey,
      async (connection, correlationId) => {
        const dispatch = await this.repository.createRecommendation(
          connection,
          input,
          actor.userId,
          correlationId,
        );
        return { dispatch, pendingResourceRequests: input.resourceRequests };
      },
      (dispatch) => ({
        dispatch,
        pendingResourceRequests: input.resourceRequests,
      }),
      201,
    );
  }

  approve(
    dispatchId: number,
    input: ApproveDispatchInput,
    actor: AuthenticatedActor,
    idempotencyKey: string,
  ): Promise<DispatchDetail> {
    return this.runIdempotentCommand(
      'approve',
      'DISPATCH_APPROVE',
      dispatchId,
      input,
      actor,
      idempotencyKey,
      (connection, correlationId) =>
        this.repository.approve(
          connection,
          dispatchId,
          input,
          actor.userId,
          correlationId,
        ),
      (dispatch) => dispatch,
    );
  }

  markEnRoute(
    dispatchId: number,
    actor: AuthenticatedActor,
    idempotencyKey: string,
  ): Promise<DispatchDetail> {
    return this.runIdempotentCommand(
      'mark-en-route',
      'DISPATCH_EN_ROUTE',
      dispatchId,
      {},
      actor,
      idempotencyKey,
      (connection, correlationId) =>
        this.repository.markEnRoute(
          connection,
          dispatchId,
          actor.userId,
          correlationId,
        ),
      (dispatch) => dispatch,
    );
  }

  markArrived(
    dispatchId: number,
    actor: AuthenticatedActor,
    idempotencyKey: string,
  ): Promise<DispatchDetail> {
    return this.runIdempotentCommand(
      'mark-arrived',
      'DISPATCH_ARRIVED',
      dispatchId,
      {},
      actor,
      idempotencyKey,
      (connection, correlationId) =>
        this.repository.markArrived(
          connection,
          dispatchId,
          actor.userId,
          correlationId,
        ),
      (dispatch) => dispatch,
    );
  }

  complete(
    dispatchId: number,
    actor: AuthenticatedActor,
    idempotencyKey: string,
  ): Promise<DispatchDetail> {
    return this.runIdempotentCommand(
      'complete',
      'DISPATCH_COMPLETE',
      dispatchId,
      {},
      actor,
      idempotencyKey,
      (connection, correlationId) =>
        this.repository.complete(
          connection,
          dispatchId,
          actor.userId,
          correlationId,
        ),
      (dispatch) => dispatch,
    );
  }

  cancel(
    dispatchId: number,
    input: CancelDispatchInput,
    actor: AuthenticatedActor,
    idempotencyKey: string,
  ): Promise<DispatchDetail> {
    return this.runIdempotentCommand(
      'cancel',
      'DISPATCH_CANCEL',
      dispatchId,
      input,
      actor,
      idempotencyKey,
      (connection, correlationId) =>
        this.repository.cancel(
          connection,
          dispatchId,
          input.reason,
          actor.userId,
          correlationId,
        ),
      (dispatch) => dispatch,
    );
  }

  private runIdempotentCommand<T extends DispatchCommandResult>(
    operation: DispatchOperation,
    commandType: DispatchCommandType,
    entityId: number | null,
    payload: unknown,
    actor: AuthenticatedActor,
    idempotencyKey: string,
    work: (connection: OracleConnection, correlationId: string) => Promise<T>,
    replay: (dispatch: DispatchDetail) => T,
    resultHttpStatus = 200,
  ): Promise<T> {
    const normalizedKey = normalizeIdempotencyKey(idempotencyKey);
    if (!normalizedKey) {
      throw new Error('A valid UUID Idempotency-Key is required');
    }
    const fingerprint = canonicalDispatchCommandFingerprint(
      commandType,
      entityId,
      payload,
    );
    return this.runCommand(
      operation,
      actor,
      async (connection, correlationId) => {
        const claim = await this.repository.claimIdempotency(connection, {
          idempotencyKey: normalizedKey,
          commandType,
          actorUserId: actor.userId,
          requestFingerprint: fingerprint,
          correlationId,
        });
        if (claim.replay) {
          if (!claim.resultEntityId)
            throw new Error('Idempotent dispatch result is missing');
          const current = await this.repository.readDetail(
            connection,
            claim.resultEntityId,
          );
          if (!current)
            throw new Error('Idempotent dispatch result no longer exists');
          return {
            result: replay(current),
            committedMutation: false,
          };
        }

        const result = await work(connection, correlationId);
        const dispatch: DispatchDetail =
          'dispatch' in result ? result.dispatch : (result as DispatchDetail);
        await this.repository.completeIdempotency(connection, normalizedKey, {
          resultEntityId: dispatch.dispatchId,
          resultStatusCode: dispatch.statusCode,
          resultHttpStatus,
          responseJson: JSON.stringify({
            dispatchId: dispatch.dispatchId,
            statusCode: dispatch.statusCode,
          }),
        });
        return { result, committedMutation: true };
      },
    ).then(async ({ result, committedMutation, correlationId }) => {
      if (committedMutation) {
        try {
          await this.publishCommittedEvents(operation, result, correlationId);
        } catch {
          // A malformed event projection must not replace the committed result.
        }
      }
      return result;
    });
  }

  private async runCommand<T>(
    operation: DispatchOperation,
    actor: AuthenticatedActor,
    work: (
      connection: OracleConnection,
      correlationId: string,
    ) => Promise<CommandMutationResult<T>>,
  ): Promise<CommandExecution<T>> {
    const correlationId = this.correlation.current() ?? randomUUID();
    const context: OperationContext = {
      actorUserId: actor.userId,
      correlationId,
      module: 'dispatches',
      operation,
    };
    const result = await this.transactions.runInTransaction(
      context,
      (connection) => work(connection, correlationId),
    );
    return { ...result, correlationId };
  }

  private async publishCommittedEvents<T extends DispatchCommandResult>(
    operation: DispatchOperation,
    result: T,
    correlationId: string,
  ): Promise<void> {
    const dispatch = resultDispatch(result);
    const dispatchTimestamp = this.dispatchTimestamp(operation, dispatch);
    const dispatchId = positiveId(dispatch.dispatchId);
    if (!dispatchId || !dispatchTimestamp) return;

    const dispatchEventName: OperationalEventName =
      operation === 'create-recommendation'
        ? 'dispatch.created'
        : 'dispatch.updated';
    await this.publishEvent(
      dispatchEventName,
      dispatchId,
      correlationId,
      dispatchTimestamp,
      {
        dispatchId,
        incidentId: dispatch.incidentId,
        teamId: dispatch.teamId,
        responderId: dispatch.responderId,
        vehicleId: dispatch.vehicleId,
        statusCode: dispatch.statusCode,
        allocationCount: dispatch.resourceAllocations.length,
      },
    );

    if (operation === 'create-recommendation') return;

    if (
      [
        'approve',
        'mark-en-route',
        'mark-arrived',
        'complete',
        'cancel',
      ].includes(operation)
    ) {
      await this.publishEvent(
        'asset.team.updated',
        dispatch.teamId,
        correlationId,
        dispatchTimestamp,
        {
          dispatchId,
          teamId: dispatch.teamId,
          teamStatusCode: dispatch.teamStatusCode,
          responderId: dispatch.responderId,
          responderStatusCode: dispatch.responderStatusCode,
          dispatchStatusCode: dispatch.statusCode,
        },
      );
    }

    if (
      ['approve', 'mark-en-route', 'complete', 'cancel'].includes(operation)
    ) {
      await this.publishEvent(
        'asset.vehicle.updated',
        dispatch.vehicleId,
        correlationId,
        dispatchTimestamp,
        {
          dispatchId,
          vehicleId: dispatch.vehicleId,
          vehicleStatusCode: dispatch.vehicleStatusCode,
          dispatchStatusCode: dispatch.statusCode,
        },
      );
    }

    if (['approve', 'complete', 'cancel'].includes(operation)) {
      await this.publishResourceEvents(
        operation,
        dispatch,
        correlationId,
        dispatchTimestamp,
      );
    }
  }

  private async publishResourceEvents(
    operation: DispatchOperation,
    dispatch: DispatchDetail,
    correlationId: string,
    dispatchTimestamp: string,
  ): Promise<void> {
    const allocations = [...dispatch.resourceAllocations]
      .map((allocation, index) => ({ allocation, index }))
      .filter(({ allocation }) => positiveId(allocation.allocationId) !== null)
      .sort(
        (left, right) =>
          (positiveId(left.allocation.allocationId) as number) -
            (positiveId(right.allocation.allocationId) as number) ||
          left.index - right.index,
      );
    const inventoryGroups = new Map<
      number,
      {
        allocationIds: number[];
        statusCodes: Set<string>;
        timestamp: string;
      }
    >();

    for (const { allocation } of allocations) {
      const allocationId = positiveId(allocation.allocationId);
      const inventoryId = positiveId(allocation.inventoryId);
      if (!allocationId || !inventoryId) continue;
      const timestamp = this.allocationTimestamp(
        operation,
        allocation,
        dispatchTimestamp,
      );
      if (!timestamp) continue;

      await this.publishEvent(
        'resource.allocation.updated',
        allocationId,
        correlationId,
        timestamp,
        {
          allocationId,
          dispatchId: dispatch.dispatchId,
          inventoryId,
          quantityReserved: allocation.quantityReserved,
          quantityIssued: allocation.quantityIssued,
          statusCode: allocation.statusCode,
        },
      );

      let group = inventoryGroups.get(inventoryId);
      if (!group) {
        group = {
          allocationIds: [],
          statusCodes: new Set<string>(),
          timestamp,
        };
        inventoryGroups.set(inventoryId, group);
      }
      group.allocationIds.push(allocationId);
      if (
        typeof allocation.statusCode === 'string' &&
        allocation.statusCode.trim()
      ) {
        group.statusCodes.add(allocation.statusCode);
      }
    }

    for (const [inventoryId, group] of [...inventoryGroups.entries()].sort(
      ([left], [right]) => left - right,
    )) {
      await this.publishEvent(
        'resource.inventory.updated',
        inventoryId,
        correlationId,
        group.timestamp,
        {
          dispatchId: dispatch.dispatchId,
          inventoryId,
          allocationIds: group.allocationIds,
          allocationCount: group.allocationIds.length,
          statusCodes: [...group.statusCodes].sort(),
        },
      );
    }
  }

  private dispatchTimestamp(
    operation: DispatchOperation,
    dispatch: DispatchDetail,
  ): string | null {
    const operationTimestamp =
      operation === 'create-recommendation'
        ? [dispatch.createdAt]
        : operation === 'approve'
          ? [dispatch.approvedAt]
          : operation === 'mark-en-route'
            ? [dispatch.departedAt]
            : operation === 'mark-arrived'
              ? [dispatch.arrivedAt]
              : operation === 'complete'
                ? [dispatch.completedAt]
                : [];
    return firstAuthoritativeTimestamp([
      ...operationTimestamp,
      dispatch.updatedAt,
      dispatch.createdAt,
      dispatch.requestedAt,
      dispatch.approvedAt,
      dispatch.departedAt,
      dispatch.arrivedAt,
      dispatch.completedAt,
    ]);
  }

  private allocationTimestamp(
    operation: DispatchOperation,
    allocation: DispatchDetail['resourceAllocations'][number],
    dispatchTimestamp: string,
  ): string | null {
    const operationTimestamp =
      operation === 'approve'
        ? [allocation.reservedAt]
        : operation === 'complete' || operation === 'cancel'
          ? [allocation.releasedAt]
          : [];
    return firstAuthoritativeTimestamp([
      ...operationTimestamp,
      allocation.updatedAt,
      allocation.reservedAt,
      allocation.issuedAt,
      allocation.releasedAt,
      dispatchTimestamp,
    ]);
  }

  private async publishEvent(
    eventName: OperationalEventName,
    entityId: number | null,
    correlationId: string,
    timestamp: string | null,
    payload: Record<string, unknown>,
  ): Promise<void> {
    const positiveEntityId = positiveId(entityId);
    if (!positiveEntityId || !timestamp) return;
    const input: OperationalEventInput<Record<string, unknown>> = {
      eventName,
      entityId: positiveEntityId,
      correlationId,
      updatedAt: timestamp,
      payload,
    };
    try {
      await this.events.publish(input);
    } catch {
      // Event publication is best effort after the committed transaction.
    }
  }
}
