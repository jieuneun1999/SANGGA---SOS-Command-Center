-- ResQCity Milestone 2 incident lifecycle boundary.
--
-- Incident operations are deliberately caller-transactional.  Important
-- lifecycle rules live here rather than in hidden table triggers.

CREATE OR REPLACE PACKAGE RESQCITY_APP.PKG_INCIDENT AS
  PROCEDURE CREATE_FROM_REPORT(
    p_sos_report_id      IN  NUMBER,
    p_title              IN  VARCHAR2,
    p_summary            IN  CLOB,
    p_priority_code      IN  VARCHAR2,
    p_actor_user_id      IN  NUMBER,
    p_correlation_id     IN  VARCHAR2,
    p_incident_id        OUT NUMBER,
    p_incident_reference OUT VARCHAR2
  );

  PROCEDURE LINK_REPORT(
    p_incident_id    IN NUMBER,
    p_sos_report_id  IN NUMBER,
    p_link_type      IN VARCHAR2,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  );

  PROCEDURE SET_PRIORITY(
    p_incident_id    IN NUMBER,
    p_priority_code  IN VARCHAR2,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  );

  PROCEDURE TRANSITION_STATUS(
    p_incident_id      IN NUMBER,
    p_new_status_code  IN VARCHAR2,
    p_change_reason    IN VARCHAR2,
    p_actor_user_id    IN NUMBER,
    p_correlation_id   IN VARCHAR2
  );
END PKG_INCIDENT;
/

CREATE OR REPLACE PACKAGE BODY RESQCITY_APP.PKG_INCIDENT AS

  PROCEDURE REQUIRE_ACTOR(p_actor_user_id IN NUMBER) IS
    l_status RESQCITY_APP.USERS.STATUS_CODE%TYPE;
  BEGIN
    IF p_actor_user_id IS NULL OR p_actor_user_id <= 0 THEN
      RAISE_APPLICATION_ERROR(-20301, 'PKG_INCIDENT actor user id is required');
    END IF;

    SELECT STATUS_CODE
      INTO l_status
      FROM RESQCITY_APP.USERS
     WHERE USER_ID = p_actor_user_id;

    IF l_status <> 'ACTIVE' THEN
      RAISE_APPLICATION_ERROR(-20302, 'PKG_INCIDENT actor user is not active');
    END IF;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20303, 'PKG_INCIDENT actor user does not exist');
  END REQUIRE_ACTOR;

  PROCEDURE REQUIRE_INCIDENT_ID(p_incident_id IN NUMBER) IS
  BEGIN
    IF p_incident_id IS NULL OR p_incident_id <= 0 THEN
      RAISE_APPLICATION_ERROR(-20304, 'PKG_INCIDENT incident id is required');
    END IF;
  END REQUIRE_INCIDENT_ID;

  PROCEDURE REQUIRE_REPORT_ID(p_sos_report_id IN NUMBER) IS
  BEGIN
    IF p_sos_report_id IS NULL OR p_sos_report_id <= 0 THEN
      RAISE_APPLICATION_ERROR(-20305, 'PKG_INCIDENT SOS report id is required');
    END IF;
  END REQUIRE_REPORT_ID;

  PROCEDURE REQUIRE_ACTIVE_PRIORITY(p_priority_code IN VARCHAR2) IS
    l_code   VARCHAR2(64 CHAR) := UPPER(TRIM(p_priority_code));
    l_active CHAR(1);
  BEGIN
    IF l_code IS NULL OR LENGTH(l_code) = 0 THEN
      RAISE_APPLICATION_ERROR(-20306, 'PKG_INCIDENT priority code is required');
    END IF;

    SELECT IS_ACTIVE
      INTO l_active
      FROM RESQCITY_APP.PRIORITY_LEVELS
     WHERE CODE = l_code;

    IF l_active <> 'Y' THEN
      RAISE_APPLICATION_ERROR(-20307, 'PKG_INCIDENT priority code is inactive: ' || l_code);
    END IF;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20308, 'PKG_INCIDENT unknown priority code: ' || l_code);
  END REQUIRE_ACTIVE_PRIORITY;

  PROCEDURE REQUIRE_ACTIVE_STATUS(p_status_code IN VARCHAR2) IS
    l_code   VARCHAR2(64 CHAR) := UPPER(TRIM(p_status_code));
    l_active CHAR(1);
  BEGIN
    IF l_code IS NULL OR LENGTH(l_code) = 0 THEN
      RAISE_APPLICATION_ERROR(-20309, 'PKG_INCIDENT new status code is required');
    END IF;

    SELECT IS_ACTIVE
      INTO l_active
      FROM RESQCITY_APP.INCIDENT_STATUSES
     WHERE CODE = l_code;

    IF l_active <> 'Y' THEN
      RAISE_APPLICATION_ERROR(-20310, 'PKG_INCIDENT status code is inactive: ' || l_code);
    END IF;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20311, 'PKG_INCIDENT unknown status code: ' || l_code);
  END REQUIRE_ACTIVE_STATUS;

  PROCEDURE AUDIT_INCIDENT(
    p_incident_id    IN NUMBER,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2,
    p_action_type    IN VARCHAR2,
    p_old_values     IN CLOB,
    p_new_values     IN CLOB
  ) IS
    l_metadata CLOB := TO_CLOB('{"package":"PKG_INCIDENT"}');
  BEGIN
    RESQCITY_APP.PKG_AUDIT.LOG_EVENT(
      p_entity_type     => 'INCIDENT',
      p_entity_id       => p_incident_id,
      p_action_type     => p_action_type,
      p_actor_user_id   => p_actor_user_id,
      p_correlation_id  => TRIM(p_correlation_id),
      p_old_values_json => p_old_values,
      p_new_values_json => p_new_values,
      p_metadata_json   => l_metadata
    );
  END AUDIT_INCIDENT;

  PROCEDURE CREATE_FROM_REPORT(
    p_sos_report_id      IN  NUMBER,
    p_title              IN  VARCHAR2,
    p_summary            IN  CLOB,
    p_priority_code      IN  VARCHAR2,
    p_actor_user_id      IN  NUMBER,
    p_correlation_id     IN  VARCHAR2,
    p_incident_id        OUT NUMBER,
    p_incident_reference OUT VARCHAR2
  ) IS
    l_title            VARCHAR2(300 CHAR) := TRIM(p_title);
    l_priority_code    VARCHAR2(64 CHAR) := UPPER(TRIM(p_priority_code));
    l_report_status    RESQCITY_APP.SOS_REPORTS.STATUS_CODE%TYPE;
    l_emergency_type   RESQCITY_APP.SOS_REPORTS.EMERGENCY_TYPE%TYPE;
    l_latitude         RESQCITY_APP.SOS_REPORTS.LATITUDE%TYPE;
    l_longitude        RESQCITY_APP.SOS_REPORTS.LONGITUDE%TYPE;
    l_barangay_id      RESQCITY_APP.SOS_REPORTS.BARANGAY_ID%TYPE;
    l_incident_type    RESQCITY_APP.INCIDENTS.INCIDENT_TYPE_CODE%TYPE;
    l_opened_at        TIMESTAMP(6) WITH TIME ZONE := SYSTIMESTAMP;
    l_location         MDSYS.SDO_GEOMETRY;
    l_mapping_count    PLS_INTEGER;
  BEGIN
    p_incident_id := NULL;
    p_incident_reference := NULL;

    REQUIRE_REPORT_ID(p_sos_report_id);
    REQUIRE_ACTOR(p_actor_user_id);
    IF l_title IS NULL OR LENGTH(l_title) = 0 THEN
      RAISE_APPLICATION_ERROR(-20312, 'PKG_INCIDENT title is required');
    END IF;
    IF LENGTH(l_title) > 300 THEN
      RAISE_APPLICATION_ERROR(-20313, 'PKG_INCIDENT title exceeds 300 characters');
    END IF;
    REQUIRE_ACTIVE_PRIORITY(l_priority_code);

    SELECT STATUS_CODE,
           EMERGENCY_TYPE,
           LATITUDE,
           LONGITUDE,
           BARANGAY_ID
      INTO l_report_status,
           l_emergency_type,
           l_latitude,
           l_longitude,
           l_barangay_id
      FROM RESQCITY_APP.SOS_REPORTS
     WHERE SOS_REPORT_ID = p_sos_report_id
       FOR UPDATE;

    IF l_report_status NOT IN ('RECEIVED', 'VERIFIED') THEN
      RAISE_APPLICATION_ERROR(
        -20314,
        'PKG_INCIDENT report must be RECEIVED or VERIFIED; found ' || l_report_status
      );
    END IF;

    SELECT COUNT(*)
      INTO l_mapping_count
      FROM RESQCITY_APP.SOS_TO_INCIDENT_TYPE_MAP
     WHERE SOS_EMERGENCY_TYPE_CODE = l_emergency_type;
    IF l_mapping_count <> 1 THEN
      RAISE_APPLICATION_ERROR(
        -20315,
        'PKG_INCIDENT SOS emergency type must have exactly one incident mapping'
      );
    END IF;

    SELECT INCIDENT_TYPE_CODE
      INTO l_incident_type
      FROM RESQCITY_APP.SOS_TO_INCIDENT_TYPE_MAP
     WHERE SOS_EMERGENCY_TYPE_CODE = l_emergency_type;

    IF l_latitude IS NOT NULL AND l_longitude IS NOT NULL THEN
      l_location := MDSYS.SDO_GEOMETRY(
        2001,
        4326,
        MDSYS.SDO_POINT_TYPE(l_longitude, l_latitude, NULL),
        NULL,
        NULL
      );
    END IF;

    INSERT INTO RESQCITY_APP.INCIDENTS (
      INCIDENT_REFERENCE,
      INCIDENT_TYPE_CODE,
      TITLE,
      SUMMARY,
      STATUS_CODE,
      PRIORITY_CODE,
      LATITUDE,
      LONGITUDE,
      LOCATION,
      BARANGAY_ID,
      OPENED_AT,
      CREATED_AT,
      UPDATED_AT,
      CREATED_BY_USER_ID,
      UPDATED_BY_USER_ID
    ) VALUES (
      'INC-' || RAWTOHEX(SYS_GUID()),
      l_incident_type,
      l_title,
      p_summary,
      'OPEN',
      l_priority_code,
      l_latitude,
      l_longitude,
      l_location,
      l_barangay_id,
      l_opened_at,
      l_opened_at,
      l_opened_at,
      p_actor_user_id,
      p_actor_user_id
    )
    RETURNING INCIDENT_ID, INCIDENT_REFERENCE
         INTO p_incident_id, p_incident_reference;

    INSERT INTO RESQCITY_APP.INCIDENT_REPORT_LINKS (
      INCIDENT_ID,
      SOS_REPORT_ID,
      LINK_TYPE,
      LINKED_AT,
      LINKED_BY_USER_ID
    ) VALUES (
      p_incident_id,
      p_sos_report_id,
      'PRIMARY',
      l_opened_at,
      p_actor_user_id
    );

    UPDATE RESQCITY_APP.SOS_REPORTS
       SET STATUS_CODE = 'LINKED',
           UPDATED_AT = l_opened_at,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE SOS_REPORT_ID = p_sos_report_id;

    INSERT INTO RESQCITY_APP.INCIDENT_STATUS_HISTORY (
      INCIDENT_ID,
      STATUS_CODE,
      PRIOR_STATUS_CODE,
      CHANGED_AT,
      CHANGED_BY_USER_ID,
      CHANGE_REASON
    ) VALUES (
      p_incident_id,
      'OPEN',
      NULL,
      l_opened_at,
      p_actor_user_id,
      'Incident created from SOS report'
    );

    AUDIT_INCIDENT(
      p_incident_id    => p_incident_id,
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_action_type    => 'CREATE_FROM_REPORT',
      p_old_values     => TO_CLOB('{}'),
      p_new_values     => TO_CLOB('{"status":"OPEN","source":"SOS_REPORT"}')
    );
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20316, 'PKG_INCIDENT SOS report does not exist');
  END CREATE_FROM_REPORT;

  PROCEDURE LINK_REPORT(
    p_incident_id    IN NUMBER,
    p_sos_report_id  IN NUMBER,
    p_link_type      IN VARCHAR2,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  ) IS
    l_link_type   VARCHAR2(16 CHAR) := UPPER(TRIM(p_link_type));
    l_inc_status  RESQCITY_APP.INCIDENTS.STATUS_CODE%TYPE;
    l_report_stat RESQCITY_APP.SOS_REPORTS.STATUS_CODE%TYPE;
    l_count       PLS_INTEGER;
    l_linked_at   TIMESTAMP(6) WITH TIME ZONE := SYSTIMESTAMP;
  BEGIN
    REQUIRE_INCIDENT_ID(p_incident_id);
    REQUIRE_REPORT_ID(p_sos_report_id);
    REQUIRE_ACTOR(p_actor_user_id);
    IF l_link_type NOT IN ('PRIMARY', 'RELATED', 'DUPLICATE') THEN
      RAISE_APPLICATION_ERROR(-20317, 'PKG_INCIDENT invalid report link type');
    END IF;

    SELECT STATUS_CODE
      INTO l_inc_status
      FROM RESQCITY_APP.INCIDENTS
     WHERE INCIDENT_ID = p_incident_id
       FOR UPDATE;

    SELECT STATUS_CODE
      INTO l_report_stat
      FROM RESQCITY_APP.SOS_REPORTS
     WHERE SOS_REPORT_ID = p_sos_report_id
       FOR UPDATE;

    IF l_report_stat = 'CANCELLED' THEN
      RAISE_APPLICATION_ERROR(-20318, 'PKG_INCIDENT cancelled report cannot be linked');
    END IF;

    SELECT COUNT(*)
      INTO l_count
      FROM RESQCITY_APP.INCIDENT_REPORT_LINKS
     WHERE INCIDENT_ID = p_incident_id
       AND SOS_REPORT_ID = p_sos_report_id;
    IF l_count <> 0 THEN
      RAISE_APPLICATION_ERROR(-20319, 'PKG_INCIDENT duplicate incident/report link');
    END IF;

    IF l_link_type = 'PRIMARY' THEN
      SELECT COUNT(*)
        INTO l_count
        FROM RESQCITY_APP.INCIDENT_REPORT_LINKS
       WHERE SOS_REPORT_ID = p_sos_report_id
         AND LINK_TYPE = 'PRIMARY';
      IF l_count <> 0 THEN
        RAISE_APPLICATION_ERROR(-20320, 'PKG_INCIDENT report already has a PRIMARY link');
      END IF;

      SELECT COUNT(*)
        INTO l_count
        FROM RESQCITY_APP.INCIDENT_REPORT_LINKS
       WHERE INCIDENT_ID = p_incident_id
         AND LINK_TYPE = 'PRIMARY';
      IF l_count <> 0 THEN
        RAISE_APPLICATION_ERROR(-20321, 'PKG_INCIDENT incident already has a PRIMARY report');
      END IF;
    END IF;

    INSERT INTO RESQCITY_APP.INCIDENT_REPORT_LINKS (
      INCIDENT_ID,
      SOS_REPORT_ID,
      LINK_TYPE,
      LINKED_AT,
      LINKED_BY_USER_ID
    ) VALUES (
      p_incident_id,
      p_sos_report_id,
      l_link_type,
      l_linked_at,
      p_actor_user_id
    );

    UPDATE RESQCITY_APP.SOS_REPORTS
       SET STATUS_CODE = 'LINKED',
           UPDATED_AT = l_linked_at,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE SOS_REPORT_ID = p_sos_report_id;

    AUDIT_INCIDENT(
      p_incident_id    => p_incident_id,
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_action_type    => 'LINK_REPORT',
      p_old_values     => TO_CLOB('{"reportStatus":"' || l_report_stat || '"}'),
      p_new_values     => TO_CLOB('{"reportStatus":"LINKED","linkType":"' || l_link_type || '"}')
    );
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20322, 'PKG_INCIDENT incident or SOS report does not exist');
  END LINK_REPORT;

  PROCEDURE SET_PRIORITY(
    p_incident_id    IN NUMBER,
    p_priority_code  IN VARCHAR2,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  ) IS
    l_priority_code VARCHAR2(64 CHAR) := UPPER(TRIM(p_priority_code));
    l_old_priority  RESQCITY_APP.INCIDENTS.PRIORITY_CODE%TYPE;
  BEGIN
    REQUIRE_INCIDENT_ID(p_incident_id);
    REQUIRE_ACTOR(p_actor_user_id);
    REQUIRE_ACTIVE_PRIORITY(l_priority_code);

    SELECT PRIORITY_CODE
      INTO l_old_priority
      FROM RESQCITY_APP.INCIDENTS
     WHERE INCIDENT_ID = p_incident_id
       FOR UPDATE;

    UPDATE RESQCITY_APP.INCIDENTS
       SET PRIORITY_CODE = l_priority_code,
           UPDATED_AT = SYSTIMESTAMP,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE INCIDENT_ID = p_incident_id;

    AUDIT_INCIDENT(
      p_incident_id    => p_incident_id,
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_action_type    => 'SET_PRIORITY',
      p_old_values     => TO_CLOB('{"priority":"' || l_old_priority || '"}'),
      p_new_values     => TO_CLOB('{"priority":"' || l_priority_code || '"}')
    );
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20323, 'PKG_INCIDENT incident does not exist');
  END SET_PRIORITY;

  PROCEDURE TRANSITION_STATUS(
    p_incident_id      IN NUMBER,
    p_new_status_code  IN VARCHAR2,
    p_change_reason    IN VARCHAR2,
    p_actor_user_id    IN NUMBER,
    p_correlation_id   IN VARCHAR2
  ) IS
    l_new_status   VARCHAR2(64 CHAR) := UPPER(TRIM(p_new_status_code));
    l_current      RESQCITY_APP.INCIDENTS.STATUS_CODE%TYPE;
    l_changed_at   TIMESTAMP(6) WITH TIME ZONE := SYSTIMESTAMP;
    l_reason       VARCHAR2(1000 CHAR) := TRIM(p_change_reason);
    l_is_revert    BOOLEAN;
    l_active       NUMBER;
    l_actor_role   RESQCITY_APP.USERS.ROLE_CODE%TYPE;
  BEGIN
    REQUIRE_INCIDENT_ID(p_incident_id);
    REQUIRE_ACTOR(p_actor_user_id);
    REQUIRE_ACTIVE_STATUS(l_new_status);
    IF l_reason IS NOT NULL AND LENGTH(l_reason) > 1000 THEN
      RAISE_APPLICATION_ERROR(-20324, 'PKG_INCIDENT change reason exceeds 1000 characters');
    END IF;

    SELECT STATUS_CODE
      INTO l_current
      FROM RESQCITY_APP.INCIDENTS
     WHERE INCIDENT_ID = p_incident_id
       FOR UPDATE;

    -- One step back is allowed as an operator correction; it needs a reason and is
    -- recorded in status history and the audit log like any forward transition.
    l_is_revert :=
      (l_current = 'ACKNOWLEDGED' AND l_new_status = 'OPEN')
      OR (l_current = 'IN_PROGRESS' AND l_new_status = 'ACKNOWLEDGED')
      OR (l_current = 'RESOLVED' AND l_new_status = 'IN_PROGRESS')
      OR (l_current = 'CLOSED' AND l_new_status = 'RESOLVED');

    IF NOT (
      (l_current = 'OPEN' AND l_new_status = 'ACKNOWLEDGED')
      OR (l_current = 'ACKNOWLEDGED' AND l_new_status = 'IN_PROGRESS')
      OR (l_current = 'IN_PROGRESS' AND l_new_status = 'RESOLVED')
      OR (l_current = 'RESOLVED' AND l_new_status = 'CLOSED')
      OR l_is_revert
    ) THEN
      RAISE_APPLICATION_ERROR(
        -20325,
        'PKG_INCIDENT invalid status transition ' || l_current || ' -> ' || l_new_status
      );
    END IF;

    IF l_is_revert THEN
      SELECT ROLE_CODE INTO l_actor_role FROM RESQCITY_APP.USERS WHERE USER_ID = p_actor_user_id;
      IF l_actor_role <> 'ADMIN' THEN
        RAISE_APPLICATION_ERROR(-20327, 'PKG_INCIDENT status revert requires an administrator');
      END IF;
    END IF;

    IF l_is_revert AND l_reason IS NULL THEN
      RAISE_APPLICATION_ERROR(-20324, 'PKG_INCIDENT status revert requires a change reason');
    END IF;

    IF l_is_revert AND l_current = 'IN_PROGRESS' THEN
      SELECT COUNT(*)
        INTO l_active
        FROM RESQCITY_APP.DISPATCHES
       WHERE INCIDENT_ID = p_incident_id
         AND STATUS_CODE IN ('APPROVED', 'EN_ROUTE', 'ARRIVED');
      IF l_active > 0 THEN
        RAISE_APPLICATION_ERROR(
          -20328,
          'PKG_INCIDENT revert blocked while a dispatch is active'
        );
      END IF;
    END IF;

    IF l_is_revert THEN
      UPDATE RESQCITY_APP.INCIDENTS
         SET STATUS_CODE = l_new_status,
             ACKNOWLEDGED_AT = CASE WHEN l_new_status = 'OPEN' THEN NULL ELSE ACKNOWLEDGED_AT END,
             RESOLVED_AT = CASE WHEN l_new_status = 'IN_PROGRESS' THEN NULL ELSE RESOLVED_AT END,
             CLOSED_AT = CASE WHEN l_new_status = 'RESOLVED' THEN NULL ELSE CLOSED_AT END,
             UPDATED_AT = l_changed_at,
             UPDATED_BY_USER_ID = p_actor_user_id
       WHERE INCIDENT_ID = p_incident_id;
    ELSIF l_new_status = 'ACKNOWLEDGED' THEN
      UPDATE RESQCITY_APP.INCIDENTS
         SET STATUS_CODE = l_new_status,
             ACKNOWLEDGED_AT = l_changed_at,
             UPDATED_AT = l_changed_at,
             UPDATED_BY_USER_ID = p_actor_user_id
       WHERE INCIDENT_ID = p_incident_id;
    ELSIF l_new_status = 'RESOLVED' THEN
      UPDATE RESQCITY_APP.INCIDENTS
         SET STATUS_CODE = l_new_status,
             RESOLVED_AT = l_changed_at,
             UPDATED_AT = l_changed_at,
             UPDATED_BY_USER_ID = p_actor_user_id
       WHERE INCIDENT_ID = p_incident_id;
    ELSIF l_new_status = 'CLOSED' THEN
      UPDATE RESQCITY_APP.INCIDENTS
         SET STATUS_CODE = l_new_status,
             CLOSED_AT = l_changed_at,
             UPDATED_AT = l_changed_at,
             UPDATED_BY_USER_ID = p_actor_user_id
       WHERE INCIDENT_ID = p_incident_id;
    ELSE
      UPDATE RESQCITY_APP.INCIDENTS
         SET STATUS_CODE = l_new_status,
             UPDATED_AT = l_changed_at,
             UPDATED_BY_USER_ID = p_actor_user_id
       WHERE INCIDENT_ID = p_incident_id;
    END IF;

    INSERT INTO RESQCITY_APP.INCIDENT_STATUS_HISTORY (
      INCIDENT_ID,
      STATUS_CODE,
      PRIOR_STATUS_CODE,
      CHANGED_AT,
      CHANGED_BY_USER_ID,
      CHANGE_REASON
    ) VALUES (
      p_incident_id,
      l_new_status,
      l_current,
      l_changed_at,
      p_actor_user_id,
      l_reason
    );

    AUDIT_INCIDENT(
      p_incident_id    => p_incident_id,
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_action_type    => 'TRANSITION_STATUS',
      p_old_values     => TO_CLOB('{"status":"' || l_current || '"}'),
      p_new_values     => TO_CLOB('{"status":"' || l_new_status || '"}')
    );
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20326, 'PKG_INCIDENT incident does not exist');
  END TRANSITION_STATUS;

END PKG_INCIDENT;
/

SHOW ERRORS PACKAGE RESQCITY_APP.PKG_INCIDENT
SHOW ERRORS PACKAGE BODY RESQCITY_APP.PKG_INCIDENT
PROMPT M2_PKG_INCIDENT|PASS
