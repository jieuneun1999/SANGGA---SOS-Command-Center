import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import type { AuthenticatedActor } from '../auth/auth.types.js';
import { CorrelationContext } from '../common/correlation-context.js';
import type { OracleConnection } from '../oracle-feasibility.service.js';
import {
  OracleTransactionService,
  type OperationContext,
} from '../oracle/oracle-transaction.service.js';
import type { OperationalEventInput } from '../realtime/realtime.contract.js';
import { CommittedEventPublisher } from '../realtime/realtime-publisher.js';
import { RESOURCES_REPOSITORY } from './resources.types.js';
import type {
  LoadTeamSupplyInput,
  InventoryDetail,
  InventoryItem,
  InventoryQuery,
  IssueReservedForDispatchInput,
  IssueReservedInput,
  IssueStockInput,
  ReceiveStockInput,
  ReleaseReservationInput,
  ResourceAllocation,
  ResourcesRepository,
  ReserveForDispatchInput,
  ResourceTransferResult,
  TransferStockInput,
} from './resources.types.js';

@Injectable()
export class ResourcesService {
  constructor(
    @Inject(RESOURCES_REPOSITORY)
    private readonly repository: ResourcesRepository,
    private readonly transactions: OracleTransactionService,
    private readonly correlation: CorrelationContext,
    private readonly events: CommittedEventPublisher,
  ) {}

  listInventory(query?: InventoryQuery): Promise<InventoryItem[]> {
    return this.repository.listInventory(query);
  }

  findInventory(inventoryId: number): Promise<InventoryDetail | null> {
    return this.repository.findInventory(inventoryId);
  }

  listMovements(inventoryId: number) {
    return this.repository.listMovements(inventoryId);
  }

  receiveStock(
    input: ReceiveStockInput,
    actor: AuthenticatedActor,
  ): Promise<InventoryDetail> {
    return this.runCommand(
      'receive-stock',
      actor,
      (connection, correlationId) =>
        this.repository.receiveStock(
          connection,
          input,
          actor.userId,
          correlationId,
        ),
      (result, correlationId) =>
        this.publishInventoryEvent(result, correlationId),
    );
  }

  issueStock(
    input: IssueStockInput,
    actor: AuthenticatedActor,
  ): Promise<InventoryDetail> {
    return this.runCommand(
      'issue-stock',
      actor,
      (connection, correlationId) =>
        this.repository.issueStock(
          connection,
          input,
          actor.userId,
          correlationId,
        ),
      (result, correlationId) =>
        this.publishInventoryEvent(result, correlationId),
    );
  }

  transferStock(
    input: TransferStockInput,
    actor: AuthenticatedActor,
  ): Promise<ResourceTransferResult> {
    return this.runCommand(
      'transfer-stock',
      actor,
      (connection, correlationId) =>
        this.repository.transferStock(
          connection,
          input,
          actor.userId,
          correlationId,
        ),
      (result, correlationId) =>
        this.publishTransferEvents(result, correlationId),
    );
  }

  reserveForDispatch(
    input: ReserveForDispatchInput,
    actor: AuthenticatedActor,
  ): Promise<ResourceAllocation> {
    return this.runCommand(
      'reserve-for-dispatch',
      actor,
      (connection, correlationId) =>
        this.repository.reserveForDispatch(
          connection,
          input,
          actor.userId,
          correlationId,
        ),
      (result, correlationId) =>
        this.publishAllocationEvents(
          'reserve-for-dispatch',
          result,
          correlationId,
        ),
    );
  }

  loadTeamAndReserve(
    input: LoadTeamSupplyInput,
    actor: AuthenticatedActor,
  ): Promise<ResourceAllocation> {
    return this.runCommand(
      'load-team-and-reserve',
      actor,
      (connection, correlationId) =>
        this.repository.loadTeamAndReserve(connection, input, actor.userId, correlationId),
      (result, correlationId) =>
        this.publishAllocationEvents('reserve-for-dispatch', result, correlationId),
    );
  }

  issueReserved(
    input: IssueReservedInput,
    actor: AuthenticatedActor,
  ): Promise<ResourceAllocation> {
    return this.runCommand(
      'issue-reserved',
      actor,
      (connection, correlationId) =>
        this.repository.issueReserved(
          connection,
          input,
          actor.userId,
          correlationId,
        ),
      (result, correlationId) =>
        this.publishAllocationEvents('issue-reserved', result, correlationId),
    );
  }

  issueReservedForDispatch(
    input: IssueReservedForDispatchInput,
    actor: AuthenticatedActor,
  ): Promise<ResourceAllocation> {
    return this.runCommand(
      'issue-reserved-for-dispatch',
      actor,
      async (connection, correlationId) => {
        await this.repository.assertAllocationForDispatch(
          connection,
          input.dispatchId,
          input.allocationId,
        );
        return this.repository.issueReserved(
          connection,
          { allocationId: input.allocationId, quantity: input.quantity },
          actor.userId,
          correlationId,
        );
      },
      (result, correlationId) =>
        this.publishAllocationEvents('issue-reserved', result, correlationId),
    );
  }

  releaseReservation(
    input: ReleaseReservationInput,
    actor: AuthenticatedActor,
  ): Promise<ResourceAllocation> {
    return this.runCommand(
      'release-reservation',
      actor,
      (connection, correlationId) =>
        this.repository.releaseReservation(
          connection,
          input,
          actor.userId,
          correlationId,
        ),
      (result, correlationId) =>
        this.publishAllocationEvents(
          'release-reservation',
          result,
          correlationId,
        ),
    );
  }

  releaseReservationForDispatch(
    input: { dispatchId: number; allocationId: number },
    actor: AuthenticatedActor,
  ): Promise<ResourceAllocation> {
    return this.runCommand(
      'release-reservation-for-dispatch',
      actor,
      async (connection, correlationId) => {
        await this.repository.assertAllocationForDispatch(
          connection,
          input.dispatchId,
          input.allocationId,
        );
        return this.repository.releaseReservation(
          connection,
          { allocationId: input.allocationId },
          actor.userId,
          correlationId,
        );
      },
      (result, correlationId) =>
        this.publishAllocationEvents(
          'release-reservation',
          result,
          correlationId,
        ),
    );
  }

  reserveForDispatchOnConnection(
    connection: OracleConnection,
    input: ReserveForDispatchInput,
    actor: AuthenticatedActor,
    correlationId: string,
  ): Promise<ResourceAllocation> {
    return this.repository.reserveForDispatch(
      connection,
      input,
      actor.userId,
      correlationId,
    );
  }

  issueReservedOnConnection(
    connection: OracleConnection,
    input: IssueReservedInput,
    actor: AuthenticatedActor,
    correlationId: string,
  ): Promise<ResourceAllocation> {
    return this.repository.issueReserved(
      connection,
      input,
      actor.userId,
      correlationId,
    );
  }

  releaseReservationOnConnection(
    connection: OracleConnection,
    input: ReleaseReservationInput,
    actor: AuthenticatedActor,
    correlationId: string,
  ): Promise<ResourceAllocation> {
    return this.repository.releaseReservation(
      connection,
      input,
      actor.userId,
      correlationId,
    );
  }

  private runCommand<T>(
    operation: string,
    actor: AuthenticatedActor,
    work: (connection: OracleConnection, correlationId: string) => Promise<T>,
    publish: (result: T, correlationId: string) => Promise<void>,
  ): Promise<T> {
    const correlationId = this.correlation.current() ?? randomUUID();
    const context: OperationContext = {
      actorUserId: actor.userId,
      correlationId,
      module: 'resources',
      operation,
    };
    return this.transactions
      .runInTransaction(context, (connection) =>
        work(connection, correlationId),
      )
      .then(async (result) => {
        try {
          await publish(result, correlationId);
        } catch {
          // A post-commit event projection/transport failure must not replace
          // the committed resource result.
        }
        return result;
      });
  }

  private async publishInventoryEvent(
    detail: InventoryDetail,
    correlationId: string,
  ): Promise<void> {
    const inventoryId = positiveId(detail.inventoryId);
    const timestamp = authoritativeTimestamp(detail.updatedAt);
    if (!inventoryId || !timestamp) return;

    const payload: Record<string, unknown> = {
      inventoryId,
      ...safeRelatedId('resourceId', detail.resourceId),
      ...safeQuantity('quantityOnHand', detail.quantityOnHand),
      ...safeQuantity('quantityReserved', detail.quantityReserved),
      ...safeQuantity('availableQuantity', detail.availableQuantity),
    };
    await this.publishEvent(
      'resource.inventory.updated',
      inventoryId,
      correlationId,
      timestamp,
      payload,
    );
  }

  private async publishTransferEvents(
    result: ResourceTransferResult,
    correlationId: string,
  ): Promise<void> {
    const details = [
      { detail: result.source, index: 0 },
      { detail: result.destination, index: 1 },
    ]
      .map(({ detail, index }) => ({
        detail,
        index,
        inventoryId: positiveId(detail.inventoryId),
      }))
      .filter(
        (entry): entry is typeof entry & { inventoryId: number } =>
          entry.inventoryId !== null,
      )
      .sort(
        (left, right) =>
          left.inventoryId - right.inventoryId || left.index - right.index,
      );

    for (const { detail } of details) {
      await this.publishInventoryEvent(detail, correlationId);
    }
  }

  private async publishAllocationEvents(
    operation:
      'reserve-for-dispatch' | 'issue-reserved' | 'release-reservation',
    value: ResourceAllocation,
    correlationId: string,
  ): Promise<void> {
    const allocationId = positiveId(value.allocationId);
    const inventoryId = positiveId(value.inventoryId);
    const timestamp = allocationTimestamp(operation, value);
    if (!allocationId || !inventoryId || !timestamp) return;

    const payload: Record<string, unknown> = {
      allocationId,
      inventoryId,
      ...safeRelatedId('dispatchId', value.dispatchId),
      ...safeQuantity('quantityReserved', value.quantityReserved),
      ...safeQuantity('quantityIssued', value.quantityIssued),
      ...safeState('statusCode', value.statusCode),
    };

    await this.publishEvent(
      'resource.allocation.updated',
      allocationId,
      correlationId,
      timestamp,
      payload,
    );
    await this.publishEvent(
      'resource.inventory.updated',
      inventoryId,
      correlationId,
      timestamp,
      payload,
    );
  }

  private async publishEvent(
    eventName: 'resource.inventory.updated' | 'resource.allocation.updated',
    entityId: number,
    correlationId: string,
    timestamp: string,
    payload: Record<string, unknown>,
  ): Promise<void> {
    const input: OperationalEventInput<Record<string, unknown>> = {
      eventName,
      entityId,
      correlationId,
      updatedAt: timestamp,
      payload,
    };
    try {
      await this.events.publish(input);
    } catch {
      // Publication is best effort after the transaction has committed.
    }
  }
}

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
): string | null {
  return typeof value === 'string' &&
    value.includes('T') &&
    !Number.isNaN(Date.parse(value))
    ? value
    : null;
}

function allocationTimestamp(
  operation: 'reserve-for-dispatch' | 'issue-reserved' | 'release-reservation',
  allocation: ResourceAllocation,
): string | null {
  const fallback =
    operation === 'reserve-for-dispatch'
      ? allocation.reservedAt
      : operation === 'issue-reserved'
        ? allocation.issuedAt
        : allocation.releasedAt;
  return (
    authoritativeTimestamp(allocation.updatedAt) ??
    authoritativeTimestamp(fallback)
  );
}

function safeQuantity(key: string, value: number): Record<string, number> {
  return Number.isFinite(value) && value >= 0 ? { [key]: value } : {};
}

function safeRelatedId(
  key: string,
  value: number | null | undefined,
): Record<string, number> {
  const id = positiveId(value);
  return id ? { [key]: id } : {};
}

function safeState(
  key: string,
  value: string | null | undefined,
): Record<string, string> {
  return typeof value === 'string' && value.trim() ? { [key]: value } : {};
}
