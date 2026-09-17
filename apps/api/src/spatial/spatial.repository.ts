import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import oracledb from 'oracledb';

import type { OracleConnection } from '../oracle-feasibility.service.js';
import { OraclePoolService } from '../oracle/oracle-pool.service.js';
import {
  toSafeNumber,
  toSafeString,
  toSafeTimestamp,
} from '../sos/oracle-normalization.js';
import type {
  BarangayResolution,
  GeoPointQuery,
  IncidentCandidateQuery,
  NearbyHospital,
  NearbyIncident,
  NearbyIncidentsQuery,
  NearbyReport,
  NearbyReportsQuery,
  SpatialRepository,
  SuitableEvacuationCenter,
  SuitableTeam,
} from './spatial.types.js';

type Row = Record<string, unknown>;

const OUT_FORMAT_OBJECT = oracledb.OUT_FORMAT_OBJECT;
const POINT_SQL = `MDSYS.SDO_GEOMETRY(
  2001,
  4326,
  MDSYS.SDO_POINT_TYPE(:longitude, :latitude, NULL),
  NULL,
  NULL
)`;

export const BOUNDARY_COUNT_SQL = `
SELECT COUNT(*) AS "boundaryCount"
  FROM RESQCITY_APP.BARANGAY_BOUNDARIES`;

export const RESOLVE_BARANGAY_SQL = `
SELECT /*+ INDEX(bb RQC_M7_BOUNDARY_GEOMETRY_SX) */
       b.BARANGAY_ID AS "barangayId",
       b.DISPLAY_NAME AS "barangayDisplayName",
       b.DISTRICT_NO AS "districtNo"
  FROM RESQCITY_APP.BARANGAY_BOUNDARIES bb
  JOIN RESQCITY_APP.BARANGAYS b
    ON b.BARANGAY_ID = bb.BARANGAY_ID
 WHERE MDSYS.SDO_RELATE(
         bb.GEOMETRY,
         ${POINT_SQL},
         'mask=CONTAINS+COVERS'
       ) = 'TRUE'
 ORDER BY b.BARANGAY_ID
 FETCH FIRST 1 ROW ONLY`;

export const NEARBY_REPORTS_SQL = `
SELECT /*+ INDEX(s RQC_M7_SOS_LOCATION_SX) */
       s.SOS_REPORT_ID AS "sosReportId",
       s.SOS_REFERENCE AS "sosReference",
       s.EMERGENCY_TYPE AS "emergencyType",
       s.STATUS_CODE AS "statusCode",
       s.REPORTED_AT AS "reportedAt",
       MDSYS.SDO_GEOM.SDO_DISTANCE(
         s.LOCATION,
         ${POINT_SQL},
         0.000001,
         'unit=M'
       ) AS "distanceMeters"
  FROM RESQCITY_APP.SOS_REPORTS s
 WHERE s.LOCATION IS NOT NULL
   AND MDSYS.SDO_WITHIN_DISTANCE(
         s.LOCATION,
         ${POINT_SQL},
         :distanceParams
       ) = 'TRUE'
   AND (:minutes IS NULL OR s.REPORTED_AT >= SYSTIMESTAMP - NUMTODSINTERVAL(:minutes, 'MINUTE'))
   AND (:emergencyType IS NULL OR s.EMERGENCY_TYPE = :emergencyType)
 ORDER BY "distanceMeters", s.REPORTED_AT DESC, s.SOS_REPORT_ID`;

export const NEARBY_INCIDENTS_SQL = `
SELECT /*+ INDEX(i RQC_M7_INCIDENTS_LOCATION_SX) */
       i.INCIDENT_ID AS "incidentId",
       i.INCIDENT_REFERENCE AS "incidentReference",
       i.STATUS_CODE AS "statusCode",
       i.PRIORITY_CODE AS "priorityCode",
       (SELECT COUNT(*)
         FROM RESQCITY_APP.INCIDENT_REPORT_LINKS ir
         WHERE ir.INCIDENT_ID = i.INCIDENT_ID) AS "linkedReportCount",
       MDSYS.SDO_GEOM.SDO_DISTANCE(
         i.LOCATION,
         ${POINT_SQL},
         0.000001,
         'unit=M'
       ) AS "distanceMeters"
  FROM RESQCITY_APP.INCIDENTS i
 WHERE i.LOCATION IS NOT NULL
   AND i.STATUS_CODE IN ('OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS')
   AND MDSYS.SDO_WITHIN_DISTANCE(
         i.LOCATION,
         ${POINT_SQL},
         :distanceParams
       ) = 'TRUE'
 ORDER BY "distanceMeters", i.INCIDENT_ID`;

export const INCIDENT_SPATIAL_SOURCE_SQL = `
SELECT CASE WHEN i.LOCATION IS NULL THEN 0 ELSE 1 END AS "hasLocation"
  FROM RESQCITY_APP.INCIDENTS i
 WHERE i.INCIDENT_ID = :incidentId`;

export const SUITABLE_TEAMS_SQL = `
SELECT *
  FROM (
    SELECT /*+ ORDERED INDEX(t RQC_M7_TEAMS_LOCATION_SX) */
           t.TEAM_ID AS "teamId",
           t.TEAM_CODE AS "teamCode",
           t.TEAM_NAME AS "teamName",
           t.STATUS_CODE AS "statusCode",
           MDSYS.SDO_NN_DISTANCE(1) AS "distanceMeters",
           (SELECT COUNT(*)
              FROM RESQCITY_APP.RESPONDERS r
             WHERE r.TEAM_ID = t.TEAM_ID
               AND r.STATUS_CODE = 'AVAILABLE') AS "availableResponderCount",
           :capabilityCode AS "capabilityCode"
      FROM RESQCITY_APP.INCIDENTS i
      JOIN RESQCITY_APP.RESPONDER_TEAMS t
        ON t.LOCATION IS NOT NULL
     WHERE i.INCIDENT_ID = :incidentId
       AND i.LOCATION IS NOT NULL
       AND t.STATUS_CODE = 'ACTIVE'
       AND NOT EXISTS (
         SELECT 1
           FROM RESQCITY_APP.DISPATCHES d
          WHERE d.TEAM_ID = t.TEAM_ID
            AND d.STATUS_CODE IN ('RECOMMENDED', 'APPROVED', 'EN_ROUTE', 'ARRIVED')
       )
       AND (
         :capabilityCode IS NULL
         OR EXISTS (
           SELECT 1
             FROM RESQCITY_APP.RESPONDERS r
             JOIN RESQCITY_APP.RESPONDER_CAPABILITIES rc
               ON rc.RESPONDER_ID = r.RESPONDER_ID
            WHERE r.TEAM_ID = t.TEAM_ID
              AND r.STATUS_CODE = 'AVAILABLE'
              AND rc.CAPABILITY_TYPE_CODE = :capabilityCode
              AND (rc.EXPIRES_AT IS NULL OR rc.EXPIRES_AT > SYSTIMESTAMP)
         )
       )
       AND MDSYS.SDO_NN(t.LOCATION, i.LOCATION, :nnParams, 1) = 'TRUE'
     ORDER BY MDSYS.SDO_NN_DISTANCE(1), t.TEAM_ID
  )
 WHERE ROWNUM <= :limit`;

export const HOSPITAL_CANDIDATES_SQL = `
SELECT *
  FROM (
    SELECT /*+ ORDERED INDEX(h RQC_M7_HOSPITALS_LOCATION_SX) */
           h.HOSPITAL_ID AS "hospitalId",
           h.HOSPITAL_CODE AS "hospitalCode",
           h.HOSPITAL_NAME AS "hospitalName",
           h.OWNERSHIP_CODE AS "ownershipCode",
           h.ADDRESS_TEXT AS "addressText",
           b.DISPLAY_NAME AS "barangayDisplayName",
           MDSYS.SDO_NN_DISTANCE(1) AS "distanceMeters"
      FROM RESQCITY_APP.INCIDENTS i
      JOIN RESQCITY_APP.HOSPITALS h
        ON h.LOCATION IS NOT NULL
      LEFT JOIN RESQCITY_APP.BARANGAYS b
        ON b.BARANGAY_ID = h.BARANGAY_ID
     WHERE i.INCIDENT_ID = :incidentId
       AND i.LOCATION IS NOT NULL
       AND h.IS_ACTIVE = 'Y'
       AND MDSYS.SDO_NN(h.LOCATION, i.LOCATION, :nnParams, 1) = 'TRUE'
     ORDER BY MDSYS.SDO_NN_DISTANCE(1), h.HOSPITAL_ID
  )
 WHERE ROWNUM <= :limit`;

export const SUITABLE_EVACUATION_SQL = `
SELECT *
  FROM (
    SELECT /*+ ORDERED INDEX(e RQC_M7_EVC_LOCATION_SX) */
           e.EVACUATION_CENTER_ID AS "evacuationCenterId",
           e.CENTER_CODE AS "centerCode",
           e.CENTER_NAME AS "centerName",
           e.STATUS_CODE AS "statusCode",
           e.CAPACITY AS "capacity",
           e.OCCUPIED_CAPACITY AS "occupiedCapacity",
           (e.CAPACITY - e.OCCUPIED_CAPACITY) AS "availableCapacity",
           e.ADDRESS_TEXT AS "addressText",
           b.DISPLAY_NAME AS "barangayDisplayName",
           e.OPERATIONAL_VALUES_SYNTHETIC AS "operationalValuesSynthetic",
           MDSYS.SDO_NN_DISTANCE(1) AS "distanceMeters"
      FROM RESQCITY_APP.INCIDENTS i
      JOIN RESQCITY_APP.EVACUATION_CENTERS e
        ON e.LOCATION IS NOT NULL
      LEFT JOIN RESQCITY_APP.BARANGAYS b
        ON b.BARANGAY_ID = e.BARANGAY_ID
     WHERE i.INCIDENT_ID = :incidentId
       AND i.LOCATION IS NOT NULL
       AND e.STATUS_CODE = 'OPEN'
       AND (e.CAPACITY - e.OCCUPIED_CAPACITY) >= NVL(:requiredCapacity, 0)
       AND MDSYS.SDO_NN(e.LOCATION, i.LOCATION, :nnParams, 1) = 'TRUE'
     ORDER BY MDSYS.SDO_NN_DISTANCE(1), e.EVACUATION_CENTER_ID
  )
 WHERE ROWNUM <= :limit`;

function requiredString(value: unknown, label: string): string {
  const result = toSafeString(value)?.trim();
  if (!result)
    throw new ServiceUnavailableException(
      `Oracle returned an invalid ${label}`,
    );
  return result;
}

function positiveNumber(value: unknown, label: string): number {
  const result = toSafeNumber(value);
  if (result === null || !Number.isFinite(result) || result < 0) {
    throw new ServiceUnavailableException(
      `Oracle returned an invalid ${label}`,
    );
  }
  return result;
}

function nonNegativeInteger(value: unknown, label: string): number {
  const result = toSafeNumber(value);
  if (result === null || !Number.isSafeInteger(result) || result < 0) {
    throw new ServiceUnavailableException(
      `Oracle returned an invalid ${label}`,
    );
  }
  return result;
}

function requiredTimestamp(value: unknown, label: string): string {
  const result = toSafeTimestamp(value);
  if (!result || !Number.isFinite(Date.parse(result)))
    throw new ServiceUnavailableException(
      `Oracle returned an invalid ${label}`,
    );
  return result;
}

function requiredBooleanFlag(value: unknown, label: string): boolean {
  const normalized = toSafeString(value)?.trim().toUpperCase();
  if (normalized === 'Y' || normalized === 'TRUE') return true;
  if (normalized === 'N' || normalized === 'FALSE') return false;
  throw new ServiceUnavailableException(`Oracle returned an invalid ${label}`);
}

function positiveId(value: unknown, label: string): number {
  const result = positiveNumber(value, label);
  if (!Number.isSafeInteger(result) || result <= 0) {
    throw new ServiceUnavailableException(
      `Oracle returned an invalid ${label}`,
    );
  }
  return result;
}

function nullableId(value: unknown): number | null {
  const result = toSafeNumber(value);
  return result !== null && Number.isSafeInteger(result) && result > 0
    ? result
    : null;
}

function distanceParams(radiusMeters: number): string {
  return `distance=${radiusMeters} unit=M`;
}

function nnParams(limit: number): string {
  return `sdo_batch_size=${Math.max(25, Math.min(250, limit * 10))} unit=M`;
}

@Injectable()
export class OracleSpatialRepository implements SpatialRepository {
  constructor(private readonly pool: OraclePoolService) {}

  resolveBarangay(query: GeoPointQuery): Promise<BarangayResolution> {
    return this.withConnection(async (connection) => {
      const countResult = await connection.execute<Row>(
        BOUNDARY_COUNT_SQL,
        {},
        {
          outFormat: OUT_FORMAT_OBJECT,
        },
      );
      if (
        positiveNumber(
          countResult.rows?.[0]?.boundaryCount,
          'boundary count',
        ) === 0
      ) {
        return this.noBarangay('NO_BOUNDARY_DATA');
      }
      const result = await connection.execute<Row>(
        RESOLVE_BARANGAY_SQL,
        { latitude: query.latitude, longitude: query.longitude },
        { outFormat: OUT_FORMAT_OBJECT },
      );
      const row = result.rows?.[0];
      return row
        ? {
            matchStatus: 'MATCH',
            barangayId: positiveId(row.barangayId, 'barangay id'),
            barangayDisplayName: requiredString(
              row.barangayDisplayName,
              'barangay name',
            ),
            districtNo: nullableId(row.districtNo),
          }
        : this.noBarangay('NO_MATCH');
    });
  }

  nearbyReports(query: NearbyReportsQuery): Promise<NearbyReport[]> {
    return this.withConnection(async (connection) => {
      const result = await connection.execute<Row>(
        NEARBY_REPORTS_SQL,
        {
          latitude: query.latitude,
          longitude: query.longitude,
          distanceParams: distanceParams(query.radiusMeters),
          minutes: query.minutes ?? null,
          emergencyType: query.emergencyType ?? null,
        },
        { outFormat: OUT_FORMAT_OBJECT },
      );
      return (result.rows ?? []).map((row) => ({
        sosReportId: positiveId(row.sosReportId, 'SOS report id'),
        sosReference: requiredString(row.sosReference, 'SOS reference'),
        emergencyType: requiredString(row.emergencyType, 'emergency type'),
        statusCode: requiredString(row.statusCode, 'SOS status'),
        reportedAt: requiredTimestamp(row.reportedAt, 'report time'),
        distanceMeters: positiveNumber(row.distanceMeters, 'report distance'),
      }));
    });
  }

  nearbyIncidents(query: NearbyIncidentsQuery): Promise<NearbyIncident[]> {
    return this.withConnection(async (connection) => {
      const result = await connection.execute<Row>(
        NEARBY_INCIDENTS_SQL,
        {
          latitude: query.latitude,
          longitude: query.longitude,
          distanceParams: distanceParams(query.radiusMeters),
        },
        { outFormat: OUT_FORMAT_OBJECT },
      );
      return (result.rows ?? []).map((row) => ({
        incidentId: positiveId(row.incidentId, 'incident id'),
        incidentReference: requiredString(
          row.incidentReference,
          'incident reference',
        ),
        statusCode: requiredString(row.statusCode, 'incident status'),
        priorityCode: requiredString(row.priorityCode, 'incident priority'),
        linkedReportCount: nonNegativeInteger(
          row.linkedReportCount,
          'linked report count',
        ),
        distanceMeters: positiveNumber(row.distanceMeters, 'incident distance'),
      }));
    });
  }

  suitableTeams(query: IncidentCandidateQuery): Promise<SuitableTeam[]> {
    return this.withIncidentConnection(query.incidentId, async (connection) => {
      const result = await connection.execute<Row>(
        SUITABLE_TEAMS_SQL,
        {
          incidentId: query.incidentId,
          capabilityCode: query.capabilityCode ?? null,
          nnParams: nnParams(query.limit),
          limit: query.limit,
        },
        { outFormat: OUT_FORMAT_OBJECT },
      );
      return (result.rows ?? []).map((row) => ({
        teamId: positiveId(row.teamId, 'team id'),
        teamCode: requiredString(row.teamCode, 'team code'),
        teamName: requiredString(row.teamName, 'team name'),
        statusCode: requiredString(row.statusCode, 'team status'),
        distanceMeters: positiveNumber(row.distanceMeters, 'team distance'),
        availableResponderCount: nonNegativeInteger(
          row.availableResponderCount,
          'available responder count',
        ),
        capabilityCode: toSafeString(row.capabilityCode),
      }));
    });
  }

  nearbyHospitals(query: IncidentCandidateQuery): Promise<NearbyHospital[]> {
    return this.withIncidentConnection(query.incidentId, async (connection) => {
      const result = await connection.execute<Row>(
        HOSPITAL_CANDIDATES_SQL,
        {
          incidentId: query.incidentId,
          nnParams: nnParams(query.limit),
          limit: query.limit,
        },
        { outFormat: OUT_FORMAT_OBJECT },
      );
      return (result.rows ?? []).map((row) => ({
        hospitalId: positiveId(row.hospitalId, 'hospital id'),
        hospitalCode: requiredString(row.hospitalCode, 'hospital code'),
        hospitalName: requiredString(row.hospitalName, 'hospital name'),
        ownershipCode: requiredString(row.ownershipCode, 'hospital ownership'),
        addressText: requiredString(row.addressText, 'hospital address'),
        barangayDisplayName: toSafeString(row.barangayDisplayName),
        distanceMeters: positiveNumber(row.distanceMeters, 'hospital distance'),
      }));
    });
  }

  suitableEvacuationCenters(
    query: IncidentCandidateQuery,
  ): Promise<SuitableEvacuationCenter[]> {
    return this.withIncidentConnection(query.incidentId, async (connection) => {
      const result = await connection.execute<Row>(
        SUITABLE_EVACUATION_SQL,
        {
          incidentId: query.incidentId,
          requiredCapacity: query.requiredCapacity ?? null,
          nnParams: nnParams(query.limit),
          limit: query.limit,
        },
        { outFormat: OUT_FORMAT_OBJECT },
      );
      return (result.rows ?? []).map((row) => ({
        evacuationCenterId: positiveId(
          row.evacuationCenterId,
          'evacuation center id',
        ),
        centerCode: requiredString(row.centerCode, 'evacuation center code'),
        centerName: requiredString(row.centerName, 'evacuation center name'),
        statusCode: requiredString(row.statusCode, 'evacuation center status'),
        capacity: nonNegativeInteger(row.capacity, 'evacuation capacity'),
        occupiedCapacity: nonNegativeInteger(
          row.occupiedCapacity,
          'evacuation occupancy',
        ),
        availableCapacity: nonNegativeInteger(
          row.availableCapacity,
          'available evacuation capacity',
        ),
        addressText: requiredString(row.addressText, 'evacuation address'),
        barangayDisplayName: toSafeString(row.barangayDisplayName),
        operationalValuesSynthetic: requiredBooleanFlag(
          row.operationalValuesSynthetic,
          'evacuation synthetic flag',
        ),
        distanceMeters: positiveNumber(
          row.distanceMeters,
          'evacuation distance',
        ),
      }));
    });
  }

  private noBarangay(
    matchStatus: 'NO_MATCH' | 'NO_BOUNDARY_DATA',
  ): BarangayResolution {
    return {
      matchStatus,
      barangayId: null,
      barangayDisplayName: null,
      districtNo: null,
    };
  }

  private async ensureIncidentLocation(
    connection: OracleConnection,
    incidentId: number,
  ): Promise<void> {
    const result = await connection.execute<Row>(
      INCIDENT_SPATIAL_SOURCE_SQL,
      { incidentId },
      { outFormat: OUT_FORMAT_OBJECT },
    );
    const row = result.rows?.[0];
    if (!row) throw new NotFoundException('Incident was not found');
    if (toSafeNumber(row.hasLocation) !== 1) {
      throw new UnprocessableEntityException(
        'Incident has no spatial location',
      );
    }
  }

  private withIncidentConnection<T>(
    incidentId: number,
    operation: (connection: OracleConnection) => Promise<T>,
  ): Promise<T> {
    return this.withConnection(async (connection) => {
      await this.ensureIncidentLocation(connection, incidentId);
      return operation(connection);
    });
  }

  private async withConnection<T>(
    operation: (connection: OracleConnection) => Promise<T>,
  ): Promise<T> {
    const connection = await this.pool.getConnection();
    try {
      return await operation(connection);
    } finally {
      try {
        await connection.close();
      } catch {
        // A release failure must not leak a driver diagnostic or replace the
        // result/error from the read operation.
      }
    }
  }
}
