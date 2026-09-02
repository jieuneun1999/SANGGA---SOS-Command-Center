-- ResQCity Milestone 2 operational logic and deterministic seed migration.
-- Run as / AS SYSDBA with SQL*Plus launched from database/migrations and
-- invoke @002_m2_operational_logic_and_seed.sql so all @@ paths resolve.
-- This is a first-run migration: it fails closed on an existing or partial M2
-- state and never attempts to repair that state.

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

-- Verify the owner and migration ledger before any reference to the ledger
-- table is parsed by a later PL/SQL block.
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
      -20901,
      'M2 preflight failed: RESQCITY_APP user was not found'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_ledger_count
    FROM ALL_TABLES
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'RESQCITY_SCHEMA_MIGRATIONS';

  IF l_ledger_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20902,
      'M2 preflight failed: RESQCITY_SCHEMA_MIGRATIONS table is missing'
    );
  END IF;
END;
/
PROMPT M2_OWNER_LEDGER_PREFLIGHT|PASS

-- M2 is a one-time migration.  A repeated run must stop before any DDL.
DECLARE
  l_m1_count PLS_INTEGER;
  l_m2_count PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_m1_count
    FROM RESQCITY_APP.RESQCITY_SCHEMA_MIGRATIONS
   WHERE VERSION = 1;

  IF l_m1_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20903,
      'M2 preflight failed: migration version 1 must exist exactly once; found='
      || l_m1_count
    );
  END IF;

  SELECT COUNT(*)
    INTO l_m2_count
    FROM RESQCITY_APP.RESQCITY_SCHEMA_MIGRATIONS
   WHERE VERSION = 2;

  IF l_m2_count <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20904,
      'M2 preflight failed: migration version 2 is already present; found='
      || l_m2_count
    );
  END IF;
END;
/
PROMPT M2_VERSION_PREFLIGHT|PASS

-- The complete M1 table/reference/view surface must still be present and
-- valid.  This also prevents an M1 partial installation from reaching M2 DDL.
DECLARE
  l_missing PLS_INTEGER;
BEGIN
  WITH expected (object_name, object_type) AS (
    SELECT 'RESQCITY_SCHEMA_MIGRATIONS', 'TABLE' FROM dual UNION ALL
    SELECT 'APP_ROLES', 'TABLE' FROM dual UNION ALL
    SELECT 'USER_STATUSES', 'TABLE' FROM dual UNION ALL
    SELECT 'DEVICE_STATUSES', 'TABLE' FROM dual UNION ALL
    SELECT 'SOS_STATUSES', 'TABLE' FROM dual UNION ALL
    SELECT 'INCIDENT_TYPES', 'TABLE' FROM dual UNION ALL
    SELECT 'INCIDENT_STATUSES', 'TABLE' FROM dual UNION ALL
    SELECT 'PRIORITY_LEVELS', 'TABLE' FROM dual UNION ALL
    SELECT 'RESPONDER_STATUSES', 'TABLE' FROM dual UNION ALL
    SELECT 'TEAM_STATUSES', 'TABLE' FROM dual UNION ALL
    SELECT 'VEHICLE_STATUSES', 'TABLE' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTER_STATUSES', 'TABLE' FROM dual UNION ALL
    SELECT 'RESOURCE_CATEGORIES', 'TABLE' FROM dual UNION ALL
    SELECT 'RESOURCE_MOVEMENT_TYPES', 'TABLE' FROM dual UNION ALL
    SELECT 'DISPATCH_STATUSES', 'TABLE' FROM dual UNION ALL
    SELECT 'EVIDENCE_SOURCE_TYPES', 'TABLE' FROM dual UNION ALL
    SELECT 'RELIABILITY_CLASSES', 'TABLE' FROM dual UNION ALL
    SELECT 'RESPONDER_CAPABILITY_TYPES', 'TABLE' FROM dual UNION ALL
    SELECT 'USERS', 'TABLE' FROM dual UNION ALL
    SELECT 'CITIZENS', 'TABLE' FROM dual UNION ALL
    SELECT 'DEVICES', 'TABLE' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'TABLE' FROM dual UNION ALL
    SELECT 'INCIDENTS', 'TABLE' FROM dual UNION ALL
    SELECT 'INCIDENT_REPORT_LINKS', 'TABLE' FROM dual UNION ALL
    SELECT 'INCIDENT_STATUS_HISTORY', 'TABLE' FROM dual UNION ALL
    SELECT 'RESPONDER_TEAMS', 'TABLE' FROM dual UNION ALL
    SELECT 'RESPONDERS', 'TABLE' FROM dual UNION ALL
    SELECT 'RESPONDER_CAPABILITIES', 'TABLE' FROM dual UNION ALL
    SELECT 'VEHICLES', 'TABLE' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTERS', 'TABLE' FROM dual UNION ALL
    SELECT 'RESOURCES', 'TABLE' FROM dual UNION ALL
    SELECT 'RESOURCE_INVENTORY', 'TABLE' FROM dual UNION ALL
    SELECT 'RESOURCE_MOVEMENTS', 'TABLE' FROM dual UNION ALL
    SELECT 'DISPATCHES', 'TABLE' FROM dual UNION ALL
    SELECT 'VERIFICATION_EVIDENCE', 'TABLE' FROM dual UNION ALL
    SELECT 'AUDIT_LOG', 'TABLE' FROM dual UNION ALL
    SELECT 'V_ACTIVE_INCIDENTS', 'VIEW' FROM dual UNION ALL
    SELECT 'V_AVAILABLE_RESPONDERS', 'VIEW' FROM dual UNION ALL
    SELECT 'V_EVACUATION_CAPACITY', 'VIEW' FROM dual UNION ALL
    SELECT 'V_RESOURCE_STOCK', 'VIEW' FROM dual
  )
  SELECT COUNT(*)
    INTO l_missing
    FROM expected e
   WHERE NOT EXISTS (
     SELECT 1
       FROM ALL_OBJECTS actual
      WHERE actual.OWNER = 'RESQCITY_APP'
        AND actual.OBJECT_NAME = e.object_name
        AND actual.OBJECT_TYPE = e.object_type
        AND actual.STATUS = 'VALID'
   );

  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20905,
      'M2 preflight failed: required M1 objects are absent or invalid; missing='
      || l_missing
    );
  END IF;
END;
/
PROMPT M2_M1_OBJECT_PREFLIGHT|PASS

-- Confirm the M1 base columns used by M2 additive DDL, seed foreign keys, and
-- business packages.  The additive columns themselves are checked separately
-- as overlap conditions below and therefore must not exist yet.
DECLARE
  l_missing PLS_INTEGER;
BEGIN
  WITH expected (table_name, column_name) AS (
    SELECT 'USERS', 'USER_ID' FROM dual UNION ALL
    SELECT 'USERS', 'STATUS_CODE' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'SOS_REPORT_ID' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'DEVICE_ID' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'SOS_REFERENCE' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'EMERGENCY_TYPE' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'PEOPLE_COUNT' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'DESCRIPTION' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'REPORTED_AT' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'RECEIVED_AT' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'STATUS_CODE' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'LATITUDE' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'LONGITUDE' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'CREATED_AT' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'UPDATED_AT' FROM dual UNION ALL
    SELECT 'INCIDENTS', 'INCIDENT_ID' FROM dual UNION ALL
    SELECT 'INCIDENTS', 'INCIDENT_REFERENCE' FROM dual UNION ALL
    SELECT 'INCIDENTS', 'INCIDENT_TYPE_CODE' FROM dual UNION ALL
    SELECT 'INCIDENTS', 'STATUS_CODE' FROM dual UNION ALL
    SELECT 'INCIDENTS', 'PRIORITY_CODE' FROM dual UNION ALL
    SELECT 'INCIDENTS', 'OPENED_AT' FROM dual UNION ALL
    SELECT 'INCIDENTS', 'UPDATED_AT' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTERS', 'EVACUATION_CENTER_ID' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTERS', 'CENTER_CODE' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTERS', 'CENTER_NAME' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTERS', 'ADDRESS_TEXT' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTERS', 'STATUS_CODE' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTERS', 'CAPACITY' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTERS', 'OCCUPIED_CAPACITY' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTERS', 'LATITUDE' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTERS', 'LONGITUDE' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTERS', 'LOCATION' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTERS', 'CONTACT_NUMBER' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTERS', 'CREATED_AT' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTERS', 'UPDATED_AT' FROM dual UNION ALL
    SELECT 'RESPONDER_TEAMS', 'TEAM_ID' FROM dual UNION ALL
    SELECT 'RESPONDER_TEAMS', 'STATUS_CODE' FROM dual UNION ALL
    SELECT 'RESPONDER_TEAMS', 'UPDATED_AT' FROM dual UNION ALL
    SELECT 'RESPONDERS', 'RESPONDER_ID' FROM dual UNION ALL
    SELECT 'RESPONDERS', 'TEAM_ID' FROM dual UNION ALL
    SELECT 'RESPONDERS', 'STATUS_CODE' FROM dual UNION ALL
    SELECT 'RESPONDERS', 'UPDATED_AT' FROM dual UNION ALL
    SELECT 'VEHICLES', 'VEHICLE_ID' FROM dual UNION ALL
    SELECT 'VEHICLES', 'TEAM_ID' FROM dual UNION ALL
    SELECT 'VEHICLES', 'STATUS_CODE' FROM dual UNION ALL
    SELECT 'VEHICLES', 'UPDATED_AT' FROM dual UNION ALL
    SELECT 'RESOURCES', 'RESOURCE_ID' FROM dual UNION ALL
    SELECT 'RESOURCES', 'IS_ACTIVE' FROM dual UNION ALL
    SELECT 'RESOURCE_INVENTORY', 'INVENTORY_ID' FROM dual UNION ALL
    SELECT 'RESOURCE_INVENTORY', 'RESOURCE_ID' FROM dual UNION ALL
    SELECT 'RESOURCE_INVENTORY', 'QUANTITY_ON_HAND' FROM dual UNION ALL
    SELECT 'RESOURCE_INVENTORY', 'QUANTITY_RESERVED' FROM dual UNION ALL
    SELECT 'RESOURCE_INVENTORY', 'UPDATED_AT' FROM dual UNION ALL
    SELECT 'RESOURCE_MOVEMENTS', 'RESOURCE_MOVEMENT_ID' FROM dual UNION ALL
    SELECT 'RESOURCE_MOVEMENTS', 'MOVEMENT_REFERENCE' FROM dual UNION ALL
    SELECT 'RESOURCE_MOVEMENTS', 'RESOURCE_ID' FROM dual UNION ALL
    SELECT 'RESOURCE_MOVEMENTS', 'INVENTORY_ID' FROM dual UNION ALL
    SELECT 'RESOURCE_MOVEMENTS', 'MOVEMENT_TYPE_CODE' FROM dual UNION ALL
    SELECT 'RESOURCE_MOVEMENTS', 'QUANTITY' FROM dual UNION ALL
    SELECT 'DISPATCHES', 'DISPATCH_ID' FROM dual UNION ALL
    SELECT 'DISPATCHES', 'DISPATCH_REFERENCE' FROM dual UNION ALL
    SELECT 'DISPATCHES', 'INCIDENT_ID' FROM dual UNION ALL
    SELECT 'DISPATCHES', 'TEAM_ID' FROM dual UNION ALL
    SELECT 'DISPATCHES', 'RESPONDER_ID' FROM dual UNION ALL
    SELECT 'DISPATCHES', 'VEHICLE_ID' FROM dual UNION ALL
    SELECT 'DISPATCHES', 'STATUS_CODE' FROM dual UNION ALL
    SELECT 'DISPATCHES', 'REQUESTED_AT' FROM dual UNION ALL
    SELECT 'DISPATCHES', 'APPROVED_AT' FROM dual UNION ALL
    SELECT 'DISPATCHES', 'DEPARTED_AT' FROM dual UNION ALL
    SELECT 'DISPATCHES', 'ARRIVED_AT' FROM dual UNION ALL
    SELECT 'DISPATCHES', 'COMPLETED_AT' FROM dual UNION ALL
    SELECT 'DISPATCHES', 'NOTES' FROM dual UNION ALL
    SELECT 'DISPATCHES', 'CREATED_AT' FROM dual UNION ALL
    SELECT 'DISPATCHES', 'UPDATED_AT' FROM dual UNION ALL
    SELECT 'INCIDENT_STATUS_HISTORY', 'INCIDENT_ID' FROM dual UNION ALL
    SELECT 'INCIDENT_STATUS_HISTORY', 'STATUS_CODE' FROM dual UNION ALL
    SELECT 'INCIDENT_STATUS_HISTORY', 'PRIOR_STATUS_CODE' FROM dual UNION ALL
    SELECT 'INCIDENT_STATUS_HISTORY', 'CHANGED_AT' FROM dual UNION ALL
    SELECT 'AUDIT_LOG', 'AUDIT_ID' FROM dual UNION ALL
    SELECT 'AUDIT_LOG', 'ENTITY_TYPE' FROM dual UNION ALL
    SELECT 'AUDIT_LOG', 'ENTITY_ID' FROM dual UNION ALL
    SELECT 'AUDIT_LOG', 'ACTION_TYPE' FROM dual UNION ALL
    SELECT 'AUDIT_LOG', 'OCCURRED_AT' FROM dual
  )
  SELECT COUNT(*)
    INTO l_missing
    FROM expected e
   WHERE NOT EXISTS (
     SELECT 1
       FROM ALL_TAB_COLUMNS actual
      WHERE actual.OWNER = 'RESQCITY_APP'
        AND actual.TABLE_NAME = e.table_name
        AND actual.COLUMN_NAME = e.column_name
   );

  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20906,
      'M2 preflight failed: required M1 base columns are missing; missing=' || l_missing
    );
  END IF;
END;
/
PROMPT M2_BASE_COLUMN_PREFLIGHT|PASS

-- No unexplained target object may exist.  V_EVACUATION_CAPACITY is the one
-- deliberate replacement: it was already proven as a valid M1 view above and
-- is recreated by the M2 view fragment.
DECLARE
  l_overlap PLS_INTEGER;
BEGIN
  WITH expected (object_name) AS (
    SELECT 'DATASET_SOURCES' FROM dual UNION ALL
    SELECT 'QC_DISTRICTS' FROM dual UNION ALL
    SELECT 'BARANGAYS' FROM dual UNION ALL
    SELECT 'BARANGAY_ALIASES' FROM dual UNION ALL
    SELECT 'HOSPITALS' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTER_HAZARDS' FROM dual UNION ALL
    SELECT 'SOS_EMERGENCY_TYPES' FROM dual UNION ALL
    SELECT 'CONNECTIVITY_STATES' FROM dual UNION ALL
    SELECT 'TRANSPORT_METHODS' FROM dual UNION ALL
    SELECT 'SOS_TO_INCIDENT_TYPE_MAP' FROM dual UNION ALL
    SELECT 'RESOURCE_ALLOCATION_STATUSES' FROM dual UNION ALL
    SELECT 'DISPATCH_RESOURCE_ALLOCATIONS' FROM dual UNION ALL
    SELECT 'PKG_AUDIT' FROM dual UNION ALL
    SELECT 'PKG_SOS' FROM dual UNION ALL
    SELECT 'PKG_INCIDENT' FROM dual UNION ALL
    SELECT 'PKG_RESOURCE' FROM dual UNION ALL
    SELECT 'PKG_DISPATCH' FROM dual UNION ALL
    SELECT 'V_SOS_INBOX' FROM dual UNION ALL
    SELECT 'V_INCIDENT_OVERVIEW' FROM dual UNION ALL
    SELECT 'V_ACTIVE_DISPATCHES' FROM dual UNION ALL
    SELECT 'V_AVAILABLE_RESPONSE_ASSETS' FROM dual UNION ALL
    SELECT 'V_HOSPITAL_DIRECTORY' FROM dual UNION ALL
    SELECT 'V_INCIDENT_TIMELINE' FROM dual UNION ALL
    SELECT 'RQC_M2_DISTRICTS_SOURCE_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_BARANGAYS_DISTRICT_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_BARANGAYS_SOURCE_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_BARANGAYS_CBY_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_BARANGAYS_UBY_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_ALIASES_BARANGAY_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_HOSPITALS_BARANGAY_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_HOSPITALS_SOURCE_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_PUBSITE_DIST_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_PUBSITE_BAR_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_PUBLIC_SITES_SOURCE_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_EVC_HAZARDS_CENTER_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_EVC_HAZARDS_TYPE_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_EVC_PUBLIC_SITE_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_EVC_BARANGAY_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_SOS_TYPE_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_SOS_CONNECTIVITY_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_SOS_TRANSPORT_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_SOS_BARANGAY_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_INCIDENT_BARANGAY_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_SOS_MAP_SOS_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_SOS_MAP_INCIDENT_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_ALLOC_DISPATCH_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_ALLOC_INVENTORY_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_ALLOC_STATUS_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_ALLOC_CBY_IX' FROM dual UNION ALL
    SELECT 'RQC_M2_ALLOC_UBY_IX' FROM dual
  )
  SELECT COUNT(*)
    INTO l_overlap
    FROM ALL_OBJECTS actual
   WHERE actual.OWNER = 'RESQCITY_APP'
     AND EXISTS (
       SELECT 1
         FROM expected e
        WHERE e.object_name = actual.OBJECT_NAME
     );

  IF l_overlap <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20907,
      'M2 preflight failed: M2 target objects already exist; overlap=' || l_overlap
    );
  END IF;

  WITH expected (table_name, column_name) AS (
    SELECT 'EVACUATION_CENTERS', 'PUBLIC_SITE_ID' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTERS', 'BARANGAY_ID' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTERS', 'OPERATIONAL_VALUES_SYNTHETIC' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'CLIENT_REPORT_ID' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'GPS_ACCURACY_METERS' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'CONNECTIVITY_CODE' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'TRANSPORT_CODE' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'BARANGAY_ID' FROM dual UNION ALL
    SELECT 'INCIDENTS', 'BARANGAY_ID' FROM dual
  )
  SELECT COUNT(*)
    INTO l_overlap
    FROM ALL_TAB_COLUMNS actual
   WHERE actual.OWNER = 'RESQCITY_APP'
     AND EXISTS (
       SELECT 1
         FROM expected e
        WHERE e.table_name = actual.TABLE_NAME
          AND e.column_name = actual.COLUMN_NAME
     );

  IF l_overlap <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20908,
      'M2 preflight failed: additive M1 columns already exist; overlap=' || l_overlap
    );
  END IF;
END;
/
PROMPT M2_OVERLAP_PREFLIGHT|PASS

-- M2 adds public catalogs, indexes, packages, views, and synthetic activity.
-- Require at least 64 MiB of both user-quota and default-tablespace headroom;
-- an unlimited quota still needs usable current or autoextend storage.
DECLARE
  l_default_tablespace DBA_USERS.DEFAULT_TABLESPACE%TYPE;
  l_max_bytes         DBA_TS_QUOTAS.MAX_BYTES%TYPE;
  l_used_bytes        DBA_TS_QUOTAS.BYTES%TYPE;
  l_usable_bytes      NUMBER;
  l_min_headroom      CONSTANT NUMBER := 64 * 1024 * 1024;
  l_quota_text        VARCHAR2(64);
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
      -20909,
      'M2 storage preflight failed: RESQCITY_APP quota headroom is below 64 MiB; '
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
      -20910,
      'M2 storage preflight failed: default tablespace has less than 64 MiB usable capacity; '
      || 'usable=' || l_usable_bytes || ', tablespace=' || l_default_tablespace
    );
  END IF;
END;
/
PROMPT M2_STORAGE_PREFLIGHT|PASS

-- DDL dependency order: additive schema, then indexes, then packages, then
-- read models.  Every include is relative to this migrations directory.
@@../schema/004_m2_public_reference_tables.sql
@@../schema/005_m2_operational_extensions.sql
@@../schema/006_m2_dispatch_resource_allocations.sql
@@../schema/007_m2_indexes.sql

@@../procedures/001_pkg_audit.sql
@@../procedures/002_pkg_sos.sql
@@../procedures/003_pkg_incident.sql
@@../procedures/004_pkg_resource.sql
@@../procedures/005_pkg_dispatch.sql

@@../views/002_m2_operational_views.sql

-- SHOW ERRORS emits diagnostics but does not reliably stop SQL*Plus when a
-- stored program compiles INVALID.  Validate every required program object and
-- read model before any seed DML is reached.
DECLARE
  l_missing PLS_INTEGER;
  l_invalid PLS_INTEGER;
BEGIN
  WITH expected (object_name, object_type) AS (
    SELECT 'PKG_AUDIT', 'PACKAGE' FROM dual UNION ALL
    SELECT 'PKG_AUDIT', 'PACKAGE BODY' FROM dual UNION ALL
    SELECT 'PKG_SOS', 'PACKAGE' FROM dual UNION ALL
    SELECT 'PKG_SOS', 'PACKAGE BODY' FROM dual UNION ALL
    SELECT 'PKG_INCIDENT', 'PACKAGE' FROM dual UNION ALL
    SELECT 'PKG_INCIDENT', 'PACKAGE BODY' FROM dual UNION ALL
    SELECT 'PKG_RESOURCE', 'PACKAGE' FROM dual UNION ALL
    SELECT 'PKG_RESOURCE', 'PACKAGE BODY' FROM dual UNION ALL
    SELECT 'PKG_DISPATCH', 'PACKAGE' FROM dual UNION ALL
    SELECT 'PKG_DISPATCH', 'PACKAGE BODY' FROM dual
  )
  SELECT COUNT(*)
    INTO l_missing
    FROM expected e
   WHERE NOT EXISTS (
     SELECT 1
       FROM ALL_OBJECTS actual
      WHERE actual.OWNER = 'RESQCITY_APP'
        AND actual.OBJECT_NAME = e.object_name
        AND actual.OBJECT_TYPE = e.object_type
        AND actual.STATUS = 'VALID'
   );

  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20911,
      'M2 program-object gate failed: required package specifications/bodies are invalid or missing; missing='
      || l_missing
    );
  END IF;

  WITH expected (object_name) AS (
    SELECT 'V_ACTIVE_INCIDENTS' FROM dual UNION ALL
    SELECT 'V_AVAILABLE_RESPONDERS' FROM dual UNION ALL
    SELECT 'V_EVACUATION_CAPACITY' FROM dual UNION ALL
    SELECT 'V_RESOURCE_STOCK' FROM dual UNION ALL
    SELECT 'V_SOS_INBOX' FROM dual UNION ALL
    SELECT 'V_INCIDENT_OVERVIEW' FROM dual UNION ALL
    SELECT 'V_ACTIVE_DISPATCHES' FROM dual UNION ALL
    SELECT 'V_AVAILABLE_RESPONSE_ASSETS' FROM dual UNION ALL
    SELECT 'V_HOSPITAL_DIRECTORY' FROM dual UNION ALL
    SELECT 'V_INCIDENT_TIMELINE' FROM dual
  )
  SELECT COUNT(*)
    INTO l_missing
    FROM expected e
   WHERE NOT EXISTS (
     SELECT 1
       FROM ALL_OBJECTS actual
      WHERE actual.OWNER = 'RESQCITY_APP'
        AND actual.OBJECT_NAME = e.object_name
        AND actual.OBJECT_TYPE = 'VIEW'
        AND actual.STATUS = 'VALID'
   );

  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20912,
      'M2 program-object gate failed: required M1/M2 views are invalid or missing; missing='
      || l_missing
    );
  END IF;

  SELECT COUNT(*)
    INTO l_invalid
    FROM ALL_OBJECTS
   WHERE OWNER = 'RESQCITY_APP'
     AND STATUS <> 'VALID';

  IF l_invalid <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20913,
      'M2 program-object gate failed: RESQCITY_APP contains invalid objects; invalid=' || l_invalid
    );
  END IF;
END;
/
PROMPT M2_PROGRAM_OBJECTS|PASS

-- Public seed fragments are loaded before synthetic operational fixtures.
@@../seeds/public/001_dataset_sources_and_districts.sql
@@../seeds/public/002_qc_barangays.sql
@@../seeds/public/003_qc_hospitals.sql
@@../seeds/public/004_qc_evacuation_catalog.sql
@@../seeds/public/005_operational_evacuation_subset.sql

@@../seeds/synthetic/010_demo_users_devices.sql
@@../seeds/synthetic/011_response_assets.sql
@@../seeds/synthetic/012_resources_inventory.sql
@@../seeds/synthetic/013_incidents_reports.sql
@@../seeds/synthetic/014_dispatches_allocations.sql
@@../seeds/synthetic/015_history_evidence_audit.sql

-- The final sanity gate is intentionally exact for this frozen seed snapshot.
-- It also checks the core relationship/state invariants that make a partial or
-- misordered seed unsafe to record as migration version 2.
DECLARE
  l_count          PLS_INTEGER;
  l_bad            PLS_INTEGER;
  l_missing        PLS_INTEGER;
  l_population     NUMBER;
  l_distinct_count PLS_INTEGER;
BEGIN
  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.DATASET_SOURCES;
  IF l_count <> 6 THEN
    RAISE_APPLICATION_ERROR(-20914, 'M2 seed gate failed: DATASET_SOURCES expected 6; found=' || l_count);
  END IF;

  SELECT COUNT(*), COUNT(DISTINCT DISTRICT_NO)
    INTO l_count, l_distinct_count
    FROM RESQCITY_APP.QC_DISTRICTS;
  IF l_count <> 6 OR l_distinct_count <> 6 THEN
    RAISE_APPLICATION_ERROR(-20915, 'M2 seed gate failed: QC_DISTRICTS expected 6 unique rows; found=' || l_count);
  END IF;

  SELECT COUNT(*), COUNT(DISTINCT PSGC_10_CODE), NVL(SUM(POPULATION_2024), 0)
    INTO l_count, l_distinct_count, l_population
    FROM RESQCITY_APP.BARANGAYS;
  IF l_count <> 142 OR l_distinct_count <> 142 OR l_population <> 3084270 THEN
    RAISE_APPLICATION_ERROR(
      -20916,
      'M2 seed gate failed: BARANGAYS expected 142/142/population 3084270; rows='
      || l_count || ', codes=' || l_distinct_count || ', population=' || l_population
    );
  END IF;

  SELECT COUNT(*) INTO l_bad
    FROM RESQCITY_APP.BARANGAYS
   WHERE URBAN_RURAL_CODE IS NULL
      OR UPPER(TRIM(URBAN_RURAL_CODE)) <> 'URBAN';
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20917, 'M2 seed gate failed: all barangays must be URBAN; bad=' || l_bad);
  END IF;

  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.HOSPITALS;
  IF l_count <> 11 THEN
    RAISE_APPLICATION_ERROR(-20918, 'M2 seed gate failed: HOSPITALS expected 11; found=' || l_count);
  END IF;

  SELECT COUNT(*) INTO l_count
    FROM RESQCITY_APP.PUBLIC_EVACUATION_SITES
   WHERE SOURCE_CATEGORY_CODE = 'FLOOD_FIRE';
  IF l_count <> 415 THEN
    RAISE_APPLICATION_ERROR(-20919, 'M2 seed gate failed: FLOOD_FIRE sites expected 415; found=' || l_count);
  END IF;

  SELECT COUNT(*) INTO l_count
    FROM RESQCITY_APP.PUBLIC_EVACUATION_SITES
   WHERE SOURCE_CATEGORY_CODE = 'EARTHQUAKE';
  IF l_count <> 7 THEN
    RAISE_APPLICATION_ERROR(-20920, 'M2 seed gate failed: EARTHQUAKE sites expected 7; found=' || l_count);
  END IF;

  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.PUBLIC_EVACUATION_SITES;
  IF l_count <> 422 THEN
    RAISE_APPLICATION_ERROR(-20921, 'M2 seed gate failed: public evacuation sites expected 422; found=' || l_count);
  END IF;

  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.EVACUATION_CENTERS;
  IF l_count <> 24 THEN
    RAISE_APPLICATION_ERROR(-20922, 'M2 seed gate failed: operational centers expected 24; found=' || l_count);
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM (
      SELECT d.DISTRICT_NO
        FROM RESQCITY_APP.QC_DISTRICTS d
        LEFT JOIN RESQCITY_APP.BARANGAYS b
          ON b.DISTRICT_NO = d.DISTRICT_NO
        LEFT JOIN RESQCITY_APP.EVACUATION_CENTERS e
          ON e.BARANGAY_ID = b.BARANGAY_ID
       GROUP BY d.DISTRICT_NO
      HAVING COUNT(e.EVACUATION_CENTER_ID) < 4
    );
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20923, 'M2 seed gate failed: each district needs four operational centers; bad=' || l_bad);
  END IF;

  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.USERS;
  IF l_count <> 26 THEN
    RAISE_APPLICATION_ERROR(-20924, 'M2 seed gate failed: USERS expected 26; found=' || l_count);
  END IF;
  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.CITIZENS;
  IF l_count <> 20 THEN
    RAISE_APPLICATION_ERROR(-20925, 'M2 seed gate failed: CITIZENS expected 20; found=' || l_count);
  END IF;
  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.DEVICES;
  IF l_count <> 24 THEN
    RAISE_APPLICATION_ERROR(-20926, 'M2 seed gate failed: DEVICES expected 24; found=' || l_count);
  END IF;
  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.RESPONDER_TEAMS;
  IF l_count <> 12 THEN
    RAISE_APPLICATION_ERROR(-20927, 'M2 seed gate failed: RESPONDER_TEAMS expected 12; found=' || l_count);
  END IF;
  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.RESPONDERS;
  IF l_count <> 48 THEN
    RAISE_APPLICATION_ERROR(-20928, 'M2 seed gate failed: RESPONDERS expected 48; found=' || l_count);
  END IF;
  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.VEHICLES;
  IF l_count <> 18 THEN
    RAISE_APPLICATION_ERROR(-20929, 'M2 seed gate failed: VEHICLES expected 18; found=' || l_count);
  END IF;
  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.RESOURCES;
  IF l_count <> 13 THEN
    RAISE_APPLICATION_ERROR(-20930, 'M2 seed gate failed: RESOURCES expected 13; found=' || l_count);
  END IF;
  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.RESOURCE_INVENTORY;
  IF l_count <> 108 THEN
    RAISE_APPLICATION_ERROR(-20931, 'M2 seed gate failed: RESOURCE_INVENTORY expected 108; found=' || l_count);
  END IF;
  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.RESOURCE_MOVEMENTS;
  IF l_count <> 61 THEN
    RAISE_APPLICATION_ERROR(-20932, 'M2 seed gate failed: RESOURCE_MOVEMENTS expected 61; found=' || l_count);
  END IF;
  SELECT COUNT(*) INTO l_bad
    FROM RESQCITY_APP.RESOURCE_INVENTORY
   WHERE QUANTITY_ON_HAND < 0
      OR QUANTITY_RESERVED < 0
      OR QUANTITY_RESERVED > QUANTITY_ON_HAND;
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20933, 'M2 seed gate failed: inventory quantity invariants are invalid; bad=' || l_bad);
  END IF;

  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.INCIDENTS;
  IF l_count <> 24 THEN
    RAISE_APPLICATION_ERROR(-20934, 'M2 seed gate failed: INCIDENTS expected 24; found=' || l_count);
  END IF;
  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.SOS_REPORTS;
  IF l_count <> 66 THEN
    RAISE_APPLICATION_ERROR(-20935, 'M2 seed gate failed: SOS_REPORTS expected 66; found=' || l_count);
  END IF;
  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.INCIDENT_REPORT_LINKS;
  IF l_count <> 60 THEN
    RAISE_APPLICATION_ERROR(-20936, 'M2 seed gate failed: INCIDENT_REPORT_LINKS expected 60; found=' || l_count);
  END IF;
  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.DISPATCHES;
  IF l_count <> 15 THEN
    RAISE_APPLICATION_ERROR(-20937, 'M2 seed gate failed: DISPATCHES expected 15; found=' || l_count);
  END IF;
  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.DISPATCH_RESOURCE_ALLOCATIONS;
  IF l_count <> 15 THEN
    RAISE_APPLICATION_ERROR(-20938, 'M2 seed gate failed: DISPATCH_RESOURCE_ALLOCATIONS expected 15; found=' || l_count);
  END IF;
  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.INCIDENT_STATUS_HISTORY;
  IF l_count <> 94 THEN
    RAISE_APPLICATION_ERROR(-20939, 'M2 seed gate failed: INCIDENT_STATUS_HISTORY expected 94; found=' || l_count);
  END IF;
  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.VERIFICATION_EVIDENCE;
  IF l_count <> 12 THEN
    RAISE_APPLICATION_ERROR(-20940, 'M2 seed gate failed: VERIFICATION_EVIDENCE expected 12; found=' || l_count);
  END IF;
  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.AUDIT_LOG;
  IF l_count <> 39 THEN
    RAISE_APPLICATION_ERROR(-20941, 'M2 seed gate failed: AUDIT_LOG expected 39; found=' || l_count);
  END IF;

  WITH expected (status_code) AS (
    SELECT 'RECOMMENDED' FROM dual UNION ALL
    SELECT 'APPROVED' FROM dual UNION ALL
    SELECT 'EN_ROUTE' FROM dual UNION ALL
    SELECT 'ARRIVED' FROM dual UNION ALL
    SELECT 'COMPLETED' FROM dual UNION ALL
    SELECT 'CANCELLED' FROM dual
  )
  SELECT COUNT(*)
    INTO l_missing
    FROM expected e
   WHERE NOT EXISTS (
     SELECT 1
       FROM RESQCITY_APP.DISPATCHES d
      WHERE d.STATUS_CODE = e.status_code
   );
  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(-20942, 'M2 seed gate failed: dispatch lifecycle coverage is incomplete; missing=' || l_missing);
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM RESQCITY_APP.DISPATCHES d
    LEFT JOIN RESQCITY_APP.RESPONDER_TEAMS t ON t.TEAM_ID = d.TEAM_ID
    LEFT JOIN RESQCITY_APP.RESPONDERS r ON r.RESPONDER_ID = d.RESPONDER_ID
    LEFT JOIN RESQCITY_APP.VEHICLES v ON v.VEHICLE_ID = d.VEHICLE_ID
   WHERE d.STATUS_CODE IN ('APPROVED', 'EN_ROUTE', 'ARRIVED')
     AND (
       d.TEAM_ID IS NULL OR d.RESPONDER_ID IS NULL OR d.VEHICLE_ID IS NULL
       OR t.STATUS_CODE IS NULL OR r.STATUS_CODE IS NULL OR v.STATUS_CODE IS NULL
       OR (d.STATUS_CODE = 'APPROVED' AND (
             t.STATUS_CODE <> 'DEPLOYED'
          OR r.STATUS_CODE <> 'ASSIGNED'
          OR v.STATUS_CODE <> 'ASSIGNED'))
       OR (d.STATUS_CODE = 'EN_ROUTE' AND (
             t.STATUS_CODE <> 'DEPLOYED'
          OR r.STATUS_CODE <> 'EN_ROUTE'
          OR v.STATUS_CODE <> 'EN_ROUTE'))
       OR (d.STATUS_CODE = 'ARRIVED' AND (
             t.STATUS_CODE <> 'DEPLOYED'
          OR r.STATUS_CODE <> 'ON_SCENE'
          OR v.STATUS_CODE NOT IN ('ASSIGNED', 'EN_ROUTE')))
     );
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20943, 'M2 seed gate failed: active dispatch assets are inconsistent; bad=' || l_bad);
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM RESQCITY_APP.DISPATCH_RESOURCE_ALLOCATIONS
   WHERE QUANTITY_RESERVED <= 0
      OR QUANTITY_ISSUED < 0
      OR QUANTITY_ISSUED > QUANTITY_RESERVED
      OR STATUS_CODE NOT IN ('RESERVED', 'ISSUED', 'RELEASED', 'CANCELLED');
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20944, 'M2 seed gate failed: allocation invariants are invalid; bad=' || l_bad);
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM (
      SELECT INCIDENT_ID,
             CHANGED_AT,
             LAG(CHANGED_AT) OVER (
               PARTITION BY INCIDENT_ID
               ORDER BY CHANGED_AT, STATUS_HISTORY_ID
             ) AS prior_changed_at
        FROM RESQCITY_APP.INCIDENT_STATUS_HISTORY
    ) history_rows
   WHERE prior_changed_at IS NOT NULL
     AND changed_at < prior_changed_at;
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20945, 'M2 seed gate failed: incident history is not chronological; bad=' || l_bad);
  END IF;

  SELECT COUNT(*) INTO l_bad
    FROM RESQCITY_APP.USERS
   WHERE NOT REGEXP_LIKE(USERNAME, '^(SIM|SYN)-');
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20946, 'M2 seed gate failed: synthetic users need SIM-/SYN- identifiers; bad=' || l_bad);
  END IF;
  SELECT COUNT(*) INTO l_bad
    FROM RESQCITY_APP.DISPATCHES
   WHERE NOT REGEXP_LIKE(DISPATCH_REFERENCE, '^(SIM|SYN)-');
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20947, 'M2 seed gate failed: synthetic dispatch references need SIM-/SYN- prefixes; bad=' || l_bad);
  END IF;
END;
/
PROMPT M2_SEED_SANITY|PASS

-- Version 2 is recorded only after every object and seed gate above succeeds.
INSERT INTO RESQCITY_APP.RESQCITY_SCHEMA_MIGRATIONS (
  VERSION,
  MIGRATION_NAME,
  APPLIED_AT
) VALUES (
  2,
  'M2_OPERATIONAL_LOGIC_AND_SEED',
  SYSTIMESTAMP
);

COMMIT;

PROMPT M2_MIGRATION|VERSION=002|PASS
PROMPT M2_OPERATIONAL_LOGIC_AND_SEED|PASS
EXIT SUCCESS
