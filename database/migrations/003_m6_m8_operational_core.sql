-- ResQCity M6-M8 additive operational-core migration, CP2 + M7 + M8 foundation.
-- Run as / AS SYSDBA with SQL*Plus launched from database/migrations and
-- invoke @003_m6_m8_operational_core.sql so all @@ paths resolve.
-- This is one guarded, not-yet-applied version-3 entrypoint.  It includes the
-- authentication, Spatial, and M8 atomic approval/idempotency foundations.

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

-- Owner and ledger checks must pass before any reference to the ledger or
-- target column is used by a later gate.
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
      -20932,
      'M6-M8 preflight failed: RESQCITY_APP user was not found'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_ledger_count
    FROM ALL_TABLES
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'RESQCITY_SCHEMA_MIGRATIONS';

  IF l_ledger_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20933,
      'M6-M8 preflight failed: migration ledger is missing'
    );
  END IF;
END;
/
PROMPT M6_M8_OWNER_LEDGER_PREFLIGHT|PASS

-- Version 2 is the preserved predecessor.  A repeated or partially applied
-- version 3 run fails closed before any DDL.
DECLARE
  l_version_2 PLS_INTEGER;
  l_version_3 PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_version_2
    FROM RESQCITY_APP.RESQCITY_SCHEMA_MIGRATIONS
   WHERE VERSION = 2;
  SELECT COUNT(*)
    INTO l_version_3
    FROM RESQCITY_APP.RESQCITY_SCHEMA_MIGRATIONS
   WHERE VERSION = 3;

  IF l_version_2 <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20934,
      'M6-M8 preflight failed: migration version 2 must exist exactly once'
    );
  END IF;
  IF l_version_3 <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20935,
      'M6-M8 preflight failed: migration version 3 is already present'
    );
  END IF;
END;
/
PROMPT M6_M8_VERSION_PREFLIGHT|PASS

-- Spatial V2 domain indexes and their metadata helper require these direct
-- owner grants.  DBA_SYS_PRIVS is intentionally filtered to the owner user;
-- privileges inherited through roles do not satisfy this gate.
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
      -20890,
      'M6-M8 privilege preflight failed: RESQCITY_APP is missing direct system privileges: ' || l_missing
    );
  END IF;
END;
/
PROMPT M6_M8_PRIVILEGE_PREFLIGHT|PASS

-- Spatial V2 domain indexes and metadata consume owner quota and default
-- tablespace capacity.  Require 64 MiB of both quota headroom and usable
-- current/autoextend tablespace capacity; an unlimited quota still needs the
-- latter capacity check.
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
      -20891,
      'M6-M8 storage preflight failed: RESQCITY_APP quota headroom is below 64 MiB; '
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
      -20891,
      'M6-M8 storage preflight failed: default tablespace has less than 64 MiB usable capacity; '
      || 'usable=' || l_usable_bytes || ', tablespace=' || l_default_tablespace
    );
  END IF;
END;
/
PROMPT M6_M8_STORAGE_PREFLIGHT|PASS

DECLARE
  l_users_table   PLS_INTEGER;
  l_password_hash PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_users_table
    FROM ALL_TABLES
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'USERS';
  IF l_users_table <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20936,
      'M6-M8 preflight failed: RESQCITY_APP.USERS is missing'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_password_hash
    FROM ALL_TAB_COLUMNS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'USERS'
     AND COLUMN_NAME = 'PASSWORD_HASH';
  IF l_password_hash <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20937,
      'M6-M8 preflight failed: USERS.PASSWORD_HASH already exists'
    );
  END IF;
END;
/
PROMPT M6_M8_AUTH_COLUMN_PREFLIGHT|PASS

-- Spatial is additive and first-run only.  Any existing target object or
-- metadata row means a prior/partial attempt and must stop before auth DDL.
DECLARE
  l_object_overlap       PLS_INTEGER;
  l_metadata_overlap     PLS_INTEGER;
  l_team_column_overlap  PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_object_overlap
    FROM ALL_OBJECTS
   WHERE OWNER = 'RESQCITY_APP'
     AND OBJECT_NAME IN (
       'BARANGAY_BOUNDARIES',
       'RQC_M7_SOS_LOCATION_SX',
       'RQC_M7_INCIDENTS_LOCATION_SX',
       'RQC_M7_EVC_LOCATION_SX',
       'RQC_M7_EVIDENCE_LOCATION_SX',
       'RQC_M7_HOSPITALS_LOCATION_SX',
       'RQC_M7_PUBS_LOCATION_SX',
       'RQC_M7_TEAMS_LOCATION_SX',
       'RQC_M7_BOUNDARY_GEOMETRY_SX',
       'RQC_M7_VALIDATE_POINTS_TMP',
       'IDEMPOTENCY_COMMANDS',
       'RQC_M8_IDEMPOTENCY_ACTOR_IX'
     );

  IF l_object_overlap <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20939,
      'M6-M8 preflight failed: M7/M8 target object already exists; overlap=' || l_object_overlap
    );
  END IF;

  SELECT COUNT(*)
    INTO l_metadata_overlap
    FROM ALL_SDO_GEOM_METADATA
   WHERE OWNER = 'RESQCITY_APP'
     AND (
       (TABLE_NAME = 'SOS_REPORTS' AND COLUMN_NAME = 'LOCATION')
       OR (TABLE_NAME = 'INCIDENTS' AND COLUMN_NAME = 'LOCATION')
       OR (TABLE_NAME = 'EVACUATION_CENTERS' AND COLUMN_NAME = 'LOCATION')
       OR (TABLE_NAME = 'VERIFICATION_EVIDENCE' AND COLUMN_NAME = 'LOCATION')
       OR (TABLE_NAME = 'HOSPITALS' AND COLUMN_NAME = 'LOCATION')
       OR (TABLE_NAME = 'PUBLIC_EVACUATION_SITES' AND COLUMN_NAME = 'LOCATION')
       OR (TABLE_NAME = 'RESPONDER_TEAMS' AND COLUMN_NAME = 'LOCATION')
       OR (TABLE_NAME = 'BARANGAY_BOUNDARIES' AND COLUMN_NAME = 'GEOMETRY')
     );

  IF l_metadata_overlap <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20940,
      'M6-M8 preflight failed: M7 spatial metadata already exists; overlap=' || l_metadata_overlap
    );
  END IF;

  SELECT COUNT(*)
    INTO l_team_column_overlap
    FROM ALL_TAB_COLUMNS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'RESPONDER_TEAMS'
     AND COLUMN_NAME = 'LOCATION';

  IF l_team_column_overlap <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20959,
      'M6-M8 preflight failed: RESPONDER_TEAMS.LOCATION already exists; overlap=' || l_team_column_overlap
    );
  END IF;
END;
/
PROMPT M6_M8_SPATIAL_ABSENCE_PREFLIGHT|PASS

@@../schema/008_m6_m8_auth_and_idempotency.sql
@@../schema/009_m7_spatial.sql

-- Post-DDL gate: the new column must be nullable, character based, and sized
-- in characters so bcrypt strings fit in every supported database charset.
DECLARE
  l_columns PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_columns
    FROM ALL_TAB_COLUMNS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'USERS'
     AND COLUMN_NAME = 'PASSWORD_HASH'
     AND DATA_TYPE = 'VARCHAR2'
     AND CHAR_LENGTH = 255
     AND CHAR_USED = 'C'
     AND NULLABLE = 'Y';

  IF l_columns <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20938,
      'M6-M8 postflight failed: USERS.PASSWORD_HASH has an invalid definition'
    );
  END IF;
END;
/
PROMPT M6_M8_AUTH_POSTFLIGHT|PASS

-- M8 idempotency postflight: the command identity is globally unique and the
-- completed-result columns are available before any operational DML can use
-- the table.  This gate is intentionally data-dictionary-only.
DECLARE
  l_table_count      PLS_INTEGER;
  l_column_count     PLS_INTEGER;
  l_constraint_count PLS_INTEGER;
  l_index_count      PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_table_count
    FROM ALL_TABLES
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'IDEMPOTENCY_COMMANDS';
  IF l_table_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20965,
      'M6-M8 M8 postflight failed: IDEMPOTENCY_COMMANDS table is missing or duplicated'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_column_count
    FROM ALL_TAB_COLUMNS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'IDEMPOTENCY_COMMANDS';
  IF l_column_count <> 13 THEN
    RAISE_APPLICATION_ERROR(
      -20966,
      'M6-M8 M8 postflight failed: IDEMPOTENCY_COMMANDS expected 13 columns; found=' || l_column_count
    );
  END IF;

  SELECT COUNT(*)
    INTO l_constraint_count
    FROM ALL_CONSTRAINTS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'IDEMPOTENCY_COMMANDS'
     AND CONSTRAINT_NAME IN (
       'RQC_M8_IDEMPOTENCY_PK',
       'RQC_M8_IDEMPOTENCY_KEY_UUID_CK',
       'RQC_M8_IDEMPOTENCY_COMMAND_CK',
       'RQC_M8_IDEMPOTENCY_FINGERPRINT_CK',
       'RQC_M8_IDEMPOTENCY_STATUS_CK',
       'RQC_M8_IDEMPOTENCY_RESULT_CK',
       'RQC_M8_IDEMPOTENCY_RESPONSE_JSON_CK',
       'RQC_M8_IDEMPOTENCY_ACTOR_FK'
     )
     AND STATUS = 'ENABLED'
     AND VALIDATED = 'VALIDATED';
  IF l_constraint_count <> 8 THEN
    RAISE_APPLICATION_ERROR(
      -20967,
      'M6-M8 M8 postflight failed: idempotency constraints are incomplete; found=' || l_constraint_count
    );
  END IF;

  SELECT COUNT(*)
    INTO l_index_count
    FROM ALL_INDEXES
   WHERE OWNER = 'RESQCITY_APP'
     AND INDEX_NAME = 'RQC_M8_IDEMPOTENCY_ACTOR_IX'
     AND TABLE_NAME = 'IDEMPOTENCY_COMMANDS'
     AND STATUS = 'VALID';
  IF l_index_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20968,
      'M6-M8 M8 postflight failed: idempotency actor index is missing or invalid'
    );
  END IF;
END;
/
PROMPT M6_M8_IDEMPOTENCY_POSTFLIGHT|PASS

-- M7 table postflight: preserve barangay identity separately from future
-- boundary geometry and require deterministic provenance constraints.
DECLARE
  l_table_count       PLS_INTEGER;
  l_column_count      PLS_INTEGER;
  l_constraint_count  PLS_INTEGER;
  l_srid_constraint   PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_table_count
    FROM ALL_TABLES
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'BARANGAY_BOUNDARIES';
  IF l_table_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20941,
      'M6-M8 M7 postflight failed: BARANGAY_BOUNDARIES table is missing or duplicated'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_column_count
    FROM ALL_TAB_COLUMNS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'BARANGAY_BOUNDARIES';
  IF l_column_count <> 8 THEN
    RAISE_APPLICATION_ERROR(
      -20942,
      'M6-M8 M7 postflight failed: BARANGAY_BOUNDARIES expected eight columns; found=' || l_column_count
    );
  END IF;

  SELECT COUNT(*)
    INTO l_column_count
    FROM ALL_TAB_COLUMNS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'BARANGAY_BOUNDARIES'
     AND COLUMN_NAME = 'GEOMETRY'
     AND DATA_TYPE = 'SDO_GEOMETRY'
     AND DATA_TYPE_OWNER = 'MDSYS'
     AND NULLABLE = 'N';
  IF l_column_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20943,
      'M6-M8 M7 postflight failed: BARANGAY_BOUNDARIES.GEOMETRY must be non-null MDSYS.SDO_GEOMETRY'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_constraint_count
    FROM ALL_CONSTRAINTS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'BARANGAY_BOUNDARIES'
     AND CONSTRAINT_NAME IN (
       'RQC_M7_BOUNDARIES_PK',
       'RQC_M7_BOUNDARIES_BARANGAY_UK',
       'RQC_M7_BOUNDARIES_SRID_CK',
       'RQC_M7_BOUNDARIES_BARANGAY_FK',
       'RQC_M7_BOUNDARIES_SOURCE_FK'
     )
     AND STATUS = 'ENABLED'
     AND VALIDATED = 'VALIDATED';
  IF l_constraint_count <> 5 THEN
    RAISE_APPLICATION_ERROR(
      -20944,
      'M6-M8 M7 postflight failed: boundary constraints are incomplete; found=' || l_constraint_count
    );
  END IF;

  SELECT COUNT(*)
    INTO l_srid_constraint
    FROM ALL_CONSTRAINTS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'BARANGAY_BOUNDARIES'
     AND CONSTRAINT_NAME = 'RQC_M7_BOUNDARIES_SRID_CK'
     AND CONSTRAINT_TYPE = 'C'
     AND STATUS = 'ENABLED'
     AND VALIDATED = 'VALIDATED'
     AND UPPER(SEARCH_CONDITION_VC) LIKE '%SDO_SRID%'
     AND UPPER(SEARCH_CONDITION_VC) LIKE '%IS NOT NULL%'
     AND UPPER(SEARCH_CONDITION_VC) LIKE '%4326%';
  IF l_srid_constraint <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20958,
      'M6-M8 M7 postflight failed: boundary SRID check must require non-null 4326'
    );
  END IF;
END;
/
PROMPT M6_M8_BOUNDARY_POSTFLIGHT|PASS

-- Team-location postflight: the additive point column is nullable, constrained
-- to valid type/SRID values, and populated from every complete base coordinate.
DECLARE
  l_column_count      PLS_INTEGER;
  l_constraint_count  PLS_INTEGER;
  l_bad               PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_column_count
    FROM ALL_TAB_COLUMNS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'RESPONDER_TEAMS'
     AND COLUMN_NAME = 'LOCATION'
     AND DATA_TYPE = 'SDO_GEOMETRY'
     AND DATA_TYPE_OWNER = 'MDSYS'
     AND NULLABLE = 'Y';
  IF l_column_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20960,
      'M6-M8 M7 postflight failed: RESPONDER_TEAMS.LOCATION must be nullable MDSYS.SDO_GEOMETRY'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_constraint_count
    FROM ALL_CONSTRAINTS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'RESPONDER_TEAMS'
     AND CONSTRAINT_NAME = 'RQC_M7_TEAMS_LOCATION_CK'
     AND CONSTRAINT_TYPE = 'C'
     AND STATUS = 'ENABLED'
     AND VALIDATED = 'VALIDATED'
     AND UPPER(SEARCH_CONDITION_VC) LIKE '%LOCATION%IS NULL%'
     AND UPPER(SEARCH_CONDITION_VC) LIKE '%SDO_GTYPE%'
     AND UPPER(SEARCH_CONDITION_VC) LIKE '%SDO_SRID%'
     AND UPPER(SEARCH_CONDITION_VC) LIKE '%2001%'
     AND UPPER(SEARCH_CONDITION_VC) LIKE '%4326%'
     AND UPPER(SEARCH_CONDITION_VC) LIKE '%IS NOT NULL%';
  IF l_constraint_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20961,
      'M6-M8 M7 postflight failed: RESPONDER_TEAMS.LOCATION type/SRID check is missing or invalid'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM RESQCITY_APP.RESPONDER_TEAMS t
   WHERE t.BASE_LATITUDE IS NOT NULL
     AND t.BASE_LONGITUDE IS NOT NULL
     AND t.LOCATION IS NULL;
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20962,
      'M6-M8 M7 postflight failed: RESPONDER_TEAMS location backfill is incomplete; missing=' || l_bad
    );
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM RESQCITY_APP.RESPONDER_TEAMS t
   WHERE t.BASE_LATITUDE IS NOT NULL
     AND t.BASE_LONGITUDE IS NOT NULL
     AND t.LOCATION IS NOT NULL
     AND (
       NVL(t.LOCATION.SDO_POINT.X, -999999) <> t.BASE_LONGITUDE
       OR NVL(t.LOCATION.SDO_POINT.Y, -999999) <> t.BASE_LATITUDE
     );
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20963,
      'M6-M8 M7 postflight failed: RESPONDER_TEAMS base-coordinate backfill differs; bad=' || l_bad
    );
  END IF;
END;
/
PROMPT M6_M8_TEAM_LOCATION_POSTFLIGHT|PASS

-- Metadata postflight: all eight persisted layers must use WGS84 longitude/X
-- then latitude/Y dimensions and a finer tolerance than Oracle's default.
DECLARE
  l_metadata_count PLS_INTEGER;
  l_missing        PLS_INTEGER;
  l_bad            PLS_INTEGER := 0;
  l_diminfo        MDSYS.SDO_DIM_ARRAY;
BEGIN
  SELECT COUNT(*)
    INTO l_metadata_count
    FROM ALL_SDO_GEOM_METADATA
   WHERE OWNER = 'RESQCITY_APP';
  IF l_metadata_count <> 8 THEN
    RAISE_APPLICATION_ERROR(
      -20945,
      'M6-M8 M7 postflight failed: expected exactly eight spatial metadata rows; found=' || l_metadata_count
    );
  END IF;

  WITH expected (table_name, column_name) AS (
    SELECT 'SOS_REPORTS', 'LOCATION' FROM DUAL UNION ALL
    SELECT 'INCIDENTS', 'LOCATION' FROM DUAL UNION ALL
    SELECT 'EVACUATION_CENTERS', 'LOCATION' FROM DUAL UNION ALL
    SELECT 'VERIFICATION_EVIDENCE', 'LOCATION' FROM DUAL UNION ALL
    SELECT 'HOSPITALS', 'LOCATION' FROM DUAL UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'LOCATION' FROM DUAL UNION ALL
    SELECT 'RESPONDER_TEAMS', 'LOCATION' FROM DUAL UNION ALL
    SELECT 'BARANGAY_BOUNDARIES', 'GEOMETRY' FROM DUAL
  )
  SELECT COUNT(*)
    INTO l_missing
    FROM expected e
   WHERE NOT EXISTS (
     SELECT 1
       FROM ALL_SDO_GEOM_METADATA m
      WHERE m.OWNER = 'RESQCITY_APP'
        AND m.TABLE_NAME = e.table_name
        AND m.COLUMN_NAME = e.column_name
   );
  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20946,
      'M6-M8 M7 postflight failed: required metadata row is missing; missing=' || l_missing
    );
  END IF;

  FOR r IN (
    SELECT TABLE_NAME, COLUMN_NAME, DIMINFO, SRID
      FROM ALL_SDO_GEOM_METADATA
     WHERE OWNER = 'RESQCITY_APP'
     ORDER BY TABLE_NAME, COLUMN_NAME
  ) LOOP
    l_diminfo := r.DIMINFO;
    IF r.SRID <> 4326
       OR l_diminfo IS NULL
       OR l_diminfo.COUNT <> 2
       OR l_diminfo(1).SDO_DIMNAME <> 'Longitude'
       OR l_diminfo(1).SDO_LB <> -180
       OR l_diminfo(1).SDO_UB <> 180
       OR l_diminfo(1).SDO_TOLERANCE <> 0.000001
       OR l_diminfo(2).SDO_DIMNAME <> 'Latitude'
       OR l_diminfo(2).SDO_LB <> -90
       OR l_diminfo(2).SDO_UB <> 90
       OR l_diminfo(2).SDO_TOLERANCE <> 0.000001
    THEN
      l_bad := l_bad + 1;
    END IF;
  END LOOP;

  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20947,
      'M6-M8 M7 postflight failed: spatial metadata dimensions are invalid; bad=' || l_bad
    );
  END IF;
END;
/
PROMPT M6_M8_METADATA_POSTFLIGHT|PASS

-- Index postflight: the named indexes must be valid Spatial V2 domain indexes
-- and retain their point/polygon layer constraints.
DECLARE
  l_index_count PLS_INTEGER;
  l_missing     PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_index_count
    FROM ALL_INDEXES
   WHERE OWNER = 'RESQCITY_APP'
     AND INDEX_TYPE = 'DOMAIN'
     AND ITYP_OWNER = 'MDSYS'
     AND ITYP_NAME = 'SPATIAL_INDEX_V2'
     AND STATUS = 'VALID'
     AND DOMIDX_STATUS = 'VALID'
     AND DOMIDX_OPSTATUS = 'VALID';
  IF l_index_count <> 8 THEN
    RAISE_APPLICATION_ERROR(
      -20948,
      'M6-M8 M7 postflight failed: expected exactly eight valid Spatial V2 indexes; found=' || l_index_count
    );
  END IF;

  WITH expected (index_name, table_name, column_name, layer_gtype) AS (
    SELECT 'RQC_M7_SOS_LOCATION_SX', 'SOS_REPORTS', 'LOCATION', 'POINT' FROM DUAL UNION ALL
    SELECT 'RQC_M7_INCIDENTS_LOCATION_SX', 'INCIDENTS', 'LOCATION', 'POINT' FROM DUAL UNION ALL
    SELECT 'RQC_M7_EVC_LOCATION_SX', 'EVACUATION_CENTERS', 'LOCATION', 'POINT' FROM DUAL UNION ALL
    SELECT 'RQC_M7_EVIDENCE_LOCATION_SX', 'VERIFICATION_EVIDENCE', 'LOCATION', 'POINT' FROM DUAL UNION ALL
    SELECT 'RQC_M7_HOSPITALS_LOCATION_SX', 'HOSPITALS', 'LOCATION', 'POINT' FROM DUAL UNION ALL
    SELECT 'RQC_M7_PUBS_LOCATION_SX', 'PUBLIC_EVACUATION_SITES', 'LOCATION', 'POINT' FROM DUAL UNION ALL
    SELECT 'RQC_M7_TEAMS_LOCATION_SX', 'RESPONDER_TEAMS', 'LOCATION', 'POINT' FROM DUAL UNION ALL
    SELECT 'RQC_M7_BOUNDARY_GEOMETRY_SX', 'BARANGAY_BOUNDARIES', 'GEOMETRY', 'MULTIPOLYGON' FROM DUAL
  )
  SELECT COUNT(*)
    INTO l_missing
    FROM expected e
   WHERE NOT EXISTS (
     SELECT 1
       FROM ALL_INDEXES i
       JOIN ALL_IND_COLUMNS ic
         ON ic.INDEX_OWNER = i.OWNER
        AND ic.INDEX_NAME = i.INDEX_NAME
        AND ic.TABLE_OWNER = i.TABLE_OWNER
        AND ic.TABLE_NAME = i.TABLE_NAME
      WHERE i.OWNER = 'RESQCITY_APP'
        AND i.INDEX_NAME = e.index_name
        AND i.TABLE_OWNER = 'RESQCITY_APP'
        AND i.TABLE_NAME = e.table_name
        AND i.INDEX_TYPE = 'DOMAIN'
        AND i.ITYP_OWNER = 'MDSYS'
        AND i.ITYP_NAME = 'SPATIAL_INDEX_V2'
        AND i.STATUS = 'VALID'
        AND i.DOMIDX_STATUS = 'VALID'
        AND i.DOMIDX_OPSTATUS = 'VALID'
        AND UPPER(NVL(i.PARAMETERS, ' ')) LIKE '%LAYER_GTYPE=' || e.layer_gtype || '%'
        AND ic.COLUMN_NAME = e.column_name
        AND ic.COLUMN_POSITION = 1
   );

  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20949,
      'M6-M8 M7 postflight failed: Spatial V2 index/layer constraints are incomplete; missing=' || l_missing
    );
  END IF;
END;
/
PROMPT M6_M8_INDEX_POSTFLIGHT|PASS

-- Existing null geometry values remain legal, but every non-null point layer
-- value must be a valid 2D SRID-4326 point before version 3 is recorded.
-- MDSYS.SDO_GEOM validation is invoker-rights in Oracle 26ai, so keep these
-- checks inside a temporary owner-owned definer-rights helper while the
-- migration is running as SYSDBA.
CREATE OR REPLACE PROCEDURE RESQCITY_APP.RQC_M7_VALIDATE_POINTS_TMP
AUTHID DEFINER
AS
  l_bad PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_bad
    FROM RESQCITY_APP.SOS_REPORTS t
   WHERE t.LOCATION IS NOT NULL
     AND (
       NVL(t.LOCATION.SDO_GTYPE, -1) <> 2001
       OR NVL(t.LOCATION.SDO_SRID, -1) <> 4326
       OR NVL(MDSYS.SDO_GEOM.VALIDATE_GEOMETRY_WITH_CONTEXT(t.LOCATION, 0.000001), 'FALSE') <> 'TRUE'
     );
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20950, 'M6-M8 M7 postflight failed: SOS_REPORTS point geometries are invalid; bad=' || l_bad);
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM RESQCITY_APP.INCIDENTS t
   WHERE t.LOCATION IS NOT NULL
     AND (
       NVL(t.LOCATION.SDO_GTYPE, -1) <> 2001
       OR NVL(t.LOCATION.SDO_SRID, -1) <> 4326
       OR NVL(MDSYS.SDO_GEOM.VALIDATE_GEOMETRY_WITH_CONTEXT(t.LOCATION, 0.000001), 'FALSE') <> 'TRUE'
     );
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20951, 'M6-M8 M7 postflight failed: INCIDENTS point geometries are invalid; bad=' || l_bad);
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM RESQCITY_APP.EVACUATION_CENTERS t
   WHERE t.LOCATION IS NOT NULL
     AND (
       NVL(t.LOCATION.SDO_GTYPE, -1) <> 2001
       OR NVL(t.LOCATION.SDO_SRID, -1) <> 4326
       OR NVL(MDSYS.SDO_GEOM.VALIDATE_GEOMETRY_WITH_CONTEXT(t.LOCATION, 0.000001), 'FALSE') <> 'TRUE'
     );
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20952, 'M6-M8 M7 postflight failed: EVACUATION_CENTERS point geometries are invalid; bad=' || l_bad);
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM RESQCITY_APP.VERIFICATION_EVIDENCE t
   WHERE t.LOCATION IS NOT NULL
     AND (
       NVL(t.LOCATION.SDO_GTYPE, -1) <> 2001
       OR NVL(t.LOCATION.SDO_SRID, -1) <> 4326
       OR NVL(MDSYS.SDO_GEOM.VALIDATE_GEOMETRY_WITH_CONTEXT(t.LOCATION, 0.000001), 'FALSE') <> 'TRUE'
     );
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20953, 'M6-M8 M7 postflight failed: VERIFICATION_EVIDENCE point geometries are invalid; bad=' || l_bad);
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM RESQCITY_APP.HOSPITALS t
   WHERE t.LOCATION IS NOT NULL
     AND (
       NVL(t.LOCATION.SDO_GTYPE, -1) <> 2001
       OR NVL(t.LOCATION.SDO_SRID, -1) <> 4326
       OR NVL(MDSYS.SDO_GEOM.VALIDATE_GEOMETRY_WITH_CONTEXT(t.LOCATION, 0.000001), 'FALSE') <> 'TRUE'
     );
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20954, 'M6-M8 M7 postflight failed: HOSPITALS point geometries are invalid; bad=' || l_bad);
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM RESQCITY_APP.PUBLIC_EVACUATION_SITES t
   WHERE t.LOCATION IS NOT NULL
     AND (
       NVL(t.LOCATION.SDO_GTYPE, -1) <> 2001
       OR NVL(t.LOCATION.SDO_SRID, -1) <> 4326
       OR NVL(MDSYS.SDO_GEOM.VALIDATE_GEOMETRY_WITH_CONTEXT(t.LOCATION, 0.000001), 'FALSE') <> 'TRUE'
     );
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20955, 'M6-M8 M7 postflight failed: PUBLIC_EVACUATION_SITES point geometries are invalid; bad=' || l_bad);
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM RESQCITY_APP.RESPONDER_TEAMS t
   WHERE t.LOCATION IS NOT NULL
     AND (
       NVL(t.LOCATION.SDO_GTYPE, -1) <> 2001
       OR NVL(t.LOCATION.SDO_SRID, -1) <> 4326
       OR NVL(MDSYS.SDO_GEOM.VALIDATE_GEOMETRY_WITH_CONTEXT(t.LOCATION, 0.000001), 'FALSE') <> 'TRUE'
     );
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20964, 'M6-M8 M7 postflight failed: RESPONDER_TEAMS point geometries are invalid; bad=' || l_bad);
  END IF;
END;
/

BEGIN
  RESQCITY_APP.RQC_M7_VALIDATE_POINTS_TMP;
END;
/

DROP PROCEDURE RESQCITY_APP.RQC_M7_VALIDATE_POINTS_TMP;

PROMPT M6_M8_POINT_GEOMETRY_POSTFLIGHT|PASS

-- Recompile M2 dependents invalidated by additive M6-M8 DDL.
-- Oracle invalidates dependent program objects when a referenced table gains
-- columns, even when their referenced columns are unchanged. Recompile the
-- existing packages/views before the final validity gate; do not replace or
-- recreate any M1/M2 object here.
ALTER PACKAGE RESQCITY_APP.PKG_AUDIT COMPILE BODY;
ALTER PACKAGE RESQCITY_APP.PKG_DISPATCH COMPILE BODY;
ALTER PACKAGE RESQCITY_APP.PKG_INCIDENT COMPILE BODY;
ALTER PACKAGE RESQCITY_APP.PKG_RESOURCE COMPILE BODY;
ALTER PACKAGE RESQCITY_APP.PKG_SOS COMPILE BODY;
ALTER VIEW RESQCITY_APP.V_ACTIVE_DISPATCHES COMPILE;
ALTER VIEW RESQCITY_APP.V_AVAILABLE_RESPONDERS COMPILE;
ALTER VIEW RESQCITY_APP.V_AVAILABLE_RESPONSE_ASSETS COMPILE;
ALTER VIEW RESQCITY_APP.V_RESOURCE_STOCK COMPILE;

-- Boundary rows remain empty until an authoritative polygon feature
-- collection is available; this migration never fabricates or approximates one.
DECLARE
  l_boundary_count PLS_INTEGER;
  l_invalid        PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_boundary_count
    FROM RESQCITY_APP.BARANGAY_BOUNDARIES;
  IF l_boundary_count <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20956,
      'M6-M8 M7 postflight failed: boundary rows must remain zero; found=' || l_boundary_count
    );
  END IF;

  SELECT COUNT(*)
    INTO l_invalid
    FROM ALL_OBJECTS
   WHERE OWNER = 'RESQCITY_APP'
     AND STATUS <> 'VALID';
  IF l_invalid <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20957,
      'M6-M8 M7 postflight failed: RESQCITY_APP contains invalid objects; invalid=' || l_invalid
    );
  END IF;
END;
/
PROMPT M6_M8_SPATIAL_POSTFLIGHT|PASS

INSERT INTO RESQCITY_APP.RESQCITY_SCHEMA_MIGRATIONS (
  VERSION,
  MIGRATION_NAME,
  APPLIED_AT
) VALUES (
  3,
  'M6_M8_OPERATIONAL_CORE',
  SYSTIMESTAMP
);

COMMIT;
PROMPT M6_M8_MIGRATION_003|VERSION=003|PASS
EXIT SUCCESS
