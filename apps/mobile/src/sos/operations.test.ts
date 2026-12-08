import { describe, expect, it, vi } from 'vitest';

import {
  CitizenStatusError,
  fetchCitizenReportStatus,
  mergeCitizenReportStatus,
} from './operations';
import type { CitizenReportStatusResponse } from './types';

function makeStatus(
  overrides: Partial<CitizenReportStatusResponse> = {},
): CitizenReportStatusResponse {
  return {
    sosReportId: 27,
    sosReference: 'SOS-2026-00027',
    emergencyType: 'FIRE',
    peopleCount: 2,
    reportedAt: '2026-09-24T09:59:00.000Z',
    receivedAt: '2026-09-24T10:00:00.000Z',
    currentStage: 'RECEIVED',
    stages: [
      { stage: 'RECEIVED', reached: true, reachedAt: '2026-09-24T10:00:00.000Z' },
      { stage: 'VERIFIED', reached: false, reachedAt: null },
      { stage: 'DISPATCHED', reached: false, reachedAt: null },
      { stage: 'EN_ROUTE', reached: false, reachedAt: null },
      { stage: 'ON_SCENE', reached: false, reachedAt: null },
      { stage: 'RESOLVED', reached: false, reachedAt: null },
    ],
    updatedAt: '2026-09-24T10:00:00.000Z',
    ...overrides,
  };
}

describe('citizen report-specific status readback', () => {
  it('queries /api/sos/:sosReportId/status with X-SOS-Tracking-Token and normalizes all 6 stages', async () => {
    const fetchImpl = vi.fn(
      async (_input: RequestInfo | URL, _init?: RequestInit) =>
        new Response(
          JSON.stringify({
            sosReportId: 27,
            sosReference: 'SOS-2026-00027',
            emergencyType: 'FIRE',
            peopleCount: 2,
            reportedAt: '2026-09-24T09:59:00.000Z',
            receivedAt: '2026-09-24T10:00:00.000Z',
            currentStage: 'DISPATCHED',
            stages: [
              { stage: 'RECEIVED', reached: true, reachedAt: '2026-09-24T10:00:00.000Z' },
              { stage: 'VERIFIED', reached: true, reachedAt: '2026-09-24T10:01:00.000Z' },
              { stage: 'DISPATCHED', reached: true, reachedAt: '2026-09-24T10:02:00.000Z' },
            ],
            updatedAt: '2026-09-24T10:02:00.000Z',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    ) as unknown as typeof fetch;

    const status = await fetchCitizenReportStatus(27, 'token-secret-27', fetchImpl, 'http://localhost:3000');

    expect(fetchImpl).toHaveBeenCalledWith('http://localhost:3000/api/sos/27/status', {
      headers: {
        Accept: 'application/json',
        'X-SOS-Tracking-Token': 'token-secret-27',
      },
    });
    expect(status.currentStage).toBe('DISPATCHED');
    expect(status.stages).toHaveLength(6);
    expect(status.stages.map((s) => [s.stage, s.reached])).toEqual([
      ['RECEIVED', true],
      ['VERIFIED', true],
      ['DISPATCHED', true],
      ['EN_ROUTE', false],
      ['ON_SCENE', false],
      ['RESOLVED', false],
    ]);
  });

  it('rejects missing tokens cleanly without making a network request', async () => {
    const fetchImpl = vi.fn() as unknown as typeof fetch;
    await expect(fetchCitizenReportStatus(27, '   ', fetchImpl, 'http://localhost:3000'))
      .rejects.toMatchObject({ code: 'MISSING_TOKEN' } satisfies Partial<CitizenStatusError>);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('classifies 404, 5xx/network, and bad payloads cleanly', async () => {
    const notFoundFetch = (async () => new Response(null, { status: 404 })) as unknown as typeof fetch;
    const serverErrFetch = (async () => new Response(null, { status: 503 })) as unknown as typeof fetch;
    const badJsonFetch = (async () => new Response('{', { status: 200 })) as unknown as typeof fetch;

    await expect(fetchCitizenReportStatus(27, 'tok-1', notFoundFetch, 'http://localhost:3000'))
      .rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(fetchCitizenReportStatus(27, 'tok-1', serverErrFetch, 'http://localhost:3000'))
      .rejects.toMatchObject({ code: 'UNAVAILABLE' });
    await expect(fetchCitizenReportStatus(27, 'tok-1', badJsonFetch, 'http://localhost:3000'))
      .rejects.toMatchObject({ code: 'BAD_RESPONSE' });
  });

  it('never downgrades a confirmed lifecycle stage on delayed readback (F02) and isolates distinct reports (F06)', () => {
    const confirmedDispatched = makeStatus({
      sosReportId: 27,
      currentStage: 'DISPATCHED',
      stages: [
        { stage: 'RECEIVED', reached: true, reachedAt: '2026-09-24T10:00:00.000Z' },
        { stage: 'VERIFIED', reached: true, reachedAt: '2026-09-24T10:01:00.000Z' },
        { stage: 'DISPATCHED', reached: true, reachedAt: '2026-09-24T10:02:00.000Z' },
        { stage: 'EN_ROUTE', reached: false, reachedAt: null },
        { stage: 'ON_SCENE', reached: false, reachedAt: null },
        { stage: 'RESOLVED', reached: false, reachedAt: null },
      ],
    });
    const staleDelayedReceived = makeStatus({ sosReportId: 27, currentStage: 'RECEIVED' });

    const merged = mergeCitizenReportStatus(confirmedDispatched, staleDelayedReceived);
    expect(merged.currentStage).toBe('DISPATCHED');
    expect(merged.stages.find((s) => s.stage === 'DISPATCHED')?.reachedAt).toBe('2026-09-24T10:02:00.000Z');

    const otherReport = makeStatus({ sosReportId: 28, sosReference: 'SOS-2026-00028', currentStage: 'RECEIVED' });
    expect(mergeCitizenReportStatus(confirmedDispatched, otherReport)).toBe(otherReport);
  });
});
