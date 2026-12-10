import type { OracleConnection } from '../oracle-feasibility.service.js';
import type { AuthenticatedActor } from '../auth/auth.types.js';

export interface InventoryQuery {
  holderType?: 'EVACUATION_CENTER' | 'RESPONDER_TEAM';
  resourceCode?: string;
}

export interface InventoryItem {
  inventoryId: number;
  resourceId: number;
  resourceCode: string;
  resourceName: string;
  categoryCode: string;
  categoryLabel: string | null;
  unitOfMeasure: string;
  holderType: string;
  holderCode: string;
  holderName: string;
  quantityOnHand: number;
  quantityReserved: number;
  availableQuantity: number;
  updatedAt: string | null;
}

export interface ResourceMovement {
  movementId: number;
  movementReference: string;
  resourceId: number;
  inventoryId: number;
  movementTypeCode: string;
  movementTypeLabel: string | null;
  quantity: number;
  movedAt: string | null;
  movedByUserId: number | null;
  movedByUsername: string | null;
  notes: string | null;
}

export interface InventoryDetail extends InventoryItem {
  movements: ResourceMovement[];
}

export interface ReceiveStockInput {
  inventoryId: number;
  quantity: number;
  movementReference: string;
}

export interface IssueStockInput {
  inventoryId: number;
  quantity: number;
  movementReference: string;
}

export interface TransferStockInput {
  sourceInventoryId: number;
  destinationInventoryId: number;
  quantity: number;
  transferReference: string;
}

export interface LoadTeamSupplyInput {
  dispatchId: number;
  resourceCode: string;
  quantity: number;
}

export interface ReserveForDispatchInput {
  dispatchId: number;
  inventoryId: number;
  quantity: number;
}

export interface IssueReservedInput {
  allocationId: number;
  quantity: number;
}

export interface IssueReservedForDispatchInput extends IssueReservedInput {
  dispatchId: number;
}

export interface ReleaseReservationInput {
  allocationId: number;
}

export interface ResourceAllocation {
  allocationId: number;
  dispatchId: number;
  inventoryId: number;
  quantityReserved: number;
  quantityIssued: number;
  statusCode: string;
  reservedAt: string | null;
  issuedAt: string | null;
  releasedAt: string | null;
  updatedAt: string | null;
}

export interface ResourceTransferResult {
  source: InventoryDetail;
  destination: InventoryDetail;
}

export interface ResourcesRepository {
  listInventory(query?: InventoryQuery): Promise<InventoryItem[]>;
  findInventory(inventoryId: number): Promise<InventoryDetail | null>;
  listMovements(inventoryId: number): Promise<ResourceMovement[]>;
  receiveStock(
    connection: OracleConnection,
    input: ReceiveStockInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<InventoryDetail>;
  issueStock(
    connection: OracleConnection,
    input: IssueStockInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<InventoryDetail>;
  transferStock(
    connection: OracleConnection,
    input: TransferStockInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<ResourceTransferResult>;
  reserveForDispatch(
    connection: OracleConnection,
    input: ReserveForDispatchInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<ResourceAllocation>;
  loadTeamAndReserve(
    connection: OracleConnection,
    input: LoadTeamSupplyInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<ResourceAllocation>;
  issueReserved(
    connection: OracleConnection,
    input: IssueReservedInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<ResourceAllocation>;
  assertAllocationForDispatch(
    connection: OracleConnection,
    dispatchId: number,
    allocationId: number,
  ): Promise<void>;
  releaseReservation(
    connection: OracleConnection,
    input: ReleaseReservationInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<ResourceAllocation>;
}

export const RESOURCES_REPOSITORY = Symbol('RESOURCES_REPOSITORY');

export type ResourceActor = AuthenticatedActor;
