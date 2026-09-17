import type {
  GeoPointQuery,
  IncidentCandidateQuery,
  NearbyIncidentsQuery,
  NearbyReportsQuery,
} from './spatial.types.js';

export type SpatialValidationResult<T> =
  { success: true; data: T } | { success: false; errors: string[] };

type InputRecord = Record<string, unknown>;

function isRecord(value: unknown): value is InputRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function unsupported(value: InputRecord, allowed: readonly string[]): string[] {
  return Object.keys(value)
    .filter((key) => !allowed.includes(key))
    .map((key) => `${key} is not supported`);
}

function finiteNumber(
  value: unknown,
  label: string,
  minimum: number,
  maximum: number,
): { value: number | null; errors: string[] } {
  if (
    Array.isArray(value) ||
    typeof value !== 'string' ||
    value.trim() === ''
  ) {
    return { value: null, errors: [`${label} must be a number`] };
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < minimum || parsed > maximum) {
    return {
      value: null,
      errors: [`${label} must be between ${minimum} and ${maximum}`],
    };
  }
  return { value: parsed, errors: [] };
}

function positiveInteger(
  value: unknown,
  label: string,
  maximum: number,
  fallback?: number,
): { value: number | null; errors: string[] } {
  if ((value === undefined || value === '') && fallback !== undefined) {
    return { value: fallback, errors: [] };
  }
  if (
    Array.isArray(value) ||
    typeof value !== 'string' ||
    !/^[1-9]\d*$/.test(value)
  ) {
    return { value: null, errors: [`${label} must be a positive integer`] };
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed > maximum) {
    return { value: null, errors: [`${label} must be at most ${maximum}`] };
  }
  return { value: parsed, errors: [] };
}

function optionalCode(
  value: unknown,
  label: string,
): { value: string | undefined; errors: string[] } {
  if (value === undefined || value === '')
    return { value: undefined, errors: [] };
  if (Array.isArray(value) || typeof value !== 'string') {
    return { value: undefined, errors: [`${label} must be a string`] };
  }
  const normalized = value.trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9_]{0,63}$/.test(normalized)) {
    return { value: undefined, errors: [`${label} is invalid`] };
  }
  return { value: normalized, errors: [] };
}

function basePoint(
  value: unknown,
  allowed: readonly string[],
): {
  record: InputRecord | null;
  point: GeoPointQuery | null;
  errors: string[];
} {
  if (!isRecord(value))
    return { record: null, point: null, errors: ['query must be an object'] };
  const errors = unsupported(value, allowed);
  const latitude = finiteNumber(value.lat, 'lat', -90, 90);
  const longitude = finiteNumber(value.lng, 'lng', -180, 180);
  errors.push(...latitude.errors, ...longitude.errors);
  return {
    record: value,
    point:
      latitude.value === null || longitude.value === null
        ? null
        : { latitude: latitude.value, longitude: longitude.value },
    errors,
  };
}

export function validateResolveBarangayQuery(
  value: unknown,
): SpatialValidationResult<GeoPointQuery> {
  const parsed = basePoint(value, ['lat', 'lng']);
  return parsed.errors.length > 0 || !parsed.point
    ? { success: false, errors: parsed.errors }
    : { success: true, data: parsed.point };
}

export function validateNearbyReportsQuery(
  value: unknown,
): SpatialValidationResult<NearbyReportsQuery> {
  const parsed = basePoint(value, [
    'lat',
    'lng',
    'radiusMeters',
    'minutes',
    'emergencyType',
  ]);
  if (!parsed.record) return { success: false, errors: parsed.errors };
  const radius = finiteNumber(
    parsed.record.radiusMeters,
    'radiusMeters',
    1,
    100_000,
  );
  const minutes =
    parsed.record.minutes === undefined || parsed.record.minutes === ''
      ? { value: null, errors: [] as string[] }
      : positiveInteger(parsed.record.minutes, 'minutes', 10_080);
  const emergencyType = optionalCode(
    parsed.record.emergencyType,
    'emergencyType',
  );
  parsed.errors.push(
    ...radius.errors,
    ...minutes.errors,
    ...emergencyType.errors,
  );
  if (parsed.errors.length > 0 || !parsed.point || radius.value === null) {
    return { success: false, errors: parsed.errors };
  }
  return {
    success: true,
    data: {
      ...parsed.point,
      radiusMeters: radius.value,
      ...(minutes.value === null ? {} : { minutes: minutes.value }),
      ...(emergencyType.value ? { emergencyType: emergencyType.value } : {}),
    },
  };
}

export function validateNearbyIncidentsQuery(
  value: unknown,
): SpatialValidationResult<NearbyIncidentsQuery> {
  const parsed = basePoint(value, ['lat', 'lng', 'radiusMeters']);
  if (!parsed.record) return { success: false, errors: parsed.errors };
  const radius = finiteNumber(
    parsed.record.radiusMeters,
    'radiusMeters',
    1,
    100_000,
  );
  parsed.errors.push(...radius.errors);
  return parsed.errors.length > 0 || !parsed.point || radius.value === null
    ? { success: false, errors: parsed.errors }
    : { success: true, data: { ...parsed.point, radiusMeters: radius.value } };
}

function validateCandidates(
  value: unknown,
  allowed: readonly string[],
): SpatialValidationResult<IncidentCandidateQuery> {
  if (!isRecord(value))
    return { success: false, errors: ['query must be an object'] };
  const errors = unsupported(value, allowed);
  const incidentId = positiveInteger(
    value.incidentId,
    'incidentId',
    Number.MAX_SAFE_INTEGER,
  );
  const limit = positiveInteger(value.limit, 'limit', 50, 10);
  const capabilityCode = allowed.includes('capabilityCode')
    ? optionalCode(value.capabilityCode, 'capabilityCode')
    : { value: undefined, errors: [] as string[] };
  const requiredCapacity = allowed.includes('requiredCapacity')
    ? value.requiredCapacity === undefined || value.requiredCapacity === ''
      ? { value: null, errors: [] as string[] }
      : positiveInteger(value.requiredCapacity, 'requiredCapacity', 999_999_999)
    : { value: null, errors: [] as string[] };
  errors.push(
    ...incidentId.errors,
    ...limit.errors,
    ...capabilityCode.errors,
    ...requiredCapacity.errors,
  );
  if (errors.length > 0 || incidentId.value === null || limit.value === null) {
    return { success: false, errors };
  }
  return {
    success: true,
    data: {
      incidentId: incidentId.value,
      limit: limit.value,
      ...(capabilityCode.value ? { capabilityCode: capabilityCode.value } : {}),
      ...(requiredCapacity.value === null
        ? {}
        : { requiredCapacity: requiredCapacity.value }),
    },
  };
}

export function validateIncidentCandidatesQuery(
  value: unknown,
): SpatialValidationResult<IncidentCandidateQuery> {
  return validateCandidates(value, [
    'incidentId',
    'capabilityCode',
    'limit',
    'requiredCapacity',
  ]);
}

export function validateTeamCandidatesQuery(
  value: unknown,
): SpatialValidationResult<IncidentCandidateQuery> {
  return validateCandidates(value, ['incidentId', 'capabilityCode', 'limit']);
}

export function validateHospitalCandidatesQuery(
  value: unknown,
): SpatialValidationResult<IncidentCandidateQuery> {
  return validateCandidates(value, ['incidentId', 'limit']);
}

export function validateEvacuationCandidatesQuery(
  value: unknown,
): SpatialValidationResult<IncidentCandidateQuery> {
  return validateCandidates(value, ['incidentId', 'requiredCapacity', 'limit']);
}
