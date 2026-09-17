import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { OracleModule } from '../oracle/oracle.module.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { RESOURCES_REPOSITORY } from './resources.types.js';
import { ResourcesController } from './resources.controller.js';
import { OracleResourcesRepository } from './resources.repository.js';
import { ResourcesService } from './resources.service.js';

@Module({
  imports: [AuthModule, OracleModule, RealtimeModule],
  controllers: [ResourcesController],
  providers: [
    ResourcesService,
    OracleResourcesRepository,
    {
      provide: RESOURCES_REPOSITORY,
      useExisting: OracleResourcesRepository,
    },
  ],
  exports: [ResourcesService, RESOURCES_REPOSITORY],
})
export class ResourcesModule {}
