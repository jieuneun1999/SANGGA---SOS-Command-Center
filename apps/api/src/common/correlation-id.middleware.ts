import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { Injectable } from '@nestjs/common';

import { CorrelationContext } from './correlation-context.js';

export type CorrelatedRequest = Request & { correlationId?: string };

export function isValidCorrelationId(value: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(value);
}

@Injectable()
export class CorrelationIdMiddleware {
  constructor(private readonly context: CorrelationContext) {}

  use(request: CorrelatedRequest, response: Response, next: NextFunction): void {
    const supplied = request.header('x-correlation-id')?.trim();
    const correlationId =
      supplied && isValidCorrelationId(supplied) ? supplied : randomUUID();

    request.correlationId = correlationId;
    response.setHeader('X-Correlation-Id', correlationId);
    this.context.run(correlationId, next);
  }
}
