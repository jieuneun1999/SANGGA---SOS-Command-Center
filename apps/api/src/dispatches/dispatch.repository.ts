import { OperatorFacingConflictException } from '../common/operator-facing-conflict.exception.js';
import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import oracledb from 'oracledb';

import type {
  OracleConnection,
  OracleResult,
} from '../oracle-feasibility.service.js';
import { OraclePoolService } from '../oracle/oracle-pool.service.js';
import {
  toSafeNumber,
  toSafeString,
  toSafeTimestamp,
} from '../sos/oracle-normalization.js';
import type {
  ApproveDispatchInput,
  CreateDispatchRecommendationInput,
  DispatchDetail,
  DispatchListItem,
  DispatchRepository,
  DispatchResourceAllocation,
  DispatchTimelineEntry,
  DispatchTimelineResponse,
  IdempotencyClaim,
  IdempotencyCommand,
  IdempotencyCompletion,
} from './dispatch.types.js';

type OracleRow = Record<string, unknown>;

interface OracleProcedureResult extends OracleResult<OracleRow> {
  outBinds?: Record<string, unknown>;
}

export class DispatchIdempotencyConflictError extends Error {
  readonly errorNum = 20540;

  constructor(
    message = 'Dispatch idempotency key does not match the original command',
  ) {
    super(message);
    this.name = 'DispatchIdempotencyConflictError';
  }
}

const OUT_FORMAT_OBJECT = oracledb.OUT_FORMAT_OBJECT;

const DISPATCH_SELECT = `
SELECT d.DISPATCH_ID AS "dispatchId",
       d.DISPATCH_REFERENCE AS "dispatchReference",
       d.INCIDENT_ID AS "incidentId",
       i.INCIDENT_REFERENCE AS "incidentReference",
       i.INCIDENT_TYPE_CODE AS "incidentTypeCode",
       i.STATUS_CODE AS "incidentStatusCode",
       d.TEAM_ID AS "teamId",
       t.TEAM_CODE AS "teamCode",
       t.TEAM_NAME AS "teamName",
       t.STATUS_CODE AS "teamStatusCode",
       d.RESPONDER_ID AS "responderId",
       r.RESPONDER_CODE AS "responderCode",
       r.DISPLAY_NAME AS "responderDisplayName",
       r.STATUS_CODE AS "responderStatusCode",
       d.VEHICLE_ID AS "vehicleId",
       v.VEHICLE_CODE AS "vehicleCode",
       v.VEHICLE_TYPE AS "vehicleType",
       v.STATUS_CODE AS "vehicleStatusCode",
       d.STATUS_CODE AS "statusCode",
       ds.LABEL AS "statusLabel",
       d.REQUESTED_AT AS "requestedAt",
       d.RECOMMENDED_BY_USER_ID AS "recommendedByUserId",
       d.APPROVED_BY_USER_ID AS "approvedByUserId",
       d.APPROVED_AT AS "approvedAt",
       d.DEPARTED_AT AS "departedAt",
       d.ARRIVED_AT AS "arrivedAt",
       d.COMPLETED_AT AS "completedAt",
       d.NOTES AS "notes",
       d.CREATED_AT AS "createdAt",
       d.UPDATED_AT AS "updatedAt"
  FROM RESQCITY_APP.DISPATCHES d
  JOIN RESQCITY_APP.INCIDENTS i
    ON i.INCIDENT_ID = d.INCIDENT_ID
  LEFT JOIN RESQCITY_APP.RESPONDER_TEAMS t
    ON t.TEAM_ID = d.TEAM_ID
  LEFT JOIN RESQCITY_APP.RESPONDERS r
    ON r.RESPONDER_ID = d.RESPONDER_ID
  LEFT JOIN RESQCITY_APP.VEHICLES v
    ON v.VEHICLE_ID = d.VEHICLE_ID
  JOIN RESQCITY_APP.DISPATCH_STATUSES ds
    ON ds.CODE = d.STATUS_CODE`;

export const DISPATCH_LIST_SQL = `${DISPATCH_SELECT}
 ORDER BY CASE d.STATUS_CODE
            WHEN 'RECOMMENDED' THEN 1
            WHEN 'APPROVED' THEN 2
            WHEN 'EN_ROUTE' THEN 3
            WHEN 'ARRIVED' THEN 4
            WHEN 'COMPLETED' THEN 5
            WHEN 'CANCELLED' THEN 6
            ELSE 7
          END,
          d.REQUESTED_AT,
          d.DISPATCH_ID`;

export const DISPATCH_DETAIL_SQL = `${DISPATCH_SELECT}
 WHERE d.DISPATCH_ID = :dispatchId`;

export const ALLOCATION_LIST_SQL = `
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
 WHERE DISPATCH_ID = :dispatchId
 ORDER BY ALLOCATION_ID`;

export const LOCK_APPROVAL_DISPATCH_SQL = `
SELECT STATUS_CODE AS "dispatchStatus",
       INCIDENT_ID AS "incidentId",
       TEAM_ID AS "teamId",
       RESPONDER_ID AS "responderId",
       VEHICLE_ID AS "vehicleId"
  FROM RESQCITY_APP.DISPATCHES
 WHERE DISPATCH_ID = :dispatchId
 FOR UPDATE NOWAIT`;

export const LOCK_APPROVAL_INCIDENT_SQL = `
SELECT STATUS_CODE AS "incidentStatus"
  FROM RESQCITY_APP.INCIDENTS
 WHERE INCIDENT_ID = :incidentId
 FOR UPDATE NOWAIT`;

export const LOCK_APPROVAL_TEAM_SQL = `
SELECT STATUS_CODE AS "teamStatus"
  FROM RESQCITY_APP.RESPONDER_TEAMS
 WHERE TEAM_ID = :teamId
 FOR UPDATE NOWAIT`;

export const LOCK_APPROVAL_RESPONDER_SQL = `
SELECT TEAM_ID AS "responderTeamId",
       STATUS_CODE AS "responderStatus"
  FROM RESQCITY_APP.RESPONDERS
 WHERE RESPONDER_ID = :responderId
 FOR UPDATE NOWAIT`;

export const LOCK_APPROVAL_VEHICLE_SQL = `
SELECT TEAM_ID AS "vehicleTeamId",
       STATUS_CODE AS "vehicleStatus"
  FROM RESQCITY_APP.VEHICLES
 WHERE VEHICLE_ID = :vehicleId
 FOR UPDATE NOWAIT`;

export const LOCK_APPROVAL_INVENTORY_SQL = `
SELECT RESOURCE_ID AS "resourceId",
       QUANTITY_ON_HAND AS "quantityOnHand",
       QUANTITY_RESERVED AS "quantityReserved"
  FROM RESQCITY_APP.RESOURCE_INVENTORY
 WHERE INVENTORY_ID = :inventoryId
 FOR UPDATE NOWAIT`;

/**
 * Dispatch lifecycle history is sourced directly from AUDIT_LOG rows for the
 * dispatch.  Correlation is read from the exact audit row; no timestamp/actor
 * heuristic is used to join a separate history stream.
 */
export const DISPATCH_TIMELINE_SQL = `
SELECT a.AUDIT_ID AS "eventId",
       'AUDIT' AS "eventType",
       a.ACTION_TYPE AS "actionType",
       JSON_VALUE(a.NEW_VALUES_JSON, '$.status') AS "statusCode",
       JSON_VALUE(a.OLD_VALUES_JSON, '$.status') AS "priorStatusCode",
       a.OCCURRED_AT AS "occurredAt",
       a.ACTOR_USER_ID AS "actorUserId",
       u.USERNAME AS "actorUsername",
       CAST(NULL AS VARCHAR2(1000)) AS "reason",
       a.CORRELATION_ID AS "correlationId"
  FROM RESQCITY_APP.AUDIT_LOG a
  LEFT JOIN RESQCITY_APP.USERS u
    ON u.USER_ID = a.ACTOR_USER_ID
 WHERE a.ENTITY_TYPE = 'DISPATCH'
   AND a.ENTITY_ID = :dispatchId
UNION ALL
SELECT a.AUDIT_ID AS "eventId",
       'AUDIT' AS "eventType",
       a.ACTION_TYPE AS "actionType",
       JSON_VALUE(a.NEW_VALUES_JSON, '$.status') AS "statusCode",
       JSON_VALUE(a.OLD_VALUES_JSON, '$.status') AS "priorStatusCode",
       a.OCCURRED_AT AS "occurredAt",
       a.ACTOR_USER_ID AS "actorUserId",
       u.USERNAME AS "actorUsername",
       CAST(NULL AS VARCHAR2(1000)) AS "reason",
       a.CORRELATION_ID AS "correlationId"
  FROM RESQCITY_APP.AUDIT_LOG a
  JOIN RESQCITY_APP.DISPATCH_RESOURCE_ALLOCATIONS da
    ON da.ALLOCATION_ID = a.ENTITY_ID
   AND a.ENTITY_TYPE = 'DISPATCH_RESOURCE_ALLOCATION'
  LEFT JOIN RESQCITY_APP.USERS u
    ON u.USER_ID = a.ACTOR_USER_ID
 WHERE da.DISPATCH_ID = :dispatchId
 ORDER BY "occurredAt", "eventId"`;

export const CREATE_RECOMMENDATION_SQL = `
BEGIN
  RESQCITY_APP.PKG_DISPATCH.CREATE_RECOMMENDATION(
    p_incident_id        => :incidentId,
    p_team_id            => :teamId,
    p_responder_id       => :responderId,
    p_vehicle_id         => :vehicleId,
    p_actor_user_id      => :actorUserId,
    p_correlation_id     => :correlationId,
    p_dispatch_id        => :dispatchId,
    p_dispatch_reference => :dispatchReference
  );
END;`;

export const MARK_EN_ROUTE_SQL = `
BEGIN
  RESQCITY_APP.PKG_DISPATCH.MARK_EN_ROUTE(
    p_dispatch_id    => :dispatchId,
    p_actor_user_id  => :actorUserId,
    p_correlation_id => :correlationId
  );
END;`;

export const MARK_ARRIVED_SQL = `
BEGIN
  RESQCITY_APP.PKG_DISPATCH.MARK_ARRIVED(
    p_dispatch_id    => :dispatchId,
    p_actor_user_id  => :actorUserId,
    p_correlation_id => :correlationId
  );
END;`;

export const COMPLETE_DISPATCH_SQL = `
BEGIN
  RESQCITY_APP.PKG_DISPATCH.COMPLETE_DISPATCH(
    p_dispatch_id    => :dispatchId,
    p_actor_user_id  => :actorUserId,
    p_correlation_id => :correlationId
  );
END;`;

export const CANCEL_DISPATCH_SQL = `
BEGIN
  RESQCITY_APP.PKG_DISPATCH.CANCEL_DISPATCH(
    p_dispatch_id    => :dispatchId,
    p_reason         => :reason,
    p_actor_user_id  => :actorUserId,
    p_correlation_id => :correlationId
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

export const APPROVE_DISPATCH_SQL = `
BEGIN
  RESQCITY_APP.PKG_DISPATCH.APPROVE_DISPATCH(
    p_dispatch_id    => :dispatchId,
    p_actor_user_id  => :actorUserId,
    p_correlation_id => :correlationId
  );
END;`;

export const IDEMPOTENCY_INSERT_SQL = `
INSERT INTO RESQCITY_APP.IDEMPOTENCY_COMMANDS (
  IDEMPOTENCY_KEY,
  COMMAND_TYPE,
  ACTOR_USER_ID,
  REQUEST_FINGERPRINT,
  CORRELATION_ID,
  STATUS_CODE,
  CREATED_AT
) VALUES (
  :idempotencyKey,
  :commandType,
  :actorUserId,
  :requestFingerprint,
  :correlationId,
  'STARTED',
  SYSTIMESTAMP
)`;

export const IDEMPOTENCY_LOOKUP_SQL = `
SELECT ACTOR_USER_ID AS "actorUserId",
       COMMAND_TYPE AS "commandType",
       REQUEST_FINGERPRINT AS "requestFingerprint",
       STATUS_CODE AS "statusCode",
       RESULT_ENTITY_ID AS "resultEntityId",
       RESULT_STATUS_CODE AS "resultStatusCode"
  FROM RESQCITY_APP.IDEMPOTENCY_COMMANDS
 WHERE IDEMPOTENCY_KEY = :idempotencyKey
 FOR UPDATE NOWAIT`;

export const IDEMPOTENCY_COMPLETE_SQL = `
UPDATE RESQCITY_APP.IDEMPOTENCY_COMMANDS
   SET STATUS_CODE = 'COMPLETED',
       RESULT_ENTITY_TYPE = 'DISPATCH',
       RESULT_ENTITY_ID = :resultEntityId,
       RESULT_STATUS_CODE = :resultStatusCode,
       RESULT_HTTP_STATUS = :resultHttpStatus,
       RESPONSE_JSON = TO_CLOB(:responseJson),
       COMPLETED_AT = SYSTIMESTAMP
 WHERE IDEMPOTENCY_KEY = :idempotencyKey`;

function firstRow(result: { rows?: OracleRow[] }): OracleRow | undefined {
  return result.rows?.[0];
}

function isUniqueConstraintError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const candidate = error as { errorNum?: unknown; message?: unknown };
  return (
    Number(candidate.errorNum) === 1 ||
    (typeof candidate.message === 'string' &&
      /ORA-00001|unique constraint/i.test(candidate.message))
  );
}

function oracleDomainError(
  errorNum: number,
  message: string,
): Error & { errorNum: number } {
  const error = new Error(message) as Error & { errorNum: number };
  error.errorNum = errorNum;
  return error;
}

function requiredNumber(value: unknown, label: string): number {
  const result = toSafeNumber(value);
  if (result === null || !Number.isSafeInteger(result) || result <= 0) {
    throw new ServiceUnavailableException(
      `Oracle returned an invalid ${label}`,
    );
  }
  return result;
}

function optionalNumber(value: unknown): number | null {
  const result = toSafeNumber(value);
  return result !== null && Number.isSafeInteger(result) && result > 0
    ? result
    : null;
}

function nonNegativeNumber(value: unknown, label: string): number {
  const result = toSafeNumber(value);
  if (result === null || !Number.isFinite(result) || result < 0) {
    throw new ServiceUnavailableException(
      `Oracle returned an invalid ${label}`,
    );
  }
  return result;
}

function requiredString(value: unknown, label: string): string {
  const result = toSafeString(value)?.trim();
  if (!result)
    throw new ServiceUnavailableException(
      `Oracle returned an invalid ${label}`,
    );
  return result;
}

function mapDispatchRow(row: OracleRow): DispatchListItem {
  return {
    dispatchId: requiredNumber(row.dispatchId, 'dispatch id'),
    dispatchReference: requiredString(
      row.dispatchReference,
      'dispatch reference',
    ),
    incidentId: requiredNumber(row.incidentId, 'incident id'),
    incidentReference: requiredString(
      row.incidentReference,
      'incident reference',
    ),
    incidentTypeCode: toSafeString(row.incidentTypeCode),
    incidentStatusCode: toSafeString(row.incidentStatusCode),
    teamId: optionalNumber(row.teamId),
    teamCode: toSafeString(row.teamCode),
    teamName: toSafeString(row.teamName),
    teamStatusCode: toSafeString(row.teamStatusCode),
    responderId: optionalNumber(row.responderId),
    responderCode: toSafeString(row.responderCode),
    responderDisplayName: toSafeString(row.responderDisplayName),
    responderStatusCode: toSafeString(row.responderStatusCode),
    vehicleId: optionalNumber(row.vehicleId),
    vehicleCode: toSafeString(row.vehicleCode),
    vehicleType: toSafeString(row.vehicleType),
    vehicleStatusCode: toSafeString(row.vehicleStatusCode),
    statusCode: requiredString(row.statusCode, 'dispatch status'),
    statusLabel: toSafeString(row.statusLabel),
    requestedAt: toSafeTimestamp(row.requestedAt),
    recommendedByUserId: optionalNumber(row.recommendedByUserId),
    approvedByUserId: optionalNumber(row.approvedByUserId),
    approvedAt: toSafeTimestamp(row.approvedAt),
    departedAt: toSafeTimestamp(row.departedAt),
    arrivedAt: toSafeTimestamp(row.arrivedAt),
    completedAt: toSafeTimestamp(row.completedAt),
    notes: toSafeString(row.notes),
    createdAt: toSafeTimestamp(row.createdAt),
    updatedAt: toSafeTimestamp(row.updatedAt),
  };
}

function mapAllocationRow(row: OracleRow): DispatchResourceAllocation {
  return {
    allocationId: requiredNumber(row.allocationId, 'allocation id'),
    dispatchId: requiredNumber(row.dispatchId, 'allocation dispatch id'),
    inventoryId: requiredNumber(row.inventoryId, 'allocation inventory id'),
    quantityReserved: nonNegativeNumber(
      row.quantityReserved,
      'reserved quantity',
    ),
    quantityIssued: nonNegativeNumber(row.quantityIssued, 'issued quantity'),
    statusCode: requiredString(row.statusCode, 'allocation status'),
    reservedAt: toSafeTimestamp(row.reservedAt),
    issuedAt: toSafeTimestamp(row.issuedAt),
    releasedAt: toSafeTimestamp(row.releasedAt),
    updatedAt: toSafeTimestamp(row.updatedAt),
  };
}

function mapTimelineRow(row: OracleRow): DispatchTimelineEntry {
  const eventType = toSafeString(row.eventType);
  if (eventType !== 'AUDIT' && eventType !== 'HISTORY') {
    throw new ServiceUnavailableException(
      'Oracle returned an invalid dispatch timeline event',
    );
  }
  return {
    eventId: requiredNumber(row.eventId, 'timeline event id'),
    eventType,
    actionType: requiredString(row.actionType, 'timeline action'),
    statusCode: toSafeString(row.statusCode),
    priorStatusCode: toSafeString(row.priorStatusCode),
    occurredAt: toSafeTimestamp(row.occurredAt),
    actorUserId: optionalNumber(row.actorUserId),
    actorUsername: toSafeString(row.actorUsername),
    reason: toSafeString(row.reason),
    correlationId: toSafeString(row.correlationId),
  };
}

@Injectable()
export class OracleDispatchRepository implements DispatchRepository {
  constructor(private readonly pool: OraclePoolService) {}

  async list(): Promise<DispatchListItem[]> {
    return this.withReadConnection(async (connection) => {
      const result = await connection.execute<OracleRow>(
        DISPATCH_LIST_SQL,
        {},
        { outFormat: OUT_FORMAT_OBJECT },
      );
      return (result.rows ?? []).map(mapDispatchRow);
    });
  }

  findById(dispatchId: number): Promise<DispatchDetail | null> {
    return this.withReadConnection((connection) =>
      this.readDetail(connection, dispatchId),
    );
  }

  async getTimeline(
    dispatchId: number,
  ): Promise<DispatchTimelineResponse | null> {
    return this.withReadConnection(async (connection) => {
      const base = await this.readBase(connection, dispatchId);
      if (!base) return null;
      return {
        dispatchId: base.dispatchId,
        dispatchReference: base.dispatchReference,
        timeline: await this.readTimeline(connection, dispatchId),
      };
    });
  }

  async claimIdempotency(
    connection: OracleConnection,
    command: IdempotencyCommand,
  ): Promise<IdempotencyClaim> {
    try {
      await connection.execute(IDEMPOTENCY_INSERT_SQL, { ...command });
      return { replay: false, resultEntityId: null, resultStatusCode: null };
    } catch (error) {
      if (!isUniqueConstraintError(error)) throw error;
      const result = await connection.execute<OracleRow>(
        IDEMPOTENCY_LOOKUP_SQL,
        { idempotencyKey: command.idempotencyKey },
        { outFormat: OUT_FORMAT_OBJECT },
      );
      const row = firstRow(result);
      if (!row) throw new DispatchIdempotencyConflictError();

      const actorUserId = requiredNumber(row.actorUserId, 'idempotency actor');
      const commandType = requiredString(
        row.commandType,
        'idempotency command',
      );
      const requestFingerprint = requiredString(
        row.requestFingerprint,
        'idempotency fingerprint',
      );
      if (
        actorUserId !== command.actorUserId ||
        commandType !== command.commandType ||
        requestFingerprint.toLowerCase() !==
          command.requestFingerprint.toLowerCase()
      ) {
        throw new DispatchIdempotencyConflictError();
      }

      if (
        requiredString(row.statusCode, 'idempotency status') !== 'COMPLETED'
      ) {
        throw new DispatchIdempotencyConflictError(
          'The original dispatch command is still in progress',
        );
      }
      const resultEntityId = optionalNumber(row.resultEntityId);
      const resultStatusCode =
        toSafeString(row.resultStatusCode)?.trim() ?? null;
      if (!resultEntityId || !resultStatusCode) {
        throw new DispatchIdempotencyConflictError(
          'The original dispatch command has no completed result',
        );
      }
      return { replay: true, resultEntityId, resultStatusCode };
    }
  }

  async completeIdempotency(
    connection: OracleConnection,
    idempotencyKey: string,
    completion: IdempotencyCompletion,
  ): Promise<void> {
    const result = await connection.execute(IDEMPOTENCY_COMPLETE_SQL, {
      idempotencyKey,
      resultEntityId: completion.resultEntityId,
      resultStatusCode: completion.resultStatusCode,
      resultHttpStatus: completion.resultHttpStatus,
      responseJson: completion.responseJson,
    });
    if (result.rowsAffected !== undefined && result.rowsAffected !== 1) {
      throw new DispatchIdempotencyConflictError(
        'The dispatch command could not be finalized',
      );
    }
  }

  async createRecommendation(
    connection: OracleConnection,
    input: CreateDispatchRecommendationInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<DispatchDetail> {
    // Oracle approval requires a team, responder and vehicle, so a blank
    // responder or vehicle is filled from the team's available assets here.
    // Otherwise the recommendation is created but can never be approved.
    let { responderId, vehicleId } = input;
    if (input.teamId !== null && input.teamId !== undefined) {
      responderId ??= await this.pickAvailableTeamAsset(connection, 'RESPONDER', input.teamId);
      vehicleId ??= await this.pickAvailableTeamAsset(connection, 'VEHICLE', input.teamId);
    }
    // DISPATCHES has no pre-approval resource-request column.  The validated
    // input is intentionally not bound or persisted until CP5 approval.
    const result = (await connection.execute<OracleRow>(
      CREATE_RECOMMENDATION_SQL,
      {
        incidentId: input.incidentId,
        teamId: input.teamId,
        responderId,
        vehicleId,
        actorUserId,
        correlationId,
        dispatchId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
        dispatchReference: { dir: oracledb.BIND_OUT, type: oracledb.STRING },
      },
    )) as OracleProcedureResult;
    const dispatchId = requiredNumber(
      result.outBinds?.dispatchId,
      'created dispatch id',
    );
    const detail = await this.readDetail(connection, dispatchId);
    if (!detail)
      throw new NotFoundException('Dispatch was not found after creation');
    return detail;
  }

  async approve(
    connection: OracleConnection,
    dispatchId: number,
    input: ApproveDispatchInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<DispatchDetail> {
    const locked = await this.lockApprovalRows(connection, dispatchId);

    // Resource requests are already canonicalized by the request contract. A
    // second sort here keeps this repository safe for non-HTTP callers too.
    const requests = [...input.resourceRequests].sort(
      (left, right) => left.inventoryId - right.inventoryId,
    );
    for (let index = 1; index < requests.length; index += 1) {
      if (requests[index - 1]?.inventoryId === requests[index]?.inventoryId) {
        throw oracleDomainError(
          20510,
          'Dispatch approval contains duplicate inventory requests',
        );
      }
    }
    // The existing approval package validates allocation ids before it
    // re-locks their inventory holders. These allocations are created by this
    // same transaction after the dispatch lock, so another session cannot
    // acquire them without first acquiring this dispatch. Pre-locking the
    // requested inventory here keeps cross-dispatch inventory acquisition in
    // ascending order; the package's later inventory locks are re-entrant on
    // this connection and do not introduce a competing acquisition order.
    for (const request of requests) {
      await this.lockApprovalInventory(
        connection,
        request.inventoryId,
        request.quantity,
      );
    }

    for (const request of requests) {
      const reserveResult = (await connection.execute<OracleRow>(
        RESERVE_FOR_DISPATCH_SQL,
        {
          dispatchId,
          inventoryId: request.inventoryId,
          quantity: request.quantity,
          actorUserId,
          correlationId,
          allocationId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
        },
      )) as OracleProcedureResult;
      requiredNumber(
        reserveResult.outBinds?.allocationId,
        'created resource allocation id',
      );
    }

    await connection.execute(APPROVE_DISPATCH_SQL, {
      dispatchId,
      actorUserId,
      correlationId,
    });

    const detail = await this.requireDetail(connection, dispatchId);
    if (detail.statusCode !== 'APPROVED') {
      throw oracleDomainError(
        20519,
        'Dispatch approval did not produce APPROVED state',
      );
    }
    for (const request of requests) {
      const allocation = detail.resourceAllocations.find(
        (candidate) =>
          candidate.inventoryId === request.inventoryId &&
          candidate.statusCode !== 'RELEASED',
      );
      if (
        !allocation ||
        Math.abs(allocation.quantityReserved - request.quantity) > 0.0001
      ) {
        throw oracleDomainError(
          20524,
          'Dispatch approval allocation readback is inconsistent',
        );
      }
    }
    // Keep the local variable named so the lock/revalidation call is explicit
    // in stack traces and source contracts, even though package approval does
    // the final state mutation and invariant checks.
    void locked;
    return detail;
  }

  markEnRoute(
    connection: OracleConnection,
    dispatchId: number,
    actorUserId: number,
    correlationId: string,
  ): Promise<DispatchDetail> {
    return this.runTransition(
      connection,
      MARK_EN_ROUTE_SQL,
      dispatchId,
      actorUserId,
      correlationId,
    );
  }

  markArrived(
    connection: OracleConnection,
    dispatchId: number,
    actorUserId: number,
    correlationId: string,
  ): Promise<DispatchDetail> {
    return this.runTransition(
      connection,
      MARK_ARRIVED_SQL,
      dispatchId,
      actorUserId,
      correlationId,
    );
  }

  complete(
    connection: OracleConnection,
    dispatchId: number,
    actorUserId: number,
    correlationId: string,
  ): Promise<DispatchDetail> {
    return this.runTransition(
      connection,
      COMPLETE_DISPATCH_SQL,
      dispatchId,
      actorUserId,
      correlationId,
    );
  }

  async cancel(
    connection: OracleConnection,
    dispatchId: number,
    reason: string,
    actorUserId: number,
    correlationId: string,
  ): Promise<DispatchDetail> {
    await connection.execute(CANCEL_DISPATCH_SQL, {
      dispatchId,
      reason,
      actorUserId,
      correlationId,
    });
    return this.requireDetail(connection, dispatchId);
  }

  private async runTransition(
    connection: OracleConnection,
    sql: string,
    dispatchId: number,
    actorUserId: number,
    correlationId: string,
  ): Promise<DispatchDetail> {
    await connection.execute(sql, { dispatchId, actorUserId, correlationId });
    return this.requireDetail(connection, dispatchId);
  }

  private async requireDetail(
    connection: OracleConnection,
    dispatchId: number,
  ): Promise<DispatchDetail> {
    const detail = await this.readDetail(connection, dispatchId);
    if (!detail)
      throw new NotFoundException('Dispatch was not found after the operation');
    return detail;
  }

  async readDetail(
    connection: OracleConnection,
    dispatchId: number,
  ): Promise<DispatchDetail | null> {
    const base = await this.readBase(connection, dispatchId);
    if (!base) return null;
    const resourceAllocations = await this.readAllocations(
      connection,
      dispatchId,
    );
    const timeline = await this.readTimeline(connection, dispatchId);
    return { ...base, resourceAllocations, timeline };
  }

  private async pickAvailableTeamAsset(
    connection: OracleConnection,
    kind: 'RESPONDER' | 'VEHICLE',
    teamId: number,
  ): Promise<number> {
    const sql =
      kind === 'RESPONDER'
        ? `SELECT MIN(RESPONDER_ID) AS "id" FROM RESQCITY_APP.RESPONDERS WHERE TEAM_ID = :teamId AND STATUS_CODE = 'AVAILABLE'`
        : `SELECT MIN(VEHICLE_ID) AS "id" FROM RESQCITY_APP.VEHICLES WHERE TEAM_ID = :teamId AND STATUS_CODE = 'AVAILABLE'`;
    const result = await connection.execute<OracleRow>(sql, { teamId }, { outFormat: OUT_FORMAT_OBJECT });
    const id = optionalNumber(firstRow(result)?.id);
    if (!id) {
      throw new OperatorFacingConflictException(
        `This team has no available ${kind === 'RESPONDER' ? 'responder' : 'vehicle'}. Choose another team.`,
      );
    }
    return id;
  }

  private async lockApprovalRows(
    connection: OracleConnection,
    dispatchId: number,
  ): Promise<{
    incidentId: number;
    teamId: number;
    responderId: number;
    vehicleId: number;
  }> {
    const dispatchResult = await connection.execute<OracleRow>(
      LOCK_APPROVAL_DISPATCH_SQL,
      { dispatchId },
      { outFormat: OUT_FORMAT_OBJECT },
    );
    const dispatchRow = firstRow(dispatchResult);
    if (!dispatchRow) throw oracleDomainError(20513, 'Dispatch does not exist');
    if (
      requiredString(dispatchRow.dispatchStatus, 'dispatch status') !==
      'RECOMMENDED'
    ) {
      throw oracleDomainError(20519, 'Dispatch is no longer recommended');
    }
    const incidentId = requiredNumber(
      dispatchRow.incidentId,
      'dispatch incident id',
    );
    const teamId = optionalNumber(dispatchRow.teamId);
    let responderId = optionalNumber(dispatchRow.responderId);
    let vehicleId = optionalNumber(dispatchRow.vehicleId);
    if (teamId && (!responderId || !vehicleId)) {
      // Older recommendations were saved without a responder or vehicle; fill them so approval can proceed.
      responderId ||= await this.pickAvailableTeamAsset(connection, 'RESPONDER', teamId);
      vehicleId ||= await this.pickAvailableTeamAsset(connection, 'VEHICLE', teamId);
      await connection.execute(
        `UPDATE RESQCITY_APP.DISPATCHES SET RESPONDER_ID = :responderId, VEHICLE_ID = :vehicleId WHERE DISPATCH_ID = :dispatchId`,
        { responderId, vehicleId, dispatchId },
      );
    }
    if (!teamId || !responderId || !vehicleId) {
      throw oracleDomainError(
        20510,
        'Dispatch approval requires a team, responder, and vehicle',
      );
    }

    const incidentResult = await connection.execute<OracleRow>(
      LOCK_APPROVAL_INCIDENT_SQL,
      { incidentId },
      { outFormat: OUT_FORMAT_OBJECT },
    );
    const incidentRow = firstRow(incidentResult);
    if (!incidentRow)
      throw oracleDomainError(20514, 'Dispatch incident does not exist');
    if (
      !['OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS'].includes(
        requiredString(incidentRow.incidentStatus, 'incident status'),
      )
    ) {
      throw oracleDomainError(20518, 'Dispatch incident is not active');
    }

    const teamResult = await connection.execute<OracleRow>(
      LOCK_APPROVAL_TEAM_SQL,
      { teamId },
      { outFormat: OUT_FORMAT_OBJECT },
    );
    const teamRow = firstRow(teamResult);
    if (!teamRow)
      throw oracleDomainError(20515, 'Dispatch team does not exist');
    if (requiredString(teamRow.teamStatus, 'team status') !== 'ACTIVE') {
      throw oracleDomainError(20526, 'Dispatch team is not active');
    }

    const responderResult = await connection.execute<OracleRow>(
      LOCK_APPROVAL_RESPONDER_SQL,
      { responderId },
      { outFormat: OUT_FORMAT_OBJECT },
    );
    const responderRow = firstRow(responderResult);
    if (!responderRow)
      throw oracleDomainError(20516, 'Dispatch responder does not exist');
    const responderTeamId = optionalNumber(responderRow.responderTeamId);
    if (responderTeamId !== null && responderTeamId !== teamId)
      throw oracleDomainError(
        20520,
        'Responder/team assignment does not match',
      );
    if (
      requiredString(responderRow.responderStatus, 'responder status') !==
      'AVAILABLE'
    ) {
      throw oracleDomainError(20527, 'Responder is not available');
    }

    const vehicleResult = await connection.execute<OracleRow>(
      LOCK_APPROVAL_VEHICLE_SQL,
      { vehicleId },
      { outFormat: OUT_FORMAT_OBJECT },
    );
    const vehicleRow = firstRow(vehicleResult);
    if (!vehicleRow)
      throw oracleDomainError(20517, 'Dispatch vehicle does not exist');
    const vehicleTeamId = optionalNumber(vehicleRow.vehicleTeamId);
    if (vehicleTeamId !== null && vehicleTeamId !== teamId)
      throw oracleDomainError(20521, 'Vehicle/team assignment does not match');
    if (
      requiredString(vehicleRow.vehicleStatus, 'vehicle status') !== 'AVAILABLE'
    ) {
      throw oracleDomainError(20528, 'Vehicle is not available');
    }

    return { incidentId, teamId, responderId, vehicleId };
  }

  private async lockApprovalInventory(
    connection: OracleConnection,
    inventoryId: number,
    quantity: number,
  ): Promise<void> {
    const result = await connection.execute<OracleRow>(
      LOCK_APPROVAL_INVENTORY_SQL,
      { inventoryId },
      { outFormat: OUT_FORMAT_OBJECT },
    );
    const row = firstRow(result);
    if (!row) throw oracleDomainError(20420, 'Inventory row does not exist');
    const onHand = nonNegativeNumber(
      row.quantityOnHand,
      'inventory on-hand quantity',
    );
    const reserved = nonNegativeNumber(
      row.quantityReserved,
      'inventory reserved quantity',
    );
    if (onHand - reserved < quantity) {
      throw oracleDomainError(
        20430,
        'Inventory reservation exceeds available stock',
      );
    }
  }

  private async readBase(
    connection: OracleConnection,
    dispatchId: number,
  ): Promise<DispatchListItem | null> {
    const result = await connection.execute<OracleRow>(
      DISPATCH_DETAIL_SQL,
      { dispatchId },
      { outFormat: OUT_FORMAT_OBJECT },
    );
    const row = firstRow(result);
    return row ? mapDispatchRow(row) : null;
  }

  private async readAllocations(
    connection: OracleConnection,
    dispatchId: number,
  ): Promise<DispatchResourceAllocation[]> {
    const result = await connection.execute<OracleRow>(
      ALLOCATION_LIST_SQL,
      { dispatchId },
      { outFormat: OUT_FORMAT_OBJECT },
    );
    return (result.rows ?? []).map(mapAllocationRow);
  }

  private async readTimeline(
    connection: OracleConnection,
    dispatchId: number,
  ): Promise<DispatchTimelineEntry[]> {
    const result = await connection.execute<OracleRow>(
      DISPATCH_TIMELINE_SQL,
      { dispatchId },
      { outFormat: OUT_FORMAT_OBJECT },
    );
    return (result.rows ?? []).map(mapTimelineRow);
  }

  private async withReadConnection<T>(
    operation: (connection: OracleConnection) => Promise<T>,
  ): Promise<T> {
    const connection = await this.pool.getConnection();
    try {
      return await operation(connection);
    } finally {
      await connection.close();
    }
  }
}
