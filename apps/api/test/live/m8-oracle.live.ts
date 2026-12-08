import { randomUUID } from 'node:crypto';

import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import oracledb from 'oracledb';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../../src/app.module.js';
import { JwtTokenService } from '../../src/auth/jwt-token.service.js';

type DbConnection = oracledb.Connection;
type DbRow = Record<string, unknown>;

const DB_OWNER = 'RESQCITY_APP';
const OUT_FORMAT_OBJECT = oracledb.OUT_FORMAT_OBJECT;
const REQUIRED_ENVIRONMENT = [
  'ORACLE_USER',
  'ORACLE_PASSWORD',
  'ORACLE_CONNECT_STRING',
  'RESQCITY_JWT_SECRET',
  'RESQCITY_M8_TEST_PASSWORD',
] as const;

interface LiveConfig {
  oracleUser: string;
  oraclePassword: string;
  connectString: string;
  jwtSecret: string;
  testPassword: string;
}

interface CreatedIds {
  userIds: number[];
  teamIds: number[];
  responderIds: number[];
  vehicleIds: number[];
  resourceIds: number[];
  inventoryIds: number[];
  incidentIds: number[];
  dispatchIds: number[];
}

interface Fixture {
  prefix: string;
  ids: CreatedIds;
  idempotencyKeys: string[];
  correlationIds: string[];
}

interface Operator {
  userId: number;
  username: string;
  accessToken: string;
}

interface ScenarioSpec {
  incidentCount: number;
  teamCount: number;
  vehicleMode: 'PER_TEAM' | 'SHARED_UNASSIGNED';
  responderTeamIndexes?: number[];
  vehicleTeamIndexes?: Array<number | null>;
  inventory?: Array<{
    label: string;
    quantityOnHand: number;
    active?: boolean;
    holderTeamIndex?: number;
  }>;
}

interface Scenario {
  incidents: number[];
  teams: number[];
  responders: number[];
  vehicles: number[];
  resources: number[];
  inventories: number[];
}

interface DispatchState {
  dispatchStatus: string;
  incidentStatus: string;
  teamStatus: string;
  responderStatus: string;
  vehicleStatus: string;
  allocationCount: number;
  reservedQuantity: number;
  approvalAuditCount: number;
  enRouteAuditCount: number;
  incidentHistoryCount: number;
}

interface InventoryState {
  quantityOnHand: number;
  quantityReserved: number;
}

interface IdempotencyState {
  statusCode: string;
  commandType: string;
  actorUserId: number;
  resultEntityId: number | null;
  correlationId: string;
}

function readLiveConfig(): LiveConfig {
  const missing = REQUIRED_ENVIRONMENT.filter((name) => {
    const value = process.env[name];
    return value === undefined || value.length === 0;
  });
  if (missing.length > 0) {
    throw new Error(
      `M8 live gate requires environment variables: ${missing.join(', ')}`,
    );
  }

  if (
    new TextEncoder().encode(process.env.RESQCITY_JWT_SECRET as string)
      .byteLength < 32
  ) {
    throw new Error(
      'M8 live gate requires RESQCITY_JWT_SECRET with at least 32 bytes',
    );
  }

  return {
    oracleUser: process.env.ORACLE_USER as string,
    oraclePassword: process.env.ORACLE_PASSWORD as string,
    connectString: process.env.ORACLE_CONNECT_STRING as string,
    jwtSecret: process.env.RESQCITY_JWT_SECRET as string,
    testPassword: process.env.RESQCITY_M8_TEST_PASSWORD as string,
  };
}

const liveConfig = readLiveConfig();
const fixtures: Fixture[] = [];
let app: INestApplication | undefined;
let operator: Operator | undefined;
let previousNodeEnvironment: string | undefined;

function newFixture(): Fixture {
  const fixture: Fixture = {
    prefix: `SYN-M8-${randomUUID()}`,
    ids: {
      userIds: [],
      teamIds: [],
      responderIds: [],
      vehicleIds: [],
      resourceIds: [],
      inventoryIds: [],
      incidentIds: [],
      dispatchIds: [],
    },
    idempotencyKeys: [],
    correlationIds: [],
  };
  fixtures.push(fixture);
  return fixture;
}

function rememberKey(fixture: Fixture): string {
  const key = randomUUID();
  fixture.idempotencyKeys.push(key);
  return key;
}

function rememberCorrelation(fixture: Fixture, value?: string): string {
  const correlationId =
    value ?? `${fixture.prefix}-CORR-${randomUUID().slice(0, 8)}`;
  if (!fixture.correlationIds.includes(correlationId)) {
    fixture.correlationIds.push(correlationId);
  }
  return correlationId;
}

function numeric(value: unknown): number {
  const result = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(result))
    throw new Error('M8 live readback returned a non-numeric value');
  return result;
}

function text(value: unknown): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error('M8 live readback returned an empty text value');
  }
  return value.trim();
}

async function openConnection(label: string): Promise<DbConnection> {
  try {
    return await oracledb.getConnection({
      user: liveConfig.oracleUser,
      password: liveConfig.oraclePassword,
      connectString: liveConfig.connectString,
    });
  } catch {
    throw new Error(`M8 live Oracle connection failed while ${label}`);
  }
}

async function withConnection<T>(
  label: string,
  operation: (connection: DbConnection) => Promise<T>,
): Promise<T> {
  const connection = await openConnection(label);
  try {
    return await operation(connection);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('M8 live')) {
      throw error;
    }
    throw new Error(`M8 live Oracle operation failed while ${label}`);
  } finally {
    try {
      await connection.close();
    } catch {
      // Cleanup/connection-release diagnostics must not expose connection data.
    }
  }
}

async function withTransaction<T>(
  label: string,
  operation: (connection: DbConnection) => Promise<T>,
): Promise<T> {
  const connection = await openConnection(label);
  try {
    const result = await operation(connection);
    await connection.commit();
    return result;
  } catch {
    try {
      await connection.rollback();
    } catch {
      // Preserve the safe operation failure.
    }
    throw new Error(`M8 live Oracle transaction failed while ${label}`);
  } finally {
    try {
      await connection.close();
    } catch {
      // Cleanup/connection-release diagnostics must not expose connection data.
    }
  }
}

async function execute(
  connection: DbConnection,
  sql: string,
  binds: oracledb.BindParameters = {},
): Promise<void> {
  await connection.execute(sql, binds);
}

async function rows(
  connection: DbConnection,
  sql: string,
  binds: oracledb.BindParameters = {},
): Promise<DbRow[]> {
  const result = await connection.execute<DbRow>(sql, binds, {
    outFormat: OUT_FORMAT_OBJECT,
  });
  return result.rows ?? [];
}

async function firstRow(
  connection: DbConnection,
  sql: string,
  binds: oracledb.BindParameters = {},
): Promise<DbRow | undefined> {
  return (await rows(connection, sql, binds))[0];
}

async function countRows(
  connection: DbConnection,
  sql: string,
  binds: oracledb.BindParameters = {},
): Promise<number> {
  const row = await firstRow(connection, sql, binds);
  if (!row) throw new Error('M8 live readback returned no count row');
  return numeric(row.count ?? row.COUNT);
}

async function requiredId(
  connection: DbConnection,
  sql: string,
  binds: oracledb.BindParameters,
): Promise<number> {
  const row = await firstRow(connection, sql, binds);
  if (!row) throw new Error('M8 live fixture insert could not be read back');
  return numeric(row.id ?? row.ID);
}

async function runPreflight(): Promise<void> {
  const result = await withConnection(
    'running the migration preflight',
    async (connection) => {
      const migrationCount = await countRows(
        connection,
        `SELECT COUNT(*) AS "count"
         FROM ${DB_OWNER}.RESQCITY_SCHEMA_MIGRATIONS
        WHERE VERSION = 3
          AND MIGRATION_NAME = 'M6_M8_OPERATIONAL_CORE'`,
      );
      const idempotencyTableCount = await countRows(
        connection,
        `SELECT COUNT(*) AS "count"
         FROM ALL_TABLES
        WHERE OWNER = :owner
          AND TABLE_NAME = 'IDEMPOTENCY_COMMANDS'`,
        { owner: DB_OWNER },
      );
      const passwordColumnCount = await countRows(
        connection,
        `SELECT COUNT(*) AS "count"
         FROM ALL_TAB_COLUMNS
        WHERE OWNER = :owner
          AND TABLE_NAME = 'USERS'
          AND COLUMN_NAME = 'PASSWORD_HASH'`,
        { owner: DB_OWNER },
      );
      const spatialMetadataCount = await countRows(
        connection,
        `SELECT COUNT(*) AS "count"
         FROM ALL_SDO_GEOM_METADATA
        WHERE OWNER = :owner
          AND (
            (TABLE_NAME = 'SOS_REPORTS' AND COLUMN_NAME = 'LOCATION')
            OR (TABLE_NAME = 'INCIDENTS' AND COLUMN_NAME = 'LOCATION')
            OR (TABLE_NAME = 'EVACUATION_CENTERS' AND COLUMN_NAME = 'LOCATION')
            OR (TABLE_NAME = 'VERIFICATION_EVIDENCE' AND COLUMN_NAME = 'LOCATION')
            OR (TABLE_NAME = 'HOSPITALS' AND COLUMN_NAME = 'LOCATION')
            OR (TABLE_NAME = 'PUBLIC_EVACUATION_SITES' AND COLUMN_NAME = 'LOCATION')
            OR (TABLE_NAME = 'RESPONDER_TEAMS' AND COLUMN_NAME = 'LOCATION')
            OR (TABLE_NAME = 'BARANGAY_BOUNDARIES' AND COLUMN_NAME = 'GEOMETRY')
          )`,
        { owner: DB_OWNER },
      );
      const spatialIndexCount = await countRows(
        connection,
        `SELECT COUNT(*) AS "count"
         FROM ALL_INDEXES
        WHERE OWNER = :owner
          AND INDEX_NAME IN (
            'RQC_M7_SOS_LOCATION_SX',
            'RQC_M7_INCIDENTS_LOCATION_SX',
            'RQC_M7_EVC_LOCATION_SX',
            'RQC_M7_EVIDENCE_LOCATION_SX',
            'RQC_M7_HOSPITALS_LOCATION_SX',
            'RQC_M7_PUBS_LOCATION_SX',
            'RQC_M7_TEAMS_LOCATION_SX',
            'RQC_M7_BOUNDARY_GEOMETRY_SX'
          )
          AND INDEX_TYPE = 'DOMAIN'
          AND ITYP_OWNER = 'MDSYS'
          AND ITYP_NAME = 'SPATIAL_INDEX_V2'
          AND STATUS = 'VALID'
          AND DOMIDX_STATUS = 'VALID'
          AND DOMIDX_OPSTATUS = 'VALID'`,
        { owner: DB_OWNER },
      );
      const packageCount = await countRows(
        connection,
        `SELECT COUNT(*) AS "count"
         FROM ALL_OBJECTS
        WHERE OWNER = :owner
          AND OBJECT_NAME IN ('PKG_DISPATCH', 'PKG_RESOURCE')
          AND OBJECT_TYPE IN ('PACKAGE', 'PACKAGE BODY')
          AND STATUS = 'VALID'`,
        { owner: DB_OWNER },
      );
      return {
        migrationCount,
        idempotencyTableCount,
        passwordColumnCount,
        spatialMetadataCount,
        spatialIndexCount,
        packageCount,
      };
    },
  );

  if (result.migrationCount !== 1) {
    throw new Error(
      'M8 live preflight failed: migration version 3 is not applied exactly once',
    );
  }
  if (result.idempotencyTableCount !== 1 || result.passwordColumnCount !== 1) {
    throw new Error(
      'M8 live preflight failed: authentication/idempotency schema is incomplete',
    );
  }
  if (result.spatialMetadataCount !== 8 || result.spatialIndexCount !== 8) {
    throw new Error(
      'M8 live preflight failed: Spatial metadata/index prerequisites are incomplete',
    );
  }
  if (result.packageCount !== 4) {
    throw new Error(
      'M8 live preflight failed: dispatch/resource packages are not valid',
    );
  }
}

async function createOperator(fixture: Fixture): Promise<Operator> {
  const username = fixture.prefix;
  const email = `${username.toLowerCase()}@example.test`;
  const passwordHash = await bcrypt.hash(liveConfig.testPassword, 10);
  const userId = await withTransaction(
    'creating the synthetic operator',
    async (connection) => {
      await execute(
        connection,
        `INSERT INTO ${DB_OWNER}.USERS (
         USERNAME,
         EMAIL,
         DISPLAY_NAME,
         ROLE_CODE,
         STATUS_CODE,
         PASSWORD_HASH,
         CREATED_AT,
         UPDATED_AT
       ) VALUES (
         :username,
         :email,
         'M8 live integration operator',
         'OPERATOR',
         'ACTIVE',
         :passwordHash,
         SYSTIMESTAMP,
         SYSTIMESTAMP
       )`,
        { username, email, passwordHash },
      );
      const id = await requiredId(
        connection,
        `SELECT USER_ID AS "id"
         FROM ${DB_OWNER}.USERS
        WHERE USERNAME = :username`,
        { username },
      );
      fixture.ids.userIds.push(id);
      return id;
    },
  );

  return { userId, username, accessToken: '' };
}

async function insertIncident(
  connection: DbConnection,
  fixture: Fixture,
  actorUserId: number,
  label: string,
): Promise<number> {
  const reference = `${fixture.prefix}-INC-${label}`;
  await execute(
    connection,
    `INSERT INTO ${DB_OWNER}.INCIDENTS (
       INCIDENT_REFERENCE,
       INCIDENT_TYPE_CODE,
       TITLE,
       SUMMARY,
       STATUS_CODE,
       PRIORITY_CODE,
       LATITUDE,
       LONGITUDE,
       OPENED_AT,
       CREATED_AT,
       UPDATED_AT,
       CREATED_BY_USER_ID,
       UPDATED_BY_USER_ID
     ) VALUES (
       :reference,
       'FIRE',
       :title,
       'M8 live fixture incident',
       'OPEN',
       'HIGH',
       14.676000,
       121.043700,
       SYSTIMESTAMP,
       SYSTIMESTAMP,
       SYSTIMESTAMP,
       :actorUserId,
       :actorUserId
     )`,
    { reference, title: `M8 live ${label}`, actorUserId },
  );
  const id = await requiredId(
    connection,
    `SELECT INCIDENT_ID AS "id"
       FROM ${DB_OWNER}.INCIDENTS
      WHERE INCIDENT_REFERENCE = :reference`,
    { reference },
  );
  fixture.ids.incidentIds.push(id);
  return id;
}

async function insertTeam(
  connection: DbConnection,
  fixture: Fixture,
  actorUserId: number,
  label: string,
): Promise<number> {
  const code = `${fixture.prefix}-TEAM-${label}`;
  await execute(
    connection,
    `INSERT INTO ${DB_OWNER}.RESPONDER_TEAMS (
       TEAM_CODE,
       TEAM_NAME,
       STATUS_CODE,
       BASE_LATITUDE,
       BASE_LONGITUDE,
       CREATED_AT,
       UPDATED_AT,
       CREATED_BY_USER_ID,
       UPDATED_BY_USER_ID
     ) VALUES (
       :code,
       :teamName,
       'ACTIVE',
       14.676000,
       121.043700,
       SYSTIMESTAMP,
       SYSTIMESTAMP,
       :actorUserId,
       :actorUserId
     )`,
    { code, teamName: `M8 live ${label}`, actorUserId },
  );
  const id = await requiredId(
    connection,
    `SELECT TEAM_ID AS "id"
       FROM ${DB_OWNER}.RESPONDER_TEAMS
      WHERE TEAM_CODE = :code`,
    { code },
  );
  fixture.ids.teamIds.push(id);
  return id;
}

async function insertResponder(
  connection: DbConnection,
  fixture: Fixture,
  actorUserId: number,
  teamId: number,
  label: string,
): Promise<number> {
  const code = `${fixture.prefix}-RESP-${label}`;
  await execute(
    connection,
    `INSERT INTO ${DB_OWNER}.RESPONDERS (
       RESPONDER_CODE,
       DISPLAY_NAME,
       TEAM_ID,
       STATUS_CODE,
       CREATED_AT,
       UPDATED_AT,
       CREATED_BY_USER_ID,
       UPDATED_BY_USER_ID
     ) VALUES (
       :code,
       :displayName,
       :teamId,
       'AVAILABLE',
       SYSTIMESTAMP,
       SYSTIMESTAMP,
       :actorUserId,
       :actorUserId
     )`,
    { code, displayName: `M8 live responder ${label}`, teamId, actorUserId },
  );
  const id = await requiredId(
    connection,
    `SELECT RESPONDER_ID AS "id"
       FROM ${DB_OWNER}.RESPONDERS
      WHERE RESPONDER_CODE = :code`,
    { code },
  );
  fixture.ids.responderIds.push(id);
  return id;
}

async function insertVehicle(
  connection: DbConnection,
  fixture: Fixture,
  actorUserId: number,
  teamId: number | null,
  label: string,
): Promise<number> {
  const code = `${fixture.prefix}-VEH-${label}`;
  const plate = `${fixture.prefix.slice(-8)}-${label}`;
  await execute(
    connection,
    `INSERT INTO ${DB_OWNER}.VEHICLES (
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
       :code,
       'RESCUE_VAN',
       :plate,
       :teamId,
       'AVAILABLE',
       8,
       14.676000,
       121.043700,
       SYSTIMESTAMP,
       SYSTIMESTAMP,
       :actorUserId,
       :actorUserId
     )`,
    { code, plate, teamId, actorUserId },
  );
  const id = await requiredId(
    connection,
    `SELECT VEHICLE_ID AS "id"
       FROM ${DB_OWNER}.VEHICLES
      WHERE VEHICLE_CODE = :code`,
    { code },
  );
  fixture.ids.vehicleIds.push(id);
  return id;
}

async function insertResource(
  connection: DbConnection,
  fixture: Fixture,
  actorUserId: number,
  label: string,
  active: boolean,
): Promise<number> {
  const code = `${fixture.prefix}-RESOURCE-${label}`;
  await execute(
    connection,
    `INSERT INTO ${DB_OWNER}.RESOURCES (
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
       :code,
       :resourceName,
       'EQUIPMENT',
       'UNIT',
       0,
       :active,
       SYSTIMESTAMP,
       SYSTIMESTAMP,
       :actorUserId,
       :actorUserId
     )`,
    {
      code,
      resourceName: `M8 live resource ${label}`,
      active: active ? 'Y' : 'N',
      actorUserId,
    },
  );
  const id = await requiredId(
    connection,
    `SELECT RESOURCE_ID AS "id"
       FROM ${DB_OWNER}.RESOURCES
      WHERE RESOURCE_CODE = :code`,
    { code },
  );
  fixture.ids.resourceIds.push(id);
  return id;
}

async function insertInventory(
  connection: DbConnection,
  fixture: Fixture,
  actorUserId: number,
  resourceId: number,
  teamId: number,
  label: string,
  quantityOnHand: number,
): Promise<number> {
  await execute(
    connection,
    `INSERT INTO ${DB_OWNER}.RESOURCE_INVENTORY (
       RESOURCE_ID,
       TEAM_ID,
       QUANTITY_ON_HAND,
       QUANTITY_RESERVED,
       CREATED_AT,
       UPDATED_AT,
       CREATED_BY_USER_ID,
       UPDATED_BY_USER_ID
     ) VALUES (
       :resourceId,
       :teamId,
       :quantityOnHand,
       0,
       SYSTIMESTAMP,
       SYSTIMESTAMP,
       :actorUserId,
       :actorUserId
     )`,
    { resourceId, teamId, quantityOnHand, actorUserId },
  );
  const id = await requiredId(
    connection,
    `SELECT MAX(INVENTORY_ID) AS "id"
       FROM ${DB_OWNER}.RESOURCE_INVENTORY
      WHERE RESOURCE_ID = :resourceId
        AND TEAM_ID = :teamId
        AND CREATED_BY_USER_ID = :actorUserId
        AND QUANTITY_ON_HAND = :quantityOnHand`,
    { resourceId, teamId, actorUserId, quantityOnHand },
  );
  fixture.ids.inventoryIds.push(id);
  void label;
  return id;
}

async function createScenario(
  fixture: Fixture,
  spec: ScenarioSpec,
  actorUserId: number,
): Promise<Scenario> {
  const scenario: Scenario = {
    incidents: [],
    teams: [],
    responders: [],
    vehicles: [],
    resources: [],
    inventories: [],
  };

  await withTransaction(
    'creating a synthetic M8 scenario',
    async (connection) => {
      for (let index = 0; index < spec.teamCount; index += 1) {
        scenario.teams.push(
          await insertTeam(connection, fixture, actorUserId, `T${index + 1}`),
        );
      }
      for (let index = 0; index < spec.incidentCount; index += 1) {
        scenario.incidents.push(
          await insertIncident(
            connection,
            fixture,
            actorUserId,
            `I${index + 1}`,
          ),
        );
      }
      const responderTeamIndexes =
        spec.responderTeamIndexes ??
        Array.from({ length: spec.teamCount }, (_, index) => index);
      for (let index = 0; index < responderTeamIndexes.length; index += 1) {
        scenario.responders.push(
          await insertResponder(
            connection,
            fixture,
            actorUserId,
            scenario.teams[responderTeamIndexes[index] as number] as number,
            `R${index + 1}`,
          ),
        );
      }
      const vehicleTeamIndexes =
        spec.vehicleTeamIndexes ??
        (spec.vehicleMode === 'SHARED_UNASSIGNED'
          ? [null]
          : Array.from({ length: spec.teamCount }, (_, index) => index));
      for (let index = 0; index < vehicleTeamIndexes.length; index += 1) {
        const teamIndex = vehicleTeamIndexes[index];
        scenario.vehicles.push(
          await insertVehicle(
            connection,
            fixture,
            actorUserId,
            teamIndex === null
              ? null
              : (scenario.teams[teamIndex as number] as number),
            teamIndex === null ? 'SHARED' : `V${index + 1}`,
          ),
        );
      }
      for (const inventory of spec.inventory ?? []) {
        const holderIndex = inventory.holderTeamIndex ?? 0;
        const resourceId = await insertResource(
          connection,
          fixture,
          actorUserId,
          inventory.label,
          inventory.active ?? true,
        );
        const inventoryId = await insertInventory(
          connection,
          fixture,
          actorUserId,
          resourceId,
          scenario.teams[holderIndex] as number,
          inventory.label,
          inventory.quantityOnHand,
        );
        scenario.resources.push(resourceId);
        scenario.inventories.push(inventoryId);
      }
    },
  );

  return scenario;
}

function currentOperator(): Operator {
  if (!operator) throw new Error('M8 live operator was not provisioned');
  return operator;
}

function currentApp(): INestApplication {
  if (!app) throw new Error('M8 live Nest application was not started');
  return app;
}

async function loginOperator(username: string): Promise<string> {
  const response = await request(currentApp().getHttpServer())
    .post('/api/auth/login')
    .send({ username, password: liveConfig.testPassword });
  if (response.status !== 200) {
    throw new Error('M8 live operator login failed');
  }
  const body = response.body as { accessToken?: unknown };
  if (typeof body.accessToken !== 'string' || body.accessToken.length === 0) {
    throw new Error('M8 live operator login returned no access token');
  }
  return body.accessToken;
}

async function postDispatch(
  path: string,
  body: object,
  idempotencyKey: string,
  correlationId?: string,
): Promise<request.Response> {
  let test = request(currentApp().getHttpServer())
    .post(path)
    .set('Authorization', `Bearer ${currentOperator().accessToken}`)
    .set('Idempotency-Key', idempotencyKey);
  if (correlationId) test = test.set('X-Correlation-Id', correlationId);
  return test.send(body) as unknown as request.Response;
}

async function postIncidentStatus(
  incidentId: number,
  statusCode: string,
  correlationId: string,
): Promise<request.Response> {
  return request(currentApp().getHttpServer())
    .post(`/api/incidents/${incidentId}/status`)
    .set('Authorization', `Bearer ${currentOperator().accessToken}`)
    .set('X-Correlation-Id', correlationId)
    .send({
      statusCode,
      changeReason: 'M8 live stale-incident fixture',
    }) as unknown as request.Response;
}

function extractDispatchId(response: request.Response): number {
  const body = response.body as {
    dispatch?: { dispatchId?: unknown };
    dispatchId?: unknown;
  };
  const raw = body.dispatch?.dispatchId ?? body.dispatchId;
  return numeric(raw);
}

function errorCode(response: request.Response): string | null {
  const body = response.body as { error?: { code?: unknown } };
  return typeof body.error?.code === 'string' ? body.error.code : null;
}

function assertNoOracleDiagnostic(response: request.Response): void {
  const serialized = JSON.stringify(response.body);
  expect(serialized).not.toMatch(/ORA-\d+|PKG_[A-Z_]+|deadlock|NOWAIT/i);
}

function assertControlledConflict(response: request.Response): void {
  expect([409, 423]).toContain(response.status);
  expect(errorCode(response)).toBeTruthy();
  assertNoOracleDiagnostic(response);
}

async function createRecommendation(
  fixture: Fixture,
  scenario: Scenario,
  index: number,
  resourceRequests: Array<{ inventoryId: number; quantity: number }> = [],
  vehicleIndex = index,
  teamIndex = index,
): Promise<number> {
  const idempotencyKey = rememberKey(fixture);
  const correlationId = rememberCorrelation(fixture);
  const response = await postDispatch(
    '/api/dispatches',
    {
      incidentId: scenario.incidents[index] as number,
      teamId: scenario.teams[teamIndex] as number,
      responderId: scenario.responders[index] as number,
      vehicleId: scenario.vehicles[vehicleIndex] as number,
      resourceRequests,
    },
    idempotencyKey,
    correlationId,
  );
  expect(response.status).toBe(201);
  const dispatchId = extractDispatchId(response);
  fixture.ids.dispatchIds.push(dispatchId);
  expect((await readDispatchState(dispatchId)).dispatchStatus).toBe(
    'RECOMMENDED',
  );
  return dispatchId;
}

async function approveDispatch(
  fixture: Fixture,
  dispatchId: number,
  resourceRequests: Array<{ inventoryId: number; quantity: number }>,
  correlationId?: string,
  idempotencyKey = rememberKey(fixture),
): Promise<request.Response> {
  const requestCorrelationId = rememberCorrelation(fixture, correlationId);
  return postDispatch(
    `/api/dispatches/${dispatchId}/approve`,
    { resourceRequests },
    idempotencyKey,
    requestCorrelationId,
  );
}

async function readDispatchState(dispatchId: number): Promise<DispatchState> {
  return withConnection(
    'reading authoritative dispatch state',
    async (connection) => {
      const row = await firstRow(
        connection,
        `SELECT d.STATUS_CODE AS "dispatchStatus",
              i.STATUS_CODE AS "incidentStatus",
              t.STATUS_CODE AS "teamStatus",
              r.STATUS_CODE AS "responderStatus",
              v.STATUS_CODE AS "vehicleStatus",
              (SELECT COUNT(*)
                 FROM ${DB_OWNER}.DISPATCH_RESOURCE_ALLOCATIONS a
                WHERE a.DISPATCH_ID = d.DISPATCH_ID
                  AND a.STATUS_CODE IN ('RESERVED', 'ISSUED')) AS "allocationCount",
              COALESCE((SELECT SUM(a.QUANTITY_RESERVED)
                          FROM ${DB_OWNER}.DISPATCH_RESOURCE_ALLOCATIONS a
                         WHERE a.DISPATCH_ID = d.DISPATCH_ID
                           AND a.STATUS_CODE IN ('RESERVED', 'ISSUED')), 0) AS "reservedQuantity",
              (SELECT COUNT(*)
                 FROM ${DB_OWNER}.AUDIT_LOG a
                WHERE a.ENTITY_TYPE = 'DISPATCH'
                  AND a.ENTITY_ID = d.DISPATCH_ID
                  AND a.ACTION_TYPE = 'APPROVE_DISPATCH') AS "approvalAuditCount",
              (SELECT COUNT(*)
                 FROM ${DB_OWNER}.AUDIT_LOG a
                WHERE a.ENTITY_TYPE = 'DISPATCH'
                  AND a.ENTITY_ID = d.DISPATCH_ID
                  AND a.ACTION_TYPE = 'MARK_EN_ROUTE') AS "enRouteAuditCount",
              (SELECT COUNT(*)
                 FROM ${DB_OWNER}.INCIDENT_STATUS_HISTORY h
                WHERE h.INCIDENT_ID = d.INCIDENT_ID) AS "incidentHistoryCount"
         FROM ${DB_OWNER}.DISPATCHES d
         JOIN ${DB_OWNER}.INCIDENTS i
           ON i.INCIDENT_ID = d.INCIDENT_ID
         JOIN ${DB_OWNER}.RESPONDER_TEAMS t
           ON t.TEAM_ID = d.TEAM_ID
         JOIN ${DB_OWNER}.RESPONDERS r
           ON r.RESPONDER_ID = d.RESPONDER_ID
         JOIN ${DB_OWNER}.VEHICLES v
           ON v.VEHICLE_ID = d.VEHICLE_ID
        WHERE d.DISPATCH_ID = :dispatchId`,
        { dispatchId },
      );
      if (!row) throw new Error('M8 live dispatch readback returned no row');
      return {
        dispatchStatus: text(row.dispatchStatus),
        incidentStatus: text(row.incidentStatus),
        teamStatus: text(row.teamStatus),
        responderStatus: text(row.responderStatus),
        vehicleStatus: text(row.vehicleStatus),
        allocationCount: numeric(row.allocationCount),
        reservedQuantity: numeric(row.reservedQuantity),
        approvalAuditCount: numeric(row.approvalAuditCount),
        enRouteAuditCount: numeric(row.enRouteAuditCount),
        incidentHistoryCount: numeric(row.incidentHistoryCount),
      };
    },
  );
}

async function readInventoryState(
  inventoryId: number,
): Promise<InventoryState> {
  return withConnection(
    'reading authoritative inventory state',
    async (connection) => {
      const row = await firstRow(
        connection,
        `SELECT QUANTITY_ON_HAND AS "quantityOnHand",
              QUANTITY_RESERVED AS "quantityReserved"
         FROM ${DB_OWNER}.RESOURCE_INVENTORY
        WHERE INVENTORY_ID = :inventoryId`,
        { inventoryId },
      );
      if (!row) throw new Error('M8 live inventory readback returned no row');
      return {
        quantityOnHand: numeric(row.quantityOnHand),
        quantityReserved: numeric(row.quantityReserved),
      };
    },
  );
}

async function readActiveAssignmentCount(
  column: 'TEAM_ID' | 'VEHICLE_ID',
  id: number,
): Promise<number> {
  return withConnection(
    'reading authoritative active assignment state',
    (connection) =>
      countRows(
        connection,
        `SELECT COUNT(*) AS "count"
         FROM ${DB_OWNER}.DISPATCHES
        WHERE ${column} = :id
          AND STATUS_CODE IN ('APPROVED', 'EN_ROUTE', 'ARRIVED')`,
        { id },
      ),
  );
}

async function readIdempotencyState(
  idempotencyKey: string,
): Promise<IdempotencyState | null> {
  return withConnection(
    'reading authoritative idempotency state',
    async (connection) => {
      const row = await firstRow(
        connection,
        `SELECT STATUS_CODE AS "statusCode",
              COMMAND_TYPE AS "commandType",
              ACTOR_USER_ID AS "actorUserId",
              RESULT_ENTITY_ID AS "resultEntityId",
              CORRELATION_ID AS "correlationId"
         FROM ${DB_OWNER}.IDEMPOTENCY_COMMANDS
        WHERE IDEMPOTENCY_KEY = :idempotencyKey`,
        { idempotencyKey },
      );
      if (!row) return null;
      return {
        statusCode: text(row.statusCode),
        commandType: text(row.commandType),
        actorUserId: numeric(row.actorUserId),
        resultEntityId:
          row.resultEntityId === null || row.resultEntityId === undefined
            ? null
            : numeric(row.resultEntityId),
        correlationId: text(row.correlationId),
      };
    },
  );
}

async function readAuditCorrelationCount(
  entityType: string,
  entityId: number,
  actionType: string,
  correlationId: string,
): Promise<number> {
  return withConnection(
    'reading authoritative audit correlation state',
    (connection) =>
      countRows(
        connection,
        `SELECT COUNT(*) AS "count"
         FROM ${DB_OWNER}.AUDIT_LOG
        WHERE ENTITY_TYPE = :entityType
          AND ENTITY_ID = :entityId
          AND ACTION_TYPE = :actionType
          AND CORRELATION_ID = :correlationId`,
        { entityType, entityId, actionType, correlationId },
      ),
  );
}

function boundList<T extends string | number>(
  values: readonly T[],
  prefix: string,
): { clause: string; binds: oracledb.BindParameters } {
  const binds: Record<string, T> = {};
  const names = values.map((value, index) => {
    const name = `${prefix}${index}`;
    binds[name] = value;
    return `:${name}`;
  });
  return { clause: names.join(', '), binds };
}

async function deleteByNumberIds(
  connection: DbConnection,
  table: string,
  column: string,
  ids: readonly number[],
): Promise<void> {
  if (ids.length === 0) return;
  const { clause, binds } = boundList(ids, 'id');
  await execute(
    connection,
    `DELETE FROM ${DB_OWNER}.${table} WHERE ${column} IN (${clause})`,
    binds,
  );
}

async function deleteByStringValues(
  connection: DbConnection,
  table: string,
  column: string,
  values: readonly string[],
): Promise<void> {
  if (values.length === 0) return;
  const { clause, binds } = boundList(values, 'value');
  await execute(
    connection,
    `DELETE FROM ${DB_OWNER}.${table} WHERE ${column} IN (${clause})`,
    binds,
  );
}

function allFixtureEntityIds(fixture: Fixture): number[] {
  return [
    ...fixture.ids.teamIds,
    ...fixture.ids.responderIds,
    ...fixture.ids.vehicleIds,
    ...fixture.ids.resourceIds,
    ...fixture.ids.inventoryIds,
    ...fixture.ids.incidentIds,
    ...fixture.ids.dispatchIds,
  ];
}

async function cleanupFixture(fixture: Fixture): Promise<void> {
  await withTransaction(
    'cleaning exact synthetic M8 rows',
    async (connection) => {
      const actorIds = [
        ...new Set([
          ...fixture.ids.userIds,
          ...(operator ? [operator.userId] : []),
        ]),
      ];
      const allocationIds =
        fixture.ids.dispatchIds.length === 0
          ? []
          : (
              await rows(
                connection,
                `SELECT ALLOCATION_ID AS "id"
                 FROM ${DB_OWNER}.DISPATCH_RESOURCE_ALLOCATIONS
                WHERE DISPATCH_ID IN (${boundList(fixture.ids.dispatchIds, 'dispatch').clause})`,
                boundList(fixture.ids.dispatchIds, 'dispatch').binds,
              )
            ).map((row) => numeric(row.id));
      const incidentHistoryIds =
        fixture.ids.incidentIds.length === 0 || actorIds.length === 0
          ? []
          : (
              await rows(
                connection,
                `SELECT STATUS_HISTORY_ID AS "id"
                 FROM ${DB_OWNER}.INCIDENT_STATUS_HISTORY
                WHERE INCIDENT_ID IN (${boundList(fixture.ids.incidentIds, 'incident').clause})
                  AND CHANGED_BY_USER_ID IN (${boundList(actorIds, 'historyUser').clause})`,
                {
                  ...boundList(fixture.ids.incidentIds, 'incident').binds,
                  ...boundList(actorIds, 'historyUser').binds,
                },
              )
            ).map((row) => numeric(row.id));

      const entityIds = [
        ...new Set([...allFixtureEntityIds(fixture), ...allocationIds]),
      ];
      const auditIds =
        fixture.correlationIds.length === 0 ||
        actorIds.length === 0 ||
        entityIds.length === 0
          ? []
          : (
              await rows(
                connection,
                `SELECT AUDIT_ID AS "id"
                 FROM ${DB_OWNER}.AUDIT_LOG
                WHERE ACTOR_USER_ID IN (${boundList(actorIds, 'auditUser').clause})
                  AND CORRELATION_ID IN (${boundList(fixture.correlationIds, 'correlation').clause})
                  AND ENTITY_ID IN (${boundList(entityIds, 'entity').clause})`,
                {
                  ...boundList(actorIds, 'auditUser').binds,
                  ...boundList(fixture.correlationIds, 'correlation').binds,
                  ...boundList(entityIds, 'entity').binds,
                },
              )
            ).map((row) => numeric(row.id));

      await deleteByNumberIds(connection, 'AUDIT_LOG', 'AUDIT_ID', auditIds);
      await deleteByNumberIds(
        connection,
        'INCIDENT_STATUS_HISTORY',
        'STATUS_HISTORY_ID',
        incidentHistoryIds,
      );
      await deleteByStringValues(
        connection,
        'IDEMPOTENCY_COMMANDS',
        'IDEMPOTENCY_KEY',
        fixture.idempotencyKeys,
      );
      await deleteByNumberIds(
        connection,
        'DISPATCH_RESOURCE_ALLOCATIONS',
        'ALLOCATION_ID',
        allocationIds,
      );
      await deleteByNumberIds(
        connection,
        'DISPATCHES',
        'DISPATCH_ID',
        fixture.ids.dispatchIds,
      );
      await deleteByNumberIds(
        connection,
        'INCIDENTS',
        'INCIDENT_ID',
        fixture.ids.incidentIds,
      );
      if (fixture.ids.inventoryIds.length > 0) {
        const movementBinds = boundList(fixture.ids.inventoryIds, 'movementInventory');
        await execute(
          connection,
          `DELETE FROM ${DB_OWNER}.RESOURCE_MOVEMENTS
            WHERE INVENTORY_ID IN (${movementBinds.clause})`,
          movementBinds.binds,
        );
      }
      await deleteByNumberIds(
        connection,
        'RESOURCE_INVENTORY',
        'INVENTORY_ID',
        fixture.ids.inventoryIds,
      );
      await deleteByNumberIds(
        connection,
        'RESPONDERS',
        'RESPONDER_ID',
        fixture.ids.responderIds,
      );
      await deleteByNumberIds(
        connection,
        'VEHICLES',
        'VEHICLE_ID',
        fixture.ids.vehicleIds,
      );
      await deleteByNumberIds(
        connection,
        'RESPONDER_TEAMS',
        'TEAM_ID',
        fixture.ids.teamIds,
      );
      await deleteByNumberIds(
        connection,
        'RESOURCES',
        'RESOURCE_ID',
        fixture.ids.resourceIds,
      );
      await deleteByNumberIds(
        connection,
        'USERS',
        'USER_ID',
        fixture.ids.userIds,
      );
    },
  );
}

describe('M8 live Oracle/Nest operational response gate', () => {
  beforeAll(async () => {
    await runPreflight();
    previousNodeEnvironment = process.env.NODE_ENV;
    process.env.NODE_ENV = 'm8-live';

    const authFixture = newFixture();
    operator = await createOperator(authFixture);

    try {
      app = await NestFactory.create(AppModule, { logger: false });
      await app.init();
      operator.accessToken = await loginOperator(operator.username);
    } catch {
      throw new Error(
        'M8 live Nest application could not start against Oracle',
      );
    }
  });

  afterAll(async () => {
    if (app) {
      try {
        await app.close();
      } catch {
        // Preserve the test result; cleanup below still attempts exact rows.
      }
      app = undefined;
    }

    let cleanupFailed = false;
    try {
      for (const fixture of [...fixtures].reverse()) {
        try {
          await cleanupFixture(fixture);
        } catch {
          cleanupFailed = true;
        }
      }
    } finally {
      operator = undefined;
      if (previousNodeEnvironment === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = previousNodeEnvironment;
      }
    }
    if (cleanupFailed) {
      throw new Error('M8 live exact-fixture cleanup failed');
    }
  });

  it('proves create-recommendation idempotency and rejects mismatched key reuse', async () => {
    const fixture = newFixture();
    const scenario = await createScenario(
      fixture,
      {
        incidentCount: 1,
        teamCount: 1,
        vehicleMode: 'PER_TEAM',
      },
      currentOperator().userId,
    );
    try {
      const key = rememberKey(fixture);
      const correlationId = rememberCorrelation(fixture);
      const createBody = {
        incidentId: scenario.incidents[0] as number,
        teamId: scenario.teams[0] as number,
        responderId: scenario.responders[0] as number,
        vehicleId: scenario.vehicles[0] as number,
        resourceRequests: [],
      };
      const first = await postDispatch(
        '/api/dispatches',
        createBody,
        key,
        correlationId,
      );
      expect(first.status).toBe(201);
      expect(first.headers['x-correlation-id']).toBe(correlationId);
      const dispatchId = extractDispatchId(first);
      fixture.ids.dispatchIds.push(dispatchId);
      const firstState = await readDispatchState(dispatchId);
      expect(firstState.dispatchStatus).toBe('RECOMMENDED');

      const replay = await postDispatch(
        '/api/dispatches',
        createBody,
        key,
        `${fixture.prefix}-REPLAY`,
      );
      expect(replay.status).toBe(201);
      expect(extractDispatchId(replay)).toBe(dispatchId);
      const replayState = await readDispatchState(dispatchId);
      expect(replayState).toEqual(firstState);

      const mismatch = await postDispatch(
        '/api/dispatches',
        {
          ...createBody,
          resourceRequests: [{ inventoryId: 999999999, quantity: 1 }],
        },
        key,
        `${fixture.prefix}-MISMATCH`,
      );
      expect(mismatch.status).toBe(409);
      expect(errorCode(mismatch)).toBe('IDEMPOTENCY_CONFLICT');
      assertNoOracleDiagnostic(mismatch);

      const finalState = await readDispatchState(dispatchId);
      expect(finalState).toEqual(firstState);
      const idempotency = await readIdempotencyState(key);
      expect(idempotency).toEqual({
        statusCode: 'COMPLETED',
        commandType: 'DISPATCH_CREATE_RECOMMENDATION',
        actorUserId: currentOperator().userId,
        resultEntityId: dispatchId,
        correlationId,
      });
      expect(
        await readAuditCorrelationCount(
          'DISPATCH',
          dispatchId,
          'CREATE_RECOMMENDATION',
          correlationId,
        ),
      ).toBe(1);
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it('proves approval idempotency, one allocation, and generated correlation readback', async () => {
    const fixture = newFixture();
    const scenario = await createScenario(
      fixture,
      {
        incidentCount: 1,
        teamCount: 1,
        vehicleMode: 'PER_TEAM',
        inventory: [{ label: 'APPROVAL', quantityOnHand: 10 }],
      },
      currentOperator().userId,
    );
    try {
      const dispatchId = await createRecommendation(fixture, scenario, 0);
      const approvalKey = rememberKey(fixture);
      const requestBody = [
        { inventoryId: scenario.inventories[0] as number, quantity: 2 },
      ];
      const first = await approveDispatch(
        fixture,
        dispatchId,
        requestBody,
        undefined,
        approvalKey,
      );
      expect(first.status).toBe(200);
      const generatedCorrelation = first.headers['x-correlation-id'];
      expect(typeof generatedCorrelation).toBe('string');
      expect(generatedCorrelation).toMatch(
        /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/,
      );
      if (typeof generatedCorrelation !== 'string')
        throw new Error('M8 live approval response omitted correlation id');
      rememberCorrelation(fixture, generatedCorrelation);
      const firstState = await readDispatchState(dispatchId);
      expect(firstState.dispatchStatus).toBe('APPROVED');
      expect(firstState.allocationCount).toBe(1);
      expect(firstState.reservedQuantity).toBe(2);

      const replay = await approveDispatch(
        fixture,
        dispatchId,
        requestBody,
        `${fixture.prefix}-REPLAY`,
        approvalKey,
      );
      expect(replay.status).toBe(200);
      expect(extractDispatchId(replay)).toBe(dispatchId);
      const replayState = await readDispatchState(dispatchId);
      expect(replayState).toEqual(firstState);

      const idempotency = await readIdempotencyState(approvalKey);
      expect(idempotency).toEqual({
        statusCode: 'COMPLETED',
        commandType: 'DISPATCH_APPROVE',
        actorUserId: currentOperator().userId,
        resultEntityId: dispatchId,
        correlationId: generatedCorrelation,
      });
      expect(
        await readAuditCorrelationCount(
          'DISPATCH',
          dispatchId,
          'APPROVE_DISPATCH',
          generatedCorrelation,
        ),
      ).toBe(1);
      expect(
        (await readInventoryState(scenario.inventories[0] as number))
          .quantityReserved,
      ).toBe(2);
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it('allows at most one concurrent approval for the same team', async () => {
    const fixture = newFixture();
    const scenario = await createScenario(
      fixture,
      {
        incidentCount: 2,
        teamCount: 1,
        vehicleMode: 'PER_TEAM',
        responderTeamIndexes: [0, 0],
        vehicleTeamIndexes: [0, 0],
      },
      currentOperator().userId,
    );
    try {
      const dispatchA = await createRecommendation(
        fixture,
        scenario,
        0,
        [],
        0,
        0,
      );
      const dispatchB = await createRecommendation(
        fixture,
        scenario,
        1,
        [],
        0,
        0,
      );
      const approvalAKey = rememberKey(fixture);
      const approvalBKey = rememberKey(fixture);
      const approvalA = approveDispatch(
        fixture,
        dispatchA,
        [],
        undefined,
        approvalAKey,
      );
      const approvalB = approveDispatch(
        fixture,
        dispatchB,
        [],
        undefined,
        approvalBKey,
      );
      const responses = await Promise.all([approvalA, approvalB]);
      const successes = responses.filter((response) => response.status === 200);
      const conflicts = responses.filter((response) => response.status !== 200);
      expect(successes).toHaveLength(1);
      expect(conflicts).toHaveLength(1);
      assertControlledConflict(conflicts[0] as request.Response);

      const stateA = await readDispatchState(dispatchA);
      const stateB = await readDispatchState(dispatchB);
      expect(
        [stateA.dispatchStatus, stateB.dispatchStatus].filter(
          (value) => value === 'APPROVED',
        ),
      ).toHaveLength(1);
      expect(
        [stateA.dispatchStatus, stateB.dispatchStatus].filter(
          (value) => value === 'RECOMMENDED',
        ),
      ).toHaveLength(1);
      expect(
        await readActiveAssignmentCount('TEAM_ID', scenario.teams[0] as number),
      ).toBe(1);
      expect(
        stateA.incidentStatus === 'IN_PROGRESS' ||
          stateB.incidentStatus === 'IN_PROGRESS',
      ).toBe(true);
      expect(
        (await readIdempotencyState(approvalAKey).then(
          (value) => value?.statusCode ?? null,
        )) === 'COMPLETED' ||
          (await readIdempotencyState(approvalBKey).then(
            (value) => value?.statusCode ?? null,
          )) === 'COMPLETED',
      ).toBe(true);
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it('allows at most one concurrent approval for a shared unassigned vehicle across teams', async () => {
    const fixture = newFixture();
    const scenario = await createScenario(
      fixture,
      {
        incidentCount: 2,
        teamCount: 2,
        vehicleMode: 'SHARED_UNASSIGNED',
      },
      currentOperator().userId,
    );
    try {
      const sharedVehicle = scenario.vehicles[0] as number;
      const dispatchA = await createRecommendation(fixture, scenario, 0, [], 0);
      const dispatchB = await createRecommendation(fixture, scenario, 1, [], 0);
      const approvalAKey = rememberKey(fixture);
      const approvalBKey = rememberKey(fixture);
      const responses = await Promise.all([
        approveDispatch(fixture, dispatchA, [], undefined, approvalAKey),
        approveDispatch(fixture, dispatchB, [], undefined, approvalBKey),
      ]);
      const successes = responses.filter((response) => response.status === 200);
      const conflicts = responses.filter((response) => response.status !== 200);
      expect(successes).toHaveLength(1);
      expect(conflicts).toHaveLength(1);
      assertControlledConflict(conflicts[0] as request.Response);

      const stateA = await readDispatchState(dispatchA);
      const stateB = await readDispatchState(dispatchB);
      expect(
        [stateA.dispatchStatus, stateB.dispatchStatus].filter(
          (value) => value === 'APPROVED',
        ),
      ).toHaveLength(1);
      expect(await readActiveAssignmentCount('VEHICLE_ID', sharedVehicle)).toBe(
        1,
      );
      const approvedState = responses[0]?.status === 200 ? stateA : stateB;
      const pendingState = responses[0]?.status === 200 ? stateB : stateA;
      expect(approvedState).toMatchObject({
        dispatchStatus: 'APPROVED',
        allocationCount: 0,
        reservedQuantity: 0,
      });
      expect(pendingState.dispatchStatus).toBe('RECOMMENDED');
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it('prevents concurrent inventory oversubscription and safely retries a NOWAIT loser', async () => {
    const fixture = newFixture();
    const scenario = await createScenario(
      fixture,
      {
        incidentCount: 2,
        teamCount: 2,
        vehicleMode: 'PER_TEAM',
        inventory: [{ label: 'OVERSUBSCRIPTION', quantityOnHand: 10 }],
      },
      currentOperator().userId,
    );
    try {
      const dispatchA = await createRecommendation(fixture, scenario, 0);
      const dispatchB = await createRecommendation(fixture, scenario, 1);
      const inventoryId = scenario.inventories[0] as number;
      const keyA = rememberKey(fixture);
      const keyB = rememberKey(fixture);
      const responses = await Promise.all([
        approveDispatch(
          fixture,
          dispatchA,
          [{ inventoryId, quantity: 8 }],
          undefined,
          keyA,
        ),
        approveDispatch(
          fixture,
          dispatchB,
          [{ inventoryId, quantity: 7 }],
          undefined,
          keyB,
        ),
      ]);
      const successes = responses.filter((response) => response.status === 200);
      const losers = responses.filter((response) => response.status !== 200);
      expect(successes).toHaveLength(1);
      expect(losers).toHaveLength(1);
      assertControlledConflict(losers[0] as request.Response);

      const loserIndex = responses[0]?.status === 200 ? 1 : 0;
      const loserKey = loserIndex === 0 ? keyA : keyB;
      const loserQuantity = loserIndex === 0 ? 8 : 7;
      if (responses[loserIndex]?.status === 423) {
        const retry = await approveDispatch(
          fixture,
          loserIndex === 0 ? dispatchA : dispatchB,
          [{ inventoryId, quantity: loserQuantity }],
          rememberCorrelation(fixture),
          loserKey,
        );
        expect(retry.status).toBe(409);
        expect(errorCode(retry)).toBe('INSUFFICIENT_RESOURCE');
        assertNoOracleDiagnostic(retry);
      }

      const inventory = await readInventoryState(inventoryId);
      expect(inventory.quantityReserved).toBeLessThanOrEqual(10);
      const stateA = await readDispatchState(dispatchA);
      const stateB = await readDispatchState(dispatchB);
      expect(stateA.reservedQuantity + stateB.reservedQuantity).toBe(
        inventory.quantityReserved,
      );
      expect(stateA.reservedQuantity + stateB.reservedQuantity).toBeGreaterThan(
        0,
      );
      expect(await readIdempotencyState(loserKey)).toBeNull();
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it('uses deterministic inventory ordering for inverse client request order', async () => {
    const fixture = newFixture();
    const scenario = await createScenario(
      fixture,
      {
        incidentCount: 2,
        teamCount: 2,
        vehicleMode: 'PER_TEAM',
        inventory: [
          { label: 'ORDER-A', quantityOnHand: 10 },
          { label: 'ORDER-B', quantityOnHand: 10 },
        ],
      },
      currentOperator().userId,
    );
    try {
      const dispatchA = await createRecommendation(fixture, scenario, 0);
      const dispatchB = await createRecommendation(fixture, scenario, 1);
      const inventoryA = scenario.inventories[0] as number;
      const inventoryB = scenario.inventories[1] as number;
      const keyA = rememberKey(fixture);
      const keyB = rememberKey(fixture);
      const responses = await Promise.all([
        approveDispatch(
          fixture,
          dispatchA,
          [
            { inventoryId: inventoryB, quantity: 1 },
            { inventoryId: inventoryA, quantity: 1 },
          ],
          undefined,
          keyA,
        ),
        approveDispatch(
          fixture,
          dispatchB,
          [
            { inventoryId: inventoryA, quantity: 1 },
            { inventoryId: inventoryB, quantity: 1 },
          ],
          undefined,
          keyB,
        ),
      ]);
      for (const response of responses) {
        if (response.status !== 200) {
          assertControlledConflict(response);
          expect(errorCode(response)).toBe('LOCK_CONFLICT');
        }
      }
      expect(responses.some((response) => response.status === 200)).toBe(true);
      const inventoryStateA = await readInventoryState(inventoryA);
      const inventoryStateB = await readInventoryState(inventoryB);
      expect(inventoryStateA.quantityReserved).toBeLessThanOrEqual(10);
      expect(inventoryStateB.quantityReserved).toBeLessThanOrEqual(10);
      for (const [response, dispatchId] of [
        [responses[0], dispatchA] as const,
        [responses[1], dispatchB] as const,
      ]) {
        const state = await readDispatchState(dispatchId);
        if (response?.status === 200) {
          expect(state).toMatchObject({
            dispatchStatus: 'APPROVED',
            allocationCount: 2,
            reservedQuantity: 2,
          });
        } else {
          expect(state).toMatchObject({
            dispatchStatus: 'RECOMMENDED',
            allocationCount: 0,
            reservedQuantity: 0,
          });
        }
      }
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it('rejects approval after a committed incident closure without partial state', async () => {
    const fixture = newFixture();
    const scenario = await createScenario(
      fixture,
      {
        incidentCount: 1,
        teamCount: 1,
        vehicleMode: 'PER_TEAM',
        inventory: [{ label: 'STALE', quantityOnHand: 10 }],
      },
      currentOperator().userId,
    );
    try {
      const dispatchId = await createRecommendation(fixture, scenario, 0);
      const incidentId = scenario.incidents[0] as number;
      for (const statusCode of [
        'ACKNOWLEDGED',
        'IN_PROGRESS',
        'RESOLVED',
        'CLOSED',
      ]) {
        const response = await postIncidentStatus(
          incidentId,
          statusCode,
          rememberCorrelation(fixture),
        );
        expect(response.status).toBe(200);
        expect((await readDispatchState(dispatchId)).incidentStatus).toBe(
          statusCode,
        );
      }
      const before = await readDispatchState(dispatchId);
      expect(before).toMatchObject({
        dispatchStatus: 'RECOMMENDED',
        incidentStatus: 'CLOSED',
        teamStatus: 'ACTIVE',
        responderStatus: 'AVAILABLE',
        vehicleStatus: 'AVAILABLE',
        allocationCount: 0,
        reservedQuantity: 0,
        approvalAuditCount: 0,
      });

      const approvalKey = rememberKey(fixture);
      const response = await approveDispatch(
        fixture,
        dispatchId,
        [{ inventoryId: scenario.inventories[0] as number, quantity: 1 }],
        rememberCorrelation(fixture),
        approvalKey,
      );
      expect(response.status).toBe(409);
      expect(errorCode(response)).toBe('INVALID_STATE_TRANSITION');
      assertNoOracleDiagnostic(response);
      const after = await readDispatchState(dispatchId);
      expect(after).toEqual(before);
      expect(await readIdempotencyState(approvalKey)).toBeNull();
      expect(
        await readInventoryState(scenario.inventories[0] as number),
      ).toMatchObject({
        quantityOnHand: 10,
        quantityReserved: 0,
      });
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it('rolls back earlier reservations and all dependent state when a later resource is inactive', async () => {
    const fixture = newFixture();
    const scenario = await createScenario(
      fixture,
      {
        incidentCount: 1,
        teamCount: 1,
        vehicleMode: 'PER_TEAM',
        inventory: [
          { label: 'ROLLBACK-A', quantityOnHand: 10, active: true },
          { label: 'ROLLBACK-B', quantityOnHand: 10, active: false },
        ],
      },
      currentOperator().userId,
    );
    try {
      const dispatchId = await createRecommendation(fixture, scenario, 0);
      const inventoryA = scenario.inventories[0] as number;
      const inventoryB = scenario.inventories[1] as number;
      expect(inventoryA).toBeLessThan(inventoryB);
      const before = await readDispatchState(dispatchId);
      const approvalKey = rememberKey(fixture);
      const response = await approveDispatch(
        fixture,
        dispatchId,
        [
          { inventoryId: inventoryA, quantity: 2 },
          { inventoryId: inventoryB, quantity: 2 },
        ],
        rememberCorrelation(fixture),
        approvalKey,
      );
      expect([400, 404, 409, 423]).toContain(response.status);
      expect(errorCode(response)).toBeTruthy();
      assertNoOracleDiagnostic(response);

      const after = await readDispatchState(dispatchId);
      expect(after).toEqual(before);
      expect(await readIdempotencyState(approvalKey)).toBeNull();
      expect(await readInventoryState(inventoryA)).toEqual({
        quantityOnHand: 10,
        quantityReserved: 0,
      });
      expect(await readInventoryState(inventoryB)).toEqual({
        quantityOnHand: 10,
        quantityReserved: 0,
      });
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it('returns authoritative state for an exact en-route retry without a second transition', async () => {
    const fixture = newFixture();
    const scenario = await createScenario(
      fixture,
      {
        incidentCount: 1,
        teamCount: 1,
        vehicleMode: 'PER_TEAM',
      },
      currentOperator().userId,
    );
    try {
      const dispatchId = await createRecommendation(fixture, scenario, 0);
      const approval = await approveDispatch(
        fixture,
        dispatchId,
        [],
        rememberCorrelation(fixture),
      );
      expect(approval.status).toBe(200);
      const key = rememberKey(fixture);
      const correlationId = rememberCorrelation(fixture);
      const first = await postDispatch(
        `/api/dispatches/${dispatchId}/en-route`,
        {},
        key,
        correlationId,
      );
      expect(first.status).toBe(200);
      expect(first.headers['x-correlation-id']).toBe(correlationId);
      const firstState = await readDispatchState(dispatchId);
      expect(firstState.dispatchStatus).toBe('EN_ROUTE');

      const replay = await postDispatch(
        `/api/dispatches/${dispatchId}/en-route`,
        {},
        key,
        `${fixture.prefix}-REPLAY`,
      );
      expect(replay.status).toBe(200);
      expect(extractDispatchId(replay)).toBe(dispatchId);
      const replayState = await readDispatchState(dispatchId);
      expect(replayState).toEqual(firstState);
      expect(replayState.enRouteAuditCount).toBe(1);
      expect(await readIdempotencyState(key)).toEqual({
        statusCode: 'COMPLETED',
        commandType: 'DISPATCH_EN_ROUTE',
        actorUserId: currentOperator().userId,
        resultEntityId: dispatchId,
        correlationId,
      });
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it('proves the authenticated M6 report-to-incident operational flow against Oracle', async () => {
    const fixture = newFixture();
    const sosReportIds: number[] = [];
    let incidentId: number | undefined;
    try {
      const scenario = await createScenario(
        fixture,
        {
          incidentCount: 0,
          teamCount: 1,
          vehicleMode: 'PER_TEAM',
          inventory: [{ label: 'M6-FLOW', quantityOnHand: 5 }],
        },
        currentOperator().userId,
      );

      const inactiveUsername = `${fixture.prefix}-INACTIVE`;
      const citizenUsername = `${fixture.prefix}-CITIZEN`;
      const passwordHash = await bcrypt.hash(liveConfig.testPassword, 10);
      await withTransaction('creating M6 authorization fixtures', async (connection) => {
        for (const [username, roleCode, statusCode] of [
          [inactiveUsername, 'OPERATOR', 'DISABLED'],
          [citizenUsername, 'CITIZEN', 'ACTIVE'],
        ] as const) {
          await execute(
            connection,
            `INSERT INTO ${DB_OWNER}.USERS (
               USERNAME, EMAIL, DISPLAY_NAME, ROLE_CODE, STATUS_CODE,
               PASSWORD_HASH, CREATED_AT, UPDATED_AT
             ) VALUES (
               :username, :email, :displayName, :roleCode, :statusCode,
               :passwordHash, SYSTIMESTAMP, SYSTIMESTAMP
             )`,
            {
              username,
              email: `${username.toLowerCase()}@example.test`,
              displayName: `M6 live ${roleCode.toLowerCase()}`,
              roleCode,
              statusCode,
              passwordHash,
            },
          );
          fixture.ids.userIds.push(
            await requiredId(
              connection,
              `SELECT USER_ID AS "id" FROM ${DB_OWNER}.USERS WHERE USERNAME = :username`,
              { username },
            ),
          );
        }
      });

      const citizenLogin = await request(currentApp().getHttpServer())
        .post('/api/auth/login')
        .send({ username: citizenUsername, password: liveConfig.testPassword });
      expect(citizenLogin.status).toBe(401);
      const citizenUserId = fixture.ids.userIds[fixture.ids.userIds.length - 1];
      const citizenToken = await currentApp()
        .get(JwtTokenService)
        .sign(citizenUserId, 1);
      const inactiveLogin = await request(currentApp().getHttpServer())
        .post('/api/auth/login')
        .send({ username: inactiveUsername, password: liveConfig.testPassword });
      expect(inactiveLogin.status).toBe(401);

      expect(
        (await request(currentApp().getHttpServer()).get('/api/incidents')).status,
      ).toBe(401);
      expect(
        (
          await request(currentApp().getHttpServer())
            .get('/api/incidents')
            .set('Authorization', `Bearer ${citizenToken}`)
        ).status,
      ).toBe(401);

      const reportPayload = (suffix: string) => ({
        clientReportId: `${fixture.prefix}-${suffix}`,
        emergencyType: 'FIRE',
        peopleCount: 2,
        reportedAt: new Date(Date.now() - 5_000).toISOString(),
        latitude: 14.676,
        longitude: 121.0437,
        gpsAccuracyMeters: 8,
        description: `Synthetic M6 report ${suffix}`,
      });
      const firstReport = await request(currentApp().getHttpServer())
        .post('/api/sos')
        .send(reportPayload('REPORT-A'));
      expect(firstReport.status).toBe(201);
      const firstReportId = numeric(firstReport.body.sosReportId);
      sosReportIds.push(firstReportId);
      expect(firstReport.body.status).toBe('RECEIVED');

      const secondReport = await request(currentApp().getHttpServer())
        .post('/api/sos')
        .send(reportPayload('REPORT-B'));
      expect(secondReport.status).toBe(201);
      const secondReportId = numeric(secondReport.body.sosReportId);
      sosReportIds.push(secondReportId);

      const me = await request(currentApp().getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${currentOperator().accessToken}`)
        .expect(200);
      expect(me.body.user.userId).toBe(currentOperator().userId);
      expect(
        (
          await request(currentApp().getHttpServer())
            .get('/api/incidents')
            .set('Authorization', `Bearer ${currentOperator().accessToken}`)
        ).status,
      ).toBe(200);

      const spoofed = await request(currentApp().getHttpServer())
        .post('/api/incidents/from-report')
        .set('Authorization', `Bearer ${currentOperator().accessToken}`)
        .send({
          sosReportId: firstReportId,
          title: 'Synthetic M6 incident',
          summary: 'Report-to-incident flow',
          priorityCode: 'HIGH',
          actorUserId: 999999,
        });
      expect(spoofed.status).toBe(400);

      const created = await request(currentApp().getHttpServer())
        .post('/api/incidents/from-report')
        .set('Authorization', `Bearer ${currentOperator().accessToken}`)
        .set('X-Correlation-Id', rememberCorrelation(fixture))
        .send({
          sosReportId: firstReportId,
          title: 'Synthetic M6 incident',
          summary: 'Report-to-incident flow',
          priorityCode: 'HIGH',
        });
      expect(created.status).toBe(201);
      incidentId = numeric(created.body.incidentId);
      fixture.ids.incidentIds.push(incidentId);
      expect(created.body.linkedReports).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ sosReportId: firstReportId, linkType: 'PRIMARY' }),
        ]),
      );

      const detail = await request(currentApp().getHttpServer())
        .get(`/api/incidents/${incidentId}`)
        .set('Authorization', `Bearer ${currentOperator().accessToken}`)
        .expect(200);
      expect(detail.body.incidentId).toBe(incidentId);
      expect(detail.body.linkedReports).toHaveLength(1);

      const linked = await request(currentApp().getHttpServer())
        .post(`/api/incidents/${incidentId}/reports`)
        .set('Authorization', `Bearer ${currentOperator().accessToken}`)
        .set('X-Correlation-Id', rememberCorrelation(fixture))
        .send({ sosReportId: secondReportId, linkType: 'RELATED' });
      expect(linked.status).toBe(200);
      expect(linked.body.linkedReports).toHaveLength(2);

      const duplicate = await request(currentApp().getHttpServer())
        .post(`/api/incidents/${incidentId}/reports`)
        .set('Authorization', `Bearer ${currentOperator().accessToken}`)
        .send({ sosReportId: secondReportId, linkType: 'RELATED' });
      expect(duplicate.status).toBe(409);
      assertNoOracleDiagnostic(duplicate);

      const priority = await request(currentApp().getHttpServer())
        .post(`/api/incidents/${incidentId}/priority`)
        .set('Authorization', `Bearer ${currentOperator().accessToken}`)
        .set('X-Correlation-Id', rememberCorrelation(fixture))
        .send({ priorityCode: 'CRITICAL' });
      expect(priority.status).toBe(200);
      expect(priority.body.priorityCode).toBe('CRITICAL');

      const invalidTransition = await request(currentApp().getHttpServer())
        .post(`/api/incidents/${incidentId}/status`)
        .set('Authorization', `Bearer ${currentOperator().accessToken}`)
        .send({ statusCode: 'CLOSED', changeReason: 'invalid direct close' });
      expect(invalidTransition.status).toBe(409);
      assertNoOracleDiagnostic(invalidTransition);

      const acknowledged = await request(currentApp().getHttpServer())
        .post(`/api/incidents/${incidentId}/status`)
        .set('Authorization', `Bearer ${currentOperator().accessToken}`)
        .set('X-Correlation-Id', rememberCorrelation(fixture))
        .send({ statusCode: 'ACKNOWLEDGED', changeReason: 'operator accepted report' });
      expect(acknowledged.status).toBe(200);
      expect(acknowledged.body.statusCode).toBe('ACKNOWLEDGED');

      const timeline = await request(currentApp().getHttpServer())
        .get(`/api/incidents/${incidentId}/timeline`)
        .set('Authorization', `Bearer ${currentOperator().accessToken}`)
        .expect(200);
      expect(timeline.body.timeline.length).toBeGreaterThanOrEqual(2);

      for (const path of [
        '/api/assets/teams',
        '/api/assets/responders',
        '/api/assets/vehicles',
        '/api/facilities/hospitals',
        '/api/facilities/evacuation-centers',
        '/api/resources/inventory',
      ]) {
        const response = await request(currentApp().getHttpServer())
          .get(path)
          .set('Authorization', `Bearer ${currentOperator().accessToken}`);
        expect(response.status, `${path} ${JSON.stringify(response.body)}`).toBe(200);
        expect(Array.isArray(response.body), `${path} ${JSON.stringify(response.body)}`).toBe(true);
      }

      const beforeAvailability = await withConnection(
        'reading M6 recommendation availability',
        (connection) =>
          firstRow(
            connection,
            `SELECT t.STATUS_CODE AS "teamStatus",
                    r.STATUS_CODE AS "responderStatus",
                    v.STATUS_CODE AS "vehicleStatus",
                    i.QUANTITY_RESERVED AS "quantityReserved"
               FROM ${DB_OWNER}.RESPONDER_TEAMS t
               JOIN ${DB_OWNER}.RESPONDERS r ON r.TEAM_ID = t.TEAM_ID
               JOIN ${DB_OWNER}.VEHICLES v ON v.TEAM_ID = t.TEAM_ID
               JOIN ${DB_OWNER}.RESOURCE_INVENTORY i ON i.TEAM_ID = t.TEAM_ID
              WHERE t.TEAM_ID = :teamId
                AND r.RESPONDER_ID = :responderId
                AND v.VEHICLE_ID = :vehicleId
                AND i.INVENTORY_ID = :inventoryId`,
            {
              teamId: scenario.teams[0],
              responderId: scenario.responders[0],
              vehicleId: scenario.vehicles[0],
              inventoryId: scenario.inventories[0],
            },
          ),
      );
      expect(beforeAvailability).toBeTruthy();

      const recommendation = await postDispatch(
        '/api/dispatches',
        {
          incidentId,
          teamId: scenario.teams[0],
          responderId: scenario.responders[0],
          vehicleId: scenario.vehicles[0],
          resourceRequests: [],
        },
        rememberKey(fixture),
        rememberCorrelation(fixture),
      );
      expect(recommendation.status).toBe(201);
      const dispatchId = extractDispatchId(recommendation);
      fixture.ids.dispatchIds.push(dispatchId);
      const readRecommendation = await request(currentApp().getHttpServer())
        .get(`/api/dispatches/${dispatchId}`)
        .set('Authorization', `Bearer ${currentOperator().accessToken}`)
        .expect(200);
      expect(readRecommendation.body.statusCode).toBe('RECOMMENDED');

      const afterAvailability = await withConnection(
        'reading M6 recommendation availability after create',
        (connection) =>
          firstRow(
            connection,
            `SELECT t.STATUS_CODE AS "teamStatus",
                    r.STATUS_CODE AS "responderStatus",
                    v.STATUS_CODE AS "vehicleStatus",
                    i.QUANTITY_RESERVED AS "quantityReserved"
               FROM ${DB_OWNER}.RESPONDER_TEAMS t
               JOIN ${DB_OWNER}.RESPONDERS r ON r.TEAM_ID = t.TEAM_ID
               JOIN ${DB_OWNER}.VEHICLES v ON v.TEAM_ID = t.TEAM_ID
               JOIN ${DB_OWNER}.RESOURCE_INVENTORY i ON i.TEAM_ID = t.TEAM_ID
              WHERE t.TEAM_ID = :teamId
                AND r.RESPONDER_ID = :responderId
                AND v.VEHICLE_ID = :vehicleId
                AND i.INVENTORY_ID = :inventoryId`,
            {
              teamId: scenario.teams[0],
              responderId: scenario.responders[0],
              vehicleId: scenario.vehicles[0],
              inventoryId: scenario.inventories[0],
            },
          ),
      );
      expect(afterAvailability).toEqual(beforeAvailability);

      const approved = await approveDispatch(
        fixture,
        dispatchId,
        [{ inventoryId: scenario.inventories[0] as number, quantity: 2 }],
      );
      expect(approved.status).toBe(200);
      const approvedDetail = await request(currentApp().getHttpServer())
        .get(`/api/dispatches/${dispatchId}`)
        .set('Authorization', `Bearer ${currentOperator().accessToken}`)
        .expect(200);
      expect(approvedDetail.body.statusCode).toBe('APPROVED');
      const allocation = (approvedDetail.body.resourceAllocations as Array<{
        allocationId?: unknown;
        statusCode?: unknown;
        quantityReserved?: unknown;
      }>).find(
        (candidate) =>
          candidate.statusCode === 'RESERVED' &&
          candidate.quantityReserved === 2,
      );
      if (!allocation) throw new Error('M6 live approval returned no reserved allocation');
      const allocationId = numeric(allocation.allocationId);
      expect(await readInventoryState(scenario.inventories[0] as number)).toEqual({
        quantityOnHand: 5,
        quantityReserved: 2,
      });

      const issueCorrelation = rememberCorrelation(fixture);
      const issued = await request(currentApp().getHttpServer())
        .post(`/api/dispatches/${dispatchId}/allocations/${allocationId}/issue`)
        .set('Authorization', `Bearer ${currentOperator().accessToken}`)
        .set('X-Correlation-Id', issueCorrelation)
        .send({ quantity: 2 });
      expect(issued.status, JSON.stringify(issued.body)).toBe(200);
      expect(issued.body).toMatchObject({
        allocationId,
        dispatchId,
        inventoryId: scenario.inventories[0],
        quantityIssued: 2,
        statusCode: 'ISSUED',
      });
      expect(await readInventoryState(scenario.inventories[0] as number)).toEqual({
        quantityOnHand: 3,
        quantityReserved: 0,
      });

      const duplicateIssue = await request(currentApp().getHttpServer())
        .post(`/api/dispatches/${dispatchId}/allocations/${allocationId}/issue`)
        .set('Authorization', `Bearer ${currentOperator().accessToken}`)
        .set('X-Correlation-Id', rememberCorrelation(fixture))
        .send({ quantity: 2 });
      expect(duplicateIssue.status, JSON.stringify(duplicateIssue.body)).toBe(409);
      assertNoOracleDiagnostic(duplicateIssue);
      expect(await readInventoryState(scenario.inventories[0] as number)).toEqual({
        quantityOnHand: 3,
        quantityReserved: 0,
      });

      const relational = await withConnection(
        'reading M6 incident/report audit state',
        async (connection) => ({
          linkCount: await countRows(
            connection,
            `SELECT COUNT(*) AS "count"
               FROM ${DB_OWNER}.INCIDENT_REPORT_LINKS
              WHERE INCIDENT_ID = :incidentId
                AND SOS_REPORT_ID IN (:firstReportId, :secondReportId)`,
            { incidentId, firstReportId, secondReportId },
          ),
          historyCount: await countRows(
            connection,
            `SELECT COUNT(*) AS "count"
               FROM ${DB_OWNER}.INCIDENT_STATUS_HISTORY
              WHERE INCIDENT_ID = :incidentId`,
            { incidentId },
          ),
          auditCount: await countRows(
            connection,
            `SELECT COUNT(*) AS "count"
               FROM ${DB_OWNER}.AUDIT_LOG
              WHERE ENTITY_TYPE = 'INCIDENT'
                AND ENTITY_ID = :incidentId`,
            { incidentId },
          ),
        }),
      );
      expect(relational.linkCount).toBe(2);
      expect(relational.historyCount).toBeGreaterThanOrEqual(2);
      expect(relational.auditCount).toEqual(expect.any(Number));
      expect(relational.auditCount).toBeGreaterThanOrEqual(3);
    } finally {
      await withTransaction('cleaning exact M6 report and incident rows', async (connection) => {
        if (incidentId !== undefined) {
          await execute(
            connection,
            `DELETE FROM ${DB_OWNER}.INCIDENT_REPORT_LINKS WHERE INCIDENT_ID = :incidentId`,
            { incidentId },
          );
        }
        for (const sosReportId of sosReportIds) {
          for (const table of [
            'INTELLIGENCE_ASSESSMENTS',
            'INTELLIGENCE_WORK_ITEMS',
            'SOS_REPORT_TRACKING',
          ] as const) {
            try {
              await execute(
                connection,
                `DELETE FROM ${DB_OWNER}.${table} WHERE SOS_REPORT_ID = :sosReportId`,
                { sosReportId },
              );
            } catch (error) {
              const oracleError = error as { errorNum?: unknown; message?: unknown };
              const message =
                typeof oracleError?.message === 'string' ? oracleError.message : '';
              if (oracleError?.errorNum !== 942 && !/ORA-00942/i.test(message)) {
                throw error;
              }
            }
          }
          await execute(
            connection,
            `DELETE FROM ${DB_OWNER}.AUDIT_LOG
              WHERE ENTITY_TYPE = 'SOS_REPORT' AND ENTITY_ID = :sosReportId`,
            { sosReportId },
          );
          await execute(
            connection,
            `DELETE FROM ${DB_OWNER}.SOS_REPORTS WHERE SOS_REPORT_ID = :sosReportId`,
            { sosReportId },
          );
        }
      });
      await cleanupFixture(fixture);
    }
  });
});
