-- Environment-driven synthetic authentication provisioning.
-- This artifact accepts bind variables only; it intentionally contains no
-- password, password hash, token, or other secret value.
--
-- A secure operator-run client must create and bind:
--   :demo_username       (SIM-/SYN- academic user)
--   :demo_password_hash  (bcrypt hash produced outside this repository)
-- before invoking this script.  Do not substitute a plaintext password.
-- The caller owns declaration and binding of both variables.  This artifact
-- deliberately does not declare them because SQL*Plus VARIABLE declarations
-- reset an existing caller bind to NULL.

SET ECHO OFF
SET FEEDBACK OFF
SET HEADING OFF
SET VERIFY OFF
SET DEFINE OFF
SET AUTOCOMMIT OFF
SET SERVEROUTPUT ON SIZE UNLIMITED

DECLARE
  l_updated PLS_INTEGER;
BEGIN
  IF :demo_username IS NULL OR :demo_password_hash IS NULL THEN
    RAISE_APPLICATION_ERROR(
      -20941,
      'Synthetic auth provisioning requires bound username and bcrypt hash'
    );
  END IF;

  IF NOT REGEXP_LIKE(TRIM(:demo_username), '^(SIM|SYN)-') THEN
    RAISE_APPLICATION_ERROR(
      -20942,
      'Synthetic auth provisioning accepts only academic user identifiers'
    );
  END IF;

  IF NOT REGEXP_LIKE(
    TRIM(:demo_password_hash),
    '^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$'
  ) THEN
    RAISE_APPLICATION_ERROR(
      -20943,
      'Synthetic auth provisioning requires a bcrypt hash'
    );
  END IF;

  UPDATE RESQCITY_APP.USERS
     SET PASSWORD_HASH = TRIM(:demo_password_hash),
         UPDATED_AT = SYSTIMESTAMP
   WHERE USERNAME = TRIM(:demo_username)
     AND STATUS_CODE = 'ACTIVE';

  l_updated := SQL%ROWCOUNT;
  IF l_updated <> 1 THEN
    RAISE_APPLICATION_ERROR(
      -20944,
      'Synthetic auth provisioning found no unique active academic user'
    );
  END IF;
END;
/

COMMIT;
PROMPT M6_M8_AUTH_PROVISIONING|PASS
