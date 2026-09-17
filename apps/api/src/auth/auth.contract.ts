import type { LoginInput } from './auth.types.js';

type RecordValue = Record<string, unknown>;

function isRecord(value: unknown): value is RecordValue {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function extractLoginUsername(value: unknown): unknown {
  return isRecord(value) ? value.username : undefined;
}

export function validateLoginPayload(
  value: unknown,
): { data: LoginInput; errors: string[]; success: true } | { errors: string[]; success: false } {
  const errors: string[] = [];
  if (!isRecord(value)) return { errors: ['body must be an object'], success: false };

  const unexpected = Object.keys(value).filter(
    (key) => key !== 'username' && key !== 'password',
  );
  if (unexpected.length) errors.push('body contains unsupported fields');

  const username = typeof value.username === 'string' ? value.username.trim() : '';
  const password = typeof value.password === 'string' ? value.password : '';
  if (!username || username.length > 128) errors.push('username is invalid');
  if (!password || password.length > 1024) errors.push('password is invalid');
  if (errors.length) return { errors, success: false };
  return { data: { username, password }, errors: [], success: true };
}
