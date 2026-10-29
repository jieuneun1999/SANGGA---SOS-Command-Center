import { afterEach, describe, expect, it, vi } from 'vitest';

import { createSosQueueCoordinator } from './queue';
import { createQueueStore } from './store.web';
import { createHttpSosTransport } from './transport';
import type { SosPayload } from './types';

vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));

afterEach(() => vi.unstubAllGlobals());

describe('web queue recovery with an isolated HTTP receipt fixture', () => {
  it('restores an ambiguous receipt after restart and replays the original identity', async () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => { storage.set(key, value); },
    });
    const payload: SosPayload = {
      clientReportId: 'SYN-WEB-ambiguous-receipt',
      emergencyType: 'OTHER', peopleCount: 1,
      reportedAt: '2026-10-29T00:00:00.000Z', latitude: 14.676, longitude: 121.0437,
    };
    const identities: string[] = [];
    const fetchImpl: typeof fetch = async (_url, init) => {
      const submitted: SosPayload = JSON.parse(String(init?.body));
      identities.push(submitted.clientReportId);
      return new Response(identities.length === 1
        ? '{'
        : JSON.stringify({ sosReportId: 99001, sosReference: 'SYN-WEB-99001' }),
      { status: 201 });
    };
    const coordinator = () => createSosQueueCoordinator({
      store: createQueueStore(),
      transport: createHttpSosTransport(fetchImpl, 'http://fixture.invalid'),
      clock: () => '2026-10-29T00:00:01.000Z',
      idFactory: () => { throw new Error('Existing identity must survive restart'); },
    });

    expect(await coordinator().submit(payload)).toMatchObject({
      status: 'PENDING', retryCount: 1, errorCode: 'BAD_RESPONSE',
    });
    expect(await createQueueStore().listPending()).toHaveLength(1);
    expect(await coordinator().retryPending()).toEqual([
      expect.objectContaining({
        clientReportId: payload.clientReportId, status: 'SENT',
        serverId: 99001, serverReference: 'SYN-WEB-99001', retryCount: 1,
      }),
    ]);
    expect(identities).toEqual([payload.clientReportId, payload.clientReportId]);
    expect(await createQueueStore().listPending()).toEqual([]);
    expect(await createQueueStore().listAll?.()).toHaveLength(1);
  });
});
