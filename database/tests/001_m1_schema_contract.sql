-- ResQCity Milestone 1 -- TDD RED schema contract
--
-- This script is intentionally DDL-free.  It observes the application schema
-- through Oracle metadata, then exercises a savepoint-scoped fixture which is
-- rolled back before the script exits.  It must be run as / AS SYSDBA.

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

-- Core domain tables: the exact 18-table core set.
DECLARE
  l_expected  PLS_INTEGER := 18;
  l_missing   PLS_INTEGER;
  l_present   PLS_INTEGER;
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

  IF l_missing <> 0 OR l_present <> l_expected THEN
    RAISE_APPLICATION_ERROR(
      -20001,
      'M1 schema contract violation: expected exactly the 18 core tables; '
      || 'missing=' || l_missing || ', present=' || l_present
    );
  END IF;
END;
/
PROMPT M1_CORE_TABLES|PASS

-- Reference and migration tables, including the exact required table names.
DECLARE
  l_missing  PLS_INTEGER;
  l_present  PLS_INTEGER;
  l_code_cols PLS_INTEGER;
  l_version_cols PLS_INTEGER;
BEGIN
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
      -20002,
      'M1 schema contract violation: reference/ledger table set is incomplete; '
      || 'missing=' || l_missing || ', present=' || l_present
    );
  END IF;

  SELECT COUNT(*)
    INTO l_code_cols
    FROM all_tab_columns
   WHERE owner = 'RESQCITY_APP'
     AND column_name = 'CODE'
     AND table_name IN (
       'APP_ROLES', 'USER_STATUSES', 'DEVICE_STATUSES', 'SOS_STATUSES',
       'INCIDENT_TYPES', 'INCIDENT_STATUSES', 'PRIORITY_LEVELS',
       'RESPONDER_STATUSES', 'TEAM_STATUSES', 'VEHICLE_STATUSES',
       'EVACUATION_CENTER_STATUSES', 'RESOURCE_CATEGORIES',
       'RESOURCE_MOVEMENT_TYPES', 'DISPATCH_STATUSES',
       'EVIDENCE_SOURCE_TYPES', 'RELIABILITY_CLASSES',
       'RESPONDER_CAPABILITY_TYPES'
     );
  IF l_code_cols <> 17 THEN
    RAISE_APPLICATION_ERROR(
      -20003,
      'M1 schema contract violation: every reference table must expose CODE; '
      || 'found=' || l_code_cols
    );
  END IF;

  SELECT COUNT(*)
    INTO l_version_cols
    FROM all_tab_columns
   WHERE owner = 'RESQCITY_APP'
     AND table_name = 'RESQCITY_SCHEMA_MIGRATIONS'
     AND column_name = 'VERSION';
  IF l_version_cols <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20004,
      'M1 schema contract violation: RESQCITY_SCHEMA_MIGRATIONS must expose VERSION'
    );
  END IF;
END;
/
PROMPT M1_REFERENCE_TABLES|PASS

-- Initial operational views must exist as valid views.
DECLARE
  l_missing  PLS_INTEGER;
  l_present  PLS_INTEGER;
BEGIN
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

  SELECT COUNT(*)
    INTO l_present
    FROM all_objects
   WHERE owner = 'RESQCITY_APP'
     AND object_type = 'VIEW'
     AND status = 'VALID'
     AND object_name IN (
       'V_ACTIVE_INCIDENTS', 'V_AVAILABLE_RESPONDERS',
       'V_EVACUATION_CAPACITY', 'V_RESOURCE_STOCK'
     );

  IF l_missing <> 0 OR l_present <> 4 THEN
    RAISE_APPLICATION_ERROR(
      -20005,
      'M1 schema contract violation: four required valid views are not present; '
      || 'missing=' || l_missing || ', present=' || l_present
    );
  END IF;
END;
/
PROMPT M1_VIEWS|PASS

-- PK/FK/check/unique constraints and enabled/validated state.
DECLARE
  l_bad_state  PLS_INTEGER;
  l_primary_keys PLS_INTEGER;
  l_foreign_keys PLS_INTEGER;
  l_checks PLS_INTEGER;
  l_uniques PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_bad_state
    FROM all_constraints
   WHERE owner = 'RESQCITY_APP'
     AND (status IS NULL OR status <> 'ENABLED'
       OR validated IS NULL OR validated <> 'VALIDATED');
  IF l_bad_state <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20006,
      'M1 schema contract violation: RESQCITY_APP constraints must all be ENABLED and VALIDATED; '
      || 'bad=' || l_bad_state
    );
  END IF;

  SELECT COUNT(DISTINCT table_name)
    INTO l_primary_keys
    FROM all_constraints
   WHERE owner = 'RESQCITY_APP'
     AND constraint_type = 'P'
     AND table_name IN (
       'USERS', 'CITIZENS', 'DEVICES', 'SOS_REPORTS', 'INCIDENTS',
       'INCIDENT_REPORT_LINKS', 'INCIDENT_STATUS_HISTORY', 'RESPONDERS',
       'RESPONDER_TEAMS', 'RESPONDER_CAPABILITIES', 'VEHICLES',
       'EVACUATION_CENTERS', 'RESOURCES', 'RESOURCE_INVENTORY',
       'RESOURCE_MOVEMENTS', 'DISPATCHES', 'VERIFICATION_EVIDENCE',
       'AUDIT_LOG'
     );
  IF l_primary_keys <> 18 THEN
    RAISE_APPLICATION_ERROR(
      -20007,
      'M1 schema contract violation: every core table requires a primary key; '
      || 'found=' || l_primary_keys
    );
  END IF;

  SELECT COUNT(*)
    INTO l_foreign_keys
    FROM all_constraints
   WHERE owner = 'RESQCITY_APP'
     AND constraint_type = 'R';
  IF l_foreign_keys < 30 THEN
    RAISE_APPLICATION_ERROR(
      -20008,
      'M1 schema contract violation: at least 30 foreign keys required; found=' || l_foreign_keys
    );
  END IF;

  SELECT COUNT(*)
    INTO l_checks
    FROM all_constraints
   WHERE owner = 'RESQCITY_APP'
     AND constraint_type = 'C';
  IF l_checks < 20 THEN
    RAISE_APPLICATION_ERROR(
      -20009,
      'M1 schema contract violation: at least 20 check constraints required; found=' || l_checks
    );
  END IF;

  SELECT COUNT(*)
    INTO l_uniques
    FROM all_constraints
   WHERE owner = 'RESQCITY_APP'
     AND constraint_type = 'U';
  IF l_uniques < 10 THEN
    RAISE_APPLICATION_ERROR(
      -20010,
      'M1 schema contract violation: at least 10 unique constraints required; found=' || l_uniques
    );
  END IF;
END;
/
PROMPT M1_CONSTRAINTS|PASS

-- Every single-column FK must have a valid/enabled index led by that column.
DECLARE
  l_missing  PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_missing
    FROM all_constraints fk
    JOIN all_cons_columns fkc
      ON fkc.owner = fk.owner
     AND fkc.constraint_name = fk.constraint_name
   WHERE fk.owner = 'RESQCITY_APP'
     AND fk.constraint_type = 'R'
     AND fkc.position = 1
     AND NOT EXISTS (
       SELECT 1
         FROM all_cons_columns fkc2
        WHERE fkc2.owner = fkc.owner
          AND fkc2.constraint_name = fkc.constraint_name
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
      -20011,
      'M1 schema contract violation: single-column foreign keys missing a leading valid index; '
      || 'missing=' || l_missing
    );
  END IF;
END;
/
PROMPT M1_FK_INDEXES|PASS

-- Audit columns on every mutable domain table.
DECLARE
  l_actual PLS_INTEGER;
BEGIN
  WITH mutable_tables (table_name) AS (
    SELECT 'USERS' FROM dual UNION ALL
    SELECT 'CITIZENS' FROM dual UNION ALL
    SELECT 'DEVICES' FROM dual UNION ALL
    SELECT 'SOS_REPORTS' FROM dual UNION ALL
    SELECT 'INCIDENTS' FROM dual UNION ALL
    SELECT 'RESPONDERS' FROM dual UNION ALL
    SELECT 'RESPONDER_TEAMS' FROM dual UNION ALL
    SELECT 'VEHICLES' FROM dual UNION ALL
    SELECT 'EVACUATION_CENTERS' FROM dual UNION ALL
    SELECT 'RESOURCES' FROM dual UNION ALL
    SELECT 'RESOURCE_INVENTORY' FROM dual UNION ALL
    SELECT 'DISPATCHES' FROM dual UNION ALL
    SELECT 'VERIFICATION_EVIDENCE' FROM dual
  ),
  expected_columns (column_name, must_not_null) AS (
    SELECT 'CREATED_AT', 'Y' FROM dual UNION ALL
    SELECT 'UPDATED_AT', 'Y' FROM dual UNION ALL
    SELECT 'CREATED_BY_USER_ID', 'N' FROM dual UNION ALL
    SELECT 'UPDATED_BY_USER_ID', 'N' FROM dual
  )
  SELECT COUNT(*)
    INTO l_actual
    FROM mutable_tables mt
    CROSS JOIN expected_columns ec
    JOIN all_tab_columns c
      ON c.owner = 'RESQCITY_APP'
     AND c.table_name = mt.table_name
     AND c.column_name = ec.column_name
     AND (ec.must_not_null = 'N' OR c.nullable = 'N');

  IF l_actual <> 52 THEN
    RAISE_APPLICATION_ERROR(
      -20012,
      'M1 schema contract violation: mutable tables must expose all four audit columns '
      || 'and non-null timestamps; matched=' || l_actual || ', expected=52'
    );
  END IF;
END;
/
PROMPT M1_AUDIT_FIELDS|PASS

-- Required migration version and frozen minimum reference codes.
DECLARE
  l_count PLS_INTEGER;
  l_sql   VARCHAR2(32767);

  PROCEDURE assert_code_set(
    p_table_name IN VARCHAR2,
    p_label      IN VARCHAR2,
    p_codes      IN SYS.ODCIVARCHAR2LIST
  ) IS
    l_set_count PLS_INTEGER;
  BEGIN
    l_sql :=
      'SELECT COUNT(DISTINCT CODE) FROM RESQCITY_APP.'
      || DBMS_ASSERT.SIMPLE_SQL_NAME(p_table_name)
      || ' WHERE CODE IN (';
    FOR i IN 1 .. p_codes.COUNT LOOP
      IF i > 1 THEN
        l_sql := l_sql || ',';
      END IF;
      l_sql := l_sql || '''' || REPLACE(p_codes(i), '''', '''''') || '''';
    END LOOP;
    l_sql := l_sql || ')';

    EXECUTE IMMEDIATE l_sql INTO l_set_count;
    IF l_set_count < p_codes.COUNT THEN
      RAISE_APPLICATION_ERROR(
        -20020,
        'M1 schema contract violation: missing required reference codes for '
        || p_label || '; found=' || l_set_count || ', expected_at_least=' || p_codes.COUNT
      );
    END IF;
  END assert_code_set;
BEGIN
  EXECUTE IMMEDIATE
    'SELECT COUNT(*) FROM RESQCITY_APP.RESQCITY_SCHEMA_MIGRATIONS '
    || 'WHERE LPAD(TRIM(TO_CHAR(VERSION)), 3, ''0'') = ''001'''
    INTO l_count;
  IF l_count < 1 THEN
    RAISE_APPLICATION_ERROR(
      -20021,
      'M1 schema contract violation: migration ledger version 001 is missing'
    );
  END IF;

  assert_code_set(
    'APP_ROLES', 'APP_ROLES',
    SYS.ODCIVARCHAR2LIST('CITIZEN', 'OPERATOR', 'RESOURCE_MANAGER', 'ADMIN')
  );
  assert_code_set(
    'SOS_STATUSES', 'SOS_STATUSES',
    SYS.ODCIVARCHAR2LIST('RECEIVED', 'VERIFIED', 'LINKED', 'CANCELLED')
  );
  assert_code_set(
    'INCIDENT_STATUSES', 'INCIDENT_STATUSES',
    SYS.ODCIVARCHAR2LIST('OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')
  );
  assert_code_set(
    'PRIORITY_LEVELS', 'PRIORITY_LEVELS',
    SYS.ODCIVARCHAR2LIST('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')
  );
  assert_code_set(
    'DISPATCH_STATUSES', 'DISPATCH_STATUSES',
    SYS.ODCIVARCHAR2LIST('RECOMMENDED', 'APPROVED', 'EN_ROUTE', 'ARRIVED', 'COMPLETED', 'CANCELLED')
  );
END;
/
PROMPT M1_REFERENCE_CODES|PASS

-- Spatial columns and provenance fields from the frozen manual.
DECLARE
  l_count PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_count
    FROM all_tab_columns
   WHERE owner = 'RESQCITY_APP'
     AND table_name = 'SOS_REPORTS'
     AND column_name = 'LOCATION'
     AND data_type = 'SDO_GEOMETRY'
     AND data_type_owner = 'MDSYS';
  IF l_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20030,
      'M1 schema contract violation: SOS_REPORTS.LOCATION must be MDSYS.SDO_GEOMETRY'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM all_tab_columns
   WHERE owner = 'RESQCITY_APP'
     AND table_name = 'INCIDENTS'
     AND column_name = 'LOCATION'
     AND data_type = 'SDO_GEOMETRY'
     AND data_type_owner = 'MDSYS';
  IF l_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20031,
      'M1 schema contract violation: INCIDENTS.LOCATION must be MDSYS.SDO_GEOMETRY'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM all_tab_columns
   WHERE owner = 'RESQCITY_APP'
     AND table_name = 'SOS_REPORTS'
     AND column_name IN ('LATITUDE', 'LONGITUDE')
     AND data_type IN ('NUMBER', 'FLOAT', 'BINARY_FLOAT', 'BINARY_DOUBLE');
  IF l_count <> 2 THEN
    RAISE_APPLICATION_ERROR(
      -20032,
      'M1 schema contract violation: SOS_REPORTS LATITUDE/LONGITUDE must be numeric'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM all_tab_columns
   WHERE owner = 'RESQCITY_APP'
     AND table_name = 'INCIDENTS'
     AND column_name IN ('LATITUDE', 'LONGITUDE')
     AND data_type IN ('NUMBER', 'FLOAT', 'BINARY_FLOAT', 'BINARY_DOUBLE');
  IF l_count <> 2 THEN
    RAISE_APPLICATION_ERROR(
      -20033,
      'M1 schema contract violation: INCIDENTS LATITUDE/LONGITUDE must be numeric'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM (
      SELECT 'EVIDENCE_ID' column_name FROM dual UNION ALL
      SELECT 'INCIDENT_ID' FROM dual UNION ALL
      SELECT 'SOURCE_TYPE_CODE' FROM dual UNION ALL
      SELECT 'SOURCE_NAME' FROM dual UNION ALL
      SELECT 'SOURCE_REFERENCE' FROM dual UNION ALL
      SELECT 'PUBLISHED_AT' FROM dual UNION ALL
      SELECT 'RETRIEVED_AT' FROM dual UNION ALL
      SELECT 'LOCATION' FROM dual UNION ALL
      SELECT 'DISTANCE_FROM_INCIDENT' FROM dual UNION ALL
      SELECT 'EVIDENCE_SUMMARY' FROM dual UNION ALL
      SELECT 'RELIABILITY_CLASS_CODE' FROM dual UNION ALL
      SELECT 'LATITUDE' FROM dual UNION ALL
      SELECT 'LONGITUDE' FROM dual
    ) expected
   WHERE EXISTS (
     SELECT 1
       FROM all_tab_columns actual
      WHERE actual.owner = 'RESQCITY_APP'
        AND actual.table_name = 'VERIFICATION_EVIDENCE'
        AND actual.column_name = expected.column_name
   );
  IF l_count <> 13 THEN
    RAISE_APPLICATION_ERROR(
      -20034,
      'M1 schema contract violation: VERIFICATION_EVIDENCE provenance fields incomplete; '
      || 'found=' || l_count || ', expected=13'
    );
  END IF;
END;
/
PROMPT M1_SPATIAL_PROVENANCE|PASS

-- AUDIT_LOG JSON integrity checks must be real enabled/validated constraints.
DECLARE
  l_old_json_checks PLS_INTEGER;
  l_new_json_checks PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_old_json_checks
    FROM all_constraints
   WHERE owner = 'RESQCITY_APP'
     AND table_name = 'AUDIT_LOG'
     AND constraint_type = 'C'
     AND status = 'ENABLED'
     AND validated = 'VALIDATED'
     AND UPPER(search_condition_vc) LIKE '%OLD_VALUES_JSON%'
     AND UPPER(search_condition_vc) LIKE '%IS JSON%';

  SELECT COUNT(*)
    INTO l_new_json_checks
    FROM all_constraints
   WHERE owner = 'RESQCITY_APP'
     AND table_name = 'AUDIT_LOG'
     AND constraint_type = 'C'
     AND status = 'ENABLED'
     AND validated = 'VALIDATED'
     AND UPPER(search_condition_vc) LIKE '%NEW_VALUES_JSON%'
     AND UPPER(search_condition_vc) LIKE '%IS JSON%';

  IF l_old_json_checks < 1 OR l_new_json_checks < 1 THEN
    RAISE_APPLICATION_ERROR(
      -20035,
      'M1 schema contract violation: AUDIT_LOG OLD_VALUES_JSON and NEW_VALUES_JSON '
      || 'must each have an enabled JSON check constraint; old=' || l_old_json_checks
      || ', new=' || l_new_json_checks
    );
  END IF;
END;
/
PROMPT M1_JSON_CONSTRAINTS|PASS
PROMPT M1_METADATA_CONTRACT|PASS

-- Transaction-scoped fixture.  Every write below is undone before success.
DECLARE
  l_user_id                 NUMBER;
  l_citizen_id              NUMBER;
  l_device_id               NUMBER;
  l_sos_report_id           NUMBER;
  l_incident_id             NUMBER;
  l_responder_id            NUMBER;
  l_team_id                 NUMBER;
  l_vehicle_id              NUMBER;
  l_evacuation_center_id    NUMBER;
  l_resource_id             NUMBER;
  l_inventory_id            NUMBER;
  l_resource_movement_id    NUMBER;
  l_dispatch_id             NUMBER;
  l_evidence_id             NUMBER;
  l_status_history_id       NUMBER;
  l_audit_id                NUMBER;
  l_count                   PLS_INTEGER;
  l_remaining               PLS_INTEGER;
  l_fk_rejected             BOOLEAN := FALSE;
  l_check_rejected          BOOLEAN := FALSE;

  l_team_status_code        VARCHAR2(128);
  l_responder_status_code   VARCHAR2(128);
  l_vehicle_status_code     VARCHAR2(128);
  l_center_status_code      VARCHAR2(128);
  l_capability_type_code    VARCHAR2(128);
  l_resource_category_code  VARCHAR2(128);
  l_movement_type_code      VARCHAR2(128);
  l_source_type_code        VARCHAR2(128);
  l_reliability_code        VARCHAR2(128);

  l_username                VARCHAR2(128) := 'M1_USER_SENTINEL_001';
  l_citizen_code            VARCHAR2(128) := 'M1_CITIZEN_SENTINEL_001';
  l_installation_id         VARCHAR2(128) := 'M1_DEVICE_SENTINEL_001';
  l_sos_reference           VARCHAR2(128) := 'M1_SOS_SENTINEL_001';
  l_incident_reference      VARCHAR2(128) := 'M1_INCIDENT_SENTINEL_001';
  l_responder_code          VARCHAR2(128) := 'M1_RESPONDER_SENTINEL_001';
  l_team_code               VARCHAR2(128) := 'M1_TEAM_SENTINEL_001';
  l_vehicle_code            VARCHAR2(128) := 'M1_VEHICLE_SENTINEL_001';
  l_center_code             VARCHAR2(128) := 'M1_CENTER_SENTINEL_001';
  l_resource_code           VARCHAR2(128) := 'M1_RESOURCE_SENTINEL_001';
  l_source_reference        VARCHAR2(128) := 'M1_EVIDENCE_SENTINEL_001';
  l_movement_reference      VARCHAR2(128) := 'M1_MOVEMENT_SENTINEL_001';
  l_correlation_id          VARCHAR2(128) := 'M1_CONTRACT_CORRELATION_001';

  FUNCTION preferred_code(
    p_table_name IN VARCHAR2,
    p_preferred  IN VARCHAR2,
    p_label      IN VARCHAR2
  ) RETURN VARCHAR2 IS
    l_value VARCHAR2(128);
    l_sql   VARCHAR2(32767);
  BEGIN
    l_sql :=
      'SELECT CODE FROM RESQCITY_APP.'
      || DBMS_ASSERT.SIMPLE_SQL_NAME(p_table_name)
      || ' WHERE CODE = :preferred AND ROWNUM = 1';
    BEGIN
      EXECUTE IMMEDIATE l_sql INTO l_value USING p_preferred;
    EXCEPTION
      WHEN NO_DATA_FOUND THEN
        l_value := NULL;
    END;

    IF l_value IS NULL THEN
      l_sql :=
        'SELECT MIN(CODE) FROM RESQCITY_APP.'
        || DBMS_ASSERT.SIMPLE_SQL_NAME(p_table_name);
      EXECUTE IMMEDIATE l_sql INTO l_value;
    END IF;

    IF l_value IS NULL THEN
      RAISE_APPLICATION_ERROR(
        -20040,
        'M1 fixture contract violation: reference table ' || p_table_name
        || ' must contain at least one code for ' || p_label
      );
    END IF;
    RETURN l_value;
  END preferred_code;
BEGIN
  SAVEPOINT M1_CONTRACT_FIXTURE;

  l_team_status_code := preferred_code('TEAM_STATUSES', 'ACTIVE', 'team status');
  l_responder_status_code := preferred_code('RESPONDER_STATUSES', 'AVAILABLE', 'responder status');
  l_vehicle_status_code := preferred_code('VEHICLE_STATUSES', 'AVAILABLE', 'vehicle status');
  l_center_status_code := preferred_code('EVACUATION_CENTER_STATUSES', 'OPEN', 'center status');
  l_capability_type_code := preferred_code('RESPONDER_CAPABILITY_TYPES', 'MEDICAL', 'capability type');
  l_resource_category_code := preferred_code('RESOURCE_CATEGORIES', 'MEDICAL', 'resource category');
  l_movement_type_code := preferred_code('RESOURCE_MOVEMENT_TYPES', 'RECEIPT', 'movement type');
  l_source_type_code := preferred_code('EVIDENCE_SOURCE_TYPES', 'CITIZEN_REPORT', 'evidence source type');
  l_reliability_code := preferred_code('RELIABILITY_CLASSES', 'HIGH', 'reliability class');

  INSERT INTO RESQCITY_APP.USERS (
    USERNAME, ROLE_CODE, STATUS_CODE, CREATED_AT, UPDATED_AT
  ) VALUES (
    l_username, 'CITIZEN', 'ACTIVE', SYSTIMESTAMP, SYSTIMESTAMP
  ) RETURNING USER_ID INTO l_user_id;

  INSERT INTO RESQCITY_APP.CITIZENS (
    USER_ID, CITIZEN_CODE, DISPLAY_NAME, CREATED_AT, UPDATED_AT,
    CREATED_BY_USER_ID, UPDATED_BY_USER_ID
  ) VALUES (
    l_user_id, l_citizen_code, 'M1 Sentinel Citizen', SYSTIMESTAMP, SYSTIMESTAMP,
    l_user_id, l_user_id
  ) RETURNING CITIZEN_ID INTO l_citizen_id;

  INSERT INTO RESQCITY_APP.DEVICES (
    CITIZEN_ID, INSTALLATION_ID, PLATFORM, STATUS_CODE, CREATED_AT, UPDATED_AT,
    CREATED_BY_USER_ID, UPDATED_BY_USER_ID
  ) VALUES (
    l_citizen_id, l_installation_id, 'ANDROID', 'ACTIVE', SYSTIMESTAMP, SYSTIMESTAMP,
    l_user_id, l_user_id
  ) RETURNING DEVICE_ID INTO l_device_id;

  INSERT INTO RESQCITY_APP.SOS_REPORTS (
    DEVICE_ID, SOS_REFERENCE, EMERGENCY_TYPE, PEOPLE_COUNT, REPORTED_AT,
    STATUS_CODE, LOCATION, LATITUDE, LONGITUDE,
    CREATED_AT, UPDATED_AT, CREATED_BY_USER_ID, UPDATED_BY_USER_ID
  ) VALUES (
    l_device_id, l_sos_reference, 'TRAPPED', 4, SYSTIMESTAMP,
    'RECEIVED',
    MDSYS.SDO_GEOMETRY(
      2001, 4326, MDSYS.SDO_POINT_TYPE(121.0437, 14.6760, NULL), NULL, NULL
    ),
    14.6760, 121.0437, SYSTIMESTAMP, SYSTIMESTAMP, l_user_id, l_user_id
  ) RETURNING SOS_REPORT_ID INTO l_sos_report_id;

  INSERT INTO RESQCITY_APP.INCIDENTS (
    INCIDENT_REFERENCE, INCIDENT_TYPE_CODE, TITLE, OPENED_AT,
    STATUS_CODE, PRIORITY_CODE, LOCATION, LATITUDE, LONGITUDE,
    CREATED_AT, UPDATED_AT, CREATED_BY_USER_ID, UPDATED_BY_USER_ID
  ) VALUES (
    l_incident_reference, 'RESCUE', 'M1 Sentinel Incident', SYSTIMESTAMP,
    'OPEN', 'HIGH',
    MDSYS.SDO_GEOMETRY(
      2001, 4326, MDSYS.SDO_POINT_TYPE(121.0440, 14.6763, NULL), NULL, NULL
    ),
    14.6763, 121.0440, SYSTIMESTAMP, SYSTIMESTAMP, l_user_id, l_user_id
  ) RETURNING INCIDENT_ID INTO l_incident_id;

  INSERT INTO RESQCITY_APP.INCIDENT_REPORT_LINKS (
    INCIDENT_ID, SOS_REPORT_ID
  ) VALUES (
    l_incident_id, l_sos_report_id
  );

  INSERT INTO RESQCITY_APP.INCIDENT_STATUS_HISTORY (
    INCIDENT_ID, STATUS_CODE, CHANGED_AT, CHANGED_BY_USER_ID
  ) VALUES (
    l_incident_id, 'OPEN', SYSTIMESTAMP, l_user_id
  ) RETURNING STATUS_HISTORY_ID INTO l_status_history_id;

  INSERT INTO RESQCITY_APP.RESPONDER_TEAMS (
    TEAM_CODE, TEAM_NAME, STATUS_CODE, CREATED_AT, UPDATED_AT,
    CREATED_BY_USER_ID, UPDATED_BY_USER_ID
  ) VALUES (
    l_team_code, 'M1 Sentinel Team', l_team_status_code, SYSTIMESTAMP, SYSTIMESTAMP,
    l_user_id, l_user_id
  ) RETURNING TEAM_ID INTO l_team_id;

  INSERT INTO RESQCITY_APP.RESPONDERS (
    RESPONDER_CODE, DISPLAY_NAME, TEAM_ID, STATUS_CODE, CREATED_AT, UPDATED_AT,
    CREATED_BY_USER_ID, UPDATED_BY_USER_ID
  ) VALUES (
    l_responder_code, 'M1 Sentinel Responder', l_team_id, l_responder_status_code,
    SYSTIMESTAMP, SYSTIMESTAMP, l_user_id, l_user_id
  ) RETURNING RESPONDER_ID INTO l_responder_id;

  INSERT INTO RESQCITY_APP.RESPONDER_CAPABILITIES (
    RESPONDER_ID, CAPABILITY_TYPE_CODE
  ) VALUES (
    l_responder_id, l_capability_type_code
  );

  INSERT INTO RESQCITY_APP.VEHICLES (
    VEHICLE_CODE, VEHICLE_TYPE, PLATE_NUMBER, TEAM_ID, STATUS_CODE, CREATED_AT, UPDATED_AT,
    CREATED_BY_USER_ID, UPDATED_BY_USER_ID
  ) VALUES (
    l_vehicle_code, 'AMBULANCE', 'M1-001', l_team_id, l_vehicle_status_code,
    SYSTIMESTAMP, SYSTIMESTAMP, l_user_id, l_user_id
  ) RETURNING VEHICLE_ID INTO l_vehicle_id;

  INSERT INTO RESQCITY_APP.EVACUATION_CENTERS (
    CENTER_CODE, CENTER_NAME, ADDRESS_TEXT, LATITUDE, LONGITUDE,
    STATUS_CODE, CAPACITY, OCCUPIED_CAPACITY,
    CREATED_AT, UPDATED_AT, CREATED_BY_USER_ID, UPDATED_BY_USER_ID
  ) VALUES (
    l_center_code, 'M1 Sentinel Center', 'Quezon City', 14.6760, 121.0437,
    l_center_status_code, 100, 10,
    SYSTIMESTAMP, SYSTIMESTAMP, l_user_id, l_user_id
  ) RETURNING EVACUATION_CENTER_ID INTO l_evacuation_center_id;

  INSERT INTO RESQCITY_APP.RESOURCES (
    RESOURCE_CODE, RESOURCE_NAME, CATEGORY_CODE, UNIT_OF_MEASURE,
    CREATED_AT, UPDATED_AT,
    CREATED_BY_USER_ID, UPDATED_BY_USER_ID
  ) VALUES (
    l_resource_code, 'M1 Sentinel Resource', l_resource_category_code, 'UNIT',
    SYSTIMESTAMP, SYSTIMESTAMP, l_user_id, l_user_id
  ) RETURNING RESOURCE_ID INTO l_resource_id;

  INSERT INTO RESQCITY_APP.RESOURCE_INVENTORY (
    RESOURCE_ID, EVACUATION_CENTER_ID, QUANTITY_ON_HAND, QUANTITY_RESERVED,
    CREATED_AT, UPDATED_AT, CREATED_BY_USER_ID, UPDATED_BY_USER_ID
  ) VALUES (
    l_resource_id, l_evacuation_center_id, 50, 5,
    SYSTIMESTAMP, SYSTIMESTAMP, l_user_id, l_user_id
  ) RETURNING INVENTORY_ID INTO l_inventory_id;

  INSERT INTO RESQCITY_APP.RESOURCE_MOVEMENTS (
    RESOURCE_ID, INVENTORY_ID, MOVEMENT_REFERENCE, MOVEMENT_TYPE_CODE,
    QUANTITY, MOVED_AT
  ) VALUES (
    l_resource_id, l_inventory_id, l_movement_reference, l_movement_type_code,
    10, SYSTIMESTAMP
  ) RETURNING RESOURCE_MOVEMENT_ID INTO l_resource_movement_id;

  INSERT INTO RESQCITY_APP.DISPATCHES (
    INCIDENT_ID, TEAM_ID, RESPONDER_ID, VEHICLE_ID, STATUS_CODE, REQUESTED_AT,
    CREATED_AT, UPDATED_AT, CREATED_BY_USER_ID, UPDATED_BY_USER_ID
  ) VALUES (
    l_incident_id, l_team_id, l_responder_id, l_vehicle_id, 'RECOMMENDED', SYSTIMESTAMP,
    SYSTIMESTAMP, SYSTIMESTAMP, l_user_id, l_user_id
  ) RETURNING DISPATCH_ID INTO l_dispatch_id;

  INSERT INTO RESQCITY_APP.VERIFICATION_EVIDENCE (
    INCIDENT_ID, SOURCE_TYPE_CODE, SOURCE_NAME, SOURCE_REFERENCE,
    PUBLISHED_AT, RETRIEVED_AT, LOCATION, LATITUDE, LONGITUDE,
    DISTANCE_FROM_INCIDENT,
    EVIDENCE_SUMMARY, RELIABILITY_CLASS_CODE, CREATED_AT, UPDATED_AT,
    CREATED_BY_USER_ID, UPDATED_BY_USER_ID
  ) VALUES (
    l_incident_id, l_source_type_code, 'M1 sentinel source', l_source_reference,
    SYSTIMESTAMP, SYSTIMESTAMP,
    MDSYS.SDO_GEOMETRY(
      2001, 4326, MDSYS.SDO_POINT_TYPE(121.0442, 14.6765, NULL), NULL, NULL
    ),
    14.6765, 121.0442, 0.1, 'M1 contract fixture evidence', l_reliability_code,
    SYSTIMESTAMP, SYSTIMESTAMP, l_user_id, l_user_id
  ) RETURNING EVIDENCE_ID INTO l_evidence_id;

  INSERT INTO RESQCITY_APP.AUDIT_LOG (
    ENTITY_TYPE, ENTITY_ID, ACTION_TYPE, ACTOR_USER_ID, OCCURRED_AT,
    CORRELATION_ID, OLD_VALUES_JSON, NEW_VALUES_JSON
  ) VALUES (
    'M1_CONTRACT', l_incident_id, 'CREATE', l_user_id, SYSTIMESTAMP,
    l_correlation_id, '{}', '{"fixture":true}'
  ) RETURNING AUDIT_ID INTO l_audit_id;

  -- The four views must expose the connected fixture through business keys.
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.V_ACTIVE_INCIDENTS
   WHERE INCIDENT_REFERENCE = l_incident_reference;
  IF l_count < 1 THEN
    RAISE_APPLICATION_ERROR(
      -20041,
      'M1 fixture contract violation: V_ACTIVE_INCIDENTS did not return sentinel incident'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.V_AVAILABLE_RESPONDERS
   WHERE RESPONDER_CODE = l_responder_code;
  IF l_count < 1 THEN
    RAISE_APPLICATION_ERROR(
      -20042,
      'M1 fixture contract violation: V_AVAILABLE_RESPONDERS did not return sentinel responder'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.V_EVACUATION_CAPACITY
   WHERE CENTER_CODE = l_center_code;
  IF l_count < 1 THEN
    RAISE_APPLICATION_ERROR(
      -20043,
      'M1 fixture contract violation: V_EVACUATION_CAPACITY did not return sentinel center'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.V_RESOURCE_STOCK
   WHERE RESOURCE_CODE = l_resource_code;
  IF l_count < 1 THEN
    RAISE_APPLICATION_ERROR(
      -20044,
      'M1 fixture contract violation: V_RESOURCE_STOCK did not return sentinel resource'
    );
  END IF;

  -- A valid FK must reject a link to a non-existent incident.
  BEGIN
    BEGIN
      INSERT INTO RESQCITY_APP.INCIDENT_REPORT_LINKS (
        INCIDENT_ID, SOS_REPORT_ID
      ) VALUES (
        -1, l_sos_report_id
      );
    EXCEPTION
      WHEN OTHERS THEN
        IF SQLCODE IN (-2291, -2292) THEN
          l_fk_rejected := TRUE;
        ELSE
          RAISE;
        END IF;
    END;
    IF NOT l_fk_rejected THEN
      RAISE_APPLICATION_ERROR(
        -20045,
        'M1 fixture contract violation: expected FK rejection did not occur'
      );
    END IF;
  END;

  -- A valid JSON check must reject malformed JSON.
  BEGIN
    BEGIN
      UPDATE RESQCITY_APP.AUDIT_LOG
         SET OLD_VALUES_JSON = 'not-json'
       WHERE AUDIT_ID = l_audit_id;
    EXCEPTION
      WHEN OTHERS THEN
        IF SQLCODE = -2290 THEN
          l_check_rejected := TRUE;
        ELSE
          RAISE;
        END IF;
    END;
    IF NOT l_check_rejected THEN
      RAISE_APPLICATION_ERROR(
        -20046,
        'M1 fixture contract violation: expected JSON CHECK rejection did not occur'
      );
    END IF;
  END;

  ROLLBACK TO M1_CONTRACT_FIXTURE;

  -- Every fixture row must be gone after the savepoint rollback.
  SELECT
      (SELECT COUNT(*) FROM RESQCITY_APP.USERS WHERE USERNAME = l_username)
    + (SELECT COUNT(*) FROM RESQCITY_APP.CITIZENS WHERE CITIZEN_CODE = l_citizen_code)
    + (SELECT COUNT(*) FROM RESQCITY_APP.DEVICES WHERE INSTALLATION_ID = l_installation_id)
    + (SELECT COUNT(*) FROM RESQCITY_APP.SOS_REPORTS WHERE SOS_REFERENCE = l_sos_reference)
    + (SELECT COUNT(*) FROM RESQCITY_APP.INCIDENTS WHERE INCIDENT_REFERENCE = l_incident_reference)
    + (SELECT COUNT(*) FROM RESQCITY_APP.INCIDENT_REPORT_LINKS
        WHERE INCIDENT_ID = l_incident_id AND SOS_REPORT_ID = l_sos_report_id)
    + (SELECT COUNT(*) FROM RESQCITY_APP.INCIDENT_STATUS_HISTORY
        WHERE STATUS_HISTORY_ID = l_status_history_id)
    + (SELECT COUNT(*) FROM RESQCITY_APP.RESPONDERS WHERE RESPONDER_CODE = l_responder_code)
    + (SELECT COUNT(*) FROM RESQCITY_APP.RESPONDER_TEAMS WHERE TEAM_CODE = l_team_code)
    + (SELECT COUNT(*) FROM RESQCITY_APP.RESPONDER_CAPABILITIES
        WHERE RESPONDER_ID = l_responder_id)
    + (SELECT COUNT(*) FROM RESQCITY_APP.VEHICLES WHERE VEHICLE_CODE = l_vehicle_code)
    + (SELECT COUNT(*) FROM RESQCITY_APP.EVACUATION_CENTERS WHERE CENTER_CODE = l_center_code)
    + (SELECT COUNT(*) FROM RESQCITY_APP.RESOURCES WHERE RESOURCE_CODE = l_resource_code)
    + (SELECT COUNT(*) FROM RESQCITY_APP.RESOURCE_INVENTORY
        WHERE INVENTORY_ID = l_inventory_id)
    + (SELECT COUNT(*) FROM RESQCITY_APP.RESOURCE_MOVEMENTS
        WHERE RESOURCE_MOVEMENT_ID = l_resource_movement_id
          AND MOVEMENT_REFERENCE = l_movement_reference)
    + (SELECT COUNT(*) FROM RESQCITY_APP.DISPATCHES WHERE DISPATCH_ID = l_dispatch_id)
    + (SELECT COUNT(*) FROM RESQCITY_APP.VERIFICATION_EVIDENCE
        WHERE EVIDENCE_ID = l_evidence_id)
    + (SELECT COUNT(*) FROM RESQCITY_APP.AUDIT_LOG
        WHERE AUDIT_ID = l_audit_id AND CORRELATION_ID = l_correlation_id)
    INTO l_remaining
    FROM dual;

  IF l_remaining <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20047,
      'M1 fixture contract violation: sentinel rows remain after rollback; '
      || 'remaining=' || l_remaining
    );
  END IF;

  ROLLBACK;
END;
/
PROMPT M1_FIXTURE|PASS
PROMPT M1_SCHEMA_CONTRACT|PASS
EXIT SUCCESS ROLLBACK
