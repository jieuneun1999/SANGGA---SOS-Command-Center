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
import { JwtTokenService } from './../src/auth/jwt-token.service.js';
import {
  DISPATCH_REPOSITORY,
  type DispatchDetail,
  type DispatchRepository,
  type DispatchTimelineResponse,
} from './../src/dispatches/dispatch.types.js';
import {
  RESOURCES_REPOSITORY,
  type ResourceAllocation,
  type ResourcesRepository,
} from './../src/resources/resources.types.js';
import { OracleTransactionService } from './../src/oracle/oracle-transaction.service.js';
import type { OperationalEventEnvelope } from './../src/realtime/realtime.contract.js';
import type { OperationalEventTransport } from './../src/realtime/realtime-publisher.js';
import { OPERATIONAL_EVENT_TRANSPORT } from './../src/realtime/realtime.tokens.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const DISPATCH_EVENT_PAYLOAD_KEYS = new Set([
  'dispatchId',
  'incidentId',
  'teamId',
  'responderId',
  'vehicleId',
  'statusCode',
  'allocationCount',
  'teamStatusCode',
  'responderStatusCode',
  'dispatchStatusCode',
  'vehicleStatusCode',
  'inventoryId',
  'allocationId',
  'quantityReserved',
  'quantityIssued',
  'allocationIds',
  'statusCodes',
]);

class CapturingOperationalEventTransport implements OperationalEventTransport {
  readonly events: OperationalEventEnvelope[] = [];

  publish(event: OperationalEventEnvelope): void {
    this.events.push(event);
  }
}

function assertDispatchEvent(
  event: OperationalEventEnvelope,
  expected: {
    eventName: string;
    entityId: number;
    updatedAt: string;
    correlationId: string;
  },
): void {
  expect(event.eventName).toBe(expected.eventName);
  expect(UUID_PATTERN.test(event.eventId)).toBe(true);
  expect(event.entityId).toBe(expected.entityId);
  expect(event.entityId).toBeGreaterThan(0);
  expect(event.updatedAt).toBe(expected.updatedAt);
  expect(event.correlationId).toBe(expected.correlationId);
  expect(event.occurredAt.includes('T')).toBe(true);
  expect(Number.isNaN(Date.parse(event.occurredAt))).toBe(false);

  const payloadKeys = Object.keys(event.payload);
  expect(payloadKeys.length).toBeLessThanOrEqual(8);
  expect(JSON.stringify(event.payload).length).toBeLessThanOrEqual(2048);
  expect(payloadKeys.every((key) => DISPATCH_EVENT_PAYLOAD_KEYS.has(key))).toBe(
    true,
  );
  expect(JSON.stringify(event)).not.toMatch(
    /password|token|secret|authorization|connectionstring|databaseurl/i,
  );
}

const dispatch: DispatchDetail = {
  dispatchId: 44,
  dispatchReference: 'DSP-44',
  incidentId: 7,
  incidentReference: 'INC-7',
  incidentTypeCode: 'FLOOD',
  incidentStatusCode: 'OPEN',
  teamId: 3,
  teamCode: 'TEAM-3',
  teamName: 'Team 3',
  teamStatusCode: 'ACTIVE',
  responderId: null,
  responderCode: null,
  responderDisplayName: null,
  responderStatusCode: null,
  vehicleId: null,
  vehicleCode: null,
  vehicleType: null,
  vehicleStatusCode: null,
  statusCode: 'RECOMMENDED',
  statusLabel: 'Recommended',
  requestedAt: '2026-09-13T00:00:00.000Z',
  recommendedByUserId: 7,
  approvedByUserId: null,
  approvedAt: null,
  departedAt: null,
  arrivedAt: null,
  completedAt: null,
  notes: null,
  createdAt: '2026-09-13T00:00:00.000Z',
  updatedAt: '2026-09-13T00:00:00.000Z',
  resourceAllocations: [],
  timeline: [],
};

const approvedDispatch: DispatchDetail = {
  ...dispatch,
  teamId: 3,
  teamStatusCode: 'DEPLOYED',
  responderId: 11,
  responderCode: 'RESP-11',
  responderDisplayName: 'Synthetic Responder',
  responderStatusCode: 'ASSIGNED',
  vehicleId: 21,
  vehicleCode: 'VEH-21',
  vehicleType: 'AMBULANCE',
  vehicleStatusCode: 'DEPLOYED',
  statusCode: 'APPROVED',
  statusLabel: 'Approved',
  approvedByUserId: 7,
  approvedAt: '2026-09-13T00:05:00.000Z',
  updatedAt: '2026-09-13T00:05:00.000Z',
  resourceAllocations: [
    {
      allocationId: 702,
      dispatchId: 44,
      inventoryId: 302,
      quantityReserved: 1,
      quantityIssued: 0,
      statusCode: 'RESERVED',
      reservedAt: '2026-09-13T00:05:02.000Z',
      issuedAt: null,
      releasedAt: null,
      updatedAt: '2026-09-13T00:05:02.000Z',
    },
    {
      allocationId: 701,
      dispatchId: 44,
      inventoryId: 301,
      quantityReserved: 2,
      quantityIssued: 0,
      statusCode: 'RESERVED',
      reservedAt: '2026-09-13T00:05:01.000Z',
      issuedAt: null,
      releasedAt: null,
      updatedAt: '2026-09-13T00:05:01.000Z',
    },
  ],
};

const issuedAllocation: ResourceAllocation = {
  allocationId: 701,
  dispatchId: 44,
  inventoryId: 301,
  quantityReserved: 2,
  quantityIssued: 2,
  statusCode: 'ISSUED',
  reservedAt: '2026-09-13T00:05:01.000Z',
  issuedAt: '2026-09-13T00:06:01.000Z',
  releasedAt: null,
  updatedAt: '2026-09-13T00:06:01.000Z',
};

const releasedAllocation: ResourceAllocation = {
  ...issuedAllocation,
  statusCode: 'RELEASED',
  quantityIssued: 0,
  releasedAt: '2026-09-13T00:07:01.000Z',
  updatedAt: '2026-09-13T00:07:01.000Z',
};

const {
  resourceAllocations: _resourceAllocations,
  timeline: _timeline,
  ...listItem
} = dispatch;
const timeline: DispatchTimelineResponse = {
  dispatchId: 44,
  dispatchReference: 'DSP-44',
  timeline: [
    {
      eventId: 1001,
      eventType: 'AUDIT',
      actionType: 'CREATE_RECOMMENDATION',
      statusCode: 'RECOMMENDED',
      priorStatusCode: null,
      occurredAt: '2026-09-13T00:00:00.000Z',
      actorUserId: 7,
      actorUsername: 'SIM-OP-01',
      reason: null,
      correlationId: 'dispatch-correlation-1',
    },
  ],
};

class InMemoryAuthRepository implements AuthRepository {
  constructor(public readonly users: AuthUserRecord[]) {}

  async findByUsername(username: string): Promise<AuthUserRecord | null> {
    return this.users.find((user) => user.username === username) ?? null;
  }

  async findActiveById(userId: number): Promise<AuthUserRecord | null> {
    return (
      this.users.find(
        (user) => user.userId === userId && user.statusCode === 'ACTIVE',
      ) ?? null
    );
  }

  async updateLastLogin(): Promise<void> {}
}

describe('M6 dispatch API routes', () => {
  let app: INestApplication;
  let password: string;
  let authRepository: InMemoryAuthRepository;
  let dispatchRepository: DispatchRepository;
  let resourcesRepository: ResourcesRepository;
  let operatorToken: string;
  let citizenToken: string;
  let eventTransport: CapturingOperationalEventTransport;

  beforeEach(async () => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('RESQCITY_JWT_SECRET', randomBytes(32).toString('base64url'));
    vi.stubEnv('RESQCITY_JWT_TTL_SECONDS', '300');
    password = randomUUID();
    authRepository = new InMemoryAuthRepository([
      {
        userId: 7,
        username: 'SIM-OP-01',
        email: 'operator@example.test',
        displayName: 'Synthetic Operator',
        roleCode: 'OPERATOR',
        statusCode: 'ACTIVE',
        passwordHash: await bcrypt.hash(password, 4),
      },
      {
        userId: 8,
        username: 'SIM-CITIZEN-01',
        email: 'citizen@example.test',
        displayName: 'Synthetic Citizen',
        roleCode: 'CITIZEN',
        statusCode: 'ACTIVE',
        passwordHash: await bcrypt.hash(password, 4),
      },
    ]);
    dispatchRepository = {
      list: vi.fn().mockResolvedValue([listItem]),
      findById: vi.fn().mockResolvedValue(dispatch),
      getTimeline: vi.fn().mockResolvedValue(timeline),
      readDetail: vi.fn().mockResolvedValue(dispatch),
      claimIdempotency: vi.fn().mockResolvedValue({
        replay: false,
        resultEntityId: null,
        resultStatusCode: null,
      }),
      completeIdempotency: vi.fn().mockResolvedValue(undefined),
      createRecommendation: vi.fn().mockResolvedValue(dispatch),
      approve: vi.fn().mockResolvedValue(dispatch),
      markEnRoute: vi.fn().mockResolvedValue(dispatch),
      markArrived: vi.fn().mockResolvedValue(dispatch),
      complete: vi.fn().mockResolvedValue(dispatch),
      cancel: vi.fn().mockResolvedValue(dispatch),
    };
    resourcesRepository = {
      listInventory: vi.fn(),
      findInventory: vi.fn(),
      listMovements: vi.fn(),
      receiveStock: vi.fn(),
      issueStock: vi.fn(),
      transferStock: vi.fn(),
      reserveForDispatch: vi.fn(),
      issueReserved: vi.fn().mockResolvedValue(issuedAllocation),
      releaseReservation: vi.fn().mockResolvedValue(releasedAllocation),
      assertAllocationForDispatch: vi.fn().mockResolvedValue(undefined),
      loadTeamAndReserve: vi.fn(),
    };
    eventTransport = new CapturingOperationalEventTransport();
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(OracleAuthRepository)
      .useValue(authRepository)
      .overrideProvider(DISPATCH_REPOSITORY)
      .useValue(dispatchRepository)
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

    const operatorLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'SIM-OP-01', password });
    operatorToken = operatorLogin.body.accessToken as string;
    const citizenLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'SIM-CITIZEN-01', password });
    expect(citizenLogin.status).toBe(401);
    citizenToken = await moduleFixture.get(JwtTokenService).sign(8, 1);
  });

  afterEach(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  it('requires authentication for every dispatch operation', async () => {
    const responses = await Promise.all([
      request(app.getHttpServer()).get('/api/dispatches'),
      request(app.getHttpServer()).get('/api/dispatches/44'),
      request(app.getHttpServer()).post('/api/dispatches').send({}),
      request(app.getHttpServer()).post('/api/dispatches/44/approve').send({}),
      request(app.getHttpServer()).post('/api/dispatches/44/en-route').send({}),
      request(app.getHttpServer()).post('/api/dispatches/44/arrived').send({}),
      request(app.getHttpServer()).post('/api/dispatches/44/complete').send({}),
      request(app.getHttpServer())
        .post('/api/dispatches/44/cancel')
        .send({ reason: 'operator stop' }),
      request(app.getHttpServer()).get('/api/dispatches/44/timeline'),
      request(app.getHttpServer())
        .post('/api/dispatches/44/allocations/701/issue')
        .send({ quantity: 2 }),
      request(app.getHttpServer())
        .post('/api/dispatches/44/allocations/701/release')
        .send({}),
    ]);

    expect(responses.map((response) => response.status)).toEqual([
      401, 401, 401, 401, 401, 401, 401, 401, 401, 401, 401,
    ]);
  });

  it('issues a reserved allocation only through an authenticated dispatch-owned route', async () => {
    await request(app.getHttpServer())
      .post('/api/dispatches/44/allocations/701/issue')
      .set('Authorization', `Bearer ${operatorToken}`)
      .set('X-Correlation-Id', 'resource-issue-001')
      .send({ quantity: 2 })
      .expect(200)
      .expect(issuedAllocation);

    expect(resourcesRepository.assertAllocationForDispatch).toHaveBeenCalledWith(
      expect.anything(),
      44,
      701,
    );
    expect(resourcesRepository.issueReserved).toHaveBeenCalledWith(
      expect.anything(),
      { allocationId: 701, quantity: 2 },
      7,
      'resource-issue-001',
    );
    expect(eventTransport.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          eventName: 'resource.allocation.updated',
          entityId: 701,
          correlationId: 'resource-issue-001',
        }),
        expect.objectContaining({
          eventName: 'resource.inventory.updated',
          entityId: 301,
          correlationId: 'resource-issue-001',
        }),
      ]),
    );

    const forbidden = await request(app.getHttpServer())
      .post('/api/dispatches/44/allocations/701/issue')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ quantity: 2 });
    expect(forbidden.status).toBe(401);

    const invalid = await request(app.getHttpServer())
      .post('/api/dispatches/44/allocations/701/issue')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ allocationId: 701, quantity: 2 });
    expect(invalid.status).toBe(400);
    expect(resourcesRepository.issueReserved).toHaveBeenCalledOnce();
  });

  it('releases a reserved allocation only through an authenticated dispatch-owned route', async () => {
    await request(app.getHttpServer())
      .post('/api/dispatches/44/allocations/701/release')
      .set('Authorization', `Bearer ${operatorToken}`)
      .set('X-Correlation-Id', 'resource-release-001')
      .send({})
      .expect(200)
      .expect(releasedAllocation);

    expect(resourcesRepository.assertAllocationForDispatch).toHaveBeenCalledWith(
      expect.anything(),
      44,
      701,
    );
    expect(resourcesRepository.releaseReservation).toHaveBeenCalledWith(
      expect.anything(),
      { allocationId: 701 },
      7,
      'resource-release-001',
    );

    const forbidden = await request(app.getHttpServer())
      .post('/api/dispatches/44/allocations/701/release')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({});
    expect(forbidden.status).toBe(401);
  });

  it('serves authoritative list/detail/timeline and lifecycle commands including atomic approval', async () => {
    await request(app.getHttpServer())
      .get('/api/dispatches')
      .set('Authorization', `Bearer ${operatorToken}`)
      .expect(200)
      .expect([listItem]);
    await request(app.getHttpServer())
      .get('/api/dispatches/44')
      .set('Authorization', `Bearer ${operatorToken}`)
      .expect(200)
      .expect(dispatch);
    await request(app.getHttpServer())
      .get('/api/dispatches/44/timeline')
      .set('Authorization', `Bearer ${operatorToken}`)
      .expect(200)
      .expect(timeline);

    const created = await request(app.getHttpServer())
      .post('/api/dispatches')
      .set('Authorization', `Bearer ${operatorToken}`)
      .set('Idempotency-Key', '550e8400-e29b-41d4-a716-446655440000')
      .set('X-Correlation-Id', 'dispatch-correlation-1')
      .send({
        incidentId: 7,
        teamId: 3,
        responderId: null,
        vehicleId: null,
        resourceRequests: [
          { inventoryId: 305, quantity: 1 },
          { inventoryId: 201, quantity: 2 },
          { inventoryId: 402, quantity: 0.5 },
        ],
      })
      .expect(201);
    expect(created.body).toEqual({
      dispatch,
      pendingResourceRequests: [
        { inventoryId: 201, quantity: 2 },
        { inventoryId: 305, quantity: 1 },
        { inventoryId: 402, quantity: 0.5 },
      ],
    });

    await request(app.getHttpServer())
      .post('/api/dispatches/44/en-route')
      .set('Authorization', `Bearer ${operatorToken}`)
      .set('Idempotency-Key', '550e8400-e29b-41d4-a716-446655440001')
      .send({})
      .expect(200)
      .expect(dispatch);
    await request(app.getHttpServer())
      .post('/api/dispatches/44/arrived')
      .set('Authorization', `Bearer ${operatorToken}`)
      .set('Idempotency-Key', '550e8400-e29b-41d4-a716-446655440002')
      .send({})
      .expect(200)
      .expect(dispatch);
    await request(app.getHttpServer())
      .post('/api/dispatches/44/complete')
      .set('Authorization', `Bearer ${operatorToken}`)
      .set('Idempotency-Key', '550e8400-e29b-41d4-a716-446655440003')
      .send({})
      .expect(200)
      .expect(dispatch);
    await request(app.getHttpServer())
      .post('/api/dispatches/44/cancel')
      .set('Authorization', `Bearer ${operatorToken}`)
      .set('Idempotency-Key', '550e8400-e29b-41d4-a716-446655440004')
      .send({ reason: 'Stopped by operator.' })
      .expect(200)
      .expect(dispatch);

    await request(app.getHttpServer())
      .post('/api/dispatches/44/approve')
      .set('Authorization', `Bearer ${operatorToken}`)
      .set('Idempotency-Key', '550e8400-e29b-41d4-a716-446655440005')
      .send({ resourceRequests: [{ inventoryId: 201, quantity: 2 }] })
      .expect(200)
      .expect(dispatch);

    expect(dispatchRepository.createRecommendation).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        incidentId: 7,
        teamId: 3,
        responderId: null,
        vehicleId: null,
      }),
      7,
      'dispatch-correlation-1',
    );
    expect(dispatchRepository.cancel).toHaveBeenCalledWith(
      expect.anything(),
      44,
      'Stopped by operator.',
      7,
      expect.any(String),
    );
    expect(dispatchRepository.approve).toHaveBeenCalledWith(
      expect.anything(),
      44,
      { resourceRequests: [{ inventoryId: 201, quantity: 2 }] },
      7,
      expect.any(String),
    );
  });

  it('publishes the deterministic approval event sequence and does not republish an idempotent replay', async () => {
    vi.mocked(dispatchRepository.approve).mockResolvedValue(approvedDispatch);
    vi.mocked(dispatchRepository.readDetail).mockResolvedValue(
      approvedDispatch,
    );
    vi.mocked(dispatchRepository.claimIdempotency)
      .mockResolvedValueOnce({
        replay: false,
        resultEntityId: null,
        resultStatusCode: null,
      })
      .mockResolvedValueOnce({
        replay: true,
        resultEntityId: approvedDispatch.dispatchId,
        resultStatusCode: approvedDispatch.statusCode,
      });

    const idempotencyKey = '550e8400-e29b-41d4-a716-446655440030';
    const approvalBody = {
      resourceRequests: [
        { inventoryId: 302, quantity: 1 },
        { inventoryId: 301, quantity: 2 },
      ],
    };
    const first = await request(app.getHttpServer())
      .post('/api/dispatches/44/approve')
      .set('Authorization', `Bearer ${operatorToken}`)
      .set('Idempotency-Key', idempotencyKey)
      .set('X-Correlation-Id', 'dispatch-event-approve-001')
      .send(approvalBody)
      .expect(200);

    expect(first.body).toEqual(approvedDispatch);
    const expectedEvents = [
      {
        eventName: 'dispatch.updated',
        entityId: 44,
        updatedAt: approvedDispatch.approvedAt as string,
      },
      {
        eventName: 'asset.team.updated',
        entityId: 3,
        updatedAt: approvedDispatch.approvedAt as string,
      },
      {
        eventName: 'asset.vehicle.updated',
        entityId: 21,
        updatedAt: approvedDispatch.approvedAt as string,
      },
      {
        eventName: 'resource.allocation.updated',
        entityId: 701,
        updatedAt: '2026-09-13T00:05:01.000Z',
      },
      {
        eventName: 'resource.allocation.updated',
        entityId: 702,
        updatedAt: '2026-09-13T00:05:02.000Z',
      },
      {
        eventName: 'resource.inventory.updated',
        entityId: 301,
        updatedAt: '2026-09-13T00:05:01.000Z',
      },
      {
        eventName: 'resource.inventory.updated',
        entityId: 302,
        updatedAt: '2026-09-13T00:05:02.000Z',
      },
    ] as const;

    expect(eventTransport.events).toHaveLength(expectedEvents.length);
    expect(
      eventTransport.events.map(({ eventName, entityId, updatedAt }) => ({
        eventName,
        entityId,
        updatedAt,
      })),
    ).toEqual(expectedEvents);
    for (const event of eventTransport.events) {
      assertDispatchEvent(event, {
        eventName: event.eventName,
        entityId: event.entityId,
        updatedAt: event.updatedAt as string,
        correlationId: 'dispatch-event-approve-001',
      });
    }
    expect(
      new Set(eventTransport.events.map((event) => event.eventId)).size,
    ).toBe(expectedEvents.length);

    const eventCountAfterCommit = eventTransport.events.length;
    const second = await request(app.getHttpServer())
      .post('/api/dispatches/44/approve')
      .set('Authorization', `Bearer ${operatorToken}`)
      .set('Idempotency-Key', idempotencyKey)
      .set('X-Correlation-Id', 'dispatch-event-approve-001')
      .send(approvalBody)
      .expect(200);

    expect(second.body).toEqual(approvedDispatch);
    expect(eventTransport.events).toHaveLength(eventCountAfterCommit);
    expect(dispatchRepository.approve).toHaveBeenCalledOnce();
  });

  it('emits no operational event for dispatch reads, rejected commands, or forbidden actors', async () => {
    await request(app.getHttpServer())
      .get('/api/dispatches')
      .set('Authorization', `Bearer ${operatorToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/dispatches/44')
      .set('Authorization', `Bearer ${operatorToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/dispatches/44/timeline')
      .set('Authorization', `Bearer ${operatorToken}`)
      .expect(200);

    const forbidden = await request(app.getHttpServer())
      .post('/api/dispatches/44/approve')
      .set('Authorization', `Bearer ${citizenToken}`)
      .set('Idempotency-Key', '550e8400-e29b-41d4-a716-446655440031')
      .send({ resourceRequests: [] });
    expect(forbidden.status).toBe(401);

    vi.mocked(dispatchRepository.approve).mockRejectedValueOnce({
      errorNum: 20519,
      message: 'PKG_DISPATCH invalid lifecycle state',
    });
    const failed = await request(app.getHttpServer())
      .post('/api/dispatches/44/approve')
      .set('Authorization', `Bearer ${operatorToken}`)
      .set('Idempotency-Key', '550e8400-e29b-41d4-a716-446655440032')
      .set('X-Correlation-Id', 'dispatch-event-failed-001')
      .send({ resourceRequests: [] });
    expect(failed.status).toBe(409);

    expect(eventTransport.events).toHaveLength(0);
  });

  it('requires and reuses idempotency keys without invoking a second approval mutation', async () => {
    vi.mocked(dispatchRepository.claimIdempotency)
      .mockResolvedValueOnce({
        replay: false,
        resultEntityId: null,
        resultStatusCode: null,
      })
      .mockResolvedValueOnce({
        replay: true,
        resultEntityId: 44,
        resultStatusCode: 'APPROVED',
      });

    const first = await request(app.getHttpServer())
      .post('/api/dispatches/44/approve')
      .set('Authorization', `Bearer ${operatorToken}`)
      .set('Idempotency-Key', '550e8400-e29b-41d4-a716-446655440010')
      .send({ resourceRequests: [] })
      .expect(200);
    const second = await request(app.getHttpServer())
      .post('/api/dispatches/44/approve')
      .set('Authorization', `Bearer ${operatorToken}`)
      .set('Idempotency-Key', '550e8400-e29b-41d4-a716-446655440010')
      .send({ resourceRequests: [] })
      .expect(200);

    expect(first.body).toEqual(dispatch);
    expect(second.body).toEqual(dispatch);
    expect(dispatchRepository.approve).toHaveBeenCalledOnce();
    expect(dispatchRepository.completeIdempotency).toHaveBeenCalledOnce();
  });

  it('rejects consequential dispatch commands without a UUID idempotency key', async () => {
    const responses = await Promise.all([
      request(app.getHttpServer())
        .post('/api/dispatches')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({ incidentId: 7, teamId: 3, responderId: null, vehicleId: null }),
      request(app.getHttpServer())
        .post('/api/dispatches/44/approve')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({ resourceRequests: [] }),
      request(app.getHttpServer())
        .post('/api/dispatches/44/en-route')
        .set('Authorization', `Bearer ${operatorToken}`)
        .set('Idempotency-Key', 'not-a-uuid')
        .send({}),
    ]);

    expect(responses.map((response) => response.status)).toEqual([
      400, 400, 400,
    ]);
    expect(dispatchRepository.approve).not.toHaveBeenCalled();
  });

  it('maps idempotency reuse conflicts and bounded row contention to stable safe errors', async () => {
    vi.mocked(dispatchRepository.claimIdempotency).mockRejectedValueOnce({
      errorNum: 20540,
      message: 'idempotency command mismatch',
    });
    const idempotencyConflict = await request(app.getHttpServer())
      .post('/api/dispatches/44/approve')
      .set('Authorization', `Bearer ${operatorToken}`)
      .set('Idempotency-Key', '550e8400-e29b-41d4-a716-446655440011')
      .send({ resourceRequests: [] });
    expect(idempotencyConflict.status).toBe(409);
    expect(idempotencyConflict.body.error.code).toBe('IDEMPOTENCY_CONFLICT');
    expect(JSON.stringify(idempotencyConflict.body)).not.toMatch(
      /20540|idempotency command mismatch/i,
    );

    vi.mocked(dispatchRepository.claimIdempotency).mockResolvedValueOnce({
      replay: false,
      resultEntityId: null,
      resultStatusCode: null,
    });
    vi.mocked(dispatchRepository.approve).mockRejectedValueOnce({
      errorNum: 54,
      message: 'ORA-00054 resource busy and acquire with NOWAIT specified',
    });
    const lockConflict = await request(app.getHttpServer())
      .post('/api/dispatches/44/approve')
      .set('Authorization', `Bearer ${operatorToken}`)
      .set('Idempotency-Key', '550e8400-e29b-41d4-a716-446655440012')
      .send({ resourceRequests: [] });
    expect(lockConflict.status).toBe(423);
    expect(lockConflict.body.error.code).toBe('LOCK_CONFLICT');
    expect(JSON.stringify(lockConflict.body)).not.toMatch(/ORA-00054|NOWAIT/i);
  });

  it('rejects citizens before reaching any dispatch repository method', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/dispatches')
      .set('Authorization', `Bearer ${citizenToken}`);

    expect(response.status).toBe(401);
    expect(dispatchRepository.list).not.toHaveBeenCalled();
  });

  it('rejects caller actor identity and malformed lifecycle payloads', async () => {
    const actor = await request(app.getHttpServer())
      .post('/api/dispatches')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        incidentId: 7,
        teamId: 3,
        responderId: null,
        vehicleId: null,
        actorUserId: 999,
      });
    expect(actor.status).toBe(400);
    expect(dispatchRepository.createRecommendation).not.toHaveBeenCalled();

    const reason = await request(app.getHttpServer())
      .post('/api/dispatches/44/cancel')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ reason: ' ' });
    expect(reason.status).toBe(400);
    expect(dispatchRepository.cancel).not.toHaveBeenCalled();
  });

  it('maps package errors to stable redacted dispatch contracts', async () => {
    vi.mocked(dispatchRepository.markEnRoute).mockRejectedValueOnce({
      errorNum: 20519,
      message:
        'PKG_DISPATCH expected APPROVED for dispatch 44, found RECOMMENDED',
    });
    const response = await request(app.getHttpServer())
      .post('/api/dispatches/44/en-route')
      .set('Authorization', `Bearer ${operatorToken}`)
      .set('Idempotency-Key', '550e8400-e29b-41d4-a716-446655440020')
      .send({});

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('INVALID_STATE_TRANSITION');
    expect(JSON.stringify(response.body)).not.toMatch(
      /ORA|PKG_DISPATCH|RECOMMENDED|dispatch 44/,
    );
  });
});
