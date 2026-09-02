import {
  ORACLE_HEALTH_SQL,
  ORACLE_READ_SQL,
  ORACLE_DELETE_SQL,
  ORACLE_INSERT_SQL,
  ORACLE_SPATIAL_SQL,
  ORACLE_VECTOR_SQL,
  OracleConnection,
  OracleDriver,
  OracleService,
} from './oracle-feasibility.service.js';

function setOracleEnvironment(): void {
  vi.stubEnv('ORACLE_USER', 'RESQCITY_APP');
  vi.stubEnv('ORACLE_PASSWORD', '');
  vi.stubEnv('ORACLE_CONNECT_STRING', '127.0.0.1:1521/FREEPDB1');
}

function createOracleTestDouble(): {
  connection: OracleConnection;
  driver: OracleDriver;
  execute: ReturnType<typeof vi.fn>;
  getConnection: ReturnType<typeof vi.fn>;
} {
  const execute = vi.fn();
  const getConnection = vi.fn();
  const connection: OracleConnection = {
    close: vi.fn(),
    commit: vi.fn(),
    execute,
    rollback: vi.fn(),
  };
  const driver: OracleDriver = {
    OUT_FORMAT_OBJECT: 42,
    getConnection,
  };

  getConnection.mockResolvedValue(connection);

  return { connection, driver, execute, getConnection };
}

describe('OracleService configuration contract', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('fails locally when required Oracle environment variables are absent', async () => {
    vi.stubEnv('ORACLE_USER', '');
    vi.stubEnv('ORACLE_PASSWORD', '');
    vi.stubEnv('ORACLE_CONNECT_STRING', '');
    delete process.env.ORACLE_USER;
    delete process.env.ORACLE_PASSWORD;
    delete process.env.ORACLE_CONNECT_STRING;

    const service = new OracleService({} as never);

    await expect(service.getHealth()).rejects.toThrow(
      'Oracle configuration is missing required environment variables: ORACLE_USER, ORACLE_PASSWORD, ORACLE_CONNECT_STRING',
    );
  });

  it('runs the fixed health query with object output and closes the connection', async () => {
    setOracleEnvironment();
    const { connection, driver, execute } = createOracleTestDouble();
    execute.mockResolvedValue({
      rows: [
        {
          database: 'ORACLE',
          dbName: 'FREE',
          serviceName: 'FREEPDB1',
          serverTime: '2026-09-02T00:00:00.000Z',
        },
      ],
    });

    const response = await new OracleService(driver).getHealth();

    expect(response).toEqual({
      database: 'oracle',
      dbName: 'FREE',
      driver: 'oracledb',
      mode: 'thin',
      serviceName: 'FREEPDB1',
      serverTime: '2026-09-02T00:00:00.000Z',
      status: 'ok',
    });
    expect(response).not.toHaveProperty('password');
    expect(response).not.toHaveProperty('user');
    expect(response).not.toHaveProperty('connectString');
    expect(driver.getConnection).toHaveBeenCalledWith({
      connectString: expect.any(String),
      password: expect.any(String),
      user: expect.any(String),
    });
    expect(execute).toHaveBeenCalledWith(ORACLE_HEALTH_SQL, {}, { outFormat: 42 });
    expect(ORACLE_HEALTH_SQL).toContain('FROM DUAL');
    expect(connection.close).toHaveBeenCalledOnce();
  });

  it('performs the fixed read-write round trip with binds and commits once', async () => {
    setOracleEnvironment();
    const { connection, driver, execute } = createOracleTestDouble();
    execute
      .mockResolvedValueOnce({ rowsAffected: 1 })
      .mockImplementationOnce(async (_sql: string, binds: { probeId: string }) => ({
        rows: [{ probeId: binds.probeId, probeValue: 'round-trip-value' }],
      }))
      .mockResolvedValueOnce({ rowsAffected: 1 });

    const response = await new OracleService(driver).runReadWriteProbe();
    const insertBinds = execute.mock.calls[0][1] as { probeId: string; probeValue: string };
    const selectBinds = execute.mock.calls[1][1] as { probeId: string };
    const deleteBinds = execute.mock.calls[2][1] as { probeId: string };

    expect(response).toEqual({
      deletedRows: 1,
      probeId: insertBinds.probeId,
      probeValue: 'round-trip-value',
      status: 'ok',
    });
    expect(insertBinds).toEqual({
      probeId: expect.stringMatching(/^[0-9a-f-]{36}$/),
      probeValue: expect.stringMatching(/^m0-/),
    });
    expect(selectBinds).toEqual({ probeId: insertBinds.probeId });
    expect(deleteBinds).toEqual({ probeId: insertBinds.probeId });
    expect(execute.mock.calls[0][0]).toBe(ORACLE_INSERT_SQL);
    expect(execute.mock.calls[1][0]).toBe(ORACLE_READ_SQL);
    expect(execute.mock.calls[2][0]).toBe(ORACLE_DELETE_SQL);
    expect(ORACLE_INSERT_SQL).toContain('INSERT INTO RESQCITY_M0_PROBE');
    expect(ORACLE_READ_SQL).toContain('WHERE PROBE_ID = :probeId');
    expect(ORACLE_DELETE_SQL).toContain('DELETE FROM RESQCITY_M0_PROBE');
    expect(connection.commit).toHaveBeenCalledOnce();
    expect(connection.rollback).not.toHaveBeenCalled();
    expect(connection.close).toHaveBeenCalledOnce();
  });

  it('rolls back a failed read-write probe and still closes the connection', async () => {
    setOracleEnvironment();
    const { connection, driver, execute } = createOracleTestDouble();
    execute.mockResolvedValueOnce({ rowsAffected: 1 }).mockRejectedValueOnce(new Error('probe failed'));

    await expect(new OracleService(driver).runReadWriteProbe()).rejects.toThrow('probe failed');

    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.rollback).toHaveBeenCalledOnce();
    expect(connection.close).toHaveBeenCalledOnce();
  });

  it('returns a finite positive Quezon City Spatial distance in kilometres', async () => {
    setOracleEnvironment();
    const { connection, driver, execute } = createOracleTestDouble();
    execute.mockResolvedValue({ rows: [{ distanceKm: 1.25 }] });

    const response = await new OracleService(driver).runSpatialProbe();

    expect(response).toEqual({
      distance: 1.25,
      from: { latitude: 14.676, longitude: 121.0437 },
      status: 'ok',
      to: { latitude: 14.6507, longitude: 121.0494 },
      units: 'KM',
    });
    expect(execute).toHaveBeenCalledWith(
      ORACLE_SPATIAL_SQL,
      {
        fromLatitude: 14.676,
        fromLongitude: 121.0437,
        toLatitude: 14.6507,
        toLongitude: 121.0494,
      },
      { outFormat: 42 },
    );
    expect(ORACLE_SPATIAL_SQL).toContain('SDO_GEOM.SDO_DISTANCE');
    expect(ORACLE_SPATIAL_SQL).toContain("'unit=KM'");
    expect(connection.close).toHaveBeenCalledOnce();
  });

  it('rejects a Spatial result that is not finite and positive', async () => {
    setOracleEnvironment();
    const { connection, driver, execute } = createOracleTestDouble();
    execute.mockResolvedValue({ rows: [{ distanceKm: 0 }] });

    await expect(new OracleService(driver).runSpatialProbe()).rejects.toThrow(
      'Oracle Spatial probe returned an invalid distance',
    );
    expect(connection.close).toHaveBeenCalledOnce();
  });

  it('returns the fixed three-dimensional Oracle Vector result and metadata', async () => {
    setOracleEnvironment();
    const { connection, driver, execute } = createOracleTestDouble();
    execute.mockResolvedValue({ rows: [{ dimensions: 3, distance: 1, metric: 'COSINE' }] });

    const response = await new OracleService(driver).runVectorProbe();

    expect(response).toEqual({ dimensions: 3, distance: 1, metric: 'COSINE', status: 'ok' });
    expect(execute).toHaveBeenCalledWith(
      ORACLE_VECTOR_SQL,
      { firstVector: '[1, 0, 0]', secondVector: '[0, 1, 0]' },
      { outFormat: 42 },
    );
    expect(ORACLE_VECTOR_SQL).toContain('VECTOR(');
    expect(ORACLE_VECTOR_SQL).toContain('TO_VECTOR(');
    expect(ORACLE_VECTOR_SQL).toContain('VECTOR_DISTANCE(');
    expect(ORACLE_VECTOR_SQL).toContain('VECTOR_DIMENSION_COUNT(');
    expect(connection.close).toHaveBeenCalledOnce();
  });
});
