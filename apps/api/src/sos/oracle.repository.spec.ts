import { afterEach, describe, expect, it, vi } from 'vitest';

import type {
  OracleConnection,
  OracleDriver,
} from '../oracle-feasibility.service.js';
import { sha256Hex } from './sos-tracking.crypto.js';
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
  EMERGENCY_TYPE: 'OTHER',
  PEOPLE_COUNT: 1,
  STATUS_CODE: 'RECEIVED',
  REPORTED_AT: new Date('2026-10-28T00:00:00.000Z'),
  RECEIVED_AT: new Date('2026-10-28T00:00:01.000Z'),
  UPDATED_AT: new Date('2026-10-28T00:00:01.000Z'),
};

function oracleScenario(requests: number, failCommit = false) {
  vi.stubEnv('ORACLE_USER', 'synthetic-unused');
  vi.stubEnv('ORACLE_PASSWORD', 'synthetic-unused');
  vi.stubEnv('ORACLE_CONNECT_STRING', 'synthetic-unused');
  vi.stubEnv('RESQCITY_TRACKING_SECRET', 'synthetic-tracking-secret-32-chars!!');
  let releaseReads: () => void = () => undefined;
  const readsReady = new Promise<void>((resolve) => {
    releaseReads = resolve;
  });
  let readers = 0,
    insertions = 0,
    commits = 0;
  let creatorCorrelation: string | null = null;
  let storedTracking:
    | { trackingTokenHash: string; claimProofHash: string | null }
    | undefined;
  const workItems: Array<{ workKey: string; sosReportId: number }> = [];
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
        if (sql.includes('MERGE INTO RESQCITY_APP.SOS_REPORT_TRACKING')) {
          storedTracking ??= {
            trackingTokenHash: String(values.trackingTokenHash),
            claimProofHash:
              typeof values.claimProofHash === 'string'
                ? values.claimProofHash
                : null,
          };
          return { rowsAffected: 1 };
        }
        if (sql.includes('FROM RESQCITY_APP.SOS_REPORT_TRACKING')) {
          return {
            rows: storedTracking
              ? [
                  {
                    TRACKING_TOKEN_HASH: storedTracking.trackingTokenHash,
                    CLAIM_PROOF_HASH: storedTracking.claimProofHash,
                  },
                ]
              : [],
          };
        }
        if (sql.includes('MERGE INTO RESQCITY_APP.INTELLIGENCE_WORK_ITEMS')) {
          const workKey = String(values.workKey);
          if (!workItems.some((item) => item.workKey === workKey)) {
            workItems.push({
              workKey,
              sosReportId: Number(values.sosReportId),
            });
          }
          return { rowsAffected: 1 };
        }
        if (sql.includes('FROM RESQCITY_APP.SOS_REPORTS s')) {
          if (Number(values.sosReportId) !== reportRow.SOS_REPORT_ID) {
            return { rows: [] };
          }
          return {
            rows: [
              {
                ...reportRow,
                TRACKING_TOKEN_HASH: storedTracking?.trackingTokenHash ?? null,
              },
            ],
          };
        }
        if (
          sql.includes('FROM RESQCITY_APP.INCIDENT_REPORT_LINKS l') ||
          sql.includes('FROM RESQCITY_APP.DISPATCHES d')
        ) {
          return { rows: [] };
        }
        throw new Error(`Unexpected SQL in isolated Oracle scenario: ${sql}`);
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
    publish: vi.fn(
      (
        _event: string,
        publishedPayload: { trackingToken?: unknown },
      ) => {
        expect(commits).toBeGreaterThan(0);
        expect(publishedPayload.trackingToken).toBeUndefined();
      },
    ),
  };
  const repository = new OracleSosRepository(driver);
  const service = new SosService(repository, publisher);
  return {
    repository,
    service,
    publisher,
    connections,
    workItems,
    storedTracking: () => storedTracking,
    insertions: () => insertions,
    commits: () => commits,
  };
}

afterEach(() => vi.unstubAllEnvs());

describe('Oracle SOS creation publication ownership and citizen tracking', () => {
  it('publishes one creation when concurrent first requests receive the same committed report', async () => {
    const scenario = oracleScenario(2);
    const reports = await Promise.all([
      scenario.service.createReport(payload),
      scenario.service.createReport(payload),
    ]);
    expect(reports[0].sosReportId).toBe(reports[1].sosReportId);
    expect(reports.filter((r) => Boolean(r.trackingToken))).toHaveLength(1);
    expect(scenario.insertions()).toBe(1);
    expect(scenario.commits()).toBe(2);
    expect(scenario.workItems).toEqual([
      {
        workKey: `sos-assess:${reportRow.SOS_REPORT_ID}`,
        sosReportId: reportRow.SOS_REPORT_ID,
      },
    ]);
    expect(scenario.publisher.publish).toHaveBeenCalledTimes(1);

    const replayWithoutProof = await scenario.service.createReport(payload);
    expect(replayWithoutProof.trackingToken).toBeUndefined();
    expect(scenario.publisher.publish).toHaveBeenCalledTimes(1);
  });

  it('returns trackingToken on replay only when trackingProof matches stored CLAIM_PROOF_HASH', async () => {
    const scenario = oracleScenario(1);
    const proof = 'client-proof-16chars';
    const created = await scenario.service.createReport({
      ...payload,
      trackingProof: proof,
    });

    expect(created.trackingToken).toMatch(/^[0-9a-f]{64}$/);
    expect(scenario.storedTracking()?.claimProofHash).toBe(sha256Hex(proof));

    const matchingReplay = await scenario.service.createReport({
      ...payload,
      trackingProof: proof,
    });
    expect(matchingReplay.trackingToken).toBe(created.trackingToken);

    const mismatchedReplay = await scenario.service.createReport({
      ...payload,
      trackingProof: 'wrong-proof-value-16',
    });
    expect(mismatchedReplay.trackingToken).toBeUndefined();

    const status = await scenario.service.getCitizenStatus(
      created.sosReportId,
      created.trackingToken as string,
    );
    expect(status.sosReportId).toBe(created.sosReportId);
    expect(status.currentStage).toBe('RECEIVED');

    await expect(
      scenario.service.getCitizenStatus(created.sosReportId, 'wrong-token'),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      scenario.service.getCitizenStatus(999999, created.trackingToken as string),
    ).rejects.toMatchObject({ status: 404 });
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
