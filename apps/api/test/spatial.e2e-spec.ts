import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppModule } from './../src/app.module.js';
import type { AuthRepository } from './../src/auth/auth.service.js';
import type { AuthUserRecord } from './../src/auth/auth.types.js';
import { JwtTokenService } from './../src/auth/jwt-token.service.js';
import { OracleAuthRepository } from './../src/auth/oracle-auth.repository.js';
import {
  SPATIAL_REPOSITORY,
  type SpatialRepository,
} from './../src/spatial/spatial.types.js';

class InMemoryAuthRepository implements AuthRepository {
  constructor(private readonly users: AuthUserRecord[]) {}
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

describe('M7 Spatial API routes', () => {
  let app: INestApplication;
  let repository: SpatialRepository;
  let operatorToken: string;
  let citizenToken: string;

  beforeEach(async () => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('RESQCITY_JWT_SECRET', randomBytes(32).toString('base64url'));
    const password = randomUUID();
    const authRepository = new InMemoryAuthRepository([
      {
        userId: 7,
        username: 'SIM-OP-01',
        email: null,
        displayName: 'Synthetic Operator',
        roleCode: 'OPERATOR',
        statusCode: 'ACTIVE',
        passwordHash: await bcrypt.hash(password, 4),
      },
      {
        userId: 8,
        username: 'SIM-CITIZEN-01',
        email: null,
        displayName: 'Synthetic Citizen',
        roleCode: 'CITIZEN',
        statusCode: 'ACTIVE',
        passwordHash: await bcrypt.hash(password, 4),
      },
    ]);
    repository = {
      resolveBarangay: vi.fn().mockResolvedValue({
        matchStatus: 'NO_BOUNDARY_DATA',
        barangayId: null,
        barangayDisplayName: null,
        districtNo: null,
      }),
      nearbyReports: vi.fn().mockResolvedValue([]),
      nearbyIncidents: vi.fn().mockResolvedValue([]),
      suitableTeams: vi.fn().mockResolvedValue([]),
      nearbyHospitals: vi.fn().mockResolvedValue([]),
      suitableEvacuationCenters: vi.fn().mockResolvedValue([]),
    };

    const fixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(OracleAuthRepository)
      .useValue(authRepository)
      .overrideProvider(SPATIAL_REPOSITORY)
      .useValue(repository)
      .compile();
    app = fixture.createNestApplication();
    await app.init();
    operatorToken = (
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: 'SIM-OP-01', password })
    ).body.accessToken as string;
    const citizenLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'SIM-CITIZEN-01', password });
    expect(citizenLogin.status).toBe(401);
    citizenToken = await fixture.get(JwtTokenService).sign(8, 1);
  });

  afterEach(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  it('requires authentication on all six Spatial routes', async () => {
    const responses = await Promise.all([
      request(app.getHttpServer()).get(
        '/api/spatial/resolve-barangay?lat=14.67&lng=121.04',
      ),
      request(app.getHttpServer()).get(
        '/api/spatial/nearby-reports?lat=14.67&lng=121.04&radiusMeters=500',
      ),
      request(app.getHttpServer()).get(
        '/api/spatial/nearby-incidents?lat=14.67&lng=121.04&radiusMeters=500',
      ),
      request(app.getHttpServer()).get('/api/spatial/teams?incidentId=44'),
      request(app.getHttpServer()).get('/api/spatial/hospitals?incidentId=44'),
      request(app.getHttpServer()).get(
        '/api/spatial/evacuation-centers?incidentId=44',
      ),
    ]);
    expect(responses.map((response) => response.status)).toEqual([
      401, 401, 401, 401, 401, 401,
    ]);
  });

  it('serves authoritative results and normalized filters to an operator', async () => {
    const auth = { Authorization: `Bearer ${operatorToken}` };
    await request(app.getHttpServer())
      .get('/api/spatial/resolve-barangay?lat=14.67&lng=121.04')
      .set(auth)
      .expect(200)
      .expect({
        matchStatus: 'NO_BOUNDARY_DATA',
        barangayId: null,
        barangayDisplayName: null,
        districtNo: null,
      });
    await request(app.getHttpServer())
      .get(
        '/api/spatial/nearby-reports?lat=14.67&lng=121.04&radiusMeters=500&minutes=60&emergencyType=flood',
      )
      .set(auth)
      .expect(200)
      .expect([]);
    await request(app.getHttpServer())
      .get(
        '/api/spatial/nearby-incidents?lat=14.67&lng=121.04&radiusMeters=500',
      )
      .set(auth)
      .expect(200)
      .expect([]);
    await request(app.getHttpServer())
      .get(
        '/api/spatial/teams?incidentId=44&capabilityCode=water_rescue&limit=5',
      )
      .set(auth)
      .expect(200)
      .expect([]);
    await request(app.getHttpServer())
      .get('/api/spatial/hospitals?incidentId=44&limit=5')
      .set(auth)
      .expect(200)
      .expect([]);
    await request(app.getHttpServer())
      .get(
        '/api/spatial/evacuation-centers?incidentId=44&requiredCapacity=12&limit=5',
      )
      .set(auth)
      .expect(200)
      .expect([]);

    expect(repository.nearbyReports).toHaveBeenCalledWith(
      expect.objectContaining({ emergencyType: 'FLOOD', minutes: 60 }),
    );
    expect(repository.suitableTeams).toHaveBeenCalledWith(
      expect.objectContaining({ capabilityCode: 'WATER_RESCUE', limit: 5 }),
    );
    expect(repository.suitableEvacuationCenters).toHaveBeenCalledWith(
      expect.objectContaining({ requiredCapacity: 12 }),
    );
  });

  it('rejects citizens and malformed or caller-expanded queries', async () => {
    await request(app.getHttpServer())
      .get('/api/spatial/teams?incidentId=44')
      .set('Authorization', `Bearer ${citizenToken}`)
      .expect(401);
    await request(app.getHttpServer())
      .get(
        '/api/spatial/nearby-reports?lat=91&lng=121&radiusMeters=0&actorUserId=7',
      )
      .set('Authorization', `Bearer ${operatorToken}`)
      .expect(400);
    expect(repository.nearbyReports).not.toHaveBeenCalled();
  });
});
