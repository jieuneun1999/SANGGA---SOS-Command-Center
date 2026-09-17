import { Inject, Injectable } from '@nestjs/common';

export const LOGIN_RATE_LIMITER_OPTIONS = Symbol('LOGIN_RATE_LIMITER_OPTIONS');

const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_MAX_KEYS = 1_000;
const DEFAULT_WINDOW_SECONDS = 60;
const MAX_ALLOWED_ATTEMPTS = 100;
const MAX_ALLOWED_KEYS = 10_000;
const MAX_WINDOW_SECONDS = 3_600;

export interface LoginRateLimitOptions {
  maxAttempts: number;
  maxKeys: number;
  now: () => number;
  windowMs: number;
}

export interface LoginRateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
}

interface AttemptBucket {
  attempts: number;
  lastAttemptAt: number;
  windowStartedAt: number;
}

function boundedInteger(
  environment: NodeJS.ProcessEnv,
  name: string,
  fallback: number,
  minimum: number,
  maximum: number,
): number {
  const value = Number(environment[name]);
  return Number.isSafeInteger(value) && value >= minimum && value <= maximum
    ? value
    : fallback;
}

export function getLoginRateLimitOptions(
  environment: NodeJS.ProcessEnv = process.env,
): LoginRateLimitOptions {
  const windowSeconds = boundedInteger(
    environment,
    'RESQCITY_LOGIN_RATE_WINDOW_SECONDS',
    DEFAULT_WINDOW_SECONDS,
    1,
    MAX_WINDOW_SECONDS,
  );
  return {
    maxAttempts: boundedInteger(
      environment,
      'RESQCITY_LOGIN_RATE_MAX_ATTEMPTS',
      DEFAULT_MAX_ATTEMPTS,
      1,
      MAX_ALLOWED_ATTEMPTS,
    ),
    maxKeys: boundedInteger(
      environment,
      'RESQCITY_LOGIN_RATE_MAX_KEYS',
      DEFAULT_MAX_KEYS,
      1,
      MAX_ALLOWED_KEYS,
    ),
    now: () => Date.now(),
    windowMs: windowSeconds * 1_000,
  };
}

function normalizePart(value: unknown, fallback: string): string {
  const normalized =
    typeof value === 'string'
      ? value
          .trim()
          .toLowerCase()
          .split('')
          .filter((character) => {
            const code = character.charCodeAt(0);
            return code > 31 && code !== 127;
          })
          .join('')
          .slice(0, 128)
      : '';
  return normalized || fallback;
}

export function buildLoginRateLimitKey(
  username: unknown,
  ipAddress: unknown,
): string {
  return JSON.stringify([
    normalizePart(username, '<invalid-username>'),
    normalizePart(ipAddress, '<unknown-ip>'),
  ]);
}

@Injectable()
export class LoginRateLimiter {
  private readonly buckets = new Map<string, AttemptBucket>();
  private readonly maxAttempts: number;
  private readonly maxKeys: number;
  private readonly now: () => number;
  private readonly windowMs: number;

  constructor(
    @Inject(LOGIN_RATE_LIMITER_OPTIONS)
    options: LoginRateLimitOptions,
  ) {
    this.maxAttempts = options.maxAttempts;
    this.maxKeys = options.maxKeys;
    this.now = options.now;
    this.windowMs = options.windowMs;
  }

  get size(): number {
    return this.buckets.size;
  }

  consume(key: string): LoginRateLimitDecision {
    const now = this.now();
    this.prune(now);

    let bucket = this.buckets.get(key);
    if (!bucket) {
      this.evictIfFull();
      bucket = {
        attempts: 0,
        lastAttemptAt: now,
        windowStartedAt: now,
      };
      this.buckets.set(key, bucket);
    }

    if (bucket.attempts >= this.maxAttempts) {
      const remainingMs = Math.max(
        0,
        bucket.windowStartedAt + this.windowMs - now,
      );
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil(remainingMs / 1_000)),
      };
    }

    bucket.attempts += 1;
    bucket.lastAttemptAt = now;
    return { allowed: true, retryAfterSeconds: 0 };
  }

  private prune(now: number): void {
    for (const [key, bucket] of this.buckets) {
      if (
        now < bucket.windowStartedAt ||
        now - bucket.windowStartedAt >= this.windowMs
      ) {
        this.buckets.delete(key);
      }
    }
  }

  private evictIfFull(): void {
    if (this.buckets.size < this.maxKeys) return;

    let oldestKey: string | undefined;
    let oldestAt = Number.POSITIVE_INFINITY;
    for (const [key, bucket] of this.buckets) {
      if (bucket.lastAttemptAt < oldestAt) {
        oldestAt = bucket.lastAttemptAt;
        oldestKey = key;
      }
    }
    if (oldestKey !== undefined) this.buckets.delete(oldestKey);
  }
}
