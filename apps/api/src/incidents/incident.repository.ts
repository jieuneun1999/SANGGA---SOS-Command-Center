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
  CreateFromReportInput,
  IncidentDetail,
  IncidentLinkedReport,
  IncidentListItem,
  IncidentRepository,
  IncidentTimelineEntry,
  IncidentTimelineResponse,
  LinkReportInput,
  SetPriorityInput,
  TransitionStatusInput,
} from './incident.types.js';

type OracleRow = Record<string, unknown>;

interface OracleProcedureResult extends OracleResult<OracleRow> {
  outBinds?: Record<string, unknown>;
}

const OUT_FORMAT_OBJECT = oracledb.OUT_FORMAT_OBJECT;

const INCIDENT_SELECT = `
SELECT i.INCIDENT_ID AS "incidentId",
       i.INCIDENT_REFERENCE AS "incidentReference",
       i.INCIDENT_TYPE_CODE AS "incidentTypeCode",
       it.LABEL AS "incidentTypeLabel",
       i.TITLE AS "title",
       DBMS_LOB.SUBSTR(i.SUMMARY, 4000, 1) AS "summary",
       i.STATUS_CODE AS "statusCode",
       ist.LABEL AS "statusLabel",
       i.PRIORITY_CODE AS "priorityCode",
       pl.LABEL AS "priorityLabel",
       i.LATITUDE AS "latitude",
       i.LONGITUDE AS "longitude",
       i.BARANGAY_ID AS "barangayId",
       b.DISPLAY_NAME AS "barangayDisplayName",
       b.DISTRICT_NO AS "districtNo",
       i.OPENED_AT AS "openedAt",
       i.ACKNOWLEDGED_AT AS "acknowledgedAt",
       i.RESOLVED_AT AS "resolvedAt",
       i.CLOSED_AT AS "closedAt",
       i.CREATED_AT AS "createdAt",
       i.UPDATED_AT AS "updatedAt",
       (SELECT COUNT(*)
          FROM RESQCITY_APP.INCIDENT_REPORT_LINKS l
         WHERE l.INCIDENT_ID = i.INCIDENT_ID) AS "linkedReportCount",
       (SELECT COUNT(*)
          FROM RESQCITY_APP.DISPATCHES d
         WHERE d.INCIDENT_ID = i.INCIDENT_ID
           AND d.STATUS_CODE IN ('RECOMMENDED', 'APPROVED', 'EN_ROUTE', 'ARRIVED'))
         AS "activeDispatchCount",
       (SELECT MAX(h.CHANGED_AT)
          FROM RESQCITY_APP.INCIDENT_STATUS_HISTORY h
         WHERE h.INCIDENT_ID = i.INCIDENT_ID) AS "latestStatusChangeAt"
  FROM RESQCITY_APP.INCIDENTS i
  JOIN RESQCITY_APP.INCIDENT_TYPES it
    ON it.CODE = i.INCIDENT_TYPE_CODE
  JOIN RESQCITY_APP.INCIDENT_STATUSES ist
    ON ist.CODE = i.STATUS_CODE
  JOIN RESQCITY_APP.PRIORITY_LEVELS pl
    ON pl.CODE = i.PRIORITY_CODE
  LEFT JOIN RESQCITY_APP.BARANGAYS b
    ON b.BARANGAY_ID = i.BARANGAY_ID`;

export const INCIDENT_LIST_SQL = `${INCIDENT_SELECT}
 ORDER BY CASE i.PRIORITY_CODE
            WHEN 'CRITICAL' THEN 1
            WHEN 'HIGH' THEN 2
            WHEN 'MEDIUM' THEN 3
            WHEN 'LOW' THEN 4
            ELSE 5
          END,
          i.OPENED_AT,
          i.INCIDENT_ID`;

export const INCIDENT_DETAIL_SQL = `${INCIDENT_SELECT}
 WHERE i.INCIDENT_ID = :incidentId`;

export const INCIDENT_REPORT_IDENTITIES_SQL = `
SELECT l.INCIDENT_ID AS "incidentId", l.SOS_REPORT_ID AS "sosReportId"
  FROM RESQCITY_APP.INCIDENT_REPORT_LINKS l
 ORDER BY l.INCIDENT_ID, l.SOS_REPORT_ID`;

export const INCIDENT_LINKED_REPORTS_SQL = `
SELECT l.INCIDENT_ID AS "incidentId",
       l.SOS_REPORT_ID AS "sosReportId",
       s.SOS_REFERENCE AS "sosReference",
       s.CLIENT_REPORT_ID AS "clientReportId",
       s.EMERGENCY_TYPE AS "emergencyType",
       s.STATUS_CODE AS "statusCode",
       s.PEOPLE_COUNT AS "peopleCount",
       DBMS_LOB.SUBSTR(s.DESCRIPTION, 4000, 1) AS "description",
       s.REPORTED_AT AS "reportedAt",
       s.RECEIVED_AT AS "receivedAt",
       s.LATITUDE AS "latitude",
       s.LONGITUDE AS "longitude",
       s.BARANGAY_ID AS "barangayId",
       b.DISPLAY_NAME AS "barangayDisplayName",
       l.LINK_TYPE AS "linkType",
       l.LINKED_AT AS "linkedAt",
       l.LINKED_BY_USER_ID AS "linkedByUserId"
  FROM RESQCITY_APP.INCIDENT_REPORT_LINKS l
  JOIN RESQCITY_APP.SOS_REPORTS s
    ON s.SOS_REPORT_ID = l.SOS_REPORT_ID
  LEFT JOIN RESQCITY_APP.BARANGAYS b
    ON b.BARANGAY_ID = s.BARANGAY_ID
 WHERE l.INCIDENT_ID = :incidentId
 ORDER BY l.LINKED_AT, l.SOS_REPORT_ID`;

/**
 * Status history is the authoritative lifecycle stream.  The audit union
 * adds non-status incident actions (link and priority) without duplicating
 * the status rows that already represent create/transition actions.
 */
export const INCIDENT_TIMELINE_SQL = `
SELECT h.STATUS_HISTORY_ID AS "eventId",
       'STATUS' AS "eventType",
       CASE
         WHEN h.PRIOR_STATUS_CODE IS NULL THEN 'CREATE_FROM_REPORT'
         ELSE 'TRANSITION_STATUS'
       END AS "actionType",
       h.STATUS_CODE AS "statusCode",
       h.PRIOR_STATUS_CODE AS "priorStatusCode",
       h.CHANGED_AT AS "occurredAt",
       h.CHANGED_BY_USER_ID AS "actorUserId",
       u.USERNAME AS "actorUsername",
       h.CHANGE_REASON AS "reason",
       (
         SELECT MAX(a.CORRELATION_ID) KEEP (DENSE_RANK LAST ORDER BY a.AUDIT_ID)
           FROM RESQCITY_APP.AUDIT_LOG a
          WHERE a.ENTITY_TYPE = 'INCIDENT'
            AND a.ENTITY_ID = h.INCIDENT_ID
            AND a.ACTOR_USER_ID = h.CHANGED_BY_USER_ID
            AND a.ACTION_TYPE = CASE
              WHEN h.PRIOR_STATUS_CODE IS NULL THEN 'CREATE_FROM_REPORT'
              ELSE 'TRANSITION_STATUS'
            END
            AND a.OCCURRED_AT BETWEEN h.CHANGED_AT - INTERVAL '5' SECOND
                                  AND h.CHANGED_AT + INTERVAL '5' SECOND
       ) AS "correlationId"
  FROM RESQCITY_APP.INCIDENT_STATUS_HISTORY h
  LEFT JOIN RESQCITY_APP.USERS u
    ON u.USER_ID = h.CHANGED_BY_USER_ID
 WHERE h.INCIDENT_ID = :incidentId
UNION ALL
SELECT a.AUDIT_ID AS "eventId",
       'AUDIT' AS "eventType",
       a.ACTION_TYPE AS "actionType",
       NULL AS "statusCode",
       NULL AS "priorStatusCode",
       a.OCCURRED_AT AS "occurredAt",
       a.ACTOR_USER_ID AS "actorUserId",
       u.USERNAME AS "actorUsername",
       NULL AS "reason",
       a.CORRELATION_ID AS "correlationId"
  FROM RESQCITY_APP.AUDIT_LOG a
  LEFT JOIN RESQCITY_APP.USERS u
    ON u.USER_ID = a.ACTOR_USER_ID
 WHERE a.ENTITY_TYPE = 'INCIDENT'
   AND a.ENTITY_ID = :incidentId
   AND a.ACTION_TYPE NOT IN ('CREATE_FROM_REPORT', 'TRANSITION_STATUS')
 ORDER BY "occurredAt", "eventId"`;

export const CREATE_FROM_REPORT_SQL = `
BEGIN
  RESQCITY_APP.PKG_INCIDENT.CREATE_FROM_REPORT(
    p_sos_report_id       => :sosReportId,
    p_title               => :title,
    p_summary             => :summary,
    p_priority_code       => :priorityCode,
    p_actor_user_id       => :actorUserId,
    p_correlation_id      => :correlationId,
    p_incident_id         => :incidentId,
    p_incident_reference  => :incidentReference
  );
END;`;

export const LINK_REPORT_SQL = `
BEGIN
  RESQCITY_APP.PKG_INCIDENT.LINK_REPORT(
    p_incident_id    => :incidentId,
    p_sos_report_id  => :sosReportId,
    p_link_type      => :linkType,
    p_actor_user_id  => :actorUserId,
    p_correlation_id => :correlationId
  );
END;`;

export const SET_PRIORITY_SQL = `
BEGIN
  RESQCITY_APP.PKG_INCIDENT.SET_PRIORITY(
    p_incident_id    => :incidentId,
    p_priority_code  => :priorityCode,
    p_actor_user_id  => :actorUserId,
    p_correlation_id => :correlationId
  );
END;`;

export const TRANSITION_STATUS_SQL = `
BEGIN
  RESQCITY_APP.PKG_INCIDENT.TRANSITION_STATUS(
    p_incident_id      => :incidentId,
    p_new_status_code  => :newStatusCode,
    p_change_reason    => :changeReason,
    p_actor_user_id    => :actorUserId,
    p_correlation_id   => :correlationId
  );
END;`;

function firstRow(result: { rows?: OracleRow[] }): OracleRow | undefined {
  return result.rows?.[0];
}

function requiredNumber(value: unknown, label: string): number {
  const result = toSafeNumber(value);
  if (result === null || !Number.isSafeInteger(result) || result <= 0) {
    throw new ServiceUnavailableException(`Oracle returned an invalid ${label}`);
  }
  return result;
}

function requiredString(value: unknown, label: string): string {
  const result = toSafeString(value)?.trim();
  if (!result) throw new ServiceUnavailableException(`Oracle returned an invalid ${label}`);
  return result;
}

function mapIncidentRow(row: OracleRow): IncidentListItem {
  return {
    incidentId: requiredNumber(row.incidentId, 'incident id'),
    incidentReference: requiredString(row.incidentReference, 'incident reference'),
    incidentTypeCode: requiredString(row.incidentTypeCode, 'incident type'),
    incidentTypeLabel: toSafeString(row.incidentTypeLabel),
    title: requiredString(row.title, 'incident title'),
    summary: toSafeString(row.summary),
    statusCode: requiredString(row.statusCode, 'incident status'),
    statusLabel: toSafeString(row.statusLabel),
    priorityCode: requiredString(row.priorityCode, 'incident priority'),
    priorityLabel: toSafeString(row.priorityLabel),
    coordinates: {
      latitude: toSafeNumber(row.latitude),
      longitude: toSafeNumber(row.longitude),
    },
    barangayId: toSafeNumber(row.barangayId),
    barangayDisplayName: toSafeString(row.barangayDisplayName),
    districtNo: toSafeNumber(row.districtNo),
    openedAt: toSafeTimestamp(row.openedAt),
    acknowledgedAt: toSafeTimestamp(row.acknowledgedAt),
    resolvedAt: toSafeTimestamp(row.resolvedAt),
    closedAt: toSafeTimestamp(row.closedAt),
    createdAt: toSafeTimestamp(row.createdAt),
    updatedAt: toSafeTimestamp(row.updatedAt),
    linkedReportCount: toSafeNumber(row.linkedReportCount) ?? 0,
    linkedReportIds: [],
    activeDispatchCount: toSafeNumber(row.activeDispatchCount) ?? 0,
    latestStatusChangeAt: toSafeTimestamp(row.latestStatusChangeAt),
  };
}

function mapLinkedReportRow(row: OracleRow): IncidentLinkedReport {
  return {
    sosReportId: requiredNumber(row.sosReportId, 'SOS report id'),
    sosReference: requiredString(row.sosReference, 'SOS reference'),
    clientReportId: toSafeString(row.clientReportId),
    emergencyType: requiredString(row.emergencyType, 'SOS emergency type'),
    statusCode: requiredString(row.statusCode, 'SOS status'),
    peopleCount: toSafeNumber(row.peopleCount),
    description: toSafeString(row.description),
    reportedAt: toSafeTimestamp(row.reportedAt),
    receivedAt: toSafeTimestamp(row.receivedAt),
    coordinates: {
      latitude: toSafeNumber(row.latitude),
      longitude: toSafeNumber(row.longitude),
    },
    barangayId: toSafeNumber(row.barangayId),
    barangayDisplayName: toSafeString(row.barangayDisplayName),
    linkType: requiredString(row.linkType, 'incident link type'),
    linkedAt: toSafeTimestamp(row.linkedAt),
    linkedByUserId: toSafeNumber(row.linkedByUserId),
  };
}

function mapTimelineRow(row: OracleRow): IncidentTimelineEntry {
  const eventType = toSafeString(row.eventType);
  if (eventType !== 'STATUS' && eventType !== 'AUDIT') {
    throw new ServiceUnavailableException('Oracle returned an invalid incident timeline event');
  }
  return {
    eventId: requiredNumber(row.eventId, 'timeline event id'),
    eventType,
    actionType: requiredString(row.actionType, 'timeline action'),
    statusCode: toSafeString(row.statusCode),
    priorStatusCode: toSafeString(row.priorStatusCode),
    occurredAt: toSafeTimestamp(row.occurredAt),
    actorUserId: toSafeNumber(row.actorUserId),
    actorUsername: toSafeString(row.actorUsername),
    reason: toSafeString(row.reason),
    correlationId: toSafeString(row.correlationId),
  };
}

@Injectable()
export class OracleIncidentRepository implements IncidentRepository {
  constructor(private readonly pool: OraclePoolService) {}

  async list(): Promise<IncidentListItem[]> {
    return this.withReadConnection(async (connection) => {
      const result = await connection.execute<OracleRow>(
        INCIDENT_LIST_SQL,
        {},
        { outFormat: OUT_FORMAT_OBJECT },
      );
      const incidents = (result.rows ?? []).map(mapIncidentRow);
      if (incidents.length === 0) return incidents;
      const identities = await connection.execute<OracleRow>(
        INCIDENT_REPORT_IDENTITIES_SQL,
        {},
        { outFormat: OUT_FORMAT_OBJECT },
      );
      const byId = new Map(incidents.map((incident) => [incident.incidentId, incident]));
      for (const row of identities.rows ?? []) {
        const incidentId = requiredNumber(row.incidentId, 'linked incident id');
        const reportId = requiredNumber(row.sosReportId, 'linked SOS report id');
        byId.get(incidentId)?.linkedReportIds.push(reportId);
      }
      return incidents;
    });
  }

  async findById(incidentId: number): Promise<IncidentDetail | null> {
    return this.withReadConnection((connection) => this.readDetail(connection, incidentId));
  }

  async getTimeline(incidentId: number): Promise<IncidentTimelineResponse | null> {
    return this.withReadConnection(async (connection) => {
      const base = await this.readBase(connection, incidentId);
      if (!base) return null;
      return {
        incidentId: base.incidentId,
        incidentReference: base.incidentReference,
        timeline: await this.readTimeline(connection, incidentId),
      };
    });
  }

  async createFromReport(
    connection: OracleConnection,
    input: CreateFromReportInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<IncidentDetail> {
    const result = (await connection.execute<OracleRow>(
      CREATE_FROM_REPORT_SQL,
      {
        sosReportId: input.sosReportId,
        title: input.title,
        summary: input.summary,
        priorityCode: input.priorityCode,
        actorUserId,
        correlationId,
        incidentId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
        incidentReference: { dir: oracledb.BIND_OUT, type: oracledb.STRING },
      },
    )) as OracleProcedureResult;
    const incidentId = requiredNumber(result.outBinds?.incidentId, 'created incident id');
    const detail = await this.readDetail(connection, incidentId);
    if (!detail) throw new NotFoundException('Incident was not found after creation');
    return detail;
  }

  async linkReport(
    connection: OracleConnection,
    incidentId: number,
    input: LinkReportInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<IncidentDetail> {
    await connection.execute(LINK_REPORT_SQL, {
      incidentId,
      sosReportId: input.sosReportId,
      linkType: input.linkType,
      actorUserId,
      correlationId,
    });
    return this.requireDetail(connection, incidentId);
  }

  async setPriority(
    connection: OracleConnection,
    incidentId: number,
    input: SetPriorityInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<IncidentDetail> {
    await connection.execute(SET_PRIORITY_SQL, {
      incidentId,
      priorityCode: input.priorityCode,
      actorUserId,
      correlationId,
    });
    return this.requireDetail(connection, incidentId);
  }

  async transitionStatus(
    connection: OracleConnection,
    incidentId: number,
    input: TransitionStatusInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<IncidentDetail> {
    await connection.execute(TRANSITION_STATUS_SQL, {
      incidentId,
      newStatusCode: input.statusCode,
      changeReason: input.changeReason,
      actorUserId,
      correlationId,
    });
    return this.requireDetail(connection, incidentId);
  }

  private async requireDetail(
    connection: OracleConnection,
    incidentId: number,
  ): Promise<IncidentDetail> {
    const detail = await this.readDetail(connection, incidentId);
    if (!detail) throw new NotFoundException('Incident was not found after the operation');
    return detail;
  }

  private async readDetail(
    connection: OracleConnection,
    incidentId: number,
  ): Promise<IncidentDetail | null> {
    const base = await this.readBase(connection, incidentId);
    if (!base) return null;
    // node-oracledb connections are intentionally used serially.  Keeping
    // readback ordered also makes the command's same-transaction snapshot
    // deterministic before OracleTransactionService commits it.
    const linkedReports = await this.readLinkedReports(connection, incidentId);
    const timeline = await this.readTimeline(connection, incidentId);
    return {
      ...base,
      linkedReportIds: linkedReports.map((report) => report.sosReportId),
      linkedReports,
      timeline,
    };
  }

  private async readBase(
    connection: OracleConnection,
    incidentId: number,
  ): Promise<IncidentListItem | null> {
    const result = await connection.execute<OracleRow>(
      INCIDENT_DETAIL_SQL,
      { incidentId },
      { outFormat: OUT_FORMAT_OBJECT },
    );
    const row = firstRow(result);
    return row ? mapIncidentRow(row) : null;
  }

  private async readLinkedReports(
    connection: OracleConnection,
    incidentId: number,
  ): Promise<IncidentLinkedReport[]> {
    const result = await connection.execute<OracleRow>(
      INCIDENT_LINKED_REPORTS_SQL,
      { incidentId },
      { outFormat: OUT_FORMAT_OBJECT },
    );
    return (result.rows ?? []).map(mapLinkedReportRow);
  }

  private async readTimeline(
    connection: OracleConnection,
    incidentId: number,
  ): Promise<IncidentTimelineEntry[]> {
    const result = await connection.execute<OracleRow>(
      INCIDENT_TIMELINE_SQL,
      { incidentId },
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
