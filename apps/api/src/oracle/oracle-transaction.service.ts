import { Inject, Injectable } from '@nestjs/common';

import type { OracleConnection } from '../oracle-feasibility.service.js';
import type { OracleConnectionProvider } from './oracle-pool.service.js';

export type { OracleConnectionProvider } from './oracle-pool.service.js';

export const ORACLE_CONNECTION_PROVIDER = Symbol('ORACLE_CONNECTION_PROVIDER');

export interface OperationContext {
  actorUserId?: number;
  correlationId: string;
  module: string;
  operation: string;
}

export type TransactionWork<T> = (
  connection: OracleConnection,
) => Promise<T>;

function boundedTraceValue(value: string, maxLength: number): string {
  return value.slice(0, maxLength);
}

function setTracingIdentity(
  connection: OracleConnection,
  context: OperationContext,
): void {
  const traceable = connection as unknown as {
    action?: string;
    clientId?: string;
    module?: string;
  };

  // These properties are write-only in node-oracledb.  Assignment is guarded
  // so a test double or older driver cannot turn observability into a failure.
  try {
    traceable.clientId = boundedTraceValue(context.correlationId, 64);
  } catch {
    // Optional tracing metadata must never change transaction semantics.
  }
  try {
    traceable.action = boundedTraceValue(context.operation, 32);
  } catch {
    // Optional tracing metadata must never change transaction semantics.
  }
  try {
    traceable.module = boundedTraceValue(context.module, 32);
  } catch {
    // Optional tracing metadata must never change transaction semantics.
  }
}

@Injectable()
export class OracleTransactionService {
  constructor(
    @Inject(ORACLE_CONNECTION_PROVIDER)
    private readonly connectionProvider: OracleConnectionProvider,
  ) {}

  async runInTransaction<T>(
    context: OperationContext,
    work: TransactionWork<T>,
  ): Promise<T> {
    const connection = await this.connectionProvider.getConnection();
    setTracingIdentity(connection, context);

    try {
      const result = await work(connection);
      await connection.commit();
      return result;
    } catch (error) {
      try {
        await connection.rollback();
      } catch {
        // Preserve the original work/commit failure.
      }
      throw error;
    } finally {
      try {
        await connection.close();
      } catch {
        // A release failure must not replace a domain failure after rollback.
      }
    }
  }
}
