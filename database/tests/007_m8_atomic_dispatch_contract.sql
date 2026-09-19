-- ResQCity M8 atomic dispatch, idempotency, and transaction contract (read-only).
--
-- Run only after the complete version-3 migration entrypoint.  This contract
-- observes dictionary/package source and existing rows; it performs no DDL or
-- DML and exits with ROLLBACK.  Concurrency and rollback cases additionally
-- require two authenticated Oracle sessions and are exercised by the API
-- integration harness, not by this read-only dictionary contract.
--
-- Live CP5 gate seam (run only after Sol explicitly applies migration 003 and
-- provisions isolated test fixtures):
--   * submit one recommendation and approve it twice with the same UUID key;
--     assert one committed allocation per inventory row and one approval audit
--     event, with the second response coming from authoritative readback;
--   * run two sessions against the same team, vehicle, and inventory rows;
--     assert one 200/201 result and one controlled 409/423, then query the
--     committed dispatch, allocation, asset, incident, audit, and history rows;
--   * run the available=10 / requests=8 versus requests=7 case concurrently;
--     assert reserved quantity never exceeds 10 and the loser reports a
--     controlled insufficient-resource/lock conflict;
--   * inject a reservation/package failure through the API test double only
--     and assert the transaction runner rolled back dispatch, allocations,
--     asset/incident transitions, audit, and history before checking the
--     committed database state.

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

-- The combined migration must be recorded exactly once.  A missing version is
-- a first-run/incomplete state, not something this read-only contract repairs.
DECLARE
  l_count PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.RESQCITY_SCHEMA_MIGRATIONS
   WHERE VERSION = 3
     AND MIGRATION_NAME = 'M6_M8_OPERATIONAL_CORE';
  IF l_count <> 1 THEN
    RAISE_APPLICATION_ERROR(-20990, 'M8 contract violation: version 3 migration is missing or duplicated');
  END IF;
END;
/
PROMPT M8_MIGRATION_CONTRACT|PASS

-- Consequential commands share one globally unique UUID key.  The row is
-- intentionally keyed by the idempotency key so another actor/command cannot
-- reuse a key and create an independent command record.
DECLARE
  l_table_count  PLS_INTEGER;
  l_column_count PLS_INTEGER;
  l_bad          PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_table_count
    FROM ALL_TABLES
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'IDEMPOTENCY_COMMANDS';
  IF l_table_count <> 1 THEN
    RAISE_APPLICATION_ERROR(-20991, 'M8 contract violation: IDEMPOTENCY_COMMANDS is missing or duplicated');
  END IF;

  SELECT COUNT(*)
    INTO l_column_count
    FROM ALL_TAB_COLUMNS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'IDEMPOTENCY_COMMANDS';
  IF l_column_count <> 13 THEN
    RAISE_APPLICATION_ERROR(-20992, 'M8 contract violation: IDEMPOTENCY_COMMANDS expected 13 columns; found=' || l_column_count);
  END IF;

  WITH expected (column_name, data_type, nullable, char_length, char_used) AS (
    SELECT 'IDEMPOTENCY_KEY', 'VARCHAR2', 'N', 36, 'C' FROM DUAL UNION ALL
    SELECT 'COMMAND_TYPE', 'VARCHAR2', 'N', 64, 'C' FROM DUAL UNION ALL
    SELECT 'ACTOR_USER_ID', 'NUMBER', 'N', NULL, '-' FROM DUAL UNION ALL
    SELECT 'REQUEST_FINGERPRINT', 'VARCHAR2', 'N', 64, 'C' FROM DUAL UNION ALL
    SELECT 'CORRELATION_ID', 'VARCHAR2', 'N', 128, 'C' FROM DUAL UNION ALL
    SELECT 'STATUS_CODE', 'VARCHAR2', 'N', 16, 'C' FROM DUAL UNION ALL
    SELECT 'RESULT_ENTITY_TYPE', 'VARCHAR2', 'Y', 64, 'C' FROM DUAL UNION ALL
    SELECT 'RESULT_ENTITY_ID', 'NUMBER', 'Y', NULL, '-' FROM DUAL UNION ALL
    SELECT 'RESULT_STATUS_CODE', 'VARCHAR2', 'Y', 64, 'C' FROM DUAL UNION ALL
    SELECT 'RESULT_HTTP_STATUS', 'NUMBER', 'Y', NULL, '-' FROM DUAL UNION ALL
    SELECT 'RESPONSE_JSON', 'CLOB', 'Y', NULL, '-' FROM DUAL UNION ALL
    SELECT 'CREATED_AT', 'TIMESTAMP(6) WITH TIME ZONE', 'N', NULL, '-' FROM DUAL UNION ALL
    SELECT 'COMPLETED_AT', 'TIMESTAMP(6) WITH TIME ZONE', 'Y', NULL, '-'
      FROM DUAL
  )
  SELECT COUNT(*)
    INTO l_bad
    FROM expected e
   WHERE NOT EXISTS (
     SELECT 1
       FROM ALL_TAB_COLUMNS c
      WHERE c.OWNER = 'RESQCITY_APP'
        AND c.TABLE_NAME = 'IDEMPOTENCY_COMMANDS'
        AND c.COLUMN_NAME = e.column_name
        AND c.DATA_TYPE = e.data_type
        AND c.NULLABLE = e.nullable
        AND (e.char_length IS NULL OR c.CHAR_LENGTH = e.char_length)
        AND (e.char_used = '-' OR c.CHAR_USED = e.char_used)
   );
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20993, 'M8 contract violation: idempotency columns are incomplete; missing=' || l_bad);
  END IF;
END;
/
PROMPT M8_IDEMPOTENCY_COLUMNS|PASS

-- Verify the primary key, actor foreign key, and lifecycle/key/fingerprint
-- constraints are enabled and validated.  The request response is JSON but
-- contains only safe authoritative result metadata, never credentials.
DECLARE
  l_count PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_count
    FROM ALL_CONSTRAINTS c
    JOIN ALL_CONS_COLUMNS cc
      ON cc.OWNER = c.OWNER
     AND cc.CONSTRAINT_NAME = c.CONSTRAINT_NAME
     AND cc.TABLE_NAME = c.TABLE_NAME
   WHERE c.OWNER = 'RESQCITY_APP'
     AND c.TABLE_NAME = 'IDEMPOTENCY_COMMANDS'
     AND c.CONSTRAINT_NAME = 'RQC_M8_IDEMPOTENCY_PK'
     AND c.CONSTRAINT_TYPE = 'P'
     AND c.STATUS = 'ENABLED'
     AND c.VALIDATED = 'VALIDATED'
     AND cc.POSITION = 1
     AND cc.COLUMN_NAME = 'IDEMPOTENCY_KEY';
  IF l_count <> 1 THEN
    RAISE_APPLICATION_ERROR(-20994, 'M8 contract violation: idempotency primary key is missing or invalid');
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM ALL_CONSTRAINTS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'IDEMPOTENCY_COMMANDS'
     AND CONSTRAINT_NAME = 'RQC_M8_IDEMPOTENCY_ACTOR_FK'
     AND CONSTRAINT_TYPE = 'R'
     AND STATUS = 'ENABLED'
     AND VALIDATED = 'VALIDATED';
  IF l_count <> 1 THEN
    RAISE_APPLICATION_ERROR(-20995, 'M8 contract violation: idempotency actor foreign key is missing or invalid');
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM ALL_CONSTRAINTS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'IDEMPOTENCY_COMMANDS'
     AND CONSTRAINT_NAME = 'RQC_M8_IDEMPOTENCY_KEY_UUID_CK'
     AND CONSTRAINT_TYPE = 'C'
     AND STATUS = 'ENABLED'
     AND VALIDATED = 'VALIDATED'
     AND UPPER(SEARCH_CONDITION_VC) LIKE '%REGEXP_LIKE%'
     AND UPPER(SEARCH_CONDITION_VC) LIKE '%IDEMPOTENCY_KEY%';
  IF l_count <> 1 THEN
    RAISE_APPLICATION_ERROR(-20996, 'M8 contract violation: UUID idempotency-key constraint is missing or invalid');
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM ALL_CONSTRAINTS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'IDEMPOTENCY_COMMANDS'
     AND CONSTRAINT_NAME = 'RQC_M8_IDEMPOTENCY_STATUS_CK'
     AND CONSTRAINT_TYPE = 'C'
     AND STATUS = 'ENABLED'
     AND VALIDATED = 'VALIDATED'
     AND UPPER(SEARCH_CONDITION_VC) LIKE '%STARTED%'
     AND UPPER(SEARCH_CONDITION_VC) LIKE '%COMPLETED%';
  IF l_count <> 1 THEN
    RAISE_APPLICATION_ERROR(-20997, 'M8 contract violation: idempotency status constraint is missing or invalid');
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM ALL_CONSTRAINTS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'IDEMPOTENCY_COMMANDS'
     AND CONSTRAINT_NAME = 'RQC_M8_IDEMPOTENCY_COMMAND_CK'
     AND CONSTRAINT_TYPE = 'C'
     AND STATUS = 'ENABLED'
     AND VALIDATED = 'VALIDATED'
     AND UPPER(SEARCH_CONDITION_VC) LIKE '%DISPATCH_APPROVE%';
  IF l_count <> 1 THEN
        RAISE_APPLICATION_ERROR(-20892, 'M8 contract violation: idempotency command-type constraint is missing or invalid');
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM ALL_CONSTRAINTS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'IDEMPOTENCY_COMMANDS'
     AND CONSTRAINT_NAME = 'RQC_M8_IDEMPOTENCY_FINGERPRINT_CK'
     AND CONSTRAINT_TYPE = 'C'
     AND STATUS = 'ENABLED'
     AND VALIDATED = 'VALIDATED'
     AND UPPER(SEARCH_CONDITION_VC) LIKE '%REQUEST_FINGERPRINT%'
     AND UPPER(SEARCH_CONDITION_VC) LIKE '%REGEXP_LIKE%';
  IF l_count <> 1 THEN
    RAISE_APPLICATION_ERROR(-20998, 'M8 contract violation: request fingerprint constraint is missing or invalid');
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM ALL_CONSTRAINTS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'IDEMPOTENCY_COMMANDS'
     AND CONSTRAINT_NAME = 'RQC_M8_IDEMPOTENCY_RESPONSE_JSON_CK'
     AND CONSTRAINT_TYPE = 'C'
     AND STATUS = 'ENABLED'
     AND VALIDATED = 'VALIDATED'
     AND UPPER(SEARCH_CONDITION_VC) LIKE '%IS JSON%';
  IF l_count <> 1 THEN
    RAISE_APPLICATION_ERROR(-20999, 'M8 contract violation: idempotency response JSON constraint is missing or invalid');
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM ALL_CONSTRAINTS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'IDEMPOTENCY_COMMANDS'
     AND CONSTRAINT_NAME = 'RQC_M8_IDEMPOTENCY_RESULT_CK'
     AND CONSTRAINT_TYPE = 'C'
     AND STATUS = 'ENABLED'
     AND VALIDATED = 'VALIDATED'
     AND UPPER(SEARCH_CONDITION_VC) LIKE '%STARTED%'
     AND UPPER(SEARCH_CONDITION_VC) LIKE '%COMPLETED%'
     AND UPPER(SEARCH_CONDITION_VC) LIKE '%RESULT_ENTITY_ID%';
  IF l_count <> 1 THEN
        RAISE_APPLICATION_ERROR(-20893, 'M8 contract violation: idempotency result lifecycle constraint is missing or invalid');
  END IF;
END;
/
PROMPT M8_IDEMPOTENCY_CONSTRAINTS|PASS

-- The actor/creation index supports bounded command-ledger reconciliation
-- without introducing another mutable source of command identity.
DECLARE
  l_index_count               PLS_INTEGER;
  l_direct_created_count     PLS_INTEGER;
  l_created_expression_match PLS_INTEGER := 0;
  l_expression              VARCHAR2(32767);
BEGIN
  SELECT COUNT(*)
    INTO l_index_count
    FROM ALL_INDEXES i
    JOIN ALL_IND_COLUMNS actor_column
      ON actor_column.INDEX_OWNER = i.OWNER
     AND actor_column.INDEX_NAME = i.INDEX_NAME
     AND actor_column.TABLE_OWNER = i.TABLE_OWNER
     AND actor_column.TABLE_NAME = i.TABLE_NAME
     AND actor_column.COLUMN_POSITION = 1
   WHERE i.OWNER = 'RESQCITY_APP'
     AND i.TABLE_OWNER = 'RESQCITY_APP'
     AND i.TABLE_NAME = 'IDEMPOTENCY_COMMANDS'
     AND i.INDEX_NAME = 'RQC_M8_IDEMPOTENCY_ACTOR_IX'
     AND i.INDEX_TYPE IN ('NORMAL', 'FUNCTION-BASED NORMAL')
     AND i.STATUS = 'VALID'
     AND actor_column.COLUMN_NAME = 'ACTOR_USER_ID';

  IF l_index_count = 1 THEN
    SELECT COUNT(*)
      INTO l_direct_created_count
      FROM ALL_IND_COLUMNS created_column
     WHERE created_column.INDEX_OWNER = 'RESQCITY_APP'
       AND created_column.INDEX_NAME = 'RQC_M8_IDEMPOTENCY_ACTOR_IX'
       AND created_column.TABLE_OWNER = 'RESQCITY_APP'
       AND created_column.TABLE_NAME = 'IDEMPOTENCY_COMMANDS'
       AND created_column.COLUMN_POSITION = 2
       AND created_column.COLUMN_NAME = 'CREATED_AT';

    IF l_direct_created_count = 1 THEN
      l_created_expression_match := 1;
    ELSE
      FOR created_expression IN (
        SELECT COLUMN_EXPRESSION
          FROM ALL_IND_EXPRESSIONS
         WHERE INDEX_OWNER = 'RESQCITY_APP'
           AND INDEX_NAME = 'RQC_M8_IDEMPOTENCY_ACTOR_IX'
           AND TABLE_OWNER = 'RESQCITY_APP'
           AND TABLE_NAME = 'IDEMPOTENCY_COMMANDS'
           AND COLUMN_POSITION = 2
      ) LOOP
        l_expression := created_expression.COLUMN_EXPRESSION;
        IF INSTR(UPPER(l_expression), 'CREATED_AT') > 0 THEN
          l_created_expression_match := 1;
        END IF;
      END LOOP;
    END IF;
  END IF;

  IF l_index_count <> 1 OR l_created_expression_match <> 1 THEN
    RAISE_APPLICATION_ERROR(-20894, 'M8 contract violation: idempotency actor/creation index is missing or invalid');
  END IF;
END;
/
PROMPT M8_IDEMPOTENCY_INDEX|PASS

-- Approval orchestration must use explicit row locks and never SKIP LOCKED.
-- The existing package remains caller-transactional; Nest owns the commit.
DECLARE
  l_bad PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_bad
    FROM ALL_SOURCE
   WHERE OWNER = 'RESQCITY_APP'
     AND NAME IN ('PKG_RESOURCE', 'PKG_DISPATCH')
     AND TYPE IN ('PACKAGE', 'PACKAGE BODY')
     AND UPPER(TEXT) LIKE '%COMMIT%';
  IF l_bad <> 0 THEN
        RAISE_APPLICATION_ERROR(-20895, 'M8 contract violation: business packages must remain caller-transactional');
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM ALL_SOURCE
   WHERE OWNER = 'RESQCITY_APP'
     AND NAME IN ('PKG_RESOURCE', 'PKG_DISPATCH')
     AND TYPE IN ('PACKAGE', 'PACKAGE BODY')
     AND UPPER(TEXT) LIKE '%ROLLBACK%';
  IF l_bad <> 0 THEN
        RAISE_APPLICATION_ERROR(-20895, 'M8 contract violation: business packages must remain caller-transactional');
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM ALL_SOURCE
   WHERE OWNER = 'RESQCITY_APP'
     AND NAME = 'PKG_DISPATCH'
     AND TYPE = 'PACKAGE'
     AND UPPER(TEXT) LIKE '%APPROVE_DISPATCH%';
  IF l_bad = 0 THEN
        RAISE_APPLICATION_ERROR(-20896, 'M8 contract violation: PKG_DISPATCH.APPROVE_DISPATCH is missing');
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM ALL_SOURCE
   WHERE OWNER = 'RESQCITY_APP'
     AND NAME = 'PKG_DISPATCH'
     AND TYPE = 'PACKAGE BODY'
     AND UPPER(TEXT) LIKE '%ORDER BY ALLOCATION_ID%';
  IF l_bad = 0 THEN
        RAISE_APPLICATION_ERROR(-20897, 'M8 contract violation: allocation lock order is not deterministic');
  END IF;
END;
/
PROMPT M8_PACKAGE_TRANSACTION_CONTRACT|PASS

-- The approved database boundary has one deterministic operational lock order.
-- The repository pre-locks the same rows with NOWAIT before invoking this
-- caller-transactional package; this check protects the package's own order.
DECLARE
  l_approve_line   PLS_INTEGER;
  l_dispatch_line  PLS_INTEGER;
  l_incident_line  PLS_INTEGER;
  l_team_line      PLS_INTEGER;
  l_responder_line PLS_INTEGER;
  l_vehicle_line   PLS_INTEGER;
BEGIN
  SELECT MIN(LINE)
    INTO l_approve_line
    FROM ALL_SOURCE
   WHERE OWNER = 'RESQCITY_APP'
     AND NAME = 'PKG_DISPATCH'
     AND TYPE = 'PACKAGE BODY'
     AND REGEXP_LIKE(UPPER(TEXT), 'PROCEDURE[[:space:]]+APPROVE_DISPATCH');

  SELECT MIN(LINE)
    INTO l_dispatch_line
    FROM ALL_SOURCE
   WHERE OWNER = 'RESQCITY_APP'
     AND NAME = 'PKG_DISPATCH'
     AND TYPE = 'PACKAGE BODY'
     AND LINE > l_approve_line
     AND UPPER(TEXT) LIKE '%LOCK_DISPATCH(%';
  SELECT MIN(LINE)
    INTO l_incident_line
    FROM ALL_SOURCE
   WHERE OWNER = 'RESQCITY_APP'
     AND NAME = 'PKG_DISPATCH'
     AND TYPE = 'PACKAGE BODY'
     AND LINE > l_approve_line
     AND UPPER(TEXT) LIKE '%LOCK_INCIDENT(%';
  SELECT MIN(LINE)
    INTO l_team_line
    FROM ALL_SOURCE
   WHERE OWNER = 'RESQCITY_APP'
     AND NAME = 'PKG_DISPATCH'
     AND TYPE = 'PACKAGE BODY'
     AND LINE > l_approve_line
     AND UPPER(TEXT) LIKE '%LOCK_TEAM(%';
  SELECT MIN(LINE)
    INTO l_responder_line
    FROM ALL_SOURCE
   WHERE OWNER = 'RESQCITY_APP'
     AND NAME = 'PKG_DISPATCH'
     AND TYPE = 'PACKAGE BODY'
     AND LINE > l_approve_line
     AND UPPER(TEXT) LIKE '%LOCK_RESPONDER(%';
  SELECT MIN(LINE)
    INTO l_vehicle_line
    FROM ALL_SOURCE
   WHERE OWNER = 'RESQCITY_APP'
     AND NAME = 'PKG_DISPATCH'
     AND TYPE = 'PACKAGE BODY'
     AND LINE > l_approve_line
     AND UPPER(TEXT) LIKE '%LOCK_VEHICLE(%';

  IF l_approve_line IS NULL
     OR l_dispatch_line IS NULL
     OR l_incident_line IS NULL
     OR l_team_line IS NULL
     OR l_responder_line IS NULL
     OR l_vehicle_line IS NULL
     OR NOT (
       l_dispatch_line < l_incident_line
       AND l_incident_line < l_team_line
       AND l_team_line < l_responder_line
       AND l_responder_line < l_vehicle_line
     )
  THEN
        RAISE_APPLICATION_ERROR(-20898, 'M8 contract violation: dispatch approval lock order is not deterministic');
  END IF;
END;
/
PROMPT M8_APPROVAL_LOCK_ORDER|PASS

-- A repeatable contract must not leave a committed STARTED command without a
-- result.  A STARTED row can only be visible if an external/manual mutation
-- violated the transaction boundary and is therefore reported explicitly.
DECLARE
  l_count PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.IDEMPOTENCY_COMMANDS
   WHERE STATUS_CODE = 'STARTED';
  IF l_count <> 0 THEN
        RAISE_APPLICATION_ERROR(-20899, 'M8 contract violation: committed idempotency commands remain STARTED; found=' || l_count);
  END IF;
END;
/
PROMPT M8_IDEMPOTENCY_COMPLETION_CONTRACT|PASS

PROMPT M8_ATOMIC_DISPATCH_CONTRACT|PASS
EXIT SUCCESS ROLLBACK
