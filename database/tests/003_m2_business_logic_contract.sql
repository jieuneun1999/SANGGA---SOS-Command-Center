-- ResQCity Milestone 2 business-logic contract (TDD RED).
--
-- The package calls below are deliberately real calls, not mocks.  All
-- fixture writes are contained by SAVEPOINT M2TEST_FIXTURE and rolled back
-- before the pass markers.  Run with SQL*Plus as / AS SYSDBA.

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

-- Fail fast before a fixture is opened when the M2 package boundary is absent.
DECLARE
  l_migration_count PLS_INTEGER;
  l_package_count   PLS_INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO l_migration_count
    FROM all_tables
   WHERE owner = 'RESQCITY_APP'
     AND table_name = 'RESQCITY_SCHEMA_MIGRATIONS';
  IF l_migration_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20701,
      'M2 business contract precondition failed: M1 migration ledger is missing'
    );
  END IF;

  SELECT COUNT(*)
    INTO l_migration_count
    FROM RESQCITY_APP.RESQCITY_SCHEMA_MIGRATIONS
   WHERE VERSION = 2;
  IF l_migration_count <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20702,
      'M2 business contract precondition failed: migration version 2 is missing or duplicated; found='
      || l_migration_count
    );
  END IF;

  SELECT COUNT(*)
    INTO l_package_count
    FROM all_objects
   WHERE owner = 'RESQCITY_APP'
     AND object_type = 'PACKAGE'
     AND status = 'VALID'
     AND object_name IN ('PKG_AUDIT', 'PKG_SOS', 'PKG_INCIDENT', 'PKG_RESOURCE', 'PKG_DISPATCH');
  IF l_package_count <> 5 THEN
    RAISE_APPLICATION_ERROR(
      -20703,
      'M2 business contract precondition failed: five VALID business packages are required; found='
      || l_package_count
    );
  END IF;
END;
/

DECLARE
  l_actor_user_id             NUMBER;
  l_device_id                 NUMBER;
  l_barangay_id               NUMBER;
  l_sos_report_id             NUMBER;
  l_retry_sos_report_id       NUMBER;
  l_cancel_sos_report_id      NUMBER;
  l_related_sos_report_id     NUMBER;
  l_dispatch_sos_report_id    NUMBER;
  l_cancel_dispatch_sos_id    NUMBER;
  l_sos_reference              VARCHAR2(128);
  l_retry_sos_reference        VARCHAR2(128);
  l_cancel_sos_reference       VARCHAR2(128);
  l_related_sos_reference      VARCHAR2(128);
  l_dispatch_sos_reference     VARCHAR2(128);
  l_cancel_dispatch_sos_ref    VARCHAR2(128);
  l_incident_id                NUMBER;
  l_dispatch_incident_id       NUMBER;
  l_cancel_dispatch_incident_id NUMBER;
  l_incident_reference         VARCHAR2(128);
  l_dispatch_incident_reference VARCHAR2(128);
  l_cancel_dispatch_incident_ref VARCHAR2(128);
  l_team_id                    NUMBER;
  l_other_team_id              NUMBER;
  l_responder_id               NUMBER;
  l_vehicle_id                 NUMBER;
  l_dispatch_id                NUMBER;
  l_cancel_dispatch_id         NUMBER;
  l_forced_error_dispatch_id   NUMBER;
  l_dispatch_reference         VARCHAR2(128);
  l_cancel_dispatch_reference  VARCHAR2(128);
  l_forced_dispatch_reference  VARCHAR2(128);
  l_source_inventory_id        NUMBER;
  l_destination_inventory_id   NUMBER;
  l_resource_id                NUMBER;
  l_source_on_hand             NUMBER;
  l_destination_on_hand        NUMBER;
  l_source_reserved            NUMBER;
  l_source_available           NUMBER;
  l_total_before_transfer      NUMBER;
  l_total_after_transfer       NUMBER;
  l_allocation_id              NUMBER;
  l_cancel_allocation_id       NUMBER;
  l_count                      PLS_INTEGER;
  l_expected_count             PLS_INTEGER;
  l_rejected                   BOOLEAN;
  l_sos_status                 VARCHAR2(64);
  l_incident_status            VARCHAR2(64);
  l_dispatch_status            VARCHAR2(64);
  l_team_status                VARCHAR2(64);
  l_responder_status           VARCHAR2(64);
  l_vehicle_status             VARCHAR2(64);
  l_reported_at                TIMESTAMP WITH TIME ZONE;
  l_other_team_status          VARCHAR2(64);

  PROCEDURE require_true(p_condition IN BOOLEAN, p_message IN VARCHAR2) IS
  BEGIN
    IF p_condition IS NULL OR NOT p_condition THEN
      RAISE_APPLICATION_ERROR(-20710, 'M2 business contract violation: ' || p_message);
    END IF;
  END require_true;

  PROCEDURE require_rejected(p_rejected IN BOOLEAN, p_message IN VARCHAR2) IS
  BEGIN
    require_true(p_rejected, p_message || ' was accepted');
  END require_rejected;

  PROCEDURE require_status(
    p_table_name IN VARCHAR2,
    p_id         IN NUMBER,
    p_expected   IN VARCHAR2,
    p_label      IN VARCHAR2
  ) IS
    l_actual VARCHAR2(64);
    l_sql    VARCHAR2(32767);
  BEGIN
    l_sql :=
      CASE p_table_name
        WHEN 'SOS_REPORTS' THEN
          'SELECT STATUS_CODE FROM RESQCITY_APP.SOS_REPORTS WHERE SOS_REPORT_ID = :id'
        WHEN 'INCIDENTS' THEN
          'SELECT STATUS_CODE FROM RESQCITY_APP.INCIDENTS WHERE INCIDENT_ID = :id'
        WHEN 'DISPATCHES' THEN
          'SELECT STATUS_CODE FROM RESQCITY_APP.DISPATCHES WHERE DISPATCH_ID = :id'
        ELSE
          NULL
      END;
    IF l_sql IS NULL THEN
      RAISE_APPLICATION_ERROR(-20711, 'M2 business contract test helper received unknown table ' || p_table_name);
    END IF;
    EXECUTE IMMEDIATE l_sql INTO l_actual USING p_id;
    require_true(l_actual = p_expected, p_label || ' expected ' || p_expected || ', found ' || l_actual);
  END require_status;

BEGIN
  SAVEPOINT M2TEST_FIXTURE;

  -- Stable seeded actor/device/barangay keys are prerequisites for every call.
  SELECT MIN(USER_ID)
    INTO l_actor_user_id
    FROM RESQCITY_APP.USERS
   WHERE ROLE_CODE IN ('ADMIN', 'OPERATOR', 'RESOURCE_MANAGER')
     AND STATUS_CODE = 'ACTIVE'
     AND REGEXP_LIKE(USERNAME, '^(SIM|SYN)-');
  SELECT MIN(DEVICE_ID)
    INTO l_device_id
    FROM RESQCITY_APP.DEVICES
   WHERE STATUS_CODE = 'ACTIVE'
     AND REGEXP_LIKE(INSTALLATION_ID, '^(SIM|SYN)-');
  SELECT MIN(BARANGAY_ID)
    INTO l_barangay_id
    FROM RESQCITY_APP.BARANGAYS
   WHERE REGEXP_LIKE(PSGC_10_CODE, '^[0-9]{10}$');
  require_true(l_actor_user_id IS NOT NULL, 'a seeded active synthetic operator is required');
  require_true(l_device_id IS NOT NULL, 'a seeded active synthetic device is required');
  require_true(l_barangay_id IS NOT NULL, 'a seeded barangay is required');

  -- PKG_AUDIT.LOG_EVENT: normal events are in the caller transaction.
  RESQCITY_APP.PKG_AUDIT.LOG_EVENT(
    p_entity_type     => 'M2TEST',
    p_entity_id       => l_actor_user_id,
    p_action_type     => 'CONTRACT_AUDIT',
    p_actor_user_id   => l_actor_user_id,
    p_correlation_id  => 'M2TEST-AUDIT-001',
    p_old_values_json => TO_CLOB('{}'),
    p_new_values_json => TO_CLOB('{"fixture":true}'),
    p_metadata_json   => TO_CLOB('{"contract":"M2TEST"}')
  );
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.AUDIT_LOG
   WHERE ENTITY_TYPE = 'M2TEST'
     AND ENTITY_ID = l_actor_user_id
     AND CORRELATION_ID = 'M2TEST-AUDIT-001';
  require_true(l_count = 1, 'PKG_AUDIT.LOG_EVENT must write one correlation-bound audit event');

  l_reported_at := TO_TIMESTAMP_TZ(
    '2026-09-02 01:00:00 +08:00',
    'YYYY-MM-DD HH24:MI:SS TZH:TZM'
  );

  -- PKG_SOS.CREATE_REPORT: creation and an idempotent retry return one row.
  RESQCITY_APP.PKG_SOS.CREATE_REPORT(
    p_client_report_id       => 'M2TEST-SOS-001',
    p_device_id              => l_device_id,
    p_emergency_type         => 'TRAPPED',
    p_people_count           => 3,
    p_description            => TO_CLOB('M2TEST trapped household fixture'),
    p_reported_at            => l_reported_at,
    p_latitude               => 14.676000,
    p_longitude              => 121.043700,
    p_gps_accuracy_meters    => 8.50,
    p_connectivity_code      => 'ONLINE',
    p_transport_code         => 'HTTPS',
    p_barangay_id            => l_barangay_id,
    p_actor_user_id          => l_actor_user_id,
    p_correlation_id         => 'M2TEST-SOS-001',
    p_sos_report_id          => l_sos_report_id,
    p_sos_reference          => l_sos_reference
  );
  require_true(l_sos_report_id IS NOT NULL, 'PKG_SOS.CREATE_REPORT must return a report id');
  require_true(l_sos_reference IS NOT NULL, 'PKG_SOS.CREATE_REPORT must return a server reference');
  require_status('SOS_REPORTS', l_sos_report_id, 'RECEIVED', 'new SOS report');

  RESQCITY_APP.PKG_SOS.CREATE_REPORT(
    p_client_report_id       => 'M2TEST-SOS-001',
    p_device_id              => l_device_id,
    p_emergency_type         => 'TRAPPED',
    p_people_count           => 3,
    p_description            => TO_CLOB('M2TEST trapped household retry'),
    p_reported_at            => l_reported_at,
    p_latitude               => 14.676000,
    p_longitude              => 121.043700,
    p_gps_accuracy_meters    => 8.50,
    p_connectivity_code      => 'ONLINE',
    p_transport_code         => 'HTTPS',
    p_barangay_id            => l_barangay_id,
    p_actor_user_id          => l_actor_user_id,
    p_correlation_id         => 'M2TEST-SOS-RETRY-001',
    p_sos_report_id          => l_retry_sos_report_id,
    p_sos_reference          => l_retry_sos_reference
  );
  require_true(l_retry_sos_report_id = l_sos_report_id, 'same CLIENT_REPORT_ID must return the original SOS id');
  require_true(l_retry_sos_reference = l_sos_reference, 'same CLIENT_REPORT_ID must return the original SOS reference');
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.SOS_REPORTS
   WHERE CLIENT_REPORT_ID = 'M2TEST-SOS-001';
  require_true(l_count = 1, 'idempotent SOS retry must not create a duplicate row');
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.AUDIT_LOG
   WHERE ENTITY_ID = l_sos_report_id
     AND CORRELATION_ID IN ('M2TEST-SOS-001', 'M2TEST-SOS-RETRY-001');
  require_true(l_count >= 1, 'successful SOS creation must write an audit event');

  RESQCITY_APP.PKG_SOS.MARK_VERIFIED(
    p_sos_report_id  => l_sos_report_id,
    p_actor_user_id  => l_actor_user_id,
    p_correlation_id => 'M2TEST-SOS-VERIFY-001'
  );
  require_status('SOS_REPORTS', l_sos_report_id, 'VERIFIED', 'verified SOS report');

  -- Invalid SOS values must reject before creating a report or audit row.
  l_rejected := FALSE;
  l_retry_sos_report_id := NULL;
  BEGIN
    RESQCITY_APP.PKG_SOS.CREATE_REPORT(
      p_client_report_id       => 'M2TEST-SOS-BAD-EMERGENCY',
      p_device_id              => l_device_id,
      p_emergency_type         => 'M2TEST_NOT_A_TYPE',
      p_people_count           => 1,
      p_description            => TO_CLOB('invalid emergency fixture'),
      p_reported_at            => l_reported_at,
      p_latitude               => 14.676000,
      p_longitude              => 121.043700,
      p_gps_accuracy_meters    => 8.50,
      p_connectivity_code      => 'ONLINE',
      p_transport_code         => 'HTTPS',
      p_barangay_id            => l_barangay_id,
      p_actor_user_id          => l_actor_user_id,
      p_correlation_id         => 'M2TEST-SOS-BAD-EMERGENCY',
      p_sos_report_id          => l_retry_sos_report_id,
      p_sos_reference          => l_retry_sos_reference
    );
  EXCEPTION
    WHEN OTHERS THEN l_rejected := TRUE;
  END;
  require_rejected(l_rejected OR l_retry_sos_report_id IS NULL, 'invalid emergency type');

  l_rejected := FALSE;
  l_retry_sos_report_id := NULL;
  BEGIN
    RESQCITY_APP.PKG_SOS.CREATE_REPORT(
      p_client_report_id       => 'M2TEST-SOS-BAD-PEOPLE',
      p_device_id              => l_device_id,
      p_emergency_type         => 'FLOOD',
      p_people_count           => 0,
      p_description            => TO_CLOB('invalid people fixture'),
      p_reported_at            => l_reported_at,
      p_latitude               => 14.676000,
      p_longitude              => 121.043700,
      p_gps_accuracy_meters    => 8.50,
      p_connectivity_code      => 'ONLINE',
      p_transport_code         => 'HTTPS',
      p_barangay_id            => l_barangay_id,
      p_actor_user_id          => l_actor_user_id,
      p_correlation_id         => 'M2TEST-SOS-BAD-PEOPLE',
      p_sos_report_id          => l_retry_sos_report_id,
      p_sos_reference          => l_retry_sos_reference
    );
  EXCEPTION
    WHEN OTHERS THEN l_rejected := TRUE;
  END;
  require_rejected(l_rejected OR l_retry_sos_report_id IS NULL, 'people count below one');

  l_rejected := FALSE;
  l_retry_sos_report_id := NULL;
  BEGIN
    RESQCITY_APP.PKG_SOS.CREATE_REPORT(
      p_client_report_id       => 'M2TEST-SOS-BAD-LAT',
      p_device_id              => l_device_id,
      p_emergency_type         => 'FLOOD',
      p_people_count           => 1,
      p_description            => TO_CLOB('invalid latitude fixture'),
      p_reported_at            => l_reported_at,
      p_latitude               => 91,
      p_longitude              => 121.043700,
      p_gps_accuracy_meters    => 8.50,
      p_connectivity_code      => 'ONLINE',
      p_transport_code         => 'HTTPS',
      p_barangay_id            => l_barangay_id,
      p_actor_user_id          => l_actor_user_id,
      p_correlation_id         => 'M2TEST-SOS-BAD-LAT',
      p_sos_report_id          => l_retry_sos_report_id,
      p_sos_reference          => l_retry_sos_reference
    );
  EXCEPTION
    WHEN OTHERS THEN l_rejected := TRUE;
  END;
  require_rejected(l_rejected OR l_retry_sos_report_id IS NULL, 'latitude outside -90..90');

  l_rejected := FALSE;
  l_retry_sos_report_id := NULL;
  BEGIN
    RESQCITY_APP.PKG_SOS.CREATE_REPORT(
      p_client_report_id       => 'M2TEST-SOS-BAD-LON',
      p_device_id              => l_device_id,
      p_emergency_type         => 'FLOOD',
      p_people_count           => 1,
      p_description            => TO_CLOB('invalid longitude fixture'),
      p_reported_at            => l_reported_at,
      p_latitude               => 14.676000,
      p_longitude              => 181,
      p_gps_accuracy_meters    => 8.50,
      p_connectivity_code      => 'ONLINE',
      p_transport_code         => 'HTTPS',
      p_barangay_id            => l_barangay_id,
      p_actor_user_id          => l_actor_user_id,
      p_correlation_id         => 'M2TEST-SOS-BAD-LON',
      p_sos_report_id          => l_retry_sos_report_id,
      p_sos_reference          => l_retry_sos_reference
    );
  EXCEPTION
    WHEN OTHERS THEN l_rejected := TRUE;
  END;
  require_rejected(l_rejected OR l_retry_sos_report_id IS NULL, 'longitude outside -180..180');

  l_rejected := FALSE;
  l_retry_sos_report_id := NULL;
  BEGIN
    RESQCITY_APP.PKG_SOS.CREATE_REPORT(
      p_client_report_id       => 'M2TEST-SOS-BAD-GPS',
      p_device_id              => l_device_id,
      p_emergency_type         => 'FLOOD',
      p_people_count           => 1,
      p_description            => TO_CLOB('invalid GPS accuracy fixture'),
      p_reported_at            => l_reported_at,
      p_latitude               => 14.676000,
      p_longitude              => 121.043700,
      p_gps_accuracy_meters    => -1,
      p_connectivity_code      => 'ONLINE',
      p_transport_code         => 'HTTPS',
      p_barangay_id            => l_barangay_id,
      p_actor_user_id          => l_actor_user_id,
      p_correlation_id         => 'M2TEST-SOS-BAD-GPS',
      p_sos_report_id          => l_retry_sos_report_id,
      p_sos_reference          => l_retry_sos_reference
    );
  EXCEPTION
    WHEN OTHERS THEN l_rejected := TRUE;
  END;
  require_rejected(l_rejected OR l_retry_sos_report_id IS NULL, 'negative GPS accuracy');

  -- CANCEL_REPORT is a separate valid report lifecycle call.
  RESQCITY_APP.PKG_SOS.CREATE_REPORT(
    p_client_report_id       => 'M2TEST-SOS-CANCEL-001',
    p_device_id              => l_device_id,
    p_emergency_type         => 'OTHER',
    p_people_count           => 1,
    p_description            => TO_CLOB('M2TEST cancellation fixture'),
    p_reported_at            => l_reported_at,
    p_latitude               => 14.676100,
    p_longitude              => 121.043800,
    p_gps_accuracy_meters    => 9,
    p_connectivity_code      => 'DEGRADED',
    p_transport_code         => 'RELAY',
    p_barangay_id            => l_barangay_id,
    p_actor_user_id          => l_actor_user_id,
    p_correlation_id         => 'M2TEST-SOS-CANCEL-001',
    p_sos_report_id          => l_cancel_sos_report_id,
    p_sos_reference          => l_cancel_sos_reference
  );
  RESQCITY_APP.PKG_SOS.CANCEL_REPORT(
    p_sos_report_id  => l_cancel_sos_report_id,
    p_reason         => 'M2TEST cancellation reason',
    p_actor_user_id  => l_actor_user_id,
    p_correlation_id => 'M2TEST-SOS-CANCEL-001'
  );
  require_status('SOS_REPORTS', l_cancel_sos_report_id, 'CANCELLED', 'cancelled SOS report');

  -- Create a related report for incident-linking and duplicate-link checks.
  RESQCITY_APP.PKG_SOS.CREATE_REPORT(
    p_client_report_id       => 'M2TEST-SOS-RELATED-001',
    p_device_id              => l_device_id,
    p_emergency_type         => 'TRAPPED',
    p_people_count           => 2,
    p_description            => TO_CLOB('M2TEST related report fixture'),
    p_reported_at            => l_reported_at,
    p_latitude               => 14.676100,
    p_longitude              => 121.043800,
    p_gps_accuracy_meters    => 10,
    p_connectivity_code      => 'ONLINE',
    p_transport_code         => 'HTTPS',
    p_barangay_id            => l_barangay_id,
    p_actor_user_id          => l_actor_user_id,
    p_correlation_id         => 'M2TEST-SOS-RELATED-001',
    p_sos_report_id          => l_related_sos_report_id,
    p_sos_reference          => l_related_sos_reference
  );
  RESQCITY_APP.PKG_SOS.MARK_VERIFIED(
    p_sos_report_id  => l_related_sos_report_id,
    p_actor_user_id  => l_actor_user_id,
    p_correlation_id => 'M2TEST-SOS-RELATED-VERIFY'
  );

  -- PKG_INCIDENT.CREATE_FROM_REPORT creates an OPEN incident and PRIMARY link.
  RESQCITY_APP.PKG_INCIDENT.CREATE_FROM_REPORT(
    p_sos_report_id      => l_sos_report_id,
    p_title              => 'M2TEST incident lifecycle',
    p_summary            => TO_CLOB('M2TEST incident lifecycle fixture'),
    p_priority_code      => 'HIGH',
    p_actor_user_id      => l_actor_user_id,
    p_correlation_id     => 'M2TEST-INCIDENT-001',
    p_incident_id        => l_incident_id,
    p_incident_reference => l_incident_reference
  );
  require_true(l_incident_id IS NOT NULL, 'incident creation must return an id');
  require_true(l_incident_reference IS NOT NULL, 'incident creation must return a reference');
  require_status('INCIDENTS', l_incident_id, 'OPEN', 'new incident');
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.INCIDENT_REPORT_LINKS
   WHERE INCIDENT_ID = l_incident_id
     AND SOS_REPORT_ID = l_sos_report_id
     AND LINK_TYPE = 'PRIMARY';
  require_true(l_count = 1, 'incident creation must create a PRIMARY report link');
  require_status('SOS_REPORTS', l_sos_report_id, 'LINKED', 'incident source report');
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.INCIDENT_STATUS_HISTORY
   WHERE INCIDENT_ID = l_incident_id
     AND STATUS_CODE = 'OPEN'
     AND PRIOR_STATUS_CODE IS NULL;
  require_true(l_count = 1, 'incident creation must append initial OPEN history');

  RESQCITY_APP.PKG_INCIDENT.LINK_REPORT(
    p_incident_id      => l_incident_id,
    p_sos_report_id    => l_related_sos_report_id,
    p_link_type        => 'RELATED',
    p_actor_user_id    => l_actor_user_id,
    p_correlation_id   => 'M2TEST-INCIDENT-LINK-001'
  );
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.INCIDENT_REPORT_LINKS
   WHERE INCIDENT_ID = l_incident_id
     AND SOS_REPORT_ID = l_related_sos_report_id
     AND LINK_TYPE = 'RELATED';
  require_true(l_count = 1, 'LINK_REPORT must create a RELATED link');
  require_status('SOS_REPORTS', l_related_sos_report_id, 'LINKED', 'related report');

  l_rejected := FALSE;
  BEGIN
    RESQCITY_APP.PKG_INCIDENT.LINK_REPORT(
      p_incident_id      => l_incident_id,
      p_sos_report_id    => l_related_sos_report_id,
      p_link_type        => 'RELATED',
      p_actor_user_id    => l_actor_user_id,
      p_correlation_id   => 'M2TEST-INCIDENT-LINK-DUP'
    );
  EXCEPTION
    WHEN OTHERS THEN l_rejected := TRUE;
  END;
  require_rejected(l_rejected, 'duplicate composite incident/report link');

  RESQCITY_APP.PKG_INCIDENT.SET_PRIORITY(
    p_incident_id      => l_incident_id,
    p_priority_code    => 'CRITICAL',
    p_actor_user_id    => l_actor_user_id,
    p_correlation_id   => 'M2TEST-INCIDENT-PRIORITY-001'
  );
  SELECT PRIORITY_CODE INTO l_sos_status FROM RESQCITY_APP.INCIDENTS WHERE INCIDENT_ID = l_incident_id;
  require_true(l_sos_status = 'CRITICAL', 'SET_PRIORITY must update incident priority');

  -- OPEN -> CLOSED is rejected; the controlled forward path is accepted.
  l_rejected := FALSE;
  BEGIN
    RESQCITY_APP.PKG_INCIDENT.TRANSITION_STATUS(
      p_incident_id      => l_incident_id,
      p_new_status_code  => 'CLOSED',
      p_change_reason    => 'M2TEST invalid direct closure',
      p_actor_user_id    => l_actor_user_id,
      p_correlation_id   => 'M2TEST-INCIDENT-BAD-CLOSE'
    );
  EXCEPTION
    WHEN OTHERS THEN l_rejected := TRUE;
  END;
  require_rejected(l_rejected, 'OPEN to CLOSED transition');
  require_status('INCIDENTS', l_incident_id, 'OPEN', 'incident after rejected direct closure');

  RESQCITY_APP.PKG_INCIDENT.TRANSITION_STATUS(
    p_incident_id      => l_incident_id,
    p_new_status_code  => 'ACKNOWLEDGED',
    p_change_reason    => 'M2TEST acknowledge',
    p_actor_user_id    => l_actor_user_id,
    p_correlation_id   => 'M2TEST-INCIDENT-ACK'
  );
  RESQCITY_APP.PKG_INCIDENT.TRANSITION_STATUS(
    p_incident_id      => l_incident_id,
    p_new_status_code  => 'IN_PROGRESS',
    p_change_reason    => 'M2TEST response started',
    p_actor_user_id    => l_actor_user_id,
    p_correlation_id   => 'M2TEST-INCIDENT-PROGRESS'
  );
  RESQCITY_APP.PKG_INCIDENT.TRANSITION_STATUS(
    p_incident_id      => l_incident_id,
    p_new_status_code  => 'RESOLVED',
    p_change_reason    => 'M2TEST response resolved',
    p_actor_user_id    => l_actor_user_id,
    p_correlation_id   => 'M2TEST-INCIDENT-RESOLVED'
  );
  RESQCITY_APP.PKG_INCIDENT.TRANSITION_STATUS(
    p_incident_id      => l_incident_id,
    p_new_status_code  => 'CLOSED',
    p_change_reason    => 'M2TEST closure',
    p_actor_user_id    => l_actor_user_id,
    p_correlation_id   => 'M2TEST-INCIDENT-CLOSED'
  );
  require_status('INCIDENTS', l_incident_id, 'CLOSED', 'closed lifecycle incident');
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.INCIDENT_STATUS_HISTORY
   WHERE INCIDENT_ID = l_incident_id
     AND STATUS_CODE IN ('OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');
  require_true(l_count >= 5, 'every successful incident transition must append history');
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.AUDIT_LOG
   WHERE ENTITY_ID = l_incident_id
     AND CORRELATION_ID LIKE 'M2TEST-INCIDENT-%';
  require_true(l_count >= 5, 'incident creation/link/transition operations must audit');

  l_rejected := FALSE;
  BEGIN
    RESQCITY_APP.PKG_INCIDENT.TRANSITION_STATUS(
      p_incident_id      => l_incident_id,
      p_new_status_code  => 'OPEN',
      p_change_reason    => 'M2TEST invalid reopen',
      p_actor_user_id    => l_actor_user_id,
      p_correlation_id   => 'M2TEST-INCIDENT-BAD-REOPEN'
    );
  EXCEPTION
    WHEN OTHERS THEN l_rejected := TRUE;
  END;
  require_rejected(l_rejected, 'CLOSED to OPEN transition');
  require_status('INCIDENTS', l_incident_id, 'CLOSED', 'incident after rejected reopen');

  -- A separate open incident supplies a stable dispatch target.
  RESQCITY_APP.PKG_SOS.CREATE_REPORT(
    p_client_report_id       => 'M2TEST-SOS-DISPATCH-001',
    p_device_id              => l_device_id,
    p_emergency_type         => 'FLOOD',
    p_people_count           => 4,
    p_description            => TO_CLOB('M2TEST dispatch incident source'),
    p_reported_at            => l_reported_at,
    p_latitude               => 14.677000,
    p_longitude              => 121.044000,
    p_gps_accuracy_meters    => 12,
    p_connectivity_code      => 'ONLINE',
    p_transport_code         => 'HTTPS',
    p_barangay_id            => l_barangay_id,
    p_actor_user_id          => l_actor_user_id,
    p_correlation_id         => 'M2TEST-SOS-DISPATCH-001',
    p_sos_report_id          => l_dispatch_sos_report_id,
    p_sos_reference          => l_dispatch_sos_reference
  );
  RESQCITY_APP.PKG_SOS.MARK_VERIFIED(
    p_sos_report_id  => l_dispatch_sos_report_id,
    p_actor_user_id  => l_actor_user_id,
    p_correlation_id => 'M2TEST-SOS-DISPATCH-VERIFY'
  );
  RESQCITY_APP.PKG_INCIDENT.CREATE_FROM_REPORT(
    p_sos_report_id      => l_dispatch_sos_report_id,
    p_title              => 'M2TEST dispatch incident',
    p_summary            => TO_CLOB('M2TEST dispatch target fixture'),
    p_priority_code      => 'HIGH',
    p_actor_user_id      => l_actor_user_id,
    p_correlation_id     => 'M2TEST-DISPATCH-INCIDENT-001',
    p_incident_id        => l_dispatch_incident_id,
    p_incident_reference => l_dispatch_incident_reference
  );

  -- Pick a seeded active team with a responder and vehicle that are both free.
  SELECT team_id, responder_id, vehicle_id
    INTO l_team_id, l_responder_id, l_vehicle_id
    FROM (
      SELECT t.TEAM_ID AS team_id,
             r.RESPONDER_ID AS responder_id,
             v.VEHICLE_ID AS vehicle_id
        FROM RESQCITY_APP.RESPONDER_TEAMS t
        JOIN RESQCITY_APP.RESPONDERS r ON r.TEAM_ID = t.TEAM_ID
        JOIN RESQCITY_APP.VEHICLES v ON v.TEAM_ID = t.TEAM_ID
       WHERE t.STATUS_CODE = 'ACTIVE'
         AND r.STATUS_CODE = 'AVAILABLE'
         AND v.STATUS_CODE = 'AVAILABLE'
         AND REGEXP_LIKE(t.TEAM_CODE, '^(SIM|SYN)-')
         AND REGEXP_LIKE(r.RESPONDER_CODE, '^(SIM|SYN)-')
         AND REGEXP_LIKE(v.VEHICLE_CODE, '^(SIM|SYN)-')
       ORDER BY t.TEAM_ID, r.RESPONDER_ID, v.VEHICLE_ID
    )
   WHERE ROWNUM = 1;
  SELECT MIN(TEAM_ID)
    INTO l_other_team_id
    FROM RESQCITY_APP.RESPONDER_TEAMS
   WHERE TEAM_ID <> l_team_id
     AND STATUS_CODE = 'ACTIVE'
     AND REGEXP_LIKE(TEAM_CODE, '^(SIM|SYN)-');
  require_true(l_team_id IS NOT NULL AND l_responder_id IS NOT NULL AND l_vehicle_id IS NOT NULL,
               'a seeded active team/responder/vehicle tuple is required');
  require_true(l_other_team_id IS NOT NULL, 'a second seeded team is required for mismatch testing');

  -- PKG_DISPATCH.CREATE_RECOMMENDATION creates a RECOMMENDED row.
  RESQCITY_APP.PKG_DISPATCH.CREATE_RECOMMENDATION(
    p_incident_id        => l_dispatch_incident_id,
    p_team_id            => l_team_id,
    p_responder_id       => l_responder_id,
    p_vehicle_id         => l_vehicle_id,
    p_actor_user_id      => l_actor_user_id,
    p_correlation_id     => 'M2TEST-DISPATCH-001',
    p_dispatch_id        => l_dispatch_id,
    p_dispatch_reference => l_dispatch_reference
  );
  require_status('DISPATCHES', l_dispatch_id, 'RECOMMENDED', 'new dispatch recommendation');

  -- Resource fixture rows use seeded holders and a matching resource.
  SELECT inventory_id, resource_id, quantity_on_hand, quantity_reserved
    INTO l_source_inventory_id, l_resource_id, l_source_on_hand, l_source_reserved
    FROM (
      SELECT ri.INVENTORY_ID AS inventory_id,
             ri.RESOURCE_ID AS resource_id,
             ri.QUANTITY_ON_HAND AS quantity_on_hand,
             ri.QUANTITY_RESERVED AS quantity_reserved
        FROM RESQCITY_APP.RESOURCE_INVENTORY ri
        JOIN RESQCITY_APP.RESOURCES r ON r.RESOURCE_ID = ri.RESOURCE_ID
       WHERE ri.QUANTITY_ON_HAND - ri.QUANTITY_RESERVED >= 20
         AND REGEXP_LIKE(r.RESOURCE_CODE, '^(SIM|SYN)-')
       ORDER BY ri.QUANTITY_ON_HAND - ri.QUANTITY_RESERVED DESC, ri.INVENTORY_ID
    )
   WHERE ROWNUM = 1;
  SELECT inventory_id, quantity_on_hand
    INTO l_destination_inventory_id, l_destination_on_hand
    FROM (
      SELECT ri.INVENTORY_ID AS inventory_id,
             ri.QUANTITY_ON_HAND AS quantity_on_hand
        FROM RESQCITY_APP.RESOURCE_INVENTORY ri
        JOIN RESQCITY_APP.RESOURCES r ON r.RESOURCE_ID = ri.RESOURCE_ID
       WHERE ri.RESOURCE_ID = l_resource_id
         AND ri.INVENTORY_ID <> l_source_inventory_id
         AND ri.QUANTITY_ON_HAND - ri.QUANTITY_RESERVED >= 5
         AND REGEXP_LIKE(r.RESOURCE_CODE, '^(SIM|SYN)-')
       ORDER BY ri.QUANTITY_ON_HAND - ri.QUANTITY_RESERVED DESC, ri.INVENTORY_ID
    )
   WHERE ROWNUM = 1;
  require_true(l_source_inventory_id IS NOT NULL AND l_destination_inventory_id IS NOT NULL,
               'two seeded holders of one synthetic resource are required');

  -- RECEIVE_STOCK writes stock, movement, and audit in the caller transaction.
  RESQCITY_APP.PKG_RESOURCE.RECEIVE_STOCK(
    p_inventory_id        => l_source_inventory_id,
    p_quantity            => 5,
    p_movement_reference  => 'M2TEST-MOV-RECEIVE-001',
    p_actor_user_id       => l_actor_user_id,
    p_correlation_id      => 'M2TEST-RESOURCE-RECEIVE'
  );
  SELECT QUANTITY_ON_HAND
    INTO l_source_available
    FROM RESQCITY_APP.RESOURCE_INVENTORY
   WHERE INVENTORY_ID = l_source_inventory_id;
  require_true(l_source_available = l_source_on_hand + 5, 'RECEIVE_STOCK must increase on-hand stock');
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.RESOURCE_MOVEMENTS
   WHERE MOVEMENT_REFERENCE = 'M2TEST-MOV-RECEIVE-001';
  require_true(l_count = 1, 'RECEIVE_STOCK must write a movement ledger row');

  RESQCITY_APP.PKG_RESOURCE.ISSUE_STOCK(
    p_inventory_id        => l_source_inventory_id,
    p_quantity            => 2,
    p_movement_reference  => 'M2TEST-MOV-ISSUE-001',
    p_actor_user_id       => l_actor_user_id,
    p_correlation_id      => 'M2TEST-RESOURCE-ISSUE'
  );
  SELECT QUANTITY_ON_HAND
    INTO l_source_available
    FROM RESQCITY_APP.RESOURCE_INVENTORY
   WHERE INVENTORY_ID = l_source_inventory_id;
  require_true(l_source_available = l_source_on_hand + 3, 'ISSUE_STOCK must reduce on-hand stock');

  SELECT QUANTITY_ON_HAND - QUANTITY_RESERVED
    INTO l_source_available
    FROM RESQCITY_APP.RESOURCE_INVENTORY
   WHERE INVENTORY_ID = l_source_inventory_id;
  l_rejected := FALSE;
  BEGIN
    RESQCITY_APP.PKG_RESOURCE.ISSUE_STOCK(
      p_inventory_id        => l_source_inventory_id,
      p_quantity            => l_source_available + 1,
      p_movement_reference  => 'M2TEST-MOV-OVERISSUE-001',
      p_actor_user_id       => l_actor_user_id,
      p_correlation_id      => 'M2TEST-RESOURCE-OVERISSUE'
    );
  EXCEPTION
    WHEN OTHERS THEN l_rejected := TRUE;
  END;
  require_rejected(l_rejected, 'ISSUE_STOCK beyond available quantity');

  SELECT QUANTITY_ON_HAND + QUANTITY_RESERVED
    INTO l_total_before_transfer
    FROM RESQCITY_APP.RESOURCE_INVENTORY
   WHERE INVENTORY_ID = l_source_inventory_id;
  SELECT QUANTITY_ON_HAND + QUANTITY_RESERVED
    INTO l_destination_on_hand
    FROM RESQCITY_APP.RESOURCE_INVENTORY
   WHERE INVENTORY_ID = l_destination_inventory_id;
  l_total_before_transfer := l_total_before_transfer + l_destination_on_hand;
  RESQCITY_APP.PKG_RESOURCE.TRANSFER_STOCK(
    p_source_inventory_id      => l_source_inventory_id,
    p_destination_inventory_id => l_destination_inventory_id,
    p_quantity                 => 3,
    p_transfer_reference       => 'M2TEST-MOV-TRANSFER-001',
    p_actor_user_id            => l_actor_user_id,
    p_correlation_id           => 'M2TEST-RESOURCE-TRANSFER'
  );
  SELECT SUM(QUANTITY_ON_HAND + QUANTITY_RESERVED)
    INTO l_total_after_transfer
    FROM RESQCITY_APP.RESOURCE_INVENTORY
   WHERE INVENTORY_ID IN (l_source_inventory_id, l_destination_inventory_id);
  require_true(l_total_after_transfer = l_total_before_transfer, 'TRANSFER_STOCK must conserve holder quantity');
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.RESOURCE_MOVEMENTS
   WHERE MOVEMENT_REFERENCE LIKE 'M2TEST-MOV-TRANSFER-001%';
  require_true(l_count >= 2, 'TRANSFER_STOCK must write outbound and inbound movement rows');

  -- Approval branches are isolated to a post-recommendation savepoint so each
  -- unavailable/mismatch fixture is restored before the next branch.
  SAVEPOINT M2TEST_APPROVAL_BASE;

  UPDATE RESQCITY_APP.RESPONDER_TEAMS
     SET STATUS_CODE = 'UNAVAILABLE'
   WHERE TEAM_ID = l_team_id;
  l_rejected := FALSE;
  BEGIN
    RESQCITY_APP.PKG_DISPATCH.APPROVE_DISPATCH(
      p_dispatch_id    => l_dispatch_id,
      p_actor_user_id  => l_actor_user_id,
      p_correlation_id => 'M2TEST-DISPATCH-BAD-TEAM'
    );
  EXCEPTION
    WHEN OTHERS THEN l_rejected := TRUE;
  END;
  require_rejected(l_rejected, 'approval with unavailable team');
  require_status('DISPATCHES', l_dispatch_id, 'RECOMMENDED', 'dispatch after unavailable-team rejection');
  ROLLBACK TO M2TEST_APPROVAL_BASE;

  UPDATE RESQCITY_APP.RESPONDERS
     SET STATUS_CODE = 'OFF_DUTY'
   WHERE RESPONDER_ID = l_responder_id;
  l_rejected := FALSE;
  BEGIN
    RESQCITY_APP.PKG_DISPATCH.APPROVE_DISPATCH(
      p_dispatch_id    => l_dispatch_id,
      p_actor_user_id  => l_actor_user_id,
      p_correlation_id => 'M2TEST-DISPATCH-BAD-RESPONDER'
    );
  EXCEPTION
    WHEN OTHERS THEN l_rejected := TRUE;
  END;
  require_rejected(l_rejected, 'approval with unavailable responder');
  require_status('DISPATCHES', l_dispatch_id, 'RECOMMENDED', 'dispatch after unavailable-responder rejection');
  ROLLBACK TO M2TEST_APPROVAL_BASE;

  UPDATE RESQCITY_APP.VEHICLES
     SET STATUS_CODE = 'MAINTENANCE'
   WHERE VEHICLE_ID = l_vehicle_id;
  l_rejected := FALSE;
  BEGIN
    RESQCITY_APP.PKG_DISPATCH.APPROVE_DISPATCH(
      p_dispatch_id    => l_dispatch_id,
      p_actor_user_id  => l_actor_user_id,
      p_correlation_id => 'M2TEST-DISPATCH-BAD-VEHICLE'
    );
  EXCEPTION
    WHEN OTHERS THEN l_rejected := TRUE;
  END;
  require_rejected(l_rejected, 'approval with unavailable vehicle');
  require_status('DISPATCHES', l_dispatch_id, 'RECOMMENDED', 'dispatch after unavailable-vehicle rejection');
  ROLLBACK TO M2TEST_APPROVAL_BASE;

  UPDATE RESQCITY_APP.RESPONDERS
     SET TEAM_ID = l_other_team_id
   WHERE RESPONDER_ID = l_responder_id;
  l_rejected := FALSE;
  BEGIN
    RESQCITY_APP.PKG_DISPATCH.APPROVE_DISPATCH(
      p_dispatch_id    => l_dispatch_id,
      p_actor_user_id  => l_actor_user_id,
      p_correlation_id => 'M2TEST-DISPATCH-BAD-MISMATCH'
    );
  EXCEPTION
    WHEN OTHERS THEN l_rejected := TRUE;
  END;
  require_rejected(l_rejected, 'approval with responder/team mismatch');
  require_status('DISPATCHES', l_dispatch_id, 'RECOMMENDED', 'dispatch after team mismatch rejection');
  ROLLBACK TO M2TEST_APPROVAL_BASE;

  -- Reservation cannot exceed available stock and a valid reservation can be
  -- partially issued then released.
  SELECT QUANTITY_ON_HAND - QUANTITY_RESERVED
    INTO l_source_available
    FROM RESQCITY_APP.RESOURCE_INVENTORY
   WHERE INVENTORY_ID = l_source_inventory_id;
  RESQCITY_APP.PKG_RESOURCE.RESERVE_FOR_DISPATCH(
    p_dispatch_id      => l_dispatch_id,
    p_inventory_id     => l_source_inventory_id,
    p_quantity         => 2,
    p_actor_user_id    => l_actor_user_id,
    p_correlation_id   => 'M2TEST-RESOURCE-RESERVE',
    p_allocation_id    => l_allocation_id
  );
  require_true(l_allocation_id IS NOT NULL, 'RESERVE_FOR_DISPATCH must return an allocation id');
  l_rejected := FALSE;
  BEGIN
    RESQCITY_APP.PKG_RESOURCE.RESERVE_FOR_DISPATCH(
      p_dispatch_id      => l_dispatch_id,
      p_inventory_id     => l_destination_inventory_id,
      p_quantity         => 999999,
      p_actor_user_id    => l_actor_user_id,
      p_correlation_id   => 'M2TEST-RESOURCE-OVERRESERVE',
      p_allocation_id    => l_cancel_allocation_id
    );
  EXCEPTION
    WHEN OTHERS THEN l_rejected := TRUE;
  END;
  require_rejected(l_rejected, 'reservation beyond available stock');

  RESQCITY_APP.PKG_RESOURCE.ISSUE_RESERVED(
    p_allocation_id  => l_allocation_id,
    p_quantity       => 1,
    p_actor_user_id  => l_actor_user_id,
    p_correlation_id => 'M2TEST-RESOURCE-ISSUE-RESERVED'
  );
  RESQCITY_APP.PKG_RESOURCE.RELEASE_RESERVATION(
    p_allocation_id  => l_allocation_id,
    p_actor_user_id  => l_actor_user_id,
    p_correlation_id => 'M2TEST-RESOURCE-RELEASE'
  );
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.DISPATCH_RESOURCE_ALLOCATIONS
   WHERE ALLOCATION_ID = l_allocation_id
     AND STATUS_CODE = 'RELEASED'
     AND QUANTITY_ISSUED = 1;
  require_true(l_count = 1, 'released allocation must retain issued quantity and release the remainder');
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.AUDIT_LOG
   WHERE CORRELATION_ID LIKE 'M2TEST-RESOURCE-%';
  require_true(l_count >= 4, 'resource stock-changing operations must audit');

  -- Successful approval atomically updates dispatch, all assets, incident,
  -- history, and audit records.
  RESQCITY_APP.PKG_DISPATCH.APPROVE_DISPATCH(
    p_dispatch_id    => l_dispatch_id,
    p_actor_user_id  => l_actor_user_id,
    p_correlation_id => 'M2TEST-DISPATCH-APPROVE'
  );
  require_status('DISPATCHES', l_dispatch_id, 'APPROVED', 'approved dispatch');
  SELECT STATUS_CODE INTO l_team_status FROM RESQCITY_APP.RESPONDER_TEAMS WHERE TEAM_ID = l_team_id;
  SELECT STATUS_CODE INTO l_responder_status FROM RESQCITY_APP.RESPONDERS WHERE RESPONDER_ID = l_responder_id;
  SELECT STATUS_CODE INTO l_vehicle_status FROM RESQCITY_APP.VEHICLES WHERE VEHICLE_ID = l_vehicle_id;
  require_true(l_team_status = 'DEPLOYED', 'approval must deploy the selected team');
  require_true(l_responder_status = 'ASSIGNED', 'approval must assign the selected responder');
  require_true(l_vehicle_status = 'ASSIGNED', 'approval must assign the selected vehicle');
  require_status('INCIDENTS', l_dispatch_incident_id, 'IN_PROGRESS', 'incident after dispatch approval');
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.INCIDENT_STATUS_HISTORY
   WHERE INCIDENT_ID = l_dispatch_incident_id
     AND STATUS_CODE = 'IN_PROGRESS';
  require_true(l_count >= 1, 'approval must append incident IN_PROGRESS history');
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.AUDIT_LOG
   WHERE ENTITY_ID = l_dispatch_id
     AND CORRELATION_ID = 'M2TEST-DISPATCH-APPROVE';
  require_true(l_count >= 1, 'approval must write dispatch audit');

  RESQCITY_APP.PKG_DISPATCH.MARK_EN_ROUTE(
    p_dispatch_id    => l_dispatch_id,
    p_actor_user_id  => l_actor_user_id,
    p_correlation_id => 'M2TEST-DISPATCH-EN-ROUTE'
  );
  require_status('DISPATCHES', l_dispatch_id, 'EN_ROUTE', 'en-route dispatch');
  SELECT STATUS_CODE INTO l_responder_status FROM RESQCITY_APP.RESPONDERS WHERE RESPONDER_ID = l_responder_id;
  SELECT STATUS_CODE INTO l_vehicle_status FROM RESQCITY_APP.VEHICLES WHERE VEHICLE_ID = l_vehicle_id;
  require_true(l_responder_status = 'EN_ROUTE' AND l_vehicle_status = 'EN_ROUTE', 'en-route must update responder and vehicle');

  RESQCITY_APP.PKG_DISPATCH.MARK_ARRIVED(
    p_dispatch_id    => l_dispatch_id,
    p_actor_user_id  => l_actor_user_id,
    p_correlation_id => 'M2TEST-DISPATCH-ARRIVED'
  );
  require_status('DISPATCHES', l_dispatch_id, 'ARRIVED', 'arrived dispatch');
  SELECT STATUS_CODE INTO l_responder_status FROM RESQCITY_APP.RESPONDERS WHERE RESPONDER_ID = l_responder_id;
  require_true(l_responder_status = 'ON_SCENE', 'arrival must update responder to ON_SCENE');

  RESQCITY_APP.PKG_DISPATCH.COMPLETE_DISPATCH(
    p_dispatch_id    => l_dispatch_id,
    p_actor_user_id  => l_actor_user_id,
    p_correlation_id => 'M2TEST-DISPATCH-COMPLETE'
  );
  require_status('DISPATCHES', l_dispatch_id, 'COMPLETED', 'completed dispatch');
  SELECT STATUS_CODE INTO l_team_status FROM RESQCITY_APP.RESPONDER_TEAMS WHERE TEAM_ID = l_team_id;
  SELECT STATUS_CODE INTO l_responder_status FROM RESQCITY_APP.RESPONDERS WHERE RESPONDER_ID = l_responder_id;
  SELECT STATUS_CODE INTO l_vehicle_status FROM RESQCITY_APP.VEHICLES WHERE VEHICLE_ID = l_vehicle_id;
  require_true(l_team_status = 'ACTIVE', 'completion must release the team');
  require_true(l_responder_status = 'AVAILABLE', 'completion must release the responder');
  require_true(l_vehicle_status = 'AVAILABLE', 'completion must release the vehicle');

  -- A second dispatch demonstrates cancellation and release of an unissued
  -- reservation, using the same now-released assets and another incident.
  RESQCITY_APP.PKG_SOS.CREATE_REPORT(
    p_client_report_id       => 'M2TEST-SOS-CANCEL-DISPATCH-001',
    p_device_id              => l_device_id,
    p_emergency_type         => 'SUPPLIES',
    p_people_count           => 1,
    p_description            => TO_CLOB('M2TEST cancellation dispatch source'),
    p_reported_at            => l_reported_at,
    p_latitude               => 14.678000,
    p_longitude              => 121.045000,
    p_gps_accuracy_meters    => 15,
    p_connectivity_code      => 'ONLINE',
    p_transport_code         => 'HTTPS',
    p_barangay_id            => l_barangay_id,
    p_actor_user_id          => l_actor_user_id,
    p_correlation_id         => 'M2TEST-SOS-CANCEL-DISPATCH-001',
    p_sos_report_id          => l_cancel_dispatch_sos_id,
    p_sos_reference          => l_cancel_dispatch_sos_ref
  );
  RESQCITY_APP.PKG_SOS.MARK_VERIFIED(
    p_sos_report_id  => l_cancel_dispatch_sos_id,
    p_actor_user_id  => l_actor_user_id,
    p_correlation_id => 'M2TEST-SOS-CANCEL-DISPATCH-VERIFY'
  );
  RESQCITY_APP.PKG_INCIDENT.CREATE_FROM_REPORT(
    p_sos_report_id      => l_cancel_dispatch_sos_id,
    p_title              => 'M2TEST cancellation dispatch incident',
    p_summary            => TO_CLOB('M2TEST cancellation target fixture'),
    p_priority_code      => 'MEDIUM',
    p_actor_user_id      => l_actor_user_id,
    p_correlation_id     => 'M2TEST-CANCEL-DISPATCH-INCIDENT',
    p_incident_id        => l_cancel_dispatch_incident_id,
    p_incident_reference => l_cancel_dispatch_incident_ref
  );
  RESQCITY_APP.PKG_DISPATCH.CREATE_RECOMMENDATION(
    p_incident_id        => l_cancel_dispatch_incident_id,
    p_team_id            => l_team_id,
    p_responder_id       => l_responder_id,
    p_vehicle_id         => l_vehicle_id,
    p_actor_user_id      => l_actor_user_id,
    p_correlation_id     => 'M2TEST-CANCEL-DISPATCH-001',
    p_dispatch_id        => l_cancel_dispatch_id,
    p_dispatch_reference => l_cancel_dispatch_reference
  );
  RESQCITY_APP.PKG_DISPATCH.APPROVE_DISPATCH(
    p_dispatch_id    => l_cancel_dispatch_id,
    p_actor_user_id  => l_actor_user_id,
    p_correlation_id => 'M2TEST-CANCEL-DISPATCH-APPROVE'
  );
  RESQCITY_APP.PKG_RESOURCE.RESERVE_FOR_DISPATCH(
    p_dispatch_id      => l_cancel_dispatch_id,
    p_inventory_id     => l_destination_inventory_id,
    p_quantity         => 1,
    p_actor_user_id    => l_actor_user_id,
    p_correlation_id   => 'M2TEST-CANCEL-RESERVE',
    p_allocation_id    => l_cancel_allocation_id
  );
  SAVEPOINT M2TEST_FORCED_ERROR;
  -- An invalid terminal transition is a forced error.  It must not leave a
  -- partial dispatch mutation or a surviving failed-operation audit.
  l_rejected := FALSE;
  BEGIN
    RESQCITY_APP.PKG_DISPATCH.COMPLETE_DISPATCH(
      p_dispatch_id    => l_cancel_dispatch_id,
      p_actor_user_id  => l_actor_user_id,
      p_correlation_id => 'M2TEST-FORCED-ERROR'
    );
  EXCEPTION
    WHEN OTHERS THEN l_rejected := TRUE;
  END;
  require_rejected(l_rejected, 'completion before en-route/arrival');
  require_status('DISPATCHES', l_cancel_dispatch_id, 'APPROVED', 'dispatch after forced error');
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.AUDIT_LOG
   WHERE ENTITY_ID = l_cancel_dispatch_id
     AND CORRELATION_ID = 'M2TEST-FORCED-ERROR';
  require_true(l_count = 0, 'failed dispatch transition must not leave an audit event');
  ROLLBACK TO M2TEST_FORCED_ERROR;

  RESQCITY_APP.PKG_DISPATCH.CANCEL_DISPATCH(
    p_dispatch_id    => l_cancel_dispatch_id,
    p_reason         => 'M2TEST cancellation policy',
    p_actor_user_id  => l_actor_user_id,
    p_correlation_id => 'M2TEST-DISPATCH-CANCEL'
  );
  require_status('DISPATCHES', l_cancel_dispatch_id, 'CANCELLED', 'cancelled dispatch');
  SELECT STATUS_CODE INTO l_team_status FROM RESQCITY_APP.RESPONDER_TEAMS WHERE TEAM_ID = l_team_id;
  SELECT STATUS_CODE INTO l_responder_status FROM RESQCITY_APP.RESPONDERS WHERE RESPONDER_ID = l_responder_id;
  SELECT STATUS_CODE INTO l_vehicle_status FROM RESQCITY_APP.VEHICLES WHERE VEHICLE_ID = l_vehicle_id;
  require_true(l_team_status = 'ACTIVE' AND l_responder_status = 'AVAILABLE' AND l_vehicle_status = 'AVAILABLE',
               'cancellation must release selected assets');
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.DISPATCH_RESOURCE_ALLOCATIONS
   WHERE ALLOCATION_ID = l_cancel_allocation_id
     AND STATUS_CODE = 'RELEASED';
  require_true(l_count = 1, 'cancellation must release unissued resource reservations');

  -- Rejected operations must not have leaked any M2TEST audit event for their
  -- failed correlation ids, even before the final fixture rollback.
  SELECT COUNT(*)
    INTO l_count
    FROM RESQCITY_APP.AUDIT_LOG
   WHERE CORRELATION_ID IN (
     'M2TEST-SOS-BAD-EMERGENCY', 'M2TEST-SOS-BAD-PEOPLE',
     'M2TEST-SOS-BAD-LAT', 'M2TEST-SOS-BAD-LON', 'M2TEST-SOS-BAD-GPS',
     'M2TEST-DISPATCH-BAD-TEAM', 'M2TEST-DISPATCH-BAD-RESPONDER',
     'M2TEST-DISPATCH-BAD-VEHICLE', 'M2TEST-DISPATCH-BAD-MISMATCH',
     'M2TEST-RESOURCE-OVERISSUE', 'M2TEST-RESOURCE-OVERRESERVE',
     'M2TEST-FORCED-ERROR'
   );
  require_true(l_count = 0, 'failed operations must not leave successful-looking audit events');

  ROLLBACK TO M2TEST_FIXTURE;

  -- Prove every deterministic business fixture row and audit event is gone.
  SELECT
      (SELECT COUNT(*) FROM RESQCITY_APP.SOS_REPORTS WHERE CLIENT_REPORT_ID LIKE 'M2TEST-%')
    + (SELECT COUNT(*) FROM RESQCITY_APP.SOS_REPORTS WHERE SOS_REFERENCE LIKE 'M2TEST-%')
    + (SELECT COUNT(*) FROM RESQCITY_APP.INCIDENTS WHERE INCIDENT_REFERENCE LIKE 'M2TEST-%')
    + (SELECT COUNT(*) FROM RESQCITY_APP.DISPATCHES WHERE DISPATCH_REFERENCE LIKE 'M2TEST-%')
    + (SELECT COUNT(*) FROM RESQCITY_APP.RESOURCE_MOVEMENTS WHERE MOVEMENT_REFERENCE LIKE 'M2TEST-%')
    + (SELECT COUNT(*) FROM RESQCITY_APP.INCIDENT_REPORT_LINKS
        WHERE INCIDENT_ID IN (l_incident_id, l_dispatch_incident_id, l_cancel_dispatch_incident_id))
    + (SELECT COUNT(*) FROM RESQCITY_APP.INCIDENT_STATUS_HISTORY
        WHERE INCIDENT_ID IN (l_incident_id, l_dispatch_incident_id, l_cancel_dispatch_incident_id))
    + (SELECT COUNT(*) FROM RESQCITY_APP.DISPATCH_RESOURCE_ALLOCATIONS
        WHERE DISPATCH_ID IN (l_dispatch_id, l_cancel_dispatch_id))
    + (SELECT COUNT(*) FROM RESQCITY_APP.AUDIT_LOG WHERE CORRELATION_ID LIKE 'M2TEST-%')
    INTO l_expected_count
    FROM dual;
  require_true(l_expected_count = 0, 'M2TEST SOS/incident/dispatch/movement/audit rows must roll back');

  ROLLBACK;
END;
/
PROMPT M2_SOS_CONTRACT|PASS
PROMPT M2_INCIDENT_CONTRACT|PASS
PROMPT M2_RESOURCE_CONTRACT|PASS
PROMPT M2_DISPATCH_CONTRACT|PASS
PROMPT M2_BUSINESS_LOGIC_CONTRACT|PASS
EXIT SUCCESS ROLLBACK
