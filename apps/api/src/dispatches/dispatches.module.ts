import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { OracleModule } from '../oracle/oracle.module.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { ResourcesModule } from '../resources/resources.module.js';
import { DISPATCH_REPOSITORY } from './dispatch.types.js';
import { DispatchesController } from './dispatches.controller.js';
import { DispatchService } from './dispatch.service.js';
import { OracleDispatchRepository } from './dispatch.repository.js';

@Module({
  imports: [AuthModule, OracleModule, RealtimeModule, ResourcesModule],
  controllers: [DispatchesController],
  providers: [
    DispatchService,
    OracleDispatchRepository,
    {
      provide: DISPATCH_REPOSITORY,
      useExisting: OracleDispatchRepository,
    },
  ],
  exports: [DispatchService, DISPATCH_REPOSITORY],
})
export class DispatchesModule {}
