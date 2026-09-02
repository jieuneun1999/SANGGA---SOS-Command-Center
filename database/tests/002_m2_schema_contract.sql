-- ResQCity Milestone 2 schema contract (metadata-only, TDD RED).
--
-- This contract deliberately contains no schema-changing statements.  It is
-- run after the additive M2 migration and is expected to stop at the version-2
-- precondition on an M1-only database.  Run it with SQL*Plus as / AS SYSDBA.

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

-- The M1 ledger must remain present and M2 must be recorded exactly once.
-- Checking this first gives an M1-only installation a deterministic RED reason.
DECLARE
  l_migration_table PLS_INTEGER;
  l_m1_count        PLS_INTEGER;
  l_m2_count        PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_migration_table
    FROM all_tables
   WHERE owner = 'RESQCITY_APP'
     AND table_name = 'RESQCITY_SCHEMA_MIGRATIONS';

  IF l_migration_table <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20601,
      'M2 schema contract precondition failed: M1 migration ledger is missing'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_m1_count
    FROM RESQCITY_APP.RESQCITY_SCHEMA_MIGRATIONS
   WHERE VERSION = 1;

  IF l_m1_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20602,
      'M2 schema contract precondition failed: migration version 1 must exist exactly once; found='
      || l_m1_count
    );
  END IF;

  SELECT COUNT(*)
    INTO l_m2_count
    FROM RESQCITY_APP.RESQCITY_SCHEMA_MIGRATIONS
   WHERE VERSION = 2;

  IF l_m2_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20603,
      'M2 schema contract violation: migration ledger version 2 is missing or duplicated; found='
      || l_m2_count
    );
  END IF;
END;
/
PROMPT M2_MIGRATION_LEDGER|PASS

-- M1 preservation: the exact 18 core and 18 reference/ledger tables remain.
DECLARE
  l_missing PLS_INTEGER;
  l_present PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_missing
    FROM (
      SELECT 'USERS' table_name FROM dual UNION ALL
      SELECT 'CITIZENS' FROM dual UNION ALL
      SELECT 'DEVICES' FROM dual UNION ALL
      SELECT 'SOS_REPORTS' FROM dual UNION ALL
      SELECT 'INCIDENTS' FROM dual UNION ALL
      SELECT 'INCIDENT_REPORT_LINKS' FROM dual UNION ALL
      SELECT 'INCIDENT_STATUS_HISTORY' FROM dual UNION ALL
      SELECT 'RESPONDERS' FROM dual UNION ALL
      SELECT 'RESPONDER_TEAMS' FROM dual UNION ALL
      SELECT 'RESPONDER_CAPABILITIES' FROM dual UNION ALL
      SELECT 'VEHICLES' FROM dual UNION ALL
      SELECT 'EVACUATION_CENTERS' FROM dual UNION ALL
      SELECT 'RESOURCES' FROM dual UNION ALL
      SELECT 'RESOURCE_INVENTORY' FROM dual UNION ALL
      SELECT 'RESOURCE_MOVEMENTS' FROM dual UNION ALL
      SELECT 'DISPATCHES' FROM dual UNION ALL
      SELECT 'VERIFICATION_EVIDENCE' FROM dual UNION ALL
      SELECT 'AUDIT_LOG' FROM dual
    ) expected
   WHERE NOT EXISTS (
     SELECT 1
       FROM all_tables actual
      WHERE actual.owner = 'RESQCITY_APP'
        AND actual.table_name = expected.table_name
   );

  SELECT COUNT(*)
    INTO l_present
    FROM all_tables
   WHERE owner = 'RESQCITY_APP'
     AND table_name IN (
       'USERS', 'CITIZENS', 'DEVICES', 'SOS_REPORTS', 'INCIDENTS',
       'INCIDENT_REPORT_LINKS', 'INCIDENT_STATUS_HISTORY', 'RESPONDERS',
       'RESPONDER_TEAMS', 'RESPONDER_CAPABILITIES', 'VEHICLES',
       'EVACUATION_CENTERS', 'RESOURCES', 'RESOURCE_INVENTORY',
       'RESOURCE_MOVEMENTS', 'DISPATCHES', 'VERIFICATION_EVIDENCE',
       'AUDIT_LOG'
     );

  IF l_missing <> 0 OR l_present <> 18 THEN
    RAISE_APPLICATION_ERROR(
      -20604,
      'M2 schema contract violation: M1 core tables were not preserved; missing='
      || l_missing || ', present=' || l_present
    );
  END IF;

  SELECT COUNT(*)
    INTO l_missing
    FROM (
      SELECT 'RESQCITY_SCHEMA_MIGRATIONS' table_name FROM dual UNION ALL
      SELECT 'APP_ROLES' FROM dual UNION ALL
      SELECT 'USER_STATUSES' FROM dual UNION ALL
      SELECT 'DEVICE_STATUSES' FROM dual UNION ALL
      SELECT 'SOS_STATUSES' FROM dual UNION ALL
      SELECT 'INCIDENT_TYPES' FROM dual UNION ALL
      SELECT 'INCIDENT_STATUSES' FROM dual UNION ALL
      SELECT 'PRIORITY_LEVELS' FROM dual UNION ALL
      SELECT 'RESPONDER_STATUSES' FROM dual UNION ALL
      SELECT 'TEAM_STATUSES' FROM dual UNION ALL
      SELECT 'VEHICLE_STATUSES' FROM dual UNION ALL
      SELECT 'EVACUATION_CENTER_STATUSES' FROM dual UNION ALL
      SELECT 'RESOURCE_CATEGORIES' FROM dual UNION ALL
      SELECT 'RESOURCE_MOVEMENT_TYPES' FROM dual UNION ALL
      SELECT 'DISPATCH_STATUSES' FROM dual UNION ALL
      SELECT 'EVIDENCE_SOURCE_TYPES' FROM dual UNION ALL
      SELECT 'RELIABILITY_CLASSES' FROM dual UNION ALL
      SELECT 'RESPONDER_CAPABILITY_TYPES' FROM dual
    ) expected
   WHERE NOT EXISTS (
     SELECT 1
       FROM all_tables actual
      WHERE actual.owner = 'RESQCITY_APP'
        AND actual.table_name = expected.table_name
   );

  SELECT COUNT(*)
    INTO l_present
    FROM all_tables
   WHERE owner = 'RESQCITY_APP'
     AND table_name IN (
       'RESQCITY_SCHEMA_MIGRATIONS', 'APP_ROLES', 'USER_STATUSES',
       'DEVICE_STATUSES', 'SOS_STATUSES', 'INCIDENT_TYPES',
       'INCIDENT_STATUSES', 'PRIORITY_LEVELS', 'RESPONDER_STATUSES',
       'TEAM_STATUSES', 'VEHICLE_STATUSES', 'EVACUATION_CENTER_STATUSES',
       'RESOURCE_CATEGORIES', 'RESOURCE_MOVEMENT_TYPES',
       'DISPATCH_STATUSES', 'EVIDENCE_SOURCE_TYPES', 'RELIABILITY_CLASSES',
       'RESPONDER_CAPABILITY_TYPES'
     );

  IF l_missing <> 0 OR l_present <> 18 THEN
    RAISE_APPLICATION_ERROR(
      -20605,
      'M2 schema contract violation: M1 reference/ledger tables were not preserved; missing='
      || l_missing || ', present=' || l_present
    );
  END IF;

  SELECT COUNT(*)
    INTO l_missing
    FROM all_constraints
   WHERE owner = 'RESQCITY_APP'
     AND constraint_name LIKE 'RQC_M1_%'
     AND (status <> 'ENABLED' OR validated <> 'VALIDATED');

  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20606,
      'M2 schema contract violation: preserved M1 constraints must remain enabled and validated; bad='
      || l_missing
    );
  END IF;

  SELECT COUNT(*)
    INTO l_missing
    FROM (
      SELECT 'V_ACTIVE_INCIDENTS' object_name FROM dual UNION ALL
      SELECT 'V_AVAILABLE_RESPONDERS' FROM dual UNION ALL
      SELECT 'V_EVACUATION_CAPACITY' FROM dual UNION ALL
      SELECT 'V_RESOURCE_STOCK' FROM dual
    ) expected
   WHERE NOT EXISTS (
     SELECT 1
       FROM all_objects actual
      WHERE actual.owner = 'RESQCITY_APP'
        AND actual.object_type = 'VIEW'
        AND actual.status = 'VALID'
        AND actual.object_name = expected.object_name
   );

  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20626,
      'M2 schema contract violation: preserved M1 views must remain valid; missing=' || l_missing
    );
  END IF;
END;
/
PROMPT M2_M1_PRESERVATION|PASS

-- The additive M2 table set is exactly the 13 tables named by the plan.
DECLARE
  l_missing PLS_INTEGER;
  l_present PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_missing
    FROM (
      SELECT 'DATASET_SOURCES' table_name FROM dual UNION ALL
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
      SELECT 'DISPATCH_RESOURCE_ALLOCATIONS' FROM dual
    ) expected
   WHERE NOT EXISTS (
     SELECT 1
       FROM all_tables actual
      WHERE actual.owner = 'RESQCITY_APP'
        AND actual.table_name = expected.table_name
   );

  SELECT COUNT(*)
    INTO l_present
    FROM all_tables
   WHERE owner = 'RESQCITY_APP'
     AND table_name IN (
       'DATASET_SOURCES', 'QC_DISTRICTS', 'BARANGAYS', 'BARANGAY_ALIASES',
       'HOSPITALS', 'PUBLIC_EVACUATION_SITES', 'EVACUATION_CENTER_HAZARDS',
       'SOS_EMERGENCY_TYPES', 'CONNECTIVITY_STATES', 'TRANSPORT_METHODS',
       'SOS_TO_INCIDENT_TYPE_MAP', 'RESOURCE_ALLOCATION_STATUSES',
       'DISPATCH_RESOURCE_ALLOCATIONS'
     );

  IF l_missing <> 0 OR l_present <> 13 THEN
    RAISE_APPLICATION_ERROR(
      -20607,
      'M2 schema contract violation: expected 13 additive M2 tables; missing='
      || l_missing || ', present=' || l_present
    );
  END IF;
END;
/
PROMPT M2_TABLES|PASS

-- Required columns and nullability on the six public tables and bridge table.
DECLARE
  l_missing PLS_INTEGER;
BEGIN
  WITH required_columns (table_name, column_name, must_not_null) AS (
    SELECT 'DATASET_SOURCES', 'DATASET_SOURCE_ID', 'Y' FROM dual UNION ALL
    SELECT 'DATASET_SOURCES', 'DATASET_CODE', 'Y' FROM dual UNION ALL
    SELECT 'DATASET_SOURCES', 'PUBLISHER', 'Y' FROM dual UNION ALL
    SELECT 'DATASET_SOURCES', 'DATASET_TITLE', 'Y' FROM dual UNION ALL
    SELECT 'DATASET_SOURCES', 'SOURCE_URL', 'N' FROM dual UNION ALL
    SELECT 'DATASET_SOURCES', 'SOURCE_AS_OF_DATE', 'N' FROM dual UNION ALL
    SELECT 'DATASET_SOURCES', 'RETRIEVED_AT', 'Y' FROM dual UNION ALL
    SELECT 'DATASET_SOURCES', 'CONTENT_SHA256', 'N' FROM dual UNION ALL
    SELECT 'DATASET_SOURCES', 'RAW_ROW_COUNT', 'N' FROM dual UNION ALL
    SELECT 'DATASET_SOURCES', 'NORMALIZED_ROW_COUNT', 'N' FROM dual UNION ALL
    SELECT 'DATASET_SOURCES', 'IS_SYNTHETIC', 'Y' FROM dual UNION ALL
    SELECT 'DATASET_SOURCES', 'NOTES', 'N' FROM dual UNION ALL
    SELECT 'DATASET_SOURCES', 'CREATED_AT', 'N' FROM dual UNION ALL
    SELECT 'QC_DISTRICTS', 'DISTRICT_NO', 'Y' FROM dual UNION ALL
    SELECT 'QC_DISTRICTS', 'DISTRICT_NAME', 'Y' FROM dual UNION ALL
    SELECT 'QC_DISTRICTS', 'ACTION_OFFICE_ADDRESS', 'N' FROM dual UNION ALL
    SELECT 'QC_DISTRICTS', 'DATASET_SOURCE_ID', 'N' FROM dual UNION ALL
    SELECT 'QC_DISTRICTS', 'CREATED_AT', 'N' FROM dual UNION ALL
    SELECT 'QC_DISTRICTS', 'UPDATED_AT', 'N' FROM dual UNION ALL
    SELECT 'BARANGAYS', 'BARANGAY_ID', 'Y' FROM dual UNION ALL
    SELECT 'BARANGAYS', 'PSGC_10_CODE', 'Y' FROM dual UNION ALL
    SELECT 'BARANGAYS', 'CORRESPONDENCE_CODE', 'Y' FROM dual UNION ALL
    SELECT 'BARANGAYS', 'PSGC_NAME', 'Y' FROM dual UNION ALL
    SELECT 'BARANGAYS', 'DISPLAY_NAME', 'Y' FROM dual UNION ALL
    SELECT 'BARANGAYS', 'DISTRICT_NO', 'Y' FROM dual UNION ALL
    SELECT 'BARANGAYS', 'URBAN_RURAL_CODE', 'Y' FROM dual UNION ALL
    SELECT 'BARANGAYS', 'POPULATION_2024', 'Y' FROM dual UNION ALL
    SELECT 'BARANGAYS', 'BARANGAY_HALL_ADDRESS', 'N' FROM dual UNION ALL
    SELECT 'BARANGAYS', 'DATASET_SOURCE_ID', 'Y' FROM dual UNION ALL
    SELECT 'BARANGAYS', 'CREATED_AT', 'N' FROM dual UNION ALL
    SELECT 'BARANGAYS', 'UPDATED_AT', 'N' FROM dual UNION ALL
    SELECT 'BARANGAYS', 'CREATED_BY_USER_ID', 'N' FROM dual UNION ALL
    SELECT 'BARANGAYS', 'UPDATED_BY_USER_ID', 'N' FROM dual UNION ALL
    SELECT 'BARANGAY_ALIASES', 'BARANGAY_ALIAS_ID', 'Y' FROM dual UNION ALL
    SELECT 'BARANGAY_ALIASES', 'BARANGAY_ID', 'Y' FROM dual UNION ALL
    SELECT 'BARANGAY_ALIASES', 'ALIAS_NAME', 'Y' FROM dual UNION ALL
    SELECT 'BARANGAY_ALIASES', 'SOURCE_CODE', 'Y' FROM dual UNION ALL
    SELECT 'BARANGAY_ALIASES', 'NORMALIZED_ALIAS', 'Y' FROM dual UNION ALL
    SELECT 'BARANGAY_ALIASES', 'IS_PREFERRED_DISPLAY', 'N' FROM dual UNION ALL
    SELECT 'HOSPITALS', 'HOSPITAL_ID', 'Y' FROM dual UNION ALL
    SELECT 'HOSPITALS', 'HOSPITAL_CODE', 'Y' FROM dual UNION ALL
    SELECT 'HOSPITALS', 'HOSPITAL_NAME', 'Y' FROM dual UNION ALL
    SELECT 'HOSPITALS', 'OWNERSHIP_CODE', 'Y' FROM dual UNION ALL
    SELECT 'HOSPITALS', 'ADDRESS_TEXT', 'Y' FROM dual UNION ALL
    SELECT 'HOSPITALS', 'BARANGAY_ID', 'N' FROM dual UNION ALL
    SELECT 'HOSPITALS', 'LATITUDE', 'N' FROM dual UNION ALL
    SELECT 'HOSPITALS', 'LONGITUDE', 'N' FROM dual UNION ALL
    SELECT 'HOSPITALS', 'LOCATION', 'N' FROM dual UNION ALL
    SELECT 'HOSPITALS', 'CONTACT_TEXT', 'N' FROM dual UNION ALL
    SELECT 'HOSPITALS', 'DATASET_SOURCE_ID', 'Y' FROM dual UNION ALL
    SELECT 'HOSPITALS', 'IS_ACTIVE', 'N' FROM dual UNION ALL
    SELECT 'HOSPITALS', 'CREATED_AT', 'N' FROM dual UNION ALL
    SELECT 'HOSPITALS', 'UPDATED_AT', 'N' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'PUBLIC_SITE_ID', 'Y' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'SOURCE_ROW_KEY', 'Y' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'DISTRICT_NO', 'Y' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'BARANGAY_ID', 'N' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'SOURCE_BARANGAY_NAME', 'N' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'SITE_NAME', 'Y' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'ADDRESS_TEXT', 'N' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'SOURCE_CATEGORY_CODE', 'Y' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'SITE_TYPE_CODE', 'N' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'LATITUDE', 'N' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'LONGITUDE', 'N' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'LOCATION', 'N' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'DUPLICATE_GROUP_KEY', 'N' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'DATASET_SOURCE_ID', 'Y' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'CREATED_AT', 'N' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'UPDATED_AT', 'N' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTER_HAZARDS', 'EVACUATION_CENTER_ID', 'Y' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTER_HAZARDS', 'INCIDENT_TYPE_CODE', 'Y' FROM dual UNION ALL
    SELECT 'SOS_EMERGENCY_TYPES', 'CODE', 'Y' FROM dual UNION ALL
    SELECT 'SOS_EMERGENCY_TYPES', 'LABEL', 'N' FROM dual UNION ALL
    SELECT 'CONNECTIVITY_STATES', 'CODE', 'Y' FROM dual UNION ALL
    SELECT 'CONNECTIVITY_STATES', 'LABEL', 'N' FROM dual UNION ALL
    SELECT 'TRANSPORT_METHODS', 'CODE', 'Y' FROM dual UNION ALL
    SELECT 'TRANSPORT_METHODS', 'LABEL', 'N' FROM dual UNION ALL
    SELECT 'SOS_TO_INCIDENT_TYPE_MAP', 'SOS_EMERGENCY_TYPE_CODE', 'Y' FROM dual UNION ALL
    SELECT 'SOS_TO_INCIDENT_TYPE_MAP', 'INCIDENT_TYPE_CODE', 'Y' FROM dual UNION ALL
    SELECT 'RESOURCE_ALLOCATION_STATUSES', 'CODE', 'Y' FROM dual UNION ALL
    SELECT 'RESOURCE_ALLOCATION_STATUSES', 'LABEL', 'N' FROM dual UNION ALL
    SELECT 'DISPATCH_RESOURCE_ALLOCATIONS', 'ALLOCATION_ID', 'Y' FROM dual UNION ALL
    SELECT 'DISPATCH_RESOURCE_ALLOCATIONS', 'DISPATCH_ID', 'Y' FROM dual UNION ALL
    SELECT 'DISPATCH_RESOURCE_ALLOCATIONS', 'INVENTORY_ID', 'Y' FROM dual UNION ALL
    SELECT 'DISPATCH_RESOURCE_ALLOCATIONS', 'QUANTITY_RESERVED', 'Y' FROM dual UNION ALL
    SELECT 'DISPATCH_RESOURCE_ALLOCATIONS', 'QUANTITY_ISSUED', 'N' FROM dual UNION ALL
    SELECT 'DISPATCH_RESOURCE_ALLOCATIONS', 'STATUS_CODE', 'Y' FROM dual UNION ALL
    SELECT 'DISPATCH_RESOURCE_ALLOCATIONS', 'RESERVED_AT', 'Y' FROM dual UNION ALL
    SELECT 'DISPATCH_RESOURCE_ALLOCATIONS', 'ISSUED_AT', 'N' FROM dual UNION ALL
    SELECT 'DISPATCH_RESOURCE_ALLOCATIONS', 'RELEASED_AT', 'N' FROM dual UNION ALL
    SELECT 'DISPATCH_RESOURCE_ALLOCATIONS', 'CREATED_AT', 'N' FROM dual UNION ALL
    SELECT 'DISPATCH_RESOURCE_ALLOCATIONS', 'UPDATED_AT', 'N' FROM dual UNION ALL
    SELECT 'DISPATCH_RESOURCE_ALLOCATIONS', 'CREATED_BY_USER_ID', 'N' FROM dual UNION ALL
    SELECT 'DISPATCH_RESOURCE_ALLOCATIONS', 'UPDATED_BY_USER_ID', 'N' FROM dual
  )
  SELECT COUNT(*)
    INTO l_missing
    FROM required_columns r
   WHERE NOT EXISTS (
     SELECT 1
       FROM all_tab_columns c
      WHERE c.owner = 'RESQCITY_APP'
        AND c.table_name = r.table_name
        AND c.column_name = r.column_name
        AND (r.must_not_null = 'N' OR c.nullable = 'N')
   );

  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20608,
      'M2 schema contract violation: required columns or nullability are missing; count='
      || l_missing
    );
  END IF;
END;
/

-- Additive columns on the three M1 tables, including their types and nullability.
DECLARE
  l_count PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_count
    FROM all_tab_columns
   WHERE owner = 'RESQCITY_APP'
     AND table_name = 'SOS_REPORTS'
     AND column_name = 'CLIENT_REPORT_ID'
     AND data_type LIKE 'VARCHAR2%'
     AND nullable = 'N';
  IF l_count <> 1 THEN
    RAISE_APPLICATION_ERROR(-20609, 'M2 schema contract violation: SOS_REPORTS.CLIENT_REPORT_ID must be non-null VARCHAR2');
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM all_tab_columns
   WHERE owner = 'RESQCITY_APP'
     AND table_name = 'SOS_REPORTS'
     AND column_name = 'GPS_ACCURACY_METERS'
     AND data_type IN ('NUMBER', 'FLOAT', 'BINARY_FLOAT', 'BINARY_DOUBLE');
  IF l_count <> 1 THEN
    RAISE_APPLICATION_ERROR(-20610, 'M2 schema contract violation: SOS_REPORTS.GPS_ACCURACY_METERS must be numeric');
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM all_tab_columns
   WHERE owner = 'RESQCITY_APP'
     AND table_name = 'SOS_REPORTS'
     AND column_name IN ('CONNECTIVITY_CODE', 'TRANSPORT_CODE', 'BARANGAY_ID');
  IF l_count <> 3 THEN
    RAISE_APPLICATION_ERROR(-20611, 'M2 schema contract violation: SOS_REPORTS connectivity/transport/barangay additions are incomplete');
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM all_tab_columns
   WHERE owner = 'RESQCITY_APP'
     AND table_name = 'INCIDENTS'
     AND column_name = 'BARANGAY_ID';
  IF l_count <> 1 THEN
    RAISE_APPLICATION_ERROR(-20612, 'M2 schema contract violation: INCIDENTS.BARANGAY_ID is missing');
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM all_tab_columns
   WHERE owner = 'RESQCITY_APP'
     AND table_name = 'EVACUATION_CENTERS'
     AND column_name IN ('PUBLIC_SITE_ID', 'BARANGAY_ID', 'OPERATIONAL_VALUES_SYNTHETIC');
  IF l_count <> 3 THEN
    RAISE_APPLICATION_ERROR(-20613, 'M2 schema contract violation: EVACUATION_CENTERS additive columns are incomplete');
  END IF;
END;
/
PROMPT M2_COLUMNS|PASS

-- Every M2 table has one named, enabled, validated primary key.
DECLARE
  l_bad_state PLS_INTEGER;
  l_pk_count  PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_bad_state
    FROM all_constraints c
   WHERE c.owner = 'RESQCITY_APP'
     AND c.table_name IN (
       'DATASET_SOURCES', 'QC_DISTRICTS', 'BARANGAYS', 'BARANGAY_ALIASES',
       'HOSPITALS', 'PUBLIC_EVACUATION_SITES', 'EVACUATION_CENTER_HAZARDS',
       'SOS_EMERGENCY_TYPES', 'CONNECTIVITY_STATES', 'TRANSPORT_METHODS',
       'SOS_TO_INCIDENT_TYPE_MAP', 'RESOURCE_ALLOCATION_STATUSES',
       'DISPATCH_RESOURCE_ALLOCATIONS'
     )
     AND c.constraint_type = 'P'
     AND (c.constraint_name IS NULL OR c.status <> 'ENABLED' OR c.validated <> 'VALIDATED');

  SELECT COUNT(DISTINCT c.table_name)
    INTO l_pk_count
    FROM all_constraints c
   WHERE c.owner = 'RESQCITY_APP'
     AND c.table_name IN (
       'DATASET_SOURCES', 'QC_DISTRICTS', 'BARANGAYS', 'BARANGAY_ALIASES',
       'HOSPITALS', 'PUBLIC_EVACUATION_SITES', 'EVACUATION_CENTER_HAZARDS',
       'SOS_EMERGENCY_TYPES', 'CONNECTIVITY_STATES', 'TRANSPORT_METHODS',
       'SOS_TO_INCIDENT_TYPE_MAP', 'RESOURCE_ALLOCATION_STATUSES',
       'DISPATCH_RESOURCE_ALLOCATIONS'
     )
     AND c.constraint_type = 'P';

  IF l_bad_state <> 0 OR l_pk_count <> 13 THEN
    RAISE_APPLICATION_ERROR(
      -20614,
      'M2 schema contract violation: all 13 M2 tables require named enabled validated PKs; '
      || 'bad=' || l_bad_state || ', tables=' || l_pk_count
    );
  END IF;
END;
/

-- Primary-key columns are the identity/business keys frozen by the plan.
DECLARE
  l_missing   PLS_INTEGER;
  l_hazard_pk PLS_INTEGER;
  l_map_pk    PLS_INTEGER;
BEGIN
  WITH expected (table_name, column_name) AS (
    SELECT 'DATASET_SOURCES', 'DATASET_SOURCE_ID' FROM dual UNION ALL
    SELECT 'QC_DISTRICTS', 'DISTRICT_NO' FROM dual UNION ALL
    SELECT 'BARANGAYS', 'BARANGAY_ID' FROM dual UNION ALL
    SELECT 'BARANGAY_ALIASES', 'BARANGAY_ALIAS_ID' FROM dual UNION ALL
    SELECT 'HOSPITALS', 'HOSPITAL_ID' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'PUBLIC_SITE_ID' FROM dual UNION ALL
    SELECT 'SOS_EMERGENCY_TYPES', 'CODE' FROM dual UNION ALL
    SELECT 'CONNECTIVITY_STATES', 'CODE' FROM dual UNION ALL
    SELECT 'TRANSPORT_METHODS', 'CODE' FROM dual UNION ALL
    SELECT 'RESOURCE_ALLOCATION_STATUSES', 'CODE' FROM dual UNION ALL
    SELECT 'DISPATCH_RESOURCE_ALLOCATIONS', 'ALLOCATION_ID' FROM dual
  )
  SELECT COUNT(*)
    INTO l_missing
    FROM expected e
   WHERE NOT EXISTS (
     SELECT 1
       FROM all_constraints c
       JOIN all_cons_columns cc
         ON cc.owner = c.owner
        AND cc.constraint_name = c.constraint_name
        AND cc.table_name = c.table_name
      WHERE c.owner = 'RESQCITY_APP'
        AND c.table_name = e.table_name
        AND c.constraint_type = 'P'
        AND c.constraint_name IS NOT NULL
        AND c.status = 'ENABLED'
        AND c.validated = 'VALIDATED'
        AND cc.position = 1
        AND cc.column_name = e.column_name
        AND NOT EXISTS (
          SELECT 1
            FROM all_cons_columns cc2
           WHERE cc2.owner = cc.owner
             AND cc2.constraint_name = cc.constraint_name
             AND cc2.table_name = cc.table_name
             AND cc2.position > 1
        )
   );

  SELECT COUNT(*)
    INTO l_hazard_pk
    FROM (
      SELECT c.constraint_name
        FROM all_constraints c
        JOIN all_cons_columns cc
          ON cc.owner = c.owner
         AND cc.constraint_name = c.constraint_name
         AND cc.table_name = c.table_name
       WHERE c.owner = 'RESQCITY_APP'
         AND c.table_name = 'EVACUATION_CENTER_HAZARDS'
         AND c.constraint_type = 'P'
         AND c.status = 'ENABLED'
         AND c.validated = 'VALIDATED'
       GROUP BY c.constraint_name
      HAVING COUNT(*) = 2
         AND COUNT(CASE WHEN cc.column_name = 'EVACUATION_CENTER_ID' THEN 1 END) = 1
         AND COUNT(CASE WHEN cc.column_name = 'INCIDENT_TYPE_CODE' THEN 1 END) = 1
    );

  SELECT COUNT(*)
    INTO l_map_pk
    FROM (
      SELECT c.constraint_name
        FROM all_constraints c
        JOIN all_cons_columns cc
          ON cc.owner = c.owner
         AND cc.constraint_name = c.constraint_name
         AND cc.table_name = c.table_name
       WHERE c.owner = 'RESQCITY_APP'
         AND c.table_name = 'SOS_TO_INCIDENT_TYPE_MAP'
         AND c.constraint_type = 'P'
         AND c.status = 'ENABLED'
         AND c.validated = 'VALIDATED'
       GROUP BY c.constraint_name
      HAVING COUNT(*) = 2
         AND COUNT(CASE WHEN cc.column_name = 'SOS_EMERGENCY_TYPE_CODE' THEN 1 END) = 1
         AND COUNT(CASE WHEN cc.column_name = 'INCIDENT_TYPE_CODE' THEN 1 END) = 1
    );

  IF l_missing <> 0 OR l_hazard_pk <> 1 OR l_map_pk <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20627,
      'M2 schema contract violation: M2 primary-key columns are incorrect; single_missing='
      || l_missing || ', hazard=' || l_hazard_pk || ', map=' || l_map_pk
    );
  END IF;
END;
/

-- Required single-column unique constraints are named and fully enforced.
DECLARE
  l_missing PLS_INTEGER;
BEGIN
  WITH expected (table_name, column_name) AS (
    SELECT 'DATASET_SOURCES', 'DATASET_CODE' FROM dual UNION ALL
    SELECT 'BARANGAYS', 'PSGC_10_CODE' FROM dual UNION ALL
    SELECT 'BARANGAYS', 'CORRESPONDENCE_CODE' FROM dual UNION ALL
    SELECT 'HOSPITALS', 'HOSPITAL_CODE' FROM dual UNION ALL
    SELECT 'HOSPITALS', 'HOSPITAL_NAME' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'SOURCE_ROW_KEY' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'CLIENT_REPORT_ID' FROM dual
  )
  SELECT COUNT(*)
    INTO l_missing
    FROM expected e
   WHERE NOT EXISTS (
     SELECT 1
       FROM all_constraints c
       JOIN all_cons_columns cc
         ON cc.owner = c.owner
        AND cc.constraint_name = c.constraint_name
        AND cc.table_name = c.table_name
      WHERE c.owner = 'RESQCITY_APP'
        AND c.table_name = e.table_name
        AND c.constraint_type = 'U'
        AND c.constraint_name IS NOT NULL
        AND c.status = 'ENABLED'
        AND c.validated = 'VALIDATED'
        AND cc.position = 1
        AND cc.column_name = e.column_name
        AND NOT EXISTS (
          SELECT 1
            FROM all_cons_columns cc2
           WHERE cc2.owner = cc.owner
             AND cc2.constraint_name = cc.constraint_name
             AND cc2.table_name = cc.table_name
             AND cc2.position > 1
        )
   );

  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20615,
      'M2 schema contract violation: required single-column unique constraints are missing; count='
      || l_missing
    );
  END IF;
END;
/

-- Required composite uniqueness is present on aliases and allocations.
DECLARE
  l_alias_uk      PLS_INTEGER;
  l_allocation_uk PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_alias_uk
    FROM (
      SELECT c.constraint_name
        FROM all_constraints c
        JOIN all_cons_columns cc
          ON cc.owner = c.owner
         AND cc.constraint_name = c.constraint_name
         AND cc.table_name = c.table_name
       WHERE c.owner = 'RESQCITY_APP'
         AND c.table_name = 'BARANGAY_ALIASES'
         AND c.constraint_type = 'U'
         AND c.status = 'ENABLED'
         AND c.validated = 'VALIDATED'
       GROUP BY c.constraint_name
      HAVING COUNT(*) = 2
         AND COUNT(CASE WHEN cc.column_name = 'SOURCE_CODE' THEN 1 END) = 1
         AND COUNT(CASE WHEN cc.column_name = 'NORMALIZED_ALIAS' THEN 1 END) = 1
    );

  SELECT COUNT(*)
    INTO l_allocation_uk
    FROM (
      SELECT c.constraint_name
        FROM all_constraints c
        JOIN all_cons_columns cc
          ON cc.owner = c.owner
         AND cc.constraint_name = c.constraint_name
         AND cc.table_name = c.table_name
       WHERE c.owner = 'RESQCITY_APP'
         AND c.table_name = 'DISPATCH_RESOURCE_ALLOCATIONS'
         AND c.constraint_type = 'U'
         AND c.status = 'ENABLED'
         AND c.validated = 'VALIDATED'
       GROUP BY c.constraint_name
      HAVING COUNT(*) = 2
         AND COUNT(CASE WHEN cc.column_name = 'DISPATCH_ID' THEN 1 END) = 1
         AND COUNT(CASE WHEN cc.column_name = 'INVENTORY_ID' THEN 1 END) = 1
    );

  IF l_alias_uk <> 1 OR l_allocation_uk <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20616,
      'M2 schema contract violation: alias/allocation composite unique contracts are missing; alias='
      || l_alias_uk || ', allocation=' || l_allocation_uk
    );
  END IF;
END;
/
PROMPT M2_UNIQUE_CONSTRAINTS|PASS

-- Foreign-key relationships required by the additive model.
DECLARE
  l_missing PLS_INTEGER;
BEGIN
  WITH expected (table_name, column_name, referenced_table, referenced_column) AS (
    SELECT 'QC_DISTRICTS', 'DATASET_SOURCE_ID', 'DATASET_SOURCES', 'DATASET_SOURCE_ID' FROM dual UNION ALL
    SELECT 'BARANGAYS', 'DISTRICT_NO', 'QC_DISTRICTS', 'DISTRICT_NO' FROM dual UNION ALL
    SELECT 'BARANGAYS', 'DATASET_SOURCE_ID', 'DATASET_SOURCES', 'DATASET_SOURCE_ID' FROM dual UNION ALL
    SELECT 'BARANGAY_ALIASES', 'BARANGAY_ID', 'BARANGAYS', 'BARANGAY_ID' FROM dual UNION ALL
    SELECT 'HOSPITALS', 'BARANGAY_ID', 'BARANGAYS', 'BARANGAY_ID' FROM dual UNION ALL
    SELECT 'HOSPITALS', 'DATASET_SOURCE_ID', 'DATASET_SOURCES', 'DATASET_SOURCE_ID' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'DISTRICT_NO', 'QC_DISTRICTS', 'DISTRICT_NO' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'BARANGAY_ID', 'BARANGAYS', 'BARANGAY_ID' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'DATASET_SOURCE_ID', 'DATASET_SOURCES', 'DATASET_SOURCE_ID' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTER_HAZARDS', 'EVACUATION_CENTER_ID', 'EVACUATION_CENTERS', 'EVACUATION_CENTER_ID' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTER_HAZARDS', 'INCIDENT_TYPE_CODE', 'INCIDENT_TYPES', 'CODE' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'EMERGENCY_TYPE', 'SOS_EMERGENCY_TYPES', 'CODE' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'CONNECTIVITY_CODE', 'CONNECTIVITY_STATES', 'CODE' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'TRANSPORT_CODE', 'TRANSPORT_METHODS', 'CODE' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'BARANGAY_ID', 'BARANGAYS', 'BARANGAY_ID' FROM dual UNION ALL
    SELECT 'SOS_TO_INCIDENT_TYPE_MAP', 'SOS_EMERGENCY_TYPE_CODE', 'SOS_EMERGENCY_TYPES', 'CODE' FROM dual UNION ALL
    SELECT 'SOS_TO_INCIDENT_TYPE_MAP', 'INCIDENT_TYPE_CODE', 'INCIDENT_TYPES', 'CODE' FROM dual UNION ALL
    SELECT 'INCIDENTS', 'BARANGAY_ID', 'BARANGAYS', 'BARANGAY_ID' FROM dual UNION ALL
    SELECT 'DISPATCH_RESOURCE_ALLOCATIONS', 'DISPATCH_ID', 'DISPATCHES', 'DISPATCH_ID' FROM dual UNION ALL
    SELECT 'DISPATCH_RESOURCE_ALLOCATIONS', 'INVENTORY_ID', 'RESOURCE_INVENTORY', 'INVENTORY_ID' FROM dual UNION ALL
    SELECT 'DISPATCH_RESOURCE_ALLOCATIONS', 'STATUS_CODE', 'RESOURCE_ALLOCATION_STATUSES', 'CODE' FROM dual
  )
  SELECT COUNT(*)
    INTO l_missing
    FROM expected e
   WHERE NOT EXISTS (
       SELECT 1
         FROM all_constraints c
         JOIN all_cons_columns cc
           ON cc.owner = c.owner
          AND cc.constraint_name = c.constraint_name
          AND cc.table_name = c.table_name
         JOIN all_constraints rc
           ON rc.owner = c.r_owner
          AND rc.constraint_name = c.r_constraint_name
         JOIN all_cons_columns rcc
           ON rcc.owner = rc.owner
          AND rcc.constraint_name = rc.constraint_name
          AND rcc.table_name = rc.table_name
          AND rcc.position = cc.position
        WHERE c.owner = 'RESQCITY_APP'
          AND c.table_name = e.table_name
          AND c.constraint_type = 'R'
          AND c.constraint_name IS NOT NULL
          AND c.status = 'ENABLED'
          AND c.validated = 'VALIDATED'
          AND cc.position = 1
          AND cc.column_name = e.column_name
          AND rc.table_name = e.referenced_table
          AND rcc.column_name = e.referenced_column
     );

  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20617,
      'M2 schema contract violation: required M2 foreign keys are missing; count=' || l_missing
    );
  END IF;

  SELECT COUNT(*)
    INTO l_missing
    FROM all_constraints c
   WHERE c.owner = 'RESQCITY_APP'
     AND c.table_name = 'DISPATCH_RESOURCE_ALLOCATIONS'
     AND c.constraint_type = 'R'
     AND c.status = 'ENABLED'
     AND c.validated = 'VALIDATED'
     AND c.constraint_name IS NOT NULL;

  IF l_missing < 3 THEN
    RAISE_APPLICATION_ERROR(
      -20618,
      'M2 schema contract violation: allocation dispatch/inventory/status FKs are incomplete; found=' || l_missing
    );
  END IF;
END;
/
PROMPT M2_FOREIGN_KEYS|PASS

-- Required checks are named, enabled, validated, and constrain the new rules.
DECLARE
  l_missing PLS_INTEGER;
BEGIN
  WITH expected (table_name, token_one, token_two) AS (
    SELECT 'QC_DISTRICTS', 'DISTRICT_NO', 'BETWEEN 1 AND 6' FROM dual UNION ALL
    SELECT 'BARANGAYS', 'POPULATION_2024', '>= 0' FROM dual UNION ALL
    SELECT 'HOSPITALS', 'OWNERSHIP_CODE', 'QC_LGU' FROM dual UNION ALL
    SELECT 'PUBLIC_EVACUATION_SITES', 'SOURCE_CATEGORY_CODE', 'FLOOD_FIRE' FROM dual UNION ALL
    SELECT 'SOS_REPORTS', 'GPS_ACCURACY_METERS', '>= 0' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTERS', 'OPERATIONAL_VALUES_SYNTHETIC', 'Y' FROM dual UNION ALL
    SELECT 'DISPATCH_RESOURCE_ALLOCATIONS', 'QUANTITY_RESERVED', '> 0' FROM dual UNION ALL
    SELECT 'DISPATCH_RESOURCE_ALLOCATIONS', 'QUANTITY_ISSUED', 'QUANTITY_RESERVED' FROM dual
  )
  SELECT COUNT(*)
    INTO l_missing
    FROM expected e
   WHERE NOT EXISTS (
     SELECT 1
       FROM all_constraints c
      WHERE c.owner = 'RESQCITY_APP'
        AND c.table_name = e.table_name
        AND c.constraint_type = 'C'
        AND c.constraint_name IS NOT NULL
        AND c.status = 'ENABLED'
        AND c.validated = 'VALIDATED'
        AND UPPER(c.search_condition_vc) LIKE '%' || e.token_one || '%'
        AND UPPER(c.search_condition_vc) LIKE '%' || e.token_two || '%'
   );

  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20619,
      'M2 schema contract violation: required named enabled validated checks are missing; count=' || l_missing
    );
  END IF;
END;
/
PROMPT M2_CHECK_CONSTRAINTS|PASS

-- Additive foreign keys on M1 tables must also be named, enabled, validated.
DECLARE
  l_missing PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_missing
    FROM (
      SELECT 'SOS_REPORTS' table_name, 'CONNECTIVITY_CODE' column_name FROM dual UNION ALL
      SELECT 'SOS_REPORTS', 'TRANSPORT_CODE' FROM dual UNION ALL
      SELECT 'SOS_REPORTS', 'BARANGAY_ID' FROM dual UNION ALL
      SELECT 'SOS_REPORTS', 'EMERGENCY_TYPE' FROM dual UNION ALL
      SELECT 'INCIDENTS', 'BARANGAY_ID' FROM dual UNION ALL
      SELECT 'EVACUATION_CENTERS', 'PUBLIC_SITE_ID' FROM dual UNION ALL
      SELECT 'EVACUATION_CENTERS', 'BARANGAY_ID' FROM dual
    ) expected
   WHERE NOT EXISTS (
     SELECT 1
       FROM all_constraints c
       JOIN all_cons_columns cc
         ON cc.owner = c.owner
        AND cc.constraint_name = c.constraint_name
        AND cc.table_name = c.table_name
      WHERE c.owner = 'RESQCITY_APP'
        AND c.table_name = expected.table_name
        AND c.constraint_type = 'R'
        AND c.constraint_name IS NOT NULL
        AND c.status = 'ENABLED'
        AND c.validated = 'VALIDATED'
        AND cc.position = 1
        AND cc.column_name = expected.column_name
   );

  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20620,
      'M2 schema contract violation: additive M1-table foreign keys are incomplete; count=' || l_missing
    );
  END IF;
END;
/

-- Every single-column M2/additive FK has a valid index led by its child column.
DECLARE
  l_missing PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_missing
    FROM all_constraints fk
    JOIN all_cons_columns fkc
      ON fkc.owner = fk.owner
     AND fkc.constraint_name = fk.constraint_name
     AND fkc.table_name = fk.table_name
   WHERE fk.owner = 'RESQCITY_APP'
     AND fk.constraint_type = 'R'
     AND fk.table_name IN (
       'DATASET_SOURCES', 'QC_DISTRICTS', 'BARANGAYS', 'BARANGAY_ALIASES',
       'HOSPITALS', 'PUBLIC_EVACUATION_SITES', 'EVACUATION_CENTER_HAZARDS',
       'SOS_EMERGENCY_TYPES', 'CONNECTIVITY_STATES', 'TRANSPORT_METHODS',
       'SOS_TO_INCIDENT_TYPE_MAP', 'RESOURCE_ALLOCATION_STATUSES',
       'DISPATCH_RESOURCE_ALLOCATIONS', 'SOS_REPORTS', 'INCIDENTS',
       'EVACUATION_CENTERS'
     )
     AND fkc.position = 1
     AND NOT EXISTS (
       SELECT 1
         FROM all_cons_columns fkc2
        WHERE fkc2.owner = fkc.owner
          AND fkc2.constraint_name = fkc.constraint_name
          AND fkc2.table_name = fkc.table_name
          AND fkc2.position > 1
     )
     AND NOT EXISTS (
       SELECT 1
         FROM all_indexes ix
         JOIN all_ind_columns ixc
           ON ixc.index_owner = ix.owner
          AND ixc.index_name = ix.index_name
          AND ixc.table_name = ix.table_name
        WHERE ix.owner = fk.owner
          AND ix.table_owner = fk.owner
          AND ix.table_name = fk.table_name
          AND ix.status = 'VALID'
          AND ixc.column_position = 1
          AND ixc.column_name = fkc.column_name
     );

  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20621,
      'M2 schema contract violation: single-column M2 foreign keys lack a leading valid index; missing=' || l_missing
    );
  END IF;
END;
/
PROMPT M2_FK_INDEXES|PASS

-- All five package specifications and bodies must be valid and named.
DECLARE
  l_missing PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_missing
    FROM (
      SELECT 'PKG_AUDIT' object_name, 'PACKAGE' object_type FROM dual UNION ALL
      SELECT 'PKG_AUDIT', 'PACKAGE BODY' FROM dual UNION ALL
      SELECT 'PKG_SOS', 'PACKAGE' FROM dual UNION ALL
      SELECT 'PKG_SOS', 'PACKAGE BODY' FROM dual UNION ALL
      SELECT 'PKG_INCIDENT', 'PACKAGE' FROM dual UNION ALL
      SELECT 'PKG_INCIDENT', 'PACKAGE BODY' FROM dual UNION ALL
      SELECT 'PKG_RESOURCE', 'PACKAGE' FROM dual UNION ALL
      SELECT 'PKG_RESOURCE', 'PACKAGE BODY' FROM dual UNION ALL
      SELECT 'PKG_DISPATCH', 'PACKAGE' FROM dual UNION ALL
      SELECT 'PKG_DISPATCH', 'PACKAGE BODY' FROM dual
    ) expected
   WHERE NOT EXISTS (
     SELECT 1
       FROM all_objects actual
      WHERE actual.owner = 'RESQCITY_APP'
        AND actual.object_name = expected.object_name
        AND actual.object_type = expected.object_type
        AND actual.status = 'VALID'
   );

  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20622,
      'M2 schema contract violation: package specifications/bodies must be VALID; missing=' || l_missing
    );
  END IF;
END;
/
PROMPT M2_PACKAGES|PASS

-- New read models and the backwards-compatible evacuation view must be valid.
DECLARE
  l_missing PLS_INTEGER;
BEGIN
  WITH expected (object_name) AS (
    SELECT 'V_SOS_INBOX' FROM dual UNION ALL
    SELECT 'V_INCIDENT_OVERVIEW' FROM dual UNION ALL
    SELECT 'V_ACTIVE_DISPATCHES' FROM dual UNION ALL
    SELECT 'V_AVAILABLE_RESPONSE_ASSETS' FROM dual UNION ALL
    SELECT 'V_HOSPITAL_DIRECTORY' FROM dual UNION ALL
    SELECT 'V_INCIDENT_TIMELINE' FROM dual UNION ALL
    SELECT 'V_EVACUATION_CAPACITY' FROM dual
  )
  SELECT COUNT(*)
    INTO l_missing
    FROM expected e
   WHERE NOT EXISTS (
     SELECT 1
       FROM all_objects actual
      WHERE actual.owner = 'RESQCITY_APP'
        AND actual.object_type = 'VIEW'
        AND actual.status = 'VALID'
        AND actual.object_name = e.object_name
   );

  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20623,
      'M2 schema contract violation: required operational views are missing or invalid; count=' || l_missing
    );
  END IF;
END;
/

-- View column contracts: M1 evacuation fields remain, and every M2 read model
-- exposes the fields needed by the plan's canonical query layer.
DECLARE
  l_missing PLS_INTEGER;
BEGIN
  WITH required_columns (view_name, column_name) AS (
    SELECT 'V_SOS_INBOX', 'SOS_REPORT_ID' FROM dual UNION ALL
    SELECT 'V_SOS_INBOX', 'SOS_REFERENCE' FROM dual UNION ALL
    SELECT 'V_SOS_INBOX', 'CLIENT_REPORT_ID' FROM dual UNION ALL
    SELECT 'V_SOS_INBOX', 'EMERGENCY_TYPE' FROM dual UNION ALL
    SELECT 'V_SOS_INBOX', 'PEOPLE_COUNT' FROM dual UNION ALL
    SELECT 'V_SOS_INBOX', 'DESCRIPTION' FROM dual UNION ALL
    SELECT 'V_SOS_INBOX', 'STATUS_CODE' FROM dual UNION ALL
    SELECT 'V_SOS_INBOX', 'REPORTED_AT' FROM dual UNION ALL
    SELECT 'V_SOS_INBOX', 'RECEIVED_AT' FROM dual UNION ALL
    SELECT 'V_SOS_INBOX', 'GPS_ACCURACY_METERS' FROM dual UNION ALL
    SELECT 'V_SOS_INBOX', 'CONNECTIVITY_CODE' FROM dual UNION ALL
    SELECT 'V_SOS_INBOX', 'TRANSPORT_CODE' FROM dual UNION ALL
    SELECT 'V_SOS_INBOX', 'LATITUDE' FROM dual UNION ALL
    SELECT 'V_SOS_INBOX', 'LONGITUDE' FROM dual UNION ALL
    SELECT 'V_SOS_INBOX', 'BARANGAY_ID' FROM dual UNION ALL
    SELECT 'V_SOS_INBOX', 'BARANGAY_DISPLAY_NAME' FROM dual UNION ALL
    SELECT 'V_SOS_INBOX', 'DISTRICT_NO' FROM dual UNION ALL
    SELECT 'V_SOS_INBOX', 'DEVICE_ID' FROM dual UNION ALL
    SELECT 'V_INCIDENT_OVERVIEW', 'INCIDENT_ID' FROM dual UNION ALL
    SELECT 'V_INCIDENT_OVERVIEW', 'INCIDENT_REFERENCE' FROM dual UNION ALL
    SELECT 'V_INCIDENT_OVERVIEW', 'INCIDENT_TYPE_CODE' FROM dual UNION ALL
    SELECT 'V_INCIDENT_OVERVIEW', 'STATUS_CODE' FROM dual UNION ALL
    SELECT 'V_INCIDENT_OVERVIEW', 'PRIORITY_CODE' FROM dual UNION ALL
    SELECT 'V_INCIDENT_OVERVIEW', 'TITLE' FROM dual UNION ALL
    SELECT 'V_INCIDENT_OVERVIEW', 'SUMMARY' FROM dual UNION ALL
    SELECT 'V_INCIDENT_OVERVIEW', 'BARANGAY_ID' FROM dual UNION ALL
    SELECT 'V_INCIDENT_OVERVIEW', 'DISTRICT_NO' FROM dual UNION ALL
    SELECT 'V_INCIDENT_OVERVIEW', 'LOCATION' FROM dual UNION ALL
    SELECT 'V_INCIDENT_OVERVIEW', 'OPENED_AT' FROM dual UNION ALL
    SELECT 'V_INCIDENT_OVERVIEW', 'ACKNOWLEDGED_AT' FROM dual UNION ALL
    SELECT 'V_INCIDENT_OVERVIEW', 'RESOLVED_AT' FROM dual UNION ALL
    SELECT 'V_INCIDENT_OVERVIEW', 'LINKED_REPORT_COUNT' FROM dual UNION ALL
    SELECT 'V_INCIDENT_OVERVIEW', 'ACTIVE_DISPATCH_COUNT' FROM dual UNION ALL
    SELECT 'V_INCIDENT_OVERVIEW', 'LATEST_STATUS_CHANGE_AT' FROM dual UNION ALL
    SELECT 'V_ACTIVE_DISPATCHES', 'DISPATCH_ID' FROM dual UNION ALL
    SELECT 'V_ACTIVE_DISPATCHES', 'DISPATCH_REFERENCE' FROM dual UNION ALL
    SELECT 'V_ACTIVE_DISPATCHES', 'INCIDENT_ID' FROM dual UNION ALL
    SELECT 'V_ACTIVE_DISPATCHES', 'INCIDENT_REFERENCE' FROM dual UNION ALL
    SELECT 'V_ACTIVE_DISPATCHES', 'TEAM_ID' FROM dual UNION ALL
    SELECT 'V_ACTIVE_DISPATCHES', 'TEAM_CODE' FROM dual UNION ALL
    SELECT 'V_ACTIVE_DISPATCHES', 'RESPONDER_ID' FROM dual UNION ALL
    SELECT 'V_ACTIVE_DISPATCHES', 'RESPONDER_CODE' FROM dual UNION ALL
    SELECT 'V_ACTIVE_DISPATCHES', 'VEHICLE_ID' FROM dual UNION ALL
    SELECT 'V_ACTIVE_DISPATCHES', 'VEHICLE_CODE' FROM dual UNION ALL
    SELECT 'V_ACTIVE_DISPATCHES', 'STATUS_CODE' FROM dual UNION ALL
    SELECT 'V_ACTIVE_DISPATCHES', 'REQUESTED_AT' FROM dual UNION ALL
    SELECT 'V_AVAILABLE_RESPONSE_ASSETS', 'TEAM_ID' FROM dual UNION ALL
    SELECT 'V_AVAILABLE_RESPONSE_ASSETS', 'TEAM_CODE' FROM dual UNION ALL
    SELECT 'V_AVAILABLE_RESPONSE_ASSETS', 'TEAM_NAME' FROM dual UNION ALL
    SELECT 'V_AVAILABLE_RESPONSE_ASSETS', 'RESPONDER_ID' FROM dual UNION ALL
    SELECT 'V_AVAILABLE_RESPONSE_ASSETS', 'RESPONDER_CODE' FROM dual UNION ALL
    SELECT 'V_AVAILABLE_RESPONSE_ASSETS', 'RESPONDER_DISPLAY_NAME' FROM dual UNION ALL
    SELECT 'V_AVAILABLE_RESPONSE_ASSETS', 'VEHICLE_ID' FROM dual UNION ALL
    SELECT 'V_AVAILABLE_RESPONSE_ASSETS', 'VEHICLE_CODE' FROM dual UNION ALL
    SELECT 'V_AVAILABLE_RESPONSE_ASSETS', 'VEHICLE_TYPE' FROM dual UNION ALL
    SELECT 'V_HOSPITAL_DIRECTORY', 'HOSPITAL_ID' FROM dual UNION ALL
    SELECT 'V_HOSPITAL_DIRECTORY', 'HOSPITAL_CODE' FROM dual UNION ALL
    SELECT 'V_HOSPITAL_DIRECTORY', 'HOSPITAL_NAME' FROM dual UNION ALL
    SELECT 'V_HOSPITAL_DIRECTORY', 'OWNERSHIP_CODE' FROM dual UNION ALL
    SELECT 'V_HOSPITAL_DIRECTORY', 'ADDRESS_TEXT' FROM dual UNION ALL
    SELECT 'V_HOSPITAL_DIRECTORY', 'BARANGAY_ID' FROM dual UNION ALL
    SELECT 'V_HOSPITAL_DIRECTORY', 'BARANGAY_DISPLAY_NAME' FROM dual UNION ALL
    SELECT 'V_HOSPITAL_DIRECTORY', 'DISTRICT_NO' FROM dual UNION ALL
    SELECT 'V_HOSPITAL_DIRECTORY', 'LATITUDE' FROM dual UNION ALL
    SELECT 'V_HOSPITAL_DIRECTORY', 'LONGITUDE' FROM dual UNION ALL
    SELECT 'V_INCIDENT_TIMELINE', 'INCIDENT_ID' FROM dual UNION ALL
    SELECT 'V_INCIDENT_TIMELINE', 'INCIDENT_REFERENCE' FROM dual UNION ALL
    SELECT 'V_INCIDENT_TIMELINE', 'STATUS_HISTORY_ID' FROM dual UNION ALL
    SELECT 'V_INCIDENT_TIMELINE', 'STATUS_CODE' FROM dual UNION ALL
    SELECT 'V_INCIDENT_TIMELINE', 'PRIOR_STATUS_CODE' FROM dual UNION ALL
    SELECT 'V_INCIDENT_TIMELINE', 'CHANGED_AT' FROM dual UNION ALL
    SELECT 'V_INCIDENT_TIMELINE', 'CHANGE_REASON' FROM dual UNION ALL
    SELECT 'V_EVACUATION_CAPACITY', 'EVACUATION_CENTER_ID' FROM dual UNION ALL
    SELECT 'V_EVACUATION_CAPACITY', 'CENTER_CODE' FROM dual UNION ALL
    SELECT 'V_EVACUATION_CAPACITY', 'CENTER_NAME' FROM dual UNION ALL
    SELECT 'V_EVACUATION_CAPACITY', 'STATUS_CODE' FROM dual UNION ALL
    SELECT 'V_EVACUATION_CAPACITY', 'STATUS_LABEL' FROM dual UNION ALL
    SELECT 'V_EVACUATION_CAPACITY', 'CAPACITY' FROM dual UNION ALL
    SELECT 'V_EVACUATION_CAPACITY', 'OCCUPIED_CAPACITY' FROM dual UNION ALL
    SELECT 'V_EVACUATION_CAPACITY', 'AVAILABLE_CAPACITY' FROM dual UNION ALL
    SELECT 'V_EVACUATION_CAPACITY', 'LATITUDE' FROM dual UNION ALL
    SELECT 'V_EVACUATION_CAPACITY', 'LONGITUDE' FROM dual UNION ALL
    SELECT 'V_EVACUATION_CAPACITY', 'LOCATION' FROM dual UNION ALL
    SELECT 'V_EVACUATION_CAPACITY', 'ADDRESS_TEXT' FROM dual UNION ALL
    SELECT 'V_EVACUATION_CAPACITY', 'CONTACT_NUMBER' FROM dual UNION ALL
    SELECT 'V_EVACUATION_CAPACITY', 'BARANGAY_ID' FROM dual UNION ALL
    SELECT 'V_EVACUATION_CAPACITY', 'BARANGAY_DISPLAY_NAME' FROM dual UNION ALL
    SELECT 'V_EVACUATION_CAPACITY', 'DISTRICT_NO' FROM dual UNION ALL
    SELECT 'V_EVACUATION_CAPACITY', 'PUBLIC_SITE_ID' FROM dual UNION ALL
    SELECT 'V_EVACUATION_CAPACITY', 'OPERATIONAL_VALUES_SYNTHETIC' FROM dual
  )
  SELECT COUNT(*)
    INTO l_missing
    FROM required_columns r
   WHERE NOT EXISTS (
     SELECT 1
       FROM all_tab_columns c
      WHERE c.owner = 'RESQCITY_APP'
        AND c.table_name = r.view_name
        AND c.column_name = r.column_name
   );

  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20624,
      'M2 schema contract violation: operational view columns are incomplete; missing=' || l_missing
    );
  END IF;
END;
/
PROMPT M2_VIEWS|PASS

-- No invalid object may remain in the application schema after M2.
DECLARE
  l_invalid PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_invalid
    FROM all_objects
   WHERE owner = 'RESQCITY_APP'
     AND status <> 'VALID';

  IF l_invalid <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20625,
      'M2 schema contract violation: RESQCITY_APP contains invalid objects; count=' || l_invalid
    );
  END IF;
END;
/
PROMPT M2_SCHEMA_METADATA|PASS
PROMPT M2_SCHEMA_CONTRACT|PASS
EXIT SUCCESS ROLLBACK
