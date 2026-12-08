import {
  Inject,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';

import { JwtTokenService } from './jwt-token.service.js';
import { SessionRevocationService } from './session-revocation.service.js';
import {
  isStaffRole,
  type AuthenticatedActor,
  type AuthUserRecord,
  type LoginInput,
  type LoginResponse,
  toRole,
} from './auth.types.js';

export const AUTH_REPOSITORY = Symbol('AUTH_REPOSITORY');

export interface AuthRepository {
  findActiveById(userId: number): Promise<AuthUserRecord | null>;
  findByUsername(username: string): Promise<AuthUserRecord | null>;
  updateLastLogin(userId: number): Promise<void>;
  incrementTokenVersion?(userId: number): Promise<void>;
}

function safeActor(user: AuthUserRecord): AuthenticatedActor {
  const role = toRole(user.roleCode.toUpperCase());
  if (!role || !isStaffRole(role)) {
    throw new UnauthorizedException('Invalid authenticated user');
  }
  return {
    userId: user.userId,
    username: user.username,
    email: user.email,
    displayName: user.displayName,
    role,
  };
}

function normalizedTokenVersion(user: AuthUserRecord): number {
  const version = user.tokenVersion ?? 1;
  return Number.isSafeInteger(version) && version >= 1 ? version : 1;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(AUTH_REPOSITORY) private readonly repository: AuthRepository,
    private readonly tokens: JwtTokenService,
    @Optional() private readonly sessionRevocation?: SessionRevocationService,
  ) {}

  async login(input: LoginInput): Promise<LoginResponse> {
    const user = await this.repository.findByUsername(input.username);
    const role = user ? toRole(user.roleCode.toUpperCase()) : null;
    let valid = false;

    if (
      user?.statusCode.toUpperCase() === 'ACTIVE' &&
      role &&
      isStaffRole(role) &&
      user.passwordHash
    ) {
      try {
        valid = await bcrypt.compare(input.password, user.passwordHash);
      } catch {
        valid = false;
      }
    }

    if (!user || !valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const actor = safeActor(user);
    const expiresIn = this.tokens.expiresIn;
    const accessToken = await this.tokens.sign(
      user.userId,
      normalizedTokenVersion(user),
    );
    await this.repository.updateLastLogin(user.userId);
    return {
      accessToken,
      expiresIn,
      tokenType: 'Bearer',
      user: actor,
    };
  }

  async issueToken(user: AuthUserRecord): Promise<string> {
    safeActor(user);
    return this.tokens.sign(user.userId, normalizedTokenVersion(user));
  }

  async authenticateToken(token: string): Promise<AuthenticatedActor> {
    const claims = await this.tokens.verify(token);
    const user = await this.repository.findActiveById(claims.userId);
    if (!user || user.statusCode.toUpperCase() !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid access token');
    }

    if (normalizedTokenVersion(user) !== claims.tokenVersion) {
      throw new UnauthorizedException('Invalid access token');
    }

    const role = toRole(user.roleCode.toUpperCase());
    if (!role || !isStaffRole(role)) {
      throw new UnauthorizedException('Invalid access token');
    }

    return safeActor(user);
  }

  async logout(userId: number): Promise<{ status: 'ok' }> {
    if (!Number.isSafeInteger(userId) || userId <= 0) {
      throw new UnauthorizedException('Authentication is required');
    }
    await this.repository.incrementTokenVersion?.(userId);
    this.sessionRevocation?.disconnectUser(userId);
    return { status: 'ok' };
  }
}
