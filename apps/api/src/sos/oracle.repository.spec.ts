import { afterEach, describe, expect, it, vi } from 'vitest';

import type {
  OracleConnection,
  OracleDriver,
} from '../oracle-feasibility.service.js';
import { OracleSosRepository } from './oracle.repository.js';
import { SosService } from './sos.service.js';

const payload = {
  clientReportId: 'SYN-E2E-concurrent-sos',
  emergencyType: 'OTHER',
  peopleCount: 1,
  reportedAt: '2026-10-28T00:00:00.000Z',
  latitude: 14.676,
  longitude: 121.0437,
};
const reportRow = {
  SOS_REPORT_ID: 99001,
  SOS_REFERENCE: 'SYN-SOS-99001',
  CLIENT_REPORT_ID: payload.clientReportId,
  STATUS_CODE: 'RECEIVED',
};

function oracleScenario(requests: number, failCommit = false) {
  vi.stubEnv('ORACLE_USER', 'synthetic-unused');
  vi.stubEnv('ORACLE_PASSWORD', 'synthetic-unused');
  vi.stubEnv('ORACLE_CONNECT_STRING', 'synthetic-unused');
  let releaseReads: () => void = () => undefined;
  const readsReady = new Promise<void>((resolve) => {
    releaseReads = resolve;
  });
  let readers = 0,
    insertions = 0,
    commits = 0;
  let creatorCorrelation: string | null = null;
  const connections: OracleConnection[] = [];
  const driver: OracleDriver = {
    OUT_FORMAT_OBJECT: 4002,
    getConnection: vi.fn(async () => {
      let initialRead = true;
      const execute = vi.fn<OracleConnection['execute']>();
      execute.mockImplementation(async (sql, binds) => {
        const values = Object.fromEntries(Object.entries(binds));
        if (sql.includes('WHERE s.CLIENT_REPORT_ID')) {
          if (initialRead && commits === 0) {
            initialRead = false;
            if (++readers === requests) releaseReads();
            await readsReady;
            return { rows: [] };
          }
          return { rows: [reportRow] };
        }
        if (sql.includes('FROM RESQCITY_APP.DEVICES')) {
          return { rows: [{ DEVICE_ID: 90001, USER_ID: 90002 }] };
        }
        if (sql.includes('PKG_SOS.CREATE_REPORT')) {
          if (creatorCorrelation === null) {
            if (typeof values.correlationId !== 'string')
              throw new Error('Missing request correlation');
            creatorCorrelation = values.correlationId;
            insertions++;
          }
          return { outBinds: { sosReportId: reportRow.SOS_REPORT_ID } };
        }
        if (sql.includes('FROM RESQCITY_APP.AUDIT_LOG')) {
          return {
            rows: [
              {
                CREATED_COUNT: Number(
                  values.correlationId === creatorCorrelation,
                ),
              },
            ],
          };
        }
        throw new Error('Unexpected SQL in isolated Oracle scenario');
      });
      const connection: OracleConnection = {
        execute: execute as OracleConnection['execute'],
        commit: vi.fn(async () => {
          if (failCommit) throw new Error('Synthetic commit failure');
          commits++;
        }),
        rollback: vi.fn(async () => undefined),
        close: vi.fn(async () => undefined),
      };
      connections.push(connection);
      return connection;
    }),
  };
  const publisher = {
    publish: vi.fn(() => {
      expect(commits).toBeGreaterThan(0);
    }),
  };
  const service = new SosService(new OracleSosRepository(driver), publisher);
  return {
    service,
    publisher,
    connections,
    insertions: () => insertions,
    commits: () => commits,
  };
}

afterEach(() => vi.unstubAllEnvs());

describe('Oracle SOS creation publication ownership', () => {
  it('publishes one creation when concurrent first requests receive the same committed report', async () => {
    const scenario = oracleScenario(2);
    const reports = await Promise.all([
      scenario.service.createReport(payload),
      scenario.service.createReport(payload),
    ]);
    expect(reports[0]).toEqual(reports[1]);
    expect(scenario.insertions()).toBe(1);
    expect(scenario.commits()).toBe(2);
    expect(scenario.publisher.publish).toHaveBeenCalledTimes(1);
    expect(scenario.publisher.publish).toHaveBeenCalledWith(
      'sos.created',
      reports[0],
    );
    expect(await scenario.service.createReport(payload)).toEqual(reports[0]);
    expect(scenario.publisher.publish).toHaveBeenCalledTimes(1);
  });

  it('publishes an ordinary first creation after commit', async () => {
    const scenario = oracleScenario(1);
    const report = await scenario.service.createReport(payload);
    expect(report.sosReportId).toBe(reportRow.SOS_REPORT_ID);
    expect(scenario.publisher.publish).toHaveBeenCalledOnce();
  });

  it('rolls back and emits nothing when commit fails', async () => {
    const scenario = oracleScenario(1, true);
    await expect(scenario.service.createReport(payload)).rejects.toThrow(
      'Synthetic commit failure',
    );
    expect(scenario.publisher.publish).not.toHaveBeenCalled();
    expect(scenario.connections[0].rollback).toHaveBeenCalledOnce();
    expect(scenario.connections[0].close).toHaveBeenCalledOnce();
  });
});
