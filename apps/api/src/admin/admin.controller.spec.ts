import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { type INestApplication } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test, type TestingModule } from '@nestjs/testing';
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

import {
  AUTH_REPOSITORY,
  type AuthRepository,
} from '../auth/auth.service.js';
import type { AuthUserRecord } from '../auth/auth.types.js';
import { SafeHttpExceptionFilter } from '../common/safe-http-exception.filter.js';
import { ORACLE_NATIVE_DRIVER } from '../oracle/oracle-pool.service.js';
import { AdminModule } from './admin.module.js';
import {
  ADMIN_REPOSITORY,
  type AdminRepository,
  type StaffUser,
} from './admin.types.js';

class InMemoryAuthRepository implements AuthRepository {
  constructor(public readonly users: AuthUserRecord[]) {}

  async findByUsername(username: string): Promise<AuthUserRecord | null> {
    return this.users.find((u) => u.username === username) ?? null;
  }

  async findActiveById(userId: number): Promise<AuthUserRecord | null> {
    return (
      this.users.find(
        (u) => u.userId === userId && u.statusCode === 'ACTIVE',
      ) ?? null
    );
  }

  async updateLastLogin(): Promise<void> {}

  async incrementTokenVersion(userId: number): Promise<void> {
    const user = this.users.find((u) => u.userId === userId);
    if (user) {
      user.tokenVersion = (user.tokenVersion ?? 1) + 1;
    }
  }
}

describe('AdminController RBAC and API contract', () => {
  let app: INestApplication;
  let adminToken: string;
  let operatorToken: string;
  let adminRepo: AdminRepository;

  const sampleStaff: StaffUser = {
    userId: 12,
    username: 'dispatcher.two',
    email: 'disp2@example.test',
    displayName: 'Dispatcher Two',
    roleCode: 'OPERATOR',
    statusCode: 'ACTIVE',
    tokenVersion: 1,
    lastLoginAt: null,
    createdAt: '2026-12-02T00:00:00.000Z',
    updatedAt: '2026-12-02T00:00:00.000Z',
  };

  beforeAll(async () => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('RESQCITY_JWT_SECRET', randomBytes(32).toString('base64url'));
    const password = randomUUID();
    const passwordHash = await bcrypt.hash(password, 4);

    const authRepo = new InMemoryAuthRepository([
      {
        userId: 1,
        username: 'SIM-ADMIN-01',
        email: 'admin@example.test',
        displayName: 'Admin',
        roleCode: 'ADMIN',
        statusCode: 'ACTIVE',
        passwordHash,
        tokenVersion: 1,
      },
      {
        userId: 7,
        username: 'SIM-OP-01',
        email: 'operator@example.test',
        displayName: 'Dispatcher',
        roleCode: 'OPERATOR',
        statusCode: 'ACTIVE',
        passwordHash,
        tokenVersion: 1,
      },
    ]);

    adminRepo = {
      listStaff: vi.fn().mockResolvedValue([sampleStaff]),
      findStaffById: vi.fn().mockResolvedValue(sampleStaff),
      createStaff: vi.fn().mockResolvedValue(sampleStaff),
      updateStaff: vi
        .fn()
        .mockResolvedValue({ staff: sampleStaff, sessionRevoked: false }),
      resetStaffPassword: vi.fn().mockResolvedValue({
        userId: 12,
        resetAt: '2026-12-02T01:00:00.000Z',
        status: 'ok',
      }),
      listAudit: vi.fn().mockResolvedValue([
        {
          auditId: 901,
          entityType: 'USER',
          entityId: 12,
          actionType: 'CREATE_STAFF',
          actorUserId: 1,
          actorUsername: 'SIM-ADMIN-01',
          actorDisplayName: 'Admin',
          occurredAt: '2026-12-02T00:00:00.000Z',
          correlationId: 'corr-1',
          oldValues: null,
          newValues: { roleCode: 'OPERATOR' },
          metadata: { module: 'admin' },
        },
      ]),
      createTeam: vi.fn().mockResolvedValue({
        teamId: 5,
        teamCode: 'TEAM-5',
        teamName: 'Rescue 5',
        statusCode: 'ACTIVE',
        baseLatitude: 14.676,
        baseLongitude: 121.0437,
        createdAt: '2026-12-02T00:00:00.000Z',
        updatedAt: '2026-12-02T00:00:00.000Z',
      }),
      updateTeam: vi.fn().mockResolvedValue({
        teamId: 5,
        teamCode: 'TEAM-5',
        teamName: 'Rescue 5 Updated',
        statusCode: 'UNAVAILABLE',
        baseLatitude: 14.676,
        baseLongitude: 121.0437,
        createdAt: '2026-12-02T00:00:00.000Z',
        updatedAt: '2026-12-02T00:05:00.000Z',
      }),
      createVehicle: vi.fn().mockResolvedValue({
        vehicleId: 9,
        vehicleCode: 'VEH-9',
        vehicleType: 'AMBULANCE',
        plateNumber: 'RES-009',
        teamId: 5,
        statusCode: 'AVAILABLE',
        capacity: 4,
        currentLatitude: null,
        currentLongitude: null,
        createdAt: '2026-12-02T00:00:00.000Z',
        updatedAt: '2026-12-02T00:00:00.000Z',
      }),
      updateVehicle: vi.fn().mockResolvedValue({
        vehicleId: 9,
        vehicleCode: 'VEH-9',
        vehicleType: 'AMBULANCE',
        plateNumber: 'RES-009',
        teamId: 5,
        statusCode: 'MAINTENANCE',
        capacity: 4,
        currentLatitude: null,
        currentLongitude: null,
        createdAt: '2026-12-02T00:00:00.000Z',
        updatedAt: '2026-12-02T00:05:00.000Z',
      }),
      listResources: vi.fn().mockResolvedValue([]),
      createResource: vi.fn().mockResolvedValue({
        resourceId: 4,
        resourceCode: 'MED-KIT',
        resourceName: 'Trauma Kit',
        categoryCode: 'MEDICAL',
        unitOfMeasure: 'BOX',
        minimumStock: 10,
        isActive: true,
        createdAt: '2026-12-02T00:00:00.000Z',
        updatedAt: '2026-12-02T00:00:00.000Z',
      }),
      updateResource: vi.fn().mockResolvedValue({
        resourceId: 4,
        resourceCode: 'MED-KIT',
        resourceName: 'Trauma Kit',
        categoryCode: 'MEDICAL',
        unitOfMeasure: 'BOX',
        minimumStock: 15,
        isActive: true,
        createdAt: '2026-12-02T00:00:00.000Z',
        updatedAt: '2026-12-02T00:05:00.000Z',
      }),
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [AdminModule],
      providers: [{ provide: APP_FILTER, useClass: SafeHttpExceptionFilter }],
    })
      .overrideProvider(ORACLE_NATIVE_DRIVER)
      .useValue({ createPool: vi.fn() })
      .overrideProvider(AUTH_REPOSITORY)
      .useValue(authRepo)
      .overrideProvider(ADMIN_REPOSITORY)
      .useValue(adminRepo)
      .compile();

    app = moduleRef.createNestApplication();
    await app.init();

    adminToken = (
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: 'SIM-ADMIN-01', password })
    ).body.accessToken as string;

    operatorToken = (
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: 'SIM-OP-01', password })
    ).body.accessToken as string;
  }, 30_000);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterAll(async () => {
    await app?.close();
    vi.unstubAllEnvs();
  }, 30_000);

  it('rejects unauthenticated requests with 401 and OPERATOR role with 403 across all admin routes', async () => {
    const unauth = await Promise.all([
      request(app.getHttpServer()).get('/api/admin/staff'),
      request(app.getHttpServer()).post('/api/admin/staff').send({}),
      request(app.getHttpServer()).get('/api/admin/audit'),
      request(app.getHttpServer()).post('/api/admin/teams').send({}),
      request(app.getHttpServer()).post('/api/admin/vehicles').send({}),
      request(app.getHttpServer()).post('/api/admin/resources').send({}),
    ]);
    expect(unauth.every((res) => res.status === 401)).toBe(true);

    const operatorForbidden = await Promise.all([
      request(app.getHttpServer())
        .get('/api/admin/staff')
        .set('Authorization', `Bearer ${operatorToken}`),
      request(app.getHttpServer())
        .post('/api/admin/staff')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({}),
      request(app.getHttpServer())
        .patch('/api/admin/staff/12')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({ statusCode: 'DISABLED' }),
      request(app.getHttpServer())
        .post('/api/admin/staff/12/reset-password')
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
    ]);
    expect(operatorForbidden.every((res) => res.status === 403)).toBe(true);
    expect(adminRepo.listStaff).not.toHaveBeenCalled();
  });

  it('allows ADMIN to manage staff, audit, teams, vehicles, and resources with safe responses', async () => {
    const staffList = await request(app.getHttpServer())
      .get('/api/admin/staff?role=OPERATOR')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(staffList.status).toBe(200);
    expect(staffList.body).toEqual([sampleStaff]);

    const createdStaff = await request(app.getHttpServer())
      .post('/api/admin/staff')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'dispatcher.two',
        password: 'secure-password-9',
        roleCode: 'OPERATOR',
        displayName: 'Dispatcher Two',
        email: 'disp2@example.test',
      });
    expect(createdStaff.status).toBe(201);
    expect(JSON.stringify(createdStaff.body)).not.toMatch(/passwordHash|secure-password-9/i);

    const reset = await request(app.getHttpServer())
      .post('/api/admin/staff/12/reset-password')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ password: 'another-password-9' });
    expect(reset.status).toBe(200);
    expect(JSON.stringify(reset.body)).not.toMatch(/password|hash/i);

    const audit = await request(app.getHttpServer())
      .get('/api/admin/audit?entityType=USER&limit=10')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(audit.status).toBe(200);
    expect(audit.body).toHaveLength(1);

    const team = await request(app.getHttpServer())
      .post('/api/admin/teams')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        teamCode: 'TEAM-5',
        teamName: 'Rescue 5',
        baseLatitude: 14.676,
        baseLongitude: 121.0437,
      });
    expect(team.status).toBe(201);

    const vehicle = await request(app.getHttpServer())
      .post('/api/admin/vehicles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        vehicleCode: 'VEH-9',
        vehicleType: 'AMBULANCE',
        plateNumber: 'RES-009',
        teamId: 5,
        capacity: 4,
      });
    expect(vehicle.status).toBe(201);

    const resource = await request(app.getHttpServer())
      .post('/api/admin/resources')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        resourceCode: 'MED-KIT',
        resourceName: 'Trauma Kit',
        categoryCode: 'MEDICAL',
        unitOfMeasure: 'BOX',
        minimumStock: 10,
      });
    expect(resource.status).toBe(201);
  });
});
