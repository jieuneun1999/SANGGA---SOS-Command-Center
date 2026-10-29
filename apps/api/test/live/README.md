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

## Current cross-application browser verification

The [2026-10-29 functional evidence](../../../../docs/evidence/m6-m8-functional-e2e/README.md)
keeps this ten-test Oracle gate separate from the real Expo-web/Command-Center
driver. That driver uses the built current API, an existing loopback preview on
3100 and the actual Mobile export at `tmp/m6-m8-functional-e2e/web-final`.
It requires port 3000 to be free; it will not stop an existing service.

After verifying the target and obtaining exact isolated-write/cleanup approval,
run PowerShell 7 from the repository root:

```powershell
pwsh -File docs/evidence/m6-m8-functional-e2e/run-live-flow.ps1 -ApproveIsolatedWrites
```

The helper securely prompts for the existing application password, generates
temporary synthetic credentials only in process memory, restores its process
environment and stops only its own test API. Normal auth/RBAC stays enabled.
Raw screenshots and receipts are labeled under a unique ignored test directory.
Inspect the receipt's cleanup result before considering a failed run complete.
Browser persistence is not native SQLite evidence. This script does not run
Metro, migrations, n8n, an external emergency submission or a Git operation.
