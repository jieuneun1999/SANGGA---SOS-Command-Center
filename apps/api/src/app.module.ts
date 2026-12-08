import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AuthModule } from './auth/auth.module.js';
import { CommonModule } from './common/common.module.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { OracleController } from './oracle.controller.js';
import {
  ORACLE_DRIVER,
  OracleDriver,
  OracleService,
} from './oracle-feasibility.service.js';
import { CorrelationIdMiddleware } from './common/correlation-id.middleware.js';
import { SafeHttpExceptionFilter } from './common/safe-http-exception.filter.js';
import {
  createPooledOracleDriver,
  ORACLE_NATIVE_DRIVER,
  OraclePoolService,
  type OraclePoolDriver,
} from './oracle/oracle-pool.service.js';
import { OracleModule } from './oracle/oracle.module.js';
import { OperationsController } from './sos/operations.controller.js';
import { OracleOperationsRepository } from './sos/operations.repository.js';
import { OperationsService } from './sos/operations.service.js';
import { SOS_REPOSITORY, OPERATIONS_REPOSITORY } from './sos/sos.tokens.js';
import { SosController } from './sos/sos.controller.js';
import { OracleSosRepository } from './sos/oracle.repository.js';
import { SosService } from './sos/sos.service.js';
import { IncidentsModule } from './incidents/incidents.module.js';
import { AssetsModule } from './assets/assets.module.js';
import { ResourcesModule } from './resources/resources.module.js';
import { DispatchesModule } from './dispatches/dispatches.module.js';
import { SpatialModule } from './spatial/spatial.module.js';
import { RealtimeModule } from './realtime/realtime.module.js';
import { AdminModule } from './admin/admin.module.js';
import { IntelligenceModule } from './intelligence/intelligence.module.js';

@Module({
  imports: [
    CommonModule,
    OracleModule,
    AuthModule,
    AdminModule,
    IntelligenceModule,
    IncidentsModule,
    AssetsModule,
    ResourcesModule,
    DispatchesModule,
    SpatialModule,
    RealtimeModule,
  ],
  controllers: [
    AppController,
    OracleController,
    SosController,
    OperationsController,
  ],
  providers: [
    AppService,
    {
      provide: APP_FILTER,
      useClass: SafeHttpExceptionFilter,
    },
    {
      provide: ORACLE_DRIVER,
      useFactory: (
        pool: OraclePoolService,
        nativeDriver: OraclePoolDriver,
      ): OracleDriver => createPooledOracleDriver(pool, nativeDriver),
      inject: [OraclePoolService, ORACLE_NATIVE_DRIVER],
    },
    OracleService,
    OracleSosRepository,
    {
      provide: SOS_REPOSITORY,
      useExisting: OracleSosRepository,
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
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorrelationIdMiddleware).forRoutes('*');
  }
}
