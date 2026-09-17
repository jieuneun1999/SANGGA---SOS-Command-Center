import {
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';

import { JwtTokenService } from './jwt-token.service.js';
import {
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
}

function safeActor(user: AuthUserRecord): AuthenticatedActor {
  const role = toRole(user.roleCode.toUpperCase());
  if (!role) throw new UnauthorizedException('Invalid authenticated user');
  return {
    userId: user.userId,
    username: user.username,
    email: user.email,
    displayName: user.displayName,
    role,
  };
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(AUTH_REPOSITORY) private readonly repository: AuthRepository,
    private readonly tokens: JwtTokenService,
  ) {}

  async login(input: LoginInput): Promise<LoginResponse> {
    const user = await this.repository.findByUsername(input.username);
    let valid = false;

    if (user?.statusCode.toUpperCase() === 'ACTIVE' && user.passwordHash) {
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
    const accessToken = await this.tokens.sign(user.userId);
    await this.repository.updateLastLogin(user.userId);
    return {
      accessToken,
      expiresIn,
      tokenType: 'Bearer',
      user: actor,
    };
  }

  async issueToken(user: AuthUserRecord): Promise<string> {
    return this.tokens.sign(user.userId);
  }

  async authenticateToken(token: string): Promise<AuthenticatedActor> {
    const claims = await this.tokens.verify(token);
    const user = await this.repository.findActiveById(claims.userId);
    if (!user || user.statusCode.toUpperCase() !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid access token');
    }
    return safeActor(user);
  }
}
