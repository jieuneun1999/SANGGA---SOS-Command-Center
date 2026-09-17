import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { CorrelationContext } from './correlation-context.js';
import { SafeHttpExceptionFilter } from './safe-http-exception.filter.js';

function hostFor(exception: unknown) {
  const response = {
    header: (_name: string, _value: string) => response,
    status: (code: number) => {
      response.statusCode = code;
      return response;
    },
    json: (body: unknown) => {
      response.body = body;
      return response;
    },
    statusCode: 0,
    body: undefined as unknown,
  };
  return {
    response,
    host: {
      switchToHttp: () => ({
        getRequest: () => ({ headers: { 'x-correlation-id': 'corr-filter' } }),
        getResponse: () => response,
      }),
    },
    exception,
  };
}

describe('SafeHttpExceptionFilter', () => {
  it('maps database unavailability to a stable redacted 503 envelope', () => {
    const { host, response, exception } = hostFor(
      new ServiceUnavailableException('DPI-1047 password=do-not-leak'),
    );
    new SafeHttpExceptionFilter(new CorrelationContext()).catch(exception, host as never);

    expect(response.statusCode).toBe(503);
    expect(response.body).toEqual({
      error: {
        code: 'DATABASE_UNAVAILABLE',
        correlationId: 'corr-filter',
        message: 'The database is temporarily unavailable.',
        retryable: true,
      },
    });
    expect(JSON.stringify(response.body)).not.toMatch(
      /DPI-1047|password|do-not-leak/i,
    );
  });

  it('maps bad requests without returning arbitrary exception details', () => {
    const { host, response, exception } = hostFor(
      new BadRequestException('raw SQL ORA-00942 details'),
    );
    new SafeHttpExceptionFilter(new CorrelationContext()).catch(exception, host as never);

    expect(response.statusCode).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        correlationId: 'corr-filter',
        message: 'The request could not be accepted.',
        retryable: false,
      },
    });
    expect(JSON.stringify(response.body)).not.toMatch(/raw SQL|ORA-00942/i);
  });
});
