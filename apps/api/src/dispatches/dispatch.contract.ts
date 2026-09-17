import { createHash } from 'node:crypto';

import type {
  ApproveDispatchInput,
  CancelDispatchInput,
  CreateDispatchRecommendationInput,
  DispatchResourceRequest,
} from './dispatch.types.js';

export type DispatchValidationResult<T> =
  { success: true; data: T } | { success: false; errors: string[] };

type RecordValue = Record<string, unknown>;

const IDEMPOTENCY_KEY_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_RESOURCE_REQUESTS = 100;

function isRecord(value: unknown): value is RecordValue {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function unsupportedFields(
  value: RecordValue,
  allowed: readonly string[],
): string[] {
  return Object.keys(value)
    .filter((key) => !allowed.includes(key))
    .map(() => 'body contains unsupported fields');
}

function positiveSafeInteger(
  value: unknown,
  label: string,
): { value: number | null; errors: string[] } {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) {
    return {
      value: null,
      errors: [`${label} must be a positive safe integer`],
    };
  }
  return { value, errors: [] };
}

function nullablePositiveSafeInteger(
  value: unknown,
  label: string,
): { value: number | null; errors: string[] } {
  if (value === undefined || value === null) return { value: null, errors: [] };
  return positiveSafeInteger(value, label);
}

function positiveQuantity(value: unknown): {
  scaled: number | null;
  errors: string[];
} {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value <= 0 ||
    value > 1_000_000_000
  ) {
    return {
      scaled: null,
      errors: ['quantity must be a positive number with at most 2 decimals'],
    };
  }
  const scaled = Math.round(value * 100);
  if (!Number.isSafeInteger(scaled) || Math.abs(value * 100 - scaled) > 1e-8) {
    return {
      scaled: null,
      errors: ['quantity must be a positive number with at most 2 decimals'],
    };
  }
  return { scaled, errors: [] };
}

function normalizeResourceRequests(
  value: unknown,
  errors: string[],
): DispatchResourceRequest[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    errors.push('resourceRequests must be an array');
    return [];
  }
  if (value.length > MAX_RESOURCE_REQUESTS)
    errors.push('resourceRequests contains too many entries');

  const requests = new Map<number, number>();
  for (const entry of value.slice(0, MAX_RESOURCE_REQUESTS)) {
    if (!isRecord(entry)) {
      errors.push('resourceRequests entries must be objects');
      continue;
    }
    errors.push(...unsupportedFields(entry, ['inventoryId', 'quantity']));
    const inventoryId = positiveSafeInteger(entry.inventoryId, 'inventoryId');
    const quantity = positiveQuantity(entry.quantity);
    errors.push(...inventoryId.errors, ...quantity.errors);
    if (inventoryId.value === null || quantity.scaled === null) continue;

    if (requests.has(inventoryId.value)) {
      errors.push('resourceRequests contains duplicate inventoryId values');
      continue;
    }
    if (
      !Number.isSafeInteger(quantity.scaled) ||
      quantity.scaled > 100_000_000_000
    ) {
      errors.push('quantity must not exceed 1,000,000,000 after normalization');
      continue;
    }
    requests.set(inventoryId.value, quantity.scaled);
  }

  return [...requests.entries()]
    .sort(([left], [right]) => left - right)
    .map(([inventoryId, scaled]) => ({ inventoryId, quantity: scaled / 100 }));
}

export function normalizeIdempotencyKey(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  return IDEMPOTENCY_KEY_PATTERN.test(normalized) ? normalized : null;
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((entry) => canonicalize(entry));
  if (!isRecord(value)) return value;
  return Object.keys(value)
    .sort()
    .reduce<Record<string, unknown>>((result, key) => {
      result[key] = canonicalize(value[key]);
      return result;
    }, {});
}

function canonicalizeDispatchPayload(value: unknown): unknown {
  const canonical = canonicalize(value);
  if (!isRecord(canonical) || !Array.isArray(canonical.resourceRequests)) {
    return canonical;
  }

  const requests = canonical.resourceRequests
    .map((request, index) => ({ request, index }))
    .sort((left, right) => {
      const leftId = isRecord(left.request)
        ? left.request.inventoryId
        : undefined;
      const rightId = isRecord(right.request)
        ? right.request.inventoryId
        : undefined;
      if (typeof leftId === 'number' && typeof rightId === 'number') {
        return leftId - rightId || left.index - right.index;
      }
      const leftJson = JSON.stringify(left.request) ?? '';
      const rightJson = JSON.stringify(right.request) ?? '';
      return leftJson.localeCompare(rightJson) || left.index - right.index;
    })
    .map(({ request }) => request);

  return { ...canonical, resourceRequests: requests };
}

export function canonicalDispatchCommandFingerprint(
  commandType: string,
  entityId: number | null,
  payload: unknown,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify(
        canonicalize({
          commandType,
          entityId,
          payload: canonicalizeDispatchPayload(payload),
        }),
      ),
    )
    .digest('hex');
}

export function parsePositiveDispatchId(value: string): number | null {
  if (!/^[1-9]\d*$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

export function validateCreateDispatchPayload(
  value: unknown,
): DispatchValidationResult<CreateDispatchRecommendationInput> {
  if (!isRecord(value))
    return { success: false, errors: ['body must be an object'] };
  const errors = unsupportedFields(value, [
    'incidentId',
    'teamId',
    'responderId',
    'vehicleId',
    'resourceRequests',
  ]);
  const incidentId = positiveSafeInteger(value.incidentId, 'incidentId');
  const teamId = positiveSafeInteger(value.teamId, 'teamId');
  const responderId = nullablePositiveSafeInteger(
    value.responderId,
    'responderId',
  );
  const vehicleId = nullablePositiveSafeInteger(value.vehicleId, 'vehicleId');
  const resourceRequests = normalizeResourceRequests(
    value.resourceRequests,
    errors,
  );
  errors.push(
    ...incidentId.errors,
    ...teamId.errors,
    ...responderId.errors,
    ...vehicleId.errors,
  );

  if (errors.length > 0) return { success: false, errors };
  return {
    success: true,
    data: {
      incidentId: incidentId.value as number,
      teamId: teamId.value as number,
      responderId: responderId.value,
      vehicleId: vehicleId.value,
      resourceRequests,
    },
  };
}

export function validateApproveDispatchPayload(
  value: unknown,
): DispatchValidationResult<ApproveDispatchInput> {
  if (value === undefined)
    return { success: true, data: { resourceRequests: [] } };
  if (!isRecord(value))
    return { success: false, errors: ['body must be an object'] };
  const errors = unsupportedFields(value, ['resourceRequests']);
  const resourceRequests = normalizeResourceRequests(
    value.resourceRequests,
    errors,
  );
  return errors.length > 0
    ? { success: false, errors }
    : { success: true, data: { resourceRequests } };
}

export function validateLifecycleCommandPayload(
  value: unknown,
): DispatchValidationResult<Record<string, never>> {
  if (value === undefined) return { success: true, data: {} };
  if (!isRecord(value))
    return { success: false, errors: ['body must be an object'] };
  const errors = unsupportedFields(value, []);
  return errors.length > 0
    ? { success: false, errors }
    : { success: true, data: {} };
}

export function validateCancelDispatchPayload(
  value: unknown,
): DispatchValidationResult<CancelDispatchInput> {
  if (!isRecord(value))
    return { success: false, errors: ['body must be an object'] };
  const errors = unsupportedFields(value, ['reason']);
  const reason = value.reason;
  if (typeof reason !== 'string') {
    errors.push('reason must be a string');
  } else {
    const normalized = reason.trim();
    if (!normalized) errors.push('reason is required');
    if (normalized.length > 1000)
      errors.push('reason must be at most 1000 characters');
    if (errors.length === 0)
      return { success: true, data: { reason: normalized } };
  }
  return { success: false, errors };
}
