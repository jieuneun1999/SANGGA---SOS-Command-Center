import { describe, expect, it, vi } from 'vitest';

import {
  CorrelationIdMiddleware,
  isValidCorrelationId,
} from './correlation-id.middleware.js';
import { CorrelationContext } from './correlation-context.js';

describe('CorrelationIdMiddleware', () => {
  it('accepts a bounded correlation id, echoes it, and exposes it to the request context', () => {
    const context = new CorrelationContext();
    const middleware = new CorrelationIdMiddleware(context);
    const request = { header: vi.fn().mockReturnValue('corr-client-001') };
    const response = { setHeader: vi.fn() };
    const next = vi.fn();

    middleware.use(request as never, response as never, next);

    expect(response.setHeader).toHaveBeenCalledWith(
      'X-Correlation-Id',
      'corr-client-001',
    );
    expect(request).toHaveProperty('correlationId', 'corr-client-001');
    expect(next).toHaveBeenCalledOnce();
    expect(context.current()).toBeUndefined();
  });

  it('replaces malformed or oversized values before they reach a response header', () => {
    const context = new CorrelationContext();
    const middleware = new CorrelationIdMiddleware(context);
    const request = {
      header: vi.fn().mockReturnValue('bad\r\nX-Leak: true'),
    };
    const response = { setHeader: vi.fn() };

    middleware.use(request as never, response as never, vi.fn());

    const id = response.setHeader.mock.calls[0][1] as string;
    expect(isValidCorrelationId(id)).toBe(true);
    expect(id).not.toContain('\n');
    expect(id).not.toContain('\r');
  });
});
