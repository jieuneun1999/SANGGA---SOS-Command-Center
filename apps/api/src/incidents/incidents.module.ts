import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { OracleModule } from '../oracle/oracle.module.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { IncidentsController } from './incidents.controller.js';
import { INCIDENT_REPOSITORY } from './incident.types.js';
import { IncidentService } from './incident.service.js';
import { OracleIncidentRepository } from './incident.repository.js';

@Module({
  imports: [AuthModule, OracleModule, RealtimeModule],
  controllers: [IncidentsController],
  providers: [
    IncidentService,
    OracleIncidentRepository,
    {
      provide: INCIDENT_REPOSITORY,
      useExisting: OracleIncidentRepository,
    },
  ],
  exports: [IncidentService, INCIDENT_REPOSITORY],
})
export class IncidentsModule {}
