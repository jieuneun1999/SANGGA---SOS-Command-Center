import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';

import { AuthService } from './auth.service.js';
import type { AuthenticatedRequest } from './auth.types.js';
import { extractLoginUsername, validateLoginPayload } from './auth.contract.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import {
  buildLoginRateLimitKey,
  LoginRateLimiter,
} from './login-rate-limiter.js';

@Controller('api/auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly loginRateLimiter: LoginRateLimiter,
  ) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    const key = buildLoginRateLimitKey(
      extractLoginUsername(body),
      request.ip,
    );
    const decision = this.loginRateLimiter.consume(key);
    if (!decision.allowed) {
      response.setHeader('Retry-After', String(decision.retryAfterSeconds));
      response.status(HttpStatus.TOO_MANY_REQUESTS);
      return {
        error: {
          code: 'AUTH_RATE_LIMITED',
          correlationId: request.correlationId ?? 'request-unidentified',
          message: 'Too many login attempts. Try again later.',
          retryable: true,
        },
      };
    }

    const validation = validateLoginPayload(body);
    if (!validation.success) {
      throw new BadRequestException({
        message: 'Invalid login payload',
        errors: validation.errors,
      });
    }
    return this.authService.login(validation.data);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() request: AuthenticatedRequest) {
    return { user: request.user };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  logout(@Req() request: AuthenticatedRequest) {
    if (!request.user) {
      throw new UnauthorizedException('Authentication is required');
    }
    return this.authService.logout(request.user.userId);
  }
}
