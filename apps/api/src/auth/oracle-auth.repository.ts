import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';

import type { AuthRepository } from './auth.service.js';
import type { AuthUserRecord } from './auth.types.js';
import { CorrelationContext } from '../common/correlation-context.js';
import { toSafeNumber, toSafeString } from '../sos/oracle-normalization.js';
import { OraclePoolService } from '../oracle/oracle-pool.service.js';
import {
  OracleTransactionService,
  type OperationContext,
} from '../oracle/oracle-transaction.service.js';

type OracleRow = Record<string, unknown>;

const USER_COLUMNS = `
  SELECT USER_ID AS "userId",
         USERNAME AS "username",
         EMAIL AS "email",
         DISPLAY_NAME AS "displayName",
         ROLE_CODE AS "roleCode",
         STATUS_CODE AS "statusCode",
         PASSWORD_HASH AS "passwordHash",
         TOKEN_VERSION AS "tokenVersion"
    FROM RESQCITY_APP.USERS`;

const USER_BY_USERNAME_SQL = `${USER_COLUMNS}
   WHERE USERNAME = :username`;

const ACTIVE_USER_BY_ID_SQL = `${USER_COLUMNS}
   WHERE USER_ID = :userId
     AND STATUS_CODE = 'ACTIVE'`;

const UPDATE_LAST_LOGIN_SQL = `
  UPDATE RESQCITY_APP.USERS
     SET LAST_LOGIN_AT = SYSTIMESTAMP,
         UPDATED_AT = SYSTIMESTAMP
   WHERE USER_ID = :userId
     AND STATUS_CODE = 'ACTIVE'`;

const INCREMENT_TOKEN_VERSION_SQL = `
  UPDATE RESQCITY_APP.USERS
     SET TOKEN_VERSION = TOKEN_VERSION + 1,
         UPDATED_AT = SYSTIMESTAMP
   WHERE USER_ID = :userId`;

function mapUser(row: OracleRow): AuthUserRecord | null {
  const userId = toSafeNumber(row.userId);
  const username = toSafeString(row.username);
  const roleCode = toSafeString(row.roleCode);
  const statusCode = toSafeString(row.statusCode);
  if (userId === null || !username || !roleCode || !statusCode) return null;
  const parsedTokenVersion = toSafeNumber(row.tokenVersion);
  return {
    userId,
    username,
    email: toSafeString(row.email),
    displayName: toSafeString(row.displayName),
    roleCode,
    statusCode,
    passwordHash: toSafeString(row.passwordHash),
    tokenVersion:
      parsedTokenVersion !== null &&
      Number.isSafeInteger(parsedTokenVersion) &&
      parsedTokenVersion >= 1
        ? parsedTokenVersion
        : 1,
  };
}

@Injectable()
export class OracleAuthRepository implements AuthRepository {
  constructor(
    private readonly pool: OraclePoolService,
    private readonly transactions: OracleTransactionService,
    private readonly correlation: CorrelationContext,
  ) {}

  findByUsername(username: string): Promise<AuthUserRecord | null> {
    return this.findOne(USER_BY_USERNAME_SQL, { username });
  }

  findActiveById(userId: number): Promise<AuthUserRecord | null> {
    return this.findOne(ACTIVE_USER_BY_ID_SQL, { userId });
  }

  async updateLastLogin(userId: number): Promise<void> {
    const context: OperationContext = {
      actorUserId: userId,
      correlationId: this.correlation.current() ?? randomUUID(),
      module: 'auth',
      operation: 'last-login',
    };
    await this.transactions.runInTransaction(context, async (connection) => {
      await connection.execute(UPDATE_LAST_LOGIN_SQL, { userId });
    });
  }

  async incrementTokenVersion(userId: number): Promise<void> {
    const context: OperationContext = {
      actorUserId: userId,
      correlationId: this.correlation.current() ?? randomUUID(),
      module: 'auth',
      operation: 'logout',
    };
    await this.transactions.runInTransaction(context, async (connection) => {
      await connection.execute(INCREMENT_TOKEN_VERSION_SQL, { userId });
    });
  }

  private async findOne(
    sql: string,
    binds: Record<string, unknown>,
  ): Promise<AuthUserRecord | null> {
    const connection = await this.pool.getConnection();
    try {
      const result = await connection.execute<OracleRow>(sql, binds, {
        outFormat: 4002,
      });
      const row = result.rows?.[0];
      return row ? mapUser(row) : null;
    } finally {
      await connection.close();
    }
  }
}
