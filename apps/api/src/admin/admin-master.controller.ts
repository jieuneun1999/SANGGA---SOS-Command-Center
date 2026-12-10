import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Optional,
  Param,
  Patch,
  Post,
  Put,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';

import { Role, type AuthenticatedRequest } from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { CorrelationContext } from '../common/correlation-context.js';
import { parsePositiveAdminId, type AdminValidationResult } from './admin.contract.js';
import {
  parseCapabilityCode,
  validateAssignCapabilityPayload,
  validateCreateHoldingPayload,
  validateCreateResponderPayload,
  validateUpdateResponderPayload,
} from './admin-master.contract.js';
import { AdminMasterRepository } from './admin-master.repository.js';

function unwrap<T>(result: AdminValidationResult<T>, message: string): T {
  if (!result.success) throw new BadRequestException({ message, errors: result.errors });
  return result.data;
}

@Controller('api/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminMasterController {
  constructor(
    private readonly repository: AdminMasterRepository,
    @Optional() private readonly correlation?: CorrelationContext,
  ) {}

  @Get('reference')
  reference() {
    return this.repository.referenceData();
  }

  @Get('backup')
  backup() {
    return this.repository.backupSnapshot();
  }

  @Get('responders')
  listResponders() {
    return this.repository.listResponders();
  }

  @Post('responders')
  @HttpCode(HttpStatus.CREATED)
  createResponder(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const input = unwrap(validateCreateResponderPayload(body), 'Invalid responder payload');
    return this.repository.createResponder(input, this.actor(request), this.correlationId());
  }

  @Patch('responders/:responderId')
  updateResponder(@Param('responderId') id: string, @Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const input = unwrap(validateUpdateResponderPayload(body), 'Invalid responder update payload');
    return this.repository.updateResponder(this.id(id, 'responderId'), input, this.actor(request), this.correlationId());
  }

  @Delete('responders/:responderId')
  deleteResponder(@Param('responderId') id: string, @Req() request: AuthenticatedRequest) {
    return this.repository.deleteResponder(this.id(id, 'responderId'), this.actor(request), this.correlationId());
  }

  @Put('responders/:responderId/capabilities/:capabilityCode')
  assignCapability(
    @Param('responderId') id: string,
    @Param('capabilityCode') code: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const input = unwrap(validateAssignCapabilityPayload(body), 'Invalid capability payload');
    return this.repository.assignCapability(
      this.id(id, 'responderId'), this.capability(code), input, this.actor(request), this.correlationId());
  }

  @Delete('responders/:responderId/capabilities/:capabilityCode')
  removeCapability(
    @Param('responderId') id: string,
    @Param('capabilityCode') code: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.repository.removeCapability(
      this.id(id, 'responderId'), this.capability(code), this.actor(request), this.correlationId());
  }

  @Delete('teams/:teamId')
  deleteTeam(@Param('teamId') id: string, @Req() request: AuthenticatedRequest) {
    return this.repository.deleteTeam(this.id(id, 'teamId'), this.actor(request), this.correlationId());
  }

  @Delete('vehicles/:vehicleId')
  deleteVehicle(@Param('vehicleId') id: string, @Req() request: AuthenticatedRequest) {
    return this.repository.deleteVehicle(this.id(id, 'vehicleId'), this.actor(request), this.correlationId());
  }

  @Delete('resources/:resourceId')
  deleteResource(@Param('resourceId') id: string, @Req() request: AuthenticatedRequest) {
    return this.repository.deleteResource(this.id(id, 'resourceId'), this.actor(request), this.correlationId());
  }

  @Post('inventory-holdings')
  @HttpCode(HttpStatus.CREATED)
  createHolding(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const input = unwrap(validateCreateHoldingPayload(body), 'Invalid inventory holding payload');
    return this.repository.createHolding(input, this.actor(request), this.correlationId());
  }

  @Delete('inventory-holdings/:inventoryId')
  deleteHolding(@Param('inventoryId') id: string, @Req() request: AuthenticatedRequest) {
    return this.repository.deleteHolding(this.id(id, 'inventoryId'), this.actor(request), this.correlationId());
  }

  private id(value: string, label: string): number {
    const id = parsePositiveAdminId(value);
    if (id === null) throw new BadRequestException({ message: `${label} must be a positive safe integer` });
    return id;
  }

  private capability(value: string): string {
    const code = parseCapabilityCode(value);
    if (!code) throw new BadRequestException({ message: 'capabilityCode is invalid' });
    return code;
  }

  private actor(request: AuthenticatedRequest): number {
    const userId = request.user?.userId;
    if (!userId || !Number.isSafeInteger(userId) || userId <= 0) {
      throw new UnauthorizedException('Authentication is required');
    }
    return userId;
  }

  private correlationId(): string {
    return this.correlation?.current() ?? randomUUID();
  }
}
