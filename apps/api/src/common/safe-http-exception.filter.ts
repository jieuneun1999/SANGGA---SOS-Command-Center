import {
  ArgumentsHost,
  Catch,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { ExceptionFilter } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import { CorrelationContext } from './correlation-context.js';
import {
  mapOracleError,
  type SafeErrorCode,
  type SafeErrorMapping,
} from './oracle-error-map.js';
import type { CorrelatedRequest } from './correlation-id.middleware.js';
import { OperatorFacingConflictException } from './operator-facing-conflict.exception.js';

interface SafeErrorEnvelope {
  error: {
    code: SafeErrorCode;
    correlationId: string;
    message: string;
    retryable: boolean;
  };
}

function statusMapping(status: number): SafeErrorMapping {
  switch (status) {
    case HttpStatus.BAD_REQUEST:
      return {
        code: 'VALIDATION_ERROR',
        message: 'The request could not be accepted.',
        retryable: false,
        status,
      };
    case HttpStatus.UNAUTHORIZED:
      return {
        code: 'AUTH_REQUIRED',
        message: 'Authentication is required.',
        retryable: false,
        status,
      };
    case HttpStatus.FORBIDDEN:
      return {
        code: 'FORBIDDEN',
        message: 'You are not allowed to perform this operation.',
        retryable: false,
        status,
      };
    case HttpStatus.NOT_FOUND:
      return {
        code: 'NOT_FOUND',
        message: 'The requested resource was not found.',
        retryable: false,
        status,
      };
    case HttpStatus.CONFLICT:
      return {
        code: 'ASSET_CONFLICT',
        message: 'The requested operational change conflicts with newer state.',
        retryable: false,
        status,
      };
    case HttpStatus.LOCKED:
      return {
        code: 'LOCK_CONFLICT',
        message: 'The requested resource is temporarily locked.',
        retryable: true,
        status,
      };
    case HttpStatus.SERVICE_UNAVAILABLE:
      return {
        code: 'DATABASE_UNAVAILABLE',
        message: 'The database is temporarily unavailable.',
        retryable: true,
        status,
      };
    default:
      return {
        code: 'INTERNAL_ERROR',
        message: 'The server could not complete the request.',
        retryable: false,
        status: status >= 400 ? status : HttpStatus.INTERNAL_SERVER_ERROR,
      };
  }
}

@Catch()
export class SafeHttpExceptionFilter implements ExceptionFilter {
  constructor(private readonly context: CorrelationContext) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<CorrelatedRequest>();
    const response = http.getResponse<{
      header?: (name: string, value: string) => unknown;
      json: (body: SafeErrorEnvelope) => unknown;
      status: (status: number) => { json: (body: SafeErrorEnvelope) => unknown };
    }>();

    const correlationId =
      this.context.current() ??
      request.correlationId ??
      request.headers['x-correlation-id']?.toString() ??
      randomUUID();
    response.header?.('X-Correlation-Id', correlationId);

    const oracleMapping = mapOracleError(exception);
    const mapping = oracleMapping
      ? oracleMapping
      : exception instanceof OperatorFacingConflictException
        ? { ...statusMapping(HttpStatus.CONFLICT), message: exception.message }
        : exception instanceof HttpException
          ? statusMapping(exception.getStatus())
          : statusMapping(HttpStatus.INTERNAL_SERVER_ERROR);
    const body: SafeErrorEnvelope = {
      error: {
        code: mapping.code,
        correlationId,
        message: mapping.message,
        retryable: mapping.retryable,
      },
    };

    response.status(mapping.status).json(body);
  }
}
