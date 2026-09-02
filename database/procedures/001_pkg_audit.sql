-- ResQCity Milestone 2 audit boundary.
--
-- Audit rows intentionally participate in the caller's transaction.  The
-- package contains no transaction-control statements.

CREATE OR REPLACE PACKAGE RESQCITY_APP.PKG_AUDIT AS
  PROCEDURE LOG_EVENT(
    p_entity_type     IN VARCHAR2,
    p_entity_id       IN NUMBER,
    p_action_type     IN VARCHAR2,
    p_actor_user_id   IN NUMBER   DEFAULT NULL,
    p_correlation_id  IN VARCHAR2 DEFAULT NULL,
    p_old_values_json IN CLOB     DEFAULT NULL,
    p_new_values_json IN CLOB     DEFAULT NULL,
    p_metadata_json   IN CLOB     DEFAULT NULL
  );
END PKG_AUDIT;
/

CREATE OR REPLACE PACKAGE BODY RESQCITY_APP.PKG_AUDIT AS

  PROCEDURE REQUIRE_JSON(
    p_value IN CLOB,
    p_label IN VARCHAR2
  ) IS
    l_is_json PLS_INTEGER;
  BEGIN
    IF p_value IS NULL THEN
      RETURN;
    END IF;

    SELECT CASE WHEN p_value IS JSON THEN 1 ELSE 0 END
      INTO l_is_json
      FROM dual;

    IF l_is_json <> 1 THEN
      RAISE_APPLICATION_ERROR(
        -20104,
        'PKG_AUDIT ' || p_label || ' must be valid JSON'
      );
    END IF;
  END REQUIRE_JSON;

  PROCEDURE REQUIRE_ACTOR(p_actor_user_id IN NUMBER) IS
    l_count PLS_INTEGER;
  BEGIN
    IF p_actor_user_id IS NULL THEN
      RETURN;
    END IF;

    SELECT COUNT(*)
      INTO l_count
      FROM RESQCITY_APP.USERS
     WHERE USER_ID = p_actor_user_id;

    IF l_count <> 1 THEN
      RAISE_APPLICATION_ERROR(
        -20105,
        'PKG_AUDIT actor user does not exist: ' || p_actor_user_id
      );
    END IF;
  END REQUIRE_ACTOR;

  PROCEDURE LOG_EVENT(
    p_entity_type     IN VARCHAR2,
    p_entity_id       IN NUMBER,
    p_action_type     IN VARCHAR2,
    p_actor_user_id   IN NUMBER,
    p_correlation_id  IN VARCHAR2,
    p_old_values_json IN CLOB,
    p_new_values_json IN CLOB,
    p_metadata_json   IN CLOB
  ) IS
    l_entity_type    VARCHAR2(128 CHAR);
    l_action_type    VARCHAR2(64 CHAR);
    l_correlation_id VARCHAR2(128 CHAR);
  BEGIN
    l_entity_type := TRIM(p_entity_type);
    l_action_type := TRIM(p_action_type);
    l_correlation_id := TRIM(p_correlation_id);

    IF l_entity_type IS NULL OR LENGTH(l_entity_type) = 0 THEN
      RAISE_APPLICATION_ERROR(-20101, 'PKG_AUDIT entity type is required');
    END IF;
    IF LENGTH(l_entity_type) > 128 THEN
      RAISE_APPLICATION_ERROR(-20101, 'PKG_AUDIT entity type exceeds 128 characters');
    END IF;
    IF p_entity_id IS NULL OR p_entity_id <= 0 THEN
      RAISE_APPLICATION_ERROR(-20102, 'PKG_AUDIT entity id must be positive');
    END IF;
    IF l_action_type IS NULL OR LENGTH(l_action_type) = 0 THEN
      RAISE_APPLICATION_ERROR(-20103, 'PKG_AUDIT action type is required');
    END IF;
    IF LENGTH(l_action_type) > 64 THEN
      RAISE_APPLICATION_ERROR(-20103, 'PKG_AUDIT action type exceeds 64 characters');
    END IF;
    IF p_correlation_id IS NOT NULL AND LENGTH(l_correlation_id) > 128 THEN
      RAISE_APPLICATION_ERROR(-20106, 'PKG_AUDIT correlation id exceeds 128 characters');
    END IF;

    REQUIRE_ACTOR(p_actor_user_id);
    REQUIRE_JSON(p_old_values_json, 'old values');
    REQUIRE_JSON(p_new_values_json, 'new values');
    REQUIRE_JSON(p_metadata_json, 'metadata');

    INSERT INTO RESQCITY_APP.AUDIT_LOG (
      ENTITY_TYPE,
      ENTITY_ID,
      ACTION_TYPE,
      ACTOR_USER_ID,
      OCCURRED_AT,
      CORRELATION_ID,
      OLD_VALUES_JSON,
      NEW_VALUES_JSON,
      METADATA_JSON
    ) VALUES (
      l_entity_type,
      p_entity_id,
      l_action_type,
      p_actor_user_id,
      SYSTIMESTAMP,
      l_correlation_id,
      p_old_values_json,
      p_new_values_json,
      p_metadata_json
    );
  END LOG_EVENT;

END PKG_AUDIT;
/

SHOW ERRORS PACKAGE RESQCITY_APP.PKG_AUDIT
SHOW ERRORS PACKAGE BODY RESQCITY_APP.PKG_AUDIT
PROMPT M2_PKG_AUDIT|PASS
