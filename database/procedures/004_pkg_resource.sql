-- ResQCity Milestone 2 resource and inventory transaction boundary.
--
-- The package deliberately leaves unit-of-work ownership to its caller.  Each
-- procedure validates all inputs before changing state, locks rows in a stable
-- order, and writes its audit event after the successful state changes.

CREATE OR REPLACE PACKAGE RESQCITY_APP.PKG_RESOURCE AS
  PROCEDURE RECEIVE_STOCK(
    p_inventory_id       IN NUMBER,
    p_quantity           IN NUMBER,
    p_movement_reference IN VARCHAR2,
    p_actor_user_id      IN NUMBER,
    p_correlation_id     IN VARCHAR2
  );

  PROCEDURE ISSUE_STOCK(
    p_inventory_id       IN NUMBER,
    p_quantity           IN NUMBER,
    p_movement_reference IN VARCHAR2,
    p_actor_user_id      IN NUMBER,
    p_correlation_id     IN VARCHAR2
  );

  PROCEDURE TRANSFER_STOCK(
    p_source_inventory_id      IN NUMBER,
    p_destination_inventory_id IN NUMBER,
    p_quantity                 IN NUMBER,
    p_transfer_reference       IN VARCHAR2,
    p_actor_user_id            IN NUMBER,
    p_correlation_id           IN VARCHAR2
  );

  PROCEDURE RESERVE_FOR_DISPATCH(
    p_dispatch_id    IN NUMBER,
    p_inventory_id   IN NUMBER,
    p_quantity       IN NUMBER,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2,
    p_allocation_id  OUT NUMBER
  );

  PROCEDURE ISSUE_RESERVED(
    p_allocation_id  IN NUMBER,
    p_quantity       IN NUMBER,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  );

  PROCEDURE RELEASE_RESERVATION(
    p_allocation_id  IN NUMBER,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  );
END PKG_RESOURCE;
/

CREATE OR REPLACE PACKAGE BODY RESQCITY_APP.PKG_RESOURCE AS

  PROCEDURE REQUIRE_ACTOR(p_actor_user_id IN NUMBER) IS
    l_status RESQCITY_APP.USERS.STATUS_CODE%TYPE;
  BEGIN
    IF p_actor_user_id IS NULL OR p_actor_user_id <= 0 THEN
      RAISE_APPLICATION_ERROR(-20401, 'PKG_RESOURCE actor user id is required');
    END IF;

    SELECT STATUS_CODE
      INTO l_status
      FROM RESQCITY_APP.USERS
     WHERE USER_ID = p_actor_user_id;

    IF l_status <> 'ACTIVE' THEN
      RAISE_APPLICATION_ERROR(-20402, 'PKG_RESOURCE actor user is not active');
    END IF;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20403, 'PKG_RESOURCE actor user does not exist');
  END REQUIRE_ACTOR;

  PROCEDURE REQUIRE_CORRELATION(p_correlation_id IN VARCHAR2) IS
  BEGIN
    IF p_correlation_id IS NOT NULL AND LENGTH(TRIM(p_correlation_id)) > 128 THEN
      RAISE_APPLICATION_ERROR(-20404, 'PKG_RESOURCE correlation id exceeds 128 characters');
    END IF;
  END REQUIRE_CORRELATION;

  PROCEDURE REQUIRE_ID(
    p_id    IN NUMBER,
    p_label IN VARCHAR2
  ) IS
  BEGIN
    IF p_id IS NULL OR p_id <= 0 THEN
      RAISE_APPLICATION_ERROR(-20410, 'PKG_RESOURCE ' || p_label || ' must be positive');
    END IF;
  END REQUIRE_ID;

  PROCEDURE REQUIRE_QUANTITY(p_quantity IN NUMBER) IS
  BEGIN
    IF p_quantity IS NULL OR p_quantity <= 0 THEN
      RAISE_APPLICATION_ERROR(-20411, 'PKG_RESOURCE quantity must be positive');
    END IF;
  END REQUIRE_QUANTITY;

  PROCEDURE REQUIRE_REFERENCE(
    p_reference IN VARCHAR2,
    p_label     IN VARCHAR2,
    p_max_length IN PLS_INTEGER DEFAULT 128
  ) IS
    l_reference VARCHAR2(4000 CHAR) := TRIM(p_reference);
  BEGIN
    IF l_reference IS NULL OR LENGTH(l_reference) = 0 THEN
      RAISE_APPLICATION_ERROR(-20412, 'PKG_RESOURCE ' || p_label || ' is required');
    END IF;
    IF LENGTH(l_reference) > p_max_length THEN
      RAISE_APPLICATION_ERROR(
        -20413,
        'PKG_RESOURCE ' || p_label || ' exceeds ' || p_max_length || ' characters'
      );
    END IF;
  END REQUIRE_REFERENCE;

  PROCEDURE REQUIRE_MOVEMENT_TYPE(p_code IN VARCHAR2) IS
    l_active RESQCITY_APP.RESOURCE_MOVEMENT_TYPES.IS_ACTIVE%TYPE;
  BEGIN
    SELECT IS_ACTIVE
      INTO l_active
      FROM RESQCITY_APP.RESOURCE_MOVEMENT_TYPES
     WHERE CODE = p_code;

    IF l_active <> 'Y' THEN
      RAISE_APPLICATION_ERROR(-20414, 'PKG_RESOURCE movement type is inactive: ' || p_code);
    END IF;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20415, 'PKG_RESOURCE movement type does not exist: ' || p_code);
  END REQUIRE_MOVEMENT_TYPE;

  PROCEDURE REQUIRE_ALLOCATION_STATUS(p_code IN VARCHAR2) IS
    l_active RESQCITY_APP.RESOURCE_ALLOCATION_STATUSES.IS_ACTIVE%TYPE;
  BEGIN
    SELECT IS_ACTIVE
      INTO l_active
      FROM RESQCITY_APP.RESOURCE_ALLOCATION_STATUSES
     WHERE CODE = p_code;

    IF l_active <> 'Y' THEN
      RAISE_APPLICATION_ERROR(-20416, 'PKG_RESOURCE allocation status is inactive: ' || p_code);
    END IF;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20417, 'PKG_RESOURCE allocation status does not exist: ' || p_code);
  END REQUIRE_ALLOCATION_STATUS;

  PROCEDURE REQUIRE_ACTIVE_RESOURCE(p_resource_id IN NUMBER) IS
    l_active RESQCITY_APP.RESOURCES.IS_ACTIVE%TYPE;
  BEGIN
    SELECT IS_ACTIVE
      INTO l_active
      FROM RESQCITY_APP.RESOURCES
     WHERE RESOURCE_ID = p_resource_id;

    IF l_active <> 'Y' THEN
      RAISE_APPLICATION_ERROR(-20418, 'PKG_RESOURCE resource is inactive: ' || p_resource_id);
    END IF;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20419, 'PKG_RESOURCE resource does not exist: ' || p_resource_id);
  END REQUIRE_ACTIVE_RESOURCE;

  PROCEDURE LOCK_INVENTORY(
    p_inventory_id  IN  NUMBER,
    p_resource_id   OUT NUMBER,
    p_on_hand       OUT NUMBER,
    p_reserved      OUT NUMBER
  ) IS
  BEGIN
    SELECT RESOURCE_ID, QUANTITY_ON_HAND, QUANTITY_RESERVED
      INTO p_resource_id, p_on_hand, p_reserved
      FROM RESQCITY_APP.RESOURCE_INVENTORY
     WHERE INVENTORY_ID = p_inventory_id
       FOR UPDATE;

    REQUIRE_ACTIVE_RESOURCE(p_resource_id);
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20420, 'PKG_RESOURCE inventory row does not exist: ' || p_inventory_id);
  END LOCK_INVENTORY;

  PROCEDURE LOCK_DISPATCH(
    p_dispatch_id IN NUMBER,
    p_status      OUT VARCHAR2
  ) IS
  BEGIN
    SELECT STATUS_CODE
      INTO p_status
      FROM RESQCITY_APP.DISPATCHES
     WHERE DISPATCH_ID = p_dispatch_id
       FOR UPDATE;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20421, 'PKG_RESOURCE dispatch does not exist: ' || p_dispatch_id);
  END LOCK_DISPATCH;

  PROCEDURE LOCK_ALLOCATION(
    p_allocation_id IN  NUMBER,
    p_dispatch_id   OUT NUMBER,
    p_inventory_id  OUT NUMBER,
    p_reserved      OUT NUMBER,
    p_issued        OUT NUMBER,
    p_status        OUT VARCHAR2
  ) IS
  BEGIN
    SELECT DISPATCH_ID,
           INVENTORY_ID,
           QUANTITY_RESERVED,
           QUANTITY_ISSUED,
           STATUS_CODE
      INTO p_dispatch_id,
           p_inventory_id,
           p_reserved,
           p_issued,
           p_status
      FROM RESQCITY_APP.DISPATCH_RESOURCE_ALLOCATIONS
     WHERE ALLOCATION_ID = p_allocation_id
       FOR UPDATE;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20422, 'PKG_RESOURCE allocation does not exist: ' || p_allocation_id);
  END LOCK_ALLOCATION;

  PROCEDURE REQUIRE_DISPATCH_STATUS(
    p_dispatch_id IN NUMBER,
    p_status      IN VARCHAR2
  ) IS
  BEGIN
    IF p_status NOT IN ('RECOMMENDED', 'APPROVED', 'EN_ROUTE', 'ARRIVED') THEN
      RAISE_APPLICATION_ERROR(
        -20423,
        'PKG_RESOURCE dispatch is not open for resource operations: ' || p_dispatch_id
      );
    END IF;
  END REQUIRE_DISPATCH_STATUS;

  PROCEDURE REQUIRE_MOVEMENT_REFERENCE_AVAILABLE(p_reference IN VARCHAR2) IS
    l_count PLS_INTEGER;
  BEGIN
    SELECT COUNT(*)
      INTO l_count
      FROM RESQCITY_APP.RESOURCE_MOVEMENTS
     WHERE MOVEMENT_REFERENCE = p_reference;

    IF l_count <> 0 THEN
      RAISE_APPLICATION_ERROR(
        -20424,
        'PKG_RESOURCE movement reference already exists: ' || p_reference
      );
    END IF;
  END REQUIRE_MOVEMENT_REFERENCE_AVAILABLE;

  PROCEDURE INSERT_MOVEMENT(
    p_reference   IN VARCHAR2,
    p_resource_id IN NUMBER,
    p_inventory_id IN NUMBER,
    p_type_code   IN VARCHAR2,
    p_quantity    IN NUMBER,
    p_actor_user_id IN NUMBER,
    p_notes       IN VARCHAR2
  ) IS
  BEGIN
    INSERT INTO RESQCITY_APP.RESOURCE_MOVEMENTS (
      MOVEMENT_REFERENCE,
      RESOURCE_ID,
      INVENTORY_ID,
      MOVEMENT_TYPE_CODE,
      QUANTITY,
      MOVED_AT,
      MOVED_BY_USER_ID,
      NOTES
    ) VALUES (
      p_reference,
      p_resource_id,
      p_inventory_id,
      p_type_code,
      p_quantity,
      SYSTIMESTAMP,
      p_actor_user_id,
      p_notes
    );
  END INSERT_MOVEMENT;

  PROCEDURE AUDIT_RESOURCE(
    p_entity_type   IN VARCHAR2,
    p_entity_id     IN NUMBER,
    p_action_type   IN VARCHAR2,
    p_actor_user_id IN NUMBER,
    p_correlation_id IN VARCHAR2,
    p_old_values    IN CLOB,
    p_new_values    IN CLOB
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
      p_metadata_json   => TO_CLOB('{"package":"PKG_RESOURCE"}')
    );
  END AUDIT_RESOURCE;

  PROCEDURE RECEIVE_STOCK(
    p_inventory_id       IN NUMBER,
    p_quantity           IN NUMBER,
    p_movement_reference IN VARCHAR2,
    p_actor_user_id      IN NUMBER,
    p_correlation_id     IN VARCHAR2
  ) IS
    l_resource_id NUMBER;
    l_on_hand     NUMBER;
    l_reserved    NUMBER;
    l_reference   VARCHAR2(4000 CHAR) := TRIM(p_movement_reference);
  BEGIN
    REQUIRE_ID(p_inventory_id, 'inventory id');
    REQUIRE_QUANTITY(p_quantity);
    REQUIRE_REFERENCE(p_movement_reference, 'movement reference');
    REQUIRE_ACTOR(p_actor_user_id);
    REQUIRE_CORRELATION(p_correlation_id);
    REQUIRE_MOVEMENT_TYPE('RECEIPT');
    REQUIRE_MOVEMENT_REFERENCE_AVAILABLE(l_reference);

    LOCK_INVENTORY(p_inventory_id, l_resource_id, l_on_hand, l_reserved);

    UPDATE RESQCITY_APP.RESOURCE_INVENTORY
       SET QUANTITY_ON_HAND = l_on_hand + p_quantity,
           UPDATED_AT = SYSTIMESTAMP,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE INVENTORY_ID = p_inventory_id;

    INSERT_MOVEMENT(
      p_reference     => l_reference,
      p_resource_id   => l_resource_id,
      p_inventory_id  => p_inventory_id,
      p_type_code     => 'RECEIPT',
      p_quantity      => p_quantity,
      p_actor_user_id => p_actor_user_id,
      p_notes         => 'PKG_RESOURCE receipt'
    );

    AUDIT_RESOURCE(
      p_entity_type    => 'RESOURCE_INVENTORY',
      p_entity_id      => p_inventory_id,
      p_action_type    => 'RECEIVE_STOCK',
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_old_values     => TO_CLOB('{"operation":"RECEIVE_STOCK","stock":"before"}'),
      p_new_values     => TO_CLOB('{"operation":"RECEIVE_STOCK","stock":"after"}')
    );
  END RECEIVE_STOCK;

  PROCEDURE ISSUE_STOCK(
    p_inventory_id       IN NUMBER,
    p_quantity           IN NUMBER,
    p_movement_reference IN VARCHAR2,
    p_actor_user_id      IN NUMBER,
    p_correlation_id     IN VARCHAR2
  ) IS
    l_resource_id NUMBER;
    l_on_hand     NUMBER;
    l_reserved    NUMBER;
    l_reference   VARCHAR2(4000 CHAR) := TRIM(p_movement_reference);
  BEGIN
    REQUIRE_ID(p_inventory_id, 'inventory id');
    REQUIRE_QUANTITY(p_quantity);
    REQUIRE_REFERENCE(p_movement_reference, 'movement reference');
    REQUIRE_ACTOR(p_actor_user_id);
    REQUIRE_CORRELATION(p_correlation_id);
    REQUIRE_MOVEMENT_TYPE('ISSUE');
    REQUIRE_MOVEMENT_REFERENCE_AVAILABLE(l_reference);

    LOCK_INVENTORY(p_inventory_id, l_resource_id, l_on_hand, l_reserved);

    IF l_on_hand - l_reserved < p_quantity THEN
      RAISE_APPLICATION_ERROR(
        -20425,
        'PKG_RESOURCE issue exceeds unreserved on-hand stock for inventory ' || p_inventory_id
      );
    END IF;

    UPDATE RESQCITY_APP.RESOURCE_INVENTORY
       SET QUANTITY_ON_HAND = l_on_hand - p_quantity,
           UPDATED_AT = SYSTIMESTAMP,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE INVENTORY_ID = p_inventory_id;

    INSERT_MOVEMENT(
      p_reference     => l_reference,
      p_resource_id   => l_resource_id,
      p_inventory_id  => p_inventory_id,
      p_type_code     => 'ISSUE',
      p_quantity      => p_quantity,
      p_actor_user_id => p_actor_user_id,
      p_notes         => 'PKG_RESOURCE issue'
    );

    AUDIT_RESOURCE(
      p_entity_type    => 'RESOURCE_INVENTORY',
      p_entity_id      => p_inventory_id,
      p_action_type    => 'ISSUE_STOCK',
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_old_values     => TO_CLOB('{"operation":"ISSUE_STOCK","stock":"before"}'),
      p_new_values     => TO_CLOB('{"operation":"ISSUE_STOCK","stock":"after"}')
    );
  END ISSUE_STOCK;

  PROCEDURE TRANSFER_STOCK(
    p_source_inventory_id      IN NUMBER,
    p_destination_inventory_id IN NUMBER,
    p_quantity                 IN NUMBER,
    p_transfer_reference       IN VARCHAR2,
    p_actor_user_id            IN NUMBER,
    p_correlation_id           IN VARCHAR2
  ) IS
    l_source_resource_id       NUMBER;
    l_source_on_hand           NUMBER;
    l_source_reserved          NUMBER;
    l_destination_resource_id  NUMBER;
    l_destination_on_hand      NUMBER;
    l_destination_reserved     NUMBER;
    l_transfer_reference       VARCHAR2(4000 CHAR) := TRIM(p_transfer_reference);
    l_out_reference            VARCHAR2(4000 CHAR);
    l_in_reference             VARCHAR2(4000 CHAR);
  BEGIN
    REQUIRE_ID(p_source_inventory_id, 'source inventory id');
    REQUIRE_ID(p_destination_inventory_id, 'destination inventory id');
    REQUIRE_QUANTITY(p_quantity);
    REQUIRE_REFERENCE(p_transfer_reference, 'transfer reference', 124);
    REQUIRE_ACTOR(p_actor_user_id);
    REQUIRE_CORRELATION(p_correlation_id);
    REQUIRE_MOVEMENT_TYPE('TRANSFER_OUT');
    REQUIRE_MOVEMENT_TYPE('TRANSFER_IN');

    IF p_source_inventory_id = p_destination_inventory_id THEN
      RAISE_APPLICATION_ERROR(-20426, 'PKG_RESOURCE transfer requires distinct inventory rows');
    END IF;

    l_out_reference := l_transfer_reference || '-OUT';
    l_in_reference := l_transfer_reference || '-IN';
    REQUIRE_REFERENCE(l_out_reference, 'outbound movement reference');
    REQUIRE_REFERENCE(l_in_reference, 'inbound movement reference');
    REQUIRE_MOVEMENT_REFERENCE_AVAILABLE(l_out_reference);
    REQUIRE_MOVEMENT_REFERENCE_AVAILABLE(l_in_reference);

    -- Lock both holders in ascending identity order so two transfers cannot
    -- acquire the same pair in opposite orders.
    IF p_source_inventory_id < p_destination_inventory_id THEN
      LOCK_INVENTORY(
        p_inventory_id => p_source_inventory_id,
        p_resource_id  => l_source_resource_id,
        p_on_hand      => l_source_on_hand,
        p_reserved     => l_source_reserved
      );
      LOCK_INVENTORY(
        p_inventory_id => p_destination_inventory_id,
        p_resource_id  => l_destination_resource_id,
        p_on_hand      => l_destination_on_hand,
        p_reserved     => l_destination_reserved
      );
    ELSE
      LOCK_INVENTORY(
        p_inventory_id => p_destination_inventory_id,
        p_resource_id  => l_destination_resource_id,
        p_on_hand      => l_destination_on_hand,
        p_reserved     => l_destination_reserved
      );
      LOCK_INVENTORY(
        p_inventory_id => p_source_inventory_id,
        p_resource_id  => l_source_resource_id,
        p_on_hand      => l_source_on_hand,
        p_reserved     => l_source_reserved
      );
    END IF;

    IF l_source_resource_id <> l_destination_resource_id THEN
      RAISE_APPLICATION_ERROR(-20427, 'PKG_RESOURCE transfer requires the same resource type');
    END IF;
    IF l_source_on_hand - l_source_reserved < p_quantity THEN
      RAISE_APPLICATION_ERROR(
        -20428,
        'PKG_RESOURCE transfer exceeds unreserved source stock for inventory '
        || p_source_inventory_id
      );
    END IF;

    UPDATE RESQCITY_APP.RESOURCE_INVENTORY
       SET QUANTITY_ON_HAND = l_source_on_hand - p_quantity,
           UPDATED_AT = SYSTIMESTAMP,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE INVENTORY_ID = p_source_inventory_id;

    UPDATE RESQCITY_APP.RESOURCE_INVENTORY
       SET QUANTITY_ON_HAND = l_destination_on_hand + p_quantity,
           UPDATED_AT = SYSTIMESTAMP,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE INVENTORY_ID = p_destination_inventory_id;

    INSERT_MOVEMENT(
      p_reference     => l_out_reference,
      p_resource_id   => l_source_resource_id,
      p_inventory_id  => p_source_inventory_id,
      p_type_code     => 'TRANSFER_OUT',
      p_quantity      => p_quantity,
      p_actor_user_id => p_actor_user_id,
      p_notes         => 'PKG_RESOURCE transfer outbound'
    );

    INSERT_MOVEMENT(
      p_reference     => l_in_reference,
      p_resource_id   => l_destination_resource_id,
      p_inventory_id  => p_destination_inventory_id,
      p_type_code     => 'TRANSFER_IN',
      p_quantity      => p_quantity,
      p_actor_user_id => p_actor_user_id,
      p_notes         => 'PKG_RESOURCE transfer inbound'
    );

    AUDIT_RESOURCE(
      p_entity_type    => 'RESOURCE_INVENTORY',
      p_entity_id      => p_source_inventory_id,
      p_action_type    => 'TRANSFER_STOCK_OUT',
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_old_values     => TO_CLOB('{"operation":"TRANSFER_STOCK","direction":"out"}'),
      p_new_values     => TO_CLOB('{"operation":"TRANSFER_STOCK","direction":"out","stock":"after"}')
    );
    AUDIT_RESOURCE(
      p_entity_type    => 'RESOURCE_INVENTORY',
      p_entity_id      => p_destination_inventory_id,
      p_action_type    => 'TRANSFER_STOCK_IN',
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_old_values     => TO_CLOB('{"operation":"TRANSFER_STOCK","direction":"in"}'),
      p_new_values     => TO_CLOB('{"operation":"TRANSFER_STOCK","direction":"in","stock":"after"}')
    );
  END TRANSFER_STOCK;

  PROCEDURE RESERVE_FOR_DISPATCH(
    p_dispatch_id    IN NUMBER,
    p_inventory_id   IN NUMBER,
    p_quantity       IN NUMBER,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2,
    p_allocation_id  OUT NUMBER
  ) IS
    l_dispatch_status VARCHAR2(64 CHAR);
    l_resource_id     NUMBER;
    l_on_hand         NUMBER;
    l_reserved        NUMBER;
    l_existing_count  PLS_INTEGER;
    l_now             TIMESTAMP(6) WITH TIME ZONE := SYSTIMESTAMP;
  BEGIN
    p_allocation_id := NULL;
    REQUIRE_ID(p_dispatch_id, 'dispatch id');
    REQUIRE_ID(p_inventory_id, 'inventory id');
    REQUIRE_QUANTITY(p_quantity);
    REQUIRE_ACTOR(p_actor_user_id);
    REQUIRE_CORRELATION(p_correlation_id);
    REQUIRE_ALLOCATION_STATUS('RESERVED');

    -- Dispatch is the first lock for a reservation; inventory is locked next.
    LOCK_DISPATCH(p_dispatch_id, l_dispatch_status);
    REQUIRE_DISPATCH_STATUS(p_dispatch_id, l_dispatch_status);
    LOCK_INVENTORY(p_inventory_id, l_resource_id, l_on_hand, l_reserved);

    SELECT COUNT(*)
      INTO l_existing_count
      FROM RESQCITY_APP.DISPATCH_RESOURCE_ALLOCATIONS
     WHERE DISPATCH_ID = p_dispatch_id
       AND INVENTORY_ID = p_inventory_id;
    IF l_existing_count <> 0 THEN
      RAISE_APPLICATION_ERROR(
        -20429,
        'PKG_RESOURCE dispatch/inventory allocation already exists'
      );
    END IF;

    IF l_on_hand - l_reserved < p_quantity THEN
      RAISE_APPLICATION_ERROR(
        -20430,
        'PKG_RESOURCE reservation exceeds unreserved stock for inventory ' || p_inventory_id
      );
    END IF;

    INSERT INTO RESQCITY_APP.DISPATCH_RESOURCE_ALLOCATIONS (
      DISPATCH_ID,
      INVENTORY_ID,
      QUANTITY_RESERVED,
      QUANTITY_ISSUED,
      STATUS_CODE,
      RESERVED_AT,
      CREATED_AT,
      UPDATED_AT,
      CREATED_BY_USER_ID,
      UPDATED_BY_USER_ID
    ) VALUES (
      p_dispatch_id,
      p_inventory_id,
      p_quantity,
      0,
      'RESERVED',
      l_now,
      l_now,
      l_now,
      p_actor_user_id,
      p_actor_user_id
    ) RETURNING ALLOCATION_ID INTO p_allocation_id;

    UPDATE RESQCITY_APP.RESOURCE_INVENTORY
       SET QUANTITY_RESERVED = l_reserved + p_quantity,
           UPDATED_AT = l_now,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE INVENTORY_ID = p_inventory_id;

    AUDIT_RESOURCE(
      p_entity_type    => 'DISPATCH_RESOURCE_ALLOCATION',
      p_entity_id      => p_allocation_id,
      p_action_type    => 'RESERVE_FOR_DISPATCH',
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_old_values     => TO_CLOB('{"status":"NONE"}'),
      p_new_values     => TO_CLOB('{"status":"RESERVED"}')
    );
  END RESERVE_FOR_DISPATCH;

  PROCEDURE ISSUE_RESERVED(
    p_allocation_id  IN NUMBER,
    p_quantity       IN NUMBER,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  ) IS
    l_dispatch_id    NUMBER;
    l_inventory_id   NUMBER;
    l_resource_id    NUMBER;
    l_reserved       NUMBER;
    l_issued         NUMBER;
    l_inventory_on_hand NUMBER;
    l_inventory_reserved NUMBER;
    l_status         VARCHAR2(64 CHAR);
    l_new_status     VARCHAR2(64 CHAR);
    l_reference      VARCHAR2(128 CHAR);
    l_remaining      NUMBER;
  BEGIN
    REQUIRE_ID(p_allocation_id, 'allocation id');
    REQUIRE_QUANTITY(p_quantity);
    REQUIRE_ACTOR(p_actor_user_id);
    REQUIRE_CORRELATION(p_correlation_id);
    REQUIRE_MOVEMENT_TYPE('ISSUE');

    -- Allocation and inventory always follow the allocation-id order for
    -- reservation changes, avoiding a reverse lock sequence with release.
    LOCK_ALLOCATION(
      p_allocation_id => p_allocation_id,
      p_dispatch_id   => l_dispatch_id,
      p_inventory_id  => l_inventory_id,
      p_reserved      => l_reserved,
      p_issued        => l_issued,
      p_status        => l_status
    );

    IF l_status NOT IN ('RESERVED', 'ISSUED') THEN
      RAISE_APPLICATION_ERROR(
        -20431,
        'PKG_RESOURCE allocation is not issuable: ' || l_status
      );
    END IF;

    l_remaining := l_reserved - l_issued;
    IF l_remaining < p_quantity THEN
      RAISE_APPLICATION_ERROR(-20432, 'PKG_RESOURCE issued quantity exceeds reservation');
    END IF;

    LOCK_INVENTORY(
      p_inventory_id => l_inventory_id,
      p_resource_id  => l_resource_id,
      p_on_hand      => l_inventory_on_hand,
      p_reserved     => l_inventory_reserved
    );
    IF l_inventory_on_hand < p_quantity OR l_inventory_reserved < p_quantity THEN
      RAISE_APPLICATION_ERROR(-20433, 'PKG_RESOURCE reserved inventory is insufficient');
    END IF;

    l_new_status := CASE WHEN l_issued + p_quantity = l_reserved THEN 'ISSUED' ELSE 'RESERVED' END;
    l_reference := 'RMOV-ALLOCATION-'
                   || TO_CHAR(p_allocation_id, 'FM99999999999999999999', 'NLS_NUMERIC_CHARACTERS=''.,''')
                   || '-ISSUE-'
                   || RAWTOHEX(SYS_GUID());

    UPDATE RESQCITY_APP.RESOURCE_INVENTORY
       SET QUANTITY_ON_HAND = l_inventory_on_hand - p_quantity,
           QUANTITY_RESERVED = l_inventory_reserved - p_quantity,
           UPDATED_AT = SYSTIMESTAMP,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE INVENTORY_ID = l_inventory_id;

    UPDATE RESQCITY_APP.DISPATCH_RESOURCE_ALLOCATIONS
       SET QUANTITY_ISSUED = l_issued + p_quantity,
           STATUS_CODE = l_new_status,
           ISSUED_AT = CASE WHEN l_new_status = 'ISSUED' THEN SYSTIMESTAMP ELSE ISSUED_AT END,
           UPDATED_AT = SYSTIMESTAMP,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE ALLOCATION_ID = p_allocation_id;

    INSERT_MOVEMENT(
      p_reference     => l_reference,
      p_resource_id   => l_resource_id,
      p_inventory_id  => l_inventory_id,
      p_type_code     => 'ISSUE',
      p_quantity      => p_quantity,
      p_actor_user_id => p_actor_user_id,
      p_notes         => 'PKG_RESOURCE reserved issue allocation '
                         || TO_CHAR(p_allocation_id)
    );

    AUDIT_RESOURCE(
      p_entity_type    => 'DISPATCH_RESOURCE_ALLOCATION',
      p_entity_id      => p_allocation_id,
      p_action_type    => 'ISSUE_RESERVED',
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_old_values     => TO_CLOB('{"status":"' || l_status || '"}'),
      p_new_values     => TO_CLOB('{"status":"' || l_new_status || '"}')
    );
  END ISSUE_RESERVED;

  PROCEDURE RELEASE_RESERVATION(
    p_allocation_id  IN NUMBER,
    p_actor_user_id  IN NUMBER,
    p_correlation_id IN VARCHAR2
  ) IS
    l_dispatch_id       NUMBER;
    l_inventory_id      NUMBER;
    l_resource_id       NUMBER;
    l_reserved          NUMBER;
    l_issued            NUMBER;
    l_inventory_on_hand NUMBER;
    l_inventory_reserved NUMBER;
    l_status            VARCHAR2(64 CHAR);
    l_unissued          NUMBER;
  BEGIN
    REQUIRE_ID(p_allocation_id, 'allocation id');
    REQUIRE_ACTOR(p_actor_user_id);
    REQUIRE_CORRELATION(p_correlation_id);
    REQUIRE_ALLOCATION_STATUS('RELEASED');

    LOCK_ALLOCATION(
      p_allocation_id => p_allocation_id,
      p_dispatch_id   => l_dispatch_id,
      p_inventory_id  => l_inventory_id,
      p_reserved      => l_reserved,
      p_issued        => l_issued,
      p_status        => l_status
    );

    IF l_status NOT IN ('RESERVED', 'ISSUED') THEN
      RAISE_APPLICATION_ERROR(
        -20434,
        'PKG_RESOURCE allocation cannot be released: ' || l_status
      );
    END IF;

    l_unissued := l_reserved - l_issued;
    IF l_unissued < 0 THEN
      RAISE_APPLICATION_ERROR(-20435, 'PKG_RESOURCE allocation issued quantity is invalid');
    END IF;

    LOCK_INVENTORY(
      p_inventory_id => l_inventory_id,
      p_resource_id  => l_resource_id,
      p_on_hand      => l_inventory_on_hand,
      p_reserved     => l_inventory_reserved
    );
    IF l_inventory_reserved < l_unissued THEN
      RAISE_APPLICATION_ERROR(-20436, 'PKG_RESOURCE inventory reservation balance is invalid');
    END IF;

    UPDATE RESQCITY_APP.RESOURCE_INVENTORY
       SET QUANTITY_RESERVED = l_inventory_reserved - l_unissued,
           UPDATED_AT = SYSTIMESTAMP,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE INVENTORY_ID = l_inventory_id;

    UPDATE RESQCITY_APP.DISPATCH_RESOURCE_ALLOCATIONS
       SET STATUS_CODE = 'RELEASED',
           RELEASED_AT = SYSTIMESTAMP,
           UPDATED_AT = SYSTIMESTAMP,
           UPDATED_BY_USER_ID = p_actor_user_id
     WHERE ALLOCATION_ID = p_allocation_id;

    AUDIT_RESOURCE(
      p_entity_type    => 'DISPATCH_RESOURCE_ALLOCATION',
      p_entity_id      => p_allocation_id,
      p_action_type    => 'RELEASE_RESERVATION',
      p_actor_user_id  => p_actor_user_id,
      p_correlation_id => p_correlation_id,
      p_old_values     => TO_CLOB('{"status":"' || l_status || '"}'),
      p_new_values     => TO_CLOB('{"status":"RELEASED"}')
    );
  END RELEASE_RESERVATION;

END PKG_RESOURCE;
/

SHOW ERRORS PACKAGE RESQCITY_APP.PKG_RESOURCE
SHOW ERRORS PACKAGE BODY RESQCITY_APP.PKG_RESOURCE
PROMPT M2_PKG_RESOURCE|PASS
