import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { OracleModule } from '../oracle/oracle.module.js';
import { SpatialController } from './spatial.controller.js';
import { OracleSpatialRepository } from './spatial.repository.js';
import { SpatialService } from './spatial.service.js';
import { SPATIAL_REPOSITORY } from './spatial.types.js';

@Module({
  imports: [AuthModule, OracleModule],
  controllers: [SpatialController],
  providers: [
    SpatialService,
    OracleSpatialRepository,
    { provide: SPATIAL_REPOSITORY, useExisting: OracleSpatialRepository },
  ],
  exports: [SpatialService, SPATIAL_REPOSITORY],
})
export class SpatialModule {}
