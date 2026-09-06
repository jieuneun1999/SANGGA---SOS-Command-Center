import { randomUUID } from 'node:crypto';

import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import oracledb from 'oracledb';

import {
  ORACLE_DRIVER,
  type OracleConnection,
  type OracleConnectionOptions,
  type OracleDriver,
  type OracleResult,
} from '../oracle-feasibility.service.js';
import type { SosPayload } from './sos.contract.js';
import {
  toSafeNumber,
  toSafeString,
  toSafeTimestamp,
} from './oracle-normalization.js';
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

const OPERATOR_SQL = `
SELECT USER_ID
  FROM RESQCITY_APP.USERS
 WHERE USERNAME = :username
   AND STATUS_CODE = 'ACTIVE'`;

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
        await connection.commit();
        return { report: existing, created: false };
      }

      const device = await this.findDeviceAndCitizen(connection);
      if (!device) {
        throw new ServiceUnavailableException(
          'Configured SOS device is unavailable',
        );
      }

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
          correlationId: randomUUID(),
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

      await connection.commit();
      return { report, created: true };
    });
  }

  async markVerified(sosReportId: number, actorUserId = 0): Promise<SosReport> {
    return withOracleConnection(this.driver, async (connection) => {
      const resolvedActor =
        Number.isSafeInteger(actorUserId) && actorUserId > 0
          ? actorUserId
          : await this.findDefaultOperator(connection);
      if (resolvedActor === null) {
        throw new ServiceUnavailableException(
          'Configured SOS operator is unavailable',
        );
      }

      await connection.execute(MARK_SOS_VERIFIED_SQL, {
        sosReportId,
        actorUserId: resolvedActor,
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

  private async findDefaultOperator(
    connection: OracleConnection,
  ): Promise<number | null> {
    const username = process.env.RESQCITY_SOS_OPERATOR_USERNAME ?? 'SIM-OP-01';
    const result = await connection.execute<OracleRow>(
      OPERATOR_SQL,
      { username },
      { outFormat: this.driver.OUT_FORMAT_OBJECT },
    );
    return toSafeNumber(firstRow(result)?.USER_ID);
  }
}
