-- ResQCity M7 Oracle Spatial contract (read-only).
--
-- Run after the complete version-3 migration entrypoint and before any live
-- spatial API verification.  This script observes only data-dictionary and
-- existing-row state; it performs no DDL or DML and exits with ROLLBACK.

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

-- The combined version-3 entrypoint is recorded only after authentication and
-- Spatial postflight gates have succeeded.
DECLARE
  l_migration_count PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_migration_count
    FROM RESQCITY_APP.RESQCITY_SCHEMA_MIGRATIONS
   WHERE VERSION = 3
     AND MIGRATION_NAME = 'M6_M8_OPERATIONAL_CORE';

  IF l_migration_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20961,
      'M7 Spatial contract violation: version 3 migration name is missing or duplicated'
    );
  END IF;
END;
/
PROMPT M7_MIGRATION_CONTRACT|PASS

-- BARANGAY_BOUNDARIES is additive storage for future authoritative polygons.
-- Identity remains in BARANGAYS; one boundary row may reference each identity.
DECLARE
  l_table_count PLS_INTEGER;
  l_missing     PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_table_count
    FROM ALL_TABLES
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'BARANGAY_BOUNDARIES';

  IF l_table_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20962,
      'M7 Spatial contract violation: BARANGAY_BOUNDARIES table is missing or duplicated'
    );
  END IF;

  WITH expected (
    column_name,
    data_type,
    data_type_owner,
    nullable,
    char_length,
    char_used
  ) AS (
    SELECT 'BARANGAY_BOUNDARY_ID', 'NUMBER', '-', 'N', CAST(NULL AS NUMBER), '-' FROM DUAL UNION ALL
    SELECT 'BARANGAY_ID', 'NUMBER', '-', 'N', CAST(NULL AS NUMBER), '-' FROM DUAL UNION ALL
    SELECT 'GEOMETRY', 'SDO_GEOMETRY', 'MDSYS', 'N', CAST(NULL AS NUMBER), '-' FROM DUAL UNION ALL
    SELECT 'DATASET_SOURCE_ID', 'NUMBER', '-', 'N', CAST(NULL AS NUMBER), '-' FROM DUAL UNION ALL
    SELECT 'SOURCE_FEATURE_ID', 'VARCHAR2', '-', 'N', 256, 'C' FROM DUAL UNION ALL
    SELECT 'SOURCE_UPDATED_AT', 'TIMESTAMP(6) WITH TIME ZONE', '-', 'Y', CAST(NULL AS NUMBER), '-' FROM DUAL UNION ALL
    SELECT 'CREATED_AT', 'TIMESTAMP(6) WITH TIME ZONE', '-', 'N', CAST(NULL AS NUMBER), '-' FROM DUAL UNION ALL
    SELECT 'UPDATED_AT', 'TIMESTAMP(6) WITH TIME ZONE', '-', 'N', CAST(NULL AS NUMBER), '-'
      FROM DUAL
  )
  SELECT COUNT(*)
    INTO l_missing
    FROM expected e
   WHERE NOT EXISTS (
     SELECT 1
       FROM ALL_TAB_COLUMNS c
      WHERE c.OWNER = 'RESQCITY_APP'
        AND c.TABLE_NAME = 'BARANGAY_BOUNDARIES'
        AND c.COLUMN_NAME = e.column_name
        AND c.DATA_TYPE = e.data_type
        AND NVL(c.DATA_TYPE_OWNER, '-') = e.data_type_owner
        AND c.NULLABLE = e.nullable
        AND (e.char_length IS NULL OR c.CHAR_LENGTH = e.char_length)
        AND (e.char_used = '-' OR c.CHAR_USED = e.char_used)
   );

  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20963,
      'M7 Spatial contract violation: BARANGAY_BOUNDARIES columns are incomplete; missing=' || l_missing
    );
  END IF;
END;
/
PROMPT M7_BOUNDARY_COLUMNS|PASS

-- The surrogate key must be an identity column and the named constraints must
-- remain enabled and validated.
DECLARE
  l_count  PLS_INTEGER;
  l_bad_fk PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_count
    FROM ALL_TAB_COLUMNS
   WHERE OWNER = 'RESQCITY_APP'
     AND TABLE_NAME = 'BARANGAY_BOUNDARIES'
     AND COLUMN_NAME = 'BARANGAY_BOUNDARY_ID'
     AND IDENTITY_COLUMN = 'YES';
  IF l_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20964,
      'M7 Spatial contract violation: boundary primary key must be an identity column'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM ALL_CONSTRAINTS c
    JOIN ALL_CONS_COLUMNS cc
      ON cc.OWNER = c.OWNER
     AND cc.CONSTRAINT_NAME = c.CONSTRAINT_NAME
     AND cc.TABLE_NAME = c.TABLE_NAME
   WHERE c.OWNER = 'RESQCITY_APP'
     AND c.TABLE_NAME = 'BARANGAY_BOUNDARIES'
     AND c.CONSTRAINT_NAME = 'RQC_M7_BOUNDARIES_PK'
     AND c.CONSTRAINT_TYPE = 'P'
     AND c.STATUS = 'ENABLED'
     AND c.VALIDATED = 'VALIDATED'
     AND cc.POSITION = 1
     AND cc.COLUMN_NAME = 'BARANGAY_BOUNDARY_ID';
  IF l_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20965,
      'M7 Spatial contract violation: boundary primary-key constraint is missing or invalid'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM ALL_CONSTRAINTS c
    JOIN ALL_CONS_COLUMNS cc
      ON cc.OWNER = c.OWNER
     AND cc.CONSTRAINT_NAME = c.CONSTRAINT_NAME
     AND cc.TABLE_NAME = c.TABLE_NAME
   WHERE c.OWNER = 'RESQCITY_APP'
     AND c.TABLE_NAME = 'BARANGAY_BOUNDARIES'
     AND c.CONSTRAINT_NAME = 'RQC_M7_BOUNDARIES_BARANGAY_UK'
     AND c.CONSTRAINT_TYPE = 'U'
     AND c.STATUS = 'ENABLED'
     AND c.VALIDATED = 'VALIDATED'
     AND cc.POSITION = 1
     AND cc.COLUMN_NAME = 'BARANGAY_ID';
  IF l_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20966,
      'M7 Spatial contract violation: one-boundary-per-barangay unique constraint is missing or invalid'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_count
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
  IF l_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20967,
      'M7 Spatial contract violation: boundary geometry SRID=4326 check is missing or invalid'
    );
  END IF;

  WITH expected (constraint_name, column_name, referenced_table, referenced_column) AS (
    SELECT 'RQC_M7_BOUNDARIES_BARANGAY_FK', 'BARANGAY_ID', 'BARANGAYS', 'BARANGAY_ID' FROM DUAL UNION ALL
    SELECT 'RQC_M7_BOUNDARIES_SOURCE_FK', 'DATASET_SOURCE_ID', 'DATASET_SOURCES', 'DATASET_SOURCE_ID'
      FROM DUAL
  )
  SELECT COUNT(*)
    INTO l_bad_fk
    FROM expected e
   WHERE NOT EXISTS (
     SELECT 1
       FROM ALL_CONSTRAINTS c
       JOIN ALL_CONS_COLUMNS cc
         ON cc.OWNER = c.OWNER
        AND cc.CONSTRAINT_NAME = c.CONSTRAINT_NAME
        AND cc.TABLE_NAME = c.TABLE_NAME
       JOIN ALL_CONSTRAINTS rc
         ON rc.OWNER = c.R_OWNER
        AND rc.CONSTRAINT_NAME = c.R_CONSTRAINT_NAME
       JOIN ALL_CONS_COLUMNS rcc
         ON rcc.OWNER = rc.OWNER
        AND rcc.CONSTRAINT_NAME = rc.CONSTRAINT_NAME
        AND rcc.TABLE_NAME = rc.TABLE_NAME
        AND rcc.POSITION = cc.POSITION
      WHERE c.OWNER = 'RESQCITY_APP'
        AND c.TABLE_NAME = 'BARANGAY_BOUNDARIES'
        AND c.CONSTRAINT_NAME = e.constraint_name
        AND c.CONSTRAINT_TYPE = 'R'
        AND c.STATUS = 'ENABLED'
        AND c.VALIDATED = 'VALIDATED'
        AND cc.POSITION = 1
        AND cc.COLUMN_NAME = e.column_name
        AND rc.OWNER = 'RESQCITY_APP'
        AND rc.TABLE_NAME = e.referenced_table
        AND rcc.COLUMN_NAME = e.referenced_column
   );
  IF l_bad_fk <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20968,
      'M7 Spatial contract violation: boundary foreign keys are incomplete; missing=' || l_bad_fk
    );
  END IF;
END;
/
PROMPT M7_BOUNDARY_CONSTRAINTS|PASS

-- RESPONDER_TEAMS receives a nullable persisted point derived from its legacy
-- base coordinates.  The check protects the layer's type and SRID; the data
-- checks below prove the deterministic longitude/latitude backfill.
DECLARE
  l_column_count     PLS_INTEGER;
  l_constraint_count PLS_INTEGER;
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
      -20982,
      'M7 Spatial contract violation: RESPONDER_TEAMS.LOCATION must be nullable MDSYS.SDO_GEOMETRY'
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
      -20983,
      'M7 Spatial contract violation: RESPONDER_TEAMS.LOCATION type/SRID check is missing or invalid'
    );
  END IF;
END;
/
PROMPT M7_TEAM_LOCATION_SCHEMA|PASS

-- Every persisted M7 geometry column has one SRID-4326 metadata row.  The
-- dimension order is longitude (X) then latitude (Y), with world bounds and a
-- deliberately fine tolerance rather than Oracle 26ai's 0.05 default.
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
      -20969,
      'M7 Spatial contract violation: expected exactly eight RESQCITY_APP metadata rows; found=' || l_metadata_count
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
      -20970,
      'M7 Spatial contract violation: required geometry metadata rows are missing; missing=' || l_missing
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
      -20971,
      'M7 Spatial contract violation: metadata SRID/dimension bounds/order/tolerance are invalid; bad=' || l_bad
    );
  END IF;
END;
/
PROMPT M7_METADATA|PASS

-- Spatial V2 indexes are domain indexes on exactly the eight geometry layers.
-- INDEX_TYPE/ITYP_OWNER/ITYP_NAME are the Oracle dictionary exposure used by
-- this contract; DOMIDX_* additionally proves that the domain operation is
-- valid.  layer_gtype constrains points and the future boundary layer.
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
      -20972,
      'M7 Spatial contract violation: expected exactly eight valid Spatial V2 domain indexes; found=' || l_index_count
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
      -20973,
      'M7 Spatial contract violation: expected Spatial V2 indexes or layer constraints are missing; missing=' || l_missing
    );
  END IF;
END;
/
PROMPT M7_INDEXES|PASS

-- Existing non-null geometries must remain 2D points with SRID 4326.  This
-- read-only contract checks persisted type and SRID only; the invoker-rights
-- geometry validation API runs in migration 003's owner-definer helper.  Null
-- LOCATION values are intentionally allowed by the legacy M1/M2 schemas.
DECLARE
  l_bad PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_bad
    FROM RESQCITY_APP.SOS_REPORTS t
   WHERE t.LOCATION IS NOT NULL
     AND (
       NVL(t.LOCATION.SDO_GTYPE, -1) <> 2001
       OR NVL(t.LOCATION.SDO_SRID, -1) <> 4326
     );
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20974, 'M7 Spatial contract violation: SOS_REPORTS point geometries are invalid; bad=' || l_bad);
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM RESQCITY_APP.INCIDENTS t
   WHERE t.LOCATION IS NOT NULL
     AND (
       NVL(t.LOCATION.SDO_GTYPE, -1) <> 2001
       OR NVL(t.LOCATION.SDO_SRID, -1) <> 4326
     );
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20975, 'M7 Spatial contract violation: INCIDENTS point geometries are invalid; bad=' || l_bad);
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM RESQCITY_APP.EVACUATION_CENTERS t
   WHERE t.LOCATION IS NOT NULL
     AND (
       NVL(t.LOCATION.SDO_GTYPE, -1) <> 2001
       OR NVL(t.LOCATION.SDO_SRID, -1) <> 4326
     );
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20976, 'M7 Spatial contract violation: EVACUATION_CENTERS point geometries are invalid; bad=' || l_bad);
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM RESQCITY_APP.VERIFICATION_EVIDENCE t
   WHERE t.LOCATION IS NOT NULL
     AND (
       NVL(t.LOCATION.SDO_GTYPE, -1) <> 2001
       OR NVL(t.LOCATION.SDO_SRID, -1) <> 4326
     );
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20977, 'M7 Spatial contract violation: VERIFICATION_EVIDENCE point geometries are invalid; bad=' || l_bad);
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM RESQCITY_APP.HOSPITALS t
   WHERE t.LOCATION IS NOT NULL
     AND (
       NVL(t.LOCATION.SDO_GTYPE, -1) <> 2001
       OR NVL(t.LOCATION.SDO_SRID, -1) <> 4326
     );
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20978, 'M7 Spatial contract violation: HOSPITALS point geometries are invalid; bad=' || l_bad);
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM RESQCITY_APP.PUBLIC_EVACUATION_SITES t
   WHERE t.LOCATION IS NOT NULL
     AND (
       NVL(t.LOCATION.SDO_GTYPE, -1) <> 2001
       OR NVL(t.LOCATION.SDO_SRID, -1) <> 4326
     );
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20979, 'M7 Spatial contract violation: PUBLIC_EVACUATION_SITES point geometries are invalid; bad=' || l_bad);
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM RESQCITY_APP.RESPONDER_TEAMS t
   WHERE t.LOCATION IS NOT NULL
     AND (
       NVL(t.LOCATION.SDO_GTYPE, -1) <> 2001
       OR NVL(t.LOCATION.SDO_SRID, -1) <> 4326
     );
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20984, 'M7 Spatial contract violation: RESPONDER_TEAMS point geometries are invalid; bad=' || l_bad);
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM RESQCITY_APP.RESPONDER_TEAMS t
   WHERE t.BASE_LATITUDE IS NOT NULL
     AND t.BASE_LONGITUDE IS NOT NULL
     AND (
       t.LOCATION IS NULL
       OR NVL(t.LOCATION.SDO_POINT.X, -999999) <> t.BASE_LONGITUDE
       OR NVL(t.LOCATION.SDO_POINT.Y, -999999) <> t.BASE_LATITUDE
     );
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20985, 'M7 Spatial contract violation: RESPONDER_TEAMS deterministic base-coordinate backfill is incomplete; bad=' || l_bad);
  END IF;
END;
/
PROMPT M7_POINT_GEOMETRY|PASS

-- This run has no authoritative QC barangay polygon feature collection.  The
-- controlled result for every containment request is therefore no-match with
-- an explicit status, never a fabricated or approximate polygon match.
DECLARE
  l_boundary_count PLS_INTEGER;
  l_match_status   VARCHAR2(32 CHAR);
BEGIN
  SELECT COUNT(*)
    INTO l_boundary_count
    FROM RESQCITY_APP.BARANGAY_BOUNDARIES;
  IF l_boundary_count <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20980,
      'M7 Spatial contract violation: boundary rows must remain zero until an authoritative polygon source is available; found=' || l_boundary_count
    );
  END IF;

  SELECT CASE
           WHEN EXISTS (SELECT 1 FROM RESQCITY_APP.BARANGAY_BOUNDARIES)
             THEN 'MATCH'
           ELSE 'NO_BOUNDARY_DATA'
         END
    INTO l_match_status
    FROM DUAL;

  IF l_match_status <> 'NO_BOUNDARY_DATA' THEN
    RAISE_APPLICATION_ERROR(
      -20981,
      'M7 Spatial contract violation: containment no-match status must be NO_BOUNDARY_DATA'
    );
  END IF;
END;
/
PROMPT M7_NO_BOUNDARY_DATA|PASS
PROMPT M7_SPATIAL_CONTRACT|PASS
EXIT SUCCESS ROLLBACK
