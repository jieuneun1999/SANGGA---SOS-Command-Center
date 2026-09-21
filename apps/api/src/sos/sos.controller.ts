import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  InternalServerErrorException,
  Param,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';

import {
  Role,
  type AuthenticatedActor,
  type AuthenticatedRequest,
} from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { validateSosPayload } from './sos.contract.js';
import { SosService } from './sos.service.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parsePositiveId(value: string): number | null {
  if (!/^[1-9]\d*$/.test(value)) {
    return null;
  }
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

@Controller('api/sos')
export class SosController {
  constructor(private readonly service: SosService) {}

  @Post()
  async create(@Body() body: unknown) {
    const validation = validateSosPayload(body);
    if (!validation.success) {
      throw new BadRequestException({
        message: 'Invalid SOS payload',
        errors: validation.errors,
      });
    }

    try {
      return await this.service.createReport(validation.data);
    } catch {
      throw new InternalServerErrorException('Unable to persist SOS report');
    }
  }

  @Post(':sosReportId/acknowledge')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OPERATOR, Role.ADMIN)
  async acknowledge(
    @Param('sosReportId') sosReportId: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const id = parsePositiveId(sosReportId);
    if (id === null) {
      throw new BadRequestException({
        message: 'sosReportId must be a positive integer',
      });
    }

    if (body !== undefined && (!isRecord(body) || Object.keys(body).length > 0)) {
      throw new BadRequestException({
        message: 'Acknowledgement body must be empty',
      });
    }

    try {
      return await this.service.acknowledge(id, this.actor(request).userId);
    } catch {
      throw new InternalServerErrorException(
        'Unable to acknowledge SOS report',
      );
    }
  }

  private actor(request: AuthenticatedRequest): AuthenticatedActor {
    if (!request.user) throw new UnauthorizedException('Authentication is required');
    return request.user;
  }
}
