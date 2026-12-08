import { randomUUID } from 'node:crypto';

export const OPERATIONAL_EVENT_NAMES = [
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
] as const;

export type OperationalEventName = (typeof OPERATIONAL_EVENT_NAMES)[number];

type EventVersion =
  | { entityVersion: number; updatedAt?: never }
  | { entityVersion?: never; updatedAt: string };

export type OperationalEventEnvelope<
  TPayload extends Record<string, unknown> = Record<string, unknown>,
> = {
  eventId: string;
  eventName: OperationalEventName;
  occurredAt: string;
  correlationId: string;
  entityId: number;
  payload: TPayload;
} & EventVersion;

export type OperationalEventInput<
  TPayload extends Record<string, unknown> = Record<string, unknown>,
> = {
  eventId?: string;
  occurredAt?: string;
  eventName: OperationalEventName;
  correlationId: string;
  entityId: number;
  payload: TPayload;
} & EventVersion;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertInput(input: OperationalEventInput): void {
  if (!OPERATIONAL_EVENT_NAMES.includes(input.eventName)) {
    throw new TypeError(
      `Unsupported operational event name: ${String(input.eventName)}`,
    );
  }

  if (
    typeof input.correlationId !== 'string' ||
    input.correlationId.trim() === ''
  ) {
    throw new TypeError('Operational events require a correlationId');
  }

  if (!Number.isSafeInteger(input.entityId) || input.entityId <= 0) {
    throw new TypeError(
      'Operational events require a positive numeric entityId',
    );
  }

  if (!isRecord(input.payload)) {
    throw new TypeError('Operational events require an object payload');
  }

  if (input.eventId !== undefined && !UUID_PATTERN.test(input.eventId)) {
    throw new TypeError('eventId must be a UUID');
  }

  if (
    input.occurredAt !== undefined &&
    (typeof input.occurredAt !== 'string' ||
      !input.occurredAt.includes('T') ||
      Number.isNaN(Date.parse(input.occurredAt)))
  ) {
    throw new TypeError('occurredAt must be an ISO-8601 timestamp');
  }

  const hasEntityVersion = input.entityVersion !== undefined;
  const hasUpdatedAt = input.updatedAt !== undefined;
  if (hasEntityVersion === hasUpdatedAt) {
    throw new TypeError(
      'Operational events require exactly one of entityVersion or updatedAt',
    );
  }

  if (
    hasEntityVersion &&
    (!Number.isSafeInteger(input.entityVersion) || input.entityVersion < 0)
  ) {
    throw new TypeError('entityVersion must be a non-negative integer');
  }

  if (
    hasUpdatedAt &&
    (typeof input.updatedAt !== 'string' ||
      !input.updatedAt.includes('T') ||
      Number.isNaN(Date.parse(input.updatedAt)))
  ) {
    throw new TypeError('updatedAt must be an ISO-8601 timestamp');
  }
}

export function createOperationalEvent<
  TPayload extends Record<string, unknown>,
>(input: OperationalEventInput<TPayload>): OperationalEventEnvelope<TPayload> {
  assertInput(input);

  const {
    eventId = randomUUID(),
    occurredAt = new Date().toISOString(),
    ...event
  } = input;

  return {
    eventId,
    occurredAt,
    ...event,
  } as OperationalEventEnvelope<TPayload>;
}

export function isOperationalEventName(
  value: string,
): value is OperationalEventName {
  return OPERATIONAL_EVENT_NAMES.includes(value as OperationalEventName);
}
