import { HttpStatus } from '@nestjs/common';

export type SafeErrorCode =
  | 'ASSET_CONFLICT'
  | 'AUTH_REQUIRED'
  | 'DATABASE_UNAVAILABLE'
  | 'FORBIDDEN'
  | 'IDEMPOTENCY_CONFLICT'
  | 'INSUFFICIENT_RESOURCE'
  | 'INTERNAL_ERROR'
  | 'INVALID_STATE_TRANSITION'
  | 'LOCK_CONFLICT'
  | 'NOT_FOUND'
  | 'SPATIAL_NO_MATCH'
  | 'TEAM_NOT_AVAILABLE'
  | 'VALIDATION_ERROR'
  | 'VEHICLE_NOT_AVAILABLE';

export interface SafeErrorMapping {
  code: SafeErrorCode;
  message: string;
  retryable: boolean;
  status: number;
}

type ErrorLike = {
  code?: unknown;
  errorNum?: unknown;
  message?: unknown;
};

function errorLike(error: unknown): ErrorLike {
  return typeof error === 'object' && error !== null
    ? (error as ErrorLike)
    : {};
}

function errorNumber(error: ErrorLike): number | null {
  const value = Number(error.errorNum ?? error.code);
  return Number.isSafeInteger(value) ? Math.abs(value) : null;
}

export function mapOracleError(error: unknown): SafeErrorMapping | null {
  const candidate = errorLike(error);
  const number = errorNumber(candidate);
  const message = typeof candidate.message === 'string' ? candidate.message : '';
  const lower = message.toLowerCase();

  if (
    (number !== null && (number === 12514 || number === 12541 || number === 12543)) ||
    /dpi-|njs-|ora-125|econnrefused|connection.*(timed out|failed)|network/i.test(
      message,
    )
  ) {
    return {
      code: 'DATABASE_UNAVAILABLE',
      message: 'The database is temporarily unavailable.',
      retryable: true,
      status: HttpStatus.SERVICE_UNAVAILABLE,
    };
  }

  if (number === 20327) {
    return {
      code: 'FORBIDDEN',
      message: 'Only an administrator can revert an incident status.',
      retryable: false,
      status: HttpStatus.FORBIDDEN,
    };
  }

  if (number === 20328) {
    return {
      code: 'INVALID_STATE_TRANSITION',
      message: 'A team is still deployed on this incident. Complete or cancel its dispatch before reverting.',
      retryable: false,
      status: HttpStatus.CONFLICT,
    };
  }

  if (
    number === 20325 ||
    number === 20519 ||
    lower.includes('invalid status transition')
  ) {
    return {
      code: 'INVALID_STATE_TRANSITION',
      message: 'That state transition is not allowed.',
      retryable: false,
      status: HttpStatus.CONFLICT,
    };
  }

  // M8 command keys are globally unique.  A key reused by another actor,
  // command, payload, or incomplete committed record is a controlled 409,
  // never an Oracle diagnostic.
  if (number === 20540 || number === 20541) {
    return {
      code: 'IDEMPOTENCY_CONFLICT',
      message: 'The idempotency key cannot be reused for this command.',
      retryable: false,
      status: HttpStatus.CONFLICT,
    };
  }

  // Explicit operator-selected rows are locked with NOWAIT.  Surface the
  // bounded contention as a retryable 423 rather than silently skipping rows.
  if (number === 54 || number === 60 || number === 30006) {
    return {
      code: 'LOCK_CONFLICT',
      message: 'The selected operational rows are temporarily locked.',
      retryable: true,
      status: HttpStatus.LOCKED,
    };
  }

  // PKG_INCIDENT raises these codes for rows that no longer exist.  Keep
  // this mapping explicit so an operator never receives an Oracle diagnostic.
  if (number === 20316 || number === 20322 || number === 20323 || number === 20326) {
    return {
      code: 'NOT_FOUND',
      message: 'The requested resource was not found.',
      retryable: false,
      status: HttpStatus.NOT_FOUND,
    };
  }

  if (number === 20314 || number === 20318 || number === 20319 || number === 20320 || number === 20321) {
    return {
      code: 'ASSET_CONFLICT',
      message: 'The requested operational change conflicts with newer state.',
      retryable: false,
      status: HttpStatus.CONFLICT,
    };
  }

  if (number === 20312 || number === 20313 || number === 20317 || number === 20324) {
    return {
      code: 'VALIDATION_ERROR',
      message: 'The request could not be accepted.',
      retryable: false,
      status: HttpStatus.BAD_REQUEST,
    };
  }

  // PKG_RESOURCE keeps its caller-transactional validation and locking errors
  // in the 204xx range.  Keep the HTTP surface stable while hiding package
  // names, SQL text, and row identifiers from clients.
  if (number === 20418 || number === 20419 || number === 20420 || number === 20421 || number === 20422) {
    return {
      code: 'NOT_FOUND',
      message: 'The requested resource was not found.',
      retryable: false,
      status: HttpStatus.NOT_FOUND,
    };
  }

  if (number === 20423 || number === 20431 || number === 20432 || number === 20434 || number === 20435 || number === 20436) {
    return {
      code: 'INVALID_STATE_TRANSITION',
      message: 'That resource state transition is not allowed.',
      retryable: false,
      status: HttpStatus.CONFLICT,
    };
  }

  if (number === 20424 || number === 20429) {
    return {
      code: 'ASSET_CONFLICT',
      message: 'The requested operational change conflicts with newer state.',
      retryable: false,
      status: HttpStatus.CONFLICT,
    };
  }

  if (number === 20425 || number === 20428 || number === 20430 || number === 20433) {
    return {
      code: 'INSUFFICIENT_RESOURCE',
      message: 'The requested resource is no longer available.',
      retryable: false,
      status: HttpStatus.CONFLICT,
    };
  }

  if (number === 20401 || number === 20402 || number === 20403 || number === 20404 || number === 20410 || number === 20411 || number === 20412 || number === 20413 || number === 20414 || number === 20415 || number === 20416 || number === 20417 || number === 20426 || number === 20427) {
    return {
      code: 'VALIDATION_ERROR',
      message: 'The request could not be accepted.',
      retryable: false,
      status: HttpStatus.BAD_REQUEST,
    };
  }

  // PKG_DISPATCH uses the 205xx range.  Keep every public dispatch failure in
  // a stable taxonomy while hiding package text and row identifiers.
  if (
    number === 20501 ||
    number === 20502 ||
    number === 20503 ||
    number === 20504 ||
    number === 20510 ||
    number === 20511 ||
    number === 20512
  ) {
    return {
      code: 'VALIDATION_ERROR',
      message: 'The request could not be accepted.',
      retryable: false,
      status: HttpStatus.BAD_REQUEST,
    };
  }

  if (number === 20513 || number === 20514 || number === 20515 || number === 20516 || number === 20517 || number === 20525) {
    return {
      code: 'NOT_FOUND',
      message: 'The requested resource was not found.',
      retryable: false,
      status: HttpStatus.NOT_FOUND,
    };
  }

  if (number === 20518 || number === 20519 || number === 20522 || number === 20523 || number === 20538) {
    return {
      code: 'INVALID_STATE_TRANSITION',
      message: 'That dispatch state transition is not allowed.',
      retryable: false,
      status: HttpStatus.CONFLICT,
    };
  }

  if (number === 20520 || number === 20521 || number === 20529 || number === 20530 || number === 20532 || number === 20533 || number === 20534 || number === 20535 || number === 20536 || number === 20537) {
    return {
      code: 'ASSET_CONFLICT',
      message: 'The requested operational change conflicts with newer state.',
      retryable: false,
      status: HttpStatus.CONFLICT,
    };
  }

  if (number === 20524) {
    return {
      code: 'INSUFFICIENT_RESOURCE',
      message: 'The requested resource is no longer available.',
      retryable: false,
      status: HttpStatus.CONFLICT,
    };
  }

  if (
    number === 20526 ||
    number === 20527 ||
    lower.includes('team is not active') ||
    lower.includes('responder is not available')
  ) {
    return {
      code: 'TEAM_NOT_AVAILABLE',
      message: 'The selected response team is no longer available.',
      retryable: false,
      status: HttpStatus.CONFLICT,
    };
  }

  if (number === 20528 || number === 20531 || lower.includes('vehicle is not available')) {
    return {
      code: 'VEHICLE_NOT_AVAILABLE',
      message: 'The selected vehicle is no longer available.',
      retryable: false,
      status: HttpStatus.CONFLICT,
    };
  }

  if (
    number === 20430 ||
    number === 20433 ||
    lower.includes('insufficient') ||
    lower.includes('reservation exceeds') ||
    lower.includes('stock')
  ) {
    return {
      code: 'INSUFFICIENT_RESOURCE',
      message: 'The requested resource is no longer available.',
      retryable: false,
      status: HttpStatus.CONFLICT,
    };
  }

  if (
    number === 20319 ||
    number === 20320 ||
    number === 20321 ||
    number === 1 ||
    lower.includes('deadlock') ||
    lower.includes('lock conflict')
  ) {
    return {
      code: lower.includes('deadlock') ? 'LOCK_CONFLICT' : 'ASSET_CONFLICT',
      message: 'The requested operational change conflicts with newer state.',
      retryable: false,
      status: HttpStatus.CONFLICT,
    };
  }

  return null;
}
