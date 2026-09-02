-- ResQCity Milestone 2 dispatch state-machine boundary.
--
-- The package is caller-transactional.  It validates a complete transition
-- before changing state, uses a stable lock order, and records audit events
-- only after the corresponding mutation has succeeded.

CREATE OR REPLACE PACKAGE RESQCITY_APP.PKG_DISPATCH AS
  PROCEDURE CREATE_RECOMMENDATION(
    p_incident_id        IN NUMBER,
    p_team_id            IN NUMBER,
    p_responder_id       IN NUMBER,
    p_vehicle_id         IN NUMBER,
    p_actor_user_id      IN NUMBER,
    p_correlation_id     IN VARCHAR2,
    p_dispatch_id        OUT NUMBER,
    p_dispatch_reference OUT VARCHAR2
  );

  PROCEDURE APPROVE_DISPATCH(
    p_dispatch_id    IN NUMBER,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  );

  PROCEDURE MARK_EN_ROUTE(
    p_dispatch_id    IN NUMBER,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  );

  PROCEDURE MARK_ARRIVED(
    p_dispatch_id    IN NUMBER,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  );

  PROCEDURE COMPLETE_DISPATCH(
    p_dispatch_id    IN NUMBER,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  );

  PROCEDURE CANCEL_DISPATCH(
    p_dispatch_id    IN NUMBER,
    p_reason         IN VARCHAR2,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  );
END PKG_DISPATCH;
/

CREATE OR REPLACE PACKAGE BODY RESQCITY_APP.PKG_DISPATCH AS

  PROCEDURE REQUIRE_ACTOR(p_actor_user_id IN NUMBER) IS
    l_status RESQCITY_APP.USERS.STATUS_CODE%TYPE;
  BEGIN
    IF p_actor_user_id IS NULL OR p_actor_user_id <= 0 THEN
      RAISE_APPLICATION_ERROR(-20501, 'PKG_DISPATCH actor user id is required');
    END IF;

    SELECT STATUS_CODE
      INTO l_status
      FROM RESQCITY_APP.USERS
     WHERE USER_ID = p_actor_user_id;

    IF l_status <> 'ACTIVE' THEN
      RAISE_APPLICATION_ERROR(-20502, 'PKG_DISPATCH actor user is not active');
    END IF;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20503, 'PKG_DISPATCH actor user does not exist');
  END REQUIRE_ACTOR;

  PROCEDURE REQUIRE_CORRELATION(p_correlation_id IN VARCHAR2) IS
  BEGIN
    IF p_correlation_id IS NOT NULL AND LENGTH(TRIM(p_correlation_id)) > 128 THEN
      RAISE_APPLICATION_ERROR(-20504, 'PKG_DISPATCH correlation id exceeds 128 characters');
    END IF;
  END REQUIRE_CORRELATION;

  PROCEDURE REQUIRE_ID(
    p_id    IN NUMBER,
    p_label IN VARCHAR2
  ) IS
  BEGIN
    IF p_id IS NULL OR p_id <= 0 THEN
      RAISE_APPLICATION_ERROR(-20510, 'PKG_DISPATCH ' || p_label || ' must be positive');
    END IF;
  END REQUIRE_ID;

  PROCEDURE REQUIRE_OPTIONAL_ID(
    p_id    IN NUMBER,
    p_label IN VARCHAR2
  ) IS
  BEGIN
    IF p_id IS NOT NULL THEN
      REQUIRE_ID(p_id, p_label);
    END IF;
  END REQUIRE_OPTIONAL_ID;

  PROCEDURE REQUIRE_REASON(p_reason IN VARCHAR2) IS
    l_reason VARCHAR2(4000 CHAR) := TRIM(p_reason);
  BEGIN
    IF l_reason IS NULL OR LENGTH(l_reason) = 0 THEN
      RAISE_APPLICATION_ERROR(-20511, 'PKG_DISPATCH cancellation reason is required');
    END IF;
    IF LENGTH(l_reason) > 1000 THEN
      RAISE_APPLICATION_ERROR(-20512, 'PKG_DISPATCH cancellation reason exceeds 1000 characters');
    END IF;
  END REQUIRE_REASON;

  PROCEDURE LOCK_DISPATCH(
    p_dispatch_id  IN  NUMBER,
    p_status       OUT VARCHAR2,
    p_incident_id  OUT NUMBER,
    p_team_id      OUT NUMBER,
    p_responder_id OUT NUMBER,
    p_vehicle_id   OUT NUMBER
  ) IS
  BEGIN
    SELECT STATUS_CODE,
           INCIDENT_ID,
           TEAM_ID,
           RESPONDER_ID,
           VEHICLE_ID
      INTO p_status,
           p_incident_id,
           p_team_id,
           p_responder_id,
           p_vehicle_id
      FROM RESQCITY_APP.DISPATCHES
     WHERE DISPATCH_ID = p_dispatch_id
       FOR UPDATE;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20513, 'PKG_DISPATCH dispatch does not exist: ' || p_dispatch_id);
  END LOCK_DISPATCH;

  PROCEDURE LOCK_INCIDENT(
    p_incident_id IN  NUMBER,
    p_status      OUT VARCHAR2
  ) IS
  BEGIN
    SELECT STATUS_CODE
      INTO p_status
      FROM RESQCITY_APP.INCIDENTS
     WHERE INCIDENT_ID = p_incident_id
       FOR UPDATE;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20514, 'PKG_DISPATCH incident does not exist: ' || p_incident_id);
  END LOCK_INCIDENT;

  PROCEDURE LOCK_TEAM(
    p_team_id IN  NUMBER,
    p_status  OUT VARCHAR2
  ) IS
  BEGIN
    SELECT STATUS_CODE
      INTO p_status
      FROM RESQCITY_APP.RESPONDER_TEAMS
     WHERE TEAM_ID = p_team_id
       FOR UPDATE;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20515, 'PKG_DISPATCH team does not exist: ' || p_team_id);
  END LOCK_TEAM;

  PROCEDURE LOCK_RESPONDER(
    p_responder_id IN  NUMBER,
    p_team_id      OUT NUMBER,
    p_status       OUT VARCHAR2
  ) IS
  BEGIN
    SELECT TEAM_ID, STATUS_CODE
      INTO p_team_id, p_status
      FROM RESQCITY_APP.RESPONDERS
     WHERE RESPONDER_ID = p_responder_id
       FOR UPDATE;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20516, 'PKG_DISPATCH responder does not exist: ' || p_responder_id);
  END LOCK_RESPONDER;

  PROCEDURE LOCK_VEHICLE(
    p_vehicle_id IN  NUMBER,
    p_team_id    OUT NUMBER,
    p_status     OUT VARCHAR2
  ) IS
  BEGIN
    SELECT TEAM_ID, STATUS_CODE
      INTO p_team_id, p_status
      FROM RESQCITY_APP.VEHICLES
     WHERE VEHICLE_ID = p_vehicle_id
       FOR UPDATE;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20517, 'PKG_DISPATCH vehicle does not exist: ' || p_vehicle_id);
  END LOCK_VEHICLE;

  PROCEDURE REQUIRE_ACTIVE_INCIDENT(
    p_incident_id IN NUMBER,
    p_status      IN VARCHAR2
  ) IS
  BEGIN
    IF p_status IS NULL OR p_status NOT IN ('OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS') THEN
      RAISE_APPLICATION_ERROR(
        -20518,
        'PKG_DISPATCH incident is not active: ' || p_incident_id
      );
    END IF;
  END REQUIRE_ACTIVE_INCIDENT;

  PROCEDURE REQUIRE_DISPATCH_STATE(
    p_dispatch_id IN NUMBER,
    p_actual      IN VARCHAR2,
    p_expected    IN VARCHAR2
  ) IS
  BEGIN
    IF p_actual IS NULL OR p_actual <> p_expected THEN
      RAISE_APPLICATION_ERROR(
        -20519,
        'PKG_DISPATCH expected ' || p_expected || ' for dispatch ' || p_dispatch_id
        || ', found ' || COALESCE(p_actual, 'NULL')
      );
    END IF;
  END REQUIRE_DISPATCH_STATE;

  PROCEDURE REQUIRE_ALL_ASSETS(
    p_team_id      IN NUMBER,
    p_responder_id IN NUMBER,
    p_vehicle_id   IN NUMBER
  ) IS
  BEGIN
    REQUIRE_ID(p_team_id, 'team id');
    REQUIRE_ID(p_responder_id, 'responder id');
    REQUIRE_ID(p_vehicle_id, 'vehicle id');
  END REQUIRE_ALL_ASSETS;

  PROCEDURE REQUIRE_ASSET_CONSISTENCY(
    p_team_id          IN NUMBER,
    p_responder_team_id IN NUMBER,
    p_vehicle_team_id   IN NUMBER
  ) IS
  BEGIN
    IF p_team_id IS NOT NULL AND p_responder_team_id IS NOT NULL
       AND p_team_id <> p_responder_team_id THEN
      RAISE_APPLICATION_ERROR(-20520, 'PKG_DISPATCH responder/team assignment does not match');
    END IF;
    IF p_team_id IS NOT NULL AND p_vehicle_team_id IS NOT NULL
       AND p_team_id <> p_vehicle_team_id THEN
      RAISE_APPLICATION_ERROR(-20521, 'PKG_DISPATCH vehicle/team assignment does not match');
    END IF;
  END REQUIRE_ASSET_CONSISTENCY;

  PROCEDURE VALIDATE_DISPATCH_ALLOCATIONS(p_dispatch_id IN NUMBER) IS
    l_inventory_reserved NUMBER;
    l_unissued           NUMBER;
  BEGIN
    -- Allocation rows and their inventory holders are locked by allocation id,
    -- then by inventory id, before any transition mutation begins.
    FOR l_allocation IN (
      SELECT ALLOCATION_ID,
             INVENTORY_ID,
             QUANTITY_RESERVED,
             QUANTITY_ISSUED,
             STATUS_CODE
        FROM RESQCITY_APP.DISPATCH_RESOURCE_ALLOCATIONS
       WHERE DISPATCH_ID = p_dispatch_id
       ORDER BY ALLOCATION_ID
       FOR UPDATE
    ) LOOP
      IF l_allocation.STATUS_CODE NOT IN ('RESERVED', 'ISSUED', 'RELEASED', 'CANCELLED') THEN
        RAISE_APPLICATION_ERROR(
          -20522,
          'PKG_DISPATCH allocation has an unsupported status: '
          || l_allocation.ALLOCATION_ID
        );
      END IF;
      IF l_allocation.QUANTITY_RESERVED <= 0
         OR l_allocation.QUANTITY_ISSUED < 0
         OR l_allocation.QUANTITY_ISSUED > l_allocation.QUANTITY_RESERVED THEN
        RAISE_APPLICATION_ERROR(
          -20523,
          'PKG_DISPATCH allocation quantity invariant failed: '
          || l_allocation.ALLOCATION_ID
        );
      END IF;

      SELECT QUANTITY_RESERVED
        INTO l_inventory_reserved
        FROM RESQCITY_APP.RESOURCE_INVENTORY
       WHERE INVENTORY_ID = l_allocation.INVENTORY_ID
         FOR UPDATE;

      l_unissued := l_allocation.QUANTITY_RESERVED - l_allocation.QUANTITY_ISSUED;
      IF l_allocation.STATUS_CODE IN ('RESERVED', 'ISSUED')
         AND l_inventory_reserved < l_unissued THEN
        RAISE_APPLICATION_ERROR(
          -20524,
          'PKG_DISPATCH allocation reservation is not backed by inventory: '
          || l_allocation.ALLOCATION_ID
        );
      END IF;
    END LOOP;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20525, 'PKG_DISPATCH allocation inventory row does not exist');
  END VALIDATE_DISPATCH_ALLOCATIONS;

  FUNCTION HAS_ACTIVE_TEAM_ASSIGNMENT(
    p_dispatch_id IN NUMBER,
    p_team_id     IN NUMBER
  ) RETURN BOOLEAN IS
    l_count PLS_INTEGER;
  BEGIN
    SELECT COUNT(*)
      INTO l_count
      FROM RESQCITY_APP.DISPATCHES
     WHERE DISPATCH_ID <> p_dispatch_id
       AND TEAM_ID = p_team_id
       AND STATUS_CODE IN ('APPROVED', 'EN_ROUTE', 'ARRIVED');
    RETURN l_count > 0;
  END HAS_ACTIVE_TEAM_ASSIGNMENT;

  FUNCTION HAS_ACTIVE_RESPONDER_ASSIGNMENT(
    p_dispatch_id  IN NUMBER,
    p_responder_id IN NUMBER
  ) RETURN BOOLEAN IS
    l_count PLS_INTEGER;
  BEGIN
    SELECT COUNT(*)
      INTO l_count
      FROM RESQCITY_APP.DISPATCHES
     WHERE DISPATCH_ID <> p_dispatch_id
       AND RESPONDER_ID = p_responder_id
       AND STATUS_CODE IN ('APPROVED', 'EN_ROUTE', 'ARRIVED');
    RETURN l_count > 0;
  END HAS_ACTIVE_RESPONDER_ASSIGNMENT;

  FUNCTION HAS_ACTIVE_VEHICLE_ASSIGNMENT(
    p_dispatch_id IN NUMBER,
    p_vehicle_id  IN NUMBER
  ) RETURN BOOLEAN IS
    l_count PLS_INTEGER;
  BEGIN
    SELECT COUNT(*)
      INTO l_count
      FROM RESQCITY_APP.DISPATCHES
     WHERE DISPATCH_ID <> p_dispatch_id
       AND VEHICLE_ID = p_vehicle_id
       AND STATUS_CODE IN ('APPROVED', 'EN_ROUTE', 'ARRIVED');
    RETURN l_count > 0;
  END HAS_ACTIVE_VEHICLE_ASSIGNMENT;

  PROCEDURE AUDIT_DISPATCH(
    p_entity_type    IN VARCHAR2,
    p_entity_id      IN NUMBER,
    p_action_type    IN VARCHAR2,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2,
    p_old_values     IN CLOB,
    p_new_values     IN CLOB
  ) IS
  BEGIN
    RESQCITY_APP.PKG_AUDIT.LOG_EVENT(
      p_entity_type     => p_entity_type,
      p_entity_id       => p_entity_id,
      p_action_type     => p_action_type,
      p_actor_user_id   => p_actor_user_id,
      p_correlation_id  => TRIM(p_correlation_id),
      p_old_values_json => p_old_values,
      p_new_values_json => p_new_values,
      p_metadata_json   => TO_CLOB('{"package":"PKG_DISPATCH"}')
    );
  END AUDIT_DISPATCH;

  PROCEDURE CREATE_RECOMMENDATION(
    p_incident_id        IN NUMBER,
    p_team_id            IN NUMBER,
    p_responder_id       IN NUMBER,
    p_vehicle_id         IN NUMBER,
    p_actor_user_id      IN NUMBER,
    p_correlation_id     IN VARCHAR2,
    p_dispatch_id        OUT NUMBER,
    p_dispatch_reference OUT VARCHAR2
  ) IS
    l_incident_status    VARCHAR2(64 CHAR);
    l_team_status        VARCHAR2(64 CHAR);
    l_responder_team_id  NUMBER;
    l_responder_status   VARCHAR2(64 CHAR);
    l_vehicle_team_id    NUMBER;
    l_vehicle_status     VARCHAR2(64 CHAR);
    l_now                TIMESTAMP(6) WITH TIME ZONE := SYSTIMESTAMP;
  BEGIN
    p_dispatch_id := NULL;
    p_dispatch_reference := NULL;
    REQUIRE_ID(p_incident_id, 'incident id');
    REQUIRE_OPTIONAL_ID(p_team_id, 'team id');
    REQUIRE_OPTIONAL_ID(p_responder_id, 'responder id');
    REQUIRE_OPTIONAL_ID(p_vehicle_id, 'vehicle id');
    REQUIRE_ACTOR(p_actor_user_id);
    REQUIRE_CORRELATION(p_correlation_id);

    -- Recommendation lock order begins with the incident, followed by the
    -- selected team, responder, and vehicle.
    LOCK_INCIDENT(p_incident_id, l_incident_status);
    REQUIRE_ACTIVE_INCIDENT(p_incident_id, l_incident_status);

    IF p_team_id IS NOT NULL THEN
      LOCK_TEAM(p_team_id, l_team_status);
    END IF;
    IF p_responder_id IS NOT NULL THEN
      LOCK_RESPONDER(p_responder_id, l_responder_team_id, l_responder_status);
    END IF;
    IF p_vehicle_id IS NOT NULL THEN
      LOCK_VEHICLE(p_vehicle_id, l_vehicle_team_id, l_vehicle_status);
    END IF;
    REQUIRE_ASSET_CONSISTENCY(p_team_id, l_responder_team_id, l_vehicle_team_id);

    INSERT INTO RESQCITY_APP.DISPATCHES (
      DISPATCH_REFERENCE,
      INCIDENT_ID,
      TEAM_ID,
      RESPONDER_ID,
      VEHICLE_ID,
      STATUS_CODE,
      REQUESTED_AT,
      RECOMMENDED_BY_USER_ID,
      CREATED_AT,
      UPDATED_AT,
      CREATED_BY_USER_ID,
      UPDATED_BY_USER_ID
    ) VALUES (
      'DSP-' || RAWTOHEX(SYS_GUID()),
      p_incident_id,
      p_team_id,
      p_responder_id,
      p_vehicle_id,
      'RECOMMENDED',
      l_now,
      p_actor_user_id,
      l_now,
      l_now,
      p_actor_user_id,
      p_actor_user_id
    ) RETURNING DISPATCH_ID, DISPATCH_REFERENCE
         INTO p_dispatch_id, p_dispatch_reference;

    AUDIT_DISPATCH(
      p_entity_type    => 'DISPATCH',
      p_entity_id      => p_dispatch_id,
      p_action_type    => 'CREATE_RECOMMENDATION',
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_old_values     => TO_CLOB('{}'),
      p_new_values     => TO_CLOB('{"status":"RECOMMENDED"}')
    );
  END CREATE_RECOMMENDATION;

  PROCEDURE APPROVE_DISPATCH(
    p_dispatch_id    IN NUMBER,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  ) IS
    l_dispatch_status   VARCHAR2(64 CHAR);
    l_incident_id       NUMBER;
    l_team_id           NUMBER;
    l_responder_id      NUMBER;
    l_vehicle_id        NUMBER;
    l_incident_status   VARCHAR2(64 CHAR);
    l_team_status       VARCHAR2(64 CHAR);
    l_responder_team_id NUMBER;
    l_responder_status  VARCHAR2(64 CHAR);
    l_vehicle_team_id   NUMBER;
    l_vehicle_status    VARCHAR2(64 CHAR);
    l_incident_changed  BOOLEAN;
    l_now               TIMESTAMP(6) WITH TIME ZONE := SYSTIMESTAMP;
  BEGIN
    REQUIRE_ID(p_dispatch_id, 'dispatch id');
    REQUIRE_ACTOR(p_actor_user_id);
    REQUIRE_CORRELATION(p_correlation_id);

    -- Approval lock order: dispatch, incident, team, responder, vehicle,
    -- allocation rows, then their inventory holders.
    LOCK_DISPATCH(
      p_dispatch_id  => p_dispatch_id,
      p_status       => l_dispatch_status,
      p_incident_id  => l_incident_id,
      p_team_id      => l_team_id,
      p_responder_id => l_responder_id,
      p_vehicle_id   => l_vehicle_id
    );
    REQUIRE_DISPATCH_STATE(p_dispatch_id, l_dispatch_status, 'RECOMMENDED');
    REQUIRE_ALL_ASSETS(l_team_id, l_responder_id, l_vehicle_id);

    LOCK_INCIDENT(l_incident_id, l_incident_status);
    REQUIRE_ACTIVE_INCIDENT(l_incident_id, l_incident_status);
    LOCK_TEAM(l_team_id, l_team_status);
    LOCK_RESPONDER(l_responder_id, l_responder_team_id, l_responder_status);
    LOCK_VEHICLE(l_vehicle_id, l_vehicle_team_id, l_vehicle_status);
    REQUIRE_ASSET_CONSISTENCY(l_team_id, l_responder_team_id, l_vehicle_team_id);

    IF l_team_status <> 'ACTIVE' THEN
      RAISE_APPLICATION_ERROR(-20526, 'PKG_DISPATCH team is not ACTIVE');
    END IF;
    IF l_responder_status <> 'AVAILABLE' THEN
      RAISE_APPLICATION_ERROR(-20527, 'PKG_DISPATCH responder is not AVAILABLE');
    END IF;
    IF l_vehicle_status <> 'AVAILABLE' THEN
      RAISE_APPLICATION_ERROR(-20528, 'PKG_DISPATCH vehicle is not AVAILABLE');
    END IF;

    VALIDATE_DISPATCH_ALLOCATIONS(p_dispatch_id);
    l_incident_changed := l_incident_status <> 'IN_PROGRESS';

    UPDATE RESQCITY_APP.DISPATCHES
       SET STATUS_CODE = 'APPROVED',
           APPROVED_BY_USER_ID = p_actor_user_id,
           APPROVED_AT = l_now,
           UPDATED_AT = l_now,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE DISPATCH_ID = p_dispatch_id;

    UPDATE RESQCITY_APP.RESPONDER_TEAMS
       SET STATUS_CODE = 'DEPLOYED',
           UPDATED_AT = l_now,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE TEAM_ID = l_team_id;

    UPDATE RESQCITY_APP.RESPONDERS
       SET STATUS_CODE = 'ASSIGNED',
           UPDATED_AT = l_now,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE RESPONDER_ID = l_responder_id;

    UPDATE RESQCITY_APP.VEHICLES
       SET STATUS_CODE = 'ASSIGNED',
           UPDATED_AT = l_now,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE VEHICLE_ID = l_vehicle_id;

    IF l_incident_changed THEN
      UPDATE RESQCITY_APP.INCIDENTS
         SET STATUS_CODE = 'IN_PROGRESS',
             UPDATED_AT = l_now,
             UPDATED_BY_USER_ID = p_actor_user_id
       WHERE INCIDENT_ID = l_incident_id;

      INSERT INTO RESQCITY_APP.INCIDENT_STATUS_HISTORY (
        INCIDENT_ID,
        STATUS_CODE,
        PRIOR_STATUS_CODE,
        CHANGED_AT,
        CHANGED_BY_USER_ID,
        CHANGE_REASON
      ) VALUES (
        l_incident_id,
        'IN_PROGRESS',
        l_incident_status,
        l_now,
        p_actor_user_id,
        'Dispatch approved'
      );
    END IF;

    AUDIT_DISPATCH(
      p_entity_type    => 'DISPATCH',
      p_entity_id      => p_dispatch_id,
      p_action_type    => 'APPROVE_DISPATCH',
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_old_values     => TO_CLOB('{"status":"RECOMMENDED"}'),
      p_new_values     => TO_CLOB('{"status":"APPROVED"}')
    );
    AUDIT_DISPATCH(
      p_entity_type    => 'RESPONDER_TEAM',
      p_entity_id      => l_team_id,
      p_action_type    => 'DEPLOY_TEAM',
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_old_values     => TO_CLOB('{"status":"ACTIVE"}'),
      p_new_values     => TO_CLOB('{"status":"DEPLOYED"}')
    );
    AUDIT_DISPATCH(
      p_entity_type    => 'RESPONDER',
      p_entity_id      => l_responder_id,
      p_action_type    => 'ASSIGN_RESPONDER',
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_old_values     => TO_CLOB('{"status":"AVAILABLE"}'),
      p_new_values     => TO_CLOB('{"status":"ASSIGNED"}')
    );
    AUDIT_DISPATCH(
      p_entity_type    => 'VEHICLE',
      p_entity_id      => l_vehicle_id,
      p_action_type    => 'ASSIGN_VEHICLE',
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_old_values     => TO_CLOB('{"status":"AVAILABLE"}'),
      p_new_values     => TO_CLOB('{"status":"ASSIGNED"}')
    );
    IF l_incident_changed THEN
      AUDIT_DISPATCH(
        p_entity_type    => 'INCIDENT',
        p_entity_id      => l_incident_id,
        p_action_type    => 'DISPATCH_APPROVED',
        p_actor_user_id  => p_actor_user_id,
        p_correlation_id => p_correlation_id,
        p_old_values     => TO_CLOB('{"status":"' || l_incident_status || '"}'),
        p_new_values     => TO_CLOB('{"status":"IN_PROGRESS"}')
      );
    END IF;
  END APPROVE_DISPATCH;

  PROCEDURE MARK_EN_ROUTE(
    p_dispatch_id    IN NUMBER,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  ) IS
    l_dispatch_status   VARCHAR2(64 CHAR);
    l_incident_id       NUMBER;
    l_team_id           NUMBER;
    l_responder_id      NUMBER;
    l_vehicle_id        NUMBER;
    l_team_status       VARCHAR2(64 CHAR);
    l_responder_team_id NUMBER;
    l_responder_status  VARCHAR2(64 CHAR);
    l_vehicle_team_id   NUMBER;
    l_vehicle_status    VARCHAR2(64 CHAR);
    l_now               TIMESTAMP(6) WITH TIME ZONE := SYSTIMESTAMP;
  BEGIN
    REQUIRE_ID(p_dispatch_id, 'dispatch id');
    REQUIRE_ACTOR(p_actor_user_id);
    REQUIRE_CORRELATION(p_correlation_id);
    LOCK_DISPATCH(
      p_dispatch_id  => p_dispatch_id,
      p_status       => l_dispatch_status,
      p_incident_id  => l_incident_id,
      p_team_id      => l_team_id,
      p_responder_id => l_responder_id,
      p_vehicle_id   => l_vehicle_id
    );
    REQUIRE_DISPATCH_STATE(p_dispatch_id, l_dispatch_status, 'APPROVED');
    REQUIRE_ALL_ASSETS(l_team_id, l_responder_id, l_vehicle_id);
    LOCK_TEAM(l_team_id, l_team_status);
    LOCK_RESPONDER(l_responder_id, l_responder_team_id, l_responder_status);
    LOCK_VEHICLE(l_vehicle_id, l_vehicle_team_id, l_vehicle_status);
    REQUIRE_ASSET_CONSISTENCY(l_team_id, l_responder_team_id, l_vehicle_team_id);
    IF l_team_status <> 'DEPLOYED' THEN
      RAISE_APPLICATION_ERROR(-20529, 'PKG_DISPATCH team is not DEPLOYED');
    END IF;
    IF l_responder_status <> 'ASSIGNED' THEN
      RAISE_APPLICATION_ERROR(-20530, 'PKG_DISPATCH responder is not ASSIGNED');
    END IF;
    IF l_vehicle_status <> 'ASSIGNED' THEN
      RAISE_APPLICATION_ERROR(-20531, 'PKG_DISPATCH vehicle is not ASSIGNED');
    END IF;

    UPDATE RESQCITY_APP.DISPATCHES
       SET STATUS_CODE = 'EN_ROUTE',
           DEPARTED_AT = l_now,
           UPDATED_AT = l_now,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE DISPATCH_ID = p_dispatch_id;
    UPDATE RESQCITY_APP.RESPONDERS
       SET STATUS_CODE = 'EN_ROUTE',
           UPDATED_AT = l_now,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE RESPONDER_ID = l_responder_id;
    UPDATE RESQCITY_APP.VEHICLES
       SET STATUS_CODE = 'EN_ROUTE',
           UPDATED_AT = l_now,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE VEHICLE_ID = l_vehicle_id;

    AUDIT_DISPATCH(
      p_entity_type    => 'DISPATCH',
      p_entity_id      => p_dispatch_id,
      p_action_type    => 'MARK_EN_ROUTE',
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_old_values     => TO_CLOB('{"status":"APPROVED"}'),
      p_new_values     => TO_CLOB('{"status":"EN_ROUTE"}')
    );
    AUDIT_DISPATCH(
      p_entity_type    => 'RESPONDER',
      p_entity_id      => l_responder_id,
      p_action_type    => 'RESPONDER_EN_ROUTE',
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_old_values     => TO_CLOB('{"status":"ASSIGNED"}'),
      p_new_values     => TO_CLOB('{"status":"EN_ROUTE"}')
    );
    AUDIT_DISPATCH(
      p_entity_type    => 'VEHICLE',
      p_entity_id      => l_vehicle_id,
      p_action_type    => 'VEHICLE_EN_ROUTE',
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_old_values     => TO_CLOB('{"status":"ASSIGNED"}'),
      p_new_values     => TO_CLOB('{"status":"EN_ROUTE"}')
    );
  END MARK_EN_ROUTE;

  PROCEDURE MARK_ARRIVED(
    p_dispatch_id    IN NUMBER,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  ) IS
    l_dispatch_status   VARCHAR2(64 CHAR);
    l_incident_id       NUMBER;
    l_team_id           NUMBER;
    l_responder_id      NUMBER;
    l_vehicle_id        NUMBER;
    l_team_status       VARCHAR2(64 CHAR);
    l_responder_team_id NUMBER;
    l_responder_status  VARCHAR2(64 CHAR);
    l_vehicle_team_id   NUMBER;
    l_vehicle_status    VARCHAR2(64 CHAR);
    l_now               TIMESTAMP(6) WITH TIME ZONE := SYSTIMESTAMP;
  BEGIN
    REQUIRE_ID(p_dispatch_id, 'dispatch id');
    REQUIRE_ACTOR(p_actor_user_id);
    REQUIRE_CORRELATION(p_correlation_id);
    LOCK_DISPATCH(
      p_dispatch_id  => p_dispatch_id,
      p_status       => l_dispatch_status,
      p_incident_id  => l_incident_id,
      p_team_id      => l_team_id,
      p_responder_id => l_responder_id,
      p_vehicle_id   => l_vehicle_id
    );
    REQUIRE_DISPATCH_STATE(p_dispatch_id, l_dispatch_status, 'EN_ROUTE');
    REQUIRE_ALL_ASSETS(l_team_id, l_responder_id, l_vehicle_id);
    LOCK_TEAM(l_team_id, l_team_status);
    LOCK_RESPONDER(l_responder_id, l_responder_team_id, l_responder_status);
    LOCK_VEHICLE(l_vehicle_id, l_vehicle_team_id, l_vehicle_status);
    REQUIRE_ASSET_CONSISTENCY(l_team_id, l_responder_team_id, l_vehicle_team_id);
    IF l_team_status <> 'DEPLOYED' THEN
      RAISE_APPLICATION_ERROR(-20532, 'PKG_DISPATCH team is not DEPLOYED');
    END IF;
    IF l_responder_status <> 'EN_ROUTE' THEN
      RAISE_APPLICATION_ERROR(-20533, 'PKG_DISPATCH responder is not EN_ROUTE');
    END IF;
    IF l_vehicle_status <> 'EN_ROUTE' THEN
      RAISE_APPLICATION_ERROR(-20534, 'PKG_DISPATCH vehicle is not EN_ROUTE');
    END IF;

    UPDATE RESQCITY_APP.DISPATCHES
       SET STATUS_CODE = 'ARRIVED',
           ARRIVED_AT = l_now,
           UPDATED_AT = l_now,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE DISPATCH_ID = p_dispatch_id;
    UPDATE RESQCITY_APP.RESPONDERS
       SET STATUS_CODE = 'ON_SCENE',
           UPDATED_AT = l_now,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE RESPONDER_ID = l_responder_id;

    AUDIT_DISPATCH(
      p_entity_type    => 'DISPATCH',
      p_entity_id      => p_dispatch_id,
      p_action_type    => 'MARK_ARRIVED',
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_old_values     => TO_CLOB('{"status":"EN_ROUTE"}'),
      p_new_values     => TO_CLOB('{"status":"ARRIVED"}')
    );
    AUDIT_DISPATCH(
      p_entity_type    => 'RESPONDER',
      p_entity_id      => l_responder_id,
      p_action_type    => 'RESPONDER_ON_SCENE',
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_old_values     => TO_CLOB('{"status":"EN_ROUTE"}'),
      p_new_values     => TO_CLOB('{"status":"ON_SCENE"}')
    );
  END MARK_ARRIVED;

  PROCEDURE COMPLETE_DISPATCH(
    p_dispatch_id    IN NUMBER,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  ) IS
    l_dispatch_status   VARCHAR2(64 CHAR);
    l_incident_id       NUMBER;
    l_team_id           NUMBER;
    l_responder_id      NUMBER;
    l_vehicle_id        NUMBER;
    l_team_status       VARCHAR2(64 CHAR);
    l_responder_team_id NUMBER;
    l_responder_status  VARCHAR2(64 CHAR);
    l_vehicle_team_id   NUMBER;
    l_vehicle_status    VARCHAR2(64 CHAR);
    l_release_team      BOOLEAN;
    l_release_responder BOOLEAN;
    l_release_vehicle   BOOLEAN;
    l_now               TIMESTAMP(6) WITH TIME ZONE := SYSTIMESTAMP;
  BEGIN
    REQUIRE_ID(p_dispatch_id, 'dispatch id');
    REQUIRE_ACTOR(p_actor_user_id);
    REQUIRE_CORRELATION(p_correlation_id);
    LOCK_DISPATCH(
      p_dispatch_id  => p_dispatch_id,
      p_status       => l_dispatch_status,
      p_incident_id  => l_incident_id,
      p_team_id      => l_team_id,
      p_responder_id => l_responder_id,
      p_vehicle_id   => l_vehicle_id
    );
    -- This check is intentionally before every data-changing statement so an
    -- invalid terminal transition cannot leave a partial state.
    REQUIRE_DISPATCH_STATE(p_dispatch_id, l_dispatch_status, 'ARRIVED');
    REQUIRE_ALL_ASSETS(l_team_id, l_responder_id, l_vehicle_id);
    LOCK_TEAM(l_team_id, l_team_status);
    LOCK_RESPONDER(l_responder_id, l_responder_team_id, l_responder_status);
    LOCK_VEHICLE(l_vehicle_id, l_vehicle_team_id, l_vehicle_status);
    REQUIRE_ASSET_CONSISTENCY(l_team_id, l_responder_team_id, l_vehicle_team_id);
    IF l_team_status <> 'DEPLOYED' THEN
      RAISE_APPLICATION_ERROR(-20535, 'PKG_DISPATCH team is not DEPLOYED');
    END IF;
    IF l_responder_status <> 'ON_SCENE' THEN
      RAISE_APPLICATION_ERROR(-20536, 'PKG_DISPATCH responder is not ON_SCENE');
    END IF;
    IF l_vehicle_status NOT IN ('EN_ROUTE', 'ASSIGNED') THEN
      RAISE_APPLICATION_ERROR(-20537, 'PKG_DISPATCH vehicle is not allocated to the dispatch');
    END IF;

    VALIDATE_DISPATCH_ALLOCATIONS(p_dispatch_id);
    l_release_team := NOT HAS_ACTIVE_TEAM_ASSIGNMENT(p_dispatch_id, l_team_id);
    l_release_responder := NOT HAS_ACTIVE_RESPONDER_ASSIGNMENT(p_dispatch_id, l_responder_id);
    l_release_vehicle := NOT HAS_ACTIVE_VEHICLE_ASSIGNMENT(p_dispatch_id, l_vehicle_id);

    UPDATE RESQCITY_APP.DISPATCHES
       SET STATUS_CODE = 'COMPLETED',
           COMPLETED_AT = l_now,
           UPDATED_AT = l_now,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE DISPATCH_ID = p_dispatch_id;

    IF l_release_team THEN
      UPDATE RESQCITY_APP.RESPONDER_TEAMS
         SET STATUS_CODE = 'ACTIVE',
             UPDATED_AT = l_now,
             UPDATED_BY_USER_ID = p_actor_user_id
       WHERE TEAM_ID = l_team_id;
    END IF;
    IF l_release_responder THEN
      UPDATE RESQCITY_APP.RESPONDERS
         SET STATUS_CODE = 'AVAILABLE',
             UPDATED_AT = l_now,
             UPDATED_BY_USER_ID = p_actor_user_id
       WHERE RESPONDER_ID = l_responder_id;
    END IF;
    IF l_release_vehicle THEN
      UPDATE RESQCITY_APP.VEHICLES
         SET STATUS_CODE = 'AVAILABLE',
             UPDATED_AT = l_now,
             UPDATED_BY_USER_ID = p_actor_user_id
       WHERE VEHICLE_ID = l_vehicle_id;
    END IF;

    FOR l_allocation IN (
      SELECT ALLOCATION_ID
        FROM RESQCITY_APP.DISPATCH_RESOURCE_ALLOCATIONS
       WHERE DISPATCH_ID = p_dispatch_id
         AND STATUS_CODE = 'RESERVED'
       ORDER BY ALLOCATION_ID
    ) LOOP
      RESQCITY_APP.PKG_RESOURCE.RELEASE_RESERVATION(
        p_allocation_id  => l_allocation.ALLOCATION_ID,
        p_actor_user_id  => p_actor_user_id,
        p_correlation_id => p_correlation_id
      );
    END LOOP;

    AUDIT_DISPATCH(
      p_entity_type    => 'DISPATCH',
      p_entity_id      => p_dispatch_id,
      p_action_type    => 'COMPLETE_DISPATCH',
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_old_values     => TO_CLOB('{"status":"ARRIVED"}'),
      p_new_values     => TO_CLOB('{"status":"COMPLETED"}')
    );
    IF l_release_team THEN
      AUDIT_DISPATCH(
        p_entity_type    => 'RESPONDER_TEAM',
        p_entity_id      => l_team_id,
        p_action_type    => 'RELEASE_TEAM',
        p_actor_user_id  => p_actor_user_id,
        p_correlation_id => p_correlation_id,
        p_old_values     => TO_CLOB('{"status":"DEPLOYED"}'),
        p_new_values     => TO_CLOB('{"status":"ACTIVE"}')
      );
    END IF;
    IF l_release_responder THEN
      AUDIT_DISPATCH(
        p_entity_type    => 'RESPONDER',
        p_entity_id      => l_responder_id,
        p_action_type    => 'RELEASE_RESPONDER',
        p_actor_user_id  => p_actor_user_id,
        p_correlation_id => p_correlation_id,
        p_old_values     => TO_CLOB('{"status":"ON_SCENE"}'),
        p_new_values     => TO_CLOB('{"status":"AVAILABLE"}')
      );
    END IF;
    IF l_release_vehicle THEN
      AUDIT_DISPATCH(
        p_entity_type    => 'VEHICLE',
        p_entity_id      => l_vehicle_id,
        p_action_type    => 'RELEASE_VEHICLE',
        p_actor_user_id  => p_actor_user_id,
        p_correlation_id => p_correlation_id,
        p_old_values     => TO_CLOB('{"status":"allocated"}'),
        p_new_values     => TO_CLOB('{"status":"AVAILABLE"}')
      );
    END IF;
  END COMPLETE_DISPATCH;

  PROCEDURE CANCEL_DISPATCH(
    p_dispatch_id    IN NUMBER,
    p_reason         IN VARCHAR2,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  ) IS
    l_dispatch_status   VARCHAR2(64 CHAR);
    l_incident_id       NUMBER;
    l_team_id           NUMBER;
    l_responder_id      NUMBER;
    l_vehicle_id        NUMBER;
    l_team_status       VARCHAR2(64 CHAR);
    l_responder_team_id NUMBER;
    l_responder_status  VARCHAR2(64 CHAR);
    l_vehicle_team_id   NUMBER;
    l_vehicle_status    VARCHAR2(64 CHAR);
    l_reason            VARCHAR2(4000 CHAR) := TRIM(p_reason);
    l_release_team      BOOLEAN := FALSE;
    l_release_responder BOOLEAN := FALSE;
    l_release_vehicle   BOOLEAN := FALSE;
    l_now               TIMESTAMP(6) WITH TIME ZONE := SYSTIMESTAMP;
    l_notes             VARCHAR2(1000 CHAR);
    l_existing_notes    VARCHAR2(1000 CHAR);
  BEGIN
    REQUIRE_ID(p_dispatch_id, 'dispatch id');
    REQUIRE_REASON(p_reason);
    REQUIRE_ACTOR(p_actor_user_id);
    REQUIRE_CORRELATION(p_correlation_id);
    LOCK_DISPATCH(
      p_dispatch_id  => p_dispatch_id,
      p_status       => l_dispatch_status,
      p_incident_id  => l_incident_id,
      p_team_id      => l_team_id,
      p_responder_id => l_responder_id,
      p_vehicle_id   => l_vehicle_id
    );
    IF l_dispatch_status NOT IN ('RECOMMENDED', 'APPROVED', 'EN_ROUTE', 'ARRIVED') THEN
      RAISE_APPLICATION_ERROR(-20538, 'PKG_DISPATCH dispatch cannot be cancelled: ' || l_dispatch_status);
    END IF;

    -- Optional asset selections remain valid for cancellation.  When supplied,
    -- each row is locked in team/responder/vehicle order before any mutation.
    IF l_team_id IS NOT NULL THEN
      LOCK_TEAM(l_team_id, l_team_status);
    END IF;
    IF l_responder_id IS NOT NULL THEN
      LOCK_RESPONDER(l_responder_id, l_responder_team_id, l_responder_status);
    END IF;
    IF l_vehicle_id IS NOT NULL THEN
      LOCK_VEHICLE(l_vehicle_id, l_vehicle_team_id, l_vehicle_status);
    END IF;
    REQUIRE_ASSET_CONSISTENCY(l_team_id, l_responder_team_id, l_vehicle_team_id);
    VALIDATE_DISPATCH_ALLOCATIONS(p_dispatch_id);

    -- The dispatch row is already locked by LOCK_DISPATCH, so this read is
    -- stable and avoids embedding a scalar subquery in a PL/SQL expression.
    SELECT NOTES
      INTO l_existing_notes
      FROM RESQCITY_APP.DISPATCHES
     WHERE DISPATCH_ID = p_dispatch_id;

    IF l_team_id IS NOT NULL THEN
      l_release_team := NOT HAS_ACTIVE_TEAM_ASSIGNMENT(p_dispatch_id, l_team_id);
    END IF;
    IF l_responder_id IS NOT NULL THEN
      l_release_responder := NOT HAS_ACTIVE_RESPONDER_ASSIGNMENT(p_dispatch_id, l_responder_id);
    END IF;
    IF l_vehicle_id IS NOT NULL THEN
      l_release_vehicle := NOT HAS_ACTIVE_VEHICLE_ASSIGNMENT(p_dispatch_id, l_vehicle_id);
    END IF;

    l_notes := SUBSTR(
      COALESCE(l_existing_notes, '')
      || CASE WHEN l_reason IS NULL THEN '' ELSE ' | Cancellation: ' || l_reason END,
      1,
      1000
    );

    UPDATE RESQCITY_APP.DISPATCHES
       SET STATUS_CODE = 'CANCELLED',
           NOTES = l_notes,
           UPDATED_AT = l_now,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE DISPATCH_ID = p_dispatch_id;

    IF l_release_team THEN
      UPDATE RESQCITY_APP.RESPONDER_TEAMS
         SET STATUS_CODE = 'ACTIVE',
             UPDATED_AT = l_now,
             UPDATED_BY_USER_ID = p_actor_user_id
       WHERE TEAM_ID = l_team_id;
    END IF;
    IF l_release_responder THEN
      UPDATE RESQCITY_APP.RESPONDERS
         SET STATUS_CODE = 'AVAILABLE',
             UPDATED_AT = l_now,
             UPDATED_BY_USER_ID = p_actor_user_id
       WHERE RESPONDER_ID = l_responder_id;
    END IF;
    IF l_release_vehicle THEN
      UPDATE RESQCITY_APP.VEHICLES
         SET STATUS_CODE = 'AVAILABLE',
             UPDATED_AT = l_now,
             UPDATED_BY_USER_ID = p_actor_user_id
       WHERE VEHICLE_ID = l_vehicle_id;
    END IF;

    FOR l_allocation IN (
      SELECT ALLOCATION_ID,
             QUANTITY_RESERVED,
             QUANTITY_ISSUED,
             STATUS_CODE
        FROM RESQCITY_APP.DISPATCH_RESOURCE_ALLOCATIONS
       WHERE DISPATCH_ID = p_dispatch_id
         AND STATUS_CODE IN ('RESERVED', 'ISSUED')
         AND QUANTITY_ISSUED < QUANTITY_RESERVED
       ORDER BY ALLOCATION_ID
    ) LOOP
      RESQCITY_APP.PKG_RESOURCE.RELEASE_RESERVATION(
        p_allocation_id  => l_allocation.ALLOCATION_ID,
        p_actor_user_id  => p_actor_user_id,
        p_correlation_id => p_correlation_id
      );
    END LOOP;

    AUDIT_DISPATCH(
      p_entity_type    => 'DISPATCH',
      p_entity_id      => p_dispatch_id,
      p_action_type    => 'CANCEL_DISPATCH',
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_old_values     => TO_CLOB('{"status":"' || l_dispatch_status || '"}'),
      p_new_values     => TO_CLOB('{"status":"CANCELLED","reason":"provided"}')
    );
    IF l_release_team THEN
      AUDIT_DISPATCH(
        p_entity_type    => 'RESPONDER_TEAM',
        p_entity_id      => l_team_id,
        p_action_type    => 'RELEASE_TEAM',
        p_actor_user_id  => p_actor_user_id,
        p_correlation_id => p_correlation_id,
        p_old_values     => TO_CLOB('{"status":"allocated"}'),
        p_new_values     => TO_CLOB('{"status":"ACTIVE"}')
      );
    END IF;
    IF l_release_responder THEN
      AUDIT_DISPATCH(
        p_entity_type    => 'RESPONDER',
        p_entity_id      => l_responder_id,
        p_action_type    => 'RELEASE_RESPONDER',
        p_actor_user_id  => p_actor_user_id,
        p_correlation_id => p_correlation_id,
        p_old_values     => TO_CLOB('{"status":"allocated"}'),
        p_new_values     => TO_CLOB('{"status":"AVAILABLE"}')
      );
    END IF;
    IF l_release_vehicle THEN
      AUDIT_DISPATCH(
        p_entity_type    => 'VEHICLE',
        p_entity_id      => l_vehicle_id,
        p_action_type    => 'RELEASE_VEHICLE',
        p_actor_user_id  => p_actor_user_id,
        p_correlation_id => p_correlation_id,
        p_old_values     => TO_CLOB('{"status":"allocated"}'),
        p_new_values     => TO_CLOB('{"status":"AVAILABLE"}')
      );
    END IF;
  END CANCEL_DISPATCH;

END PKG_DISPATCH;
/

SHOW ERRORS PACKAGE RESQCITY_APP.PKG_DISPATCH
SHOW ERRORS PACKAGE BODY RESQCITY_APP.PKG_DISPATCH
PROMPT M2_PKG_DISPATCH|PASS
