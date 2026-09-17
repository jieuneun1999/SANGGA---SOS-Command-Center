import {
  BadRequestException,
  Controller,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common';

import { Role } from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { validateAssetQuery } from './assets.contract.js';
import { AssetsService } from './assets.service.js';
import type { AssetQuery } from './assets.types.js';

const OPERATIONAL_READ_ROLES = [Role.OPERATOR, Role.RESOURCE_MANAGER, Role.ADMIN] as const;

function parseQuery(query: unknown): AssetQuery {
  const validation = validateAssetQuery(query);
  if (!validation.success) {
    throw new BadRequestException({ message: 'Invalid asset query', errors: validation.errors });
  }
  return validation.data;
}

@Controller('api/assets')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...OPERATIONAL_READ_ROLES)
export class AssetsController {
  constructor(private readonly service: AssetsService) {}

  @Get('teams')
  listTeams(@Query() query: Record<string, unknown>) {
    return this.service.listTeams(parseQuery(query));
  }

  @Get('responders')
  listResponders(@Query() query: Record<string, unknown>) {
    return this.service.listResponders(parseQuery(query));
  }

  @Get('vehicles')
  listVehicles(@Query() query: Record<string, unknown>) {
    return this.service.listVehicles(parseQuery(query));
  }
}

@Controller('api/facilities')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...OPERATIONAL_READ_ROLES)
export class FacilitiesController {
  constructor(private readonly service: AssetsService) {}

  @Get('evacuation-centers')
  listEvacuationCenters(@Query() query: Record<string, unknown>) {
    return this.service.listEvacuationCenters(parseQuery(query));
  }

  @Get('hospitals')
  listHospitals(@Query() query: Record<string, unknown>) {
    return this.service.listHospitals(parseQuery(query));
  }
}
