import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { OnModuleDestroy, OnModuleInit } from '@nestjs/common';

import {
  type OracleConnection,
  type OracleDriver,
} from '../oracle-feasibility.service.js';

/** The native node-oracledb driver is kept behind a dedicated provider. */
export const ORACLE_NATIVE_DRIVER = Symbol('ORACLE_NATIVE_DRIVER');

export interface OraclePool {
  getConnection(): Promise<OracleConnection>;
  close(drainTime?: number): Promise<void>;
}

export interface OraclePoolAttributes {
  connectString: string;
  password: string;
  poolIncrement: number;
  poolMax: number;
  poolMin: number;
  poolPingInterval: number;
  queueTimeout: number;
  user: string;
}

export interface OraclePoolDriver extends OracleDriver {
  createPool(attributes: OraclePoolAttributes): Promise<OraclePool>;
}

export interface OracleConnectionProvider {
  getConnection(): Promise<OracleConnection>;
}

function positiveInteger(
  environment: NodeJS.ProcessEnv,
  name: string,
  fallback: number,
): number {
  const value = Number(environment[name]);
  return Number.isSafeInteger(value) && value >= 0 ? value : fallback;
}

export function getOraclePoolAttributes(
  environment: NodeJS.ProcessEnv = process.env,
): OraclePoolAttributes {
  const missing: string[] = [];
  const user = environment.ORACLE_USER?.trim() ?? '';
  const password = environment.ORACLE_PASSWORD ?? '';
  const connectString = environment.ORACLE_CONNECT_STRING?.trim() ?? '';

  if (!user) missing.push('ORACLE_USER');
  if (environment.ORACLE_PASSWORD === undefined) missing.push('ORACLE_PASSWORD');
  if (!connectString) missing.push('ORACLE_CONNECT_STRING');

  if (missing.length > 0) {
    throw new ServiceUnavailableException('Oracle database is unavailable');
  }

  const poolMin = positiveInteger(environment, 'ORACLE_POOL_MIN', 0);
  const configuredMax = positiveInteger(environment, 'ORACLE_POOL_MAX', 4);
  const poolMax = Math.max(poolMin, configuredMax);
  const poolIncrement = Math.max(
    1,
    positiveInteger(environment, 'ORACLE_POOL_INCREMENT', 1),
  );
  const queueTimeout = positiveInteger(
    environment,
    'ORACLE_POOL_QUEUE_TIMEOUT_MS',
    10000,
  );
  const poolPingInterval = positiveInteger(
    environment,
    'ORACLE_POOL_PING_INTERVAL_SECONDS',
    60,
  );

  return {
    connectString,
    password,
    poolIncrement,
    poolMax,
    poolMin,
    poolPingInterval,
    queueTimeout,
    user,
  };
}

@Injectable()
export class OraclePoolService
  implements OnModuleInit, OnModuleDestroy, OracleConnectionProvider
{
  private pool: OraclePool | undefined;

  constructor(
    @Inject(ORACLE_NATIVE_DRIVER)
    private readonly driver: OraclePoolDriver,
  ) {}

  async onModuleInit(
    environment: NodeJS.ProcessEnv = process.env,
  ): Promise<void> {
    if (this.pool || environment.NODE_ENV === 'test') return;

    let attributes: OraclePoolAttributes;
    try {
      attributes = getOraclePoolAttributes(environment);
    } catch {
      // The HTTP surface can still boot for health/read-only tests.  A real
      // request receives the same safe 503 as a failed connection attempt.
      return;
    }

    try {
      this.pool = await this.driver.createPool(attributes);
    } catch {
      // Never include a connect string, username, or driver diagnostic in the
      // process log or response.  Acquisition remains a safe 503.
      this.pool = undefined;
    }
  }

  async onModuleDestroy(): Promise<void> {
    const pool = this.pool;
    this.pool = undefined;
    if (pool) {
      try {
        await pool.close(5);
      } catch {
        // Never surface driver diagnostics or connection details during shutdown.
      }
    }
  }

  async getConnection(): Promise<OracleConnection> {
    const pool = this.pool;
    if (!pool) {
      throw new ServiceUnavailableException('Oracle database is unavailable');
    }

    try {
      return await pool.getConnection();
    } catch {
      throw new ServiceUnavailableException('Oracle database is unavailable');
    }
  }
}

/**
 * Adapter consumed by the existing feasibility and SOS repositories.  The
 * existing ORACLE_DRIVER contract remains intact while all application
 * connections in a running Nest process come from OraclePoolService.
 */
export function createPooledOracleDriver(
  pool: OracleConnectionProvider,
  nativeDriver: Pick<OracleDriver, 'OUT_FORMAT_OBJECT'>,
): OracleDriver {
  return {
    OUT_FORMAT_OBJECT: nativeDriver.OUT_FORMAT_OBJECT,
    getConnection: async () => pool.getConnection(),
  };
}
