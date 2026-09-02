-- ResQCity Milestone 1 Oracle DBMS foundation.
-- Run as / AS SYSDBA with SQL*Plus launched from database/migrations and
-- invoke @001_m1_oracle_foundation.sql so the relative @@ includes resolve.
-- This is a first-run migration: it never drops, overwrites, or partially repairs objects.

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

-- The M0 bootstrap deliberately granted a small quota.  Check the quota
-- before any M1 DDL so a low-quota run cannot leave a partial foundation.
DECLARE
  l_owner_count       PLS_INTEGER;
  l_default_tablespace DBA_USERS.DEFAULT_TABLESPACE%TYPE;
  l_max_bytes         DBA_TS_QUOTAS.MAX_BYTES%TYPE;
  l_min_bytes         CONSTANT NUMBER := 128 * 1024 * 1024;
  l_quota_text        VARCHAR2(64);
BEGIN
  SELECT COUNT(*)
    INTO l_owner_count
    FROM DBA_USERS
   WHERE USERNAME = 'RESQCITY_APP';

  IF l_owner_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20001,
      'M1 quota preflight failed: RESQCITY_APP user was not found; '
      || 'create the owner through the approved local setup before running the migration.'
    );
  END IF;

  SELECT u.DEFAULT_TABLESPACE,
         NVL(MAX(q.MAX_BYTES), 0)
    INTO l_default_tablespace,
         l_max_bytes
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

  IF l_max_bytes <> -1 AND l_max_bytes < l_min_bytes THEN
    RAISE_APPLICATION_ERROR(
      -20001,
      'M1 quota preflight failed: RESQCITY_APP has ' || l_quota_text
      || ' on default tablespace ' || l_default_tablespace
      || '; at least 128 MiB is required. Run once as a local DBA: '
      || 'ALTER USER RESQCITY_APP QUOTA 128M ON ' || l_default_tablespace || ';'
    );
  END IF;
END;
/
PROMPT M1_QUOTA_PREFLIGHT|PASS

DECLARE
  l_owner_count  PLS_INTEGER;
  l_overlap_count PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_owner_count
    FROM DBA_USERS
   WHERE USERNAME = 'RESQCITY_APP';

  SELECT COUNT(*)
    INTO l_overlap_count
    FROM ALL_OBJECTS
   WHERE OWNER = 'RESQCITY_APP'
     AND OBJECT_NAME IN (
       'RESQCITY_SCHEMA_MIGRATIONS',
       'APP_ROLES',
       'USER_STATUSES',
       'DEVICE_STATUSES',
       'SOS_STATUSES',
       'INCIDENT_TYPES',
       'INCIDENT_STATUSES',
       'PRIORITY_LEVELS',
       'RESPONDER_STATUSES',
       'TEAM_STATUSES',
       'VEHICLE_STATUSES',
       'EVACUATION_CENTER_STATUSES',
       'RESOURCE_CATEGORIES',
       'RESOURCE_MOVEMENT_TYPES',
       'DISPATCH_STATUSES',
       'EVIDENCE_SOURCE_TYPES',
       'RELIABILITY_CLASSES',
       'RESPONDER_CAPABILITY_TYPES',
       'USERS',
       'CITIZENS',
       'DEVICES',
       'SOS_REPORTS',
       'INCIDENTS',
       'INCIDENT_REPORT_LINKS',
       'INCIDENT_STATUS_HISTORY',
       'RESPONDER_TEAMS',
       'RESPONDERS',
       'RESPONDER_CAPABILITIES',
       'VEHICLES',
       'EVACUATION_CENTERS',
       'RESOURCES',
       'RESOURCE_INVENTORY',
       'RESOURCE_MOVEMENTS',
       'DISPATCHES',
       'VERIFICATION_EVIDENCE',
       'AUDIT_LOG',
       'V_ACTIVE_INCIDENTS',
       'V_AVAILABLE_RESPONDERS',
       'V_EVACUATION_CAPACITY',
       'V_RESOURCE_STOCK'
     );

  IF l_owner_count <> 1 OR l_overlap_count <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20101,
      'M1 first-run/partial-state error: RESQCITY_APP must exist and all M1 target objects must be absent; '
      || 'owner_count=' || l_owner_count || ', overlap=' || l_overlap_count
    );
  END IF;
END;
/
PROMPT M1_PREFLIGHT|PASS

@@../schema/001_m1_reference_tables.sql
@@../schema/002_m1_core_tables.sql
@@../schema/003_m1_indexes.sql
@@../views/001_m1_operational_views.sql

-- Reference rows are inserted by the first included fragment.  Keep their
-- commit together with the migration ledger after every object is present.
COMMIT;

INSERT INTO RESQCITY_APP.RESQCITY_SCHEMA_MIGRATIONS (
  VERSION,
  MIGRATION_NAME,
  APPLIED_AT
) VALUES (
  1,
  'M1_ORACLE_FOUNDATION',
  SYSTIMESTAMP
);

COMMIT;

PROMPT M1_MIGRATION|VERSION=001|PASS
PROMPT M1_ORACLE_FOUNDATION|PASS
EXIT SUCCESS
