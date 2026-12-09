import { ConflictException } from '@nestjs/common';

/**
 * A 409 whose message is authored server-side for the operator and holds only
 * record codes and counts. SafeHttpExceptionFilter returns this message as is;
 * every other conflict stays redacted.
 */
export class OperatorFacingConflictException extends ConflictException {}
