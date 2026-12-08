-- ResQCity SANGGA final-integration additive migration (version 4).
-- Run as / AS SYSDBA with SQL*Plus launched from database/migrations and
-- invoke @004_sangga_final_integration.sql so all @@ paths resolve.
-- Guarded, fail-closed entrypoint: requires version 3 once, version 4 absent,
-- and zero overlap with target columns, tables, or indexes.  Never contains
-- passwords, grants, or revokes.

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
SET AUTOCOMMIT OFF
SET SERVEROUTPUT ON SIZE UNLIMITED FORMAT WRAPPED

WHENEVER SQLERROR EXIT SQL.SQLCODE ROLLBACK
WHENEVER OSERROR EXIT FAILURE ROLLBACK

CONNECT / AS SYSDBA
ALTER SESSION SET CONTAINER = FREEPDB1;
ALTER SESSION SET NLS_DATE_LANGUAGE = 'American';
ALTER SESSION SET NLS_NUMERIC_CHARACTERS = '.,';

-- Owner and migration ledger must exist before checking version or target state.
DECLARE
  l_owner_count  PLS_INTEGER;
  l_ledger_count PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_owner_count
    FROM DBA_USERS
   WHERE USERNAME = 'RESQCITY_APP';

  IF l_owner_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20702,
      'SANGGA 004 preflight failed: RESQCITY_APP user was not found'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_ledger_count
    FROM ALL_TABLES
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'RESQCITY_SCHEMA_MIGRATIONS';

  IF l_ledger_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20703,
      'SANGGA 004 preflight failed: migration ledger is missing'
    );
  END IF;
END;
/
PROMPT SANGGA_004_OWNER_LEDGER_PREFLIGHT|PASS

-- Version 3 must exist exactly once and version 4 must be absent.
DECLARE
  l_version_3 PLS_INTEGER;
  l_version_4 PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_version_3
    FROM RESQCITY_APP.RESQCITY_SCHEMA_MIGRATIONS
   WHERE VERSION = 3
     AND MIGRATION_NAME = 'M6_M8_OPERATIONAL_CORE';

  SELECT COUNT(*)
    INTO l_version_4
    FROM RESQCITY_APP.RESQCITY_SCHEMA_MIGRATIONS
   WHERE VERSION = 4;

  IF l_version_3 <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20704,
      'SANGGA 004 preflight failed: migration version 3 must exist exactly once'
    );
  END IF;

  IF l_version_4 <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20705,
      'SANGGA 004 preflight failed: migration version 4 is already present'
    );
  END IF;
END;
/
PROMPT SANGGA_004_VERSION_PREFLIGHT|PASS

-- Identity-backed tables require direct CREATE TABLE and CREATE SEQUENCE
-- privileges on RESQCITY_APP.
DECLARE
  l_missing VARCHAR2(128);
BEGIN
  SELECT LISTAGG(required_privilege, ', ') WITHIN GROUP (ORDER BY required_privilege)
    INTO l_missing
    FROM (
      SELECT 'CREATE TABLE' AS required_privilege FROM DUAL
      UNION ALL
      SELECT 'CREATE SEQUENCE' AS required_privilege FROM DUAL
    ) required_privileges
   WHERE NOT EXISTS (
     SELECT 1
       FROM DBA_SYS_PRIVS p
      WHERE p.GRANTEE = 'RESQCITY_APP'
        AND p.PRIVILEGE = required_privileges.required_privilege
   );

  IF l_missing IS NOT NULL THEN
    RAISE_APPLICATION_ERROR(
      -20706,
      'SANGGA 004 privilege preflight failed: RESQCITY_APP is missing direct system privileges: ' || l_missing
    );
  END IF;
END;
/
PROMPT SANGGA_004_PRIVILEGE_PREFLIGHT|PASS

-- Require 32 MiB of both owner quota headroom and usable default-tablespace
-- capacity before executing additive DDL.
DECLARE
  l_default_tablespace DBA_USERS.DEFAULT_TABLESPACE%TYPE;
  l_max_bytes          DBA_TS_QUOTAS.MAX_BYTES%TYPE;
  l_used_bytes         DBA_TS_QUOTAS.BYTES%TYPE;
  l_usable_bytes       NUMBER;
  l_min_headroom       CONSTANT NUMBER := 32 * 1024 * 1024;
  l_quota_text         VARCHAR2(64);
BEGIN
  SELECT u.DEFAULT_TABLESPACE,
         NVL(MAX(q.MAX_BYTES), 0),
         NVL(MAX(q.BYTES), 0)
    INTO l_default_tablespace,
         l_max_bytes,
         l_used_bytes
    FROM DBA_USERS u
    LEFT JOIN DBA_TS_QUOTAS q
      ON q.USERNAME = u.USERNAME
     AND q.TABLESPACE_NAME = u.DEFAULT_TABLESPACE
   WHERE u.USERNAME = 'RESQCITY_APP'
   GROUP BY u.DEFAULT_TABLESPACE;

  IF l_max_bytes = -1 THEN
    l_quota_text := 'UNLIMITED';
  ELSE
    l_quota_text := TO_CHAR(l_max_bytes) || ' bytes';
  END IF;

  IF l_max_bytes <> -1 AND l_max_bytes - l_used_bytes < l_min_headroom THEN
    RAISE_APPLICATION_ERROR(
      -20707,
      'SANGGA 004 storage preflight failed: RESQCITY_APP quota headroom is below 32 MiB; '
      || 'quota=' || l_quota_text || ', used=' || l_used_bytes
      || ', tablespace=' || l_default_tablespace
    );
  END IF;

  SELECT NVL((
           SELECT SUM(BYTES)
             FROM DBA_FREE_SPACE
            WHERE TABLESPACE_NAME = l_default_tablespace
         ), 0)
       + NVL((
           SELECT SUM(
                    CASE
                      WHEN AUTOEXTENSIBLE = 'YES' THEN MAXBYTES - BYTES
                      ELSE 0
                    END
                  )
             FROM DBA_DATA_FILES
            WHERE TABLESPACE_NAME = l_default_tablespace
         ), 0)
    INTO l_usable_bytes
    FROM dual;

  IF l_usable_bytes < l_min_headroom THEN
    RAISE_APPLICATION_ERROR(
      -20707,
      'SANGGA 004 storage preflight failed: default tablespace has less than 32 MiB usable capacity; '
      || 'usable=' || l_usable_bytes || ', tablespace=' || l_default_tablespace
    );
  END IF;
END;
/
PROMPT SANGGA_004_STORAGE_PREFLIGHT|PASS

-- Fail closed if USERS.TOKEN_VERSION or any target object already exists.
DECLARE
  l_users_table   PLS_INTEGER;
  l_sos_table     PLS_INTEGER;
  l_token_ver     PLS_INTEGER;
  l_object_overlap PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_users_table
    FROM ALL_TABLES
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'USERS';
  IF l_users_table <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20708,
      'SANGGA 004 preflight failed: RESQCITY_APP.USERS is missing'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_sos_table
    FROM ALL_TABLES
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'SOS_REPORTS';
  IF l_sos_table <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20709,
      'SANGGA 004 preflight failed: RESQCITY_APP.SOS_REPORTS is missing'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_token_ver
    FROM ALL_TAB_COLUMNS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'USERS'
     AND COLUMN_NAME = 'TOKEN_VERSION';
  IF l_token_ver <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20710,
      'SANGGA 004 preflight failed: USERS.TOKEN_VERSION already exists'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_object_overlap
    FROM ALL_OBJECTS
   WHERE OWNER = 'RESQCITY_APP'
     AND OBJECT_NAME IN (
       'SOS_REPORT_TRACKING',
       'INTELLIGENCE_WORK_ITEMS',
       'INTELLIGENCE_ASSESSMENTS',
       'KNOWLEDGE_DOCUMENTS',
       'KNOWLEDGE_CHUNKS',
       'RQC_SANGGA_IWI_SOS_IX',
       'RQC_SANGGA_IWI_STATUS_IX',
       'RQC_SANGGA_IA_SOS_IX',
       'RQC_SANGGA_KC_DOC_IX'
     );

  IF l_object_overlap <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20711,
      'SANGGA 004 preflight failed: target object already exists; overlap=' || l_object_overlap
    );
  END IF;
END;
/
PROMPT SANGGA_004_TARGET_ABSENCE_PREFLIGHT|PASS

@@../schema/010_sangga_rbac_citizen_tracking.sql
@@../schema/011_sangga_intelligence_rag.sql

-- Postflight: USERS.TOKEN_VERSION definition and constraints.
DECLARE
  l_col_count        PLS_INTEGER;
  l_constraint_count PLS_INTEGER;
  l_bad_rows         PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_col_count
    FROM ALL_TAB_COLUMNS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'USERS'
     AND COLUMN_NAME = 'TOKEN_VERSION'
     AND DATA_TYPE = 'NUMBER'
     AND DATA_PRECISION = 10
     AND DATA_SCALE = 0
     AND NULLABLE = 'N';

  IF l_col_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20712,
      'SANGGA 004 postflight failed: USERS.TOKEN_VERSION definition is invalid'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_constraint_count
    FROM ALL_CONSTRAINTS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'USERS'
     AND CONSTRAINT_NAME IN (
       'RQC_SANGGA_USERS_TOKEN_VER_NN',
       'RQC_SANGGA_USERS_TOKEN_VER_CK'
     )
     AND STATUS = 'ENABLED'
     AND VALIDATED = 'VALIDATED';

  IF l_constraint_count <> 2 THEN
    RAISE_APPLICATION_ERROR(
      -20713,
      'SANGGA 004 postflight failed: USERS.TOKEN_VERSION constraints incomplete; found=' || l_constraint_count
    );
  END IF;

  SELECT COUNT(*)
    INTO l_bad_rows
    FROM RESQCITY_APP.USERS
   WHERE TOKEN_VERSION IS NULL OR TOKEN_VERSION < 1;

  IF l_bad_rows <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20714,
      'SANGGA 004 postflight failed: USERS.TOKEN_VERSION has invalid rows; bad=' || l_bad_rows
    );
  END IF;
END;
/
PROMPT SANGGA_004_TOKEN_VERSION_POSTFLIGHT|PASS

-- Postflight: SOS_REPORT_TRACKING dictionary gate.
DECLARE
  l_table_count      PLS_INTEGER;
  l_col_count        PLS_INTEGER;
  l_constraint_count PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_table_count
    FROM ALL_TABLES
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'SOS_REPORT_TRACKING';
  IF l_table_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20715,
      'SANGGA 004 postflight failed: SOS_REPORT_TRACKING table missing'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_col_count
    FROM ALL_TAB_COLUMNS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'SOS_REPORT_TRACKING';
  IF l_col_count <> 5 THEN
    RAISE_APPLICATION_ERROR(
      -20716,
      'SANGGA 004 postflight failed: SOS_REPORT_TRACKING expected 5 columns; found=' || l_col_count
    );
  END IF;

  SELECT COUNT(*)
    INTO l_constraint_count
    FROM ALL_CONSTRAINTS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'SOS_REPORT_TRACKING'
     AND CONSTRAINT_NAME IN (
       'RQC_SANGGA_SRT_PK',
       'RQC_SANGGA_SRT_TOKEN_NN',
       'RQC_SANGGA_SRT_CREATED_NN',
       'RQC_SANGGA_SRT_UPDATED_NN',
       'RQC_SANGGA_SRT_TOKEN_UK',
       'RQC_SANGGA_SRT_TOKEN_HEX_CK',
       'RQC_SANGGA_SRT_PROOF_HEX_CK',
       'RQC_SANGGA_SRT_SOS_FK'
     )
     AND STATUS = 'ENABLED'
     AND VALIDATED = 'VALIDATED';
  IF l_constraint_count <> 8 THEN
    RAISE_APPLICATION_ERROR(
      -20717,
      'SANGGA 004 postflight failed: SOS_REPORT_TRACKING constraints incomplete; found=' || l_constraint_count
    );
  END IF;
END;
/
PROMPT SANGGA_004_TRACKING_POSTFLIGHT|PASS

-- Postflight: intelligence and flexible VECTOR(*, FLOAT32) RAG tables.
DECLARE
  l_bad              PLS_INTEGER;
  l_vector_col       PLS_INTEGER;
  l_lease_token_col  PLS_INTEGER;
  l_index_count      PLS_INTEGER;
BEGIN
  WITH expected_tables (table_name, expected_cols) AS (
    SELECT 'INTELLIGENCE_WORK_ITEMS', 15 FROM DUAL UNION ALL
    SELECT 'INTELLIGENCE_ASSESSMENTS', 16 FROM DUAL UNION ALL
    SELECT 'KNOWLEDGE_DOCUMENTS', 11 FROM DUAL UNION ALL
    SELECT 'KNOWLEDGE_CHUNKS', 11 FROM DUAL
  )
  SELECT COUNT(*)
    INTO l_bad
    FROM expected_tables e
   WHERE (
     SELECT COUNT(*)
       FROM ALL_TAB_COLUMNS c
      WHERE c.OWNER = 'RESQCITY_APP'
        AND c.TABLE_NAME = e.table_name
   ) <> e.expected_cols;

  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20718,
      'SANGGA 004 postflight failed: intelligence/RAG table column counts mismatch; bad=' || l_bad
    );
  END IF;

  SELECT COUNT(*)
    INTO l_vector_col
    FROM ALL_TAB_COLUMNS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'KNOWLEDGE_CHUNKS'
     AND COLUMN_NAME = 'EMBEDDING'
     AND DATA_TYPE = 'VECTOR'
     AND NULLABLE = 'Y';

  IF l_vector_col <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20719,
      'SANGGA 004 postflight failed: KNOWLEDGE_CHUNKS.EMBEDDING must be nullable VECTOR'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_lease_token_col
    FROM ALL_TAB_COLUMNS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'INTELLIGENCE_WORK_ITEMS'
     AND COLUMN_NAME = 'LEASE_TOKEN'
     AND DATA_TYPE = 'VARCHAR2'
     AND CHAR_LENGTH = 64
     AND CHAR_USED = 'C'
     AND NULLABLE = 'Y';

  IF l_lease_token_col <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20722,
      'SANGGA 004 postflight failed: INTELLIGENCE_WORK_ITEMS.LEASE_TOKEN must be nullable VARCHAR2(64 CHAR)'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_index_count
    FROM ALL_INDEXES
   WHERE OWNER = 'RESQCITY_APP'
     AND INDEX_NAME IN (
       'RQC_SANGGA_IWI_SOS_IX',
       'RQC_SANGGA_IWI_STATUS_IX',
       'RQC_SANGGA_IA_SOS_IX',
       'RQC_SANGGA_KC_DOC_IX'
     )
     AND STATUS = 'VALID';

  IF l_index_count <> 4 THEN
    RAISE_APPLICATION_ERROR(
      -20720,
      'SANGGA 004 postflight failed: expected 4 valid intelligence/RAG indexes; found=' || l_index_count
    );
  END IF;
END;
/
PROMPT SANGGA_004_INTELLIGENCE_RAG_POSTFLIGHT|PASS

-- Recompile M1/M2 packages and views potentially invalidated by altering USERS.
ALTER PACKAGE RESQCITY_APP.PKG_AUDIT COMPILE BODY;
ALTER PACKAGE RESQCITY_APP.PKG_DISPATCH COMPILE BODY;
ALTER PACKAGE RESQCITY_APP.PKG_INCIDENT COMPILE BODY;
ALTER PACKAGE RESQCITY_APP.PKG_RESOURCE COMPILE BODY;
ALTER PACKAGE RESQCITY_APP.PKG_SOS COMPILE BODY;
ALTER VIEW RESQCITY_APP.V_ACTIVE_INCIDENTS COMPILE;
ALTER VIEW RESQCITY_APP.V_ACTIVE_DISPATCHES COMPILE;
ALTER VIEW RESQCITY_APP.V_AVAILABLE_RESPONDERS COMPILE;
ALTER VIEW RESQCITY_APP.V_AVAILABLE_RESPONSE_ASSETS COMPILE;
ALTER VIEW RESQCITY_APP.V_EVACUATION_CAPACITY COMPILE;
ALTER VIEW RESQCITY_APP.V_HOSPITAL_DIRECTORY COMPILE;
ALTER VIEW RESQCITY_APP.V_INCIDENT_OVERVIEW COMPILE;
ALTER VIEW RESQCITY_APP.V_INCIDENT_TIMELINE COMPILE;
ALTER VIEW RESQCITY_APP.V_RESOURCE_STOCK COMPILE;
ALTER VIEW RESQCITY_APP.V_SOS_INBOX COMPILE;

DECLARE
  l_invalid PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_invalid
    FROM ALL_OBJECTS
   WHERE OWNER = 'RESQCITY_APP'
     AND STATUS <> 'VALID';

  IF l_invalid <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20721,
      'SANGGA 004 postflight failed: RESQCITY_APP contains invalid objects; invalid=' || l_invalid
    );
  END IF;
END;
/
PROMPT SANGGA_004_VALIDITY_POSTFLIGHT|PASS

INSERT INTO RESQCITY_APP.RESQCITY_SCHEMA_MIGRATIONS (
  VERSION,
  MIGRATION_NAME,
  APPLIED_AT
) VALUES (
  4,
  'SANGGA_FINAL_INTEGRATION',
  SYSTIMESTAMP
);

COMMIT;
PROMPT SANGGA_FINAL_MIGRATION_004|VERSION=004|PASS
EXIT SUCCESS
