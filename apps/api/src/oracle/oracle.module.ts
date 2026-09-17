import { Global, Module } from '@nestjs/common';
import oracledb from 'oracledb';

import {
  ORACLE_NATIVE_DRIVER,
  OraclePoolService,
  type OraclePoolDriver,
} from './oracle-pool.service.js';
import {
  ORACLE_CONNECTION_PROVIDER,
  OracleTransactionService,
} from './oracle-transaction.service.js';

@Global()
@Module({
  providers: [
    {
      provide: ORACLE_NATIVE_DRIVER,
      useValue: oracledb as unknown as OraclePoolDriver,
    },
    OraclePoolService,
    {
      provide: ORACLE_CONNECTION_PROVIDER,
      useExisting: OraclePoolService,
    },
    OracleTransactionService,
  ],
  exports: [
    ORACLE_NATIVE_DRIVER,
    OraclePoolService,
    OracleTransactionService,
  ],
})
export class OracleModule {}
