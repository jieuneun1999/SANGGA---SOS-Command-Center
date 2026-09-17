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
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';

import { Role, type AuthenticatedActor, type AuthenticatedRequest } from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import {
  parsePositiveInventoryId,
  validateInventoryQuery,
  validateIssueStockPayload,
  validateReceiveStockPayload,
  validateTransferStockPayload,
} from './resources.contract.js';
import { ResourcesService } from './resources.service.js';
import type { InventoryQuery } from './resources.types.js';

@Controller('api/resources')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.OPERATOR, Role.RESOURCE_MANAGER, Role.ADMIN)
export class ResourcesController {
  constructor(private readonly service: ResourcesService) {}

  @Get('inventory')
  listInventory(@Query() query: Record<string, unknown>) {
    return this.service.listInventory(this.parseQuery(query));
  }

  @Get('inventory/:inventoryId/movements')
  listMovements(@Param('inventoryId') value: string) {
    return this.service.listMovements(this.requireId(value));
  }

  @Get('inventory/:inventoryId')
  async detail(@Param('inventoryId') value: string) {
    const inventoryId = this.requireId(value);
    const detail = await this.service.findInventory(inventoryId);
    if (!detail) throw new NotFoundException('Inventory was not found');
    return detail;
  }

  @Post('receive')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.RESOURCE_MANAGER, Role.ADMIN)
  receive(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const validation = validateReceiveStockPayload(body);
    if (!validation.success) throw this.invalidPayload(validation.errors);
    return this.service.receiveStock(validation.data, this.actor(request));
  }

  @Post('issue')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.RESOURCE_MANAGER, Role.ADMIN)
  issue(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const validation = validateIssueStockPayload(body);
    if (!validation.success) throw this.invalidPayload(validation.errors);
    return this.service.issueStock(validation.data, this.actor(request));
  }

  @Post('transfer')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.RESOURCE_MANAGER, Role.ADMIN)
  transfer(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const validation = validateTransferStockPayload(body);
    if (!validation.success) throw this.invalidPayload(validation.errors);
    return this.service.transferStock(validation.data, this.actor(request));
  }

  private parseQuery(query: Record<string, unknown>): InventoryQuery {
    const validation = validateInventoryQuery(query);
    if (!validation.success) {
      throw new BadRequestException({ message: 'Invalid inventory query', errors: validation.errors });
    }
    return validation.data;
  }

  private requireId(value: string): number {
    const id = parsePositiveInventoryId(value);
    if (id === null) throw new BadRequestException({ message: 'inventoryId must be a positive safe integer' });
    return id;
  }

  private invalidPayload(errors: string[]): BadRequestException {
    return new BadRequestException({ message: 'Invalid resource payload', errors });
  }

  private actor(request: AuthenticatedRequest): AuthenticatedActor {
    if (!request.user) throw new UnauthorizedException('Authentication is required');
    return request.user;
  }
}
