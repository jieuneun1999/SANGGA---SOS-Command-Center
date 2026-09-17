import type { AuthenticatedActor } from '../auth/auth.types.js';
import type { OracleConnection } from '../oracle-feasibility.service.js';

export const DISPATCH_STATUS_CODES = [
  'RECOMMENDED',
  'APPROVED',
  'EN_ROUTE',
  'ARRIVED',
  'COMPLETED',
  'CANCELLED',
] as const;
export type DispatchStatusCode = (typeof DISPATCH_STATUS_CODES)[number];

export interface DispatchResourceRequest {
  inventoryId: number;
  quantity: number;
}

export interface ApproveDispatchInput {
  resourceRequests: DispatchResourceRequest[];
}

export interface CreateDispatchRecommendationInput {
  incidentId: number;
  teamId: number;
  responderId: number | null;
  vehicleId: number | null;
  resourceRequests: DispatchResourceRequest[];
}

export interface CancelDispatchInput {
  reason: string;
}

export interface DispatchListItem {
  dispatchId: number;
  dispatchReference: string;
  incidentId: number;
  incidentReference: string;
  incidentTypeCode: string | null;
  incidentStatusCode: string | null;
  teamId: number | null;
  teamCode: string | null;
  teamName: string | null;
  teamStatusCode: string | null;
  responderId: number | null;
  responderCode: string | null;
  responderDisplayName: string | null;
  responderStatusCode: string | null;
  vehicleId: number | null;
  vehicleCode: string | null;
  vehicleType: string | null;
  vehicleStatusCode: string | null;
  statusCode: string;
  statusLabel: string | null;
  requestedAt: string | null;
  recommendedByUserId: number | null;
  approvedByUserId: number | null;
  approvedAt: string | null;
  departedAt: string | null;
  arrivedAt: string | null;
  completedAt: string | null;
  notes: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface DispatchResourceAllocation {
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

export interface DispatchTimelineEntry {
  eventId: number;
  eventType: 'AUDIT' | 'HISTORY';
  actionType: string;
  statusCode: string | null;
  priorStatusCode: string | null;
  occurredAt: string | null;
  actorUserId: number | null;
  actorUsername: string | null;
  reason: string | null;
  correlationId: string | null;
}

export interface DispatchDetail extends DispatchListItem {
  resourceAllocations: DispatchResourceAllocation[];
  timeline: DispatchTimelineEntry[];
}

export interface DispatchTimelineResponse {
  dispatchId: number;
  dispatchReference: string;
  timeline: DispatchTimelineEntry[];
}

/**
 * Resource requests are not persisted on DISPATCHES before CP5 approval.
 * This response keeps them explicitly pending beside the authoritative
 * persisted dispatch and never presents them as reservations.
 */
export interface CreateDispatchRecommendationResponse {
  dispatch: DispatchDetail;
  pendingResourceRequests: DispatchResourceRequest[];
}

export const DISPATCH_COMMAND_TYPES = [
  'DISPATCH_CREATE_RECOMMENDATION',
  'DISPATCH_APPROVE',
  'DISPATCH_EN_ROUTE',
  'DISPATCH_ARRIVED',
  'DISPATCH_COMPLETE',
  'DISPATCH_CANCEL',
] as const;
export type DispatchCommandType = (typeof DISPATCH_COMMAND_TYPES)[number];

export interface IdempotencyCommand {
  idempotencyKey: string;
  commandType: DispatchCommandType;
  actorUserId: number;
  requestFingerprint: string;
  correlationId: string;
}

export interface IdempotencyClaim {
  replay: boolean;
  resultEntityId: number | null;
  resultStatusCode: string | null;
}

export interface IdempotencyCompletion {
  resultEntityId: number;
  resultStatusCode: string;
  responseJson: string;
  resultHttpStatus: number;
}

export interface DispatchRepository {
  list(): Promise<DispatchListItem[]>;
  findById(dispatchId: number): Promise<DispatchDetail | null>;
  getTimeline(dispatchId: number): Promise<DispatchTimelineResponse | null>;
  readDetail(
    connection: OracleConnection,
    dispatchId: number,
  ): Promise<DispatchDetail | null>;
  claimIdempotency(
    connection: OracleConnection,
    command: IdempotencyCommand,
  ): Promise<IdempotencyClaim>;
  completeIdempotency(
    connection: OracleConnection,
    idempotencyKey: string,
    completion: IdempotencyCompletion,
  ): Promise<void>;
  createRecommendation(
    connection: OracleConnection,
    input: CreateDispatchRecommendationInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<DispatchDetail>;
  approve(
    connection: OracleConnection,
    dispatchId: number,
    input: ApproveDispatchInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<DispatchDetail>;
  markEnRoute(
    connection: OracleConnection,
    dispatchId: number,
    actorUserId: number,
    correlationId: string,
  ): Promise<DispatchDetail>;
  markArrived(
    connection: OracleConnection,
    dispatchId: number,
    actorUserId: number,
    correlationId: string,
  ): Promise<DispatchDetail>;
  complete(
    connection: OracleConnection,
    dispatchId: number,
    actorUserId: number,
    correlationId: string,
  ): Promise<DispatchDetail>;
  cancel(
    connection: OracleConnection,
    dispatchId: number,
    reason: string,
    actorUserId: number,
    correlationId: string,
  ): Promise<DispatchDetail>;
}

export const DISPATCH_REPOSITORY = Symbol('DISPATCH_REPOSITORY');

export type DispatchActor = AuthenticatedActor;
