import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';

import {
  OPERATIONAL_EVENT_NAMES,
  createOperationalEvent,
  type OperationalEventName,
} from './realtime.contract.js';

const correlationId = randomUUID();

describe('operational realtime event contract', () => {
  it('contains exactly the committed operational event names', () => {
    expect(OPERATIONAL_EVENT_NAMES).toEqual([
      'incident.created',
      'incident.updated',
      'incident.report-linked',
      'dispatch.created',
      'dispatch.updated',
      'asset.team.updated',
      'asset.vehicle.updated',
      'resource.inventory.updated',
      'resource.allocation.updated',
      'intelligence.updated',
    ] satisfies readonly OperationalEventName[]);
  });

  it('creates a complete envelope with generated UUID and ISO timestamp', () => {
    const event = createOperationalEvent({
      eventName: 'dispatch.updated',
      correlationId,
      entityId: 123,
      entityVersion: 7,
      payload: { status: 'EN_ROUTE' },
    });

    expect(event).toMatchObject({
      eventName: 'dispatch.updated',
      correlationId,
      entityId: 123,
      entityVersion: 7,
      payload: { status: 'EN_ROUTE' },
    });
    expect(event.eventId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(Number.isNaN(Date.parse(event.occurredAt))).toBe(false);
    expect(event).not.toHaveProperty('updatedAt');
  });

  it('requires exactly one authoritative version or update timestamp', () => {
    expect(() =>
      createOperationalEvent({
        eventName: 'incident.created',
        correlationId,
        entityId: 44,
        payload: {},
      } as never),
    ).toThrow(/entityVersion|updatedAt/i);

    expect(() =>
      createOperationalEvent({
        eventName: 'incident.created',
        correlationId,
        entityId: 44,
        entityVersion: 1,
        updatedAt: '2026-09-14T00:00:00.000Z',
        payload: {},
      } as never),
    ).toThrow(/exactly one|entityVersion|updatedAt/i);
  });

  it('requires a positive safe integer entity ID', () => {
    expect(() =>
      createOperationalEvent({
        eventName: 'incident.created',
        correlationId,
        entityId: 0,
        entityVersion: 1,
        payload: {},
      }),
    ).toThrow(/positive|entityId/i);

    expect(() =>
      createOperationalEvent({
        eventName: 'incident.created',
        correlationId,
        entityId: -1,
        entityVersion: 1,
        payload: {},
      }),
    ).toThrow(/positive|entityId/i);
  });
});
