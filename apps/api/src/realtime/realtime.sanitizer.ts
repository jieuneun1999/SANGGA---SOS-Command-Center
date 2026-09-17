import type { OperationalEventEnvelope } from './realtime.contract.js';

const SENSITIVE_KEY_PARTS = [
  'password',
  'token',
  'jwt',
  'secret',
  'credential',
  'authorization',
  'connectionstring',
  'databaseurl',
  'privatekey',
] as const;

const MAX_SANITIZATION_DEPTH = 16;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSensitiveKey(key: string): boolean {
  const normalized = key.replace(/[^a-z0-9]/gi, '').toLowerCase();
  return SENSITIVE_KEY_PARTS.some((part) => normalized.includes(part));
}

function sanitizeValue(
  value: unknown,
  seen: WeakSet<object>,
  depth: number,
): unknown {
  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'boolean'
  ) {
    return value;
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? undefined : value.toISOString();
  }

  if (depth >= MAX_SANITIZATION_DEPTH || typeof value !== 'object') {
    return undefined;
  }

  if (seen.has(value)) {
    return undefined;
  }
  seen.add(value);

  if (Array.isArray(value)) {
    const sanitizedArray = value
      .map((item) => sanitizeValue(item, seen, depth + 1))
      .filter(
        (item): item is Exclude<typeof item, undefined> => item !== undefined,
      );
    seen.delete(value);
    return sanitizedArray;
  }

  const record = value as Record<string, unknown>;
  const sanitized: Record<string, unknown> = {};
  for (const key of Object.keys(record)) {
    if (
      isSensitiveKey(key) ||
      key === '__proto__' ||
      key === 'constructor' ||
      key === 'prototype' ||
      key === 'toJSON'
    ) {
      continue;
    }

    let child: unknown;
    try {
      child = record[key];
    } catch {
      continue;
    }

    const sanitizedChild = sanitizeValue(child, seen, depth + 1);
    if (sanitizedChild !== undefined) {
      sanitized[key] = sanitizedChild;
    }
  }

  seen.delete(value);
  return sanitized;
}

export function sanitizeRealtimePayload(
  payload: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const sanitized = sanitizeValue(payload, new WeakSet<object>(), 0);
  return isRecord(sanitized) ? sanitized : {};
}

export function sanitizeOperationalEvent(
  event: OperationalEventEnvelope,
): OperationalEventEnvelope {
  return {
    ...event,
    payload: sanitizeRealtimePayload(event.payload),
  };
}
