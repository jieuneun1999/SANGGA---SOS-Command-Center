export const ADMIN_STAFF_ROLES = ['ADMIN', 'OPERATOR'] as const;
export type AdminStaffRole = (typeof ADMIN_STAFF_ROLES)[number];

export const ADMIN_STAFF_STATUSES = ['ACTIVE', 'DISABLED'] as const;
export type AdminStaffStatus = (typeof ADMIN_STAFF_STATUSES)[number];

export const ADMIN_TEAM_STATUSES = ['ACTIVE', 'UNAVAILABLE'] as const;
export type AdminTeamStatus = (typeof ADMIN_TEAM_STATUSES)[number];

export const ADMIN_VEHICLE_STATUSES = [
  'AVAILABLE',
  'MAINTENANCE',
  'OUT_OF_SERVICE',
] as const;
export type AdminVehicleStatus = (typeof ADMIN_VEHICLE_STATUSES)[number];

export const ADMIN_RESOURCE_CATEGORIES = [
  'MEDICAL',
  'FOOD',
  'WATER',
  'SHELTER',
  'EQUIPMENT',
  'OTHER',
] as const;
export type AdminResourceCategory = (typeof ADMIN_RESOURCE_CATEGORIES)[number];

export const ADMIN_AUDIT_ENTITY_TYPES = [
  'USER',
  'RESPONDER_TEAM',
  'RESPONDER',
  'VEHICLE',
  'RESOURCE',
  'RESOURCE_INVENTORY',
] as const;
export type AdminAuditEntityType = (typeof ADMIN_AUDIT_ENTITY_TYPES)[number];

export interface StaffUser {
  userId: number;
  username: string;
  email: string | null;
  displayName: string | null;
  roleCode: AdminStaffRole | string;
  statusCode: string;
  tokenVersion: number;
  lastLoginAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface StaffListQuery {
  search?: string;
  role?: AdminStaffRole;
  status?: AdminStaffStatus;
}

export interface CreateStaffInput {
  username: string;
  password: string;
  roleCode: AdminStaffRole;
  displayName?: string | null;
  email?: string | null;
  statusCode?: AdminStaffStatus;
}

export interface CreateStaffPersistenceInput {
  username: string;
  passwordHash: string;
  roleCode: AdminStaffRole;
  displayName: string | null;
  email: string | null;
  statusCode: AdminStaffStatus;
}

export interface UpdateStaffInput {
  displayName?: string | null;
  email?: string | null;
  roleCode?: AdminStaffRole;
  statusCode?: AdminStaffStatus;
}

export interface UpdateStaffPersistenceResult {
  staff: StaffUser;
  sessionRevoked: boolean;
}

export interface ResetStaffPasswordInput {
  password: string;
}

export interface ResetStaffPasswordResult {
  userId: number;
  resetAt: string;
  status: 'ok';
}

export interface AdminAuditQuery {
  entityType?: AdminAuditEntityType;
  actionType?: string;
  limit?: number;
}

export interface AdminAuditEntry {
  auditId: number;
  entityType: string;
  entityId: number;
  actionType: string;
  actorUserId: number | null;
  actorUsername: string | null;
  actorDisplayName: string | null;
  occurredAt: string | null;
  correlationId: string | null;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  metadata: Record<string, unknown> | null;
}

export interface CreateTeamInput {
  teamCode: string;
  teamName: string;
  statusCode?: AdminTeamStatus;
  baseLatitude?: number | null;
  baseLongitude?: number | null;
}

export interface UpdateTeamInput {
  teamName?: string;
  statusCode?: AdminTeamStatus;
  baseLatitude?: number | null;
  baseLongitude?: number | null;
}

export interface AdminTeamRecord {
  teamId: number;
  teamCode: string;
  teamName: string;
  statusCode: string;
  baseLatitude: number | null;
  baseLongitude: number | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface CreateVehicleInput {
  vehicleCode: string;
  vehicleType: string;
  plateNumber: string;
  teamId?: number | null;
  statusCode?: AdminVehicleStatus;
  capacity?: number;
  currentLatitude?: number | null;
  currentLongitude?: number | null;
}

export interface UpdateVehicleInput {
  vehicleType?: string;
  plateNumber?: string;
  teamId?: number | null;
  statusCode?: AdminVehicleStatus;
  capacity?: number;
  currentLatitude?: number | null;
  currentLongitude?: number | null;
}

export interface AdminVehicleRecord {
  vehicleId: number;
  vehicleCode: string;
  vehicleType: string;
  plateNumber: string;
  teamId: number | null;
  statusCode: string;
  capacity: number;
  currentLatitude: number | null;
  currentLongitude: number | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface CreateResourceInput {
  resourceCode: string;
  resourceName: string;
  categoryCode: AdminResourceCategory;
  unitOfMeasure: string;
  minimumStock?: number;
  isActive?: boolean;
}

export interface UpdateResourceInput {
  resourceName?: string;
  categoryCode?: AdminResourceCategory;
  unitOfMeasure?: string;
  minimumStock?: number;
  isActive?: boolean;
}

export interface AdminResourceRecord {
  resourceId: number;
  resourceCode: string;
  resourceName: string;
  categoryCode: string;
  unitOfMeasure: string;
  minimumStock: number;
  isActive: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface AdminRepository {
  listStaff(query?: StaffListQuery): Promise<StaffUser[]>;
  findStaffById(userId: number): Promise<StaffUser | null>;
  createStaff(
    input: CreateStaffPersistenceInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<StaffUser>;
  updateStaff(
    userId: number,
    input: UpdateStaffInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<UpdateStaffPersistenceResult>;
  resetStaffPassword(
    userId: number,
    passwordHash: string,
    actorUserId: number,
    correlationId: string,
  ): Promise<ResetStaffPasswordResult>;
  listAudit(query?: AdminAuditQuery): Promise<AdminAuditEntry[]>;
  createTeam(
    input: CreateTeamInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<AdminTeamRecord>;
  updateTeam(
    teamId: number,
    input: UpdateTeamInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<AdminTeamRecord>;
  createVehicle(
    input: CreateVehicleInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<AdminVehicleRecord>;
  updateVehicle(
    vehicleId: number,
    input: UpdateVehicleInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<AdminVehicleRecord>;
  listResources(): Promise<AdminResourceRecord[]>;
  createResource(
    input: CreateResourceInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<AdminResourceRecord>;
  updateResource(
    resourceId: number,
    input: UpdateResourceInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<AdminResourceRecord>;
}

export const ADMIN_REPOSITORY = Symbol('ADMIN_REPOSITORY');
