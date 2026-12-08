import {
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import oracledb from 'oracledb';

import { OraclePoolService } from '../oracle/oracle-pool.service.js';
import { OracleTransactionService } from '../oracle/oracle-transaction.service.js';
import type { OracleConnection } from '../oracle-feasibility.service.js';
import {
  toSafeNumber,
  toSafeString,
  toSafeTimestamp,
} from '../sos/oracle-normalization.js';
import type {
  AdminAuditEntry,
  AdminAuditQuery,
  AdminRepository,
  AdminResourceRecord,
  AdminTeamRecord,
  AdminVehicleRecord,
  CreateResourceInput,
  CreateStaffPersistenceInput,
  CreateTeamInput,
  CreateVehicleInput,
  ResetStaffPasswordResult,
  StaffListQuery,
  StaffUser,
  UpdateResourceInput,
  UpdateStaffInput,
  UpdateStaffPersistenceResult,
  UpdateTeamInput,
  UpdateVehicleInput,
} from './admin.types.js';

type Row = Record<string, unknown>;
interface OracleInsertResult {
  outBinds?: Record<string, unknown>;
  rowsAffected?: number;
}

const OUT_FORMAT_OBJECT = oracledb.OUT_FORMAT_OBJECT;
const STAFF_ROLE_CODES = new Set(['ADMIN', 'OPERATOR']);

const STAFF_SELECT_COLUMNS = `
  USER_ID AS "userId",
  USERNAME AS "username",
  EMAIL AS "email",
  DISPLAY_NAME AS "displayName",
  ROLE_CODE AS "roleCode",
  STATUS_CODE AS "statusCode",
  TOKEN_VERSION AS "tokenVersion",
  LAST_LOGIN_AT AS "lastLoginAt",
  CREATED_AT AS "createdAt",
  UPDATED_AT AS "updatedAt"`;

export const LIST_STAFF_SQL = `
SELECT ${STAFF_SELECT_COLUMNS}
  FROM RESQCITY_APP.USERS
 WHERE ROLE_CODE IN ('ADMIN', 'OPERATOR')
   AND (:roleCode IS NULL OR ROLE_CODE = :roleCode)
   AND (:statusCode IS NULL OR STATUS_CODE = :statusCode)
   AND (
     :searchPattern IS NULL
     OR LOWER(USERNAME) LIKE :searchPattern ESCAPE '\\'
     OR LOWER(NVL(EMAIL, '')) LIKE :searchPattern ESCAPE '\\'
     OR LOWER(NVL(DISPLAY_NAME, '')) LIKE :searchPattern ESCAPE '\\'
   )
 ORDER BY USER_ID`;

export const STAFF_BY_ID_SQL = `
SELECT ${STAFF_SELECT_COLUMNS}
  FROM RESQCITY_APP.USERS
 WHERE USER_ID = :userId
   AND ROLE_CODE IN ('ADMIN', 'OPERATOR')`;

export const LOCK_STAFF_AND_ACTIVE_ADMINS_SQL = `
SELECT USER_ID AS "userId",
       USERNAME AS "username",
       EMAIL AS "email",
       DISPLAY_NAME AS "displayName",
       ROLE_CODE AS "roleCode",
       STATUS_CODE AS "statusCode",
       TOKEN_VERSION AS "tokenVersion"
  FROM RESQCITY_APP.USERS
 WHERE USER_ID = :userId
    OR (ROLE_CODE = 'ADMIN' AND STATUS_CODE = 'ACTIVE')
 ORDER BY USER_ID
   FOR UPDATE`;

export const LOCK_STAFF_FOR_UPDATE_SQL = `
SELECT ${STAFF_SELECT_COLUMNS}
  FROM RESQCITY_APP.USERS
 WHERE USER_ID = :userId
   FOR UPDATE`;

export const INSERT_STAFF_SQL = `
INSERT INTO RESQCITY_APP.USERS (
  USERNAME,
  EMAIL,
  DISPLAY_NAME,
  ROLE_CODE,
  STATUS_CODE,
  TOKEN_VERSION,
  PASSWORD_HASH,
  CREATED_AT,
  UPDATED_AT,
  CREATED_BY_USER_ID,
  UPDATED_BY_USER_ID
) VALUES (
  :username,
  :email,
  :displayName,
  :roleCode,
  :statusCode,
  1,
  :passwordHash,
  SYSTIMESTAMP,
  SYSTIMESTAMP,
  :actorUserId,
  :actorUserId
)
RETURNING USER_ID INTO :userId`;

export const UPDATE_STAFF_SQL = `
UPDATE RESQCITY_APP.USERS
   SET DISPLAY_NAME = :displayName,
       EMAIL = :email,
       ROLE_CODE = :roleCode,
       STATUS_CODE = :statusCode,
       TOKEN_VERSION = TOKEN_VERSION + :tokenBump,
       UPDATED_AT = SYSTIMESTAMP,
       UPDATED_BY_USER_ID = :actorUserId
 WHERE USER_ID = :userId`;

export const RESET_STAFF_PASSWORD_SQL = `
UPDATE RESQCITY_APP.USERS
   SET PASSWORD_HASH = :passwordHash,
       TOKEN_VERSION = TOKEN_VERSION + 1,
       UPDATED_AT = SYSTIMESTAMP,
       UPDATED_BY_USER_ID = :actorUserId
 WHERE USER_ID = :userId`;

export const LIST_ADMIN_AUDIT_SQL = `
SELECT a.AUDIT_ID AS "auditId",
       a.ENTITY_TYPE AS "entityType",
       a.ENTITY_ID AS "entityId",
       a.ACTION_TYPE AS "actionType",
       a.ACTOR_USER_ID AS "actorUserId",
       u.USERNAME AS "actorUsername",
       u.DISPLAY_NAME AS "actorDisplayName",
       a.OCCURRED_AT AS "occurredAt",
       a.CORRELATION_ID AS "correlationId",
       DBMS_LOB.SUBSTR(a.OLD_VALUES_JSON, 4000, 1) AS "oldValuesJson",
       DBMS_LOB.SUBSTR(a.NEW_VALUES_JSON, 4000, 1) AS "newValuesJson",
       DBMS_LOB.SUBSTR(a.METADATA_JSON, 4000, 1) AS "metadataJson"
  FROM RESQCITY_APP.AUDIT_LOG a
  LEFT JOIN RESQCITY_APP.USERS u
    ON u.USER_ID = a.ACTOR_USER_ID
 WHERE a.ENTITY_TYPE IN (
         'USER',
         'RESPONDER_TEAM',
         'VEHICLE',
         'RESOURCE',
         'RESOURCE_INVENTORY'
       )
   AND (:entityType IS NULL OR a.ENTITY_TYPE = :entityType)
   AND (:actionType IS NULL OR a.ACTION_TYPE = :actionType)
 ORDER BY a.OCCURRED_AT DESC, a.AUDIT_ID DESC
 FETCH FIRST :limit ROWS ONLY`;

export const TEAM_BY_ID_SQL = `
SELECT TEAM_ID AS "teamId",
       TEAM_CODE AS "teamCode",
       TEAM_NAME AS "teamName",
       STATUS_CODE AS "statusCode",
       BASE_LATITUDE AS "baseLatitude",
       BASE_LONGITUDE AS "baseLongitude",
       CREATED_AT AS "createdAt",
       UPDATED_AT AS "updatedAt"
  FROM RESQCITY_APP.RESPONDER_TEAMS
 WHERE TEAM_ID = :teamId`;

export const LOCK_TEAM_FOR_UPDATE_SQL = `${TEAM_BY_ID_SQL}
   FOR UPDATE`;

export const INSERT_TEAM_SQL = `
INSERT INTO RESQCITY_APP.RESPONDER_TEAMS (
  TEAM_CODE,
  TEAM_NAME,
  STATUS_CODE,
  BASE_LATITUDE,
  BASE_LONGITUDE,
  LOCATION,
  CREATED_AT,
  UPDATED_AT,
  CREATED_BY_USER_ID,
  UPDATED_BY_USER_ID
) VALUES (
  :teamCode,
  :teamName,
  :statusCode,
  :baseLatitude,
  :baseLongitude,
  CASE
    WHEN :baseLatitude IS NOT NULL AND :baseLongitude IS NOT NULL THEN
      MDSYS.SDO_GEOMETRY(
        2001,
        4326,
        MDSYS.SDO_POINT_TYPE(:baseLongitude, :baseLatitude, NULL),
        NULL,
        NULL
      )
    ELSE NULL
  END,
  SYSTIMESTAMP,
  SYSTIMESTAMP,
  :actorUserId,
  :actorUserId
)
RETURNING TEAM_ID INTO :teamId`;

export const UPDATE_TEAM_SQL = `
UPDATE RESQCITY_APP.RESPONDER_TEAMS
   SET TEAM_NAME = :teamName,
       STATUS_CODE = :statusCode,
       BASE_LATITUDE = :baseLatitude,
       BASE_LONGITUDE = :baseLongitude,
       LOCATION = CASE
         WHEN :baseLatitude IS NOT NULL AND :baseLongitude IS NOT NULL THEN
           MDSYS.SDO_GEOMETRY(
             2001,
             4326,
             MDSYS.SDO_POINT_TYPE(:baseLongitude, :baseLatitude, NULL),
             NULL,
             NULL
           )
         ELSE NULL
       END,
       UPDATED_AT = SYSTIMESTAMP,
       UPDATED_BY_USER_ID = :actorUserId
 WHERE TEAM_ID = :teamId`;

export const ACTIVE_TEAM_DISPATCH_COUNT_SQL = `
SELECT COUNT(*) AS "activeCount"
  FROM RESQCITY_APP.DISPATCHES
 WHERE TEAM_ID = :teamId
   AND STATUS_CODE IN ('RECOMMENDED', 'APPROVED', 'EN_ROUTE', 'ARRIVED')`;

export const VEHICLE_BY_ID_SQL = `
SELECT VEHICLE_ID AS "vehicleId",
       VEHICLE_CODE AS "vehicleCode",
       VEHICLE_TYPE AS "vehicleType",
       PLATE_NUMBER AS "plateNumber",
       TEAM_ID AS "teamId",
       STATUS_CODE AS "statusCode",
       CAPACITY AS "capacity",
       CURRENT_LATITUDE AS "currentLatitude",
       CURRENT_LONGITUDE AS "currentLongitude",
       CREATED_AT AS "createdAt",
       UPDATED_AT AS "updatedAt"
  FROM RESQCITY_APP.VEHICLES
 WHERE VEHICLE_ID = :vehicleId`;

export const LOCK_VEHICLE_FOR_UPDATE_SQL = `${VEHICLE_BY_ID_SQL}
   FOR UPDATE`;

export const INSERT_VEHICLE_SQL = `
INSERT INTO RESQCITY_APP.VEHICLES (
  VEHICLE_CODE,
  VEHICLE_TYPE,
  PLATE_NUMBER,
  TEAM_ID,
  STATUS_CODE,
  CAPACITY,
  CURRENT_LATITUDE,
  CURRENT_LONGITUDE,
  CREATED_AT,
  UPDATED_AT,
  CREATED_BY_USER_ID,
  UPDATED_BY_USER_ID
) VALUES (
  :vehicleCode,
  :vehicleType,
  :plateNumber,
  :teamId,
  :statusCode,
  :capacity,
  :currentLatitude,
  :currentLongitude,
  SYSTIMESTAMP,
  SYSTIMESTAMP,
  :actorUserId,
  :actorUserId
)
RETURNING VEHICLE_ID INTO :vehicleId`;

export const UPDATE_VEHICLE_SQL = `
UPDATE RESQCITY_APP.VEHICLES
   SET VEHICLE_TYPE = :vehicleType,
       PLATE_NUMBER = :plateNumber,
       TEAM_ID = :teamId,
       STATUS_CODE = :statusCode,
       CAPACITY = :capacity,
       CURRENT_LATITUDE = :currentLatitude,
       CURRENT_LONGITUDE = :currentLongitude,
       UPDATED_AT = SYSTIMESTAMP,
       UPDATED_BY_USER_ID = :actorUserId
 WHERE VEHICLE_ID = :vehicleId`;

export const ACTIVE_VEHICLE_DISPATCH_COUNT_SQL = `
SELECT COUNT(*) AS "activeCount"
  FROM RESQCITY_APP.DISPATCHES
 WHERE VEHICLE_ID = :vehicleId
   AND STATUS_CODE IN ('RECOMMENDED', 'APPROVED', 'EN_ROUTE', 'ARRIVED')`;

export const LIST_RESOURCES_SQL = `
SELECT RESOURCE_ID AS "resourceId",
       RESOURCE_CODE AS "resourceCode",
       RESOURCE_NAME AS "resourceName",
       CATEGORY_CODE AS "categoryCode",
       UNIT_OF_MEASURE AS "unitOfMeasure",
       MINIMUM_STOCK AS "minimumStock",
       IS_ACTIVE AS "isActive",
       CREATED_AT AS "createdAt",
       UPDATED_AT AS "updatedAt"
  FROM RESQCITY_APP.RESOURCES
 ORDER BY RESOURCE_ID`;

export const RESOURCE_BY_ID_SQL = `
SELECT RESOURCE_ID AS "resourceId",
       RESOURCE_CODE AS "resourceCode",
       RESOURCE_NAME AS "resourceName",
       CATEGORY_CODE AS "categoryCode",
       UNIT_OF_MEASURE AS "unitOfMeasure",
       MINIMUM_STOCK AS "minimumStock",
       IS_ACTIVE AS "isActive",
       CREATED_AT AS "createdAt",
       UPDATED_AT AS "updatedAt"
  FROM RESQCITY_APP.RESOURCES
 WHERE RESOURCE_ID = :resourceId`;

export const LOCK_RESOURCE_FOR_UPDATE_SQL = `${RESOURCE_BY_ID_SQL}
   FOR UPDATE`;

export const INSERT_RESOURCE_SQL = `
INSERT INTO RESQCITY_APP.RESOURCES (
  RESOURCE_CODE,
  RESOURCE_NAME,
  CATEGORY_CODE,
  UNIT_OF_MEASURE,
  MINIMUM_STOCK,
  IS_ACTIVE,
  CREATED_AT,
  UPDATED_AT,
  CREATED_BY_USER_ID,
  UPDATED_BY_USER_ID
) VALUES (
  :resourceCode,
  :resourceName,
  :categoryCode,
  :unitOfMeasure,
  :minimumStock,
  :isActive,
  SYSTIMESTAMP,
  SYSTIMESTAMP,
  :actorUserId,
  :actorUserId
)
RETURNING RESOURCE_ID INTO :resourceId`;

export const UPDATE_RESOURCE_SQL = `
UPDATE RESQCITY_APP.RESOURCES
   SET RESOURCE_NAME = :resourceName,
       CATEGORY_CODE = :categoryCode,
       UNIT_OF_MEASURE = :unitOfMeasure,
       MINIMUM_STOCK = :minimumStock,
       IS_ACTIVE = :isActive,
       UPDATED_AT = SYSTIMESTAMP,
       UPDATED_BY_USER_ID = :actorUserId
 WHERE RESOURCE_ID = :resourceId`;

export const RESERVED_RESOURCE_INVENTORY_COUNT_SQL = `
SELECT COUNT(*) AS "reservedCount"
  FROM RESQCITY_APP.RESOURCE_INVENTORY
 WHERE RESOURCE_ID = :resourceId
   AND QUANTITY_RESERVED > 0`;

export const AUDIT_EVENT_SQL = `
BEGIN
  RESQCITY_APP.PKG_AUDIT.LOG_EVENT(
    p_entity_type     => :entityType,
    p_entity_id       => :entityId,
    p_action_type     => :actionType,
    p_actor_user_id   => :actorUserId,
    p_correlation_id  => :correlationId,
    p_old_values_json => :oldValuesJson,
    p_new_values_json => :newValuesJson,
    p_metadata_json   => :metadataJson
  );
END;`;

function extractOutId(value: unknown, label: string): number {
  const scalar = Array.isArray(value) ? value[0] : value;
  const id = toSafeNumber(scalar);
  if (id === null || !Number.isSafeInteger(id) || id <= 0) {
    throw new ServiceUnavailableException(`Oracle returned an invalid ${label}`);
  }
  return id;
}

function isUniqueConstraintError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const candidate = error as { errorNum?: unknown; code?: unknown };
  const num = Number(candidate.errorNum ?? candidate.code);
  return num === 1;
}

function escapeLikePattern(search: string): string {
  return `%${search.toLowerCase().replace(/[\\%_]/g, '\\$&')}%`;
}

function mapStaffRow(row: Row): StaffUser {
  const userId = toSafeNumber(row.userId);
  const username = toSafeString(row.username);
  const roleCode = toSafeString(row.roleCode);
  const statusCode = toSafeString(row.statusCode);
  if (userId === null || !username || !roleCode || !statusCode) {
    throw new ServiceUnavailableException('Oracle returned an invalid staff row');
  }
  return {
    userId,
    username,
    email: toSafeString(row.email),
    displayName: toSafeString(row.displayName),
    roleCode,
    statusCode,
    tokenVersion: toSafeNumber(row.tokenVersion) ?? 1,
    lastLoginAt: toSafeTimestamp(row.lastLoginAt),
    createdAt: toSafeTimestamp(row.createdAt),
    updatedAt: toSafeTimestamp(row.updatedAt),
  };
}

function sanitizeJsonObject(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return null;
    }
    const clean: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(parsed)) {
      if (!/password|token|secret|credential|hash/i.test(key)) {
        clean[key] = entry;
      }
    }
    return clean;
  } catch {
    return null;
  }
}

function mapAuditRow(row: Row): AdminAuditEntry {
  const auditId = toSafeNumber(row.auditId);
  const entityType = toSafeString(row.entityType);
  const entityId = toSafeNumber(row.entityId);
  const actionType = toSafeString(row.actionType);
  if (auditId === null || !entityType || entityId === null || !actionType) {
    throw new ServiceUnavailableException('Oracle returned an invalid audit row');
  }
  return {
    auditId,
    entityType,
    entityId,
    actionType,
    actorUserId: toSafeNumber(row.actorUserId),
    actorUsername: toSafeString(row.actorUsername),
    actorDisplayName: toSafeString(row.actorDisplayName),
    occurredAt: toSafeTimestamp(row.occurredAt),
    correlationId: toSafeString(row.correlationId),
    oldValues: sanitizeJsonObject(toSafeString(row.oldValuesJson)),
    newValues: sanitizeJsonObject(toSafeString(row.newValuesJson)),
    metadata: sanitizeJsonObject(toSafeString(row.metadataJson)),
  };
}

function mapTeamRow(row: Row): AdminTeamRecord {
  const teamId = toSafeNumber(row.teamId);
  const teamCode = toSafeString(row.teamCode);
  const teamName = toSafeString(row.teamName);
  const statusCode = toSafeString(row.statusCode);
  if (teamId === null || !teamCode || !teamName || !statusCode) {
    throw new ServiceUnavailableException('Oracle returned an invalid team row');
  }
  return {
    teamId,
    teamCode,
    teamName,
    statusCode,
    baseLatitude: toSafeNumber(row.baseLatitude),
    baseLongitude: toSafeNumber(row.baseLongitude),
    createdAt: toSafeTimestamp(row.createdAt),
    updatedAt: toSafeTimestamp(row.updatedAt),
  };
}

function mapVehicleRow(row: Row): AdminVehicleRecord {
  const vehicleId = toSafeNumber(row.vehicleId);
  const vehicleCode = toSafeString(row.vehicleCode);
  const vehicleType = toSafeString(row.vehicleType);
  const plateNumber = toSafeString(row.plateNumber);
  const statusCode = toSafeString(row.statusCode);
  if (
    vehicleId === null ||
    !vehicleCode ||
    !vehicleType ||
    !plateNumber ||
    !statusCode
  ) {
    throw new ServiceUnavailableException(
      'Oracle returned an invalid vehicle row',
    );
  }
  return {
    vehicleId,
    vehicleCode,
    vehicleType,
    plateNumber,
    teamId: toSafeNumber(row.teamId),
    statusCode,
    capacity: toSafeNumber(row.capacity) ?? 0,
    currentLatitude: toSafeNumber(row.currentLatitude),
    currentLongitude: toSafeNumber(row.currentLongitude),
    createdAt: toSafeTimestamp(row.createdAt),
    updatedAt: toSafeTimestamp(row.updatedAt),
  };
}

function mapResourceRow(row: Row): AdminResourceRecord {
  const resourceId = toSafeNumber(row.resourceId);
  const resourceCode = toSafeString(row.resourceCode);
  const resourceName = toSafeString(row.resourceName);
  const categoryCode = toSafeString(row.categoryCode);
  const unitOfMeasure = toSafeString(row.unitOfMeasure);
  if (
    resourceId === null ||
    !resourceCode ||
    !resourceName ||
    !categoryCode ||
    !unitOfMeasure
  ) {
    throw new ServiceUnavailableException(
      'Oracle returned an invalid resource row',
    );
  }
  return {
    resourceId,
    resourceCode,
    resourceName,
    categoryCode,
    unitOfMeasure,
    minimumStock: toSafeNumber(row.minimumStock) ?? 0,
    isActive: toSafeString(row.isActive)?.toUpperCase() === 'Y',
    createdAt: toSafeTimestamp(row.createdAt),
    updatedAt: toSafeTimestamp(row.updatedAt),
  };
}

@Injectable()
export class OracleAdminRepository implements AdminRepository {
  constructor(
    private readonly pool: OraclePoolService,
    private readonly transactions: OracleTransactionService,
  ) {}

  async listStaff(query: StaffListQuery = {}): Promise<StaffUser[]> {
    return this.withReadConnection(async (connection) => {
      const result = await connection.execute<Row>(
        LIST_STAFF_SQL,
        {
          roleCode: query.role ?? null,
          statusCode: query.status ?? null,
          searchPattern: query.search ? escapeLikePattern(query.search) : null,
        },
        { outFormat: OUT_FORMAT_OBJECT },
      );
      return (result.rows ?? []).map(mapStaffRow);
    });
  }

  async findStaffById(userId: number): Promise<StaffUser | null> {
    return this.withReadConnection(async (connection) => {
      const result = await connection.execute<Row>(
        STAFF_BY_ID_SQL,
        { userId },
        { outFormat: OUT_FORMAT_OBJECT },
      );
      const row = result.rows?.[0];
      return row ? mapStaffRow(row) : null;
    });
  }

  createStaff(
    input: CreateStaffPersistenceInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<StaffUser> {
    return this.transactions.runInTransaction(
      { actorUserId, correlationId, module: 'admin', operation: 'create-staff' },
      async (connection) => {
        const duplicate = await connection.execute<Row>(
          `SELECT USER_ID AS "userId"
             FROM RESQCITY_APP.USERS
            WHERE USERNAME = :username
               OR (:email IS NOT NULL AND LOWER(EMAIL) = LOWER(:email))`,
          { username: input.username, email: input.email },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        if ((duplicate.rows ?? []).length > 0) {
          throw new ConflictException(
            'A user with that username or email already exists',
          );
        }

        let insertResult: OracleInsertResult;
        try {
          insertResult = (await connection.execute<Row>(INSERT_STAFF_SQL, {
            username: input.username,
            email: input.email,
            displayName: input.displayName,
            roleCode: input.roleCode,
            statusCode: input.statusCode,
            passwordHash: input.passwordHash,
            actorUserId,
            userId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          })) as OracleInsertResult;
        } catch (error) {
          if (isUniqueConstraintError(error)) {
            throw new ConflictException(
              'A user with that username or email already exists',
            );
          }
          throw error;
        }

        const userId = extractOutId(
          insertResult.outBinds?.userId,
          'created staff userId',
        );

        await this.writeAudit(connection, {
          entityType: 'USER',
          entityId: userId,
          actionType: 'CREATE_STAFF',
          actorUserId,
          correlationId,
          oldValues: null,
          newValues: {
            username: input.username,
            email: input.email,
            displayName: input.displayName,
            roleCode: input.roleCode,
            statusCode: input.statusCode,
          },
          metadata: { module: 'admin' },
        });

        const created = await this.readStaffRow(connection, userId);
        if (!created) {
          throw new ServiceUnavailableException(
            'Oracle did not return created staff record',
          );
        }
        return created;
      },
    );
  }

  updateStaff(
    userId: number,
    input: UpdateStaffInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<UpdateStaffPersistenceResult> {
    return this.transactions.runInTransaction(
      { actorUserId, correlationId, module: 'admin', operation: 'update-staff' },
      async (connection) => {
        const lockedResult = await connection.execute<Row>(
          LOCK_STAFF_AND_ACTIVE_ADMINS_SQL,
          { userId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        const lockedRows = lockedResult.rows ?? [];
        const targetRow = lockedRows.find(
          (row) => toSafeNumber(row.userId) === userId,
        );
        if (!targetRow) {
          throw new NotFoundException('Staff user was not found');
        }

        const target = mapStaffRow(targetRow);
        if (!STAFF_ROLE_CODES.has(target.roleCode.toUpperCase())) {
          throw new NotFoundException('Staff user was not found');
        }

        const nextRole = input.roleCode ?? target.roleCode;
        const nextStatus = input.statusCode ?? target.statusCode;
        const nextEmail =
          input.email !== undefined ? input.email : target.email;
        const nextDisplayName =
          input.displayName !== undefined
            ? input.displayName
            : target.displayName;

        const wasActiveAdmin =
          target.roleCode.toUpperCase() === 'ADMIN' &&
          target.statusCode.toUpperCase() === 'ACTIVE';
        const willBeActiveAdmin =
          nextRole.toUpperCase() === 'ADMIN' &&
          nextStatus.toUpperCase() === 'ACTIVE';

        if (wasActiveAdmin && !willBeActiveAdmin) {
          const activeAdminCount = lockedRows.filter(
            (row) =>
              toSafeString(row.roleCode)?.toUpperCase() === 'ADMIN' &&
              toSafeString(row.statusCode)?.toUpperCase() === 'ACTIVE',
          ).length;
          if (activeAdminCount <= 1) {
            throw new ConflictException(
              'Cannot disable or demote the last active administrator',
            );
          }
        }

        if (nextEmail !== null && nextEmail !== target.email) {
          const emailConflict = await connection.execute<Row>(
            `SELECT USER_ID AS "userId"
               FROM RESQCITY_APP.USERS
              WHERE USER_ID <> :userId
                AND LOWER(EMAIL) = LOWER(:email)`,
            { userId, email: nextEmail },
            { outFormat: OUT_FORMAT_OBJECT },
          );
          if ((emailConflict.rows ?? []).length > 0) {
            throw new ConflictException(
              'Email is already assigned to another user',
            );
          }
        }

        const disabled =
          target.statusCode.toUpperCase() === 'ACTIVE' &&
          nextStatus.toUpperCase() !== 'ACTIVE';
        const demoted =
          target.roleCode.toUpperCase() === 'ADMIN' &&
          nextRole.toUpperCase() !== 'ADMIN';
        const sessionRevoked =
          disabled || demoted || nextStatus.toUpperCase() !== 'ACTIVE';
        const tokenBump = sessionRevoked ? 1 : 0;

        try {
          await connection.execute(UPDATE_STAFF_SQL, {
            userId,
            displayName: nextDisplayName,
            email: nextEmail,
            roleCode: nextRole,
            statusCode: nextStatus,
            tokenBump,
            actorUserId,
          });
        } catch (error) {
          if (isUniqueConstraintError(error)) {
            throw new ConflictException(
              'Email is already assigned to another user',
            );
          }
          throw error;
        }

        await this.writeAudit(connection, {
          entityType: 'USER',
          entityId: userId,
          actionType: 'UPDATE_STAFF',
          actorUserId,
          correlationId,
          oldValues: {
            displayName: target.displayName,
            email: target.email,
            roleCode: target.roleCode,
            statusCode: target.statusCode,
          },
          newValues: {
            displayName: nextDisplayName,
            email: nextEmail,
            roleCode: nextRole,
            statusCode: nextStatus,
          },
          metadata: { module: 'admin', sessionRevoked },
        });

        const updated = await this.readStaffRow(connection, userId);
        if (!updated) {
          throw new ServiceUnavailableException(
            'Oracle did not return updated staff record',
          );
        }
        return { staff: updated, sessionRevoked };
      },
    );
  }

  resetStaffPassword(
    userId: number,
    passwordHash: string,
    actorUserId: number,
    correlationId: string,
  ): Promise<ResetStaffPasswordResult> {
    return this.transactions.runInTransaction(
      {
        actorUserId,
        correlationId,
        module: 'admin',
        operation: 'reset-staff-password',
      },
      async (connection) => {
        const existingResult = await connection.execute<Row>(
          LOCK_STAFF_FOR_UPDATE_SQL,
          { userId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        const row = existingResult.rows?.[0];
        if (!row) {
          throw new NotFoundException('Staff user was not found');
        }
        const target = mapStaffRow(row);
        if (!STAFF_ROLE_CODES.has(target.roleCode.toUpperCase())) {
          throw new NotFoundException('Staff user was not found');
        }

        await connection.execute(RESET_STAFF_PASSWORD_SQL, {
          userId,
          passwordHash,
          actorUserId,
        });

        const resetAt = new Date().toISOString();
        await this.writeAudit(connection, {
          entityType: 'USER',
          entityId: userId,
          actionType: 'RESET_PASSWORD',
          actorUserId,
          correlationId,
          oldValues: null,
          newValues: null,
          metadata: { resetAt },
        });

        return { userId, resetAt, status: 'ok' };
      },
    );
  }

  async listAudit(query: AdminAuditQuery = {}): Promise<AdminAuditEntry[]> {
    return this.withReadConnection(async (connection) => {
      const result = await connection.execute<Row>(
        LIST_ADMIN_AUDIT_SQL,
        {
          entityType: query.entityType ?? null,
          actionType: query.actionType ?? null,
          limit: query.limit ?? 50,
        },
        { outFormat: OUT_FORMAT_OBJECT },
      );
      return (result.rows ?? []).map(mapAuditRow);
    });
  }

  createTeam(
    input: CreateTeamInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<AdminTeamRecord> {
    return this.transactions.runInTransaction(
      { actorUserId, correlationId, module: 'admin', operation: 'create-team' },
      async (connection) => {
        const statusCode = input.statusCode ?? 'ACTIVE';
        const baseLatitude = input.baseLatitude ?? null;
        const baseLongitude = input.baseLongitude ?? null;
        let result: OracleInsertResult;
        try {
          result = (await connection.execute<Row>(INSERT_TEAM_SQL, {
            teamCode: input.teamCode,
            teamName: input.teamName,
            statusCode,
            baseLatitude,
            baseLongitude,
            actorUserId,
            teamId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          })) as OracleInsertResult;
        } catch (error) {
          if (isUniqueConstraintError(error)) {
            throw new ConflictException('Team code already exists');
          }
          throw error;
        }

        const teamId = extractOutId(
          result.outBinds?.teamId,
          'created teamId',
        );

        await this.writeAudit(connection, {
          entityType: 'RESPONDER_TEAM',
          entityId: teamId,
          actionType: 'CREATE_TEAM',
          actorUserId,
          correlationId,
          oldValues: null,
          newValues: {
            teamCode: input.teamCode,
            teamName: input.teamName,
            statusCode,
            baseLatitude,
            baseLongitude,
          },
          metadata: { module: 'admin' },
        });

        const created = await this.readTeamRow(connection, teamId);
        if (!created) {
          throw new ServiceUnavailableException(
            'Oracle did not return created team record',
          );
        }
        return created;
      },
    );
  }

  updateTeam(
    teamId: number,
    input: UpdateTeamInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<AdminTeamRecord> {
    return this.transactions.runInTransaction(
      { actorUserId, correlationId, module: 'admin', operation: 'update-team' },
      async (connection) => {
        const locked = await connection.execute<Row>(
          LOCK_TEAM_FOR_UPDATE_SQL,
          { teamId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        const existingRow = locked.rows?.[0];
        if (!existingRow) {
          throw new NotFoundException('Response team was not found');
        }
        const existing = mapTeamRow(existingRow);

        const activeResult = await connection.execute<Row>(
          ACTIVE_TEAM_DISPATCH_COUNT_SQL,
          { teamId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        const activeCount = toSafeNumber(activeResult.rows?.[0]?.activeCount) ?? 0;
        if (activeCount > 0) {
          throw new ConflictException(
            'Cannot modify or disable a team with active dispatches',
          );
        }

        const nextName = input.teamName ?? existing.teamName;
        const nextStatus = input.statusCode ?? existing.statusCode;
        const nextLat =
          input.baseLatitude !== undefined
            ? input.baseLatitude
            : existing.baseLatitude;
        const nextLng =
          input.baseLongitude !== undefined
            ? input.baseLongitude
            : existing.baseLongitude;

        await connection.execute(UPDATE_TEAM_SQL, {
          teamId,
          teamName: nextName,
          statusCode: nextStatus,
          baseLatitude: nextLat,
          baseLongitude: nextLng,
          actorUserId,
        });

        await this.writeAudit(connection, {
          entityType: 'RESPONDER_TEAM',
          entityId: teamId,
          actionType: 'UPDATE_TEAM',
          actorUserId,
          correlationId,
          oldValues: {
            teamName: existing.teamName,
            statusCode: existing.statusCode,
            baseLatitude: existing.baseLatitude,
            baseLongitude: existing.baseLongitude,
          },
          newValues: {
            teamName: nextName,
            statusCode: nextStatus,
            baseLatitude: nextLat,
            baseLongitude: nextLng,
          },
          metadata: { module: 'admin' },
        });

        const updated = await this.readTeamRow(connection, teamId);
        if (!updated) {
          throw new ServiceUnavailableException(
            'Oracle did not return updated team record',
          );
        }
        return updated;
      },
    );
  }

  createVehicle(
    input: CreateVehicleInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<AdminVehicleRecord> {
    return this.transactions.runInTransaction(
      {
        actorUserId,
        correlationId,
        module: 'admin',
        operation: 'create-vehicle',
      },
      async (connection) => {
        const teamId = input.teamId ?? null;
        if (teamId !== null) {
          await this.requireTeamExists(connection, teamId);
        }
        const statusCode = input.statusCode ?? 'AVAILABLE';
        const capacity = input.capacity ?? 0;
        const currentLatitude = input.currentLatitude ?? null;
        const currentLongitude = input.currentLongitude ?? null;

        let result: OracleInsertResult;
        try {
          result = (await connection.execute<Row>(INSERT_VEHICLE_SQL, {
            vehicleCode: input.vehicleCode,
            vehicleType: input.vehicleType,
            plateNumber: input.plateNumber,
            teamId,
            statusCode,
            capacity,
            currentLatitude,
            currentLongitude,
            actorUserId,
            vehicleId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          })) as OracleInsertResult;
        } catch (error) {
          if (isUniqueConstraintError(error)) {
            throw new ConflictException(
              'Vehicle code or plate number already exists',
            );
          }
          throw error;
        }

        const vehicleId = extractOutId(
          result.outBinds?.vehicleId,
          'created vehicleId',
        );

        await this.writeAudit(connection, {
          entityType: 'VEHICLE',
          entityId: vehicleId,
          actionType: 'CREATE_VEHICLE',
          actorUserId,
          correlationId,
          oldValues: null,
          newValues: {
            vehicleCode: input.vehicleCode,
            vehicleType: input.vehicleType,
            plateNumber: input.plateNumber,
            teamId,
            statusCode,
            capacity,
          },
          metadata: { module: 'admin' },
        });

        const created = await this.readVehicleRow(connection, vehicleId);
        if (!created) {
          throw new ServiceUnavailableException(
            'Oracle did not return created vehicle record',
          );
        }
        return created;
      },
    );
  }

  updateVehicle(
    vehicleId: number,
    input: UpdateVehicleInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<AdminVehicleRecord> {
    return this.transactions.runInTransaction(
      {
        actorUserId,
        correlationId,
        module: 'admin',
        operation: 'update-vehicle',
      },
      async (connection) => {
        const locked = await connection.execute<Row>(
          LOCK_VEHICLE_FOR_UPDATE_SQL,
          { vehicleId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        const existingRow = locked.rows?.[0];
        if (!existingRow) {
          throw new NotFoundException('Vehicle was not found');
        }
        const existing = mapVehicleRow(existingRow);

        const activeResult = await connection.execute<Row>(
          ACTIVE_VEHICLE_DISPATCH_COUNT_SQL,
          { vehicleId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        const activeCount = toSafeNumber(activeResult.rows?.[0]?.activeCount) ?? 0;
        if (activeCount > 0) {
          throw new ConflictException(
            'Cannot modify or disable a vehicle with active dispatches',
          );
        }

        const nextTeamId =
          input.teamId !== undefined ? input.teamId : existing.teamId;
        if (nextTeamId !== null && nextTeamId !== existing.teamId) {
          await this.requireTeamExists(connection, nextTeamId);
        }

        const nextType = input.vehicleType ?? existing.vehicleType;
        const nextPlate = input.plateNumber ?? existing.plateNumber;
        const nextStatus = input.statusCode ?? existing.statusCode;
        const nextCapacity = input.capacity ?? existing.capacity;
        const nextLat =
          input.currentLatitude !== undefined
            ? input.currentLatitude
            : existing.currentLatitude;
        const nextLng =
          input.currentLongitude !== undefined
            ? input.currentLongitude
            : existing.currentLongitude;

        try {
          await connection.execute(UPDATE_VEHICLE_SQL, {
            vehicleId,
            vehicleType: nextType,
            plateNumber: nextPlate,
            teamId: nextTeamId,
            statusCode: nextStatus,
            capacity: nextCapacity,
            currentLatitude: nextLat,
            currentLongitude: nextLng,
            actorUserId,
          });
        } catch (error) {
          if (isUniqueConstraintError(error)) {
            throw new ConflictException('Vehicle plate number already exists');
          }
          throw error;
        }

        await this.writeAudit(connection, {
          entityType: 'VEHICLE',
          entityId: vehicleId,
          actionType: 'UPDATE_VEHICLE',
          actorUserId,
          correlationId,
          oldValues: {
            vehicleType: existing.vehicleType,
            plateNumber: existing.plateNumber,
            teamId: existing.teamId,
            statusCode: existing.statusCode,
            capacity: existing.capacity,
          },
          newValues: {
            vehicleType: nextType,
            plateNumber: nextPlate,
            teamId: nextTeamId,
            statusCode: nextStatus,
            capacity: nextCapacity,
          },
          metadata: { module: 'admin' },
        });

        const updated = await this.readVehicleRow(connection, vehicleId);
        if (!updated) {
          throw new ServiceUnavailableException(
            'Oracle did not return updated vehicle record',
          );
        }
        return updated;
      },
    );
  }

  async listResources(): Promise<AdminResourceRecord[]> {
    return this.withReadConnection(async (connection) => {
      const result = await connection.execute<Row>(
        LIST_RESOURCES_SQL,
        {},
        { outFormat: OUT_FORMAT_OBJECT },
      );
      return (result.rows ?? []).map(mapResourceRow);
    });
  }

  createResource(
    input: CreateResourceInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<AdminResourceRecord> {
    return this.transactions.runInTransaction(
      {
        actorUserId,
        correlationId,
        module: 'admin',
        operation: 'create-resource',
      },
      async (connection) => {
        const minimumStock = input.minimumStock ?? 0;
        const isActiveChar = (input.isActive ?? true) ? 'Y' : 'N';
        let result: OracleInsertResult;
        try {
          result = (await connection.execute<Row>(INSERT_RESOURCE_SQL, {
            resourceCode: input.resourceCode,
            resourceName: input.resourceName,
            categoryCode: input.categoryCode,
            unitOfMeasure: input.unitOfMeasure,
            minimumStock,
            isActive: isActiveChar,
            actorUserId,
            resourceId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          })) as OracleInsertResult;
        } catch (error) {
          if (isUniqueConstraintError(error)) {
            throw new ConflictException('Resource code already exists');
          }
          throw error;
        }

        const resourceId = extractOutId(
          result.outBinds?.resourceId,
          'created resourceId',
        );

        await this.writeAudit(connection, {
          entityType: 'RESOURCE',
          entityId: resourceId,
          actionType: 'CREATE_RESOURCE',
          actorUserId,
          correlationId,
          oldValues: null,
          newValues: {
            resourceCode: input.resourceCode,
            resourceName: input.resourceName,
            categoryCode: input.categoryCode,
            unitOfMeasure: input.unitOfMeasure,
            minimumStock,
            isActive: isActiveChar === 'Y',
          },
          metadata: { module: 'admin' },
        });

        const created = await this.readResourceRow(connection, resourceId);
        if (!created) {
          throw new ServiceUnavailableException(
            'Oracle did not return created resource record',
          );
        }
        return created;
      },
    );
  }

  updateResource(
    resourceId: number,
    input: UpdateResourceInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<AdminResourceRecord> {
    return this.transactions.runInTransaction(
      {
        actorUserId,
        correlationId,
        module: 'admin',
        operation: 'update-resource',
      },
      async (connection) => {
        const locked = await connection.execute<Row>(
          LOCK_RESOURCE_FOR_UPDATE_SQL,
          { resourceId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        const existingRow = locked.rows?.[0];
        if (!existingRow) {
          throw new NotFoundException('Resource was not found');
        }
        const existing = mapResourceRow(existingRow);

        const nextIsActive =
          input.isActive !== undefined ? input.isActive : existing.isActive;
        if (existing.isActive && !nextIsActive) {
          const reservedResult = await connection.execute<Row>(
            RESERVED_RESOURCE_INVENTORY_COUNT_SQL,
            { resourceId },
            { outFormat: OUT_FORMAT_OBJECT },
          );
          const reservedCount =
            toSafeNumber(reservedResult.rows?.[0]?.reservedCount) ?? 0;
          if (reservedCount > 0) {
            throw new ConflictException(
              'Cannot deactivate a resource with active reserved inventory',
            );
          }
        }

        const nextName = input.resourceName ?? existing.resourceName;
        const nextCategory = input.categoryCode ?? existing.categoryCode;
        const nextUnit = input.unitOfMeasure ?? existing.unitOfMeasure;
        const nextMinimum = input.minimumStock ?? existing.minimumStock;

        await connection.execute(UPDATE_RESOURCE_SQL, {
          resourceId,
          resourceName: nextName,
          categoryCode: nextCategory,
          unitOfMeasure: nextUnit,
          minimumStock: nextMinimum,
          isActive: nextIsActive ? 'Y' : 'N',
          actorUserId,
        });

        await this.writeAudit(connection, {
          entityType: 'RESOURCE',
          entityId: resourceId,
          actionType: 'UPDATE_RESOURCE',
          actorUserId,
          correlationId,
          oldValues: {
            resourceName: existing.resourceName,
            categoryCode: existing.categoryCode,
            unitOfMeasure: existing.unitOfMeasure,
            minimumStock: existing.minimumStock,
            isActive: existing.isActive,
          },
          newValues: {
            resourceName: nextName,
            categoryCode: nextCategory,
            unitOfMeasure: nextUnit,
            minimumStock: nextMinimum,
            isActive: nextIsActive,
          },
          metadata: { module: 'admin' },
        });

        const updated = await this.readResourceRow(connection, resourceId);
        if (!updated) {
          throw new ServiceUnavailableException(
            'Oracle did not return updated resource record',
          );
        }
        return updated;
      },
    );
  }

  private async requireTeamExists(
    connection: OracleConnection,
    teamId: number,
  ): Promise<void> {
    const result = await connection.execute<Row>(
      `SELECT TEAM_ID AS "teamId"
         FROM RESQCITY_APP.RESPONDER_TEAMS
        WHERE TEAM_ID = :teamId`,
      { teamId },
      { outFormat: OUT_FORMAT_OBJECT },
    );
    if ((result.rows ?? []).length !== 1) {
      throw new NotFoundException('Assigned response team was not found');
    }
  }

  private async readStaffRow(
    connection: OracleConnection,
    userId: number,
  ): Promise<StaffUser | null> {
    const result = await connection.execute<Row>(
      STAFF_BY_ID_SQL,
      { userId },
      { outFormat: OUT_FORMAT_OBJECT },
    );
    const row = result.rows?.[0];
    return row ? mapStaffRow(row) : null;
  }

  private async readTeamRow(
    connection: OracleConnection,
    teamId: number,
  ): Promise<AdminTeamRecord | null> {
    const result = await connection.execute<Row>(
      TEAM_BY_ID_SQL,
      { teamId },
      { outFormat: OUT_FORMAT_OBJECT },
    );
    const row = result.rows?.[0];
    return row ? mapTeamRow(row) : null;
  }

  private async readVehicleRow(
    connection: OracleConnection,
    vehicleId: number,
  ): Promise<AdminVehicleRecord | null> {
    const result = await connection.execute<Row>(
      VEHICLE_BY_ID_SQL,
      { vehicleId },
      { outFormat: OUT_FORMAT_OBJECT },
    );
    const row = result.rows?.[0];
    return row ? mapVehicleRow(row) : null;
  }

  private async readResourceRow(
    connection: OracleConnection,
    resourceId: number,
  ): Promise<AdminResourceRecord | null> {
    const result = await connection.execute<Row>(
      RESOURCE_BY_ID_SQL,
      { resourceId },
      { outFormat: OUT_FORMAT_OBJECT },
    );
    const row = result.rows?.[0];
    return row ? mapResourceRow(row) : null;
  }

  private async writeAudit(
    connection: OracleConnection,
    entry: {
      entityType: string;
      entityId: number;
      actionType: string;
      actorUserId: number;
      correlationId: string;
      oldValues: Record<string, unknown> | null;
      newValues: Record<string, unknown> | null;
      metadata: Record<string, unknown> | null;
    },
  ): Promise<void> {
    await connection.execute(AUDIT_EVENT_SQL, {
      entityType: entry.entityType,
      entityId: entry.entityId,
      actionType: entry.actionType,
      actorUserId: entry.actorUserId,
      correlationId: entry.correlationId,
      oldValuesJson: entry.oldValues ? JSON.stringify(entry.oldValues) : null,
      newValuesJson: entry.newValues ? JSON.stringify(entry.newValues) : null,
      metadataJson: entry.metadata ? JSON.stringify(entry.metadata) : null,
    });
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
