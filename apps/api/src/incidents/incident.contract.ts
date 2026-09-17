import {
  INCIDENT_LINK_TYPES,
  INCIDENT_PRIORITY_CODES,
  INCIDENT_STATUS_CODES,
  type CreateFromReportInput,
  type IncidentLinkType,
  type IncidentPriorityCode,
  type IncidentStatusCode,
  type LinkReportInput,
  type SetPriorityInput,
  type TransitionStatusInput,
} from './incident.types.js';

type RecordValue = Record<string, unknown>;

export type IncidentValidationResult<T> =
  | { success: true; data: T }
  | { success: false; errors: string[] };

function isRecord(value: unknown): value is RecordValue {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function unsupportedFields(value: RecordValue, allowed: readonly string[]): string[] {
  return Object.keys(value)
    .filter((key) => !allowed.includes(key))
    .map(() => 'body contains unsupported fields');
}

function positiveSafeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function boundedString(
  value: unknown,
  label: string,
  maxLength: number,
  required = true,
): { value: string | null; errors: string[] } {
  if (value === undefined && !required) return { value: null, errors: [] };
  if (typeof value !== 'string') {
    return { value: null, errors: [`${label} must be a string`] };
  }
  const normalized = value.trim();
  if (required && normalized.length === 0) {
    return { value: null, errors: [`${label} is required`] };
  }
  if (normalized.length > maxLength) {
    return {
      value: null,
      errors: [`${label} must be at most ${maxLength} characters`],
    };
  }
  return { value: normalized || null, errors: [] };
}

function code<T extends string>(
  value: unknown,
  label: string,
  allowed: readonly T[],
): { value: T | null; errors: string[] } {
  if (typeof value !== 'string') {
    return { value: null, errors: [`${label} must be a supported code`] };
  }
  const normalized = value.trim().toUpperCase();
  if (!allowed.includes(normalized as T)) {
    return { value: null, errors: [`${label} must be a supported code`] };
  }
  return { value: normalized as T, errors: [] };
}

export function parsePositiveIncidentId(value: string): number | null {
  if (!/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function validateCreateFromReportPayload(
  value: unknown,
): IncidentValidationResult<CreateFromReportInput> {
  if (!isRecord(value)) return { success: false, errors: ['body must be an object'] };
  const errors = unsupportedFields(value, [
    'sosReportId',
    'title',
    'summary',
    'priorityCode',
  ]);
  const sosReportId = value.sosReportId;
  if (!positiveSafeInteger(sosReportId)) {
    errors.push('sosReportId must be a positive safe integer');
  }
  const title = boundedString(value.title, 'title', 300);
  errors.push(...title.errors);
  const summary = boundedString(value.summary, 'summary', 4000, false);
  errors.push(...summary.errors);
  const priority = code(value.priorityCode, 'priorityCode', INCIDENT_PRIORITY_CODES);
  errors.push(...priority.errors);
  if (errors.length > 0) return { success: false, errors };
  return {
    success: true,
    data: {
      sosReportId: sosReportId as number,
      title: title.value as string,
      summary: summary.value,
      priorityCode: priority.value as IncidentPriorityCode,
    },
  };
}

export function validateLinkReportPayload(
  value: unknown,
): IncidentValidationResult<LinkReportInput> {
  if (!isRecord(value)) return { success: false, errors: ['body must be an object'] };
  const errors = unsupportedFields(value, ['sosReportId', 'linkType']);
  const sosReportId = value.sosReportId;
  if (!positiveSafeInteger(sosReportId)) {
    errors.push('sosReportId must be a positive safe integer');
  }
  const linkType = code(value.linkType, 'linkType', INCIDENT_LINK_TYPES);
  errors.push(...linkType.errors);
  if (errors.length > 0) return { success: false, errors };
  return {
    success: true,
    data: {
      sosReportId: sosReportId as number,
      linkType: linkType.value as IncidentLinkType,
    },
  };
}

export function validatePriorityPayload(
  value: unknown,
): IncidentValidationResult<SetPriorityInput> {
  if (!isRecord(value)) return { success: false, errors: ['body must be an object'] };
  const errors = unsupportedFields(value, ['priorityCode']);
  const priority = code(value.priorityCode, 'priorityCode', INCIDENT_PRIORITY_CODES);
  errors.push(...priority.errors);
  if (errors.length > 0) return { success: false, errors };
  return {
    success: true,
    data: { priorityCode: priority.value as IncidentPriorityCode },
  };
}

export function validateStatusPayload(
  value: unknown,
): IncidentValidationResult<TransitionStatusInput> {
  if (!isRecord(value)) return { success: false, errors: ['body must be an object'] };
  const errors = unsupportedFields(value, ['statusCode', 'changeReason']);
  const status = code(value.statusCode, 'statusCode', INCIDENT_STATUS_CODES);
  errors.push(...status.errors);
  const reason = boundedString(value.changeReason, 'changeReason', 1000, false);
  errors.push(...reason.errors);
  if (errors.length > 0) return { success: false, errors };
  return {
    success: true,
    data: {
      statusCode: status.value as IncidentStatusCode,
      changeReason: reason.value,
    },
  };
}
