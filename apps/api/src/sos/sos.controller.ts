import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  InternalServerErrorException,
  NotFoundException,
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
import { mapOracleError } from '../common/oracle-error-map.js';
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

function extractTrackingTokenHeader(
  headers: Record<string, string | string[] | undefined>,
): string | null {
  const raw = headers['x-sos-tracking-token'];
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 256) {
    return null;
  }
  return trimmed;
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
    } catch (error) {
      if (error instanceof HttpException || mapOracleError(error) !== null) {
        throw error;
      }
      throw new InternalServerErrorException('Unable to persist SOS report');
    }
  }

  @Get(':sosReportId/status')
  async status(
    @Param('sosReportId') sosReportId: string,
    @Req() request: { headers: Record<string, string | string[] | undefined> },
  ) {
    const id = parsePositiveId(sosReportId);
    if (id === null) {
      throw new BadRequestException({
        message: 'sosReportId must be a positive integer',
      });
    }

    const trackingToken = extractTrackingTokenHeader(request.headers);
    if (!trackingToken) {
      throw new NotFoundException('Report status is unavailable');
    }

    return this.service.getCitizenStatus(id, trackingToken);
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
    } catch (error) {
      if (error instanceof HttpException || mapOracleError(error) !== null) {
        throw error;
      }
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
