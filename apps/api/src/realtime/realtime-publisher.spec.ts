import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SosGateway } from '../sos/sos.gateway.js';
import { CommittedEventPublisher } from './realtime-publisher.js';

const input = {
  eventName: 'dispatch.updated' as const,
  correlationId: randomUUID(),
  entityId: 123,
  entityVersion: 7,
  payload: {
    status: 'EN_ROUTE',
    responder: {
      displayName: 'Unit 12A',
      password: 'should-never-be-published',
      credentials: {
        authorization: 'Bearer should-never-be-published',
        nested: { privateKey: 'should-never-be-published' },
      },
    },
    token: 'should-never-be-published',
    safe: ['ETA', { jwt: 'should-never-be-published', minutes: 6 }],
  },
};

describe('committed operational event publisher', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sanitizes sensitive keys recursively and publishes a complete envelope', async () => {
    const transport = { publish: vi.fn() };
    const logger = { error: vi.fn() };
    const publisher = new CommittedEventPublisher(transport, logger);

    const result = await publisher.publish(input);

    expect(transport.publish).toHaveBeenCalledOnce();
    expect(result).not.toBeNull();
    if (!result) {
      throw new Error('Expected a complete operational event envelope');
    }
    expect(result).toMatchObject({
      eventName: 'dispatch.updated',
      correlationId: input.correlationId,
      entityId: 123,
      entityVersion: 7,
      payload: {
        status: 'EN_ROUTE',
        responder: { displayName: 'Unit 12A' },
        safe: ['ETA', { minutes: 6 }],
      },
    });
    expect(result.eventId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(Number.isNaN(Date.parse(result.occurredAt))).toBe(false);
    expect(transport.publish).toHaveBeenCalledWith(result);
    expect(JSON.stringify(transport.publish.mock.calls[0])).not.toMatch(
      /should-never-be-published|password|token|authorization|privateKey|jwt/i,
    );
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('does not require a transport and does not publish before explicit invocation', async () => {
    const logger = { error: vi.fn() };
    const publisher = new CommittedEventPublisher(undefined, logger);

    expect(logger.error).not.toHaveBeenCalled();
    const result = await publisher.publish(input);

    expect(result).not.toBeNull();
    if (!result) {
      throw new Error('Expected a complete operational event envelope');
    }
    expect(result.eventName).toBe('dispatch.updated');
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('isolates a synchronous transport failure and logs only safe metadata', async () => {
    const transport = {
      publish: vi.fn(() => {
        throw new Error('connectionString=should-never-be-logged');
      }),
    };
    const logger = { error: vi.fn() };
    const publisher = new CommittedEventPublisher(transport, logger);

    await expect(publisher.publish(input)).resolves.toMatchObject({
      eventName: 'dispatch.updated',
      entityId: 123,
    });

    expect(logger.error).toHaveBeenCalledOnce();
    expect(logger.error.mock.calls.flat().join(' ')).not.toMatch(
      /connectionString|should-never-be-logged|password|token|secret/i,
    );
  });

  it('isolates an asynchronous transport failure without rejecting the caller', async () => {
    const transport = {
      publish: vi
        .fn()
        .mockRejectedValue(new Error('privateKey=should-never-be-logged')),
    };
    const logger = { error: vi.fn() };
    const publisher = new CommittedEventPublisher(transport, logger);

    await expect(publisher.publish(input)).resolves.toMatchObject({
      eventName: 'dispatch.updated',
      correlationId: input.correlationId,
    });

    expect(logger.error).toHaveBeenCalledOnce();
    expect(logger.error.mock.calls.flat().join(' ')).not.toMatch(
      /privateKey|should-never-be-logged|password|token|secret/i,
    );
  });

  it('isolates an asynchronous failure from the existing Socket.IO gateway', async () => {
    const emitter = {
      emit: vi
        .fn()
        .mockRejectedValue(new Error('secret=should-never-be-logged')),
    };
    const logger = { error: vi.fn() };
    const publisher = new CommittedEventPublisher(
      new SosGateway(emitter),
      logger,
    );

    await expect(publisher.publish(input)).resolves.toMatchObject({
      eventName: 'dispatch.updated',
      entityId: 123,
    });

    expect(logger.error).toHaveBeenCalledOnce();
    expect(logger.error.mock.calls.flat().join(' ')).not.toMatch(
      /secret|should-never-be-logged|password|token/i,
    );
  });

  it('returns null for invalid updatedAt without transporting or logging supplied data', async () => {
    const transport = { publish: vi.fn() };
    const logger = { error: vi.fn() };
    const publisher = new CommittedEventPublisher(transport, logger);
    const suppliedData = 'updated-at-secret-should-never-be-logged';

    await expect(
      publisher.publish({
        ...input,
        entityVersion: undefined,
        updatedAt: `not-a-timestamp-${suppliedData}`,
        payload: { suppliedData },
      } as never),
    ).resolves.toBeNull();

    expect(transport.publish).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalledOnce();
    expect(logger.error.mock.calls.flat().join(' ')).not.toMatch(
      /updated-at-secret|suppliedData|password|token|secret/i,
    );
  });

  it('returns null for an invalid entityId without transporting or logging supplied data', async () => {
    const transport = { publish: vi.fn() };
    const logger = { error: vi.fn() };
    const publisher = new CommittedEventPublisher(transport, logger);
    const suppliedData = 'entity-id-secret-should-never-be-logged';

    await expect(
      publisher.publish({
        ...input,
        entityId: suppliedData,
        correlationId: `correlation-${suppliedData}`,
        payload: { suppliedData },
      } as never),
    ).resolves.toBeNull();

    expect(transport.publish).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalledOnce();
    expect(logger.error.mock.calls.flat().join(' ')).not.toMatch(
      /entity-id-secret|suppliedData|password|token|secret/i,
    );
  });
});
