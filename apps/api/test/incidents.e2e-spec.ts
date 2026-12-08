import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Test, type TestingModule } from '@nestjs/testing';
import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppModule } from './../src/app.module.js';
import {
  AUTH_REPOSITORY,
  type AuthRepository,
} from './../src/auth/auth.service.js';
import type { AuthUserRecord } from './../src/auth/auth.types.js';
import { JwtTokenService } from './../src/auth/jwt-token.service.js';
import {
  INCIDENT_REPOSITORY,
  type IncidentRepository,
} from './../src/incidents/incident.types.js';
import type {
  IncidentDetail,
  IncidentListItem,
  IncidentTimelineResponse,
} from './../src/incidents/incident.types.js';
import { OracleTransactionService } from './../src/oracle/oracle-transaction.service.js';
import type { OperationalEventEnvelope } from './../src/realtime/realtime.contract.js';
import type { OperationalEventTransport } from './../src/realtime/realtime-publisher.js';
import { OPERATIONAL_EVENT_TRANSPORT } from './../src/realtime/realtime.tokens.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const INCIDENT_EVENT_PAYLOAD_KEYS = new Set([
  'incidentReference',
  'statusCode',
  'priorityCode',
  'incidentTypeCode',
  'linkedReportCount',
  'sosReportId',
  'linkType',
  'activeDispatchCount',
]);

class CapturingOperationalEventTransport implements OperationalEventTransport {
  readonly events: OperationalEventEnvelope[] = [];

  publish(event: OperationalEventEnvelope): void {
    this.events.push(event);
  }
}

function assertIncidentEvent(
  event: OperationalEventEnvelope,
  expected: {
    eventName: string;
    correlationId: string;
    entityId: number;
    updatedAt: string;
  },
): void {
  expect(event.eventName).toBe(expected.eventName);
  expect(UUID_PATTERN.test(event.eventId)).toBe(true);
  expect(event.entityId).toBe(expected.entityId);
  expect(event.entityId).toBeGreaterThan(0);
  expect(event.correlationId).toBe(expected.correlationId);
  expect(event.updatedAt).toBe(expected.updatedAt);
  expect(event.occurredAt.includes('T')).toBe(true);
  expect(Number.isNaN(Date.parse(event.occurredAt))).toBe(false);

  const payloadKeys = Object.keys(event.payload);
  expect(payloadKeys.length).toBeLessThanOrEqual(8);
  expect(JSON.stringify(event.payload).length).toBeLessThanOrEqual(2048);
  expect(payloadKeys.every((key) => INCIDENT_EVENT_PAYLOAD_KEYS.has(key))).toBe(
    true,
  );
  expect(JSON.stringify(event)).not.toMatch(
    /title|description|password|token|secret|authorization/i,
  );
}

const incident: IncidentDetail = {
  incidentId: 44,
  incidentReference: 'INC-44',
  incidentTypeCode: 'FLOOD',
  incidentTypeLabel: 'Flood',
  title: 'Flooding near creek',
  summary: 'Water is rising.',
  statusCode: 'OPEN',
  statusLabel: 'Open',
  priorityCode: 'HIGH',
  priorityLabel: 'High',
  coordinates: { latitude: 14.676, longitude: 121.0437 },
  barangayId: 7,
  barangayDisplayName: 'Pansol',
  districtNo: 3,
  openedAt: '2026-09-13T00:00:00.000Z',
  acknowledgedAt: null,
  resolvedAt: null,
  closedAt: null,
  createdAt: '2026-09-13T00:00:00.000Z',
  updatedAt: '2026-09-13T00:00:00.000Z',
  linkedReportCount: 1,
  linkedReportIds: [101],
  activeDispatchCount: 0,
  latestStatusChangeAt: '2026-09-13T00:00:00.000Z',
  linkedReports: [
    {
      sosReportId: 101,
      sosReference: 'SOS-101',
      clientReportId: 'client-101',
      emergencyType: 'FLOOD',
      statusCode: 'LINKED',
      peopleCount: 2,
      description: 'Water is rising.',
      reportedAt: '2026-09-13T00:00:00.000Z',
      receivedAt: '2026-09-13T00:00:01.000Z',
      coordinates: { latitude: 14.676, longitude: 121.0437 },
      barangayId: 7,
      barangayDisplayName: 'Pansol',
      linkType: 'PRIMARY',
      linkedAt: '2026-09-13T00:00:02.000Z',
      linkedByUserId: 7,
    },
  ],
  timeline: [
    {
      eventId: 1,
      eventType: 'STATUS',
      actionType: 'CREATE_FROM_REPORT',
      statusCode: 'OPEN',
      priorStatusCode: null,
      occurredAt: '2026-09-13T00:00:00.000Z',
      actorUserId: 7,
      actorUsername: 'SIM-OP-01',
      reason: 'Incident created from SOS report',
      correlationId: 'incident-correlation-1',
    },
  ],
};

const {
  linkedReports: _linkedReports,
  timeline: _timeline,
  ...incidentListFields
} = incident;
const listItem: IncidentListItem = incidentListFields;
const timeline: IncidentTimelineResponse = {
  incidentId: 44,
  incidentReference: 'INC-44',
  timeline: incident.timeline,
};

class InMemoryAuthRepository implements AuthRepository {
  constructor(public users: AuthUserRecord[]) {}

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

describe('M6 incident API routes', () => {
  let app: INestApplication;
  let password: string;
  let authRepository: InMemoryAuthRepository;
  let incidentRepository: IncidentRepository;
  let token: string;
  let citizenToken: string;
  let eventTransport: CapturingOperationalEventTransport;
  const transactionDouble = {
    runInTransaction: vi.fn(
      async (
        _context: unknown,
        work: (connection: object) => Promise<IncidentDetail>,
      ) => work({}),
    ),
  };

  beforeEach(async () => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('RESQCITY_JWT_SECRET', randomBytes(32).toString('base64url'));
    vi.stubEnv('RESQCITY_JWT_TTL_SECONDS', '300');
    vi.clearAllMocks();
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
    incidentRepository = {
      list: vi.fn().mockResolvedValue([listItem]),
      findById: vi.fn().mockResolvedValue(incident),
      getTimeline: vi.fn().mockResolvedValue(timeline),
      createFromReport: vi.fn().mockResolvedValue(incident),
      linkReport: vi.fn().mockResolvedValue(incident),
      setPriority: vi.fn().mockResolvedValue(incident),
      transitionStatus: vi.fn().mockResolvedValue(incident),
    };
    eventTransport = new CapturingOperationalEventTransport();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AUTH_REPOSITORY)
      .useValue(authRepository)
      .overrideProvider(INCIDENT_REPOSITORY)
      .useValue(incidentRepository)
      .overrideProvider(OracleTransactionService)
      .useValue(transactionDouble)
      .overrideProvider(OPERATIONAL_EVENT_TRANSPORT)
      .useValue(eventTransport)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'SIM-OP-01', password });
    token = login.body.accessToken as string;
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

  it('requires authentication on every incident route', async () => {
    const responses = await Promise.all([
      request(app.getHttpServer()).get('/api/incidents'),
      request(app.getHttpServer()).get('/api/incidents/44'),
      request(app.getHttpServer()).post('/api/incidents/from-report').send({}),
      request(app.getHttpServer()).post('/api/incidents/44/reports').send({}),
      request(app.getHttpServer()).post('/api/incidents/44/priority').send({}),
      request(app.getHttpServer()).post('/api/incidents/44/status').send({}),
      request(app.getHttpServer()).get('/api/incidents/44/timeline'),
    ]);

    expect(responses.every((response) => response.status === 401)).toBe(true);
  });

  it('rejects citizen login and forged citizen tokens before reaching the repository', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'SIM-CITIZEN-01', password });
    expect(login.status).toBe(401);

    const response = await request(app.getHttpServer())
      .get('/api/incidents')
      .set('Authorization', `Bearer ${citizenToken}`);

    expect(response.status).toBe(401);
    expect(incidentRepository.list).not.toHaveBeenCalled();
  });

  it('serves list/detail/timeline and all documented operator commands', async () => {
    await request(app.getHttpServer())
      .get('/api/incidents')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect([listItem]);
    await request(app.getHttpServer())
      .get('/api/incidents/44')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect(incident);
    await request(app.getHttpServer())
      .get('/api/incidents/44/timeline')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect(timeline);

    await request(app.getHttpServer())
      .post('/api/incidents/from-report')
      .set('Authorization', `Bearer ${token}`)
      .set('X-Correlation-Id', 'incident-correlation-1')
      .send({
        sosReportId: 101,
        title: 'Flooding near creek',
        summary: 'Water is rising.',
        priorityCode: 'HIGH',
      })
      .expect(201)
      .expect(incident);
    await request(app.getHttpServer())
      .post('/api/incidents/44/reports')
      .set('Authorization', `Bearer ${token}`)
      .send({ sosReportId: 102, linkType: 'RELATED' })
      .expect(200)
      .expect(incident);
    await request(app.getHttpServer())
      .post('/api/incidents/44/priority')
      .set('Authorization', `Bearer ${token}`)
      .send({ priorityCode: 'CRITICAL' })
      .expect(200)
      .expect(incident);
    await request(app.getHttpServer())
      .post('/api/incidents/44/status')
      .set('Authorization', `Bearer ${token}`)
      .send({ statusCode: 'ACKNOWLEDGED', changeReason: 'Operator confirmed.' })
      .expect(200)
      .expect(incident);

    expect(incidentRepository.createFromReport).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ sosReportId: 101 }),
      7,
      'incident-correlation-1',
    );
    expect(incidentRepository.linkReport).toHaveBeenCalledWith(
      expect.anything(),
      44,
      { sosReportId: 102, linkType: 'RELATED' },
      7,
      expect.any(String),
    );
  });

  it('publishes bounded post-commit events for each successful incident mutation', async () => {
    const commands = [
      {
        eventName: 'incident.created',
        correlationId: 'incident-event-create-001',
        request: () =>
          request(app.getHttpServer())
            .post('/api/incidents/from-report')
            .set('Authorization', `Bearer ${token}`)
            .set('X-Correlation-Id', 'incident-event-create-001')
            .send({
              sosReportId: 101,
              title: incident.title,
              summary: incident.summary,
              priorityCode: 'HIGH',
            }),
        status: 201,
      },
      {
        eventName: 'incident.report-linked',
        correlationId: 'incident-event-link-001',
        request: () =>
          request(app.getHttpServer())
            .post('/api/incidents/44/reports')
            .set('Authorization', `Bearer ${token}`)
            .set('X-Correlation-Id', 'incident-event-link-001')
            .send({ sosReportId: 102, linkType: 'RELATED' }),
        status: 200,
      },
      {
        eventName: 'incident.updated',
        correlationId: 'incident-event-priority-001',
        request: () =>
          request(app.getHttpServer())
            .post('/api/incidents/44/priority')
            .set('Authorization', `Bearer ${token}`)
            .set('X-Correlation-Id', 'incident-event-priority-001')
            .send({ priorityCode: 'CRITICAL' }),
        status: 200,
      },
      {
        eventName: 'incident.updated',
        correlationId: 'incident-event-status-001',
        request: () =>
          request(app.getHttpServer())
            .post('/api/incidents/44/status')
            .set('Authorization', `Bearer ${token}`)
            .set('X-Correlation-Id', 'incident-event-status-001')
            .send({
              statusCode: 'ACKNOWLEDGED',
              changeReason: 'Operator confirmed.',
            }),
        status: 200,
      },
    ] as const;

    for (const command of commands) {
      await command.request().expect(command.status);
    }

    expect(eventTransport.events).toHaveLength(commands.length);
    expect(eventTransport.events.map((event) => event.eventName)).toEqual(
      commands.map((command) => command.eventName),
    );
    expect(eventTransport.events.map((event) => event.correlationId)).toEqual(
      commands.map((command) => command.correlationId),
    );
    for (const [index, event] of eventTransport.events.entries()) {
      assertIncidentEvent(event, {
        eventName: commands[index].eventName,
        correlationId: commands[index].correlationId,
        entityId: incident.incidentId,
        updatedAt: incident.updatedAt as string,
      });
    }
  });

  it('emits no operational event for reads, rejected commands, invalid input, or forbidden actors', async () => {
    await request(app.getHttpServer())
      .get('/api/incidents')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/incidents/44')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/incidents/44/timeline')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const invalid = await request(app.getHttpServer())
      .post('/api/incidents/from-report')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sosReportId: 101,
        title: incident.title,
        summary: incident.summary,
        priorityCode: 'HIGH',
        actorUserId: 999,
      });
    expect(invalid.status).toBe(400);

    const forbidden = await request(app.getHttpServer())
      .post('/api/incidents/44/priority')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ priorityCode: 'CRITICAL' });
    expect(forbidden.status).toBe(401);

    vi.mocked(incidentRepository.setPriority).mockRejectedValueOnce({
      errorNum: 20325,
      message: 'PKG_INCIDENT invalid status transition',
    });
    const failed = await request(app.getHttpServer())
      .post('/api/incidents/44/priority')
      .set('Authorization', `Bearer ${token}`)
      .set('X-Correlation-Id', 'incident-event-failed-001')
      .send({ priorityCode: 'CRITICAL' });
    expect(failed.status).toBe(409);

    expect(eventTransport.events).toHaveLength(0);
  });

  it('rejects actorUserId in a command body and never passes caller actor data to the repository', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/incidents/from-report')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sosReportId: 101,
        title: 'Flooding near creek',
        summary: 'Water is rising.',
        priorityCode: 'HIGH',
        actorUserId: 999,
      });

    expect(response.status).toBe(400);
    expect(incidentRepository.createFromReport).not.toHaveBeenCalled();
  });

  it('maps duplicate links and illegal lifecycle transitions to redacted 409 contracts', async () => {
    vi.mocked(incidentRepository.linkReport).mockRejectedValueOnce({
      errorNum: 20319,
      message: 'PKG_INCIDENT duplicate incident/report link',
    });
    const duplicate = await request(app.getHttpServer())
      .post('/api/incidents/44/reports')
      .set('Authorization', `Bearer ${token}`)
      .send({ sosReportId: 102, linkType: 'RELATED' });

    vi.mocked(incidentRepository.transitionStatus).mockRejectedValueOnce({
      errorNum: 20325,
      message: 'PKG_INCIDENT invalid status transition OPEN -> CLOSED',
    });
    const transition = await request(app.getHttpServer())
      .post('/api/incidents/44/status')
      .set('Authorization', `Bearer ${token}`)
      .send({ statusCode: 'CLOSED', changeReason: 'Not legal from OPEN.' });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('ASSET_CONFLICT');
    expect(transition.status).toBe(409);
    expect(transition.body.error.code).toBe('INVALID_STATE_TRANSITION');
    expect(JSON.stringify(duplicate.body)).not.toMatch(
      /ORA|PKG_INCIDENT|duplicate/i,
    );
    expect(JSON.stringify(transition.body)).not.toMatch(
      /ORA|PKG_INCIDENT|OPEN/i,
    );
  });
});
