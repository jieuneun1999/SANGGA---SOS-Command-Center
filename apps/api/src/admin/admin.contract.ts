import {
  ADMIN_AUDIT_ENTITY_TYPES,
  ADMIN_RESOURCE_CATEGORIES,
  ADMIN_STAFF_ROLES,
  ADMIN_STAFF_STATUSES,
  ADMIN_TEAM_STATUSES,
  ADMIN_VEHICLE_STATUSES,
  type AdminAuditEntityType,
  type AdminAuditQuery,
  type AdminResourceCategory,
  type AdminStaffRole,
  type AdminStaffStatus,
  type AdminTeamStatus,
  type AdminVehicleStatus,
  type CreateResourceInput,
  type CreateStaffInput,
  type CreateTeamInput,
  type CreateVehicleInput,
  type ResetStaffPasswordInput,
  type StaffListQuery,
  type UpdateResourceInput,
  type UpdateStaffInput,
  type UpdateTeamInput,
  type UpdateVehicleInput,
} from './admin.types.js';

export type AdminValidationResult<T> =
  | { success: true; data: T }
  | { success: false; errors: string[] };

type RecordValue = Record<string, unknown>;

const USERNAME_PATTERN = /^[A-Za-z0-9._@-]{3,128}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isRecord(value: unknown): value is RecordValue {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOwn(value: RecordValue, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function unsupportedFields(
  value: RecordValue,
  allowed: readonly string[],
): string[] {
  return Object.keys(value)
    .filter((key) => !allowed.includes(key))
    .map((key) => `unsupported field: ${key}`);
}

function requiredTrimmedString(
  value: unknown,
  label: string,
  maxLength: number,
): { value: string | null; errors: string[] } {
  if (typeof value !== 'string') {
    return { value: null, errors: [`${label} must be a string`] };
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) {
    return { value: null, errors: [`${label} is invalid`] };
  }
  return { value: trimmed, errors: [] };
}

function optionalNullableTrimmedString(
  record: RecordValue,
  key: string,
  maxLength: number,
): { present: boolean; value: string | null | undefined; errors: string[] } {
  if (!hasOwn(record, key)) {
    return { present: false, value: undefined, errors: [] };
  }
  const raw = record[key];
  if (raw === null) {
    return { present: true, value: null, errors: [] };
  }
  if (typeof raw !== 'string') {
    return { present: true, value: undefined, errors: [`${key} must be a string or null`] };
  }
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > maxLength) {
    return { present: true, value: undefined, errors: [`${key} is invalid`] };
  }
  return { present: true, value: trimmed, errors: [] };
}

function optionalEmail(
  record: RecordValue,
): { present: boolean; value: string | null | undefined; errors: string[] } {
  const parsed = optionalNullableTrimmedString(record, 'email', 320);
  if (!parsed.present || parsed.errors.length > 0 || parsed.value === null) {
    return parsed;
  }
  const normalized = (parsed.value as string).toLowerCase();
  if (!EMAIL_PATTERN.test(normalized)) {
    return { present: true, value: undefined, errors: ['email is invalid'] };
  }
  return { present: true, value: normalized, errors: [] };
}

function optionalEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  label: string,
): { value: T | undefined; errors: string[] } {
  if (value === undefined) return { value: undefined, errors: [] };
  if (typeof value !== 'string') {
    return { value: undefined, errors: [`${label} must be a string`] };
  }
  const normalized = value.trim().toUpperCase();
  if (!allowed.includes(normalized as T)) {
    return { value: undefined, errors: [`${label} is invalid`] };
  }
  return { value: normalized as T, errors: [] };
}

function parseCoordinatePair(
  record: RecordValue,
  latKey: string,
  lngKey: string,
): {
  present: boolean;
  latitude?: number | null;
  longitude?: number | null;
  errors: string[];
} {
  const hasLat = hasOwn(record, latKey);
  const hasLng = hasOwn(record, lngKey);
  if (!hasLat && !hasLng) {
    return { present: false, errors: [] };
  }
  if (hasLat !== hasLng) {
    return {
      present: true,
      errors: [`${latKey} and ${lngKey} must be supplied together`],
    };
  }
  const lat = record[latKey];
  const lng = record[lngKey];
  if (lat === null && lng === null) {
    return { present: true, latitude: null, longitude: null, errors: [] };
  }
  const errors: string[] = [];
  if (typeof lat !== 'number' || !Number.isFinite(lat) || lat < -90 || lat > 90) {
    errors.push(`${latKey} must be between -90 and 90`);
  }
  if (typeof lng !== 'number' || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    errors.push(`${lngKey} must be between -180 and 180`);
  }
  if (errors.length > 0) {
    return { present: true, errors };
  }
  return {
    present: true,
    latitude: lat as number,
    longitude: lng as number,
    errors: [],
  };
}

function validPassword(value: unknown, label = 'password'): { value: string | null; errors: string[] } {
  if (typeof value !== 'string' || value.length < 8 || value.length > 1024) {
    return {
      value: null,
      errors: [`${label} must be between 8 and 1024 characters`],
    };
  }
  return { value, errors: [] };
}

function validNonNegativeDecimal(
  value: unknown,
  label: string,
): { value: number | undefined; errors: string[] } {
  if (value === undefined) return { value: undefined, errors: [] };
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 1_000_000_000 ||
    Math.round(value * 100) !== value * 100
  ) {
    return {
      value: undefined,
      errors: [`${label} must be a non-negative number with at most 2 decimals`],
    };
  }
  return { value, errors: [] };
}

export function parsePositiveAdminId(value: string): number | null {
  if (!/^[1-9]\d*$/.test(value)) {
    return null;
  }
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

export function validateStaffQuery(
  value: unknown,
): AdminValidationResult<StaffListQuery> {
  if (value === undefined || value === null) return { success: true, data: {} };
  if (!isRecord(value)) return { success: false, errors: ['query must be an object'] };
  const errors = unsupportedFields(value, ['search', 'role', 'status']);

  let search: string | undefined;
  if (value.search !== undefined && value.search !== '') {
    if (typeof value.search !== 'string' || value.search.trim().length > 128) {
      errors.push('search is invalid');
    } else {
      search = value.search.trim();
    }
  }

  const role =
    value.role === ''
      ? { value: undefined, errors: [] }
      : optionalEnum<AdminStaffRole>(value.role, ADMIN_STAFF_ROLES, 'role');
  const status =
    value.status === ''
      ? { value: undefined, errors: [] }
      : optionalEnum<AdminStaffStatus>(
          value.status,
          ADMIN_STAFF_STATUSES,
          'status',
        );
  errors.push(...role.errors, ...status.errors);

  if (errors.length > 0) return { success: false, errors };
  return {
    success: true,
    data: {
      ...(search !== undefined ? { search } : {}),
      ...(role.value !== undefined ? { role: role.value } : {}),
      ...(status.value !== undefined ? { status: status.value } : {}),
    },
  };
}

export function validateCreateStaffPayload(
  value: unknown,
): AdminValidationResult<CreateStaffInput> {
  if (!isRecord(value)) return { success: false, errors: ['body must be an object'] };
  const errors = unsupportedFields(value, [
    'username',
    'password',
    'roleCode',
    'displayName',
    'email',
    'statusCode',
  ]);

  const username = requiredTrimmedString(value.username, 'username', 128);
  if (username.value && !USERNAME_PATTERN.test(username.value)) {
    username.errors.push('username contains unsupported characters or length');
  }
  const password = validPassword(value.password);
  const role = optionalEnum<AdminStaffRole>(
    value.roleCode,
    ADMIN_STAFF_ROLES,
    'roleCode',
  );
  if (role.value === undefined && role.errors.length === 0) {
    role.errors.push('roleCode is required');
  }
  const displayName = optionalNullableTrimmedString(value, 'displayName', 200);
  const email = optionalEmail(value);
  const status = optionalEnum<AdminStaffStatus>(
    value.statusCode,
    ADMIN_STAFF_STATUSES,
    'statusCode',
  );

  errors.push(
    ...username.errors,
    ...password.errors,
    ...role.errors,
    ...displayName.errors,
    ...email.errors,
    ...status.errors,
  );
  if (errors.length > 0) return { success: false, errors };

  return {
    success: true,
    data: {
      username: username.value as string,
      password: password.value as string,
      roleCode: role.value as AdminStaffRole,
      ...(displayName.present ? { displayName: displayName.value } : {}),
      ...(email.present ? { email: email.value } : {}),
      ...(status.value !== undefined ? { statusCode: status.value } : {}),
    },
  };
}

export function validateUpdateStaffPayload(
  value: unknown,
): AdminValidationResult<UpdateStaffInput> {
  if (!isRecord(value)) return { success: false, errors: ['body must be an object'] };
  const errors = unsupportedFields(value, [
    'displayName',
    'email',
    'roleCode',
    'statusCode',
  ]);

  const displayName = optionalNullableTrimmedString(value, 'displayName', 200);
  const email = optionalEmail(value);
  const role = optionalEnum<AdminStaffRole>(
    value.roleCode,
    ADMIN_STAFF_ROLES,
    'roleCode',
  );
  const status = optionalEnum<AdminStaffStatus>(
    value.statusCode,
    ADMIN_STAFF_STATUSES,
    'statusCode',
  );

  if (
    !displayName.present &&
    !email.present &&
    !hasOwn(value, 'roleCode') &&
    !hasOwn(value, 'statusCode')
  ) {
    errors.push('at least one staff field must be provided');
  }

  errors.push(
    ...displayName.errors,
    ...email.errors,
    ...role.errors,
    ...status.errors,
  );
  if (errors.length > 0) return { success: false, errors };

  return {
    success: true,
    data: {
      ...(displayName.present ? { displayName: displayName.value } : {}),
      ...(email.present ? { email: email.value } : {}),
      ...(role.value !== undefined ? { roleCode: role.value } : {}),
      ...(status.value !== undefined ? { statusCode: status.value } : {}),
    },
  };
}

export function validateResetPasswordPayload(
  value: unknown,
): AdminValidationResult<ResetStaffPasswordInput> {
  if (!isRecord(value)) return { success: false, errors: ['body must be an object'] };
  const errors = unsupportedFields(value, ['password', 'newPassword']);
  const hasPassword = hasOwn(value, 'password');
  const hasNewPassword = hasOwn(value, 'newPassword');
  if (hasPassword === hasNewPassword) {
    errors.push('provide either password or newPassword');
    return { success: false, errors };
  }
  const raw = hasPassword ? value.password : value.newPassword;
  const parsed = validPassword(raw, hasPassword ? 'password' : 'newPassword');
  errors.push(...parsed.errors);
  if (errors.length > 0) return { success: false, errors };
  return { success: true, data: { password: parsed.value as string } };
}

export function validateAuditQuery(
  value: unknown,
): AdminValidationResult<AdminAuditQuery> {
  if (value === undefined || value === null) return { success: true, data: {} };
  if (!isRecord(value)) return { success: false, errors: ['query must be an object'] };
  const errors = unsupportedFields(value, ['entityType', 'actionType', 'limit']);

  const entityType =
    value.entityType === ''
      ? { value: undefined, errors: [] }
      : optionalEnum<AdminAuditEntityType>(
          value.entityType,
          ADMIN_AUDIT_ENTITY_TYPES,
          'entityType',
        );

  let actionType: string | undefined;
  if (value.actionType !== undefined && value.actionType !== '') {
    if (
      typeof value.actionType !== 'string' ||
      !value.actionType.trim() ||
      value.actionType.trim().length > 64
    ) {
      errors.push('actionType is invalid');
    } else {
      actionType = value.actionType.trim().toUpperCase();
    }
  }

  let limit: number | undefined;
  if (value.limit !== undefined && value.limit !== '') {
    const rawLimit =
      typeof value.limit === 'string' ? Number(value.limit) : value.limit;
    if (
      typeof rawLimit !== 'number' ||
      !Number.isSafeInteger(rawLimit) ||
      rawLimit < 1 ||
      rawLimit > 200
    ) {
      errors.push('limit must be an integer between 1 and 200');
    } else {
      limit = rawLimit;
    }
  }

  errors.push(...entityType.errors);
  if (errors.length > 0) return { success: false, errors };

  return {
    success: true,
    data: {
      ...(entityType.value !== undefined ? { entityType: entityType.value } : {}),
      ...(actionType !== undefined ? { actionType } : {}),
      ...(limit !== undefined ? { limit } : {}),
    },
  };
}

export function validateCreateTeamPayload(
  value: unknown,
): AdminValidationResult<CreateTeamInput> {
  if (!isRecord(value)) return { success: false, errors: ['body must be an object'] };
  const errors = unsupportedFields(value, [
    'teamCode',
    'teamName',
    'statusCode',
    'baseLatitude',
    'baseLongitude',
  ]);
  const teamCode = requiredTrimmedString(value.teamCode, 'teamCode', 128);
  const teamName = requiredTrimmedString(value.teamName, 'teamName', 200);
  const status = optionalEnum<AdminTeamStatus>(
    value.statusCode,
    ADMIN_TEAM_STATUSES,
    'statusCode',
  );
  const coords = parseCoordinatePair(value, 'baseLatitude', 'baseLongitude');

  errors.push(
    ...teamCode.errors,
    ...teamName.errors,
    ...status.errors,
    ...coords.errors,
  );
  if (errors.length > 0) return { success: false, errors };

  return {
    success: true,
    data: {
      teamCode: (teamCode.value as string).toUpperCase(),
      teamName: teamName.value as string,
      ...(status.value !== undefined ? { statusCode: status.value } : {}),
      ...(coords.present
        ? { baseLatitude: coords.latitude, baseLongitude: coords.longitude }
        : {}),
    },
  };
}

export function validateUpdateTeamPayload(
  value: unknown,
): AdminValidationResult<UpdateTeamInput> {
  if (!isRecord(value)) return { success: false, errors: ['body must be an object'] };
  const errors = unsupportedFields(value, [
    'teamName',
    'statusCode',
    'baseLatitude',
    'baseLongitude',
  ]);

  let teamName: string | undefined;
  if (hasOwn(value, 'teamName')) {
    const parsed = requiredTrimmedString(value.teamName, 'teamName', 200);
    errors.push(...parsed.errors);
    teamName = parsed.value ?? undefined;
  }

  const status = optionalEnum<AdminTeamStatus>(
    value.statusCode,
    ADMIN_TEAM_STATUSES,
    'statusCode',
  );
  const coords = parseCoordinatePair(value, 'baseLatitude', 'baseLongitude');
  if (
    !hasOwn(value, 'teamName') &&
    !hasOwn(value, 'statusCode') &&
    !coords.present
  ) {
    errors.push('at least one team field must be provided');
  }
  errors.push(...status.errors, ...coords.errors);
  if (errors.length > 0) return { success: false, errors };

  return {
    success: true,
    data: {
      ...(teamName !== undefined ? { teamName } : {}),
      ...(status.value !== undefined ? { statusCode: status.value } : {}),
      ...(coords.present
        ? { baseLatitude: coords.latitude, baseLongitude: coords.longitude }
        : {}),
    },
  };
}

export function validateCreateVehiclePayload(
  value: unknown,
): AdminValidationResult<CreateVehicleInput> {
  if (!isRecord(value)) return { success: false, errors: ['body must be an object'] };
  const errors = unsupportedFields(value, [
    'vehicleCode',
    'vehicleType',
    'plateNumber',
    'teamId',
    'statusCode',
    'capacity',
    'currentLatitude',
    'currentLongitude',
  ]);

  const vehicleCode = requiredTrimmedString(value.vehicleCode, 'vehicleCode', 128);
  const vehicleType = requiredTrimmedString(value.vehicleType, 'vehicleType', 128);
  const plateNumber = requiredTrimmedString(value.plateNumber, 'plateNumber', 64);
  const status = optionalEnum<AdminVehicleStatus>(
    value.statusCode,
    ADMIN_VEHICLE_STATUSES,
    'statusCode',
  );
  const coords = parseCoordinatePair(
    value,
    'currentLatitude',
    'currentLongitude',
  );

  let teamId: number | null | undefined;
  if (hasOwn(value, 'teamId')) {
    if (value.teamId === null) {
      teamId = null;
    } else if (
      typeof value.teamId !== 'number' ||
      !Number.isSafeInteger(value.teamId) ||
      value.teamId <= 0
    ) {
      errors.push('teamId must be a positive safe integer or null');
    } else {
      teamId = value.teamId;
    }
  }

  let capacity: number | undefined;
  if (hasOwn(value, 'capacity')) {
    if (
      typeof value.capacity !== 'number' ||
      !Number.isSafeInteger(value.capacity) ||
      value.capacity < 0
    ) {
      errors.push('capacity must be a non-negative integer');
    } else {
      capacity = value.capacity;
    }
  }

  errors.push(
    ...vehicleCode.errors,
    ...vehicleType.errors,
    ...plateNumber.errors,
    ...status.errors,
    ...coords.errors,
  );
  if (errors.length > 0) return { success: false, errors };

  return {
    success: true,
    data: {
      vehicleCode: (vehicleCode.value as string).toUpperCase(),
      vehicleType: (vehicleType.value as string).toUpperCase(),
      plateNumber: (plateNumber.value as string).toUpperCase(),
      ...(teamId !== undefined ? { teamId } : {}),
      ...(status.value !== undefined ? { statusCode: status.value } : {}),
      ...(capacity !== undefined ? { capacity } : {}),
      ...(coords.present
        ? {
            currentLatitude: coords.latitude,
            currentLongitude: coords.longitude,
          }
        : {}),
    },
  };
}

export function validateUpdateVehiclePayload(
  value: unknown,
): AdminValidationResult<UpdateVehicleInput> {
  if (!isRecord(value)) return { success: false, errors: ['body must be an object'] };
  const errors = unsupportedFields(value, [
    'vehicleType',
    'plateNumber',
    'teamId',
    'statusCode',
    'capacity',
    'currentLatitude',
    'currentLongitude',
  ]);

  let vehicleType: string | undefined;
  if (hasOwn(value, 'vehicleType')) {
    const parsed = requiredTrimmedString(value.vehicleType, 'vehicleType', 128);
    errors.push(...parsed.errors);
    vehicleType = parsed.value?.toUpperCase();
  }

  let plateNumber: string | undefined;
  if (hasOwn(value, 'plateNumber')) {
    const parsed = requiredTrimmedString(value.plateNumber, 'plateNumber', 64);
    errors.push(...parsed.errors);
    plateNumber = parsed.value?.toUpperCase();
  }

  let teamId: number | null | undefined;
  if (hasOwn(value, 'teamId')) {
    if (value.teamId === null) {
      teamId = null;
    } else if (
      typeof value.teamId !== 'number' ||
      !Number.isSafeInteger(value.teamId) ||
      value.teamId <= 0
    ) {
      errors.push('teamId must be a positive safe integer or null');
    } else {
      teamId = value.teamId;
    }
  }

  const status = optionalEnum<AdminVehicleStatus>(
    value.statusCode,
    ADMIN_VEHICLE_STATUSES,
    'statusCode',
  );

  let capacity: number | undefined;
  if (hasOwn(value, 'capacity')) {
    if (
      typeof value.capacity !== 'number' ||
      !Number.isSafeInteger(value.capacity) ||
      value.capacity < 0
    ) {
      errors.push('capacity must be a non-negative integer');
    } else {
      capacity = value.capacity;
    }
  }

  const coords = parseCoordinatePair(
    value,
    'currentLatitude',
    'currentLongitude',
  );

  if (
    !hasOwn(value, 'vehicleType') &&
    !hasOwn(value, 'plateNumber') &&
    !hasOwn(value, 'teamId') &&
    !hasOwn(value, 'statusCode') &&
    !hasOwn(value, 'capacity') &&
    !coords.present
  ) {
    errors.push('at least one vehicle field must be provided');
  }

  errors.push(...status.errors, ...coords.errors);
  if (errors.length > 0) return { success: false, errors };

  return {
    success: true,
    data: {
      ...(vehicleType !== undefined ? { vehicleType } : {}),
      ...(plateNumber !== undefined ? { plateNumber } : {}),
      ...(teamId !== undefined ? { teamId } : {}),
      ...(status.value !== undefined ? { statusCode: status.value } : {}),
      ...(capacity !== undefined ? { capacity } : {}),
      ...(coords.present
        ? {
            currentLatitude: coords.latitude,
            currentLongitude: coords.longitude,
          }
        : {}),
    },
  };
}

export function validateCreateResourcePayload(
  value: unknown,
): AdminValidationResult<CreateResourceInput> {
  if (!isRecord(value)) return { success: false, errors: ['body must be an object'] };
  const errors = unsupportedFields(value, [
    'resourceCode',
    'resourceName',
    'categoryCode',
    'unitOfMeasure',
    'minimumStock',
    'isActive',
  ]);

  const resourceCode = requiredTrimmedString(value.resourceCode, 'resourceCode', 128);
  const resourceName = requiredTrimmedString(value.resourceName, 'resourceName', 200);
  const category = optionalEnum<AdminResourceCategory>(
    value.categoryCode,
    ADMIN_RESOURCE_CATEGORIES,
    'categoryCode',
  );
  if (category.value === undefined && category.errors.length === 0) {
    category.errors.push('categoryCode is required');
  }
  const unitOfMeasure = requiredTrimmedString(value.unitOfMeasure, 'unitOfMeasure', 64);
  const minimumStock = validNonNegativeDecimal(value.minimumStock, 'minimumStock');

  let isActive: boolean | undefined;
  if (hasOwn(value, 'isActive')) {
    if (typeof value.isActive !== 'boolean') {
      errors.push('isActive must be a boolean');
    } else {
      isActive = value.isActive;
    }
  }

  errors.push(
    ...resourceCode.errors,
    ...resourceName.errors,
    ...category.errors,
    ...unitOfMeasure.errors,
    ...minimumStock.errors,
  );
  if (errors.length > 0) return { success: false, errors };

  return {
    success: true,
    data: {
      resourceCode: (resourceCode.value as string).toUpperCase(),
      resourceName: resourceName.value as string,
      categoryCode: category.value as AdminResourceCategory,
      unitOfMeasure: (unitOfMeasure.value as string).toUpperCase(),
      ...(minimumStock.value !== undefined
        ? { minimumStock: minimumStock.value }
        : {}),
      ...(isActive !== undefined ? { isActive } : {}),
    },
  };
}

export function validateUpdateResourcePayload(
  value: unknown,
): AdminValidationResult<UpdateResourceInput> {
  if (!isRecord(value)) return { success: false, errors: ['body must be an object'] };
  const errors = unsupportedFields(value, [
    'resourceName',
    'categoryCode',
    'unitOfMeasure',
    'minimumStock',
    'isActive',
  ]);

  let resourceName: string | undefined;
  if (hasOwn(value, 'resourceName')) {
    const parsed = requiredTrimmedString(value.resourceName, 'resourceName', 200);
    errors.push(...parsed.errors);
    resourceName = parsed.value ?? undefined;
  }

  const category = optionalEnum<AdminResourceCategory>(
    value.categoryCode,
    ADMIN_RESOURCE_CATEGORIES,
    'categoryCode',
  );

  let unitOfMeasure: string | undefined;
  if (hasOwn(value, 'unitOfMeasure')) {
    const parsed = requiredTrimmedString(value.unitOfMeasure, 'unitOfMeasure', 64);
    errors.push(...parsed.errors);
    unitOfMeasure = parsed.value?.toUpperCase();
  }

  const minimumStock = validNonNegativeDecimal(value.minimumStock, 'minimumStock');

  let isActive: boolean | undefined;
  if (hasOwn(value, 'isActive')) {
    if (typeof value.isActive !== 'boolean') {
      errors.push('isActive must be a boolean');
    } else {
      isActive = value.isActive;
    }
  }

  if (
    !hasOwn(value, 'resourceName') &&
    !hasOwn(value, 'categoryCode') &&
    !hasOwn(value, 'unitOfMeasure') &&
    !hasOwn(value, 'minimumStock') &&
    !hasOwn(value, 'isActive')
  ) {
    errors.push('at least one resource field must be provided');
  }

  errors.push(...category.errors, ...minimumStock.errors);
  if (errors.length > 0) return { success: false, errors };

  return {
    success: true,
    data: {
      ...(resourceName !== undefined ? { resourceName } : {}),
      ...(category.value !== undefined ? { categoryCode: category.value } : {}),
      ...(unitOfMeasure !== undefined ? { unitOfMeasure } : {}),
      ...(minimumStock.value !== undefined
        ? { minimumStock: minimumStock.value }
        : {}),
      ...(isActive !== undefined ? { isActive } : {}),
    },
  };
}
