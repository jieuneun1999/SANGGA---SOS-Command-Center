export const SOS_EMERGENCY_TYPES = [
  'FIRE',
  'FLOOD',
  'MEDICAL',
  'TRAPPED',
  'SUPPLIES',
  'OTHER',
] as const;

export type SosEmergencyType = (typeof SOS_EMERGENCY_TYPES)[number];

export interface SosPayload {
  clientReportId: string;
  // Runtime validation narrows this to SosEmergencyType.  Keeping the
  // transport shape string-based lets the service remain usable by callers
  // that deserialize JSON before validation.
  emergencyType: string;
  peopleCount: number;
  reportedAt: string;
  latitude: number;
  longitude: number;
  gpsAccuracyMeters?: number;
  description?: string;
  trackingProof?: string;
}

export type SosValidationResult =
  | { success: true; data: SosPayload }
  | { success: false; errors: Record<string, string[]> };

const PAYLOAD_KEYS = new Set<keyof SosPayload>([
  'clientReportId',
  'emergencyType',
  'peopleCount',
  'reportedAt',
  'latitude',
  'longitude',
  'gpsAccuracyMeters',
  'description',
  'trackingProof',
]);

function addError(
  errors: Record<string, string[]>,
  field: string,
  message: string,
): void {
  errors[field] ??= [];
  errors[field].push(message);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOwn(value: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function isIsoTimestamp(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.includes('T') &&
    Number.isFinite(Date.parse(value))
  );
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Validate the external SOS payload without coercing user input.  The Oracle
 * package performs the same business checks at the persistence boundary; this
 * contract keeps malformed requests out of that boundary and gives clients
 * field-specific, non-sensitive feedback.
 */
export function validateSosPayload(input: unknown): SosValidationResult {
  const errors: Record<string, string[]> = {};

  if (!isPlainObject(input)) {
    return {
      success: false,
      errors: { body: ['SOS payload must be a JSON object'] },
    };
  }

  const unknownKeys = Object.keys(input).filter(
    (key) => !PAYLOAD_KEYS.has(key as keyof SosPayload),
  );
  if (unknownKeys.length > 0) {
    addError(
      errors,
      'unknownKeys',
      `Unknown field(s) are not permitted (${unknownKeys.length})`,
    );
  }

  const clientReportId = input.clientReportId;
  if (
    typeof clientReportId !== 'string' ||
    clientReportId.trim().length === 0
  ) {
    addError(
      errors,
      'clientReportId',
      'clientReportId must be a non-empty string',
    );
  } else if (clientReportId.length > 64) {
    addError(
      errors,
      'clientReportId',
      'clientReportId must be at most 64 characters',
    );
  }

  const emergencyType = input.emergencyType;
  if (
    typeof emergencyType !== 'string' ||
    !(SOS_EMERGENCY_TYPES as readonly string[]).includes(emergencyType)
  ) {
    addError(
      errors,
      'emergencyType',
      `emergencyType must be one of ${SOS_EMERGENCY_TYPES.join(', ')}`,
    );
  }

  const peopleCount = input.peopleCount;
  if (
    !isFiniteNumber(peopleCount) ||
    !Number.isInteger(peopleCount) ||
    peopleCount < 1
  ) {
    addError(errors, 'peopleCount', 'peopleCount must be a positive integer');
  }

  const reportedAt = input.reportedAt;
  if (!isIsoTimestamp(reportedAt)) {
    addError(
      errors,
      'reportedAt',
      'reportedAt must be a valid ISO 8601 timestamp',
    );
  } else if (Date.parse(reportedAt) > Date.now()) {
    addError(errors, 'reportedAt', 'reportedAt cannot be in the future');
  }

  const latitude = input.latitude;
  const longitude = input.longitude;
  const hasLatitude = hasOwn(input, 'latitude');
  const hasLongitude = hasOwn(input, 'longitude');
  if (!hasLatitude || !hasLongitude) {
    if (!hasLatitude) {
      addError(
        errors,
        'latitude',
        'latitude and longitude must be supplied together',
      );
    }
    if (!hasLongitude) {
      addError(
        errors,
        'longitude',
        'latitude and longitude must be supplied together',
      );
    }
  } else {
    if (!isFiniteNumber(latitude) || latitude < -90 || latitude > 90) {
      addError(
        errors,
        'latitude',
        'latitude must be a finite number between -90 and 90',
      );
    }
    if (!isFiniteNumber(longitude) || longitude < -180 || longitude > 180) {
      addError(
        errors,
        'longitude',
        'longitude must be a finite number between -180 and 180',
      );
    }
  }

  if (hasOwn(input, 'gpsAccuracyMeters')) {
    const accuracy = input.gpsAccuracyMeters;
    if (!isFiniteNumber(accuracy) || accuracy < 0) {
      addError(
        errors,
        'gpsAccuracyMeters',
        'gpsAccuracyMeters must be a finite non-negative number',
      );
    }
  }

  if (hasOwn(input, 'description')) {
    const description = input.description;
    if (typeof description !== 'string') {
      addError(errors, 'description', 'description must be a string');
    } else if (description.length > 4_000) {
      addError(
        errors,
        'description',
        'description must be at most 4000 characters',
      );
    }
  }

  if (hasOwn(input, 'trackingProof')) {
    const trackingProof = input.trackingProof;
    if (typeof trackingProof !== 'string') {
      addError(errors, 'trackingProof', 'trackingProof must be a string');
    } else {
      const trimmed = trackingProof.trim();
      if (trimmed.length < 16 || trackingProof.length > 128) {
        addError(
          errors,
          'trackingProof',
          'trackingProof must be between 16 and 128 characters',
        );
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    data: input as unknown as SosPayload,
  };
}
