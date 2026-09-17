import { describe, expect, it, vi } from 'vitest';

import {
  createPooledOracleDriver,
  OraclePoolService,
  type OraclePool,
  type OraclePoolDriver,
} from './oracle-pool.service.js';

describe('OraclePoolService', () => {
  it('routes the existing OracleDriver contract through the process pool', async () => {
    const connection = { close: vi.fn() };
    const provider = {
      getConnection: vi.fn().mockResolvedValue(connection),
    };
    const driver = createPooledOracleDriver(provider, {
      OUT_FORMAT_OBJECT: 42,
    });

    expect(driver.OUT_FORMAT_OBJECT).toBe(42);
    await expect(
      driver.getConnection({
        connectString: 'ignored',
        password: '',
        user: 'ignored',
      }),
    ).resolves.toBe(connection);
    expect(provider.getConnection).toHaveBeenCalledOnce();
  });

  it('creates one bounded pool at module startup, reuses it, and drains it at shutdown', async () => {
    const connection = { close: vi.fn() };
    const pool: OraclePool = {
      close: vi.fn(),
      getConnection: vi.fn().mockResolvedValue(connection),
    };
    const driver: OraclePoolDriver = {
      OUT_FORMAT_OBJECT: 42,
      createPool: vi.fn().mockResolvedValue(pool),
      getConnection: vi.fn(),
    };
    const service = new OraclePoolService(driver);

    await service.onModuleInit({
      ORACLE_USER: 'RESQCITY_APP',
      ORACLE_PASSWORD: '',
      ORACLE_CONNECT_STRING: '127.0.0.1:1521/FREEPDB1',
    });

    expect(driver.createPool).toHaveBeenCalledWith({
      user: 'RESQCITY_APP',
      password: '',
      connectString: '127.0.0.1:1521/FREEPDB1',
      poolMin: 0,
      poolMax: 4,
      poolIncrement: 1,
      queueTimeout: 10000,
      poolPingInterval: 60,
    });
    await expect(service.getConnection()).resolves.toBe(connection);
    await expect(service.getConnection()).resolves.toBe(connection);
    expect(pool.getConnection).toHaveBeenCalledTimes(2);

    await service.onModuleDestroy();
    expect(pool.close).toHaveBeenCalledWith(5);
  });

  it('keeps the API bootable without credentials but returns a safe database-unavailable error on acquisition', async () => {
    const driver: OraclePoolDriver = {
      OUT_FORMAT_OBJECT: 42,
      createPool: vi.fn(),
      getConnection: vi.fn(),
    };
    const service = new OraclePoolService(driver);

    await service.onModuleInit({});

    expect(driver.createPool).not.toHaveBeenCalled();
    await expect(service.getConnection()).rejects.toThrow(
      'Oracle database is unavailable',
    );
  });

  it('does not expose a driver failure when pool startup cannot connect', async () => {
    const driver: OraclePoolDriver = {
      OUT_FORMAT_OBJECT: 42,
      createPool: vi
        .fn()
        .mockRejectedValue(new Error('DPI-1047 secret-connect-string failure')),
      getConnection: vi.fn(),
    };
    const service = new OraclePoolService(driver);

    await service.onModuleInit({
      ORACLE_USER: 'RESQCITY_APP',
      ORACLE_PASSWORD: '',
      ORACLE_CONNECT_STRING: '127.0.0.1:1521/FREEPDB1',
    });

    await expect(service.getConnection()).rejects.toThrow(
      'Oracle database is unavailable',
    );
    await expect(service.getConnection()).rejects.not.toThrow(
      /DPI-1047|secret-connect-string/i,
    );
  });

  it('keeps shutdown deterministic when pool draining fails', async () => {
    const pool: OraclePool = {
      close: vi.fn().mockRejectedValue(new Error('DPI-1080 secret pool detail')),
      getConnection: vi.fn(),
    };
    const driver: OraclePoolDriver = {
      OUT_FORMAT_OBJECT: 42,
      createPool: vi.fn().mockResolvedValue(pool),
      getConnection: vi.fn(),
    };
    const service = new OraclePoolService(driver);

    await service.onModuleInit({
      ORACLE_USER: 'RESQCITY_APP',
      ORACLE_PASSWORD: '',
      ORACLE_CONNECT_STRING: '127.0.0.1:1521/FREEPDB1',
    });

    await expect(service.onModuleDestroy()).resolves.toBeUndefined();
    await expect(service.getConnection()).rejects.toThrow(
      'Oracle database is unavailable',
    );
  });
});
