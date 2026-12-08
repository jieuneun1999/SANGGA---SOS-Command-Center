import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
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
import {
  parsePositiveAdminId,
  validateAuditQuery,
  validateCreateResourcePayload,
  validateCreateStaffPayload,
  validateCreateTeamPayload,
  validateCreateVehiclePayload,
  validateResetPasswordPayload,
  validateStaffQuery,
  validateUpdateResourcePayload,
  validateUpdateStaffPayload,
  validateUpdateTeamPayload,
  validateUpdateVehiclePayload,
  type AdminValidationResult,
} from './admin.contract.js';
import { AdminService } from './admin.service.js';

function unwrap<T>(result: AdminValidationResult<T>, message: string): T {
  if (!result.success) {
    throw new BadRequestException({ message, errors: result.errors });
  }
  return result.data;
}

@Controller('api/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminController {
  constructor(private readonly service: AdminService) {}

  @Get('staff')
  listStaff(@Query() query: Record<string, unknown>) {
    return this.service.listStaff(
      unwrap(validateStaffQuery(query), 'Invalid staff query'),
    );
  }

  @Get('staff/:userId')
  async getStaff(@Param('userId') value: string) {
    const userId = this.requireId(value, 'userId');
    const staff = await this.service.findStaffById(userId);
    if (!staff) throw new NotFoundException('Staff user was not found');
    return staff;
  }

  @Post('staff')
  @HttpCode(HttpStatus.CREATED)
  createStaff(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    return this.service.createStaff(
      unwrap(validateCreateStaffPayload(body), 'Invalid staff payload'),
      this.actor(request),
    );
  }

  @Patch('staff/:userId')
  @HttpCode(HttpStatus.OK)
  updateStaff(
    @Param('userId') value: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const userId = this.requireId(value, 'userId');
    return this.service.updateStaff(
      userId,
      unwrap(validateUpdateStaffPayload(body), 'Invalid staff update payload'),
      this.actor(request),
    );
  }

  @Post('staff/:userId/reset-password')
  @HttpCode(HttpStatus.OK)
  resetStaffPassword(
    @Param('userId') value: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const userId = this.requireId(value, 'userId');
    const payload = unwrap(
      validateResetPasswordPayload(body),
      'Invalid password reset payload',
    );
    return this.service.resetStaffPassword(
      userId,
      payload.password,
      this.actor(request),
    );
  }

  @Get('audit')
  listAudit(@Query() query: Record<string, unknown>) {
    return this.service.listAudit(
      unwrap(validateAuditQuery(query), 'Invalid audit query'),
    );
  }

  @Post('teams')
  @HttpCode(HttpStatus.CREATED)
  createTeam(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    return this.service.createTeam(
      unwrap(validateCreateTeamPayload(body), 'Invalid team payload'),
      this.actor(request),
    );
  }

  @Patch('teams/:teamId')
  @HttpCode(HttpStatus.OK)
  updateTeam(
    @Param('teamId') value: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const teamId = this.requireId(value, 'teamId');
    return this.service.updateTeam(
      teamId,
      unwrap(validateUpdateTeamPayload(body), 'Invalid team update payload'),
      this.actor(request),
    );
  }

  @Post('vehicles')
  @HttpCode(HttpStatus.CREATED)
  createVehicle(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    return this.service.createVehicle(
      unwrap(validateCreateVehiclePayload(body), 'Invalid vehicle payload'),
      this.actor(request),
    );
  }

  @Patch('vehicles/:vehicleId')
  @HttpCode(HttpStatus.OK)
  updateVehicle(
    @Param('vehicleId') value: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const vehicleId = this.requireId(value, 'vehicleId');
    return this.service.updateVehicle(
      vehicleId,
      unwrap(
        validateUpdateVehiclePayload(body),
        'Invalid vehicle update payload',
      ),
      this.actor(request),
    );
  }

  @Get('resources')
  listResources() {
    return this.service.listResources();
  }

  @Post('resources')
  @HttpCode(HttpStatus.CREATED)
  createResource(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    return this.service.createResource(
      unwrap(validateCreateResourcePayload(body), 'Invalid resource payload'),
      this.actor(request),
    );
  }

  @Patch('resources/:resourceId')
  @HttpCode(HttpStatus.OK)
  updateResource(
    @Param('resourceId') value: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const resourceId = this.requireId(value, 'resourceId');
    return this.service.updateResource(
      resourceId,
      unwrap(
        validateUpdateResourcePayload(body),
        'Invalid resource update payload',
      ),
      this.actor(request),
    );
  }

  private requireId(value: string, label: string): number {
    const id = parsePositiveAdminId(value);
    if (id === null) {
      throw new BadRequestException({
        message: `${label} must be a positive safe integer`,
      });
    }
    return id;
  }

  private actor(request: AuthenticatedRequest): AuthenticatedActor {
    if (!request.user) {
      throw new UnauthorizedException('Authentication is required');
    }
    return request.user;
  }
}
