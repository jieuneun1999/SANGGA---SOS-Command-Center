import { Module } from '@nestjs/common';
import oracledb from 'oracledb';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { OracleController } from './oracle.controller.js';
import {
  ORACLE_DRIVER,
  OracleDriver,
  OracleService,
} from './oracle-feasibility.service.js';
import { OperationsController } from './sos/operations.controller.js';
import { OracleOperationsRepository } from './sos/operations.repository.js';
import { OperationsService } from './sos/operations.service.js';
import {
  SOS_PUBLISHER,
  SOS_REPOSITORY,
  OPERATIONS_REPOSITORY,
} from './sos/sos.tokens.js';
import { SosController } from './sos/sos.controller.js';
import { SosGateway } from './sos/sos.gateway.js';
import { OracleSosRepository } from './sos/oracle.repository.js';
import { SosService } from './sos/sos.service.js';

@Module({
  imports: [],
  controllers: [
    AppController,
    OracleController,
    SosController,
    OperationsController,
  ],
  providers: [
    AppService,
    OracleService,
    {
      provide: ORACLE_DRIVER,
      useValue: oracledb as unknown as OracleDriver,
    },
    OracleSosRepository,
    {
      provide: SOS_REPOSITORY,
      useExisting: OracleSosRepository,
    },
    SosGateway,
    {
      provide: SOS_PUBLISHER,
      useExisting: SosGateway,
    },
    SosService,
    OracleOperationsRepository,
    {
      provide: OPERATIONS_REPOSITORY,
      useExisting: OracleOperationsRepository,
    },
    OperationsService,
  ],
})
export class AppModule {}
