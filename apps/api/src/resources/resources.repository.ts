import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import oracledb from 'oracledb';

import { OraclePoolService } from '../oracle/oracle-pool.service.js';
import type { OracleConnection } from '../oracle-feasibility.service.js';
import { toSafeNumber, toSafeString, toSafeTimestamp } from '../sos/oracle-normalization.js';
import type {
  InventoryDetail,
  InventoryItem,
  InventoryQuery,
  IssueReservedInput,
  IssueStockInput,
  ReceiveStockInput,
  ReleaseReservationInput,
  ResourceAllocation,
  ResourceMovement,
  ResourcesRepository,
  ReserveForDispatchInput,
  ResourceTransferResult,
  TransferStockInput,
} from './resources.types.js';

type Row = Record<string, unknown>;
interface OracleProcedureResult extends Record<string, unknown> {
  outBinds?: Record<string, unknown>;
}

const OUT_FORMAT_OBJECT = oracledb.OUT_FORMAT_OBJECT;

export const INVENTORY_LIST_SQL = `
SELECT INVENTORY_ID AS "inventoryId",
       RESOURCE_ID AS "resourceId",
       RESOURCE_CODE AS "resourceCode",
       RESOURCE_NAME AS "resourceName",
       CATEGORY_CODE AS "categoryCode",
       CATEGORY_LABEL AS "categoryLabel",
       UNIT_OF_MEASURE AS "unitOfMeasure",
       HOLDER_TYPE AS "holderType",
       HOLDER_CODE AS "holderCode",
       HOLDER_NAME AS "holderName",
       QUANTITY_ON_HAND AS "quantityOnHand",
       QUANTITY_RESERVED AS "quantityReserved",
       AVAILABLE_QUANTITY AS "availableQuantity",
       UPDATED_AT AS "updatedAt"
  FROM RESQCITY_APP.V_RESOURCE_STOCK
 WHERE (:holderType IS NULL OR HOLDER_TYPE = :holderType)
   AND (:resourceCode IS NULL OR RESOURCE_CODE = :resourceCode)
 ORDER BY INVENTORY_ID`;

export const INVENTORY_DETAIL_SQL = `
SELECT INVENTORY_ID AS "inventoryId",
       RESOURCE_ID AS "resourceId",
       RESOURCE_CODE AS "resourceCode",
       RESOURCE_NAME AS "resourceName",
       CATEGORY_CODE AS "categoryCode",
       CATEGORY_LABEL AS "categoryLabel",
       UNIT_OF_MEASURE AS "unitOfMeasure",
       HOLDER_TYPE AS "holderType",
       HOLDER_CODE AS "holderCode",
       HOLDER_NAME AS "holderName",
       QUANTITY_ON_HAND AS "quantityOnHand",
       QUANTITY_RESERVED AS "quantityReserved",
       AVAILABLE_QUANTITY AS "availableQuantity",
       UPDATED_AT AS "updatedAt"
  FROM RESQCITY_APP.V_RESOURCE_STOCK
 WHERE INVENTORY_ID = :inventoryId`;

export const MOVEMENT_LIST_SQL = `
SELECT m.RESOURCE_MOVEMENT_ID AS "movementId",
       m.MOVEMENT_REFERENCE AS "movementReference",
       m.RESOURCE_ID AS "resourceId",
       m.INVENTORY_ID AS "inventoryId",
       m.MOVEMENT_TYPE_CODE AS "movementTypeCode",
       mt.LABEL AS "movementTypeLabel",
       m.QUANTITY AS "quantity",
       m.MOVED_AT AS "movedAt",
       m.MOVED_BY_USER_ID AS "movedByUserId",
       u.USERNAME AS "movedByUsername",
       m.NOTES AS "notes"
  FROM RESQCITY_APP.RESOURCE_MOVEMENTS m
  JOIN RESQCITY_APP.RESOURCE_MOVEMENT_TYPES mt
    ON mt.CODE = m.MOVEMENT_TYPE_CODE
  LEFT JOIN RESQCITY_APP.USERS u
    ON u.USER_ID = m.MOVED_BY_USER_ID
 WHERE m.INVENTORY_ID = :inventoryId
 ORDER BY m.MOVED_AT, m.RESOURCE_MOVEMENT_ID`;

export const RECEIVE_STOCK_SQL = `
BEGIN
  RESQCITY_APP.PKG_RESOURCE.RECEIVE_STOCK(
    p_inventory_id       => :inventoryId,
    p_quantity           => :quantity,
    p_movement_reference => :movementReference,
    p_actor_user_id      => :actorUserId,
    p_correlation_id     => :correlationId
  );
END;`;

export const ISSUE_STOCK_SQL = `
BEGIN
  RESQCITY_APP.PKG_RESOURCE.ISSUE_STOCK(
    p_inventory_id       => :inventoryId,
    p_quantity           => :quantity,
    p_movement_reference => :movementReference,
    p_actor_user_id      => :actorUserId,
    p_correlation_id     => :correlationId
  );
END;`;

export const TRANSFER_STOCK_SQL = `
BEGIN
  RESQCITY_APP.PKG_RESOURCE.TRANSFER_STOCK(
    p_source_inventory_id      => :sourceInventoryId,
    p_destination_inventory_id => :destinationInventoryId,
    p_quantity                 => :quantity,
    p_transfer_reference       => :transferReference,
    p_actor_user_id            => :actorUserId,
    p_correlation_id           => :correlationId
  );
END;`;

export const RESERVE_FOR_DISPATCH_SQL = `
BEGIN
  RESQCITY_APP.PKG_RESOURCE.RESERVE_FOR_DISPATCH(
    p_dispatch_id    => :dispatchId,
    p_inventory_id   => :inventoryId,
    p_quantity       => :quantity,
    p_actor_user_id  => :actorUserId,
    p_correlation_id => :correlationId,
    p_allocation_id  => :allocationId
  );
END;`;

export const ISSUE_RESERVED_SQL = `
BEGIN
  RESQCITY_APP.PKG_RESOURCE.ISSUE_RESERVED(
    p_allocation_id  => :allocationId,
    p_quantity       => :quantity,
    p_actor_user_id  => :actorUserId,
    p_correlation_id => :correlationId
  );
END;`;

export const RELEASE_RESERVATION_SQL = `
BEGIN
  RESQCITY_APP.PKG_RESOURCE.RELEASE_RESERVATION(
    p_allocation_id  => :allocationId,
    p_actor_user_id  => :actorUserId,
    p_correlation_id => :correlationId
  );
END;`;

export const ALLOCATION_DETAIL_SQL = `
SELECT ALLOCATION_ID AS "allocationId",
       DISPATCH_ID AS "dispatchId",
       INVENTORY_ID AS "inventoryId",
       QUANTITY_RESERVED AS "quantityReserved",
       QUANTITY_ISSUED AS "quantityIssued",
       STATUS_CODE AS "statusCode",
       RESERVED_AT AS "reservedAt",
       ISSUED_AT AS "issuedAt",
       RELEASED_AT AS "releasedAt",
       UPDATED_AT AS "updatedAt"
  FROM RESQCITY_APP.DISPATCH_RESOURCE_ALLOCATIONS
 WHERE ALLOCATION_ID = :allocationId`;

export const LOCK_ISSUE_RESERVED_DISPATCH_SQL = `
SELECT STATUS_CODE AS "statusCode"
  FROM RESQCITY_APP.DISPATCHES
 WHERE DISPATCH_ID = :dispatchId
 FOR UPDATE`;

export const LOCK_ISSUE_RESERVED_ALLOCATION_SQL = `
SELECT ALLOCATION_ID AS "allocationId"
  FROM RESQCITY_APP.DISPATCH_RESOURCE_ALLOCATIONS
 WHERE ALLOCATION_ID = :allocationId
   AND DISPATCH_ID = :dispatchId
 FOR UPDATE`;

function firstRow(result: { rows?: Row[] }): Row | undefined {
  return result.rows?.[0];
}

function requiredNumber(value: unknown, label: string): number {
  const result = toSafeNumber(value);
  if (result === null || !Number.isSafeInteger(result) || result <= 0) {
    throw new ServiceUnavailableException(`Oracle returned an invalid ${label}`);
  }
  return result;
}

function nonNegativeNumber(value: unknown, label: string): number {
  const result = toSafeNumber(value);
  if (result === null || !Number.isFinite(result) || result < 0) {
    throw new ServiceUnavailableException(`Oracle returned an invalid ${label}`);
  }
  return result;
}

function requiredString(value: unknown, label: string): string {
  const result = toSafeString(value)?.trim();
  if (!result) throw new ServiceUnavailableException(`Oracle returned an invalid ${label}`);
  return result;
}

function oracleDomainError(errorNum: number, message: string): Error & { errorNum: number } {
  const error = new Error(message) as Error & { errorNum: number };
  error.errorNum = errorNum;
  return error;
}

function inventoryBinds(query: InventoryQuery = {}): Record<string, unknown> {
  return {
    holderType: query.holderType ?? null,
    resourceCode: query.resourceCode ?? null,
  };
}

function mapInventory(row: Row): InventoryItem {
  return {
    inventoryId: requiredNumber(row.inventoryId, 'inventory id'),
    resourceId: requiredNumber(row.resourceId, 'resource id'),
    resourceCode: requiredString(row.resourceCode, 'resource code'),
    resourceName: requiredString(row.resourceName, 'resource name'),
    categoryCode: requiredString(row.categoryCode, 'resource category'),
    categoryLabel: toSafeString(row.categoryLabel),
    unitOfMeasure: requiredString(row.unitOfMeasure, 'unit of measure'),
    holderType: requiredString(row.holderType, 'inventory holder type'),
    holderCode: requiredString(row.holderCode, 'inventory holder code'),
    holderName: requiredString(row.holderName, 'inventory holder name'),
    quantityOnHand: nonNegativeNumber(row.quantityOnHand, 'quantity on hand'),
    quantityReserved: nonNegativeNumber(row.quantityReserved, 'quantity reserved'),
    availableQuantity: nonNegativeNumber(row.availableQuantity, 'available quantity'),
    updatedAt: toSafeTimestamp(row.updatedAt),
  };
}

function mapMovement(row: Row): ResourceMovement {
  return {
    movementId: requiredNumber(row.movementId, 'movement id'),
    movementReference: requiredString(row.movementReference, 'movement reference'),
    resourceId: requiredNumber(row.resourceId, 'movement resource id'),
    inventoryId: requiredNumber(row.inventoryId, 'movement inventory id'),
    movementTypeCode: requiredString(row.movementTypeCode, 'movement type'),
    movementTypeLabel: toSafeString(row.movementTypeLabel),
    quantity: nonNegativeNumber(row.quantity, 'movement quantity'),
    movedAt: toSafeTimestamp(row.movedAt),
    movedByUserId: toSafeNumber(row.movedByUserId),
    movedByUsername: toSafeString(row.movedByUsername),
    notes: toSafeString(row.notes),
  };
}

function mapAllocation(row: Row): ResourceAllocation {
  return {
    allocationId: requiredNumber(row.allocationId, 'allocation id'),
    dispatchId: requiredNumber(row.dispatchId, 'allocation dispatch id'),
    inventoryId: requiredNumber(row.inventoryId, 'allocation inventory id'),
    quantityReserved: nonNegativeNumber(row.quantityReserved, 'reserved quantity'),
    quantityIssued: nonNegativeNumber(row.quantityIssued, 'issued quantity'),
    statusCode: requiredString(row.statusCode, 'allocation status'),
    reservedAt: toSafeTimestamp(row.reservedAt),
    issuedAt: toSafeTimestamp(row.issuedAt),
    releasedAt: toSafeTimestamp(row.releasedAt),
    updatedAt: toSafeTimestamp(row.updatedAt),
  };
}

@Injectable()
export class OracleResourcesRepository implements ResourcesRepository {
  constructor(private readonly pool: OraclePoolService) {}

  listInventory(query?: InventoryQuery): Promise<InventoryItem[]> {
    return this.withReadConnection(async (connection) => {
      const result = await connection.execute<Row>(INVENTORY_LIST_SQL, inventoryBinds(query), {
        outFormat: OUT_FORMAT_OBJECT,
      });
      return (result.rows ?? []).map(mapInventory);
    });
  }

  findInventory(inventoryId: number): Promise<InventoryDetail | null> {
    return this.withReadConnection((connection) => this.readDetail(connection, inventoryId));
  }

  listMovements(inventoryId: number): Promise<ResourceMovement[]> {
    return this.withReadConnection((connection) => this.readMovements(connection, inventoryId));
  }

  async receiveStock(
    connection: OracleConnection,
    input: ReceiveStockInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<InventoryDetail> {
    await connection.execute(RECEIVE_STOCK_SQL, {
      inventoryId: input.inventoryId,
      quantity: input.quantity,
      movementReference: input.movementReference,
      actorUserId,
      correlationId,
    });
    return this.requireDetail(connection, input.inventoryId);
  }

  async issueStock(
    connection: OracleConnection,
    input: IssueStockInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<InventoryDetail> {
    await connection.execute(ISSUE_STOCK_SQL, {
      inventoryId: input.inventoryId,
      quantity: input.quantity,
      movementReference: input.movementReference,
      actorUserId,
      correlationId,
    });
    return this.requireDetail(connection, input.inventoryId);
  }

  async transferStock(
    connection: OracleConnection,
    input: TransferStockInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<ResourceTransferResult> {
    await connection.execute(TRANSFER_STOCK_SQL, {
      sourceInventoryId: input.sourceInventoryId,
      destinationInventoryId: input.destinationInventoryId,
      quantity: input.quantity,
      transferReference: input.transferReference,
      actorUserId,
      correlationId,
    });
    return {
      source: await this.requireDetail(connection, input.sourceInventoryId),
      destination: await this.requireDetail(connection, input.destinationInventoryId),
    };
  }

  async reserveForDispatch(
    connection: OracleConnection,
    input: ReserveForDispatchInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<ResourceAllocation> {
    const result = (await connection.execute<OracleProcedureResult>(RESERVE_FOR_DISPATCH_SQL, {
      dispatchId: input.dispatchId,
      inventoryId: input.inventoryId,
      quantity: input.quantity,
      actorUserId,
      correlationId,
      allocationId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    })) as OracleProcedureResult;
    const allocationId = requiredNumber(result.outBinds?.allocationId, 'created allocation id');
    return this.requireAllocation(connection, allocationId);
  }

  async issueReserved(
    connection: OracleConnection,
    input: IssueReservedInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<ResourceAllocation> {
    await connection.execute(ISSUE_RESERVED_SQL, {
      allocationId: input.allocationId,
      quantity: input.quantity,
      actorUserId,
      correlationId,
    });
    return this.requireAllocation(connection, input.allocationId);
  }

  async assertAllocationForDispatch(
    connection: OracleConnection,
    dispatchId: number,
    allocationId: number,
  ): Promise<void> {
    const dispatchResult = await connection.execute<Row>(
      LOCK_ISSUE_RESERVED_DISPATCH_SQL,
      { dispatchId },
      { outFormat: OUT_FORMAT_OBJECT },
    );
    const dispatch = firstRow(dispatchResult);
    if (!dispatch) {
      throw oracleDomainError(20421, 'PKG_RESOURCE dispatch does not exist');
    }
    const dispatchStatus = requiredString(dispatch.statusCode, 'dispatch status');
    if (!['RECOMMENDED', 'APPROVED', 'EN_ROUTE', 'ARRIVED'].includes(dispatchStatus)) {
      throw oracleDomainError(20423, 'PKG_RESOURCE dispatch is not open for resource operations');
    }

    const allocationResult = await connection.execute<Row>(
      LOCK_ISSUE_RESERVED_ALLOCATION_SQL,
      { dispatchId, allocationId },
      { outFormat: OUT_FORMAT_OBJECT },
    );
    if (!firstRow(allocationResult)) {
      throw new NotFoundException('Resource allocation was not found for dispatch');
    }
  }

  async releaseReservation(
    connection: OracleConnection,
    input: ReleaseReservationInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<ResourceAllocation> {
    await connection.execute(RELEASE_RESERVATION_SQL, {
      allocationId: input.allocationId,
      actorUserId,
      correlationId,
    });
    return this.requireAllocation(connection, input.allocationId);
  }

  private async readDetail(connection: OracleConnection, inventoryId: number): Promise<InventoryDetail | null> {
    const result = await connection.execute<Row>(INVENTORY_DETAIL_SQL, { inventoryId }, { outFormat: OUT_FORMAT_OBJECT });
    const row = firstRow(result);
    if (!row) return null;
    return { ...mapInventory(row), movements: await this.readMovements(connection, inventoryId) };
  }

  private async requireDetail(connection: OracleConnection, inventoryId: number): Promise<InventoryDetail> {
    const detail = await this.readDetail(connection, inventoryId);
    if (!detail) throw new NotFoundException('Inventory was not found after the operation');
    return detail;
  }

  private async readMovements(connection: OracleConnection, inventoryId: number): Promise<ResourceMovement[]> {
    const result = await connection.execute<Row>(MOVEMENT_LIST_SQL, { inventoryId }, { outFormat: OUT_FORMAT_OBJECT });
    return (result.rows ?? []).map(mapMovement);
  }

  private async requireAllocation(connection: OracleConnection, allocationId: number): Promise<ResourceAllocation> {
    const result = await connection.execute<Row>(ALLOCATION_DETAIL_SQL, { allocationId }, { outFormat: OUT_FORMAT_OBJECT });
    const row = firstRow(result);
    if (!row) throw new NotFoundException('Resource allocation was not found after the operation');
    return mapAllocation(row);
  }

  private async withReadConnection<T>(operation: (connection: OracleConnection) => Promise<T>): Promise<T> {
    const connection = await this.pool.getConnection();
    try {
      return await operation(connection);
    } finally {
      await connection.close();
    }
  }
}
