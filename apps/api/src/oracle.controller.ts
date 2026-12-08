import { Controller, Get, Post, UseGuards } from '@nestjs/common';

import { Role } from './auth/auth.types.js';
import { JwtAuthGuard } from './auth/jwt-auth.guard.js';
import { Roles } from './auth/roles.decorator.js';
import { RolesGuard } from './auth/roles.guard.js';
import { OracleService } from './oracle-feasibility.service.js';

@Controller('oracle')
export class OracleController {
  constructor(private readonly oracleService: OracleService) {}

  @Get('health')
  getHealth() {
    return this.oracleService.getHealth();
  }

  @Post('feasibility/read-write')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  runReadWriteProbe() {
    return this.oracleService.runReadWriteProbe();
  }

  @Get('feasibility/spatial')
  runSpatialProbe() {
    return this.oracleService.runSpatialProbe();
  }

  @Get('feasibility/vector')
  runVectorProbe() {
    return this.oracleService.runVectorProbe();
  }
}
