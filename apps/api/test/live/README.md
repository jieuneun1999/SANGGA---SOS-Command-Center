# M8 live Oracle gate

`m8-oracle.live.ts` is an explicit, credential-gated integration suite. It is
not included by the ordinary unit or API e2e Vitest configurations.

Run it only after the complete version-3 migration is applied to the target
`FREEPDB1` schema and the normal API environment is available:

```powershell
$env:ORACLE_USER = 'RESQCITY_APP'
$env:ORACLE_PASSWORD = '<enter locally; do not commit>'
$env:ORACLE_CONNECT_STRING = '127.0.0.1:1521/FREEPDB1'
$env:RESQCITY_JWT_SECRET = '<enter locally; do not commit>'
$env:RESQCITY_M8_TEST_PASSWORD = '<enter locally; do not commit>'
pnpm.cmd --dir apps/api test:oracle:m8
```

The suite connects with `node-oracledb`, starts the real Nest `AppModule`,
logs in a uniquely named synthetic `SYN-M8-*` operator, and exercises the
actual authenticated HTTP routes. It creates and commits only run-scoped
fixtures, records exact IDs/keys/correlation IDs, and removes those exact rows
in foreign-key-safe order during teardown. Passwords, JWTs, connect strings,
and driver diagnostics are not printed or persisted by the harness.

The gate intentionally fails closed when version 3, the idempotency table, or
the eight Spatial metadata/index prerequisites are missing. It does not apply
DDL or migrations and must never be added to the ordinary `test` or `test:e2e`
scripts.
