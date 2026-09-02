import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';
import { OracleService } from './../src/oracle-feasibility.service.js';

describe('Oracle feasibility routes (e2e)', () => {
  let app: INestApplication;
  const oracleServiceMock = {
    getHealth: vi.fn().mockResolvedValue({
      database: 'oracle',
      dbName: 'FREE',
      driver: 'oracledb',
      mode: 'thin',
      serviceName: 'FREEPDB1',
      serverTime: '2026-09-02T00:00:00.000Z',
      status: 'ok',
    }),
    runReadWriteProbe: vi.fn().mockResolvedValue({
      deletedRows: 1,
      probeId: 'mock-probe-id',
      probeValue: 'mock-probe-value',
      status: 'ok',
    }),
    runSpatialProbe: vi.fn().mockResolvedValue({
      distance: 1.25,
      from: { latitude: 14.676, longitude: 121.0437 },
      status: 'ok',
      to: { latitude: 14.6507, longitude: 121.0494 },
      units: 'KM',
    }),
    runVectorProbe: vi.fn().mockResolvedValue({
      dimensions: 3,
      distance: 1,
      metric: 'COSINE',
      status: 'ok',
    }),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(OracleService)
      .useValue(oracleServiceMock)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('preserves the existing API health route', async () => {
    await request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect({ status: 'ok', service: 'resqcity-api' });
  });

  it('serves the Oracle health route through the injected service', async () => {
    await request(app.getHttpServer())
      .get('/oracle/health')
      .expect(200)
      .expect({
        database: 'oracle',
        dbName: 'FREE',
        driver: 'oracledb',
        mode: 'thin',
        serviceName: 'FREEPDB1',
        serverTime: '2026-09-02T00:00:00.000Z',
        status: 'ok',
      });

    expect(oracleServiceMock.getHealth).toHaveBeenCalledOnce();
  });

  it('serves the fixed read-write route without accepting a request body', async () => {
    await request(app.getHttpServer())
      .post('/oracle/feasibility/read-write')
      .send({ ignored: true })
      .expect(201)
      .expect({
        deletedRows: 1,
        probeId: 'mock-probe-id',
        probeValue: 'mock-probe-value',
        status: 'ok',
      });

    expect(oracleServiceMock.runReadWriteProbe).toHaveBeenCalledOnce();
  });

  it('serves the fixed Spatial and Vector routes', async () => {
    await request(app.getHttpServer())
      .get('/oracle/feasibility/spatial')
      .expect(200)
      .expect({
        distance: 1.25,
        from: { latitude: 14.676, longitude: 121.0437 },
        status: 'ok',
        to: { latitude: 14.6507, longitude: 121.0494 },
        units: 'KM',
      });
    await request(app.getHttpServer())
      .get('/oracle/feasibility/vector')
      .expect(200)
      .expect({ dimensions: 3, distance: 1, metric: 'COSINE', status: 'ok' });

    expect(oracleServiceMock.runSpatialProbe).toHaveBeenCalledOnce();
    expect(oracleServiceMock.runVectorProbe).toHaveBeenCalledOnce();
  });
});
