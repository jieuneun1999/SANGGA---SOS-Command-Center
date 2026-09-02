-- ResQCity Milestone 2 seed contract (read-only, TDD RED).
--
-- This contract observes the public and synthetic seed only.  It performs no
-- data changes and is expected to stop at the version-2 precondition on an
-- M1-only database.  Run it with SQL*Plus as / AS SYSDBA.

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

-- Seed assertions are meaningful only after the M2 migration ledger entry.
DECLARE
  l_count PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_count
    FROM all_tables
   WHERE owner = 'RESQCITY_APP'
     AND table_name = 'RESQCITY_SCHEMA_MIGRATIONS';

  IF l_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20650,
      'M2 seed contract precondition failed: M1 migration ledger is missing'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.RESQCITY_SCHEMA_MIGRATIONS
   WHERE VERSION = 2;

  IF l_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20651,
      'M2 seed contract precondition failed: migration version 2 is missing or duplicated; found='
      || l_count
    );
  END IF;
END;
/

-- Public reference gates: six districts, all 142 barangays, the population
-- checksum, the frozen district split, hospitals, and evacuation catalogs.
DECLARE
  l_count             PLS_INTEGER;
  l_distinct_count    PLS_INTEGER;
  l_non_urban         PLS_INTEGER;
  l_population        NUMBER;
  l_bad_districts     PLS_INTEGER;
  l_bad_public_sites  PLS_INTEGER;
  l_bad_centers       PLS_INTEGER;
  l_underrepresented  PLS_INTEGER;
BEGIN
  SELECT COUNT(*), COUNT(DISTINCT DISTRICT_NO)
    INTO l_count, l_distinct_count
    FROM RESQCITY_APP.QC_DISTRICTS;
  IF l_count <> 6 OR l_distinct_count <> 6 THEN
    RAISE_APPLICATION_ERROR(
      -20652,
      'M2 public seed violation: QC_DISTRICTS must contain six unique districts; rows='
      || l_count || ', distinct=' || l_distinct_count
    );
  END IF;

  SELECT COUNT(*), COUNT(DISTINCT PSGC_10_CODE), NVL(SUM(POPULATION_2024), 0)
    INTO l_count, l_distinct_count, l_population
    FROM RESQCITY_APP.BARANGAYS;
  IF l_count <> 142 OR l_distinct_count <> 142 OR l_population <> 3084270 THEN
    RAISE_APPLICATION_ERROR(
      -20653,
      'M2 public seed violation: barangay rows/codes/population checksum must be 142/142/3084270; rows='
      || l_count || ', codes=' || l_distinct_count || ', population=' || l_population
    );
  END IF;

  SELECT COUNT(*)
    INTO l_non_urban
    FROM RESQCITY_APP.BARANGAYS
   WHERE UPPER(TRIM(URBAN_RURAL_CODE)) <> 'URBAN'
      OR URBAN_RURAL_CODE IS NULL;
  IF l_non_urban <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20654,
      'M2 public seed violation: every QC barangay must be URBAN; non_urban=' || l_non_urban
    );
  END IF;

  SELECT COUNT(*)
    INTO l_bad_districts
    FROM (
      SELECT 1
        FROM RESQCITY_APP.BARANGAYS
       GROUP BY DISTRICT_NO
      HAVING (DISTRICT_NO = 1 AND COUNT(*) <> 37)
          OR (DISTRICT_NO = 2 AND COUNT(*) <> 5)
          OR (DISTRICT_NO = 3 AND COUNT(*) <> 37)
          OR (DISTRICT_NO = 4 AND COUNT(*) <> 38)
          OR (DISTRICT_NO = 5 AND COUNT(*) <> 14)
          OR (DISTRICT_NO = 6 AND COUNT(*) <> 11)
    );
  IF l_bad_districts <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20655,
      'M2 public seed violation: district barangay split must be 37/5/37/38/14/11; bad_groups='
      || l_bad_districts
    );
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.BARANGAYS
   WHERE DISTRICT_NO NOT BETWEEN 1 AND 6;
  IF l_count <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20656,
      'M2 public seed violation: every barangay must reference district 1..6; bad=' || l_count
    );
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.HOSPITALS;
  IF l_count <> 11 THEN
    RAISE_APPLICATION_ERROR(
      -20657,
      'M2 public seed violation: government hospital directory must contain 11 rows; found=' || l_count
    );
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.PUBLIC_EVACUATION_SITES
   WHERE SOURCE_CATEGORY_CODE = 'FLOOD_FIRE';
  IF l_count <> 415 THEN
    RAISE_APPLICATION_ERROR(
      -20658,
      'M2 public seed violation: flood/fire catalog must contain exactly 415 rows; found=' || l_count
    );
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.PUBLIC_EVACUATION_SITES
   WHERE SOURCE_CATEGORY_CODE = 'EARTHQUAKE';
  IF l_count <> 7 THEN
    RAISE_APPLICATION_ERROR(
      -20659,
      'M2 public seed violation: earthquake catalog must contain exactly seven rows; found=' || l_count
    );
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.EVACUATION_CENTERS;
  IF l_count < 24 THEN
    RAISE_APPLICATION_ERROR(
      -20660,
      'M2 public seed violation: at least 24 operational evacuation centers are required; found=' || l_count
    );
  END IF;

  SELECT COUNT(*)
    INTO l_underrepresented
    FROM (
      SELECT b.DISTRICT_NO
        FROM RESQCITY_APP.EVACUATION_CENTERS e
        JOIN RESQCITY_APP.BARANGAYS b
          ON b.BARANGAY_ID = e.BARANGAY_ID
       GROUP BY b.DISTRICT_NO
      HAVING COUNT(*) < 4
    );
  IF l_underrepresented <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20661,
      'M2 public seed violation: each QC district needs at least four operational centers; '
      || 'underrepresented=' || l_underrepresented
    );
  END IF;

  SELECT COUNT(*)
    INTO l_bad_centers
    FROM RESQCITY_APP.EVACUATION_CENTERS
   WHERE PUBLIC_SITE_ID IS NULL
      OR OPERATIONAL_VALUES_SYNTHETIC <> 'Y'
      OR OPERATIONAL_VALUES_SYNTHETIC IS NULL
      OR LATITUDE IS NULL
      OR LONGITUDE IS NULL
      OR LATITUDE = 0
      OR LONGITUDE = 0
      OR LATITUDE NOT BETWEEN 14.50 AND 14.90
      OR LONGITUDE NOT BETWEEN 120.85 AND 121.25;
  IF l_bad_centers <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20662,
      'M2 public seed violation: operational centers need traced, non-placeholder QC coordinates and synthetic values; bad='
      || l_bad_centers
    );
  END IF;

  SELECT COUNT(*)
    INTO l_bad_public_sites
    FROM RESQCITY_APP.PUBLIC_EVACUATION_SITES
   WHERE SOURCE_CATEGORY_CODE NOT IN ('FLOOD_FIRE', 'EARTHQUAKE')
      OR SOURCE_CATEGORY_CODE IS NULL;
  IF l_bad_public_sites <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20663,
      'M2 public seed violation: public evacuation source categories must be FLOOD_FIRE or EARTHQUAKE; bad='
      || l_bad_public_sites
    );
  END IF;
END;
/
PROMPT M2_PUBLIC_SEED|PASS

-- Provenance and exact M2 reference/mapping gates.
DECLARE
  l_count       PLS_INTEGER;
  l_missing     PLS_INTEGER;
  l_bad_metadata PLS_INTEGER;
  l_sql         VARCHAR2(32767);

  PROCEDURE assert_code_set(
    p_table_name IN VARCHAR2,
    p_label      IN VARCHAR2,
    p_codes      IN SYS.ODCIVARCHAR2LIST
  ) IS
    l_total PLS_INTEGER;
    l_found PLS_INTEGER;
  BEGIN
    l_sql :=
      'SELECT COUNT(*) FROM RESQCITY_APP.'
      || DBMS_ASSERT.SIMPLE_SQL_NAME(p_table_name);
    EXECUTE IMMEDIATE l_sql INTO l_total;
    IF l_total <> p_codes.COUNT THEN
      RAISE_APPLICATION_ERROR(
        -20664,
        'M2 reference seed violation: ' || p_label || ' must contain exactly '
        || p_codes.COUNT || ' rows; found=' || l_total
      );
    END IF;

    FOR i IN 1 .. p_codes.COUNT LOOP
      l_sql :=
        'SELECT COUNT(*) FROM RESQCITY_APP.'
        || DBMS_ASSERT.SIMPLE_SQL_NAME(p_table_name)
        || ' WHERE CODE = :code_value';
      EXECUTE IMMEDIATE l_sql INTO l_found USING p_codes(i);
      IF l_found <> 1 THEN
        RAISE_APPLICATION_ERROR(
          -20665,
          'M2 reference seed violation: missing ' || p_label || ' code ' || p_codes(i)
        );
      END IF;
    END LOOP;
  END assert_code_set;
BEGIN
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.DATASET_SOURCES;
  IF l_count <> 6 THEN
    RAISE_APPLICATION_ERROR(
      -20666,
      'M2 provenance violation: exactly six DATASET_SOURCES records are required; found=' || l_count
    );
  END IF;

  WITH expected (dataset_code) AS (
    SELECT 'PSA_QC_BARANGAYS_2026' FROM dual UNION ALL
    SELECT 'QC_BARANGAY_DIRECTORY_2026' FROM dual UNION ALL
    SELECT 'QC_EVAC_FLOOD_FIRE_2026' FROM dual UNION ALL
    SELECT 'QC_EVAC_EARTHQUAKE_2026' FROM dual UNION ALL
    SELECT 'QC_GOV_HOSPITALS_2025' FROM dual UNION ALL
    SELECT 'RESQCITY_SYNTHETIC_M2_2026' FROM dual
  )
  SELECT COUNT(*)
    INTO l_missing
    FROM expected e
   WHERE NOT EXISTS (
     SELECT 1
       FROM RESQCITY_APP.DATASET_SOURCES d
      WHERE d.DATASET_CODE = e.dataset_code
   );
  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20667,
      'M2 provenance violation: required dataset-source codes are missing; count=' || l_missing
    );
  END IF;

  SELECT COUNT(*)
    INTO l_bad_metadata
    FROM RESQCITY_APP.DATASET_SOURCES
   WHERE PUBLISHER IS NULL
      OR DATASET_TITLE IS NULL
      OR RETRIEVED_AT IS NULL
      OR RAW_ROW_COUNT IS NULL
      OR RAW_ROW_COUNT <= 0
      OR NORMALIZED_ROW_COUNT IS NULL
      OR NORMALIZED_ROW_COUNT <= 0
      OR CONTENT_SHA256 IS NULL
      OR NOT REGEXP_LIKE(CONTENT_SHA256, '^[[:xdigit:]]{64}$')
      OR IS_SYNTHETIC NOT IN ('Y', 'N')
      OR IS_SYNTHETIC IS NULL;
  IF l_bad_metadata <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20668,
      'M2 provenance violation: dataset-source metadata/hash/count fields are incomplete; bad=' || l_bad_metadata
    );
  END IF;

  SELECT COUNT(*)
    INTO l_bad_metadata
    FROM RESQCITY_APP.DATASET_SOURCES
   WHERE DATASET_CODE <> 'RESQCITY_SYNTHETIC_M2_2026'
     AND (IS_SYNTHETIC <> 'N' OR SOURCE_URL IS NULL OR NOT REGEXP_LIKE(SOURCE_URL, '^https?://'));
  IF l_bad_metadata <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20669,
      'M2 provenance violation: public dataset sources must be non-synthetic and carry HTTPS URLs; bad=' || l_bad_metadata
    );
  END IF;

  SELECT COUNT(*)
    INTO l_bad_metadata
    FROM RESQCITY_APP.DATASET_SOURCES
   WHERE DATASET_CODE = 'RESQCITY_SYNTHETIC_M2_2026'
     AND IS_SYNTHETIC <> 'Y';
  IF l_bad_metadata <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20670,
      'M2 provenance violation: RESQCITY_SYNTHETIC_M2_2026 must be marked synthetic'
    );
  END IF;

  assert_code_set(
    'SOS_EMERGENCY_TYPES', 'SOS_EMERGENCY_TYPES',
    SYS.ODCIVARCHAR2LIST('MEDICAL', 'FLOOD', 'FIRE', 'TRAPPED', 'SUPPLIES', 'OTHER')
  );
  assert_code_set(
    'CONNECTIVITY_STATES', 'CONNECTIVITY_STATES',
    SYS.ODCIVARCHAR2LIST('ONLINE', 'OFFLINE', 'DEGRADED', 'UNKNOWN')
  );
  assert_code_set(
    'TRANSPORT_METHODS', 'TRANSPORT_METHODS',
    SYS.ODCIVARCHAR2LIST('HTTPS', 'SMS', 'RELAY')
  );
  assert_code_set(
    'RESOURCE_ALLOCATION_STATUSES', 'RESOURCE_ALLOCATION_STATUSES',
    SYS.ODCIVARCHAR2LIST('RESERVED', 'ISSUED', 'RELEASED', 'CANCELLED')
  );

  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.SOS_TO_INCIDENT_TYPE_MAP;
  IF l_count <> 6 THEN
    RAISE_APPLICATION_ERROR(
      -20671,
      'M2 mapping seed violation: SOS_TO_INCIDENT_TYPE_MAP must contain exactly six rows; found=' || l_count
    );
  END IF;

  WITH expected (sos_code, incident_code) AS (
    SELECT 'MEDICAL', 'MEDICAL' FROM dual UNION ALL
    SELECT 'FLOOD', 'FLOOD' FROM dual UNION ALL
    SELECT 'FIRE', 'FIRE' FROM dual UNION ALL
    SELECT 'TRAPPED', 'RESCUE' FROM dual UNION ALL
    SELECT 'SUPPLIES', 'OTHER' FROM dual UNION ALL
    SELECT 'OTHER', 'OTHER' FROM dual
  )
  SELECT COUNT(*)
    INTO l_missing
    FROM expected e
   WHERE NOT EXISTS (
     SELECT 1
       FROM RESQCITY_APP.SOS_TO_INCIDENT_TYPE_MAP m
      WHERE m.SOS_EMERGENCY_TYPE_CODE = e.sos_code
        AND m.INCIDENT_TYPE_CODE = e.incident_code
   );
  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(
      -20672,
      'M2 mapping seed violation: SOS-to-incident mapping is incomplete; missing=' || l_missing
    );
  END IF;
END;
/
PROMPT M2_REFERENCE_SEED|PASS

-- Synthetic dataset counts, coverage, prefixes, and inbox/report relationships.
DECLARE
  l_count          PLS_INTEGER;
  l_bad            PLS_INTEGER;
  l_missing        PLS_INTEGER;
  l_population     NUMBER;
BEGIN
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.USERS;
  IF l_count < 26 THEN
    RAISE_APPLICATION_ERROR(-20673, 'M2 synthetic seed violation: at least 26 users are required; found=' || l_count);
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.USERS
   WHERE ROLE_CODE = 'CITIZEN';
  IF l_count <> 20 THEN
    RAISE_APPLICATION_ERROR(-20674, 'M2 synthetic seed violation: exactly 20 CITIZEN users are required; found=' || l_count);
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.CITIZENS;
  IF l_count <> 20 THEN
    RAISE_APPLICATION_ERROR(-20675, 'M2 synthetic seed violation: exactly 20 citizens are required; found=' || l_count);
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.DEVICES;
  IF l_count <> 24 THEN
    RAISE_APPLICATION_ERROR(-20676, 'M2 synthetic seed violation: exactly 24 devices are required; found=' || l_count);
  END IF;

  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.RESPONDER_TEAMS;
  IF l_count <> 12 THEN
    RAISE_APPLICATION_ERROR(-20677, 'M2 synthetic seed violation: exactly 12 responder teams are required; found=' || l_count);
  END IF;

  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.RESPONDERS;
  IF l_count <> 48 THEN
    RAISE_APPLICATION_ERROR(-20678, 'M2 synthetic seed violation: exactly 48 responders are required; found=' || l_count);
  END IF;

  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.VEHICLES;
  IF l_count <> 18 THEN
    RAISE_APPLICATION_ERROR(-20679, 'M2 synthetic seed violation: exactly 18 vehicles are required; found=' || l_count);
  END IF;

  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.RESOURCES;
  IF l_count <> 13 THEN
    RAISE_APPLICATION_ERROR(-20680, 'M2 synthetic seed violation: exactly 13 resources are required; found=' || l_count);
  END IF;

  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.RESOURCE_INVENTORY;
  IF l_count < 100 THEN
    RAISE_APPLICATION_ERROR(-20681, 'M2 synthetic seed violation: at least 100 inventory rows are required; found=' || l_count);
  END IF;

  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.RESOURCE_MOVEMENTS;
  IF l_count NOT BETWEEN 50 AND 80 THEN
    RAISE_APPLICATION_ERROR(-20682, 'M2 synthetic seed violation: resource movements must be 50..80; found=' || l_count);
  END IF;

  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.INCIDENTS;
  IF l_count <> 24 THEN
    RAISE_APPLICATION_ERROR(-20683, 'M2 synthetic seed violation: exactly 24 incidents are required; found=' || l_count);
  END IF;

  SELECT COUNT(DISTINCT d.DISTRICT_NO)
    INTO l_count
    FROM RESQCITY_APP.INCIDENTS i
    JOIN RESQCITY_APP.BARANGAYS b
      ON b.BARANGAY_ID = i.BARANGAY_ID
    JOIN RESQCITY_APP.QC_DISTRICTS d
      ON d.DISTRICT_NO = b.DISTRICT_NO;
  IF l_count <> 6 THEN
    RAISE_APPLICATION_ERROR(
      -20590,
      'M2 synthetic seed violation: incident district coverage must include all six QC districts; found=' || l_count
    );
  END IF;

  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.SOS_REPORTS;
  IF l_count <> 66 THEN
    RAISE_APPLICATION_ERROR(-20684, 'M2 synthetic seed violation: exactly 66 SOS reports are required; found=' || l_count);
  END IF;

  SELECT COUNT(DISTINCT d.DISTRICT_NO)
    INTO l_count
    FROM RESQCITY_APP.SOS_REPORTS s
    JOIN RESQCITY_APP.BARANGAYS b
      ON b.BARANGAY_ID = s.BARANGAY_ID
    JOIN RESQCITY_APP.QC_DISTRICTS d
      ON d.DISTRICT_NO = b.DISTRICT_NO;
  IF l_count <> 6 THEN
    RAISE_APPLICATION_ERROR(
      -20591,
      'M2 synthetic seed violation: SOS district coverage must include all six QC districts; found=' || l_count
    );
  END IF;

  SELECT COUNT(*) INTO l_count FROM RESQCITY_APP.DISPATCHES;
  IF l_count NOT BETWEEN 12 AND 18 THEN
    RAISE_APPLICATION_ERROR(-20685, 'M2 synthetic seed violation: dispatches must number 12..18; found=' || l_count);
  END IF;

  SELECT COUNT(*)
    INTO l_missing
    FROM (
      SELECT 'D1' district_code FROM dual UNION ALL
      SELECT 'D2' FROM dual UNION ALL
      SELECT 'D3' FROM dual UNION ALL
      SELECT 'D4' FROM dual UNION ALL
      SELECT 'D5' FROM dual UNION ALL
      SELECT 'D6' FROM dual
    ) expected
   WHERE NOT EXISTS (
     SELECT 1
       FROM RESQCITY_APP.RESPONDER_TEAMS t
      WHERE t.TEAM_CODE LIKE '%-' || expected.district_code || '-%'
   );
  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(-20686, 'M2 synthetic seed violation: all six districts need synthetic response teams; missing=' || l_missing);
  END IF;

  WITH expected (incident_type_code) AS (
    SELECT 'FLOOD' FROM dual UNION ALL
    SELECT 'FIRE' FROM dual UNION ALL
    SELECT 'MEDICAL' FROM dual UNION ALL
    SELECT 'EARTHQUAKE' FROM dual UNION ALL
    SELECT 'RESCUE' FROM dual UNION ALL
    SELECT 'OTHER' FROM dual
  )
  SELECT COUNT(*)
    INTO l_missing
    FROM expected e
   WHERE NOT EXISTS (
     SELECT 1
       FROM RESQCITY_APP.INCIDENTS i
      WHERE i.INCIDENT_TYPE_CODE = e.incident_type_code
   );
  IF l_missing <> 0 THEN
    RAISE_APPLICATION_ERROR(-20687, 'M2 synthetic seed violation: all major incident types need seeded incidents; missing=' || l_missing);
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.SOS_REPORTS s
   WHERE s.STATUS_CODE IN ('RECEIVED', 'VERIFIED')
     AND NOT EXISTS (
       SELECT 1
         FROM RESQCITY_APP.INCIDENT_REPORT_LINKS l
        WHERE l.SOS_REPORT_ID = s.SOS_REPORT_ID
     );
  IF l_count < 6 THEN
    RAISE_APPLICATION_ERROR(-20688, 'M2 synthetic seed violation: at least six unlinked inbox reports are required; found=' || l_count);
  END IF;

  SELECT COUNT(*)
    INTO l_count
    FROM (
      SELECT INCIDENT_ID
        FROM RESQCITY_APP.INCIDENT_REPORT_LINKS
       GROUP BY INCIDENT_ID
      HAVING COUNT(*) >= 2
    );
  IF l_count < 2 THEN
    RAISE_APPLICATION_ERROR(-20689, 'M2 synthetic seed violation: multiple incidents must have multiple linked reports; found=' || l_count);
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM (
      SELECT 'RECOMMENDED' status_code FROM dual UNION ALL
      SELECT 'APPROVED' FROM dual UNION ALL
      SELECT 'EN_ROUTE' FROM dual UNION ALL
      SELECT 'ARRIVED' FROM dual UNION ALL
      SELECT 'COMPLETED' FROM dual UNION ALL
      SELECT 'CANCELLED' FROM dual
    ) expected
   WHERE NOT EXISTS (
     SELECT 1
       FROM RESQCITY_APP.DISPATCHES d
      WHERE d.STATUS_CODE = expected.status_code
   );
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20690, 'M2 synthetic seed violation: every dispatch lifecycle status needs coverage; missing=' || l_bad);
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
    RAISE_APPLICATION_ERROR(-20691, 'M2 synthetic seed violation: active dispatch asset states are inconsistent; bad=' || l_bad);
  END IF;

  SELECT COUNT(*)
    INTO l_bad
    FROM RESQCITY_APP.INCIDENTS i
   WHERE (i.STATUS_CODE IN ('RESOLVED', 'CLOSED') AND i.RESOLVED_AT IS NULL)
      OR (i.STATUS_CODE = 'CLOSED' AND (
            i.CLOSED_AT IS NULL
         OR i.CLOSED_AT < i.OPENED_AT
         OR i.CLOSED_AT < i.RESOLVED_AT))
      OR (i.ACKNOWLEDGED_AT IS NOT NULL AND i.ACKNOWLEDGED_AT < i.OPENED_AT)
      OR (i.RESOLVED_AT IS NOT NULL AND i.RESOLVED_AT < COALESCE(i.ACKNOWLEDGED_AT, i.OPENED_AT));
  IF l_bad <> 0 THEN
    RAISE_APPLICATION_ERROR(-20692, 'M2 synthetic seed violation: resolved/closed incident chronology is invalid; bad=' || l_bad);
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
    RAISE_APPLICATION_ERROR(-20693, 'M2 synthetic seed violation: incident status history is not chronological; bad=' || l_bad);
  END IF;

  SELECT COUNT(*) INTO l_bad FROM RESQCITY_APP.USERS WHERE NOT REGEXP_LIKE(USERNAME, '^(SIM|SYN)-');
  IF l_bad <> 0 THEN RAISE_APPLICATION_ERROR(-20694, 'M2 synthetic seed violation: user identifiers need SIM-/SYN- prefixes; bad=' || l_bad); END IF;
  SELECT COUNT(*) INTO l_bad FROM RESQCITY_APP.CITIZENS WHERE NOT REGEXP_LIKE(CITIZEN_CODE, '^(SIM|SYN)-');
  IF l_bad <> 0 THEN RAISE_APPLICATION_ERROR(-20695, 'M2 synthetic seed violation: citizen identifiers need SIM-/SYN- prefixes; bad=' || l_bad); END IF;
  SELECT COUNT(*) INTO l_bad FROM RESQCITY_APP.DEVICES WHERE NOT REGEXP_LIKE(INSTALLATION_ID, '^(SIM|SYN)-');
  IF l_bad <> 0 THEN RAISE_APPLICATION_ERROR(-20696, 'M2 synthetic seed violation: device identifiers need SIM-/SYN- prefixes; bad=' || l_bad); END IF;
  SELECT COUNT(*) INTO l_bad FROM RESQCITY_APP.RESPONDER_TEAMS WHERE NOT REGEXP_LIKE(TEAM_CODE, '^(SIM|SYN)-');
  IF l_bad <> 0 THEN RAISE_APPLICATION_ERROR(-20697, 'M2 synthetic seed violation: team identifiers need SIM-/SYN- prefixes; bad=' || l_bad); END IF;
  SELECT COUNT(*) INTO l_bad FROM RESQCITY_APP.RESPONDERS WHERE NOT REGEXP_LIKE(RESPONDER_CODE, '^(SIM|SYN)-');
  IF l_bad <> 0 THEN RAISE_APPLICATION_ERROR(-20698, 'M2 synthetic seed violation: responder identifiers need SIM-/SYN- prefixes; bad=' || l_bad); END IF;
  SELECT COUNT(*) INTO l_bad FROM RESQCITY_APP.VEHICLES WHERE NOT REGEXP_LIKE(VEHICLE_CODE, '^(SIM|SYN)-') OR NOT REGEXP_LIKE(PLATE_NUMBER, '^(SIM|SYN)-');
  IF l_bad <> 0 THEN RAISE_APPLICATION_ERROR(-20699, 'M2 synthetic seed violation: vehicle identifiers need SIM-/SYN- prefixes; bad=' || l_bad); END IF;
  SELECT COUNT(*) INTO l_bad FROM RESQCITY_APP.RESOURCES WHERE NOT REGEXP_LIKE(RESOURCE_CODE, '^(SIM|SYN)-');
  IF l_bad <> 0 THEN RAISE_APPLICATION_ERROR(-20700, 'M2 synthetic seed violation: resource identifiers need SIM-/SYN- prefixes; bad=' || l_bad); END IF;
  SELECT COUNT(*) INTO l_bad FROM RESQCITY_APP.INCIDENTS WHERE NOT REGEXP_LIKE(INCIDENT_REFERENCE, '^(SIM|SYN)-');
  IF l_bad <> 0 THEN RAISE_APPLICATION_ERROR(-20701, 'M2 synthetic seed violation: incident identifiers need SIM-/SYN- prefixes; bad=' || l_bad); END IF;
  SELECT COUNT(*) INTO l_bad FROM RESQCITY_APP.SOS_REPORTS WHERE NOT REGEXP_LIKE(SOS_REFERENCE, '^(SIM|SYN)-') OR NOT REGEXP_LIKE(CLIENT_REPORT_ID, '^(SIM|SYN)-');
  IF l_bad <> 0 THEN RAISE_APPLICATION_ERROR(-20702, 'M2 synthetic seed violation: SOS identifiers need SIM-/SYN- prefixes; bad=' || l_bad); END IF;
  SELECT COUNT(*) INTO l_bad FROM RESQCITY_APP.DISPATCHES WHERE NOT REGEXP_LIKE(DISPATCH_REFERENCE, '^(SIM|SYN)-');
  IF l_bad <> 0 THEN RAISE_APPLICATION_ERROR(-20703, 'M2 synthetic seed violation: dispatch identifiers need SIM-/SYN- prefixes; bad=' || l_bad); END IF;
  SELECT COUNT(*) INTO l_bad FROM RESQCITY_APP.RESOURCE_MOVEMENTS WHERE NOT REGEXP_LIKE(MOVEMENT_REFERENCE, '^(SIM|SYN)-');
  IF l_bad <> 0 THEN RAISE_APPLICATION_ERROR(-20704, 'M2 synthetic seed violation: movement identifiers need SIM-/SYN- prefixes; bad=' || l_bad); END IF;
END;
/
PROMPT M2_SYNTHETIC_SEED|PASS
PROMPT M2_SEED_CONTRACT|PASS
EXIT SUCCESS ROLLBACK
