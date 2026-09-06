import { describe, expect, it, vi } from 'vitest';

import {
  countSnapshotRows,
  fetchOperationsSnapshot,
  findReportStatus,
  normalizeOperationsReport,
} from './operations';

describe('mobile report status readback', () => {
  it('normalizes browser-safe and Oracle-style report rows', () => {
    expect(
      normalizeOperationsReport({
        SOS_REPORT_ID: 27,
        SOS_REFERENCE: 'SOS-2026-00027',
        STATUS_CODE: 'VERIFIED',
        EMERGENCY_TYPE: 'FIRE',
        PEOPLE_COUNT: '2',
        COORDINATES: { LATITUDE: '14.676', LONGITUDE: '121.0437' },
      }),
    ).toMatchObject({
      id: '27',
      reference: 'SOS-2026-00027',
      status: 'VERIFIED',
      peopleCount: 2,
      latitude: 14.676,
      longitude: 121.0437,
    });
  });

  it('finds a report by stable server id or reference', () => {
    const snapshot = {
      sosInbox: [
        { id: 9, reference: 'SOS-9', status: 'RECEIVED' },
        { id: 10, reference: 'SOS-10', status: 'VERIFIED' },
      ],
    };
    expect(findReportStatus(snapshot, 10)?.status).toBe('VERIFIED');
    expect(findReportStatus(snapshot, null, 'SOS-9')?.id).toBe('9');
    expect(findReportStatus(snapshot, 99, 'missing')).toBeUndefined();
  });

  it('fetches only the read-only operations snapshot and preserves empty arrays', async () => {
    const fetchImpl = vi.fn(
      async (_input: RequestInfo | URL, _init?: RequestInit) =>
        new Response(JSON.stringify({ sosInbox: [], responders: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    ) as unknown as typeof fetch;

    const snapshot = await fetchOperationsSnapshot(fetchImpl, 'http://localhost:3000');

    expect(fetchImpl).toHaveBeenCalledWith('http://localhost:3000/api/operations/snapshot', {
      headers: { Accept: 'application/json' },
    });
    expect(countSnapshotRows(snapshot, 'sosInbox')).toBe(0);
    expect(countSnapshotRows(snapshot, 'hospitals')).toBe(0);
  });
});
