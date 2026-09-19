import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import oracledb from 'oracledb';

import { toSafeNumber, toSafeString, toSafeTimestamp } from '../sos/oracle-normalization.js';
import { OraclePoolService } from '../oracle/oracle-pool.service.js';
import type {
  AssetCoordinates,
  AssetQuery,
  AssetReadConnection,
  AssetsRepository,
  EvacuationCenterAsset,
  HospitalAsset,
  ResponderAsset,
  ResponderCapability,
  TeamAsset,
  VehicleAsset,
} from './assets.types.js';

type Row = Record<string, unknown>;

const OUT_FORMAT_OBJECT = oracledb.OUT_FORMAT_OBJECT;

export const TEAM_LIST_SQL = `
SELECT t.TEAM_ID AS "teamId",
       t.TEAM_CODE AS "teamCode",
       t.TEAM_NAME AS "teamName",
       t.STATUS_CODE AS "statusCode",
       ts.LABEL AS "statusLabel",
       t.BASE_LATITUDE AS "baseLatitude",
       t.BASE_LONGITUDE AS "baseLongitude",
       (SELECT COUNT(*)
          FROM RESQCITY_APP.DISPATCHES d
         WHERE d.TEAM_ID = t.TEAM_ID
           AND d.STATUS_CODE IN ('RECOMMENDED', 'APPROVED', 'EN_ROUTE', 'ARRIVED')) AS "activeDispatchCount",
       (SELECT MIN(d.DISPATCH_ID)
          FROM RESQCITY_APP.DISPATCHES d
         WHERE d.TEAM_ID = t.TEAM_ID
           AND d.STATUS_CODE IN ('RECOMMENDED', 'APPROVED', 'EN_ROUTE', 'ARRIVED')) AS "activeDispatchId",
       (SELECT MIN(d.DISPATCH_REFERENCE)
          FROM RESQCITY_APP.DISPATCHES d
         WHERE d.TEAM_ID = t.TEAM_ID
           AND d.STATUS_CODE IN ('RECOMMENDED', 'APPROVED', 'EN_ROUTE', 'ARRIVED')) AS "activeDispatchReference",
       (SELECT COUNT(*)
          FROM RESQCITY_APP.RESPONDERS r
         WHERE r.TEAM_ID = t.TEAM_ID) AS "responderCount",
       (SELECT COUNT(*)
          FROM RESQCITY_APP.RESPONDERS r
         WHERE r.TEAM_ID = t.TEAM_ID
           AND r.STATUS_CODE = 'AVAILABLE') AS "availableResponderCount",
       (SELECT COUNT(*)
          FROM RESQCITY_APP.RESPONDER_CAPABILITIES c
          JOIN RESQCITY_APP.RESPONDERS r
            ON r.RESPONDER_ID = c.RESPONDER_ID
         WHERE r.TEAM_ID = t.TEAM_ID) AS "capabilityCount",
       (SELECT MIN(v.VEHICLE_ID)
          FROM RESQCITY_APP.VEHICLES v
         WHERE v.TEAM_ID = t.TEAM_ID
           AND v.STATUS_CODE IN ('ASSIGNED', 'EN_ROUTE')) AS "assignedVehicleId",
       (SELECT MIN(v.VEHICLE_CODE)
          FROM RESQCITY_APP.VEHICLES v
         WHERE v.TEAM_ID = t.TEAM_ID
           AND v.STATUS_CODE IN ('ASSIGNED', 'EN_ROUTE')) AS "assignedVehicleCode"
  FROM RESQCITY_APP.RESPONDER_TEAMS t
  JOIN RESQCITY_APP.TEAM_STATUSES ts
    ON ts.CODE = t.STATUS_CODE
 WHERE (:statusCode IS NULL OR t.STATUS_CODE = :statusCode)
   AND (:teamId IS NULL OR t.TEAM_ID = :teamId)
   AND (:availableOnly = 0 OR t.STATUS_CODE = 'ACTIVE')
 ORDER BY t.TEAM_ID`;

export const RESPONDER_LIST_SQL = `
SELECT r.RESPONDER_ID AS "responderId",
       r.RESPONDER_CODE AS "responderCode",
       r.DISPLAY_NAME AS "displayName",
       r.USER_ID AS "userId",
       r.TEAM_ID AS "teamId",
       t.TEAM_CODE AS "teamCode",
       t.TEAM_NAME AS "teamName",
       r.STATUS_CODE AS "statusCode",
       rs.LABEL AS "statusLabel",
       r.CONTACT_NUMBER AS "contactNumber",
       (SELECT MIN(d.DISPATCH_ID)
          FROM RESQCITY_APP.DISPATCHES d
         WHERE d.RESPONDER_ID = r.RESPONDER_ID
           AND d.STATUS_CODE IN ('RECOMMENDED', 'APPROVED', 'EN_ROUTE', 'ARRIVED')) AS "activeDispatchId",
       (SELECT MIN(d.DISPATCH_REFERENCE)
          FROM RESQCITY_APP.DISPATCHES d
         WHERE d.RESPONDER_ID = r.RESPONDER_ID
           AND d.STATUS_CODE IN ('RECOMMENDED', 'APPROVED', 'EN_ROUTE', 'ARRIVED')) AS "activeDispatchReference"
  FROM RESQCITY_APP.RESPONDERS r
  LEFT JOIN RESQCITY_APP.RESPONDER_TEAMS t
    ON t.TEAM_ID = r.TEAM_ID
  JOIN RESQCITY_APP.RESPONDER_STATUSES rs
    ON rs.CODE = r.STATUS_CODE
 WHERE (:statusCode IS NULL OR r.STATUS_CODE = :statusCode)
   AND (:teamId IS NULL OR r.TEAM_ID = :teamId)
   AND (:availableOnly = 0 OR r.STATUS_CODE = 'AVAILABLE')
   AND (:capabilityCode IS NULL OR EXISTS (
       SELECT 1
         FROM RESQCITY_APP.RESPONDER_CAPABILITIES fc
        WHERE fc.RESPONDER_ID = r.RESPONDER_ID
          AND fc.CAPABILITY_TYPE_CODE = :capabilityCode
   ))
 ORDER BY r.RESPONDER_ID`;

export const RESPONDER_CAPABILITIES_SQL = `
SELECT c.RESPONDER_ID AS "responderId",
       c.CAPABILITY_TYPE_CODE AS "capabilityCode",
       ct.LABEL AS "capabilityLabel",
       c.PROFICIENCY_LEVEL AS "proficiencyLevel",
       c.CERTIFIED_AT AS "certifiedAt",
       c.EXPIRES_AT AS "expiresAt"
  FROM RESQCITY_APP.RESPONDER_CAPABILITIES c
  JOIN RESQCITY_APP.RESPONDER_CAPABILITY_TYPES ct
    ON ct.CODE = c.CAPABILITY_TYPE_CODE
 ORDER BY c.RESPONDER_ID, c.CAPABILITY_TYPE_CODE`;

export const VEHICLE_LIST_SQL = `
SELECT v.VEHICLE_ID AS "vehicleId",
       v.VEHICLE_CODE AS "vehicleCode",
       v.VEHICLE_TYPE AS "vehicleType",
       v.PLATE_NUMBER AS "plateNumber",
       v.TEAM_ID AS "teamId",
       t.TEAM_CODE AS "teamCode",
       t.TEAM_NAME AS "teamName",
       v.STATUS_CODE AS "statusCode",
       vs.LABEL AS "statusLabel",
       v.CAPACITY AS "capacity",
       v.CURRENT_LATITUDE AS "currentLatitude",
       v.CURRENT_LONGITUDE AS "currentLongitude",
       (SELECT MIN(d.DISPATCH_ID)
          FROM RESQCITY_APP.DISPATCHES d
         WHERE d.VEHICLE_ID = v.VEHICLE_ID
           AND d.STATUS_CODE IN ('RECOMMENDED', 'APPROVED', 'EN_ROUTE', 'ARRIVED')) AS "activeDispatchId",
       (SELECT MIN(d.DISPATCH_REFERENCE)
          FROM RESQCITY_APP.DISPATCHES d
         WHERE d.VEHICLE_ID = v.VEHICLE_ID
           AND d.STATUS_CODE IN ('RECOMMENDED', 'APPROVED', 'EN_ROUTE', 'ARRIVED')) AS "activeDispatchReference"
  FROM RESQCITY_APP.VEHICLES v
  LEFT JOIN RESQCITY_APP.RESPONDER_TEAMS t
    ON t.TEAM_ID = v.TEAM_ID
  JOIN RESQCITY_APP.VEHICLE_STATUSES vs
    ON vs.CODE = v.STATUS_CODE
 WHERE (:statusCode IS NULL OR v.STATUS_CODE = :statusCode)
   AND (:teamId IS NULL OR v.TEAM_ID = :teamId)
   AND (:availableOnly = 0 OR v.STATUS_CODE = 'AVAILABLE')
 ORDER BY v.VEHICLE_ID`;

export const EVACUATION_CENTER_LIST_SQL = `
SELECT EVACUATION_CENTER_ID AS "evacuationCenterId",
       CENTER_CODE AS "centerCode",
       CENTER_NAME AS "centerName",
       STATUS_CODE AS "statusCode",
       STATUS_LABEL AS "statusLabel",
       CAPACITY AS "capacity",
       OCCUPIED_CAPACITY AS "occupiedCapacity",
       AVAILABLE_CAPACITY AS "availableCapacity",
       LATITUDE AS "latitude",
       LONGITUDE AS "longitude",
       ADDRESS_TEXT AS "addressText",
       CONTACT_NUMBER AS "contactNumber",
       BARANGAY_ID AS "barangayId",
       BARANGAY_DISPLAY_NAME AS "barangayDisplayName",
       DISTRICT_NO AS "districtNo",
       PUBLIC_SITE_ID AS "publicSiteId",
       OPERATIONAL_VALUES_SYNTHETIC AS "operationalValuesSynthetic"
  FROM RESQCITY_APP.V_EVACUATION_CAPACITY
 WHERE (:statusCode IS NULL OR STATUS_CODE = :statusCode)
 ORDER BY EVACUATION_CENTER_ID`;

export const HOSPITAL_LIST_SQL = `
SELECT HOSPITAL_ID AS "hospitalId",
       HOSPITAL_CODE AS "hospitalCode",
       HOSPITAL_NAME AS "hospitalName",
       OWNERSHIP_CODE AS "ownershipCode",
       ADDRESS_TEXT AS "addressText",
       BARANGAY_ID AS "barangayId",
       BARANGAY_DISPLAY_NAME AS "barangayDisplayName",
       DISTRICT_NO AS "districtNo",
       LATITUDE AS "latitude",
       LONGITUDE AS "longitude",
       CONTACT_TEXT AS "contactText",
       IS_ACTIVE AS "isActive"
  FROM RESQCITY_APP.V_HOSPITAL_DIRECTORY
 WHERE (:statusCode IS NULL OR CASE WHEN IS_ACTIVE = 'Y' THEN 'ACTIVE' ELSE 'INACTIVE' END = :statusCode)
 ORDER BY HOSPITAL_ID`;

function requiredNumber(value: unknown, label: string): number {
  const result = toSafeNumber(value);
  if (result === null || !Number.isSafeInteger(result) || result <= 0) {
    throw new ServiceUnavailableException(`Oracle returned an invalid ${label}`);
  }
  return result;
}

function requiredNonNegativeNumber(value: unknown, label: string): number {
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

function coordinates(latitude: unknown, longitude: unknown): AssetCoordinates {
  return { latitude: toSafeNumber(latitude), longitude: toSafeNumber(longitude) };
}

function filterValues(query: AssetQuery = {}): {
  availableOnly: number;
  capabilityCode: string | null;
  statusCode: string | null;
  teamId: number | null;
} {
  return {
    availableOnly: query.availableOnly ? 1 : 0,
    capabilityCode: query.capabilityCode ?? null,
    statusCode: query.statusCode ?? null,
    teamId: query.teamId ?? null,
  };
}

/**
 * Oracle's node driver binds arrays by position. These read queries repeat
 * filter placeholders (for the null check and the equality check), so the
 * value must be supplied once per placeholder occurrence.
 */
function teamBinds(query?: AssetQuery): unknown[] {
  const values = filterValues(query);
  return [values.statusCode, values.statusCode, values.teamId, values.teamId, values.availableOnly];
}

function responderBinds(query?: AssetQuery): unknown[] {
  const values = filterValues(query);
  return [
    values.statusCode,
    values.statusCode,
    values.teamId,
    values.teamId,
    values.availableOnly,
    values.capabilityCode,
    values.capabilityCode,
  ];
}

function vehicleBinds(query?: AssetQuery): unknown[] {
  const values = filterValues(query);
  return [values.statusCode, values.statusCode, values.teamId, values.teamId, values.availableOnly];
}

function mapTeam(row: Row): TeamAsset {
  return {
    teamId: requiredNumber(row.teamId, 'team id'),
    teamCode: requiredString(row.teamCode, 'team code'),
    teamName: requiredString(row.teamName, 'team name'),
    statusCode: requiredString(row.statusCode, 'team status'),
    statusLabel: toSafeString(row.statusLabel),
    baseLocation: coordinates(row.baseLatitude, row.baseLongitude),
    activeDispatchCount: requiredNonNegativeNumber(row.activeDispatchCount, 'active dispatch count'),
    activeDispatchId: toSafeNumber(row.activeDispatchId),
    activeDispatchReference: toSafeString(row.activeDispatchReference),
    responderCount: requiredNonNegativeNumber(row.responderCount, 'responder count'),
    availableResponderCount: requiredNonNegativeNumber(row.availableResponderCount, 'available responder count'),
    capabilityCount: requiredNonNegativeNumber(row.capabilityCount, 'capability count'),
    assignedVehicleId: toSafeNumber(row.assignedVehicleId),
    assignedVehicleCode: toSafeString(row.assignedVehicleCode),
  };
}

function mapResponder(row: Row, capabilities: ResponderCapability[]): ResponderAsset {
  return {
    responderId: requiredNumber(row.responderId, 'responder id'),
    responderCode: requiredString(row.responderCode, 'responder code'),
    displayName: requiredString(row.displayName, 'responder display name'),
    userId: toSafeNumber(row.userId),
    teamId: toSafeNumber(row.teamId),
    teamCode: toSafeString(row.teamCode),
    teamName: toSafeString(row.teamName),
    statusCode: requiredString(row.statusCode, 'responder status'),
    statusLabel: toSafeString(row.statusLabel),
    contactNumber: toSafeString(row.contactNumber),
    activeDispatchId: toSafeNumber(row.activeDispatchId),
    activeDispatchReference: toSafeString(row.activeDispatchReference),
    capabilities,
  };
}

function mapCapability(row: Row): ResponderCapability {
  return {
    capabilityCode: requiredString(row.capabilityCode, 'capability code'),
    capabilityLabel: toSafeString(row.capabilityLabel),
    proficiencyLevel: toSafeNumber(row.proficiencyLevel),
    certifiedAt: toSafeTimestamp(row.certifiedAt),
    expiresAt: toSafeTimestamp(row.expiresAt),
  };
}

function mapVehicle(row: Row): VehicleAsset {
  return {
    vehicleId: requiredNumber(row.vehicleId, 'vehicle id'),
    vehicleCode: requiredString(row.vehicleCode, 'vehicle code'),
    vehicleType: requiredString(row.vehicleType, 'vehicle type'),
    plateNumber: requiredString(row.plateNumber, 'vehicle plate number'),
    teamId: toSafeNumber(row.teamId),
    teamCode: toSafeString(row.teamCode),
    teamName: toSafeString(row.teamName),
    statusCode: requiredString(row.statusCode, 'vehicle status'),
    statusLabel: toSafeString(row.statusLabel),
    capacity: requiredNonNegativeNumber(row.capacity, 'vehicle capacity'),
    currentLocation: coordinates(row.currentLatitude, row.currentLongitude),
    activeDispatchId: toSafeNumber(row.activeDispatchId),
    activeDispatchReference: toSafeString(row.activeDispatchReference),
  };
}

function mapEvacuationCenter(row: Row): EvacuationCenterAsset {
  return {
    evacuationCenterId: requiredNumber(row.evacuationCenterId, 'evacuation center id'),
    centerCode: requiredString(row.centerCode, 'evacuation center code'),
    centerName: requiredString(row.centerName, 'evacuation center name'),
    statusCode: requiredString(row.statusCode, 'evacuation center status'),
    statusLabel: toSafeString(row.statusLabel),
    capacity: requiredNonNegativeNumber(row.capacity, 'evacuation center capacity'),
    occupiedCapacity: requiredNonNegativeNumber(row.occupiedCapacity, 'occupied capacity'),
    availableCapacity: requiredNonNegativeNumber(row.availableCapacity, 'available capacity'),
    location: coordinates(row.latitude, row.longitude),
    addressText: requiredString(row.addressText, 'evacuation center address'),
    contactNumber: toSafeString(row.contactNumber),
    barangayId: toSafeNumber(row.barangayId),
    barangayDisplayName: toSafeString(row.barangayDisplayName),
    districtNo: toSafeNumber(row.districtNo),
    publicSiteId: toSafeNumber(row.publicSiteId),
    operationalValuesSynthetic: toSafeString(row.operationalValuesSynthetic)?.toUpperCase() === 'Y',
  };
}

function mapHospital(row: Row): HospitalAsset {
  return {
    hospitalId: requiredNumber(row.hospitalId, 'hospital id'),
    hospitalCode: requiredString(row.hospitalCode, 'hospital code'),
    hospitalName: requiredString(row.hospitalName, 'hospital name'),
    ownershipCode: requiredString(row.ownershipCode, 'hospital ownership'),
    addressText: requiredString(row.addressText, 'hospital address'),
    barangayId: toSafeNumber(row.barangayId),
    barangayDisplayName: toSafeString(row.barangayDisplayName),
    districtNo: toSafeNumber(row.districtNo),
    location: coordinates(row.latitude, row.longitude),
    contactText: toSafeString(row.contactText),
    isActive: toSafeString(row.isActive)?.toUpperCase() === 'Y',
  };
}

@Injectable()
export class OracleAssetsRepository implements AssetsRepository {
  constructor(private readonly pool: OraclePoolService) {}

  listTeams(query?: AssetQuery): Promise<TeamAsset[]> {
    return this.withReadConnection(async (connection) => {
      const result = await connection.execute<Row>(TEAM_LIST_SQL, teamBinds(query), {
        outFormat: OUT_FORMAT_OBJECT,
      });
      return (result.rows ?? []).map(mapTeam);
    });
  }

  listResponders(query?: AssetQuery): Promise<ResponderAsset[]> {
    return this.withReadConnection(async (connection) => {
      const result = await connection.execute<Row>(RESPONDER_LIST_SQL, responderBinds(query), {
        outFormat: OUT_FORMAT_OBJECT,
      });
      const capabilityResult = await connection.execute<Row>(RESPONDER_CAPABILITIES_SQL, {}, {
        outFormat: OUT_FORMAT_OBJECT,
      });
      const capabilityMap = new Map<number, ResponderCapability[]>();
      for (const row of capabilityResult.rows ?? []) {
        const responderId = toSafeNumber(row.responderId);
        if (responderId === null) continue;
        const current = capabilityMap.get(responderId) ?? [];
        current.push(mapCapability(row));
        capabilityMap.set(responderId, current);
      }
      return (result.rows ?? []).map((row) => {
        const responderId = requiredNumber(row.responderId, 'responder id');
        return mapResponder(row, capabilityMap.get(responderId) ?? []);
      });
    });
  }

  listVehicles(query?: AssetQuery): Promise<VehicleAsset[]> {
    return this.withReadConnection(async (connection) => {
      const result = await connection.execute<Row>(VEHICLE_LIST_SQL, vehicleBinds(query), {
        outFormat: OUT_FORMAT_OBJECT,
      });
      return (result.rows ?? []).map(mapVehicle);
    });
  }

  listEvacuationCenters(query?: AssetQuery): Promise<EvacuationCenterAsset[]> {
    return this.withReadConnection(async (connection) => {
      const result = await connection.execute<Row>(
        EVACUATION_CENTER_LIST_SQL,
        [query?.statusCode ?? null, query?.statusCode ?? null],
        { outFormat: OUT_FORMAT_OBJECT },
      );
      return (result.rows ?? []).map(mapEvacuationCenter);
    });
  }

  listHospitals(query?: AssetQuery): Promise<HospitalAsset[]> {
    return this.withReadConnection(async (connection) => {
      const result = await connection.execute<Row>(
        HOSPITAL_LIST_SQL,
        [query?.statusCode ?? null, query?.statusCode ?? null],
        { outFormat: OUT_FORMAT_OBJECT },
      );
      return (result.rows ?? []).map(mapHospital);
    });
  }

  private async withReadConnection<T>(
    operation: (connection: AssetReadConnection) => Promise<T>,
  ): Promise<T> {
    const connection = await this.pool.getConnection();
    try {
      return await operation(connection);
    } finally {
      await connection.close();
    }
  }
}
