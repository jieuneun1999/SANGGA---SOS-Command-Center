-- ResQCity M6-M8 CP2 authentication schema contract.
-- Run after the complete migration 003 (which also includes the M7 Spatial
-- foundation) and before any application login verification.

SET TERMOUT ON
SET ECHO OFF
SET FEEDBACK OFF
SET HEADING OFF
SET VERIFY OFF
SET PAGESIZE 0
SET LINESIZE 32767
SET TAB OFF
SET TRIMSPOOL ON
SET RECSEP OFF
SET SQLBLANKLINES ON
SET SQLPROMPT ''
SET TIME OFF
SET TIMING OFF
SET DEFINE OFF
SET SERVEROUTPUT ON SIZE UNLIMITED FORMAT WRAPPED

WHENEVER SQLERROR EXIT SQL.SQLCODE ROLLBACK
WHENEVER OSERROR EXIT FAILURE ROLLBACK

CONNECT / AS SYSDBA
ALTER SESSION SET CONTAINER = FREEPDB1;

DECLARE
  l_migration_count PLS_INTEGER;
  l_column_count    PLS_INTEGER;
  l_bad_roles       PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_migration_count
    FROM RESQCITY_APP.RESQCITY_SCHEMA_MIGRATIONS
   WHERE VERSION = 3
     AND MIGRATION_NAME = 'M6_M8_OPERATIONAL_CORE';
  IF l_migration_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20951,
      'M6-M8 auth contract violation: migration version 3 is missing or duplicated'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_column_count
    FROM ALL_TAB_COLUMNS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'USERS'
     AND COLUMN_NAME = 'PASSWORD_HASH'
     AND DATA_TYPE = 'VARCHAR2'
     AND CHAR_LENGTH = 255
     AND CHAR_USED = 'C'
     AND NULLABLE = 'Y';
  IF l_column_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20952,
      'M6-M8 auth contract violation: PASSWORD_HASH definition is invalid'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_bad_roles
    FROM RESQCITY_APP.APP_ROLES
   WHERE CODE NOT IN ('CITIZEN', 'OPERATOR', 'RESOURCE_MANAGER', 'ADMIN');
  IF l_bad_roles <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20953,
      'M6-M8 auth contract violation: unsupported application role exists'
    );
  END IF;
END;
/

PROMPT M6_M8_AUTH_CONTRACT|PASS
EXIT SUCCESS ROLLBACK
