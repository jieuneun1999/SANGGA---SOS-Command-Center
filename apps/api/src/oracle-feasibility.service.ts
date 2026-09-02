import { randomUUID } from 'node:crypto';
import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';

export const ORACLE_DRIVER = Symbol('ORACLE_DRIVER');

export interface OracleConnection {
  close(): Promise<void>;
  commit(): Promise<void>;
  execute<T extends object>(
    sql: string,
    binds: Record<string, unknown> | readonly unknown[],
    options?: { outFormat?: number },
  ): Promise<OracleResult<T>>;
  rollback(): Promise<void>;
}

export interface OracleDriver {
  readonly OUT_FORMAT_OBJECT: number;
  getConnection(options: OracleConnectionOptions): Promise<OracleConnection>;
}

export interface OracleConnectionOptions {
  connectString: string;
  password: string;
  user: string;
}

export interface OracleResult<T extends object> {
  rowsAffected?: number;
  rows?: T[];
}

export interface OracleHealthResponse {
  database: 'oracle';
  dbName: string;
  driver: 'oracledb';
  mode: 'thin';
  serviceName: string;
  serverTime: string;
  status: 'ok';
}

export interface ReadWriteProbeResponse {
  deletedRows: number;
  probeId: string;
  probeValue: string;
  status: 'ok';
}

export interface SpatialProbeResponse {
  distance: number;
  from: { latitude: number; longitude: number };
  status: 'ok';
  to: { latitude: number; longitude: number };
  units: 'KM';
}

export interface VectorProbeResponse {
  dimensions: 3;
  distance: number;
  metric: 'COSINE';
  status: 'ok';
}

interface HealthRow {
  dbName: string;
  database: string;
  serverTime: Date | string;
  serviceName: string;
}

interface ReadWriteRow {
  probeId: string;
  probeValue: string;
}

interface SpatialRow {
  distanceKm: number;
}

interface VectorRow {
  dimensions: number;
  distance: number;
  metric: string;
}

export const ORACLE_HEALTH_SQL = `
SELECT 'ORACLE' AS "database",
       SYS_CONTEXT('USERENV', 'DB_NAME') AS "dbName",
       SYS_CONTEXT('USERENV', 'SERVICE_NAME') AS "serviceName",
       SYSTIMESTAMP AS "serverTime"
FROM DUAL`;

export const ORACLE_INSERT_SQL = `
INSERT INTO RESQCITY_M0_PROBE (PROBE_ID, PROBE_VALUE)
VALUES (:probeId, :probeValue)`;

export const ORACLE_READ_SQL = `
SELECT PROBE_ID AS "probeId", PROBE_VALUE AS "probeValue"
FROM RESQCITY_M0_PROBE
WHERE PROBE_ID = :probeId`;

export const ORACLE_DELETE_SQL = `
DELETE FROM RESQCITY_M0_PROBE
WHERE PROBE_ID = :probeId`;

export const ORACLE_SPATIAL_SQL = `
SELECT SDO_GEOM.SDO_DISTANCE(
         SDO_GEOMETRY(
           2001,
           4326,
           SDO_POINT_TYPE(:fromLongitude, :fromLatitude, NULL),
           NULL,
           NULL
         ),
         SDO_GEOMETRY(
           2001,
           4326,
           SDO_POINT_TYPE(:toLongitude, :toLatitude, NULL),
           NULL,
           NULL
         ),
         1,
         'unit=KM'
       ) AS "distanceKm"
FROM DUAL`;

export const ORACLE_VECTOR_SQL = `
SELECT VECTOR_DISTANCE(
         VECTOR(:firstVector, 3, FLOAT32),
         TO_VECTOR(:secondVector, 3, FLOAT32),
         COSINE
       ) AS "distance",
       VECTOR_DIMENSION_COUNT(VECTOR(:firstVector, 3, FLOAT32)) AS "dimensions",
       'COSINE' AS "metric"
FROM DUAL`;

@Injectable()
export class OracleService {
  constructor(@Inject(ORACLE_DRIVER) private readonly driver: OracleDriver) {}

  async getHealth(): Promise<OracleHealthResponse> {
    return this.withConnection(async (connection) => {
      const result = await connection.execute<HealthRow>(ORACLE_HEALTH_SQL, {}, {
        outFormat: this.driver.OUT_FORMAT_OBJECT,
      });
      const row = result.rows?.[0];

      if (!row) {
        throw new ServiceUnavailableException('Oracle health query returned no metadata');
      }

      return {
        database: 'oracle',
        dbName: row.dbName,
        driver: 'oracledb',
        mode: 'thin',
        serviceName: row.serviceName,
        serverTime: row.serverTime instanceof Date ? row.serverTime.toISOString() : String(row.serverTime),
        status: 'ok',
      };
    });
  }

  async runReadWriteProbe(): Promise<ReadWriteProbeResponse> {
    return this.withConnection(async (connection) => {
      const probeId = randomUUID();
      const probeValue = `m0-${probeId}`;

      try {
        const inserted = await connection.execute(ORACLE_INSERT_SQL, { probeId, probeValue });
        if (inserted.rowsAffected !== 1) {
          throw new ServiceUnavailableException('Oracle read-write probe inserted an unexpected row count');
        }

        const selected = await connection.execute<ReadWriteRow>(
          ORACLE_READ_SQL,
          { probeId },
          { outFormat: this.driver.OUT_FORMAT_OBJECT },
        );
        const row = selected.rows?.[0];
        if (!row || row.probeId !== probeId || typeof row.probeValue !== 'string') {
          throw new ServiceUnavailableException('Oracle read-write probe did not return the inserted row');
        }

        const deleted = await connection.execute(ORACLE_DELETE_SQL, { probeId });
        if (deleted.rowsAffected !== 1) {
          throw new ServiceUnavailableException('Oracle read-write probe deleted an unexpected row count');
        }

        await connection.commit();

        return {
          deletedRows: deleted.rowsAffected,
          probeId: row.probeId,
          probeValue: row.probeValue,
          status: 'ok',
        };
      } catch (error) {
        try {
          await connection.rollback();
        } catch {
          // Preserve the original probe failure while ensuring close() still runs.
        }
        throw error;
      }
    });
  }

  async runSpatialProbe(): Promise<SpatialProbeResponse> {
    return this.withConnection(async (connection) => {
      const result = await connection.execute<SpatialRow>(
        ORACLE_SPATIAL_SQL,
        {
          fromLatitude: 14.676,
          fromLongitude: 121.0437,
          toLatitude: 14.6507,
          toLongitude: 121.0494,
        },
        { outFormat: this.driver.OUT_FORMAT_OBJECT },
      );
      const distance = result.rows?.[0]?.distanceKm;

      if (typeof distance !== 'number' || !Number.isFinite(distance) || distance <= 0) {
        throw new ServiceUnavailableException('Oracle Spatial probe returned an invalid distance');
      }

      return {
        distance,
        from: { latitude: 14.676, longitude: 121.0437 },
        status: 'ok',
        to: { latitude: 14.6507, longitude: 121.0494 },
        units: 'KM',
      };
    });
  }

  async runVectorProbe(): Promise<VectorProbeResponse> {
    return this.withConnection(async (connection) => {
      const result = await connection.execute<VectorRow>(
        ORACLE_VECTOR_SQL,
        { firstVector: '[1, 0, 0]', secondVector: '[0, 1, 0]' },
        { outFormat: this.driver.OUT_FORMAT_OBJECT },
      );
      const row = result.rows?.[0];

      if (
        !row ||
        row.dimensions !== 3 ||
        row.metric !== 'COSINE' ||
        typeof row.distance !== 'number' ||
        !Number.isFinite(row.distance)
      ) {
        throw new ServiceUnavailableException('Oracle Vector probe returned invalid metadata');
      }

      return {
        dimensions: 3,
        distance: row.distance,
        metric: 'COSINE',
        status: 'ok',
      };
    });
  }

  private async withConnection<T>(operation: (connection: OracleConnection) => Promise<T>): Promise<T> {
    const options = getOracleConnectionOptions();
    let connection: OracleConnection | undefined;

    try {
      connection = await this.driver.getConnection(options);
      return await operation(connection);
    } finally {
      if (connection) {
        await connection.close();
      }
    }
  }
}

function getOracleConnectionOptions(): OracleConnectionOptions {
  const missing: string[] = [];
  const user = process.env.ORACLE_USER ?? '';
  const password = process.env.ORACLE_PASSWORD ?? '';
  const connectString = process.env.ORACLE_CONNECT_STRING ?? '';

  if (!user) missing.push('ORACLE_USER');
  if (process.env.ORACLE_PASSWORD === undefined) missing.push('ORACLE_PASSWORD');
  if (!connectString) missing.push('ORACLE_CONNECT_STRING');

  if (missing.length > 0) {
    throw new ServiceUnavailableException(
      `Oracle configuration is missing required environment variables: ${missing.join(', ')}`,
    );
  }

  return { connectString, password, user };
}
