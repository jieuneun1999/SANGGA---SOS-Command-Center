import { describe, expect, it } from 'vitest';

import {
  buildLoginRateLimitKey,
  getLoginRateLimitOptions,
  LoginRateLimiter,
} from './login-rate-limiter.js';

describe('LoginRateLimiter', () => {
  it('normalizes username and IP while keeping malformed attempts in a bounded key space', () => {
    expect(buildLoginRateLimitKey('  SIM-OP-01 ', '127.0.0.1')).toBe(
      buildLoginRateLimitKey('sim-op-01', '127.0.0.1'),
    );
    expect(buildLoginRateLimitKey(undefined, undefined)).toBe(
      buildLoginRateLimitKey('', ''),
    );
    expect(buildLoginRateLimitKey('SIM-OP-01', '127.0.0.1')).not.toBe(
      buildLoginRateLimitKey('SIM-OP-01', '127.0.0.2'),
    );
  });

  it('enforces the configured threshold, reports recovery time, and recovers at the window boundary', () => {
    let now = 1_000;
    const limiter = new LoginRateLimiter({
      maxAttempts: 2,
      maxKeys: 2,
      now: () => now,
      windowMs: 5_000,
    });
    const key = buildLoginRateLimitKey('SIM-OP-01', '127.0.0.1');

    expect(limiter.consume(key)).toEqual({ allowed: true, retryAfterSeconds: 0 });
    expect(limiter.consume(key)).toEqual({ allowed: true, retryAfterSeconds: 0 });
    expect(limiter.consume(key)).toEqual({
      allowed: false,
      retryAfterSeconds: 5,
    });

    now = 6_000;
    expect(limiter.consume(key)).toEqual({ allowed: true, retryAfterSeconds: 0 });
  });

  it('evicts the oldest active key when the bounded capacity is reached', () => {
    let now = 1_000;
    const limiter = new LoginRateLimiter({
      maxAttempts: 1,
      maxKeys: 2,
      now: () => now,
      windowMs: 5_000,
    });
    const first = buildLoginRateLimitKey('first', '127.0.0.1');
    const second = buildLoginRateLimitKey('second', '127.0.0.1');
    const third = buildLoginRateLimitKey('third', '127.0.0.1');

    expect(limiter.consume(first).allowed).toBe(true);
    now += 1;
    expect(limiter.consume(second).allowed).toBe(true);
    now += 1;
    expect(limiter.consume(third).allowed).toBe(true);
    expect(limiter.size).toBe(2);
    expect(limiter.consume(first).allowed).toBe(true);
  });

  it('reads explicit bounded environment settings and falls back safely for invalid values', () => {
    expect(
      getLoginRateLimitOptions({
        RESQCITY_LOGIN_RATE_MAX_ATTEMPTS: '3',
        RESQCITY_LOGIN_RATE_MAX_KEYS: '25',
        RESQCITY_LOGIN_RATE_WINDOW_SECONDS: '15',
      }),
    ).toMatchObject({
      maxAttempts: 3,
      maxKeys: 25,
      windowMs: 15_000,
    });
    expect(
      getLoginRateLimitOptions({
        RESQCITY_LOGIN_RATE_MAX_ATTEMPTS: '-1',
        RESQCITY_LOGIN_RATE_MAX_KEYS: '0',
        RESQCITY_LOGIN_RATE_WINDOW_SECONDS: 'NaN',
      }),
    ).toMatchObject({
      maxAttempts: 5,
      maxKeys: 1_000,
      windowMs: 60_000,
    });
  });
});
