import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { CommonModule } from '../common/common.module.js';
import { OracleModule } from '../oracle/oracle.module.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { AdminMasterController } from './admin-master.controller.js';
import { AdminMasterRepository } from './admin-master.repository.js';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import { ADMIN_REPOSITORY } from './admin.types.js';
import { OracleAdminRepository } from './oracle-admin.repository.js';

@Module({
  imports: [CommonModule, OracleModule, AuthModule, RealtimeModule],
  controllers: [AdminController, AdminMasterController],
  providers: [
    AdminService,
    OracleAdminRepository,
    AdminMasterRepository,
    {
      provide: ADMIN_REPOSITORY,
      useExisting: OracleAdminRepository,
    },
  ],
  exports: [AdminService, ADMIN_REPOSITORY],
})
export class AdminModule {}
