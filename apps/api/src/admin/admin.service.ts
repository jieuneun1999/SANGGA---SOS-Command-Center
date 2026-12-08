import { randomUUID } from 'node:crypto';
import {
  Inject,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';

import type { AuthenticatedActor } from '../auth/auth.types.js';
import { SessionRevocationService } from '../auth/session-revocation.service.js';
import { CorrelationContext } from '../common/correlation-context.js';
import { SosGateway } from '../sos/sos.gateway.js';
import {
  ADMIN_REPOSITORY,
  type AdminAuditEntry,
  type AdminAuditQuery,
  type AdminRepository,
  type AdminResourceRecord,
  type AdminTeamRecord,
  type AdminVehicleRecord,
  type CreateResourceInput,
  type CreateStaffInput,
  type CreateTeamInput,
  type CreateVehicleInput,
  type ResetStaffPasswordResult,
  type StaffListQuery,
  type StaffUser,
  type UpdateResourceInput,
  type UpdateStaffInput,
  type UpdateTeamInput,
  type UpdateVehicleInput,
} from './admin.types.js';

const BCRYPT_COST = 10;

@Injectable()
export class AdminService {
  constructor(
    @Inject(ADMIN_REPOSITORY) private readonly repository: AdminRepository,
    @Optional() private readonly correlation?: CorrelationContext,
    @Optional() private readonly sosGateway?: SosGateway,
    @Optional() private readonly sessionRevocation?: SessionRevocationService,
  ) {}

  listStaff(query?: StaffListQuery): Promise<StaffUser[]> {
    return this.repository.listStaff(query);
  }

  findStaffById(userId: number): Promise<StaffUser | null> {
    return this.repository.findStaffById(userId);
  }

  async createStaff(
    input: CreateStaffInput,
    actor: AuthenticatedActor,
  ): Promise<StaffUser> {
    const actorUserId = this.requireActorId(actor);
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);
    return this.repository.createStaff(
      {
        username: input.username,
        passwordHash,
        roleCode: input.roleCode,
        displayName: input.displayName ?? null,
        email: input.email ?? null,
        statusCode: input.statusCode ?? 'ACTIVE',
      },
      actorUserId,
      this.correlationId(),
    );
  }

  async updateStaff(
    userId: number,
    input: UpdateStaffInput,
    actor: AuthenticatedActor,
  ): Promise<StaffUser> {
    const actorUserId = this.requireActorId(actor);
    const result = await this.repository.updateStaff(
      userId,
      input,
      actorUserId,
      this.correlationId(),
    );
    if (result.sessionRevoked) {
      this.revokeUserSessions(userId);
    }
    return result.staff;
  }

  async resetStaffPassword(
    userId: number,
    password: string,
    actor: AuthenticatedActor,
  ): Promise<ResetStaffPasswordResult> {
    const actorUserId = this.requireActorId(actor);
    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
    const result = await this.repository.resetStaffPassword(
      userId,
      passwordHash,
      actorUserId,
      this.correlationId(),
    );
    this.revokeUserSessions(userId);
    return result;
  }

  listAudit(query?: AdminAuditQuery): Promise<AdminAuditEntry[]> {
    return this.repository.listAudit(query);
  }

  createTeam(
    input: CreateTeamInput,
    actor: AuthenticatedActor,
  ): Promise<AdminTeamRecord> {
    return this.repository.createTeam(
      input,
      this.requireActorId(actor),
      this.correlationId(),
    );
  }

  updateTeam(
    teamId: number,
    input: UpdateTeamInput,
    actor: AuthenticatedActor,
  ): Promise<AdminTeamRecord> {
    return this.repository.updateTeam(
      teamId,
      input,
      this.requireActorId(actor),
      this.correlationId(),
    );
  }

  createVehicle(
    input: CreateVehicleInput,
    actor: AuthenticatedActor,
  ): Promise<AdminVehicleRecord> {
    return this.repository.createVehicle(
      input,
      this.requireActorId(actor),
      this.correlationId(),
    );
  }

  updateVehicle(
    vehicleId: number,
    input: UpdateVehicleInput,
    actor: AuthenticatedActor,
  ): Promise<AdminVehicleRecord> {
    return this.repository.updateVehicle(
      vehicleId,
      input,
      this.requireActorId(actor),
      this.correlationId(),
    );
  }

  listResources(): Promise<AdminResourceRecord[]> {
    return this.repository.listResources();
  }

  createResource(
    input: CreateResourceInput,
    actor: AuthenticatedActor,
  ): Promise<AdminResourceRecord> {
    return this.repository.createResource(
      input,
      this.requireActorId(actor),
      this.correlationId(),
    );
  }

  updateResource(
    resourceId: number,
    input: UpdateResourceInput,
    actor: AuthenticatedActor,
  ): Promise<AdminResourceRecord> {
    return this.repository.updateResource(
      resourceId,
      input,
      this.requireActorId(actor),
      this.correlationId(),
    );
  }

  private requireActorId(actor: AuthenticatedActor): number {
    if (!Number.isSafeInteger(actor.userId) || actor.userId <= 0) {
      throw new UnauthorizedException('Authentication is required');
    }
    return actor.userId;
  }

  private correlationId(): string {
    return this.correlation?.current() ?? randomUUID();
  }

  private revokeUserSessions(userId: number): void {
    if (this.sosGateway) {
      this.sosGateway.disconnectUser(userId);
      return;
    }
    this.sessionRevocation?.disconnectUser(userId);
  }
}
