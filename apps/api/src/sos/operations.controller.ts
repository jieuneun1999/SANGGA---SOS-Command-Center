import {
  Controller,
  Get,
  InternalServerErrorException,
  UseGuards,
} from '@nestjs/common';

import { Role } from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { OperationsService } from './operations.service.js';

@Controller('api')
export class OperationsController {
  constructor(private readonly service: OperationsService) {}

  @Get('operations/snapshot')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OPERATOR, Role.ADMIN)
  async snapshot() {
    try {
      return await this.service.getSnapshot();
    } catch {
      throw new InternalServerErrorException(
        'Unable to load the operational snapshot',
      );
    }
  }

  @Get('public/facilities')
  async publicFacilities() {
    try {
      return await this.service.getPublicFacilities();
    } catch {
      throw new InternalServerErrorException(
        'Unable to load public facilities',
      );
    }
  }
}
