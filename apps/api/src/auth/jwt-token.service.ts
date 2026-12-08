import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { SignJWT, jwtVerify } from 'jose';

import type { VerifiedToken } from './auth.types.js';

const DEFAULT_TTL_SECONDS = 900;
const MIN_SECRET_BYTES = 32;

function configuredTtl(environment: NodeJS.ProcessEnv = process.env): number {
  const raw = environment.RESQCITY_JWT_TTL_SECONDS;
  if (raw === undefined || raw.trim() === '') return DEFAULT_TTL_SECONDS;

  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 60 || value > 86400) {
    throw new ServiceUnavailableException('Authentication is not configured');
  }
  return value;
}

function configuredSecret(
  environment: NodeJS.ProcessEnv = process.env,
): Uint8Array {
  const secret = environment.RESQCITY_JWT_SECRET ?? '';
  if (new TextEncoder().encode(secret).byteLength < MIN_SECRET_BYTES) {
    throw new ServiceUnavailableException('Authentication is not configured');
  }
  return new TextEncoder().encode(secret);
}

@Injectable()
export class JwtTokenService {
  get expiresIn(): number {
    return configuredTtl();
  }

  async sign(userId: number, tokenVersion = 1): Promise<string> {
    if (
      !Number.isSafeInteger(userId) ||
      userId <= 0 ||
      !Number.isSafeInteger(tokenVersion) ||
      tokenVersion < 1
    ) {
      throw new UnauthorizedException('Invalid authenticated user');
    }

    const issuedAt = Math.floor(Date.now() / 1000);
    const expiresAt = issuedAt + configuredTtl();
    return new SignJWT({ tokenVersion })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(String(userId))
      .setIssuedAt(issuedAt)
      .setExpirationTime(expiresAt)
      .sign(configuredSecret());
  }

  async verify(token: string): Promise<VerifiedToken> {
    if (!token || token.length > 4096) {
      throw new UnauthorizedException('Invalid access token');
    }

    try {
      const { payload } = await jwtVerify(token, configuredSecret(), {
        algorithms: ['HS256'],
      });
      const userId = Number(payload.sub);
      const issuedAt = payload.iat;
      const expiresAt = payload.exp;
      const tokenVersion = payload.tokenVersion;
      if (
        !Number.isSafeInteger(userId) ||
        userId <= 0 ||
        typeof issuedAt !== 'number' ||
        typeof expiresAt !== 'number' ||
        typeof tokenVersion !== 'number' ||
        !Number.isSafeInteger(tokenVersion) ||
        tokenVersion < 1
      ) {
        throw new UnauthorizedException('Invalid access token');
      }
      return { expiresAt, issuedAt, tokenVersion, userId };
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      if (error instanceof ServiceUnavailableException) throw error;
      throw new UnauthorizedException('Invalid access token');
    }
  }
}
