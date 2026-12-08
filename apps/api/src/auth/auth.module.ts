import { Global, Module } from '@nestjs/common';

import { OracleModule } from '../oracle/oracle.module.js';
import { CommonModule } from '../common/common.module.js';
import { AuthController } from './auth.controller.js';
import { AUTH_REPOSITORY, AuthService } from './auth.service.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { JwtTokenService } from './jwt-token.service.js';
import {
  getLoginRateLimitOptions,
  LOGIN_RATE_LIMITER_OPTIONS,
  LoginRateLimiter,
} from './login-rate-limiter.js';
import { OracleAuthRepository } from './oracle-auth.repository.js';
import { RolesGuard } from './roles.guard.js';
import { SessionRevocationService } from './session-revocation.service.js';

@Global()
@Module({
  imports: [OracleModule, CommonModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtTokenService,
    SessionRevocationService,
    {
      provide: LOGIN_RATE_LIMITER_OPTIONS,
      useFactory: getLoginRateLimitOptions,
    },
    LoginRateLimiter,
    JwtAuthGuard,
    RolesGuard,
    OracleAuthRepository,
    {
      provide: AUTH_REPOSITORY,
      useExisting: OracleAuthRepository,
    },
  ],
  exports: [
    AuthService,
    JwtTokenService,
    JwtAuthGuard,
    RolesGuard,
    SessionRevocationService,
    AUTH_REPOSITORY,
  ],
})
export class AuthModule {}
