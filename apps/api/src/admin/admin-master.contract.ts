import type { AdminValidationResult } from './admin.contract.js';

export const ADMIN_RESPONDER_STATUSES = ['AVAILABLE', 'OFF_DUTY'] as const;
export type AdminResponderStatus = (typeof ADMIN_RESPONDER_STATUSES)[number];

export const ADMIN_HOLDER_TYPES = ['TEAM', 'EVACUATION_CENTER'] as const;
export type AdminHolderType = (typeof ADMIN_HOLDER_TYPES)[number];

export const CAPABILITY_CODE_PATTERN = /^[A-Z][A-Z0-9_]{1,63}$/;
const RECORD_CODE_PATTERN = /^[A-Z0-9][A-Z0-9._-]{1,127}$/;

export interface CreateResponderInput {
  responderCode: string;
  displayName: string;
  teamId: number | null;
  statusCode: AdminResponderStatus;
  contactNumber: string | null;
}

export interface UpdateResponderInput {
  displayName?: string;
  teamId?: number | null;
  statusCode?: AdminResponderStatus;
  contactNumber?: string | null;
}

export interface AssignCapabilityInput {
  proficiencyLevel: number | null;
  certifiedAt: string | null;
  expiresAt: string | null;
}

export interface CreateHoldingInput {
  resourceId: number;
  holderType: AdminHolderType;
  holderId: number;
}

type RecordValue = Record<string, unknown>;

function isRecord(value: unknown): value is RecordValue {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function has(value: RecordValue, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function unsupported(value: RecordValue, allowed: readonly string[]): string[] {
  return Object.keys(value)
    .filter((key) => !allowed.includes(key))
    .map((key) => `unsupported field: ${key}`);
}

function text(value: unknown, label: string, max: number, errors: string[]): string | undefined {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    errors.push(`${label} is required (1-${max} characters)`);
    return undefined;
  }
  return value.trim();
}

function nullableText(value: unknown, label: string, max: number, errors: string[]): string | null | undefined {
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || value.trim().length > max) {
    errors.push(`${label} must be at most ${max} characters`);
    return undefined;
  }
  return value.trim() || null;
}

function positiveId(value: unknown, label: string, errors: string[]): number | undefined {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) {
    errors.push(`${label} must be a positive integer`);
    return undefined;
  }
  return value;
}

function nullableId(value: unknown, label: string, errors: string[]): number | null | undefined {
  if (value === null) return null;
  return positiveId(value, label, errors);
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], label: string, errors: string[]): T | undefined {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    errors.push(`${label} must be one of ${allowed.join(', ')}`);
    return undefined;
  }
  return value as T;
}

function isoDate(value: unknown, label: string, errors: string[]): string | null | undefined {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    errors.push(`${label} must be an ISO date`);
    return undefined;
  }
  return new Date(value).toISOString();
}

function result<T>(errors: string[], data: T): AdminValidationResult<T> {
  return errors.length > 0 ? { success: false, errors } : { success: true, data };
}

export function validateCreateResponderPayload(value: unknown): AdminValidationResult<CreateResponderInput> {
  if (!isRecord(value)) return { success: false, errors: ['body must be an object'] };
  const errors = unsupported(value, ['responderCode', 'displayName', 'teamId', 'statusCode', 'contactNumber']);
  const code = text(value.responderCode, 'responderCode', 128, errors)?.toUpperCase();
  if (code && !RECORD_CODE_PATTERN.test(code)) {
    errors.push('responderCode may contain only letters, digits, dot, dash and underscore');
  }
  const displayName = text(value.displayName, 'displayName', 200, errors);
  const teamId = has(value, 'teamId') ? nullableId(value.teamId, 'teamId', errors) : null;
  const statusCode = has(value, 'statusCode')
    ? oneOf(value.statusCode, ADMIN_RESPONDER_STATUSES, 'statusCode', errors)
    : 'AVAILABLE';
  const contactNumber = has(value, 'contactNumber')
    ? nullableText(value.contactNumber, 'contactNumber', 64, errors)
    : null;
  return result(errors, {
    responderCode: code as string,
    displayName: displayName as string,
    teamId: teamId ?? null,
    statusCode: statusCode as AdminResponderStatus,
    contactNumber: contactNumber ?? null,
  });
}

export function validateUpdateResponderPayload(value: unknown): AdminValidationResult<UpdateResponderInput> {
  if (!isRecord(value)) return { success: false, errors: ['body must be an object'] };
  const errors = unsupported(value, ['displayName', 'teamId', 'statusCode', 'contactNumber']);
  const data: UpdateResponderInput = {};
  if (has(value, 'displayName')) data.displayName = text(value.displayName, 'displayName', 200, errors);
  if (has(value, 'teamId')) data.teamId = nullableId(value.teamId, 'teamId', errors);
  if (has(value, 'statusCode')) {
    data.statusCode = oneOf(value.statusCode, ADMIN_RESPONDER_STATUSES, 'statusCode', errors);
  }
  if (has(value, 'contactNumber')) {
    data.contactNumber = nullableText(value.contactNumber, 'contactNumber', 64, errors);
  }
  if (Object.keys(data).length === 0 && errors.length === 0) {
    errors.push('at least one responder field must be provided');
  }
  return result(errors, data);
}

export function validateAssignCapabilityPayload(value: unknown): AdminValidationResult<AssignCapabilityInput> {
  const body = value ?? {};
  if (!isRecord(body)) return { success: false, errors: ['body must be an object'] };
  const errors = unsupported(body, ['proficiencyLevel', 'certifiedAt', 'expiresAt']);
  let proficiencyLevel: number | null = null;
  if (body.proficiencyLevel !== undefined && body.proficiencyLevel !== null) {
    if (
      typeof body.proficiencyLevel !== 'number' ||
      !Number.isInteger(body.proficiencyLevel) ||
      body.proficiencyLevel < 1 ||
      body.proficiencyLevel > 5
    ) {
      errors.push('proficiencyLevel must be an integer from 1 to 5');
    } else {
      proficiencyLevel = body.proficiencyLevel;
    }
  }
  const certifiedAt = isoDate(body.certifiedAt, 'certifiedAt', errors);
  const expiresAt = isoDate(body.expiresAt, 'expiresAt', errors);
  if (certifiedAt && expiresAt && Date.parse(expiresAt) < Date.parse(certifiedAt)) {
    errors.push('expiresAt must be on or after certifiedAt');
  }
  return result(errors, {
    proficiencyLevel,
    certifiedAt: certifiedAt ?? null,
    expiresAt: expiresAt ?? null,
  });
}

export function validateCreateHoldingPayload(value: unknown): AdminValidationResult<CreateHoldingInput> {
  if (!isRecord(value)) return { success: false, errors: ['body must be an object'] };
  const errors = unsupported(value, ['resourceId', 'holderType', 'holderId']);
  const resourceId = positiveId(value.resourceId, 'resourceId', errors);
  const holderType = oneOf(value.holderType, ADMIN_HOLDER_TYPES, 'holderType', errors);
  const holderId = positiveId(value.holderId, 'holderId', errors);
  return result(errors, {
    resourceId: resourceId as number,
    holderType: holderType as AdminHolderType,
    holderId: holderId as number,
  });
}

export function parseCapabilityCode(value: string): string | null {
  const normalized = value.trim().toUpperCase();
  return CAPABILITY_CODE_PATTERN.test(normalized) ? normalized : null;
}
