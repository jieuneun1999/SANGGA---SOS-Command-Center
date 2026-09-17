import { describe, expect, it, vi } from 'vitest';

import {
  OracleTransactionService,
  type OracleConnectionProvider,
} from './oracle-transaction.service.js';

describe('OracleTransactionService', () => {
  it('runs work with one pooled connection, sets safe tracing identity, and commits once', async () => {
    const connection = {
      action: undefined as string | undefined,
      clientId: undefined as string | undefined,
      close: vi.fn(),
      commit: vi.fn(),
      rollback: vi.fn(),
    };
    const provider: OracleConnectionProvider = {
      getConnection: vi.fn().mockResolvedValue(connection),
    };
    const service = new OracleTransactionService(provider);

    const result = await service.runInTransaction(
      {
        actorUserId: 7,
        correlationId: 'corr-2026-09-13-001',
        module: 'auth',
        operation: 'login',
      },
      async (activeConnection) => {
        expect(activeConnection).toBe(connection);
        return { committed: true };
      },
    );

    expect(result).toEqual({ committed: true });
    expect(connection.clientId).toBe('corr-2026-09-13-001');
    expect(connection.action).toBe('login');
    expect(connection.commit).toHaveBeenCalledOnce();
    expect(connection.rollback).not.toHaveBeenCalled();
    expect(connection.close).toHaveBeenCalledOnce();
  });

  it('rolls back once, preserves the original failure, and closes after work fails', async () => {
    const failure = new Error('domain failure');
    const connection = {
      close: vi.fn(),
      commit: vi.fn(),
      rollback: vi.fn(),
    };
    const provider: OracleConnectionProvider = {
      getConnection: vi.fn().mockResolvedValue(connection),
    };
    const service = new OracleTransactionService(provider);

    await expect(
      service.runInTransaction(
        { correlationId: 'corr-failure', module: 'test', operation: 'write' },
        async () => {
          throw failure;
        },
      ),
    ).rejects.toBe(failure);

    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.rollback).toHaveBeenCalledOnce();
    expect(connection.close).toHaveBeenCalledOnce();
  });

  it('preserves the work failure when rollback and close also fail', async () => {
    const failure = new Error('original failure');
    const connection = {
      close: vi.fn().mockRejectedValue(new Error('close failure')),
      commit: vi.fn(),
      rollback: vi.fn().mockRejectedValue(new Error('rollback failure')),
    };
    const provider: OracleConnectionProvider = {
      getConnection: vi.fn().mockResolvedValue(connection),
    };
    const service = new OracleTransactionService(provider);

    await expect(
      service.runInTransaction(
        { correlationId: 'corr-failure', module: 'test', operation: 'write' },
        async () => {
          throw failure;
        },
      ),
    ).rejects.toBe(failure);
  });
});
