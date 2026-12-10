import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import oracledb from 'oracledb';

import { OperatorFacingConflictException } from '../common/operator-facing-conflict.exception.js';
import { OraclePoolService } from '../oracle/oracle-pool.service.js';
import { OracleTransactionService } from '../oracle/oracle-transaction.service.js';
import type { OracleConnection } from '../oracle-feasibility.service.js';
import { toSafeNumber, toSafeString, toSafeTimestamp } from '../sos/oracle-normalization.js';
import type {
  AssignCapabilityInput,
  CreateHoldingInput,
  CreateResponderInput,
  UpdateResponderInput,
} from './admin-master.contract.js';

type Row = Record<string, unknown>;
const OBJ = { outFormat: oracledb.OUT_FORMAT_OBJECT };
const BACKUP_SECRET_COLUMN = /PASSWORD|HASH|TOKEN|SECRET|SALT|API_KEY|CREDENTIAL/;
const BACKUP_SKIPPED_TYPE = /LOB|RAW|VECTOR|SDO_|XMLTYPE|BFILE|JSON|INTERVAL/;
const ACTIVE_DISPATCH_STATUSES = `('RECOMMENDED', 'APPROVED', 'EN_ROUTE', 'ARRIVED')`;
const DISPATCH_DRIVEN_RESPONDER_STATUSES = new Set(['ASSIGNED', 'EN_ROUTE', 'ON_SCENE']);

export interface ReferenceOption {
  code: string;
  label: string;
}

export interface AdminReferenceData {
  capabilityTypes: ReferenceOption[];
  responderStatuses: ReferenceOption[];
  vehicleTypes: string[];
  unitsOfMeasure: string[];
  evacuationCenters: { evacuationCenterId: number; centerCode: string; centerName: string }[];
}

export interface ResponderCapability {
  capabilityCode: string;
  capabilityLabel: string;
  proficiencyLevel: number | null;
  certifiedAt: string | null;
  expiresAt: string | null;
  expired: boolean;
}

export interface AdminResponderRecord {
  responderId: number;
  responderCode: string;
  displayName: string;
  teamId: number | null;
  teamCode: string | null;
  teamName: string | null;
  statusCode: string;
  contactNumber: string | null;
  activeDispatchCount: number;
  dispatchHistoryCount: number;
  capabilities: ResponderCapability[];
  updatedAt: string | null;
}

export interface DeleteResult {
  entityType: string;
  entityId: number;
  label: string;
  deleted: true;
}

export const COMMON_UNITS_OF_MEASURE = ['PIECE', 'UNIT', 'KIT', 'PACK', 'SET', 'BOX', 'LITER', 'KILOGRAM', 'BOTTLE', 'SACK'];

const LIST_RESPONDERS_SQL = `
SELECT r.RESPONDER_ID AS "responderId",
       r.RESPONDER_CODE AS "responderCode",
       r.DISPLAY_NAME AS "displayName",
       r.TEAM_ID AS "teamId",
       t.TEAM_CODE AS "teamCode",
       t.TEAM_NAME AS "teamName",
       r.STATUS_CODE AS "statusCode",
       r.CONTACT_NUMBER AS "contactNumber",
       r.UPDATED_AT AS "updatedAt",
       (SELECT COUNT(*) FROM RESQCITY_APP.DISPATCHES d
         WHERE d.RESPONDER_ID = r.RESPONDER_ID
           AND d.STATUS_CODE IN ${ACTIVE_DISPATCH_STATUSES}) AS "activeDispatchCount",
       (SELECT COUNT(*) FROM RESQCITY_APP.DISPATCHES d
         WHERE d.RESPONDER_ID = r.RESPONDER_ID) AS "dispatchHistoryCount"
  FROM RESQCITY_APP.RESPONDERS r
  LEFT JOIN RESQCITY_APP.RESPONDER_TEAMS t ON t.TEAM_ID = r.TEAM_ID
 WHERE (:responderId IS NULL OR r.RESPONDER_ID = :responderId)
 ORDER BY r.RESPONDER_CODE`;

const LIST_CAPABILITIES_SQL = `
SELECT c.RESPONDER_ID AS "responderId",
       c.CAPABILITY_TYPE_CODE AS "capabilityCode",
       ct.LABEL AS "capabilityLabel",
       c.PROFICIENCY_LEVEL AS "proficiencyLevel",
       c.CERTIFIED_AT AS "certifiedAt",
       c.EXPIRES_AT AS "expiresAt",
       CASE WHEN c.EXPIRES_AT IS NOT NULL AND c.EXPIRES_AT <= SYSTIMESTAMP THEN 1 ELSE 0 END AS "expired"
  FROM RESQCITY_APP.RESPONDER_CAPABILITIES c
  JOIN RESQCITY_APP.RESPONDER_CAPABILITY_TYPES ct ON ct.CODE = c.CAPABILITY_TYPE_CODE
 WHERE (:responderId IS NULL OR c.RESPONDER_ID = :responderId)
 ORDER BY c.RESPONDER_ID, ct.SORT_ORDER`;

function isOracleError(error: unknown, code: number): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const candidate = error as { errorNum?: unknown };
  return Number(candidate.errorNum) === code;
}

function count(row: Row | undefined, key: string): number {
  return toSafeNumber(row?.[key]) ?? 0;
}

function plural(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? '' : /(ch|s)$/.test(noun) ? 'es' : 's'}`;
}

function blockedMessage(label: string, reasons: string[], archiveHint: string): string {
  return `${label} cannot be deleted because it is referenced by ${reasons.join(', ')}. ${archiveHint}`;
}

@Injectable()
export class AdminMasterRepository {
  constructor(
    private readonly pool: OraclePoolService,
    private readonly transactions: OracleTransactionService,
  ) {}

  /**
   * Read-only snapshot of every RESQCITY_APP table for a local backup file.
   * Secrets (password hashes, tokens) and binary/spatial/vector columns are left out.
   */
  async backupSnapshot(): Promise<{ generatedAt: string; schema: string; tables: Record<string, { rowCount: number; rows: Row[] }> }> {
    return this.read(async (connection) => {
      const columns = await connection.execute<Row>(
        `SELECT TABLE_NAME AS "tableName", COLUMN_NAME AS "columnName", DATA_TYPE AS "dataType"
           FROM ALL_TAB_COLUMNS
          WHERE OWNER = 'RESQCITY_APP'
            AND TABLE_NAME IN (SELECT TABLE_NAME FROM ALL_TABLES WHERE OWNER = 'RESQCITY_APP')
          ORDER BY TABLE_NAME, COLUMN_ID`, {}, OBJ);
      const byTable = new Map<string, string[]>();
      for (const column of columns.rows ?? []) {
        const table = toSafeString(column.tableName);
        const name = toSafeString(column.columnName);
        const type = toSafeString(column.dataType) ?? '';
        if (!table || !name || !/^[A-Z0-9_$#]+$/.test(table) || !/^[A-Z0-9_$#]+$/.test(name)) continue;
        if (BACKUP_SECRET_COLUMN.test(name) || BACKUP_SKIPPED_TYPE.test(type)) continue;
        byTable.set(table, [...(byTable.get(table) ?? []), name]);
      }
      const tables: Record<string, { rowCount: number; rows: Row[] }> = {};
      for (const [table, names] of byTable) {
        const result = await connection.execute<Row>(
          `SELECT ${names.map((n) => `"${n}"`).join(', ')} FROM RESQCITY_APP."${table}"`, {}, OBJ);
        const rows = result.rows ?? [];
        tables[table] = { rowCount: rows.length, rows };
      }
      return { generatedAt: new Date().toISOString(), schema: 'RESQCITY_APP', tables };
    });
  }

  async referenceData(): Promise<AdminReferenceData> {
    return this.read(async (connection) => {
      const capabilities = await connection.execute<Row>(
        `SELECT CODE AS "code", LABEL AS "label" FROM RESQCITY_APP.RESPONDER_CAPABILITY_TYPES
          WHERE IS_ACTIVE = 'Y' ORDER BY SORT_ORDER`, {}, OBJ);
      const statuses = await connection.execute<Row>(
        `SELECT CODE AS "code", LABEL AS "label" FROM RESQCITY_APP.RESPONDER_STATUSES
          WHERE IS_ACTIVE = 'Y' ORDER BY SORT_ORDER`, {}, OBJ);
      const vehicleTypes = await connection.execute<Row>(
        `SELECT DISTINCT VEHICLE_TYPE AS "value" FROM RESQCITY_APP.VEHICLES ORDER BY 1`, {}, OBJ);
      const units = await connection.execute<Row>(
        `SELECT DISTINCT UNIT_OF_MEASURE AS "value" FROM RESQCITY_APP.RESOURCES ORDER BY 1`, {}, OBJ);
      const centers = await connection.execute<Row>(
        `SELECT EVACUATION_CENTER_ID AS "id", CENTER_CODE AS "code", CENTER_NAME AS "name"
           FROM RESQCITY_APP.EVACUATION_CENTERS ORDER BY CENTER_CODE`, {}, OBJ);
      const option = (row: Row): ReferenceOption => ({
        code: toSafeString(row.code) ?? '',
        label: toSafeString(row.label) ?? toSafeString(row.code) ?? '',
      });
      const values = (rows: Row[] | undefined) =>
        (rows ?? []).map((row) => toSafeString(row.value)).filter((v): v is string => Boolean(v));
      return {
        capabilityTypes: (capabilities.rows ?? []).map(option),
        responderStatuses: (statuses.rows ?? []).map(option),
        vehicleTypes: values(vehicleTypes.rows),
        unitsOfMeasure: [...new Set([...COMMON_UNITS_OF_MEASURE, ...values(units.rows)])],
        evacuationCenters: (centers.rows ?? []).map((row) => ({
          evacuationCenterId: toSafeNumber(row.id) ?? 0,
          centerCode: toSafeString(row.code) ?? '',
          centerName: toSafeString(row.name) ?? '',
        })),
      };
    });
  }

  listResponders(): Promise<AdminResponderRecord[]> {
    return this.read((connection) => this.readResponders(connection, null));
  }

  createResponder(input: CreateResponderInput, actorUserId: number, correlationId: string): Promise<AdminResponderRecord> {
    return this.tx(actorUserId, correlationId, 'create-responder', async (connection) => {
      if (input.teamId !== null) await this.requireTeam(connection, input.teamId);
      let responderId: number;
      try {
        const inserted = (await connection.execute(
          `INSERT INTO RESQCITY_APP.RESPONDERS
             (RESPONDER_CODE, DISPLAY_NAME, TEAM_ID, STATUS_CODE, CONTACT_NUMBER, CREATED_BY_USER_ID, UPDATED_BY_USER_ID)
           VALUES (:code, :name, :teamId, :status, :contact, :actor, :actor)
           RETURNING RESPONDER_ID INTO :id`,
          {
            code: input.responderCode,
            name: input.displayName,
            teamId: input.teamId,
            status: input.statusCode,
            contact: input.contactNumber,
            actor: actorUserId,
            id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          },
        )) as { outBinds?: { id?: unknown } };
        responderId = this.outId(inserted.outBinds?.id);
      } catch (error) {
        if (isOracleError(error, 1)) {
          throw new OperatorFacingConflictException(`Responder code ${input.responderCode} already exists`);
        }
        throw error;
      }
      await this.audit(connection, 'RESPONDER', responderId, 'CREATE_RESPONDER', actorUserId, correlationId, null, { ...input });
      return this.requireResponder(connection, responderId);
    });
  }

  updateResponder(
    responderId: number,
    input: UpdateResponderInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<AdminResponderRecord> {
    return this.tx(actorUserId, correlationId, 'update-responder', async (connection) => {
      const existing = await this.lockResponder(connection, responderId);
      const changesAssignment =
        (input.teamId !== undefined && input.teamId !== existing.teamId) ||
        (input.statusCode !== undefined && input.statusCode !== existing.statusCode);
      if (changesAssignment && (existing.activeDispatchCount > 0 || DISPATCH_DRIVEN_RESPONDER_STATUSES.has(existing.statusCode))) {
        throw new OperatorFacingConflictException(
          `${existing.responderCode} is on an active dispatch. Its team and status change when the dispatch is completed or cancelled.`,
        );
      }
      if (input.teamId !== undefined && input.teamId !== null) await this.requireTeam(connection, input.teamId);
      const next = {
        displayName: input.displayName ?? existing.displayName,
        teamId: input.teamId !== undefined ? input.teamId : existing.teamId,
        statusCode: input.statusCode ?? existing.statusCode,
        contactNumber: input.contactNumber !== undefined ? input.contactNumber : existing.contactNumber,
      };
      await connection.execute(
        `UPDATE RESQCITY_APP.RESPONDERS
            SET DISPLAY_NAME = :name, TEAM_ID = :teamId, STATUS_CODE = :status, CONTACT_NUMBER = :contact,
                UPDATED_AT = SYSTIMESTAMP, UPDATED_BY_USER_ID = :actor
          WHERE RESPONDER_ID = :id`,
        { name: next.displayName, teamId: next.teamId, status: next.statusCode, contact: next.contactNumber, actor: actorUserId, id: responderId },
      );
      await this.audit(connection, 'RESPONDER', responderId, 'UPDATE_RESPONDER', actorUserId, correlationId, {
        displayName: existing.displayName,
        teamId: existing.teamId,
        statusCode: existing.statusCode,
        contactNumber: existing.contactNumber,
      }, next);
      return this.requireResponder(connection, responderId);
    });
  }

  assignCapability(
    responderId: number,
    capabilityCode: string,
    input: AssignCapabilityInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<AdminResponderRecord> {
    return this.tx(actorUserId, correlationId, 'assign-capability', async (connection) => {
      const responder = await this.lockResponder(connection, responderId);
      const type = await connection.execute<Row>(
        `SELECT CODE AS "code" FROM RESQCITY_APP.RESPONDER_CAPABILITY_TYPES WHERE CODE = :code AND IS_ACTIVE = 'Y'`,
        { code: capabilityCode }, OBJ);
      if ((type.rows ?? []).length !== 1) {
        throw new UnprocessableEntityException(`${capabilityCode} is not an active capability type`);
      }
      const existing = responder.capabilities.find((c) => c.capabilityCode === capabilityCode) ?? null;
      const binds = {
        id: responderId,
        code: capabilityCode,
        lvl: input.proficiencyLevel,
        cert: input.certifiedAt ? new Date(input.certifiedAt) : null,
        exp: input.expiresAt ? new Date(input.expiresAt) : null,
      };
      if (existing) {
        await connection.execute(
          `UPDATE RESQCITY_APP.RESPONDER_CAPABILITIES
              SET PROFICIENCY_LEVEL = :lvl, CERTIFIED_AT = :cert, EXPIRES_AT = :exp
            WHERE RESPONDER_ID = :id AND CAPABILITY_TYPE_CODE = :code`, binds);
      } else {
        await connection.execute(
          `INSERT INTO RESQCITY_APP.RESPONDER_CAPABILITIES
             (RESPONDER_ID, CAPABILITY_TYPE_CODE, PROFICIENCY_LEVEL, CERTIFIED_AT, EXPIRES_AT)
           VALUES (:id, :code, :lvl, :cert, :exp)`, binds);
      }
      await this.audit(connection, 'RESPONDER', responderId,
        existing ? 'UPDATE_CAPABILITY' : 'ASSIGN_CAPABILITY', actorUserId, correlationId,
        existing ? { capabilityCode, proficiencyLevel: existing.proficiencyLevel, certifiedAt: existing.certifiedAt, expiresAt: existing.expiresAt } : null,
        { capabilityCode, ...input });
      return this.requireResponder(connection, responderId);
    });
  }

  removeCapability(responderId: number, capabilityCode: string, actorUserId: number, correlationId: string): Promise<AdminResponderRecord> {
    return this.tx(actorUserId, correlationId, 'remove-capability', async (connection) => {
      const responder = await this.lockResponder(connection, responderId);
      const existing = responder.capabilities.find((c) => c.capabilityCode === capabilityCode);
      if (!existing) throw new NotFoundException(`${responder.responderCode} does not hold ${capabilityCode}`);
      if (responder.activeDispatchCount > 0) {
        throw new OperatorFacingConflictException(
          `${responder.responderCode} is on an active dispatch. Remove capabilities after that dispatch ends.`,
        );
      }
      await connection.execute(
        `DELETE FROM RESQCITY_APP.RESPONDER_CAPABILITIES WHERE RESPONDER_ID = :id AND CAPABILITY_TYPE_CODE = :code`,
        { id: responderId, code: capabilityCode });
      await this.audit(connection, 'RESPONDER', responderId, 'REMOVE_CAPABILITY', actorUserId, correlationId,
        { capabilityCode, proficiencyLevel: existing.proficiencyLevel, certifiedAt: existing.certifiedAt, expiresAt: existing.expiresAt }, null);
      return this.requireResponder(connection, responderId);
    });
  }

  deleteResponder(responderId: number, actorUserId: number, correlationId: string): Promise<DeleteResult> {
    return this.tx(actorUserId, correlationId, 'delete-responder', async (connection) => {
      const responder = await this.lockResponder(connection, responderId);
      const linked = await connection.execute<Row>(
        `SELECT USER_ID AS "userId" FROM RESQCITY_APP.RESPONDERS WHERE RESPONDER_ID = :id`, { id: responderId }, OBJ);
      const reasons: string[] = [];
      if (responder.dispatchHistoryCount > 0) reasons.push(plural(responder.dispatchHistoryCount, 'dispatch record'));
      if (responder.capabilities.length > 0) reasons.push(plural(responder.capabilities.length, 'capability assignment'));
      if (toSafeNumber(linked.rows?.[0]?.userId) !== null) reasons.push('a linked user account');
      if (reasons.length > 0) {
        throw new OperatorFacingConflictException(blockedMessage(responder.responderCode, reasons,
          responder.dispatchHistoryCount > 0 ? 'Set the responder Off duty to retire it.' : 'Remove the capabilities first, or set the responder Off duty.'));
      }
      await this.deleteRow(connection, 'DELETE FROM RESQCITY_APP.RESPONDERS WHERE RESPONDER_ID = :id', responderId, responder.responderCode);
      await this.audit(connection, 'RESPONDER', responderId, 'DELETE_RESPONDER', actorUserId, correlationId, {
        responderCode: responder.responderCode, displayName: responder.displayName, teamId: responder.teamId, statusCode: responder.statusCode,
      }, null);
      return { entityType: 'RESPONDER', entityId: responderId, label: responder.responderCode, deleted: true };
    });
  }

  deleteTeam(teamId: number, actorUserId: number, correlationId: string): Promise<DeleteResult> {
    return this.tx(actorUserId, correlationId, 'delete-team', async (connection) => {
      const locked = await connection.execute<Row>(
        `SELECT TEAM_CODE AS "code", TEAM_NAME AS "name", STATUS_CODE AS "status", BASE_LATITUDE AS "lat", BASE_LONGITUDE AS "lng"
           FROM RESQCITY_APP.RESPONDER_TEAMS WHERE TEAM_ID = :id FOR UPDATE`, { id: teamId }, OBJ);
      const team = locked.rows?.[0];
      if (!team) throw new NotFoundException('Response team was not found');
      const code = toSafeString(team.code) ?? `Team #${teamId}`;
      const refs = await connection.execute<Row>(
        `SELECT (SELECT COUNT(*) FROM RESQCITY_APP.DISPATCHES WHERE TEAM_ID = :id AND STATUS_CODE IN ${ACTIVE_DISPATCH_STATUSES}) AS "active",
                (SELECT COUNT(*) FROM RESQCITY_APP.DISPATCHES WHERE TEAM_ID = :id) AS "dispatches",
                (SELECT COUNT(*) FROM RESQCITY_APP.RESPONDERS WHERE TEAM_ID = :id) AS "responders",
                (SELECT COUNT(*) FROM RESQCITY_APP.VEHICLES WHERE TEAM_ID = :id) AS "vehicles",
                (SELECT COUNT(*) FROM RESQCITY_APP.RESOURCE_INVENTORY WHERE TEAM_ID = :id) AS "holdings"
           FROM DUAL`, { id: teamId }, OBJ);
      const row = refs.rows?.[0];
      if (count(row, 'active') > 0) {
        throw new OperatorFacingConflictException(`${code} is assigned to ${plural(count(row, 'active'), 'active dispatch')} and cannot be deleted.`);
      }
      const reasons = [
        count(row, 'dispatches') > 0 ? plural(count(row, 'dispatches'), 'dispatch record') : null,
        count(row, 'responders') > 0 ? plural(count(row, 'responders'), 'responder') : null,
        count(row, 'vehicles') > 0 ? plural(count(row, 'vehicles'), 'vehicle') : null,
        count(row, 'holdings') > 0 ? plural(count(row, 'holdings'), 'inventory holding') : null,
      ].filter((r): r is string => r !== null);
      if (reasons.length > 0) {
        throw new OperatorFacingConflictException(blockedMessage(code, reasons, 'Mark the team Unavailable to archive it, or reassign its members first.'));
      }
      await this.deleteRow(connection, 'DELETE FROM RESQCITY_APP.RESPONDER_TEAMS WHERE TEAM_ID = :id', teamId, code);
      await this.audit(connection, 'RESPONDER_TEAM', teamId, 'DELETE_TEAM', actorUserId, correlationId, {
        teamCode: code, teamName: toSafeString(team.name), statusCode: toSafeString(team.status),
        baseLatitude: toSafeNumber(team.lat), baseLongitude: toSafeNumber(team.lng),
      }, null);
      return { entityType: 'RESPONDER_TEAM', entityId: teamId, label: code, deleted: true };
    });
  }

  deleteVehicle(vehicleId: number, actorUserId: number, correlationId: string): Promise<DeleteResult> {
    return this.tx(actorUserId, correlationId, 'delete-vehicle', async (connection) => {
      const locked = await connection.execute<Row>(
        `SELECT VEHICLE_CODE AS "code", VEHICLE_TYPE AS "type", PLATE_NUMBER AS "plate", TEAM_ID AS "teamId", STATUS_CODE AS "status", CAPACITY AS "capacity"
           FROM RESQCITY_APP.VEHICLES WHERE VEHICLE_ID = :id FOR UPDATE`, { id: vehicleId }, OBJ);
      const vehicle = locked.rows?.[0];
      if (!vehicle) throw new NotFoundException('Vehicle was not found');
      const code = toSafeString(vehicle.code) ?? `Vehicle #${vehicleId}`;
      const refs = await connection.execute<Row>(
        `SELECT COUNT(*) AS "dispatches",
                COUNT(CASE WHEN STATUS_CODE IN ${ACTIVE_DISPATCH_STATUSES} THEN 1 END) AS "active"
           FROM RESQCITY_APP.DISPATCHES WHERE VEHICLE_ID = :id`, { id: vehicleId }, OBJ);
      const row = refs.rows?.[0];
      if (count(row, 'active') > 0) {
        throw new OperatorFacingConflictException(`${code} is assigned to an active dispatch and cannot be deleted.`);
      }
      if (count(row, 'dispatches') > 0) {
        throw new OperatorFacingConflictException(blockedMessage(code, [plural(count(row, 'dispatches'), 'historical dispatch')],
          'Mark it Out of service to archive it.'));
      }
      await this.deleteRow(connection, 'DELETE FROM RESQCITY_APP.VEHICLES WHERE VEHICLE_ID = :id', vehicleId, code);
      await this.audit(connection, 'VEHICLE', vehicleId, 'DELETE_VEHICLE', actorUserId, correlationId, {
        vehicleCode: code, vehicleType: toSafeString(vehicle.type), plateNumber: toSafeString(vehicle.plate),
        teamId: toSafeNumber(vehicle.teamId), statusCode: toSafeString(vehicle.status), capacity: toSafeNumber(vehicle.capacity),
      }, null);
      return { entityType: 'VEHICLE', entityId: vehicleId, label: code, deleted: true };
    });
  }

  deleteResource(resourceId: number, actorUserId: number, correlationId: string): Promise<DeleteResult> {
    return this.tx(actorUserId, correlationId, 'delete-resource', async (connection) => {
      const locked = await connection.execute<Row>(
        `SELECT RESOURCE_CODE AS "code", RESOURCE_NAME AS "name", CATEGORY_CODE AS "category", UNIT_OF_MEASURE AS "unit", MINIMUM_STOCK AS "minimum", IS_ACTIVE AS "active"
           FROM RESQCITY_APP.RESOURCES WHERE RESOURCE_ID = :id FOR UPDATE`, { id: resourceId }, OBJ);
      const resource = locked.rows?.[0];
      if (!resource) throw new NotFoundException('Resource was not found');
      const code = toSafeString(resource.code) ?? `Resource #${resourceId}`;
      const allocations = await connection.execute<Row>(
        `SELECT COUNT(*) AS "n" FROM RESQCITY_APP.DISPATCH_RESOURCE_ALLOCATIONS da
           JOIN RESQCITY_APP.RESOURCE_INVENTORY ri ON ri.INVENTORY_ID = da.INVENTORY_ID
          WHERE ri.RESOURCE_ID = :id`, { id: resourceId }, OBJ);
      const used = count(allocations.rows?.[0], 'n');
      if (used > 0) {
        throw new OperatorFacingConflictException(`${code} was used in ${plural(used, 'dispatch allocation')}, so it stays for the dispatch records. Deactivate it to hide it instead.`);
      }
      const holdings = await connection.execute<Row>(
        `SELECT INVENTORY_ID AS "inventoryId", QUANTITY_ON_HAND AS "onHand" FROM RESQCITY_APP.RESOURCE_INVENTORY WHERE RESOURCE_ID = :id FOR UPDATE`,
        { id: resourceId }, OBJ);
      // Demo-friendly delete: stock history goes with the item; the audit log keeps the record of the delete.
      await connection.execute(`DELETE FROM RESQCITY_APP.RESOURCE_MOVEMENTS WHERE RESOURCE_ID = :id`, { id: resourceId });
      for (const holding of holdings.rows ?? []) {
        const inventoryId = toSafeNumber(holding.inventoryId);
        if (inventoryId === null) continue;
        await this.deleteRow(connection, 'DELETE FROM RESQCITY_APP.RESOURCE_INVENTORY WHERE INVENTORY_ID = :id', inventoryId, `Holding #${inventoryId} (${code})`);
        await this.audit(connection, 'RESOURCE_INVENTORY', inventoryId, 'DELETE_HOLDING', actorUserId, correlationId, {
          resourceId, resourceCode: code, quantityOnHand: toSafeNumber(holding.onHand), reason: 'DELETED_WITH_RESOURCE',
        }, null);
      }
      await this.deleteRow(connection, 'DELETE FROM RESQCITY_APP.RESOURCES WHERE RESOURCE_ID = :id', resourceId, code);
      await this.audit(connection, 'RESOURCE', resourceId, 'DELETE_RESOURCE', actorUserId, correlationId, {
        resourceCode: code, resourceName: toSafeString(resource.name), categoryCode: toSafeString(resource.category),
        unitOfMeasure: toSafeString(resource.unit), minimumStock: toSafeNumber(resource.minimum), isActive: resource.active === 'Y',
        holdingsRemoved: (holdings.rows ?? []).length,
      }, null);
      return { entityType: 'RESOURCE', entityId: resourceId, label: code, deleted: true };
    });
  }

  createHolding(input: CreateHoldingInput, actorUserId: number, correlationId: string): Promise<{ inventoryId: number }> {
    return this.tx(actorUserId, correlationId, 'create-holding', async (connection) => {
      const resource = await connection.execute<Row>(
        `SELECT RESOURCE_CODE AS "code", IS_ACTIVE AS "active" FROM RESQCITY_APP.RESOURCES WHERE RESOURCE_ID = :id FOR UPDATE`,
        { id: input.resourceId }, OBJ);
      const resourceRow = resource.rows?.[0];
      if (!resourceRow) throw new NotFoundException('Resource was not found');
      if (resourceRow.active !== 'Y') {
        throw new UnprocessableEntityException(`${toSafeString(resourceRow.code)} is inactive. Reactivate it before adding holdings.`);
      }
      const holderSql = input.holderType === 'TEAM'
        ? `SELECT TEAM_CODE AS "code" FROM RESQCITY_APP.RESPONDER_TEAMS WHERE TEAM_ID = :id`
        : `SELECT CENTER_CODE AS "code" FROM RESQCITY_APP.EVACUATION_CENTERS WHERE EVACUATION_CENTER_ID = :id`;
      const holder = await connection.execute<Row>(holderSql, { id: input.holderId }, OBJ);
      const holderCode = toSafeString(holder.rows?.[0]?.code);
      if (!holderCode) throw new NotFoundException('Selected inventory holder was not found');
      let inventoryId: number;
      try {
        const inserted = (await connection.execute(
          `INSERT INTO RESQCITY_APP.RESOURCE_INVENTORY
             (RESOURCE_ID, TEAM_ID, EVACUATION_CENTER_ID, QUANTITY_ON_HAND, QUANTITY_RESERVED, CREATED_BY_USER_ID, UPDATED_BY_USER_ID)
           VALUES (:resourceId, :teamId, :centerId, 0, 0, :actor, :actor)
           RETURNING INVENTORY_ID INTO :id`,
          {
            resourceId: input.resourceId,
            teamId: input.holderType === 'TEAM' ? input.holderId : null,
            centerId: input.holderType === 'EVACUATION_CENTER' ? input.holderId : null,
            actor: actorUserId,
            id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          },
        )) as { outBinds?: { id?: unknown } };
        inventoryId = this.outId(inserted.outBinds?.id);
      } catch (error) {
        if (isOracleError(error, 1)) {
          throw new OperatorFacingConflictException(`${holderCode} already holds ${toSafeString(resourceRow.code)}. Receive stock into the existing holding instead.`);
        }
        throw error;
      }
      await this.audit(connection, 'RESOURCE_INVENTORY', inventoryId, 'CREATE_HOLDING', actorUserId, correlationId, null, {
        resourceId: input.resourceId, resourceCode: toSafeString(resourceRow.code), holderType: input.holderType, holderId: input.holderId, holderCode,
        quantityOnHand: 0,
      });
      return { inventoryId };
    });
  }

  deleteHolding(inventoryId: number, actorUserId: number, correlationId: string): Promise<DeleteResult> {
    return this.tx(actorUserId, correlationId, 'delete-holding', async (connection) => {
      const locked = await connection.execute<Row>(
        `SELECT ri.RESOURCE_ID AS "resourceId", r.RESOURCE_CODE AS "code", ri.TEAM_ID AS "teamId", ri.EVACUATION_CENTER_ID AS "centerId",
                ri.QUANTITY_ON_HAND AS "onHand", ri.QUANTITY_RESERVED AS "reserved"
           FROM RESQCITY_APP.RESOURCE_INVENTORY ri
           JOIN RESQCITY_APP.RESOURCES r ON r.RESOURCE_ID = ri.RESOURCE_ID
          WHERE ri.INVENTORY_ID = :id
            FOR UPDATE OF ri.QUANTITY_ON_HAND`, { id: inventoryId }, OBJ);
      const holding = locked.rows?.[0];
      if (!holding) throw new NotFoundException('Inventory holding was not found');
      const label = `Holding #${inventoryId} (${toSafeString(holding.code)})`;
      const reserved = count(holding, 'reserved');
      if (reserved !== 0) {
        throw new OperatorFacingConflictException(`${label} has ${reserved} reserved for an active dispatch. Release or issue it on the dispatch first.`);
      }
      const allocations = await connection.execute<Row>(
        `SELECT COUNT(*) AS "n" FROM RESQCITY_APP.DISPATCH_RESOURCE_ALLOCATIONS WHERE INVENTORY_ID = :id`, { id: inventoryId }, OBJ);
      const used = count(allocations.rows?.[0], 'n');
      if (used > 0) {
        throw new OperatorFacingConflictException(`${label} supplied ${plural(used, 'dispatch')}, so it stays for the dispatch records. Issue its stock to zero instead.`);
      }
      // Demo-friendly delete: the holding's stock history goes with it; the audit log keeps the record of the delete.
      await connection.execute(`DELETE FROM RESQCITY_APP.RESOURCE_MOVEMENTS WHERE INVENTORY_ID = :id`, { id: inventoryId });
      await this.deleteRow(connection, 'DELETE FROM RESQCITY_APP.RESOURCE_INVENTORY WHERE INVENTORY_ID = :id', inventoryId, label);
      await this.audit(connection, 'RESOURCE_INVENTORY', inventoryId, 'DELETE_HOLDING', actorUserId, correlationId, {
        resourceId: toSafeNumber(holding.resourceId), resourceCode: toSafeString(holding.code),
        teamId: toSafeNumber(holding.teamId), evacuationCenterId: toSafeNumber(holding.centerId),
        quantityOnHand: count(holding, 'onHand'),
      }, null);
      return { entityType: 'RESOURCE_INVENTORY', entityId: inventoryId, label, deleted: true };
    });
  }

  private async readResponders(connection: OracleConnection, responderId: number | null): Promise<AdminResponderRecord[]> {
    const responders = await connection.execute<Row>(LIST_RESPONDERS_SQL, { responderId }, OBJ);
    const capabilities = await connection.execute<Row>(LIST_CAPABILITIES_SQL, { responderId }, OBJ);
    const byResponder = new Map<number, ResponderCapability[]>();
    for (const row of capabilities.rows ?? []) {
      const id = toSafeNumber(row.responderId);
      if (id === null) continue;
      const list = byResponder.get(id) ?? [];
      list.push({
        capabilityCode: toSafeString(row.capabilityCode) ?? '',
        capabilityLabel: toSafeString(row.capabilityLabel) ?? '',
        proficiencyLevel: toSafeNumber(row.proficiencyLevel),
        certifiedAt: toSafeTimestamp(row.certifiedAt),
        expiresAt: toSafeTimestamp(row.expiresAt),
        expired: toSafeNumber(row.expired) === 1,
      });
      byResponder.set(id, list);
    }
    return (responders.rows ?? []).map((row) => {
      const id = toSafeNumber(row.responderId);
      const code = toSafeString(row.responderCode);
      if (id === null || !code) throw new ServiceUnavailableException('Oracle returned an invalid responder row');
      return {
        responderId: id,
        responderCode: code,
        displayName: toSafeString(row.displayName) ?? code,
        teamId: toSafeNumber(row.teamId),
        teamCode: toSafeString(row.teamCode),
        teamName: toSafeString(row.teamName),
        statusCode: toSafeString(row.statusCode) ?? 'AVAILABLE',
        contactNumber: toSafeString(row.contactNumber),
        activeDispatchCount: toSafeNumber(row.activeDispatchCount) ?? 0,
        dispatchHistoryCount: toSafeNumber(row.dispatchHistoryCount) ?? 0,
        capabilities: byResponder.get(id) ?? [],
        updatedAt: toSafeTimestamp(row.updatedAt),
      };
    });
  }

  private async lockResponder(connection: OracleConnection, responderId: number): Promise<AdminResponderRecord> {
    const locked = await connection.execute<Row>(
      `SELECT RESPONDER_ID FROM RESQCITY_APP.RESPONDERS WHERE RESPONDER_ID = :id FOR UPDATE`, { id: responderId }, OBJ);
    if ((locked.rows ?? []).length !== 1) throw new NotFoundException('Responder was not found');
    return this.requireResponder(connection, responderId);
  }

  private async requireResponder(connection: OracleConnection, responderId: number): Promise<AdminResponderRecord> {
    const [record] = await this.readResponders(connection, responderId);
    if (!record) throw new NotFoundException('Responder was not found');
    return record;
  }

  private async requireTeam(connection: OracleConnection, teamId: number): Promise<void> {
    const team = await connection.execute<Row>(
      `SELECT TEAM_ID FROM RESQCITY_APP.RESPONDER_TEAMS WHERE TEAM_ID = :id`, { id: teamId }, OBJ);
    if ((team.rows ?? []).length !== 1) throw new NotFoundException('Selected response team was not found');
  }

  private async deleteRow(connection: OracleConnection, sql: string, id: number, label: string): Promise<void> {
    try {
      const result = await connection.execute(sql, { id });
      if (result.rowsAffected !== 1) throw new NotFoundException(`${label} was not found`);
    } catch (error) {
      if (isOracleError(error, 2292)) {
        throw new OperatorFacingConflictException(`${label} became referenced by another record and was not deleted. Refresh and review.`);
      }
      throw error;
    }
  }

  private outId(value: unknown): number {
    const id = toSafeNumber(Array.isArray(value) ? value[0] : value);
    if (id === null || id <= 0) throw new ServiceUnavailableException('Oracle returned an invalid identifier');
    return id;
  }

  private async audit(
    connection: OracleConnection,
    entityType: string,
    entityId: number,
    actionType: string,
    actorUserId: number,
    correlationId: string,
    oldValues: Record<string, unknown> | null,
    newValues: Record<string, unknown> | null,
  ): Promise<void> {
    await connection.execute(
      `BEGIN RESQCITY_APP.PKG_AUDIT.LOG_EVENT(
         p_entity_type => :entityType, p_entity_id => :entityId, p_action_type => :actionType,
         p_actor_user_id => :actorUserId, p_correlation_id => :correlationId,
         p_old_values_json => :oldJson, p_new_values_json => :newJson, p_metadata_json => :meta); END;`,
      {
        entityType, entityId, actionType, actorUserId, correlationId,
        oldJson: oldValues ? JSON.stringify(oldValues) : null,
        newJson: newValues ? JSON.stringify(newValues) : null,
        meta: JSON.stringify({ module: 'admin' }),
      },
    );
  }

  private tx<T>(actorUserId: number, correlationId: string, operation: string, work: (c: OracleConnection) => Promise<T>): Promise<T> {
    return this.transactions.runInTransaction({ actorUserId, correlationId, module: 'admin', operation }, work);
  }

  private async read<T>(work: (c: OracleConnection) => Promise<T>): Promise<T> {
    const connection = await this.pool.getConnection();
    try {
      return await work(connection);
    } finally {
      await connection.close();
    }
  }
}
