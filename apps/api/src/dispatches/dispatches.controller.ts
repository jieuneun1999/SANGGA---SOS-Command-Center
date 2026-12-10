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

import {
  Role,
  type AuthenticatedActor,
  type AuthenticatedRequest,
} from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { ResourcesService } from '../resources/resources.service.js';
import {
  parsePositiveAllocationId,
  validateIssueReservedQuantityPayload,
  validateReserveForDispatchPayload,
} from '../resources/resources.contract.js';
import {
  normalizeIdempotencyKey,
  parsePositiveDispatchId,
  validateApproveDispatchPayload,
  validateCancelDispatchPayload,
  validateCreateDispatchPayload,
  validateLifecycleCommandPayload,
} from './dispatch.contract.js';
import { DispatchService } from './dispatch.service.js';

@Controller('api/dispatches')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.OPERATOR, Role.ADMIN)
export class DispatchesController {
  constructor(
    private readonly service: DispatchService,
    private readonly resources: ResourcesService,
  ) {}

  @Get()
  list(): ReturnType<DispatchService['list']> {
    return this.service.list();
  }

  @Get(':dispatchId/timeline')
  async timeline(@Param('dispatchId') value: string) {
    const dispatchId = this.requireId(value);
    const result = await this.service.getTimeline(dispatchId);
    if (!result) throw new NotFoundException('Dispatch was not found');
    return result;
  }

  @Get(':dispatchId')
  async detail(@Param('dispatchId') value: string) {
    const dispatchId = this.requireId(value);
    const result = await this.service.findById(dispatchId);
    if (!result) throw new NotFoundException('Dispatch was not found');
    return result;
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const validation = validateCreateDispatchPayload(body);
    if (!validation.success) throw this.invalidPayload(validation.errors);
    return this.service.createRecommendation(
      validation.data,
      this.actor(request),
      this.idempotencyKey(request),
    );
  }

  @Post(':dispatchId/approve')
  @HttpCode(HttpStatus.OK)
  approve(
    @Param('dispatchId') value: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const dispatchId = this.requireId(value);
    const validation = validateApproveDispatchPayload(body);
    if (!validation.success) throw this.invalidPayload(validation.errors);
    return this.service.approve(
      dispatchId,
      validation.data,
      this.actor(request),
      this.idempotencyKey(request),
    );
  }

  @Post(':dispatchId/en-route')
  @HttpCode(HttpStatus.OK)
  enRoute(
    @Param('dispatchId') value: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const dispatchId = this.requireId(value);
    const validation = validateLifecycleCommandPayload(body);
    if (!validation.success) throw this.invalidPayload(validation.errors);
    return this.service.markEnRoute(
      dispatchId,
      this.actor(request),
      this.idempotencyKey(request),
    );
  }

  @Post(':dispatchId/arrived')
  @HttpCode(HttpStatus.OK)
  arrived(
    @Param('dispatchId') value: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const dispatchId = this.requireId(value);
    const validation = validateLifecycleCommandPayload(body);
    if (!validation.success) throw this.invalidPayload(validation.errors);
    return this.service.markArrived(
      dispatchId,
      this.actor(request),
      this.idempotencyKey(request),
    );
  }

  @Post(':dispatchId/complete')
  @HttpCode(HttpStatus.OK)
  complete(
    @Param('dispatchId') value: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const dispatchId = this.requireId(value);
    const validation = validateLifecycleCommandPayload(body);
    if (!validation.success) throw this.invalidPayload(validation.errors);
    return this.service.complete(
      dispatchId,
      this.actor(request),
      this.idempotencyKey(request),
    );
  }

  @Post(':dispatchId/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(
    @Param('dispatchId') value: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const dispatchId = this.requireId(value);
    const validation = validateCancelDispatchPayload(body);
    if (!validation.success) throw this.invalidPayload(validation.errors);
    return this.service.cancel(
      dispatchId,
      validation.data,
      this.actor(request),
      this.idempotencyKey(request),
    );
  }

  @Post(':dispatchId/supplies')
  @HttpCode(HttpStatus.CREATED)
  @Roles(Role.OPERATOR, Role.ADMIN)
  loadSupplies(
    @Param('dispatchId') dispatchValue: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const dispatchId = this.requireId(dispatchValue);
    const fields = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
    const resourceCode = typeof fields.resourceCode === 'string' ? fields.resourceCode.trim() : '';
    const quantity = fields.quantity;
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{1,127}$/.test(resourceCode)) {
      throw this.invalidPayload(['resourceCode is invalid']);
    }
    if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity <= 0 || Math.round(quantity * 100) !== quantity * 100) {
      throw this.invalidPayload(['quantity must be a positive number with at most 2 decimals']);
    }
    return this.resources.loadTeamAndReserve({ dispatchId, resourceCode, quantity }, this.actor(request));
  }

  @Post(':dispatchId/allocations')
  @HttpCode(HttpStatus.CREATED)
  @Roles(Role.OPERATOR, Role.ADMIN)
  reserveAllocation(
    @Param('dispatchId') dispatchValue: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const dispatchId = this.requireId(dispatchValue);
    const fields =
      body && typeof body === 'object' && !Array.isArray(body)
        ? (body as Record<string, unknown>)
        : {};
    const validation = validateReserveForDispatchPayload({ ...fields, dispatchId });
    if (!validation.success) throw this.invalidPayload(validation.errors);
    return this.resources.reserveForDispatch(validation.data, this.actor(request));
  }

  @Post(':dispatchId/allocations/:allocationId/issue')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.OPERATOR, Role.ADMIN)
  issueReservedAllocation(
    @Param('dispatchId') dispatchValue: string,
    @Param('allocationId') allocationValue: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const dispatchId = this.requireId(dispatchValue);
    const allocationId = parsePositiveAllocationId(allocationValue);
    if (allocationId === null) {
      throw new BadRequestException({
        message: 'allocationId must be a positive safe integer',
      });
    }
    const validation = validateIssueReservedQuantityPayload(body);
    if (!validation.success) throw this.invalidPayload(validation.errors);
    return this.resources.issueReservedForDispatch(
      { dispatchId, allocationId, quantity: validation.data.quantity },
      this.actor(request),
    );
  }

  @Post(':dispatchId/allocations/:allocationId/release')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.OPERATOR, Role.ADMIN)
  releaseReservedAllocation(
    @Param('dispatchId') dispatchValue: string,
    @Param('allocationId') allocationValue: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const dispatchId = this.requireId(dispatchValue);
    const allocationId = parsePositiveAllocationId(allocationValue);
    if (allocationId === null) {
      throw new BadRequestException({
        message: 'allocationId must be a positive safe integer',
      });
    }
    const validation = validateLifecycleCommandPayload(body);
    if (!validation.success) throw this.invalidPayload(validation.errors);
    return this.resources.releaseReservationForDispatch(
      { dispatchId, allocationId },
      this.actor(request),
    );
  }

  private requireId(value: string): number {
    const dispatchId = parsePositiveDispatchId(value);
    if (dispatchId === null) {
      throw new BadRequestException({
        message: 'dispatchId must be a positive safe integer',
      });
    }
    return dispatchId;
  }

  private invalidPayload(errors: string[]): BadRequestException {
    return new BadRequestException({
      message: 'Invalid dispatch payload',
      errors,
    });
  }

  private idempotencyKey(request: AuthenticatedRequest): string {
    const headers = request.headers as unknown as Record<
      string,
      string | string[] | undefined
    >;
    const value = headers['idempotency-key'];
    if (Array.isArray(value) || !normalizeIdempotencyKey(value)) {
      throw this.invalidPayload(['Idempotency-Key must be a UUID']);
    }
    return normalizeIdempotencyKey(value) as string;
  }

  private actor(request: AuthenticatedRequest): AuthenticatedActor {
    if (!request.user)
      throw new UnauthorizedException('Authentication is required');
    return request.user;
  }
}
