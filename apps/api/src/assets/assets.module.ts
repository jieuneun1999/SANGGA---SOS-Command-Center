import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { OracleModule } from '../oracle/oracle.module.js';
import { ASSETS_REPOSITORY } from './assets.types.js';
import { AssetsController, FacilitiesController } from './assets.controller.js';
import { OracleAssetsRepository } from './assets.repository.js';
import { AssetsService } from './assets.service.js';

@Module({
  imports: [AuthModule, OracleModule],
  controllers: [AssetsController, FacilitiesController],
  providers: [
    AssetsService,
    OracleAssetsRepository,
    {
      provide: ASSETS_REPOSITORY,
      useExisting: OracleAssetsRepository,
    },
  ],
  exports: [AssetsService, ASSETS_REPOSITORY],
})
export class AssetsModule {}
