import type {
  InventoryQuery,
  IssueReservedInput,
  IssueStockInput,
  ReceiveStockInput,
  ReleaseReservationInput,
  ReserveForDispatchInput,
  TransferStockInput,
} from './resources.types.js';

export type ResourceValidationResult<T> =
  | { success: true; data: T }
  | { success: false; errors: string[] };

type RecordValue = Record<string, unknown>;

function isRecord(value: unknown): value is RecordValue {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function unsupportedFields(value: RecordValue, allowed: readonly string[]): string[] {
  return Object.keys(value)
    .filter((key) => !allowed.includes(key))
    .map(() => 'body contains unsupported fields');
}

function positiveSafeInteger(value: unknown, label: string): { value: number | null; errors: string[] } {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) {
    return { value: null, errors: [`${label} must be a positive safe integer`] };
  }
  return { value, errors: [] };
}

function positiveQuantity(value: unknown): { value: number | null; errors: string[] } {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value <= 0 ||
    value > 1_000_000_000 ||
    Math.round(value * 100) !== value * 100
  ) {
    return { value: null, errors: ['quantity must be a positive number with at most 2 decimals'] };
  }
  return { value, errors: [] };
}

function requiredReference(value: unknown, label: string, maxLength = 128): { value: string | null; errors: string[] } {
  if (typeof value !== 'string') return { value: null, errors: [`${label} must be a string`] };
  const normalized = value.trim();
  if (!normalized || normalized.length > maxLength) {
    return { value: null, errors: [`${label} is invalid`] };
  }
  return { value: normalized, errors: [] };
}

function queryString(value: unknown, label: string, maxLength: number): { value: string | undefined; errors: string[] } {
  if (value === undefined || value === '') return { value: undefined, errors: [] };
  if (Array.isArray(value) || typeof value !== 'string') {
    return { value: undefined, errors: [`${label} must be a string`] };
  }
  const normalized = value.trim().toUpperCase();
  if (!normalized || normalized.length > maxLength) {
    return { value: undefined, errors: [`${label} is invalid`] };
  }
  return { value: normalized, errors: [] };
}

function requireObject(value: unknown): { record: RecordValue | null; errors: string[] } {
  return isRecord(value) ? { record: value, errors: [] } : { record: null, errors: ['body must be an object'] };
}

export function parsePositiveInventoryId(value: string): number | null {
  if (!/^[1-9]\d*$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

export function parsePositiveAllocationId(value: string): number | null {
  return parsePositiveInventoryId(value);
}

export function validateInventoryQuery(value: unknown): ResourceValidationResult<InventoryQuery> {
  if (value === undefined || value === null) return { success: true, data: {} };
  if (!isRecord(value)) return { success: false, errors: ['query must be an object'] };
  const errors = Object.keys(value)
    .filter((key) => !['holderType', 'resourceCode'].includes(key))
    .map(() => 'query contains unsupported fields');
  const holderType = queryString(value.holderType, 'holderType', 64);
  const resourceCode = queryString(value.resourceCode, 'resourceCode', 128);
  if (holderType.value && !['EVACUATION_CENTER', 'RESPONDER_TEAM'].includes(holderType.value)) {
    holderType.errors.push('holderType is invalid');
  }
  errors.push(...holderType.errors, ...resourceCode.errors);
  if (errors.length > 0) return { success: false, errors };
  return {
    success: true,
    data: {
      ...(holderType.value ? { holderType: holderType.value as InventoryQuery['holderType'] } : {}),
      ...(resourceCode.value ? { resourceCode: resourceCode.value } : {}),
    },
  };
}

export function validateReceiveStockPayload(value: unknown): ResourceValidationResult<ReceiveStockInput> {
  const object = requireObject(value);
  if (!object.record) return { success: false, errors: object.errors };
  const errors = unsupportedFields(object.record, ['inventoryId', 'quantity', 'movementReference']);
  const inventoryId = positiveSafeInteger(object.record.inventoryId, 'inventoryId');
  const quantity = positiveQuantity(object.record.quantity);
  const reference = requiredReference(object.record.movementReference, 'movementReference');
  errors.push(...inventoryId.errors, ...quantity.errors, ...reference.errors);
  if (errors.length > 0) return { success: false, errors };
  return { success: true, data: { inventoryId: inventoryId.value as number, quantity: quantity.value as number, movementReference: reference.value as string } };
}

export function validateIssueStockPayload(value: unknown): ResourceValidationResult<IssueStockInput> {
  return validateReceiveStockPayload(value);
}

export function validateTransferStockPayload(value: unknown): ResourceValidationResult<TransferStockInput> {
  const object = requireObject(value);
  if (!object.record) return { success: false, errors: object.errors };
  const errors = unsupportedFields(object.record, ['sourceInventoryId', 'destinationInventoryId', 'quantity', 'transferReference']);
  const source = positiveSafeInteger(object.record.sourceInventoryId, 'sourceInventoryId');
  const destination = positiveSafeInteger(object.record.destinationInventoryId, 'destinationInventoryId');
  const quantity = positiveQuantity(object.record.quantity);
  const reference = requiredReference(object.record.transferReference, 'transferReference', 124);
  errors.push(...source.errors, ...destination.errors, ...quantity.errors, ...reference.errors);
  if (source.value !== null && destination.value !== null && source.value === destination.value) {
    errors.push('sourceInventoryId and destinationInventoryId must differ');
  }
  if (errors.length > 0) return { success: false, errors };
  return { success: true, data: { sourceInventoryId: source.value as number, destinationInventoryId: destination.value as number, quantity: quantity.value as number, transferReference: reference.value as string } };
}

export function validateReserveForDispatchPayload(value: unknown): ResourceValidationResult<ReserveForDispatchInput> {
  const object = requireObject(value);
  if (!object.record) return { success: false, errors: object.errors };
  const errors = unsupportedFields(object.record, ['dispatchId', 'inventoryId', 'quantity']);
  const dispatchId = positiveSafeInteger(object.record.dispatchId, 'dispatchId');
  const inventoryId = positiveSafeInteger(object.record.inventoryId, 'inventoryId');
  const quantity = positiveQuantity(object.record.quantity);
  errors.push(...dispatchId.errors, ...inventoryId.errors, ...quantity.errors);
  if (errors.length > 0) return { success: false, errors };
  return { success: true, data: { dispatchId: dispatchId.value as number, inventoryId: inventoryId.value as number, quantity: quantity.value as number } };
}

export function validateIssueReservedPayload(value: unknown): ResourceValidationResult<IssueReservedInput> {
  const object = requireObject(value);
  if (!object.record) return { success: false, errors: object.errors };
  const errors = unsupportedFields(object.record, ['allocationId', 'quantity']);
  const allocationId = positiveSafeInteger(object.record.allocationId, 'allocationId');
  const quantity = positiveQuantity(object.record.quantity);
  errors.push(...allocationId.errors, ...quantity.errors);
  if (errors.length > 0) return { success: false, errors };
  return { success: true, data: { allocationId: allocationId.value as number, quantity: quantity.value as number } };
}

export function validateIssueReservedQuantityPayload(
  value: unknown,
): ResourceValidationResult<Pick<IssueReservedInput, 'quantity'>> {
  const object = requireObject(value);
  if (!object.record) return { success: false, errors: object.errors };
  const errors = unsupportedFields(object.record, ['quantity']);
  const quantity = positiveQuantity(object.record.quantity);
  errors.push(...quantity.errors);
  if (errors.length > 0) return { success: false, errors };
  return { success: true, data: { quantity: quantity.value as number } };
}

export function validateReleaseReservationPayload(value: unknown): ResourceValidationResult<ReleaseReservationInput> {
  const object = requireObject(value);
  if (!object.record) return { success: false, errors: object.errors };
  const errors = unsupportedFields(object.record, ['allocationId']);
  const allocationId = positiveSafeInteger(object.record.allocationId, 'allocationId');
  errors.push(...allocationId.errors);
  if (errors.length > 0) return { success: false, errors };
  return { success: true, data: { allocationId: allocationId.value as number } };
}
