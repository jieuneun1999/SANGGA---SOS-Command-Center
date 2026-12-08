import { randomUUID } from 'node:crypto';

import {
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import oracledb from 'oracledb';

import {
  ORACLE_DRIVER,
  type OracleConnection,
  type OracleConnectionOptions,
  type OracleDriver,
  type OracleResult,
} from '../oracle-feasibility.service.js';
import {
  projectCitizenLifecycle,
  type CitizenLinkedDispatchInput,
  type CitizenLinkedIncidentInput,
  type CitizenReportStatusResponse,
} from './citizen-status.projection.js';
import type { SosPayload } from './sos.contract.js';
import {
  toSafeNumber,
  toSafeString,
  toSafeTimestamp,
} from './oracle-normalization.js';
import {
  deriveTrackingToken,
  sha256Hex,
  sha256Matches,
} from './sos-tracking.crypto.js';
import type { SosReport, SosRepository } from './sos.types.js';

type OracleRow = Record<string, unknown>;

interface OracleProcedureResult extends OracleResult<OracleRow> {
  outBinds?: Record<string, unknown>;
}

const SOS_REPORT_COLUMNS = `
  s.SOS_REPORT_ID,
  s.SOS_REFERENCE,
  s.CLIENT_REPORT_ID,
  s.EMERGENCY_TYPE,
  s.PEOPLE_COUNT,
  DBMS_LOB.SUBSTR(s.DESCRIPTION, 4000, 1) AS DESCRIPTION,
  s.STATUS_CODE,
  s.REPORTED_AT,
  s.RECEIVED_AT,
  s.GPS_ACCURACY_METERS,
  s.CONNECTIVITY_CODE,
  s.TRANSPORT_CODE,
  s.LATITUDE,
  s.LONGITUDE,
  s.BARANGAY_ID,
  b.DISPLAY_NAME AS BARANGAY_DISPLAY_NAME,
  b.DISTRICT_NO,
  s.DEVICE_ID`;

export const SOS_REPORT_BY_CLIENT_SQL = `
SELECT${SOS_REPORT_COLUMNS}
  FROM RESQCITY_APP.SOS_REPORTS s
  LEFT JOIN RESQCITY_APP.BARANGAYS b
    ON b.BARANGAY_ID = s.BARANGAY_ID
 WHERE s.CLIENT_REPORT_ID = :clientReportId`;

export const SOS_REPORT_BY_ID_SQL = `
SELECT${SOS_REPORT_COLUMNS}
  FROM RESQCITY_APP.SOS_REPORTS s
  LEFT JOIN RESQCITY_APP.BARANGAYS b
    ON b.BARANGAY_ID = s.BARANGAY_ID
 WHERE s.SOS_REPORT_ID = :sosReportId`;

const DEVICE_AND_CITIZEN_SQL = `
SELECT d.DEVICE_ID, c.USER_ID
  FROM RESQCITY_APP.DEVICES d
  JOIN RESQCITY_APP.CITIZENS c
    ON c.CITIZEN_ID = d.CITIZEN_ID
 WHERE d.INSTALLATION_ID = :installationId
   AND d.STATUS_CODE = 'ACTIVE'`;

const SOS_CREATION_OWNERSHIP_SQL = `
SELECT COUNT(*) AS CREATED_COUNT
  FROM RESQCITY_APP.AUDIT_LOG
 WHERE ENTITY_TYPE = 'SOS_REPORT'
   AND ENTITY_ID = :sosReportId
   AND ACTION_TYPE = 'CREATE_REPORT'
   AND CORRELATION_ID = :correlationId`;

export const MERGE_SOS_REPORT_TRACKING_SQL = `
MERGE INTO RESQCITY_APP.SOS_REPORT_TRACKING t
USING (SELECT :sosReportId AS SOS_REPORT_ID FROM DUAL) src
   ON (t.SOS_REPORT_ID = src.SOS_REPORT_ID)
 WHEN NOT MATCHED THEN
   INSERT (
     SOS_REPORT_ID,
     TRACKING_TOKEN_HASH,
     CLAIM_PROOF_HASH,
     CREATED_AT,
     UPDATED_AT
   ) VALUES (
     :sosReportId,
     :trackingTokenHash,
     :claimProofHash,
     SYSTIMESTAMP,
     SYSTIMESTAMP
   )`;

export const SOS_REPORT_TRACKING_BY_ID_SQL = `
SELECT TRACKING_TOKEN_HASH,
       CLAIM_PROOF_HASH
  FROM RESQCITY_APP.SOS_REPORT_TRACKING
 WHERE SOS_REPORT_ID = :sosReportId`;

export const MERGE_INTELLIGENCE_WORK_ITEM_SQL = `
MERGE INTO RESQCITY_APP.INTELLIGENCE_WORK_ITEMS w
USING (SELECT :workKey AS WORK_KEY FROM DUAL) src
   ON (w.WORK_KEY = src.WORK_KEY)
 WHEN NOT MATCHED THEN
   INSERT (
     WORK_KEY,
     SOS_REPORT_ID,
     STATUS_CODE,
     ATTEMPT_COUNT,
     MAX_ATTEMPTS,
     CORRELATION_ID,
     CREATED_AT,
     UPDATED_AT
   ) VALUES (
     :workKey,
     :sosReportId,
     'PENDING',
     0,
     5,
     :correlationId,
     SYSTIMESTAMP,
     SYSTIMESTAMP
   )`;

export const SOS_CITIZEN_STATUS_REPORT_SQL = `
SELECT s.SOS_REPORT_ID,
       s.SOS_REFERENCE,
       s.EMERGENCY_TYPE,
       s.PEOPLE_COUNT,
       s.STATUS_CODE,
       s.REPORTED_AT,
       s.RECEIVED_AT,
       s.UPDATED_AT,
       t.TRACKING_TOKEN_HASH
  FROM RESQCITY_APP.SOS_REPORTS s
  LEFT JOIN RESQCITY_APP.SOS_REPORT_TRACKING t
    ON t.SOS_REPORT_ID = s.SOS_REPORT_ID
 WHERE s.SOS_REPORT_ID = :sosReportId`;

export const SOS_CITIZEN_LINKED_INCIDENTS_SQL = `
SELECT l.INCIDENT_ID,
       l.LINK_TYPE,
       l.LINKED_AT,
       i.STATUS_CODE,
       i.OPENED_AT,
       i.ACKNOWLEDGED_AT,
       i.RESOLVED_AT,
       i.CLOSED_AT,
       i.UPDATED_AT
  FROM RESQCITY_APP.INCIDENT_REPORT_LINKS l
  JOIN RESQCITY_APP.INCIDENTS i
    ON i.INCIDENT_ID = l.INCIDENT_ID
 WHERE l.SOS_REPORT_ID = :sosReportId
 ORDER BY CASE l.LINK_TYPE WHEN 'PRIMARY' THEN 1 WHEN 'RELATED' THEN 2 ELSE 3 END,
          l.LINKED_AT DESC,
          l.INCIDENT_ID DESC`;

export const SOS_CITIZEN_LINKED_DISPATCHES_SQL = `
SELECT d.DISPATCH_ID,
       d.INCIDENT_ID,
       d.STATUS_CODE,
       d.REQUESTED_AT,
       d.APPROVED_AT,
       d.DEPARTED_AT,
       d.ARRIVED_AT,
       d.COMPLETED_AT,
       d.UPDATED_AT
  FROM RESQCITY_APP.DISPATCHES d
  JOIN RESQCITY_APP.INCIDENT_REPORT_LINKS l
    ON l.INCIDENT_ID = d.INCIDENT_ID
 WHERE l.SOS_REPORT_ID = :sosReportId
 ORDER BY d.DISPATCH_ID`;

export const CREATE_SOS_REPORT_SQL = `
BEGIN
  RESQCITY_APP.PKG_SOS.CREATE_REPORT(
    p_client_report_id    => :clientReportId,
    p_device_id           => :deviceId,
    p_emergency_type      => :emergencyType,
    p_people_count        => :peopleCount,
    p_description         => :description,
    p_reported_at         => :reportedAt,
    p_latitude            => :latitude,
    p_longitude           => :longitude,
    p_gps_accuracy_meters => :gpsAccuracyMeters,
    p_connectivity_code   => :connectivityCode,
    p_transport_code      => :transportCode,
    p_barangay_id         => :barangayId,
    p_actor_user_id       => :actorUserId,
    p_correlation_id      => :correlationId,
    p_sos_report_id       => :sosReportId,
    p_sos_reference       => :sosReference
  );
END;`;

export const MARK_SOS_VERIFIED_SQL = `
BEGIN
  RESQCITY_APP.PKG_SOS.MARK_VERIFIED(
    p_sos_report_id  => :sosReportId,
    p_actor_user_id  => :actorUserId,
    p_correlation_id => :correlationId
  );
END;`;

function firstRow(result: { rows?: OracleRow[] }): OracleRow | undefined {
  return result.rows?.[0];
}

function normalizeSosReport(row: OracleRow): SosReport {
  const sosReportId = toSafeNumber(row.SOS_REPORT_ID);
  if (sosReportId === null) {
    throw new ServiceUnavailableException(
      'Oracle returned an SOS row without an id',
    );
  }

  return {
    sosReportId,
    sosReference: toSafeString(row.SOS_REFERENCE) ?? '',
    clientReportId: toSafeString(row.CLIENT_REPORT_ID) ?? '',
    emergencyType: toSafeString(row.EMERGENCY_TYPE) ?? undefined,
    peopleCount: toSafeNumber(row.PEOPLE_COUNT) ?? undefined,
    description: toSafeString(row.DESCRIPTION),
    status: toSafeString(row.STATUS_CODE) ?? 'UNKNOWN',
    reportedAt: toSafeTimestamp(row.REPORTED_AT),
    receivedAt: toSafeTimestamp(row.RECEIVED_AT),
    gpsAccuracyMeters: toSafeNumber(row.GPS_ACCURACY_METERS),
    connectivityCode: toSafeString(row.CONNECTIVITY_CODE),
    transportCode: toSafeString(row.TRANSPORT_CODE),
    latitude: toSafeNumber(row.LATITUDE),
    longitude: toSafeNumber(row.LONGITUDE),
    barangayId: toSafeNumber(row.BARANGAY_ID),
    barangayDisplayName: toSafeString(row.BARANGAY_DISPLAY_NAME),
    districtNo: toSafeNumber(row.DISTRICT_NO),
    deviceId: toSafeNumber(row.DEVICE_ID),
  };
}

function mapIncidentRow(row: OracleRow): CitizenLinkedIncidentInput | null {
  const incidentId = toSafeNumber(row.INCIDENT_ID);
  const statusCode = toSafeString(row.STATUS_CODE);
  if (incidentId === null || !statusCode) return null;
  return {
    incidentId,
    linkType: toSafeString(row.LINK_TYPE) ?? 'PRIMARY',
    linkedAt: toSafeTimestamp(row.LINKED_AT),
    statusCode,
    openedAt: toSafeTimestamp(row.OPENED_AT),
    acknowledgedAt: toSafeTimestamp(row.ACKNOWLEDGED_AT),
    resolvedAt: toSafeTimestamp(row.RESOLVED_AT),
    closedAt: toSafeTimestamp(row.CLOSED_AT),
    updatedAt: toSafeTimestamp(row.UPDATED_AT),
  };
}

function mapDispatchRow(row: OracleRow): CitizenLinkedDispatchInput | null {
  const dispatchId = toSafeNumber(row.DISPATCH_ID);
  const incidentId = toSafeNumber(row.INCIDENT_ID);
  const statusCode = toSafeString(row.STATUS_CODE);
  if (dispatchId === null || incidentId === null || !statusCode) return null;
  return {
    dispatchId,
    incidentId,
    statusCode,
    requestedAt: toSafeTimestamp(row.REQUESTED_AT),
    approvedAt: toSafeTimestamp(row.APPROVED_AT),
    departedAt: toSafeTimestamp(row.DEPARTED_AT),
    arrivedAt: toSafeTimestamp(row.ARRIVED_AT),
    completedAt: toSafeTimestamp(row.COMPLETED_AT),
    updatedAt: toSafeTimestamp(row.UPDATED_AT),
  };
}

export function getOracleConnectionOptions(
  environment: NodeJS.ProcessEnv = process.env,
): OracleConnectionOptions {
  const missing: string[] = [];
  const user = environment.ORACLE_USER ?? '';
  const connectString = environment.ORACLE_CONNECT_STRING ?? '';

  if (!user) {
    missing.push('ORACLE_USER');
  }
  if (environment.ORACLE_PASSWORD === undefined) {
    missing.push('ORACLE_PASSWORD');
  }
  if (!connectString) {
    missing.push('ORACLE_CONNECT_STRING');
  }

  if (missing.length > 0) {
    throw new ServiceUnavailableException(
      `Oracle configuration is missing required environment variables: ${missing.join(', ')}`,
    );
  }

  return {
    user,
    password: environment.ORACLE_PASSWORD ?? '',
    connectString,
  };
}

export async function withOracleConnection<T>(
  driver: OracleDriver,
  operation: (connection: OracleConnection) => Promise<T>,
): Promise<T> {
  const options = getOracleConnectionOptions();
  let connection: OracleConnection | undefined;

  try {
    connection = await driver.getConnection(options);
    return await operation(connection);
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch {
        // Preserve the original database failure and always close below.
      }
    }
    throw error;
  } finally {
    if (connection) {
      await connection.close();
    }
  }
}

@Injectable()
export class OracleSosRepository implements SosRepository {
  constructor(@Inject(ORACLE_DRIVER) private readonly driver: OracleDriver) {}

  async createReport(
    input: SosPayload,
  ): Promise<{ report: SosReport; created: boolean }> {
    return withOracleConnection(this.driver, async (connection) => {
      const existing = await this.findByClientReportId(
        connection,
        input.clientReportId,
      );
      if (existing) {
        const trackingToken = await this.resolveReplayTrackingToken(
          connection,
          existing,
          input.trackingProof,
        );
        await connection.commit();
        return {
          report: trackingToken ? { ...existing, trackingToken } : existing,
          created: false,
        };
      }

      const device = await this.findDeviceAndCitizen(connection);
      if (!device) {
        throw new ServiceUnavailableException(
          'Configured SOS device is unavailable',
        );
      }

      const correlationId = randomUUID();
      const result = (await connection.execute<OracleRow>(
        CREATE_SOS_REPORT_SQL,
        {
          clientReportId: input.clientReportId,
          deviceId: device.deviceId,
          emergencyType: input.emergencyType,
          peopleCount: input.peopleCount,
          description: input.description ?? null,
          reportedAt: new Date(input.reportedAt),
          latitude: input.latitude,
          longitude: input.longitude,
          gpsAccuracyMeters: input.gpsAccuracyMeters ?? null,
          connectivityCode: 'ONLINE',
          transportCode: 'HTTPS',
          barangayId: null,
          actorUserId: device.userId,
          correlationId,
          sosReportId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          sosReference: { dir: oracledb.BIND_OUT, type: oracledb.STRING },
        },
      )) as OracleProcedureResult;

      const report = await this.findByClientReportId(
        connection,
        input.clientReportId,
      );
      if (!report) {
        throw new ServiceUnavailableException(
          'Oracle did not return the persisted SOS report',
        );
      }

      const outputId = toSafeNumber(result.outBinds?.sosReportId);
      if (outputId !== null && outputId !== report.sosReportId) {
        throw new ServiceUnavailableException(
          'Oracle returned an inconsistent SOS report id',
        );
      }

      const ownership = await connection.execute<OracleRow>(
        SOS_CREATION_OWNERSHIP_SQL,
        { sosReportId: report.sosReportId, correlationId },
        { outFormat: this.driver.OUT_FORMAT_OBJECT },
      );
      const created = toSafeNumber(firstRow(ownership)?.CREATED_COUNT) === 1;

      let trackingToken: string | undefined;
      if (created) {
        trackingToken = deriveTrackingToken(
          report.sosReportId,
          report.clientReportId,
        );
        await connection.execute(MERGE_SOS_REPORT_TRACKING_SQL, {
          sosReportId: report.sosReportId,
          trackingTokenHash: sha256Hex(trackingToken),
          claimProofHash: input.trackingProof
            ? sha256Hex(input.trackingProof)
            : null,
        });
        await connection.execute(MERGE_INTELLIGENCE_WORK_ITEM_SQL, {
          workKey: `sos-assess:${report.sosReportId}`,
          sosReportId: report.sosReportId,
          correlationId,
        });
      } else {
        trackingToken = await this.resolveReplayTrackingToken(
          connection,
          report,
          input.trackingProof,
        );
      }

      await connection.commit();
      return {
        report: trackingToken ? { ...report, trackingToken } : report,
        created,
      };
    });
  }

  async markVerified(sosReportId: number, actorUserId: number): Promise<SosReport> {
    return withOracleConnection(this.driver, async (connection) => {
      if (!Number.isSafeInteger(actorUserId) || actorUserId <= 0) {
        throw new UnauthorizedException('Authentication is required');
      }

      await connection.execute(MARK_SOS_VERIFIED_SQL, {
        sosReportId,
        actorUserId,
        correlationId: randomUUID(),
      });

      const report = await this.findBySosReportId(connection, sosReportId);
      if (!report) {
        throw new ServiceUnavailableException(
          'Oracle did not return the verified SOS report',
        );
      }

      await connection.commit();
      return report;
    });
  }

  async getCitizenStatus(
    sosReportId: number,
    trackingToken: string,
  ): Promise<CitizenReportStatusResponse> {
    const normalizedToken = trackingToken.trim();
    if (
      !Number.isSafeInteger(sosReportId) ||
      sosReportId <= 0 ||
      !normalizedToken ||
      normalizedToken.length > 256
    ) {
      throw new NotFoundException('Report status is unavailable');
    }

    return withOracleConnection(this.driver, async (connection) => {
      const reportResult = await connection.execute<OracleRow>(
        SOS_CITIZEN_STATUS_REPORT_SQL,
        { sosReportId },
        { outFormat: this.driver.OUT_FORMAT_OBJECT },
      );
      const reportRow = firstRow(reportResult);
      const storedTokenHash = toSafeString(reportRow?.TRACKING_TOKEN_HASH);
      if (!reportRow || !sha256Matches(normalizedToken, storedTokenHash)) {
        throw new NotFoundException('Report status is unavailable');
      }

      const [incidentsResult, dispatchesResult] = await Promise.all([
        connection.execute<OracleRow>(
          SOS_CITIZEN_LINKED_INCIDENTS_SQL,
          { sosReportId },
          { outFormat: this.driver.OUT_FORMAT_OBJECT },
        ),
        connection.execute<OracleRow>(
          SOS_CITIZEN_LINKED_DISPATCHES_SQL,
          { sosReportId },
          { outFormat: this.driver.OUT_FORMAT_OBJECT },
        ),
      ]);

      const incidents = (incidentsResult.rows ?? [])
        .map(mapIncidentRow)
        .filter((item): item is CitizenLinkedIncidentInput => item !== null);
      const dispatches = (dispatchesResult.rows ?? [])
        .map(mapDispatchRow)
        .filter((item): item is CitizenLinkedDispatchInput => item !== null);

      return projectCitizenLifecycle({
        sosReportId: toSafeNumber(reportRow.SOS_REPORT_ID) ?? sosReportId,
        sosReference: toSafeString(reportRow.SOS_REFERENCE) ?? '',
        emergencyType: toSafeString(reportRow.EMERGENCY_TYPE),
        peopleCount: toSafeNumber(reportRow.PEOPLE_COUNT) ?? 1,
        reportStatusCode: toSafeString(reportRow.STATUS_CODE) ?? 'RECEIVED',
        reportedAt: toSafeTimestamp(reportRow.REPORTED_AT),
        receivedAt: toSafeTimestamp(reportRow.RECEIVED_AT),
        reportUpdatedAt: toSafeTimestamp(reportRow.UPDATED_AT),
        incidents,
        dispatches,
      });
    });
  }

  private async resolveReplayTrackingToken(
    connection: OracleConnection,
    report: SosReport,
    trackingProof: string | undefined,
  ): Promise<string | undefined> {
    if (!trackingProof) {
      return undefined;
    }
    const result = await connection.execute<OracleRow>(
      SOS_REPORT_TRACKING_BY_ID_SQL,
      { sosReportId: report.sosReportId },
      { outFormat: this.driver.OUT_FORMAT_OBJECT },
    );
    const row = firstRow(result);
    const storedProofHash = toSafeString(row?.CLAIM_PROOF_HASH);
    const storedTokenHash = toSafeString(row?.TRACKING_TOKEN_HASH);
    if (!sha256Matches(trackingProof, storedProofHash)) {
      return undefined;
    }

    const derivedToken = deriveTrackingToken(
      report.sosReportId,
      report.clientReportId,
    );
    return sha256Matches(derivedToken, storedTokenHash)
      ? derivedToken
      : undefined;
  }

  private async findByClientReportId(
    connection: OracleConnection,
    clientReportId: string,
  ): Promise<SosReport | null> {
    const result = await connection.execute<OracleRow>(
      SOS_REPORT_BY_CLIENT_SQL,
      { clientReportId },
      { outFormat: this.driver.OUT_FORMAT_OBJECT },
    );
    const row = firstRow(result);
    return row ? normalizeSosReport(row) : null;
  }

  private async findBySosReportId(
    connection: OracleConnection,
    sosReportId: number,
  ): Promise<SosReport | null> {
    const result = await connection.execute<OracleRow>(
      SOS_REPORT_BY_ID_SQL,
      { sosReportId },
      { outFormat: this.driver.OUT_FORMAT_OBJECT },
    );
    const row = firstRow(result);
    return row ? normalizeSosReport(row) : null;
  }

  private async findDeviceAndCitizen(
    connection: OracleConnection,
  ): Promise<{ deviceId: number; userId: number } | null> {
    const installationId =
      process.env.RESQCITY_SOS_DEVICE_INSTALLATION_ID ?? 'SIM-DEV-001';
    const result = await connection.execute<OracleRow>(
      DEVICE_AND_CITIZEN_SQL,
      { installationId },
      { outFormat: this.driver.OUT_FORMAT_OBJECT },
    );
    const row = firstRow(result);
    const deviceId = toSafeNumber(row?.DEVICE_ID);
    const userId = toSafeNumber(row?.USER_ID);
    return deviceId !== null && userId !== null ? { deviceId, userId } : null;
  }
}
