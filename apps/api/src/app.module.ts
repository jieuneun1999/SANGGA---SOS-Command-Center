import { Module } from '@nestjs/common';
import oracledb from 'oracledb';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { OracleController } from './oracle.controller.js';
import { ORACLE_DRIVER, OracleDriver, OracleService } from './oracle-feasibility.service.js';

@Module({
  imports: [],
  controllers: [AppController, OracleController],
  providers: [
    AppService,
    OracleService,
    {
      provide: ORACLE_DRIVER,
      useValue: oracledb as unknown as OracleDriver,
    },
  ],
})
export class AppModule {}
