import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Role, type AuthenticatedActor, type AuthenticatedRequest } from '../auth/auth.types.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import {
  parsePositiveIncidentId,
  validateCreateFromReportPayload,
  validateLinkReportPayload,
  validatePriorityPayload,
  validateStatusPayload,
} from './incident.contract.js';
import { IncidentService } from './incident.service.js';

@Controller('api/incidents')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.OPERATOR, Role.ADMIN)
export class IncidentsController {
  constructor(private readonly service: IncidentService) {}

  @Get()
  list(): ReturnType<IncidentService['list']> {
    return this.service.list();
  }

  @Get(':incidentId/timeline')
  async timeline(@Param('incidentId') value: string) {
    const incidentId = this.requireId(value);
    const result = await this.service.getTimeline(incidentId);
    if (!result) throw new NotFoundException('Incident was not found');
    return result;
  }

  @Get(':incidentId')
  async detail(@Param('incidentId') value: string) {
    const incidentId = this.requireId(value);
    const result = await this.service.findById(incidentId);
    if (!result) throw new NotFoundException('Incident was not found');
    return result;
  }

  @Post('from-report')
  @HttpCode(HttpStatus.CREATED)
  createFromReport(
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const validation = validateCreateFromReportPayload(body);
    if (!validation.success) throw this.invalidPayload(validation.errors);
    return this.service.createFromReport(validation.data, this.actor(request));
  }

  @Post(':incidentId/reports')
  @HttpCode(HttpStatus.OK)
  linkReport(
    @Param('incidentId') value: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const incidentId = this.requireId(value);
    const validation = validateLinkReportPayload(body);
    if (!validation.success) throw this.invalidPayload(validation.errors);
    return this.service.linkReport(
      incidentId,
      validation.data,
      this.actor(request),
    );
  }

  @Post(':incidentId/priority')
  @HttpCode(HttpStatus.OK)
  setPriority(
    @Param('incidentId') value: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const incidentId = this.requireId(value);
    const validation = validatePriorityPayload(body);
    if (!validation.success) throw this.invalidPayload(validation.errors);
    return this.service.setPriority(
      incidentId,
      validation.data,
      this.actor(request),
    );
  }

  @Post(':incidentId/status')
  @HttpCode(HttpStatus.OK)
  transitionStatus(
    @Param('incidentId') value: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const incidentId = this.requireId(value);
    const validation = validateStatusPayload(body);
    if (!validation.success) throw this.invalidPayload(validation.errors);
    return this.service.transitionStatus(
      incidentId,
      validation.data,
      this.actor(request),
    );
  }

  private requireId(value: string): number {
    const id = parsePositiveIncidentId(value);
    if (id === null) {
      throw new BadRequestException({
        message: 'incidentId must be a positive safe integer',
      });
    }
    return id;
  }

  private invalidPayload(errors: string[]): BadRequestException {
    return new BadRequestException({
      message: 'Invalid incident payload',
      errors,
    });
  }

  private actor(request: AuthenticatedRequest): AuthenticatedActor {
    if (!request.user) throw new UnauthorizedException('Authentication is required');
    return request.user;
  }
}
