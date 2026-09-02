import { Controller, Get, Post } from '@nestjs/common';
import { OracleService } from './oracle-feasibility.service.js';

@Controller('oracle')
export class OracleController {
  constructor(private readonly oracleService: OracleService) {}

  @Get('health')
  getHealth() {
    return this.oracleService.getHealth();
  }

  @Post('feasibility/read-write')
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
