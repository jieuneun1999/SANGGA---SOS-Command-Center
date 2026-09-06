import {
  SOS_EMERGENCY_TYPES,
  type SosPayload,
} from './types';

export interface SosFieldError {
  inputId: string;
  message: string;
}

export type SosFormValidationResult =
  | { ok: true; value: SosPayload }
  | {
      ok: false;
      errors: Record<string, SosFieldError>;
      announcement: string;
    };

const FORM_KEYS = new Set([
  'clientReportId',
  'emergencyType',
  'peopleCount',
  'reportedAt',
  'latitude',
  'longitude',
  'gpsAccuracyMeters',
  'description',
]);

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const hasOwn = (value: Record<string, unknown>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(value, key);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const isIsoTimestamp = (value: unknown): value is string =>
  typeof value === 'string' && value.includes('T') && Number.isFinite(Date.parse(value));

function addError(
  errors: Record<string, SosFieldError>,
  key: string,
  inputId: string,
  message: string,
): void {
  if (!errors[key]) {
    errors[key] = { inputId, message };
  }
}

function buildAnnouncement(errors: Record<string, SosFieldError>): string {
  const labels = Object.values(errors).map((error) => error.inputId);
  const hasLocation = labels.includes('location') || labels.includes('locationAccuracy');
  const readable = labels
    .filter((label) => label !== 'location' && label !== 'locationAccuracy')
    .map((label) => {
      switch (label) {
        case 'emergencyType':
          return 'emergency type';
        case 'peopleCount':
          return 'people count';
        case 'reportedAt':
          return 'time';
        case 'description':
          return 'message';
        case 'clientReportId':
          return 'report identifier';
        case 'form':
          return 'form';
        default:
          return label;
      }
    });

  if (hasLocation) {
    readable.push('location');
  }

  const unique = [...new Set(readable)];
  return unique.length > 0
    ? `Please review ${unique.join(', ')} before sending this emergency report.`
    : 'Please review this emergency report before sending it.';
}

/**
 * Validate the exact JSON shape used by the mobile SOS transport. Values are
 * deliberately not coerced so an accessible form error can point to the
 * original input instead of masking malformed data.
 */
export function validateSosForm(input: unknown): SosFormValidationResult {
  if (!isObject(input)) {
    const errors = {
      form: {
        inputId: 'form',
        message: 'The SOS form must contain a valid report.',
      },
    };
    return { ok: false, errors, announcement: buildAnnouncement(errors) };
  }

  const errors: Record<string, SosFieldError> = {};
  const unknownKeys = Object.keys(input).filter((key) => !FORM_KEYS.has(key));
  if (unknownKeys.length > 0) {
    addError(errors, 'unknownKeys', 'form', 'Remove fields that are not part of the SOS form.');
  }

  const clientReportId = input.clientReportId;
  if (typeof clientReportId !== 'string' || clientReportId.trim().length === 0) {
    addError(
      errors,
      'clientReportId',
      'clientReportId',
      'A report identifier is required before sending.',
    );
  } else if (clientReportId.length > 64) {
    addError(
      errors,
      'clientReportId',
      'clientReportId',
      'The report identifier must be 64 characters or fewer.',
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
      'emergencyType',
      `Choose one emergency type: ${SOS_EMERGENCY_TYPES.join(', ')}.`,
    );
  }

  const peopleCount = input.peopleCount;
  if (!isFiniteNumber(peopleCount) || !Number.isInteger(peopleCount) || peopleCount < 1) {
    addError(
      errors,
      'peopleCount',
      'peopleCount',
      'People count must be a whole number of at least 1.',
    );
  }

  const reportedAt = input.reportedAt;
  if (!isIsoTimestamp(reportedAt)) {
    addError(
      errors,
      'reportedAt',
      'reportedAt',
      'Enter a valid report time.',
    );
  } else if (Date.parse(reportedAt) > Date.now()) {
    addError(errors, 'reportedAt', 'reportedAt', 'Report time cannot be in the future.');
  }

  const latitude = input.latitude;
  const longitude = input.longitude;
  if (!hasOwn(input, 'latitude')) {
    addError(errors, 'latitude', 'location', 'Latitude and longitude are needed together.');
  } else if (!isFiniteNumber(latitude) || latitude < -90 || latitude > 90) {
    addError(errors, 'latitude', 'location', 'Latitude must be between -90 and 90.');
  }

  if (!hasOwn(input, 'longitude')) {
    addError(errors, 'longitude', 'location', 'Latitude and longitude are needed together.');
  } else if (!isFiniteNumber(longitude) || longitude < -180 || longitude > 180) {
    addError(errors, 'longitude', 'location', 'Longitude must be between -180 and 180.');
  }

  if (hasOwn(input, 'gpsAccuracyMeters')) {
    const accuracy = input.gpsAccuracyMeters;
    if (!isFiniteNumber(accuracy) || accuracy < 0) {
      addError(
        errors,
        'gpsAccuracyMeters',
        'locationAccuracy',
        'Location accuracy must be a non-negative number.',
      );
    }
  }

  if (hasOwn(input, 'description')) {
    const description = input.description;
    if (typeof description !== 'string') {
      addError(errors, 'description', 'description', 'Message must be text.');
    } else if (description.length > 4_000) {
      addError(errors, 'description', 'description', 'Message must be 4,000 characters or fewer.');
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors, announcement: buildAnnouncement(errors) };
  }

  return { ok: true, value: input as unknown as SosPayload };
}
