import type { AssetQuery } from './assets.types.js';

export type AssetValidationResult<T> =
  | { success: true; data: T }
  | { success: false; errors: string[] };

type RecordValue = Record<string, unknown>;

function isRecord(value: unknown): value is RecordValue {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function queryValue(value: unknown): unknown {
  return Array.isArray(value) ? undefined : value;
}

function boundedQueryString(
  value: unknown,
  label: string,
  maxLength: number,
): { value: string | undefined; errors: string[] } {
  if (Array.isArray(value)) return { value: undefined, errors: [`${label} must be a string`] };
  const candidate = queryValue(value);
  if (candidate === undefined || candidate === '') return { value: undefined, errors: [] };
  if (typeof candidate !== 'string') {
    return { value: undefined, errors: [`${label} must be a string`] };
  }
  const normalized = candidate.trim().toUpperCase();
  if (!normalized || normalized.length > maxLength) {
    return { value: undefined, errors: [`${label} is invalid`] };
  }
  return { value: normalized, errors: [] };
}

function positiveId(value: unknown, label: string): { value: number | undefined; errors: string[] } {
  if (Array.isArray(value)) return { value: undefined, errors: [`${label} must be a positive safe integer`] };
  const candidate = queryValue(value);
  if (candidate === undefined || candidate === '') return { value: undefined, errors: [] };
  if (typeof candidate !== 'string' || !/^[1-9]\d*$/.test(candidate)) {
    return { value: undefined, errors: [`${label} must be a positive safe integer`] };
  }
  const parsed = Number(candidate);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return { value: undefined, errors: [`${label} must be a positive safe integer`] };
  }
  return { value: parsed, errors: [] };
}

function optionalBoolean(value: unknown, label: string): { value: boolean | undefined; errors: string[] } {
  if (Array.isArray(value)) return { value: undefined, errors: [`${label} must be true or false`] };
  const candidate = queryValue(value);
  if (candidate === undefined || candidate === '') return { value: undefined, errors: [] };
  if (candidate === 'true') return { value: true, errors: [] };
  if (candidate === 'false') return { value: false, errors: [] };
  return { value: undefined, errors: [`${label} must be true or false`] };
}

export function validateAssetQuery(value: unknown): AssetValidationResult<AssetQuery> {
  if (value === undefined || value === null) return { success: true, data: {} };
  if (!isRecord(value)) return { success: false, errors: ['query must be an object'] };

  const errors = Object.keys(value)
    .filter((key) => !['availableOnly', 'capabilityCode', 'statusCode', 'teamId'].includes(key))
    .map(() => 'query contains unsupported fields');
  const statusCode = boundedQueryString(value.statusCode, 'statusCode', 64);
  const capabilityCode = boundedQueryString(value.capabilityCode, 'capabilityCode', 64);
  const teamId = positiveId(value.teamId, 'teamId');
  const availableOnly = optionalBoolean(value.availableOnly, 'availableOnly');
  errors.push(...statusCode.errors, ...capabilityCode.errors, ...teamId.errors, ...availableOnly.errors);
  if (errors.length > 0) return { success: false, errors };
  return {
    success: true,
    data: {
      ...(statusCode.value ? { statusCode: statusCode.value } : {}),
      ...(capabilityCode.value ? { capabilityCode: capabilityCode.value } : {}),
      ...(teamId.value ? { teamId: teamId.value } : {}),
      ...(availableOnly.value === undefined ? {} : { availableOnly: availableOnly.value }),
    },
  };
}
