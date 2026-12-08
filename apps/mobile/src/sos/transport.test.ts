import { afterEach, describe, expect, it, vi } from 'vitest';

import { createHttpSosTransport } from './transport';
import type { SosPayload } from './types';

vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));

const payload: SosPayload = {
  clientReportId: 'synthetic-timeout-regression', emergencyType: 'OTHER', peopleCount: 1,
  reportedAt: '2026-10-26T12:00:00.000Z', latitude: 14.676, longitude: 121.0437,
};

afterEach(() => vi.useRealTimers());

describe('SOS transport deadline', () => {
  it.each(['unreadable receipt', 'missing reference'])(
    'keeps a successful HTTP response retryable after an ambiguous %s',
    async (scenario) => {
      const fetchImpl: typeof fetch = async () => new Response(
        scenario === 'unreadable receipt' ? '{' : JSON.stringify({ id: 42 }),
        { status: 201 },
      );

      await expect(createHttpSosTransport(fetchImpl, 'http://local-test:3000').submit(payload))
        .rejects.toMatchObject({ code: 'BAD_RESPONSE', retriable: true });
    },
  );

  it('returns a retryable network failure when the API does not respond', async () => {
    vi.useFakeTimers();
    const fetchImpl: typeof fetch = async (_url, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new Error('Aborted')), { once: true });
    });
    const result = createHttpSosTransport(fetchImpl, 'http://local-test:3000').submit(payload);
    const assertion = expect(result).rejects.toMatchObject({ code: 'NETWORK', retriable: true });
    await vi.advanceTimersByTimeAsync(15_000);
    expect(vi.getTimerCount()).toBe(0);
    await assertion;
  });

  it('also bounds a response body that never finishes', async () => {
    vi.useFakeTimers();
    const fetchImpl: typeof fetch = async (_url, init) => {
      const body = new ReadableStream({ start(stream) {
        init?.signal?.addEventListener('abort', () => stream.error(new Error('Aborted')), { once: true });
      } });
      return new Response(body, { status: 201 });
    };
    const result = createHttpSosTransport(fetchImpl, 'http://local-test:3000').submit(payload);
    const assertion = expect(result).rejects.toMatchObject({ code: 'NETWORK', retriable: true });
    await vi.advanceTimersByTimeAsync(15_000);
    await assertion;
  });

  it('retains the receipt and tracking token and releases the deadline after success', async () => {
    vi.useFakeTimers();
    const fetchImpl: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          id: 42,
          reference: 'LOCAL-TEST-42',
          trackingToken: 'token-abc-42',
        }),
        { status: 201 },
      );
    await expect(createHttpSosTransport(fetchImpl, 'http://local-test:3000').submit(payload))
      .resolves.toEqual({ id: 42, reference: 'LOCAL-TEST-42', trackingToken: 'token-abc-42' });
    expect(vi.getTimerCount()).toBe(0);
  });
});
