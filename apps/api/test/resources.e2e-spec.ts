import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Test, type TestingModule } from '@nestjs/testing';
import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppModule } from './../src/app.module.js';
import { OracleAuthRepository } from './../src/auth/oracle-auth.repository.js';
import type { AuthRepository } from './../src/auth/auth.service.js';
import type { AuthUserRecord } from './../src/auth/auth.types.js';
import { OracleTransactionService } from './../src/oracle/oracle-transaction.service.js';
import {
  RESOURCES_REPOSITORY,
  type ResourcesRepository,
} from './../src/resources/resources.types.js';
import type { OperationalEventEnvelope } from './../src/realtime/realtime.contract.js';
import type { OperationalEventTransport } from './../src/realtime/realtime-publisher.js';
import { OPERATIONAL_EVENT_TRANSPORT } from './../src/realtime/realtime.tokens.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const RESOURCE_EVENT_PAYLOAD_KEYS = new Set([
  'inventoryId',
  'resourceId',
  'quantityOnHand',
  'quantityReserved',
  'availableQuantity',
]);

class CapturingOperationalEventTransport implements OperationalEventTransport {
  readonly events: OperationalEventEnvelope[] = [];

  publish(event: OperationalEventEnvelope): void {
    this.events.push(event);
  }
}

function assertResourceEvent(
  event: OperationalEventEnvelope,
  expected: {
    entityId: number;
    updatedAt: string;
    correlationId: string;
  },
): void {
  expect(event.eventName).toBe('resource.inventory.updated');
  expect(UUID_PATTERN.test(event.eventId)).toBe(true);
  expect(event.entityId).toBe(expected.entityId);
  expect(event.entityId).toBeGreaterThan(0);
  expect(event.updatedAt).toBe(expected.updatedAt);
  expect(event.correlationId).toBe(expected.correlationId);
  expect(event.occurredAt.includes('T')).toBe(true);
  expect(Number.isNaN(Date.parse(event.occurredAt))).toBe(false);

  const payloadKeys = Object.keys(event.payload);
  expect(payloadKeys.length).toBeLessThanOrEqual(5);
  expect(JSON.stringify(event.payload).length).toBeLessThanOrEqual(2048);
  expect(payloadKeys.every((key) => RESOURCE_EVENT_PAYLOAD_KEYS.has(key))).toBe(
    true,
  );
  expect(JSON.stringify(event)).not.toMatch(
    /password|token|secret|authorization|connectionstring|databaseurl/i,
  );
}

class InMemoryAuthRepository implements AuthRepository {
  constructor(public readonly user: AuthUserRecord) {}

  async findByUsername(username: string): Promise<AuthUserRecord | null> {
    return this.user.username === username ? { ...this.user } : null;
  }

  async findActiveById(userId: number): Promise<AuthUserRecord | null> {
    return this.user.userId === userId && this.user.statusCode === 'ACTIVE'
      ? { ...this.user }
      : null;
  }

  async updateLastLogin(): Promise<void> {}
}

describe('M6 resource routes', () => {
  let app: INestApplication;
  let password: string;
  let repository: InMemoryAuthRepository;
  let resourcesRepository: ResourcesRepository;
  let token: string;
  let eventTransport: CapturingOperationalEventTransport;

  const inventory = {
    inventoryId: 201,
    resourceId: 1,
    resourceCode: 'SIM-RES-WATER',
    resourceName: 'Drinking water',
    categoryCode: 'WATER',
    categoryLabel: 'Water',
    unitOfMeasure: 'LITER',
    holderType: 'EVACUATION_CENTER',
    holderCode: 'SIM-EVC-D1-01',
    holderName: 'Synthetic Evacuation Center',
    quantityOnHand: 100,
    quantityReserved: 10,
    availableQuantity: 90,
    updatedAt: '2026-09-13T00:00:00.000Z',
  };
  const detail = { ...inventory, movements: [] };
  const transferSource = {
    ...detail,
    inventoryId: 202,
    updatedAt: '2026-09-13T00:11:00.000Z',
  };
  const transferDestination = {
    ...detail,
    inventoryId: 201,
    updatedAt: '2026-09-13T00:10:00.000Z',
  };

  beforeEach(async () => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('RESQCITY_JWT_SECRET', randomBytes(32).toString('base64url'));
    vi.stubEnv('RESQCITY_JWT_TTL_SECONDS', '300');
    password = randomUUID();
    repository = new InMemoryAuthRepository({
      userId: 7,
      username: 'SIM-RM-01',
      email: 'resource@example.test',
      displayName: 'Synthetic Resource Manager',
      roleCode: 'RESOURCE_MANAGER',
      statusCode: 'ACTIVE',
      passwordHash: await bcrypt.hash(password, 4),
    });
    resourcesRepository = {
      listInventory: vi.fn().mockResolvedValue([inventory]),
      findInventory: vi.fn().mockResolvedValue(detail),
      listMovements: vi.fn().mockResolvedValue([]),
      receiveStock: vi.fn().mockResolvedValue(detail),
      issueStock: vi.fn().mockResolvedValue(detail),
      transferStock: vi.fn().mockResolvedValue({
        source: transferSource,
        destination: transferDestination,
      }),
      reserveForDispatch: vi.fn(),
      issueReserved: vi.fn(),
      releaseReservation: vi.fn(),
      assertAllocationForDispatch: vi.fn(),
    };
    eventTransport = new CapturingOperationalEventTransport();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(OracleAuthRepository)
      .useValue(repository)
      .overrideProvider(RESOURCES_REPOSITORY)
      .useValue(resourcesRepository)
      .overrideProvider(OracleTransactionService)
      .useValue({
        runInTransaction: vi.fn(
          async (
            _context: unknown,
            work: (connection: object) => Promise<unknown>,
          ) => work({}),
        ),
      })
      .overrideProvider(OPERATIONAL_EVENT_TRANSPORT)
      .useValue(eventTransport)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: repository.user.username, password });
    expect(login.status).toBe(200);
    token = login.body.accessToken as string;
  });

  afterEach(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  it('requires authentication for inventory list, detail, movement, and stock operations', async () => {
    const responses = await Promise.all([
      request(app.getHttpServer()).get('/api/resources/inventory'),
      request(app.getHttpServer()).get('/api/resources/inventory/201'),
      request(app.getHttpServer()).get(
        '/api/resources/inventory/201/movements',
      ),
      request(app.getHttpServer()).post('/api/resources/receive').send({}),
      request(app.getHttpServer()).post('/api/resources/issue').send({}),
      request(app.getHttpServer()).post('/api/resources/transfer').send({}),
    ]);

    expect(responses.map((response) => response.status)).toEqual([
      401, 401, 401, 401, 401, 401,
    ]);
  });

  it('returns inventory reads and accepts the stock operation routes for a resource manager', async () => {
    const reads = await Promise.all([
      request(app.getHttpServer())
        .get('/api/resources/inventory')
        .set('Authorization', `Bearer ${token}`),
      request(app.getHttpServer())
        .get('/api/resources/inventory/201')
        .set('Authorization', `Bearer ${token}`),
      request(app.getHttpServer())
        .get('/api/resources/inventory/201/movements')
        .set('Authorization', `Bearer ${token}`),
    ]);

    expect(reads[0].status).toBe(200);
    expect(reads[1].status).not.toBe(401);
    expect(reads[2].status).not.toBe(401);

    const receive = await request(app.getHttpServer())
      .post('/api/resources/receive')
      .set('Authorization', `Bearer ${token}`)
      .send({
        inventoryId: 201,
        quantity: 1,
        movementReference: 'E2E-RECEIPT-001',
      });
    const issue = await request(app.getHttpServer())
      .post('/api/resources/issue')
      .set('Authorization', `Bearer ${token}`)
      .send({
        inventoryId: 201,
        quantity: 1,
        movementReference: 'E2E-ISSUE-001',
      });
    const transfer = await request(app.getHttpServer())
      .post('/api/resources/transfer')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sourceInventoryId: 201,
        destinationInventoryId: 202,
        quantity: 1,
        transferReference: 'E2E-TRANSFER-001',
      });

    expect(receive.status).toBe(200);
    expect(issue.status).toBe(200);
    expect(transfer.status).toBe(200);
  });

  it('publishes inventory events for receive, issue, and deterministically ordered transfer mutations', async () => {
    await request(app.getHttpServer())
      .post('/api/resources/receive')
      .set('Authorization', `Bearer ${token}`)
      .set('X-Correlation-Id', 'resource-event-receive-001')
      .send({
        inventoryId: 201,
        quantity: 1,
        movementReference: 'E2E-EVENT-RECEIVE-001',
      })
      .expect(200);
    await request(app.getHttpServer())
      .post('/api/resources/issue')
      .set('Authorization', `Bearer ${token}`)
      .set('X-Correlation-Id', 'resource-event-issue-001')
      .send({
        inventoryId: 201,
        quantity: 1,
        movementReference: 'E2E-EVENT-ISSUE-001',
      })
      .expect(200);
    const transfer = await request(app.getHttpServer())
      .post('/api/resources/transfer')
      .set('Authorization', `Bearer ${token}`)
      .set('X-Correlation-Id', 'resource-event-transfer-001')
      .send({
        sourceInventoryId: 202,
        destinationInventoryId: 201,
        quantity: 1,
        transferReference: 'E2E-EVENT-TRANSFER-001',
      })
      .expect(200);

    expect(transfer.body.source.inventoryId).toBe(202);
    expect(transfer.body.destination.inventoryId).toBe(201);
    expect(transfer.body.source.inventoryId).not.toBe(
      transfer.body.destination.inventoryId,
    );

    expect(eventTransport.events.map((event) => event.entityId)).toEqual([
      201, 201, 201, 202,
    ]);
    expect(eventTransport.events.map((event) => event.correlationId)).toEqual([
      'resource-event-receive-001',
      'resource-event-issue-001',
      'resource-event-transfer-001',
      'resource-event-transfer-001',
    ]);
    expect(eventTransport.events.map((event) => event.updatedAt)).toEqual([
      detail.updatedAt,
      detail.updatedAt,
      transferDestination.updatedAt,
      transferSource.updatedAt,
    ]);
    for (const [index, event] of eventTransport.events.entries()) {
      assertResourceEvent(event, {
        entityId: [201, 201, 201, 202][index],
        updatedAt: [
          detail.updatedAt,
          detail.updatedAt,
          transferDestination.updatedAt,
          transferSource.updatedAt,
        ][index],
        correlationId: [
          'resource-event-receive-001',
          'resource-event-issue-001',
          'resource-event-transfer-001',
          'resource-event-transfer-001',
        ][index],
      });
    }
    expect(
      new Set(eventTransport.events.map((event) => event.eventId)).size,
    ).toBe(eventTransport.events.length);
  });

  it('emits no operational event for resource reads, rejected commands, invalid input, or forbidden actors', async () => {
    await request(app.getHttpServer())
      .get('/api/resources/inventory')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/resources/inventory/201')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/resources/inventory/201/movements')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    repository.user.roleCode = 'OPERATOR';
    const forbidden = await request(app.getHttpServer())
      .post('/api/resources/receive')
      .set('Authorization', `Bearer ${token}`)
      .send({
        inventoryId: 201,
        quantity: 1,
        movementReference: 'E2E-EVENT-FORBIDDEN-001',
      });
    expect(forbidden.status).toBe(403);
    repository.user.roleCode = 'RESOURCE_MANAGER';

    const invalid = await request(app.getHttpServer())
      .post('/api/resources/receive')
      .set('Authorization', `Bearer ${token}`)
      .send({
        inventoryId: 201,
        quantity: 1,
        movementReference: 'E2E-EVENT-INVALID-001',
        actorUserId: 999,
      });
    expect(invalid.status).toBe(400);

    vi.mocked(resourcesRepository.receiveStock).mockRejectedValueOnce({
      errorNum: 20430,
      message: 'PKG_RESOURCE stock conflict',
    });
    const failed = await request(app.getHttpServer())
      .post('/api/resources/receive')
      .set('Authorization', `Bearer ${token}`)
      .set('X-Correlation-Id', 'resource-event-failed-001')
      .send({
        inventoryId: 201,
        quantity: 1,
        movementReference: 'E2E-EVENT-FAILED-001',
      });
    expect(failed.status).toBe(409);

    expect(eventTransport.events).toHaveLength(0);
  });

  it('allows operators to read inventory but restricts stock mutations to resource managers', async () => {
    repository.user.roleCode = 'OPERATOR';
    const read = await request(app.getHttpServer())
      .get('/api/resources/inventory')
      .set('Authorization', `Bearer ${token}`);
    const forbidden = await request(app.getHttpServer())
      .post('/api/resources/receive')
      .set('Authorization', `Bearer ${token}`)
      .send({
        inventoryId: 201,
        quantity: 1,
        movementReference: 'E2E-FORBIDDEN-001',
      });

    expect(read.status).toBe(200);
    expect(forbidden.status).toBe(403);
    expect(resourcesRepository.receiveStock).not.toHaveBeenCalled();
  });

  it('rejects caller-supplied actor identity before a stock package is invoked', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/resources/receive')
      .set('Authorization', `Bearer ${token}`)
      .send({
        inventoryId: 201,
        quantity: 1,
        movementReference: 'E2E-ACTOR-001',
        actorUserId: 999,
      });

    expect(response.status).toBe(400);
    expect(resourcesRepository.receiveStock).not.toHaveBeenCalled();
  });

  it('maps package stock conflicts to a redacted stable error envelope', async () => {
    vi.mocked(resourcesRepository.receiveStock).mockRejectedValueOnce({
      errorNum: 20430,
      message:
        'PKG_RESOURCE reservation exceeds stock ORA-20430 internal detail',
    });
    const response = await request(app.getHttpServer())
      .post('/api/resources/receive')
      .set('Authorization', `Bearer ${token}`)
      .set('X-Correlation-Id', 'resource-conflict-001')
      .send({
        inventoryId: 201,
        quantity: 1,
        movementReference: 'E2E-CONFLICT-001',
      });

    expect(response.status).toBe(409);
    expect(response.headers['x-correlation-id']).toBe('resource-conflict-001');
    expect(response.body).toEqual({
      error: {
        code: 'INSUFFICIENT_RESOURCE',
        correlationId: 'resource-conflict-001',
        message: 'The requested resource is no longer available.',
        retryable: false,
      },
    });
    expect(JSON.stringify(response.body)).not.toMatch(
      /ORA|PKG_RESOURCE|internal detail/i,
    );
  });
});
