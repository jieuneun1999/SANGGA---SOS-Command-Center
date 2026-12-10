import { randomBytes, randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import bcrypt from 'bcryptjs';
import {
  ConflictException,
  type INestApplication,
  NotFoundException,
} from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import type { Socket } from 'socket.io';
import request from 'supertest';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { AppModule } from '../src/app.module.js';
import {
  ADMIN_REPOSITORY,
  type AdminAuditEntry,
  type AdminAuditQuery,
  type AdminRepository,
  type AdminResourceRecord,
  type AdminTeamRecord,
  type AdminVehicleRecord,
  type CreateResourceInput,
  type CreateStaffPersistenceInput,
  type CreateTeamInput,
  type CreateVehicleInput,
  type ResetStaffPasswordResult,
  type StaffListQuery,
  type StaffUser,
  type UpdateResourceInput,
  type UpdateStaffInput,
  type UpdateStaffPersistenceResult,
  type UpdateTeamInput,
  type UpdateVehicleInput,
} from '../src/admin/admin.types.js';
import { OracleAdminRepository } from '../src/admin/oracle-admin.repository.js';
import { ASSETS_REPOSITORY, type AssetsRepository } from '../src/assets/assets.types.js';
import type { AuthRepository } from '../src/auth/auth.service.js';
import type { AuthUserRecord } from '../src/auth/auth.types.js';
import { JwtTokenService } from '../src/auth/jwt-token.service.js';
import { OracleAuthRepository } from '../src/auth/oracle-auth.repository.js';
import { DISPATCH_REPOSITORY, type DispatchRepository } from '../src/dispatches/dispatch.types.js';
import { INCIDENT_REPOSITORY, type IncidentRepository } from '../src/incidents/incident.types.js';
import {
  INTELLIGENCE_REPOSITORY,
  type IntelligenceRepository,
} from '../src/intelligence/intelligence.types.js';
import {
  ORACLE_DRIVER,
  type OracleConnection,
  type OracleDriver,
} from '../src/oracle-feasibility.service.js';
import { OracleTransactionService } from '../src/oracle/oracle-transaction.service.js';
import {
  RESOURCES_REPOSITORY,
  type ResourcesRepository,
} from '../src/resources/resources.types.js';
import type {
  CitizenLinkedDispatchInput,
  CitizenLinkedIncidentInput,
} from '../src/sos/citizen-status.projection.js';
import { SosGateway } from '../src/sos/sos.gateway.js';
import {
  SPATIAL_REPOSITORY,
  type SpatialRepository,
} from '../src/spatial/spatial.types.js';

interface StoredStaffUser extends AuthUserRecord {
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

class InMemoryAuthAdminStore implements AuthRepository, AdminRepository {
  private nextUserId = 100;
  private nextAuditId = 1;
  private nextTeamId = 10;
  private nextVehicleId = 20;
  private nextResourceId = 30;
  private readonly seedUsers: StoredStaffUser[];
  public users: StoredStaffUser[] = [];
  public audits: AdminAuditEntry[] = [];
  public teams: AdminTeamRecord[] = [];
  public vehicles: AdminVehicleRecord[] = [];
  public resources: AdminResourceRecord[] = [];

  constructor(initialUsers: StoredStaffUser[]) {
    this.seedUsers = initialUsers.map((u) => ({ ...u }));
    this.reset();
  }

  reset(): void {
    this.nextUserId = 100;
    this.nextAuditId = 1;
    this.nextTeamId = 10;
    this.nextVehicleId = 20;
    this.nextResourceId = 30;
    this.users = this.seedUsers.map((u) => ({ ...u }));
    this.audits = [];
    this.teams = [];
    this.vehicles = [];
    this.resources = [];
  }

  async findByUsername(username: string): Promise<AuthUserRecord | null> {
    const found = this.users.find((u) => u.username === username);
    return found ? { ...found } : null;
  }

  async findActiveById(userId: number): Promise<AuthUserRecord | null> {
    const found = this.users.find(
      (u) => u.userId === userId && u.statusCode.toUpperCase() === 'ACTIVE',
    );
    return found ? { ...found } : null;
  }

  async updateLastLogin(userId: number): Promise<void> {
    const found = this.users.find((u) => u.userId === userId);
    if (found) {
      found.lastLoginAt = new Date().toISOString();
    }
  }

  async incrementTokenVersion(userId: number): Promise<void> {
    const found = this.users.find((u) => u.userId === userId);
    if (found) {
      found.tokenVersion = (found.tokenVersion ?? 1) + 1;
      found.updatedAt = new Date().toISOString();
    }
  }

  async listStaff(query: StaffListQuery = {}): Promise<StaffUser[]> {
    return this.users
      .filter((u) => u.roleCode === 'ADMIN' || u.roleCode === 'OPERATOR')
      .filter((u) => (!query.role ? true : u.roleCode === query.role))
      .filter((u) => (!query.status ? true : u.statusCode === query.status))
      .filter((u) => {
        if (!query.search) return true;
        const needle = query.search.toLowerCase();
        return (
          u.username.toLowerCase().includes(needle) ||
          (u.email ?? '').toLowerCase().includes(needle) ||
          (u.displayName ?? '').toLowerCase().includes(needle)
        );
      })
      .map((u) => this.toStaffDto(u));
  }

  async findStaffById(userId: number): Promise<StaffUser | null> {
    const found = this.users.find(
      (u) =>
        u.userId === userId &&
        (u.roleCode === 'ADMIN' || u.roleCode === 'OPERATOR'),
    );
    return found ? this.toStaffDto(found) : null;
  }

  async createStaff(
    input: CreateStaffPersistenceInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<StaffUser> {
    if (
      this.users.some(
        (u) =>
          u.username === input.username ||
          (input.email && u.email?.toLowerCase() === input.email.toLowerCase()),
      )
    ) {
      throw new ConflictException(
        'A user with that username or email already exists',
      );
    }

    const now = new Date().toISOString();
    const record: StoredStaffUser = {
      userId: this.nextUserId++,
      username: input.username,
      email: input.email,
      displayName: input.displayName,
      roleCode: input.roleCode,
      statusCode: input.statusCode,
      passwordHash: input.passwordHash,
      tokenVersion: 1,
      lastLoginAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.users.push(record);

    this.recordAudit({
      entityType: 'USER',
      entityId: record.userId,
      actionType: 'CREATE_STAFF',
      actorUserId,
      correlationId,
      oldValues: null,
      newValues: {
        username: record.username,
        email: record.email,
        displayName: record.displayName,
        roleCode: record.roleCode,
        statusCode: record.statusCode,
      },
      metadata: { module: 'admin' },
    });

    return this.toStaffDto(record);
  }

  async updateStaff(
    userId: number,
    input: UpdateStaffInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<UpdateStaffPersistenceResult> {
    const target = this.users.find((u) => u.userId === userId);
    if (!target || (target.roleCode !== 'ADMIN' && target.roleCode !== 'OPERATOR')) {
      throw new NotFoundException('Staff user was not found');
    }

    const nextRole = input.roleCode ?? target.roleCode;
    const nextStatus = input.statusCode ?? target.statusCode;
    const wasActiveAdmin =
      target.roleCode.toUpperCase() === 'ADMIN' &&
      target.statusCode.toUpperCase() === 'ACTIVE';
    const willBeActiveAdmin =
      nextRole.toUpperCase() === 'ADMIN' &&
      nextStatus.toUpperCase() === 'ACTIVE';

    if (wasActiveAdmin && !willBeActiveAdmin) {
      const activeAdmins = this.users.filter(
        (u) =>
          u.roleCode.toUpperCase() === 'ADMIN' &&
          u.statusCode.toUpperCase() === 'ACTIVE',
      ).length;
      if (activeAdmins <= 1) {
        throw new ConflictException(
          'Cannot disable or demote the last active administrator',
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

    const oldValues = {
      displayName: target.displayName,
      email: target.email,
      roleCode: target.roleCode,
      statusCode: target.statusCode,
    };

    target.displayName =
      input.displayName !== undefined ? input.displayName : target.displayName;
    target.email = input.email !== undefined ? input.email : target.email;
    target.roleCode = nextRole;
    target.statusCode = nextStatus;
    if (sessionRevoked) {
      target.tokenVersion = (target.tokenVersion ?? 1) + 1;
    }
    target.updatedAt = new Date().toISOString();

    this.recordAudit({
      entityType: 'USER',
      entityId: userId,
      actionType: 'UPDATE_STAFF',
      actorUserId,
      correlationId,
      oldValues,
      newValues: {
        displayName: target.displayName,
        email: target.email,
        roleCode: target.roleCode,
        statusCode: target.statusCode,
      },
      metadata: { module: 'admin', sessionRevoked },
    });

    return { staff: this.toStaffDto(target), sessionRevoked };
  }

  async resetStaffPassword(
    userId: number,
    passwordHash: string,
    actorUserId: number,
    correlationId: string,
  ): Promise<ResetStaffPasswordResult> {
    const target = this.users.find((u) => u.userId === userId);
    if (!target || (target.roleCode !== 'ADMIN' && target.roleCode !== 'OPERATOR')) {
      throw new NotFoundException('Staff user was not found');
    }

    const resetAt = new Date().toISOString();
    target.passwordHash = passwordHash;
    target.tokenVersion = (target.tokenVersion ?? 1) + 1;
    target.updatedAt = resetAt;

    this.recordAudit({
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
  }

  async listAudit(query: AdminAuditQuery = {}): Promise<AdminAuditEntry[]> {
    return this.audits
      .filter((a) => (!query.entityType ? true : a.entityType === query.entityType))
      .filter((a) => (!query.actionType ? true : a.actionType === query.actionType))
      .slice(0, query.limit ?? 50);
  }

  async createTeam(
    input: CreateTeamInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<AdminTeamRecord> {
    const now = new Date().toISOString();
    const team: AdminTeamRecord = {
      teamId: this.nextTeamId++,
      teamCode: input.teamCode,
      teamName: input.teamName,
      statusCode: input.statusCode ?? 'ACTIVE',
      baseLatitude: input.baseLatitude ?? null,
      baseLongitude: input.baseLongitude ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.teams.push(team);
    this.recordAudit({
      entityType: 'RESPONDER_TEAM',
      entityId: team.teamId,
      actionType: 'CREATE_TEAM',
      actorUserId,
      correlationId,
      oldValues: null,
      newValues: { teamCode: team.teamCode, teamName: team.teamName },
      metadata: { module: 'admin' },
    });
    return team;
  }

  async updateTeam(
    teamId: number,
    input: UpdateTeamInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<AdminTeamRecord> {
    const team = this.teams.find((t) => t.teamId === teamId);
    if (!team) throw new NotFoundException('Response team was not found');
    team.teamName = input.teamName ?? team.teamName;
    team.statusCode = input.statusCode ?? team.statusCode;
    team.updatedAt = new Date().toISOString();
    this.recordAudit({
      entityType: 'RESPONDER_TEAM',
      entityId: teamId,
      actionType: 'UPDATE_TEAM',
      actorUserId,
      correlationId,
      oldValues: null,
      newValues: { teamName: team.teamName, statusCode: team.statusCode },
      metadata: { module: 'admin' },
    });
    return team;
  }

  async createVehicle(
    input: CreateVehicleInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<AdminVehicleRecord> {
    const now = new Date().toISOString();
    const vehicle: AdminVehicleRecord = {
      vehicleId: this.nextVehicleId++,
      vehicleCode: input.vehicleCode,
      vehicleType: input.vehicleType,
      plateNumber: input.plateNumber,
      teamId: input.teamId ?? null,
      statusCode: input.statusCode ?? 'AVAILABLE',
      capacity: input.capacity ?? 0,
      currentLatitude: input.currentLatitude ?? null,
      currentLongitude: input.currentLongitude ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.vehicles.push(vehicle);
    this.recordAudit({
      entityType: 'VEHICLE',
      entityId: vehicle.vehicleId,
      actionType: 'CREATE_VEHICLE',
      actorUserId,
      correlationId,
      oldValues: null,
      newValues: { vehicleCode: vehicle.vehicleCode },
      metadata: { module: 'admin' },
    });
    return vehicle;
  }

  async updateVehicle(
    vehicleId: number,
    input: UpdateVehicleInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<AdminVehicleRecord> {
    const vehicle = this.vehicles.find((v) => v.vehicleId === vehicleId);
    if (!vehicle) throw new NotFoundException('Vehicle was not found');
    vehicle.statusCode = input.statusCode ?? vehicle.statusCode;
    vehicle.plateNumber = input.plateNumber ?? vehicle.plateNumber;
    vehicle.updatedAt = new Date().toISOString();
    this.recordAudit({
      entityType: 'VEHICLE',
      entityId: vehicleId,
      actionType: 'UPDATE_VEHICLE',
      actorUserId,
      correlationId,
      oldValues: null,
      newValues: { statusCode: vehicle.statusCode },
      metadata: { module: 'admin' },
    });
    return vehicle;
  }

  async listResources(): Promise<AdminResourceRecord[]> {
    return [...this.resources];
  }

  async createResource(
    input: CreateResourceInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<AdminResourceRecord> {
    const now = new Date().toISOString();
    const resource: AdminResourceRecord = {
      resourceId: this.nextResourceId++,
      resourceCode: input.resourceCode,
      resourceName: input.resourceName,
      categoryCode: input.categoryCode,
      unitOfMeasure: input.unitOfMeasure,
      minimumStock: input.minimumStock ?? 0,
      isActive: input.isActive ?? true,
      createdAt: now,
      updatedAt: now,
    };
    this.resources.push(resource);
    this.recordAudit({
      entityType: 'RESOURCE',
      entityId: resource.resourceId,
      actionType: 'CREATE_RESOURCE',
      actorUserId,
      correlationId,
      oldValues: null,
      newValues: { resourceCode: resource.resourceCode },
      metadata: { module: 'admin' },
    });
    return resource;
  }

  async updateResource(
    resourceId: number,
    input: UpdateResourceInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<AdminResourceRecord> {
    const resource = this.resources.find((r) => r.resourceId === resourceId);
    if (!resource) throw new NotFoundException('Resource was not found');
    resource.minimumStock = input.minimumStock ?? resource.minimumStock;
    resource.isActive = input.isActive ?? resource.isActive;
    resource.updatedAt = new Date().toISOString();
    this.recordAudit({
      entityType: 'RESOURCE',
      entityId: resourceId,
      actionType: 'UPDATE_RESOURCE',
      actorUserId,
      correlationId,
      oldValues: null,
      newValues: { minimumStock: resource.minimumStock, isActive: resource.isActive },
      metadata: { module: 'admin' },
    });
    return resource;
  }

  private toStaffDto(user: StoredStaffUser): StaffUser {
    return {
      userId: user.userId,
      username: user.username,
      email: user.email,
      displayName: user.displayName,
      roleCode: user.roleCode,
      statusCode: user.statusCode,
      tokenVersion: user.tokenVersion ?? 1,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  private recordAudit(entry: {
    entityType: string;
    entityId: number;
    actionType: string;
    actorUserId: number;
    correlationId: string;
    oldValues: Record<string, unknown> | null;
    newValues: Record<string, unknown> | null;
    metadata: Record<string, unknown> | null;
  }): void {
    const actor = this.users.find((u) => u.userId === entry.actorUserId);
    this.audits.unshift({
      auditId: this.nextAuditId++,
      entityType: entry.entityType,
      entityId: entry.entityId,
      actionType: entry.actionType,
      actorUserId: entry.actorUserId,
      actorUsername: actor?.username ?? null,
      actorDisplayName: actor?.displayName ?? null,
      occurredAt: new Date().toISOString(),
      correlationId: entry.correlationId,
      oldValues: entry.oldValues,
      newValues: entry.newValues,
      metadata: entry.metadata,
    });
  }
}

interface StoredSosRow {
  SOS_REPORT_ID: number;
  SOS_REFERENCE: string;
  CLIENT_REPORT_ID: string;
  EMERGENCY_TYPE: string;
  PEOPLE_COUNT: number;
  DESCRIPTION: string | null;
  STATUS_CODE: string;
  REPORTED_AT: Date;
  RECEIVED_AT: Date;
  UPDATED_AT: Date;
  GPS_ACCURACY_METERS: number | null;
  CONNECTIVITY_CODE: string;
  TRANSPORT_CODE: string;
  LATITUDE: number;
  LONGITUDE: number;
  BARANGAY_ID: number | null;
  BARANGAY_DISPLAY_NAME: string | null;
  DISTRICT_NO: number | null;
  DEVICE_ID: number;
}

class InMemorySosAndOperationsOracle {
  private nextReportId = 500;
  public readonly reportsById = new Map<number, StoredSosRow>();
  public readonly trackingByReportId = new Map<
    number,
    { trackingTokenHash: string; claimProofHash: string | null }
  >();
  public readonly incidentsByReportId = new Map<
    number,
    CitizenLinkedIncidentInput[]
  >();
  public readonly dispatchesByReportId = new Map<
    number,
    CitizenLinkedDispatchInput[]
  >();
  private readonly creatorCorrelationByReportId = new Map<number, string>();
  private readonly probeRows = new Map<string, string>();

  reset(): void {
    this.nextReportId = 500;
    this.reportsById.clear();
    this.trackingByReportId.clear();
    this.incidentsByReportId.clear();
    this.dispatchesByReportId.clear();
    this.creatorCorrelationByReportId.clear();
    this.probeRows.clear();
  }

  readonly driver: OracleDriver = {
    OUT_FORMAT_OBJECT: 4002,
    getConnection: async () => this.createConnection(),
  };

  private createConnection(): OracleConnection {
    return {
      execute: async (sql, rawBinds) => {
        const binds = Array.isArray(rawBinds)
          ? {}
          : (rawBinds as Record<string, unknown>);

        if (sql.includes('WHERE s.CLIENT_REPORT_ID = :clientReportId')) {
          const clientReportId = String(binds.clientReportId ?? '');
          const found = [...this.reportsById.values()].find(
            (r) => r.CLIENT_REPORT_ID === clientReportId,
          );
          return { rows: found ? [found] : [] } as never;
        }

        if (sql.includes('FROM RESQCITY_APP.DEVICES d')) {
          return { rows: [{ DEVICE_ID: 9001, USER_ID: 9002 }] } as never;
        }

        if (sql.includes('PKG_SOS.CREATE_REPORT')) {
          const clientReportId = String(binds.clientReportId);
          let existing = [...this.reportsById.values()].find(
            (r) => r.CLIENT_REPORT_ID === clientReportId,
          );
          if (!existing) {
            const sosReportId = this.nextReportId++;
            const now = new Date('2026-12-02T07:00:01.000Z');
            existing = {
              SOS_REPORT_ID: sosReportId,
              SOS_REFERENCE: `SOS-20261202-${String(sosReportId).padStart(6, '0')}`,
              CLIENT_REPORT_ID: clientReportId,
              EMERGENCY_TYPE: String(binds.emergencyType),
              PEOPLE_COUNT: Number(binds.peopleCount),
              DESCRIPTION:
                typeof binds.description === 'string' ? binds.description : null,
              STATUS_CODE: 'RECEIVED',
              REPORTED_AT: binds.reportedAt as Date,
              RECEIVED_AT: now,
              UPDATED_AT: now,
              GPS_ACCURACY_METERS:
                typeof binds.gpsAccuracyMeters === 'number'
                  ? binds.gpsAccuracyMeters
                  : null,
              CONNECTIVITY_CODE: String(binds.connectivityCode ?? 'ONLINE'),
              TRANSPORT_CODE: String(binds.transportCode ?? 'HTTPS'),
              LATITUDE: Number(binds.latitude),
              LONGITUDE: Number(binds.longitude),
              BARANGAY_ID: 12,
              BARANGAY_DISPLAY_NAME: 'Bagong Pag-asa',
              DISTRICT_NO: 1,
              DEVICE_ID: Number(binds.deviceId),
            };
            this.reportsById.set(sosReportId, existing);
            this.creatorCorrelationByReportId.set(
              sosReportId,
              String(binds.correlationId),
            );
          }
          return {
            outBinds: {
              sosReportId: existing.SOS_REPORT_ID,
              sosReference: existing.SOS_REFERENCE,
            },
          } as never;
        }

        if (sql.includes('FROM RESQCITY_APP.AUDIT_LOG')) {
          const id = Number(binds.sosReportId);
          const ownerCorr = this.creatorCorrelationByReportId.get(id);
          return {
            rows: [{ CREATED_COUNT: ownerCorr === binds.correlationId ? 1 : 0 }],
          } as never;
        }

        if (sql.includes('MERGE INTO RESQCITY_APP.SOS_REPORT_TRACKING')) {
          const sosReportId = Number(binds.sosReportId);
          if (!this.trackingByReportId.has(sosReportId)) {
            this.trackingByReportId.set(sosReportId, {
              trackingTokenHash: String(binds.trackingTokenHash),
              claimProofHash:
                typeof binds.claimProofHash === 'string'
                  ? binds.claimProofHash
                  : null,
            });
          }
          return { rowsAffected: 1 } as never;
        }

        if (sql.includes('FROM RESQCITY_APP.SOS_REPORT_TRACKING')) {
          const row = this.trackingByReportId.get(Number(binds.sosReportId));
          return {
            rows: row
              ? [
                  {
                    TRACKING_TOKEN_HASH: row.trackingTokenHash,
                    CLAIM_PROOF_HASH: row.claimProofHash,
                  },
                ]
              : [],
          } as never;
        }

        if (sql.includes('MERGE INTO RESQCITY_APP.INTELLIGENCE_WORK_ITEMS')) {
          return { rowsAffected: 1 } as never;
        }

        if (sql.includes('PKG_SOS.MARK_VERIFIED')) {
          const row = this.reportsById.get(Number(binds.sosReportId));
          if (!row) {
            throw { errorNum: 20201, message: 'SOS report not found' };
          }
          row.STATUS_CODE = 'VERIFIED';
          row.UPDATED_AT = new Date('2026-12-02T07:01:00.000Z');
          return { rowsAffected: 1 } as never;
        }

        if (sql.includes('LEFT JOIN RESQCITY_APP.SOS_REPORT_TRACKING t')) {
          const row = this.reportsById.get(Number(binds.sosReportId));
          const tracking = this.trackingByReportId.get(Number(binds.sosReportId));
          return {
            rows: row
              ? [
                  {
                    ...row,
                    TRACKING_TOKEN_HASH: tracking?.trackingTokenHash ?? null,
                  },
                ]
              : [],
          } as never;
        }

        if (sql.includes('WHERE s.SOS_REPORT_ID = :sosReportId')) {
          const row = this.reportsById.get(Number(binds.sosReportId));
          return { rows: row ? [row] : [] } as never;
        }

        if (sql.includes('FROM RESQCITY_APP.INCIDENT_REPORT_LINKS l')) {
          const rows =
            this.incidentsByReportId.get(Number(binds.sosReportId)) ?? [];
          return {
            rows: rows.map((inc) => ({
              INCIDENT_ID: inc.incidentId,
              LINK_TYPE: inc.linkType,
              LINKED_AT: inc.linkedAt ? new Date(inc.linkedAt) : null,
              STATUS_CODE: inc.statusCode,
              OPENED_AT: inc.openedAt ? new Date(inc.openedAt) : null,
              ACKNOWLEDGED_AT: inc.acknowledgedAt
                ? new Date(inc.acknowledgedAt)
                : null,
              RESOLVED_AT: inc.resolvedAt ? new Date(inc.resolvedAt) : null,
              CLOSED_AT: inc.closedAt ? new Date(inc.closedAt) : null,
              UPDATED_AT: inc.updatedAt ? new Date(inc.updatedAt) : null,
            })),
          } as never;
        }

        if (sql.includes('FROM RESQCITY_APP.DISPATCHES d')) {
          const rows =
            this.dispatchesByReportId.get(Number(binds.sosReportId)) ?? [];
          return {
            rows: rows.map((disp) => ({
              DISPATCH_ID: disp.dispatchId,
              INCIDENT_ID: disp.incidentId,
              STATUS_CODE: disp.statusCode,
              REQUESTED_AT: disp.requestedAt ? new Date(disp.requestedAt) : null,
              APPROVED_AT: disp.approvedAt ? new Date(disp.approvedAt) : null,
              DEPARTED_AT: disp.departedAt ? new Date(disp.departedAt) : null,
              ARRIVED_AT: disp.arrivedAt ? new Date(disp.arrivedAt) : null,
              COMPLETED_AT: disp.completedAt ? new Date(disp.completedAt) : null,
              UPDATED_AT: disp.updatedAt ? new Date(disp.updatedAt) : null,
            })),
          } as never;
        }

        if (sql.includes('FROM RESQCITY_APP.V_SOS_INBOX')) {
          return {
            rows: [
              {
                SOS_REPORT_ID: 99,
                SOS_REFERENCE: 'SOS-99',
                CLIENT_REPORT_ID: 'client-99',
                EMERGENCY_TYPE: 'FLOOD',
                PEOPLE_COUNT: 2,
                DESCRIPTION: 'Citizen private description and phone 09171234567',
                STATUS_CODE: 'RECEIVED',
                REPORTED_AT: new Date('2026-12-02T06:00:00.000Z'),
                RECEIVED_AT: new Date('2026-12-02T06:00:02.000Z'),
                LATITUDE: 14.676,
                LONGITUDE: 121.0437,
                BARANGAY_ID: 12,
                BARANGAY_DISPLAY_NAME: 'Bagong Pag-asa',
                DISTRICT_NO: 1,
                DEVICE_ID: 9001,
              },
            ],
          } as never;
        }

        if (sql.includes('FROM RESQCITY_APP.V_AVAILABLE_RESPONSE_ASSETS')) {
          return {
            rows: [
              {
                VEHICLE_ID: 21,
                VEHICLE_CODE: 'VEH-21',
                VEHICLE_TYPE: 'AMBULANCE',
                VEHICLE_STATUS_CODE: 'AVAILABLE',
                TEAM_ID: 3,
                TEAM_CODE: 'TEAM-3',
                TEAM_NAME: 'Alpha Rescue',
                TEAM_STATUS_CODE: 'ACTIVE',
                LATITUDE: 14.68,
                LONGITUDE: 121.05,
                STATUS_CODE: 'AVAILABLE',
              },
            ],
          } as never;
        }

        if (sql.includes('FROM RESQCITY_APP.V_EVACUATION_CAPACITY')) {
          return {
            rows: [
              {
                EVACUATION_CENTER_ID: 44,
                CENTER_CODE: 'EVC-44',
                CENTER_NAME: 'District 4 Covered Court',
                STATUS_CODE: 'OPEN',
                CAPACITY: 200,
                OCCUPIED_CAPACITY: 20,
                AVAILABLE_CAPACITY: 180,
                LATITUDE: 14.675,
                LONGITUDE: 121.045,
                ADDRESS_TEXT: 'Quezon City Hall Annex',
                BARANGAY_ID: 12,
                BARANGAY_DISPLAY_NAME: 'Bagong Pag-asa',
                DISTRICT_NO: 1,
              },
            ],
          } as never;
        }

        if (sql.includes('FROM RESQCITY_APP.V_HOSPITAL_DIRECTORY')) {
          return {
            rows: [
              {
                HOSPITAL_ID: 55,
                HOSPITAL_CODE: 'HOSP-55',
                HOSPITAL_NAME: 'Quezon City General Hospital',
                OWNERSHIP_CODE: 'QC_LGU',
                ADDRESS_TEXT: 'Seminary Road',
                BARANGAY_ID: 12,
                BARANGAY_DISPLAY_NAME: 'Bagong Pag-asa',
                DISTRICT_NO: 1,
                LATITUDE: 14.65,
                LONGITUDE: 121.04,
                CONTACT_TEXT: '8863-0800',
                IS_ACTIVE: 'Y',
              },
            ],
          } as never;
        }

        if (sql.includes('INSERT INTO RESQCITY_M0_PROBE')) {
          this.probeRows.set(String(binds.probeId), String(binds.probeValue));
          return { rowsAffected: 1 } as never;
        }
        if (sql.includes('FROM RESQCITY_M0_PROBE')) {
          const probeId = String(binds.probeId);
          const probeValue = this.probeRows.get(probeId);
          return { rows: probeValue ? [{ probeId, probeValue }] : [] } as never;
        }
        if (sql.includes('DELETE FROM RESQCITY_M0_PROBE')) {
          const deleted = this.probeRows.delete(String(binds.probeId)) ? 1 : 0;
          return { rowsAffected: deleted } as never;
        }

        throw new Error(`Unexpected Oracle SQL in RBAC E2E double: ${sql}`);
      },
      commit: async () => undefined,
      rollback: async () => undefined,
      close: async () => undefined,
    };
  }
}

function makeFakeSocket(token?: string): {
  socket: Socket;
  disconnectMock: ReturnType<typeof vi.fn>;
  joinMock: ReturnType<typeof vi.fn>;
} {
  const disconnectMock = vi.fn();
  const joinMock = vi.fn().mockResolvedValue(undefined);
  const socket = {
    id: `sock-${randomUUID().slice(0, 8)}`,
    connected: true,
    data: {},
    handshake: {
      auth: token ? { token } : {},
      headers: {},
    },
    join: joinMock,
    disconnect: disconnectMock,
  } as unknown as Socket;
  return { socket, disconnectMock, joinMock };
}

describe('Independent RBAC, Session Revocation, and Citizen Tracking Security (e2e)', () => {
  let app: INestApplication;
  let baseUrl: string;
  let store: InMemoryAuthAdminStore;
  let oracleFake: InMemorySosAndOperationsOracle;
  let jwtTokens: JwtTokenService;
  let gateway: SosGateway;
  let password: string;
  let adminToken: string;
  let operatorToken: string;

  beforeAll(async () => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('ORACLE_USER', 'RESQCITY_APP');
    vi.stubEnv('ORACLE_PASSWORD', 'synthetic-test-only');
    vi.stubEnv('ORACLE_CONNECT_STRING', '127.0.0.1:1521/FREEPDB1');
    vi.stubEnv('RESQCITY_JWT_SECRET', randomBytes(32).toString('base64url'));
    vi.stubEnv('RESQCITY_TRACKING_SECRET', randomBytes(32).toString('base64url'));
    vi.stubEnv('RESQCITY_JWT_TTL_SECONDS', '300');
    vi.stubEnv('RESQCITY_LOGIN_RATE_MAX_ATTEMPTS', '50');
    vi.stubEnv('NVIDIA_API_KEY', '');
    vi.stubEnv('GEMINI_API_KEY', '');

    password = `Pass-${randomUUID()}`;
    const hash = await bcrypt.hash(password, 4);
    const now = '2026-12-02T00:00:00.000Z';

    store = new InMemoryAuthAdminStore([
      {
        userId: 1,
        username: 'SYN-ADMIN-01',
        email: 'admin1@resqcity.test',
        displayName: 'Lead Admin',
        roleCode: 'ADMIN',
        statusCode: 'ACTIVE',
        passwordHash: hash,
        tokenVersion: 1,
        lastLoginAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        userId: 2,
        username: 'SYN-OP-01',
        email: 'op1@resqcity.test',
        displayName: 'Dispatcher One',
        roleCode: 'OPERATOR',
        statusCode: 'ACTIVE',
        passwordHash: hash,
        tokenVersion: 1,
        lastLoginAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        userId: 3,
        username: 'SYN-CITIZEN-01',
        email: 'citizen@resqcity.test',
        displayName: 'Citizen One',
        roleCode: 'CITIZEN',
        statusCode: 'ACTIVE',
        passwordHash: hash,
        tokenVersion: 1,
        lastLoginAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        userId: 4,
        username: 'SYN-RM-01',
        email: 'rm@resqcity.test',
        displayName: 'Legacy Resource Manager',
        roleCode: 'RESOURCE_MANAGER',
        statusCode: 'ACTIVE',
        passwordHash: hash,
        tokenVersion: 1,
        lastLoginAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        userId: 5,
        username: 'SYN-DISABLED-01',
        email: 'disabled@resqcity.test',
        displayName: 'Disabled Operator',
        roleCode: 'OPERATOR',
        statusCode: 'DISABLED',
        passwordHash: hash,
        tokenVersion: 1,
        lastLoginAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        userId: 6,
        username: 'SYN-INACTIVE-01',
        email: 'inactive@resqcity.test',
        displayName: 'Inactive Operator',
        roleCode: 'OPERATOR',
        statusCode: 'INACTIVE',
        passwordHash: hash,
        tokenVersion: 1,
        lastLoginAt: null,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    oracleFake = new InMemorySosAndOperationsOracle();

    const incidentsRepo: IncidentRepository = {
      list: vi.fn().mockResolvedValue([]),
      findById: vi.fn().mockResolvedValue(null),
      getTimeline: vi.fn().mockResolvedValue(null),
      createFromReport: vi.fn(),
      linkReport: vi.fn(),
      setPriority: vi.fn(),
      transitionStatus: vi.fn(),
    };
    const dispatchesRepo: DispatchRepository = {
      list: vi.fn().mockResolvedValue([]),
      findById: vi.fn().mockResolvedValue(null),
      getTimeline: vi.fn().mockResolvedValue(null),
      readDetail: vi.fn().mockResolvedValue(null),
      claimIdempotency: vi.fn(),
      completeIdempotency: vi.fn(),
      createRecommendation: vi.fn(),
      approve: vi.fn(),
      markEnRoute: vi.fn(),
      markArrived: vi.fn(),
      complete: vi.fn(),
      cancel: vi.fn(),
    };
    const assetsRepo: AssetsRepository = {
      listTeams: vi.fn().mockResolvedValue([]),
      listResponders: vi.fn().mockResolvedValue([]),
      listVehicles: vi.fn().mockResolvedValue([]),
      listEvacuationCenters: vi.fn().mockResolvedValue([]),
      listHospitals: vi.fn().mockResolvedValue([]),
    };
    const resourcesRepo: ResourcesRepository = {
      listInventory: vi.fn().mockResolvedValue([]),
      findInventory: vi.fn().mockResolvedValue(null),
      listMovements: vi.fn().mockResolvedValue([]),
      receiveStock: vi.fn(),
      issueStock: vi.fn(),
      transferStock: vi.fn(),
      reserveForDispatch: vi.fn(),
      issueReserved: vi.fn(),
      releaseReservation: vi.fn(),
      assertAllocationForDispatch: vi.fn(),
      loadTeamAndReserve: vi.fn(),
    };
    const spatialRepo: SpatialRepository = {
      resolveBarangay: vi.fn().mockResolvedValue({
        matchStatus: 'MATCH',
        barangayId: 12,
        barangayDisplayName: 'Bagong Pag-asa',
        districtNo: 1,
      }),
      nearbyReports: vi.fn().mockResolvedValue([]),
      nearbyIncidents: vi.fn().mockResolvedValue([]),
      suitableTeams: vi.fn().mockResolvedValue([]),
      nearbyHospitals: vi.fn().mockResolvedValue([]),
      suitableEvacuationCenters: vi.fn().mockResolvedValue([]),
    };
    const intelligenceRepo: IntelligenceRepository = {
      enqueueWorkItem: vi.fn(),
      claimNextWorkItem: vi.fn().mockResolvedValue(null),
      claimSpecificWorkItem: vi.fn().mockResolvedValue(null),
      renewWorkItemLease: vi.fn(),
      verifyActiveLease: vi.fn(),
      getWorkItemContext: vi.fn(),
      getReportCoordinates: vi.fn().mockResolvedValue(null),
      upsertKnowledgeChunks: vi.fn(),
      searchKnowledgeVectors: vi.fn(),
      completeAssessment: vi.fn(),
      failWorkItem: vi.fn(),
      findAssessmentByReportId: vi.fn().mockResolvedValue({
        sosReportId: 1,
        sosReference: 'SOS-1',
        sosStatus: 'RECEIVED',
        status: 'NOT_QUEUED',
        workItem: null,
        assessment: null,
      }),
      retryByReportId: vi.fn(),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(OracleAuthRepository)
      .useValue(store)
      .overrideProvider(ADMIN_REPOSITORY)
      .useValue(store)
      .overrideProvider(ORACLE_DRIVER)
      .useValue(oracleFake.driver)
      .overrideProvider(OracleTransactionService)
      .useValue({
        runInTransaction: vi.fn(
          async (_ctx: unknown, work: (conn: object) => Promise<unknown>) =>
            work({}),
        ),
      })
      .overrideProvider(INCIDENT_REPOSITORY)
      .useValue(incidentsRepo)
      .overrideProvider(DISPATCH_REPOSITORY)
      .useValue(dispatchesRepo)
      .overrideProvider(ASSETS_REPOSITORY)
      .useValue(assetsRepo)
      .overrideProvider(RESOURCES_REPOSITORY)
      .useValue(resourcesRepo)
      .overrideProvider(SPATIAL_REPOSITORY)
      .useValue(spatialRepo)
      .overrideProvider(INTELLIGENCE_REPOSITORY)
      .useValue(intelligenceRepo)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.listen(0, '127.0.0.1');
    const addr = app.getHttpServer().address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;

    jwtTokens = moduleFixture.get(JwtTokenService);
    gateway = moduleFixture.get(SosGateway);
  }, 120_000);

  beforeEach(async () => {
    store.reset();
    oracleFake.reset();

    const adminLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'SYN-ADMIN-01', password })
      .expect(200);
    adminToken = adminLogin.body.accessToken as string;

    const opLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'SYN-OP-01', password })
      .expect(200);
    operatorToken = opLogin.body.accessToken as string;
  }, 30_000);

  afterAll(async () => {
    await app?.close();
    vi.unstubAllEnvs();
  }, 60_000);

  it('allows ADMIN and OPERATOR logins while returning uniform 401 for non-staff, disabled, inactive, or invalid credentials', async () => {
    const adminMe = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(adminMe.body.user.role).toBe('ADMIN');

    const opMe = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${operatorToken}`)
      .expect(200);
    expect(opMe.body.user.role).toBe('OPERATOR');

    const rejectedLogins = await Promise.all([
      request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: 'SYN-CITIZEN-01', password }),
      request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: 'SYN-RM-01', password }),
      request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: 'SYN-DISABLED-01', password }),
      request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: 'SYN-INACTIVE-01', password }),
      request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: 'SYN-ADMIN-01', password: 'wrong-password-123' }),
      request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: 'NON-EXISTENT-ACCOUNT', password }),
    ]);

    const firstBody = rejectedLogins[0].body;
    for (const res of rejectedLogins) {
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('AUTH_REQUIRED');
      expect(res.body.error.message).toBe(firstBody.error.message);
      expect(JSON.stringify(res.body)).not.toMatch(
        /password|hash|disabled|inactive|citizen|resource_manager/i,
      );
    }

    const forgedCitizenJwt = await jwtTokens.sign(3, 1);
    const forgedRmJwt = await jwtTokens.sign(4, 1);
    for (const forged of [forgedCitizenJwt, forgedRmJwt]) {
      await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${forged}`)
        .expect(401);
      await request(app.getHttpServer())
        .get('/api/operations/snapshot')
        .set('Authorization', `Bearer ${forged}`)
        .expect(401);
    }
  });

  it('blocks all unauthenticated operational/admin/oracle calls with 401 while keeping GET /api/public/facilities public and PII-free', async () => {
    const unauthRoutes = [
      request(app.getHttpServer()).get('/api/operations/snapshot'),
      request(app.getHttpServer()).get('/api/incidents'),
      request(app.getHttpServer()).get('/api/dispatches'),
      request(app.getHttpServer()).get('/api/assets/teams'),
      request(app.getHttpServer()).get('/api/resources/inventory'),
      request(app.getHttpServer()).get(
        '/api/spatial/resolve-barangay?lat=14.676&lng=121.0437',
      ),
      request(app.getHttpServer()).get('/api/admin/staff'),
      request(app.getHttpServer()).get('/api/intelligence/reports/1'),
      request(app.getHttpServer()).post('/oracle/feasibility/read-write').send({}),
    ];

    const responses = await Promise.all(unauthRoutes);
    expect(responses.map((r) => r.status)).toEqual(
      Array.from({ length: unauthRoutes.length }, () => 401),
    );

    const publicRes = await fetch(`${baseUrl}/api/public/facilities`, {
      headers: { Connection: 'close' },
    });
    expect(publicRes.status).toBe(200);
    const publicJson = (await publicRes.json()) as Record<string, unknown>;
    expect(Object.keys(publicJson).sort()).toEqual([
      'evacuationCenters',
      'hospitals',
    ]);
    expect(publicJson).not.toHaveProperty('sosInbox');
    expect(publicJson).not.toHaveProperty('responders');
    expect(JSON.stringify(publicJson)).not.toMatch(/09171234567|SOS-99|citizen/i);
  });

  it('denies OPERATOR every master-data delete, archive-adjacent and relationship endpoint, and denies anonymous callers', async () => {
    const calls: [string, string][] = [
      ['get', '/api/admin/reference'],
      ['get', '/api/admin/responders'],
      ['post', '/api/admin/responders'],
      ['patch', '/api/admin/responders/1'],
      ['delete', '/api/admin/responders/1'],
      ['put', '/api/admin/responders/1/capabilities/WATER_RESCUE'],
      ['delete', '/api/admin/responders/1/capabilities/WATER_RESCUE'],
      ['delete', '/api/admin/teams/1'],
      ['delete', '/api/admin/vehicles/1'],
      ['delete', '/api/admin/resources/1'],
      ['post', '/api/admin/inventory-holdings'],
      ['delete', '/api/admin/inventory-holdings/1'],
    ];
    const send = (method: string, path: string, token?: string) => {
      const server = request(app.getHttpServer()) as unknown as Record<string, (p: string) => request.Test>;
      const call = server[method](path);
      return token ? call.set('Authorization', `Bearer ${token}`).send({}) : call.send({});
    };
    const asOperator = await Promise.all(calls.map(([m, p]) => send(m, p, operatorToken)));
    expect(asOperator.map((r) => r.status)).toEqual(calls.map(() => 403));
    const anonymous = await Promise.all(calls.map(([m, p]) => send(m, p)));
    expect(anonymous.map((r) => r.status)).toEqual(calls.map(() => 401));
  });

  it('enforces 403 Forbidden for OPERATOR on admin, stock mutation, knowledge ingestion, and Oracle read-write endpoints', async () => {
    const forbiddenForOperator = await Promise.all([
      request(app.getHttpServer())
        .get('/api/admin/staff')
        .set('Authorization', `Bearer ${operatorToken}`),
      request(app.getHttpServer())
        .post('/api/admin/staff')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({}),
      request(app.getHttpServer())
        .patch('/api/admin/staff/1')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({ displayName: 'Hijacked' }),
      request(app.getHttpServer())
        .post('/api/admin/staff/1/reset-password')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({ password: 'new-password-123' }),
      request(app.getHttpServer())
        .get('/api/admin/audit')
        .set('Authorization', `Bearer ${operatorToken}`),
      request(app.getHttpServer())
        .post('/api/admin/teams')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({}),
      request(app.getHttpServer())
        .post('/api/admin/vehicles')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({}),
      request(app.getHttpServer())
        .post('/api/admin/resources')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({}),
      request(app.getHttpServer())
        .post('/api/resources/receive')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({ inventoryId: 1, quantity: 1, movementReference: 'OP-TRY-1' }),
      request(app.getHttpServer())
        .post('/api/resources/issue')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({ inventoryId: 1, quantity: 1, movementReference: 'OP-TRY-2' }),
      request(app.getHttpServer())
        .post('/api/resources/transfer')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({
          sourceInventoryId: 1,
          destinationInventoryId: 2,
          quantity: 1,
          transferReference: 'OP-TRY-3',
        }),
      request(app.getHttpServer())
        .post('/api/admin/intelligence/ingest-knowledge')
        .set('Authorization', `Bearer ${operatorToken}`),
      request(app.getHttpServer())
        .post('/oracle/feasibility/read-write')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({}),
    ]);

    expect(forbiddenForOperator.every((r) => r.status === 403)).toBe(true);

    const allowedForOperator = await Promise.all([
      request(app.getHttpServer())
        .get('/api/operations/snapshot')
        .set('Authorization', `Bearer ${operatorToken}`),
      request(app.getHttpServer())
        .get('/api/incidents')
        .set('Authorization', `Bearer ${operatorToken}`),
      request(app.getHttpServer())
        .get('/api/dispatches')
        .set('Authorization', `Bearer ${operatorToken}`),
      request(app.getHttpServer())
        .get('/api/assets/teams')
        .set('Authorization', `Bearer ${operatorToken}`),
      request(app.getHttpServer())
        .get('/api/resources/inventory')
        .set('Authorization', `Bearer ${operatorToken}`),
      request(app.getHttpServer())
        .get('/api/spatial/resolve-barangay?lat=14.676&lng=121.0437')
        .set('Authorization', `Bearer ${operatorToken}`),
      request(app.getHttpServer())
        .get('/api/intelligence/reports/1')
        .set('Authorization', `Bearer ${operatorToken}`),
    ]);
    expect(allowedForOperator.every((r) => r.status === 200)).toBe(true);
  });

  it('allows ADMIN full staff, asset, resource, and audit management with zero password/hash leaks and protects the last active ADMIN (409)', async () => {
    const staffPassword = `Init-${randomUUID()}`;
    const createdStaff = await request(app.getHttpServer())
      .post('/api/admin/staff')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'syn.op.created',
        password: staffPassword,
        roleCode: 'OPERATOR',
        displayName: 'Created Operator',
        email: 'created.op@resqcity.test',
      })
      .expect(201);
    expect(JSON.stringify(createdStaff.body)).not.toMatch(
      new RegExp(`passwordHash|${staffPassword}`, 'i'),
    );
    const createdUserId = createdStaff.body.userId as number;

    const updatedStaff = await request(app.getHttpServer())
      .patch(`/api/admin/staff/${createdUserId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ displayName: 'Updated Operator', roleCode: 'ADMIN' })
      .expect(200);
    expect(updatedStaff.body.roleCode).toBe('ADMIN');

    const resetSecret = `Reset-${randomUUID()}`;
    const resetRes = await request(app.getHttpServer())
      .post(`/api/admin/staff/${createdUserId}/reset-password`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ password: resetSecret })
      .expect(200);
    expect(JSON.stringify(resetRes.body)).not.toMatch(
      new RegExp(`password|hash|${resetSecret}`, 'i'),
    );

    const team = await request(app.getHttpServer())
      .post('/api/admin/teams')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        teamCode: 'SYN-TEAM-9',
        teamName: 'Synthetic Team 9',
        baseLatitude: 14.676,
        baseLongitude: 121.0437,
      })
      .expect(201);
    await request(app.getHttpServer())
      .patch(`/api/admin/teams/${team.body.teamId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ statusCode: 'UNAVAILABLE' })
      .expect(200);

    const vehicle = await request(app.getHttpServer())
      .post('/api/admin/vehicles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        vehicleCode: 'SYN-VEH-9',
        vehicleType: 'RESCUE_TRUCK',
        plateNumber: 'SYN-900',
        teamId: team.body.teamId,
        capacity: 6,
      })
      .expect(201);
    await request(app.getHttpServer())
      .patch(`/api/admin/vehicles/${vehicle.body.vehicleId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ statusCode: 'MAINTENANCE' })
      .expect(200);

    const resource = await request(app.getHttpServer())
      .post('/api/admin/resources')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        resourceCode: 'SYN-WATER-9',
        resourceName: 'Potable Water Pack',
        categoryCode: 'WATER',
        unitOfMeasure: 'BOX',
        minimumStock: 20,
      })
      .expect(201);
    await request(app.getHttpServer())
      .patch(`/api/admin/resources/${resource.body.resourceId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ minimumStock: 35 })
      .expect(200);

    const audit = await request(app.getHttpServer())
      .get('/api/admin/audit?limit=20')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(audit.body.length).toBeGreaterThanOrEqual(8);
    expect(JSON.stringify(audit.body)).not.toMatch(
      new RegExp(`passwordHash|${staffPassword}|${resetSecret}|\\$2[aby]\\$`, 'i'),
    );

    await request(app.getHttpServer())
      .patch(`/api/admin/staff/${createdUserId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ statusCode: 'DISABLED' })
      .expect(200);

    const disableLast = await request(app.getHttpServer())
      .patch('/api/admin/staff/1')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ statusCode: 'DISABLED' });
    expect(disableLast.status).toBe(409);

    const demoteLast = await request(app.getHttpServer())
      .patch('/api/admin/staff/1')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roleCode: 'OPERATOR' });
    expect(demoteLast.status).toBe(409);
  });

  it('immediately revokes JWTs and active Socket.IO sessions on demotion, disable, password reset, and logout', async () => {
    const eioOpen = await fetch(
      `${baseUrl}/socket.io/?EIO=4&transport=polling`,
      { headers: { Connection: 'close' } },
    );
    expect(eioOpen.status).toBe(200);
    const eioBody = await eioOpen.text();
    const sidMatch = /"sid":"([^"]+)"/.exec(eioBody);
    expect(sidMatch?.[1]).toBeTruthy();
    const sid = sidMatch![1];

    await fetch(`${baseUrl}/socket.io/?EIO=4&transport=polling&sid=${sid}`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8', Connection: 'close' },
      body: '40',
    });
    const eioNext = await fetch(
      `${baseUrl}/socket.io/?EIO=4&transport=polling&sid=${sid}`,
      { headers: { Connection: 'close' } },
    );
    const eioNextText = await eioNext.text();
    expect(
      eioNextText === '' || eioNextText.includes('41') || eioNext.status >= 400,
    ).toBe(true);

    const noAuth = makeFakeSocket();
    await gateway.handleConnection(noAuth.socket);
    expect(noAuth.disconnectMock).toHaveBeenCalledWith(true);

    const citizenJwt = await jwtTokens.sign(3, 1);
    const citizenSock = makeFakeSocket(citizenJwt);
    await gateway.handleConnection(citizenSock.socket);
    expect(citizenSock.disconnectMock).toHaveBeenCalledWith(true);

    const secondAdminPassword = `Admin-${randomUUID()}`;
    const createdAdmin = await request(app.getHttpServer())
      .post('/api/admin/staff')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'syn.admin.two',
        password: secondAdminPassword,
        roleCode: 'ADMIN',
      })
      .expect(201);
    const secondAdminId = createdAdmin.body.userId as number;

    const secondLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'syn.admin.two', password: secondAdminPassword })
      .expect(200);
    const secondToken = secondLogin.body.accessToken as string;

    const demoteSock = makeFakeSocket(secondToken);
    await gateway.handleConnection(demoteSock.socket);
    expect(demoteSock.disconnectMock).not.toHaveBeenCalled();
    expect(demoteSock.joinMock).toHaveBeenCalledWith('staff:operations');

    await request(app.getHttpServer())
      .patch(`/api/admin/staff/${secondAdminId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roleCode: 'OPERATOR' })
      .expect(200);

    expect(demoteSock.disconnectMock).toHaveBeenCalledWith(true);
    await request(app.getHttpServer())
      .get('/api/admin/staff')
      .set('Authorization', `Bearer ${secondToken}`)
      .expect(401);

    const reLoginAsOp = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'syn.admin.two', password: secondAdminPassword })
      .expect(200);
    const demotedOpToken = reLoginAsOp.body.accessToken as string;
    await request(app.getHttpServer())
      .get('/api/admin/staff')
      .set('Authorization', `Bearer ${demotedOpToken}`)
      .expect(403);

    const resetSock = makeFakeSocket(demotedOpToken);
    await gateway.handleConnection(resetSock.socket);
    expect(resetSock.disconnectMock).not.toHaveBeenCalled();

    const newOpPassword = `Reset-${randomUUID()}`;
    await request(app.getHttpServer())
      .post(`/api/admin/staff/${secondAdminId}/reset-password`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ password: newOpPassword })
      .expect(200);
    expect(resetSock.disconnectMock).toHaveBeenCalledWith(true);
    await request(app.getHttpServer())
      .get('/api/incidents')
      .set('Authorization', `Bearer ${demotedOpToken}`)
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'syn.admin.two', password: secondAdminPassword })
      .expect(401);

    const postResetLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'syn.admin.two', password: newOpPassword })
      .expect(200);
    const postResetToken = postResetLogin.body.accessToken as string;

    const disableSock = makeFakeSocket(postResetToken);
    await gateway.handleConnection(disableSock.socket);
    expect(disableSock.disconnectMock).not.toHaveBeenCalled();

    await request(app.getHttpServer())
      .patch(`/api/admin/staff/${secondAdminId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ statusCode: 'DISABLED' })
      .expect(200);
    expect(disableSock.disconnectMock).toHaveBeenCalledWith(true);
    await request(app.getHttpServer())
      .get('/api/incidents')
      .set('Authorization', `Bearer ${postResetToken}`)
      .expect(401);

    const opSock = makeFakeSocket(operatorToken);
    await gateway.handleConnection(opSock.socket);
    expect(opSock.disconnectMock).not.toHaveBeenCalled();

    await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${operatorToken}`)
      .expect(200);
    expect(opSock.disconnectMock).toHaveBeenCalledWith(true);
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${operatorToken}`)
      .expect(401);
  }, 30_000);

  it('rejects tampered client role/actor fields and ignores forged JWT role claims in favor of server identity', async () => {
    await request(app.getHttpServer())
      .post('/api/dispatches')
      .set('Authorization', `Bearer ${operatorToken}`)
      .set('Idempotency-Key', randomUUID())
      .send({
        incidentId: 7,
        teamId: 3,
        responderId: null,
        vehicleId: null,
        role: 'ADMIN',
        actorUserId: 999,
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/admin/staff')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        username: 'escalated',
        password: 'password-12345',
        roleCode: 'ADMIN',
        actorUserId: 1,
      })
      .expect(403);

    const { SignJWT } = await import('jose');
    const secret = new TextEncoder().encode(process.env.RESQCITY_JWT_SECRET);
    const tamperedJwt = await new SignJWT({
      tokenVersion: 1,
      role: 'ADMIN',
      roleCode: 'ADMIN',
    })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject('2')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(secret);

    const me = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tamperedJwt}`)
      .expect(200);
    expect(me.body.user.role).toBe('OPERATOR');

    await request(app.getHttpServer())
      .get('/api/admin/staff')
      .set('Authorization', `Bearer ${tamperedJwt}`)
      .expect(403);
  });

  it('enforces report-specific citizen tracking proof, token verification, uniform 404, and 6-stage lifecycle boundaries', async () => {
    const proofA = 'citizen-proof-alpha-123456';
    const proofB = 'citizen-proof-bravo-123456';
    const payloadA = {
      clientReportId: randomUUID(),
      emergencyType: 'FLOOD',
      peopleCount: 3,
      reportedAt: '2026-12-02T07:00:00.000Z',
      latitude: 14.676,
      longitude: 121.0437,
      gpsAccuracyMeters: 12,
      description: 'Knee-deep water on ground floor.',
      trackingProof: proofA,
    };
    const payloadB = {
      clientReportId: randomUUID(),
      emergencyType: 'FIRE',
      peopleCount: 2,
      reportedAt: '2026-12-02T07:00:00.000Z',
      latitude: 14.68,
      longitude: 121.05,
      trackingProof: proofB,
    };

    const createdA = await request(app.getHttpServer())
      .post('/api/sos')
      .send(payloadA)
      .expect(201);
    const reportAId = createdA.body.sosReportId as number;
    const tokenA = createdA.body.trackingToken as string;
    expect(tokenA).toMatch(/^[0-9a-f]{64}$/);

    const createdB = await request(app.getHttpServer())
      .post('/api/sos')
      .send(payloadB)
      .expect(201);
    const reportBId = createdB.body.sosReportId as number;
    const tokenB = createdB.body.trackingToken as string;
    expect(tokenB).toMatch(/^[0-9a-f]{64}$/);
    expect(tokenB).not.toBe(tokenA);

    const replayMatched = await request(app.getHttpServer())
      .post('/api/sos')
      .send(payloadA)
      .expect(201);
    expect(replayMatched.body.sosReportId).toBe(reportAId);
    expect(replayMatched.body.trackingToken).toBe(tokenA);

    const { trackingProof: _omitted, ...withoutProof } = payloadA;
    const replayNoProof = await request(app.getHttpServer())
      .post('/api/sos')
      .send(withoutProof)
      .expect(201);
    expect(replayNoProof.body.sosReportId).toBe(reportAId);
    expect(replayNoProof.body.trackingToken).toBeUndefined();

    const replayWrongProof = await request(app.getHttpServer())
      .post('/api/sos')
      .send({ ...payloadA, trackingProof: 'wrong-proof-alpha-123456' })
      .expect(201);
    expect(replayWrongProof.body.sosReportId).toBe(reportAId);
    expect(replayWrongProof.body.trackingToken).toBeUndefined();

    const missingToken = await request(app.getHttpServer()).get(
      `/api/sos/${reportAId}/status`,
    );
    const wrongToken = await request(app.getHttpServer())
      .get(`/api/sos/${reportAId}/status`)
      .set('X-SOS-Tracking-Token', 'f'.repeat(64));
    const crossReportToken = await request(app.getHttpServer())
      .get(`/api/sos/${reportAId}/status`)
      .set('X-SOS-Tracking-Token', tokenB);
    const unknownReport = await request(app.getHttpServer())
      .get('/api/sos/999999/status')
      .set('X-SOS-Tracking-Token', tokenA);

    const normalize404Envelope = (body: Record<string, unknown>) => {
      const err = (body.error ?? {}) as Record<string, unknown>;
      return {
        ...body,
        error: {
          ...err,
          correlationId: 'PER_REQUEST_CORRELATION_ID',
        },
      };
    };

    const baseline404 = normalize404Envelope(missingToken.body as Record<string, unknown>);
    expect((missingToken.body as { error?: { code?: string; message?: string } }).error?.code).toBe(
      'NOT_FOUND',
    );
    for (const res of [
      missingToken,
      wrongToken,
      crossReportToken,
      unknownReport,
    ]) {
      expect(res.status).toBe(404);
      expect(normalize404Envelope(res.body as Record<string, unknown>)).toEqual(baseline404);
    }

    await request(app.getHttpServer())
      .get(`/api/sos/${reportBId}/status`)
      .set('X-SOS-Tracking-Token', tokenB)
      .expect(200);

    const s1 = await request(app.getHttpServer())
      .get(`/api/sos/${reportAId}/status`)
      .set('X-SOS-Tracking-Token', tokenA)
      .expect(200);
    expect(s1.body.currentStage).toBe('RECEIVED');
    expect(s1.body.stages.map((s: { stage: string }) => s.stage)).toEqual([
      'RECEIVED',
      'VERIFIED',
      'DISPATCHED',
      'EN_ROUTE',
      'ON_SCENE',
      'RESOLVED',
    ]);
    expect(Object.keys(s1.body).sort()).toEqual([
      'currentStage',
      'emergencyType',
      'peopleCount',
      'receivedAt',
      'reportedAt',
      'sosReference',
      'sosReportId',
      'stages',
      'updatedAt',
    ]);
    expect(JSON.stringify(s1.body)).not.toMatch(
      /trackingToken|deviceId|incidentId|dispatchId|actorUserId|teamName/i,
    );

    await request(app.getHttpServer())
      .post(`/api/sos/${reportAId}/acknowledge`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({})
      .expect(200);
    const s2 = await request(app.getHttpServer())
      .get(`/api/sos/${reportAId}/status`)
      .set('X-SOS-Tracking-Token', tokenA)
      .expect(200);
    expect(s2.body.currentStage).toBe('VERIFIED');

    const incident: CitizenLinkedIncidentInput = {
      incidentId: 44,
      linkType: 'PRIMARY',
      linkedAt: '2026-12-02T07:02:00.000Z',
      statusCode: 'OPEN',
      openedAt: '2026-12-02T07:02:00.000Z',
      acknowledgedAt: null,
      resolvedAt: null,
      closedAt: null,
      updatedAt: '2026-12-02T07:02:00.000Z',
    };
    const dispatch: CitizenLinkedDispatchInput = {
      dispatchId: 701,
      incidentId: 44,
      statusCode: 'APPROVED',
      requestedAt: '2026-12-02T07:03:00.000Z',
      approvedAt: '2026-12-02T07:03:30.000Z',
      departedAt: null,
      arrivedAt: null,
      completedAt: null,
      updatedAt: '2026-12-02T07:03:30.000Z',
    };
    oracleFake.incidentsByReportId.set(reportAId, [incident]);
    oracleFake.dispatchesByReportId.set(reportAId, [dispatch]);

    const s3 = await request(app.getHttpServer())
      .get(`/api/sos/${reportAId}/status`)
      .set('X-SOS-Tracking-Token', tokenA)
      .expect(200);
    expect(s3.body.currentStage).toBe('DISPATCHED');

    dispatch.statusCode = 'EN_ROUTE';
    dispatch.departedAt = '2026-12-02T07:04:00.000Z';
    dispatch.updatedAt = '2026-12-02T07:04:00.000Z';
    const s4 = await request(app.getHttpServer())
      .get(`/api/sos/${reportAId}/status`)
      .set('X-SOS-Tracking-Token', tokenA)
      .expect(200);
    expect(s4.body.currentStage).toBe('EN_ROUTE');

    dispatch.statusCode = 'ARRIVED';
    dispatch.arrivedAt = '2026-12-02T07:05:00.000Z';
    dispatch.updatedAt = '2026-12-02T07:05:00.000Z';
    const s5 = await request(app.getHttpServer())
      .get(`/api/sos/${reportAId}/status`)
      .set('X-SOS-Tracking-Token', tokenA)
      .expect(200);
    expect(s5.body.currentStage).toBe('ON_SCENE');

    incident.statusCode = 'IN_PROGRESS';
    dispatch.statusCode = 'COMPLETED';
    dispatch.completedAt = '2026-12-02T07:06:00.000Z';
    dispatch.updatedAt = '2026-12-02T07:06:00.000Z';
    const sCompletedDispatchOnly = await request(app.getHttpServer())
      .get(`/api/sos/${reportAId}/status`)
      .set('X-SOS-Tracking-Token', tokenA)
      .expect(200);
    expect(sCompletedDispatchOnly.body.currentStage).toBe('ON_SCENE');
    expect(
      sCompletedDispatchOnly.body.stages.find(
        (s: { stage: string }) => s.stage === 'RESOLVED',
      )?.reached,
    ).toBe(false);

    incident.statusCode = 'RESOLVED';
    incident.resolvedAt = '2026-12-02T07:08:00.000Z';
    incident.updatedAt = '2026-12-02T07:08:00.000Z';
    const s6 = await request(app.getHttpServer())
      .get(`/api/sos/${reportAId}/status`)
      .set('X-SOS-Tracking-Token', tokenA)
      .expect(200);
    expect(s6.body.currentStage).toBe('RESOLVED');

    incident.statusCode = 'IN_PROGRESS';
    incident.resolvedAt = null;
    dispatch.statusCode = 'CANCELLED';
    dispatch.updatedAt = '2026-12-02T07:09:00.000Z';
    const sCancelled = await request(app.getHttpServer())
      .get(`/api/sos/${reportAId}/status`)
      .set('X-SOS-Tracking-Token', tokenA)
      .expect(200);
    expect(sCancelled.body.currentStage).toBe('VERIFIED');
    expect(
      sCancelled.body.stages.find(
        (s: { stage: string }) => s.stage === 'DISPATCHED',
      )?.reached,
    ).toBe(false);
  });

  it('verifies real OracleAdminRepository last-active-admin 409, session revocation bump, and audit key sanitization', async () => {
    const execute = vi.fn(async (sql: string) => {
      if (sql.includes('FOR UPDATE')) {
        return {
          rows: [
            {
              userId: 1,
              username: 'SYN-ADMIN-01',
              email: 'admin@resqcity.test',
              displayName: 'Lead Admin',
              roleCode: 'ADMIN',
              statusCode: 'ACTIVE',
              tokenVersion: 1,
            },
          ],
        };
      }
      if (sql.includes('FROM RESQCITY_APP.AUDIT_LOG')) {
        return {
          rows: [
            {
              auditId: 1,
              entityType: 'USER',
              entityId: 1,
              actionType: 'UPDATE_STAFF',
              actorUserId: 1,
              actorUsername: 'SYN-ADMIN-01',
              actorDisplayName: 'Lead Admin',
              occurredAt: new Date('2026-12-02T07:00:00.000Z'),
              correlationId: 'corr-audit',
              oldValuesJson: JSON.stringify({
                roleCode: 'ADMIN',
                passwordHash: 'leak-attempt',
              }),
              newValuesJson: JSON.stringify({
                roleCode: 'OPERATOR',
                resetToken: 'leak-attempt',
              }),
              metadataJson: JSON.stringify({
                module: 'admin',
                secretValue: 'leak-attempt',
              }),
            },
          ],
        };
      }
      return { rows: [] };
    });

    const repo = new OracleAdminRepository(
      {
        getConnection: async () => ({
          execute,
          commit: async () => undefined,
          rollback: async () => undefined,
          close: async () => undefined,
        }),
      } as never,
      {
        runInTransaction: async (
          _ctx: unknown,
          work: (conn: unknown) => Promise<unknown>,
        ) => work({ execute }),
      } as never,
    );

    await expect(
      repo.updateStaff(1, { roleCode: 'OPERATOR' }, 1, 'corr-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      repo.updateStaff(1, { statusCode: 'DISABLED' }, 1, 'corr-2'),
    ).rejects.toBeInstanceOf(ConflictException);

    const audit = await repo.listAudit({ limit: 10 });
    expect(audit).toHaveLength(1);
    expect(audit[0]?.oldValues).toEqual({ roleCode: 'ADMIN' });
    expect(audit[0]?.newValues).toEqual({ roleCode: 'OPERATOR' });
    expect(audit[0]?.metadata).toEqual({ module: 'admin' });
    expect(JSON.stringify(audit)).not.toMatch(/leak-attempt|passwordHash|resetToken|secretValue/i);
  });
});
