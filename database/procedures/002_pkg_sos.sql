-- ResQCity Milestone 2 SOS persistence boundary.
--
-- This package owns validation and the citizen-report lifecycle.  Transaction
-- ownership remains with the caller.

CREATE OR REPLACE PACKAGE RESQCITY_APP.PKG_SOS AS
  PROCEDURE CREATE_REPORT(
    p_client_report_id    IN  VARCHAR2,
    p_device_id           IN  NUMBER,
    p_emergency_type      IN  VARCHAR2,
    p_people_count        IN  NUMBER,
    p_description         IN  CLOB,
    p_reported_at         IN  TIMESTAMP WITH TIME ZONE,
    p_latitude            IN  NUMBER,
    p_longitude           IN  NUMBER,
    p_gps_accuracy_meters IN  NUMBER,
    p_connectivity_code   IN  VARCHAR2,
    p_transport_code      IN  VARCHAR2,
    p_barangay_id         IN  NUMBER,
    p_actor_user_id       IN  NUMBER,
    p_correlation_id      IN  VARCHAR2,
    p_sos_report_id       OUT NUMBER,
    p_sos_reference       OUT VARCHAR2
  );

  PROCEDURE MARK_VERIFIED(
    p_sos_report_id  IN NUMBER,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  );

  PROCEDURE CANCEL_REPORT(
    p_sos_report_id  IN NUMBER,
    p_reason         IN VARCHAR2,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  );
END PKG_SOS;
/

CREATE OR REPLACE PACKAGE BODY RESQCITY_APP.PKG_SOS AS

  PROCEDURE REQUIRE_ACTOR(p_actor_user_id IN NUMBER) IS
    l_status RESQCITY_APP.USERS.STATUS_CODE%TYPE;
  BEGIN
    IF p_actor_user_id IS NULL OR p_actor_user_id <= 0 THEN
      RAISE_APPLICATION_ERROR(-20201, 'PKG_SOS actor user id is required');
    END IF;

    SELECT STATUS_CODE
      INTO l_status
      FROM RESQCITY_APP.USERS
     WHERE USER_ID = p_actor_user_id;

    IF l_status <> 'ACTIVE' THEN
      RAISE_APPLICATION_ERROR(-20202, 'PKG_SOS actor user is not active');
    END IF;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20203, 'PKG_SOS actor user does not exist');
  END REQUIRE_ACTOR;

  PROCEDURE REQUIRE_DEVICE(p_device_id IN NUMBER) IS
    l_status RESQCITY_APP.DEVICES.STATUS_CODE%TYPE;
  BEGIN
    IF p_device_id IS NULL OR p_device_id <= 0 THEN
      RAISE_APPLICATION_ERROR(-20204, 'PKG_SOS device id is required');
    END IF;

    SELECT STATUS_CODE
      INTO l_status
      FROM RESQCITY_APP.DEVICES
     WHERE DEVICE_ID = p_device_id;

    IF l_status <> 'ACTIVE' THEN
      RAISE_APPLICATION_ERROR(-20205, 'PKG_SOS device is not active');
    END IF;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20206, 'PKG_SOS device does not exist');
  END REQUIRE_DEVICE;

  PROCEDURE REQUIRE_ACTIVE_CODE(
    p_table_name IN VARCHAR2,
    p_code       IN VARCHAR2,
    p_code_label IN VARCHAR2
  ) IS
    l_active CHAR(1);
    l_code   VARCHAR2(64 CHAR) := UPPER(TRIM(p_code));
  BEGIN
    IF l_code IS NULL OR LENGTH(l_code) = 0 THEN
      RAISE_APPLICATION_ERROR(-20207, 'PKG_SOS ' || p_code_label || ' is required');
    END IF;

    IF p_table_name = 'SOS_EMERGENCY_TYPES' THEN
      SELECT IS_ACTIVE INTO l_active
        FROM RESQCITY_APP.SOS_EMERGENCY_TYPES
       WHERE CODE = l_code;
    ELSIF p_table_name = 'CONNECTIVITY_STATES' THEN
      SELECT IS_ACTIVE INTO l_active
        FROM RESQCITY_APP.CONNECTIVITY_STATES
       WHERE CODE = l_code;
    ELSIF p_table_name = 'TRANSPORT_METHODS' THEN
      SELECT IS_ACTIVE INTO l_active
        FROM RESQCITY_APP.TRANSPORT_METHODS
       WHERE CODE = l_code;
    ELSE
      RAISE_APPLICATION_ERROR(-20208, 'PKG_SOS unsupported reference table');
    END IF;

    IF l_active <> 'Y' THEN
      RAISE_APPLICATION_ERROR(-20209, 'PKG_SOS inactive ' || p_code_label || ': ' || l_code);
    END IF;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20210, 'PKG_SOS unknown ' || p_code_label || ': ' || l_code);
  END REQUIRE_ACTIVE_CODE;

  PROCEDURE REQUIRE_BARANGAY(p_barangay_id IN NUMBER) IS
    l_count PLS_INTEGER;
  BEGIN
    IF p_barangay_id IS NULL THEN
      RETURN;
    END IF;
    IF p_barangay_id <= 0 THEN
      RAISE_APPLICATION_ERROR(-20211, 'PKG_SOS barangay id must be positive');
    END IF;

    SELECT COUNT(*)
      INTO l_count
      FROM RESQCITY_APP.BARANGAYS
     WHERE BARANGAY_ID = p_barangay_id;
    IF l_count <> 1 THEN
      RAISE_APPLICATION_ERROR(-20212, 'PKG_SOS barangay does not exist');
    END IF;
  END REQUIRE_BARANGAY;

  PROCEDURE REQUIRE_REPORT_ID(p_sos_report_id IN NUMBER) IS
  BEGIN
    IF p_sos_report_id IS NULL OR p_sos_report_id <= 0 THEN
      RAISE_APPLICATION_ERROR(-20213, 'PKG_SOS report id is required');
    END IF;
  END REQUIRE_REPORT_ID;

  PROCEDURE AUDIT_STATUS(
    p_sos_report_id  IN NUMBER,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2,
    p_action_type    IN VARCHAR2,
    p_old_status     IN VARCHAR2,
    p_new_status     IN VARCHAR2
  ) IS
    l_correlation_id VARCHAR2(128 CHAR) := TRIM(p_correlation_id);
  BEGIN
    RESQCITY_APP.PKG_AUDIT.LOG_EVENT(
      p_entity_type     => 'SOS_REPORT',
      p_entity_id       => p_sos_report_id,
      p_action_type     => p_action_type,
      p_actor_user_id   => p_actor_user_id,
      p_correlation_id  => l_correlation_id,
      p_old_values_json => TO_CLOB('{"status":"' || p_old_status || '"}'),
      p_new_values_json => TO_CLOB('{"status":"' || p_new_status || '"}'),
      p_metadata_json   => TO_CLOB('{"package":"PKG_SOS"}')
    );
  END AUDIT_STATUS;

  PROCEDURE CREATE_REPORT(
    p_client_report_id    IN  VARCHAR2,
    p_device_id           IN  NUMBER,
    p_emergency_type      IN  VARCHAR2,
    p_people_count        IN  NUMBER,
    p_description         IN  CLOB,
    p_reported_at         IN  TIMESTAMP WITH TIME ZONE,
    p_latitude            IN  NUMBER,
    p_longitude           IN  NUMBER,
    p_gps_accuracy_meters IN  NUMBER,
    p_connectivity_code   IN  VARCHAR2,
    p_transport_code      IN  VARCHAR2,
    p_barangay_id         IN  NUMBER,
    p_actor_user_id       IN  NUMBER,
    p_correlation_id      IN  VARCHAR2,
    p_sos_report_id       OUT NUMBER,
    p_sos_reference       OUT VARCHAR2
  ) IS
    l_client_report_id VARCHAR2(64 CHAR) := TRIM(p_client_report_id);
    l_emergency_type   VARCHAR2(64 CHAR) := UPPER(TRIM(p_emergency_type));
    l_connectivity     VARCHAR2(64 CHAR) := UPPER(TRIM(p_connectivity_code));
    l_transport        VARCHAR2(64 CHAR) := UPPER(TRIM(p_transport_code));
    l_received_at      TIMESTAMP(6) WITH TIME ZONE;
    l_location         MDSYS.SDO_GEOMETRY;
  BEGIN
    p_sos_report_id := NULL;
    p_sos_reference := NULL;

    IF l_client_report_id IS NULL OR LENGTH(l_client_report_id) = 0 THEN
      RAISE_APPLICATION_ERROR(-20214, 'PKG_SOS client report id is required');
    END IF;
    IF LENGTH(l_client_report_id) > 64 THEN
      RAISE_APPLICATION_ERROR(-20215, 'PKG_SOS client report id exceeds 64 characters');
    END IF;

    -- The idempotency key is checked before payload validation.  Once the
    -- server has accepted a key, every retry returns the original identity.
    BEGIN
      SELECT SOS_REPORT_ID, SOS_REFERENCE
        INTO p_sos_report_id, p_sos_reference
        FROM RESQCITY_APP.SOS_REPORTS
       WHERE CLIENT_REPORT_ID = l_client_report_id
       FOR UPDATE;
      RETURN;
    EXCEPTION
      WHEN NO_DATA_FOUND THEN NULL;
    END;

    REQUIRE_DEVICE(p_device_id);
    REQUIRE_ACTIVE_CODE('SOS_EMERGENCY_TYPES', l_emergency_type, 'emergency type');
    REQUIRE_ACTIVE_CODE('CONNECTIVITY_STATES', l_connectivity, 'connectivity code');
    REQUIRE_ACTIVE_CODE('TRANSPORT_METHODS', l_transport, 'transport code');
    REQUIRE_ACTOR(p_actor_user_id);
    REQUIRE_BARANGAY(p_barangay_id);

    IF p_people_count IS NULL
       OR p_people_count < 1
       OR p_people_count <> TRUNC(p_people_count) THEN
      RAISE_APPLICATION_ERROR(-20216, 'PKG_SOS people count must be a positive integer');
    END IF;
    IF p_reported_at IS NULL THEN
      RAISE_APPLICATION_ERROR(-20217, 'PKG_SOS reported-at timestamp is required');
    END IF;
    l_received_at := SYSTIMESTAMP;
    IF l_received_at < p_reported_at THEN
      RAISE_APPLICATION_ERROR(-20218, 'PKG_SOS reported-at timestamp cannot be in the future');
    END IF;
    IF (p_latitude IS NULL AND p_longitude IS NOT NULL)
       OR (p_latitude IS NOT NULL AND p_longitude IS NULL) THEN
      RAISE_APPLICATION_ERROR(-20219, 'PKG_SOS latitude and longitude must be supplied together');
    END IF;
    IF p_latitude IS NOT NULL AND (p_latitude < -90 OR p_latitude > 90) THEN
      RAISE_APPLICATION_ERROR(-20220, 'PKG_SOS latitude must be between -90 and 90');
    END IF;
    IF p_longitude IS NOT NULL AND (p_longitude < -180 OR p_longitude > 180) THEN
      RAISE_APPLICATION_ERROR(-20221, 'PKG_SOS longitude must be between -180 and 180');
    END IF;
    IF p_gps_accuracy_meters IS NOT NULL AND p_gps_accuracy_meters < 0 THEN
      RAISE_APPLICATION_ERROR(-20222, 'PKG_SOS GPS accuracy cannot be negative');
    END IF;

    IF p_latitude IS NOT NULL THEN
      l_location := MDSYS.SDO_GEOMETRY(
        2001,
        4326,
        MDSYS.SDO_POINT_TYPE(p_longitude, p_latitude, NULL),
        NULL,
        NULL
      );
    END IF;

    INSERT INTO RESQCITY_APP.SOS_REPORTS (
      DEVICE_ID,
      SOS_REFERENCE,
      CLIENT_REPORT_ID,
      EMERGENCY_TYPE,
      PEOPLE_COUNT,
      DESCRIPTION,
      REPORTED_AT,
      RECEIVED_AT,
      STATUS_CODE,
      LATITUDE,
      LONGITUDE,
      LOCATION,
      GPS_ACCURACY_METERS,
      CONNECTIVITY_CODE,
      TRANSPORT_CODE,
      BARANGAY_ID,
      CREATED_AT,
      UPDATED_AT,
      CREATED_BY_USER_ID,
      UPDATED_BY_USER_ID
    ) VALUES (
      p_device_id,
      'SOS-' || RAWTOHEX(SYS_GUID()),
      l_client_report_id,
      l_emergency_type,
      p_people_count,
      p_description,
      p_reported_at,
      l_received_at,
      'RECEIVED',
      p_latitude,
      p_longitude,
      l_location,
      p_gps_accuracy_meters,
      l_connectivity,
      l_transport,
      p_barangay_id,
      l_received_at,
      l_received_at,
      p_actor_user_id,
      p_actor_user_id
    )
    RETURNING SOS_REPORT_ID, SOS_REFERENCE
         INTO p_sos_report_id, p_sos_reference;

    AUDIT_STATUS(
      p_sos_report_id  => p_sos_report_id,
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_action_type    => 'CREATE_REPORT',
      p_old_status     => 'NONE',
      p_new_status     => 'RECEIVED'
    );
  EXCEPTION
    WHEN DUP_VAL_ON_INDEX THEN
      -- A concurrent first request can win the unique client-key index while
      -- this statement waits.  Return the winning request's identity; re-raise any
      -- unrelated uniqueness failure instead of masking it.
      BEGIN
        SELECT SOS_REPORT_ID, SOS_REFERENCE
          INTO p_sos_report_id, p_sos_reference
          FROM RESQCITY_APP.SOS_REPORTS
         WHERE CLIENT_REPORT_ID = l_client_report_id
         FOR UPDATE;
        RETURN;
      EXCEPTION
        WHEN NO_DATA_FOUND THEN RAISE;
      END;
  END CREATE_REPORT;

  PROCEDURE MARK_VERIFIED(
    p_sos_report_id  IN NUMBER,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  ) IS
    l_status RESQCITY_APP.SOS_REPORTS.STATUS_CODE%TYPE;
  BEGIN
    REQUIRE_REPORT_ID(p_sos_report_id);
    REQUIRE_ACTOR(p_actor_user_id);

    SELECT STATUS_CODE
      INTO l_status
      FROM RESQCITY_APP.SOS_REPORTS
     WHERE SOS_REPORT_ID = p_sos_report_id
       FOR UPDATE;

    IF l_status <> 'RECEIVED' THEN
      RAISE_APPLICATION_ERROR(
        -20223,
        'PKG_SOS only RECEIVED reports can be verified; found ' || l_status
      );
    END IF;

    UPDATE RESQCITY_APP.SOS_REPORTS
       SET STATUS_CODE = 'VERIFIED',
           UPDATED_AT = SYSTIMESTAMP,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE SOS_REPORT_ID = p_sos_report_id;

    AUDIT_STATUS(
      p_sos_report_id  => p_sos_report_id,
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_action_type    => 'MARK_VERIFIED',
      p_old_status     => l_status,
      p_new_status     => 'VERIFIED'
    );
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20224, 'PKG_SOS report does not exist');
  END MARK_VERIFIED;

  PROCEDURE CANCEL_REPORT(
    p_sos_report_id  IN NUMBER,
    p_reason         IN VARCHAR2,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  ) IS
    l_status RESQCITY_APP.SOS_REPORTS.STATUS_CODE%TYPE;
    l_reason VARCHAR2(1000 CHAR) := TRIM(p_reason);
  BEGIN
    REQUIRE_REPORT_ID(p_sos_report_id);
    REQUIRE_ACTOR(p_actor_user_id);
    IF l_reason IS NULL OR LENGTH(l_reason) = 0 THEN
      RAISE_APPLICATION_ERROR(-20225, 'PKG_SOS cancellation reason is required');
    END IF;
    IF LENGTH(l_reason) > 1000 THEN
      RAISE_APPLICATION_ERROR(-20226, 'PKG_SOS cancellation reason exceeds 1000 characters');
    END IF;

    SELECT STATUS_CODE
      INTO l_status
      FROM RESQCITY_APP.SOS_REPORTS
     WHERE SOS_REPORT_ID = p_sos_report_id
       FOR UPDATE;

    IF l_status NOT IN ('RECEIVED', 'VERIFIED') THEN
      RAISE_APPLICATION_ERROR(
        -20227,
        'PKG_SOS only RECEIVED or VERIFIED reports can be cancelled; found ' || l_status
      );
    END IF;

    UPDATE RESQCITY_APP.SOS_REPORTS
       SET STATUS_CODE = 'CANCELLED',
           UPDATED_AT = SYSTIMESTAMP,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE SOS_REPORT_ID = p_sos_report_id;

    RESQCITY_APP.PKG_AUDIT.LOG_EVENT(
      p_entity_type     => 'SOS_REPORT',
      p_entity_id       => p_sos_report_id,
      p_action_type     => 'CANCEL_REPORT',
      p_actor_user_id   => p_actor_user_id,
      p_correlation_id  => TRIM(p_correlation_id),
      p_old_values_json => TO_CLOB('{"status":"' || l_status || '"}'),
      p_new_values_json => TO_CLOB('{"status":"CANCELLED","reason":"provided"}'),
      p_metadata_json   => TO_CLOB('{"package":"PKG_SOS"}')
    );
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20228, 'PKG_SOS report does not exist');
  END CANCEL_REPORT;

END PKG_SOS;
/

SHOW ERRORS PACKAGE RESQCITY_APP.PKG_SOS
SHOW ERRORS PACKAGE BODY RESQCITY_APP.PKG_SOS
PROMPT M2_PKG_SOS|PASS
