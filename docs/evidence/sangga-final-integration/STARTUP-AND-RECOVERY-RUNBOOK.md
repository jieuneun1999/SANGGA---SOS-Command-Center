# SANGGA Local Presentation Startup & Recovery Runbook

Target worktree: `C:\Users\Papa\Desktop\Knowledgebase\Projects\ResQCity-sangga-v4` (branch `final-presentation`).

## 1. Prerequisites & Port Allocation
- Windows reserved TCP ranges (`2926-3225` etc.) are avoided using:
  - **NestJS API**: `http://127.0.0.1:4400` (`http://host.docker.internal:4400` from inside Docker n8n)
  - **Command Center**: `http://127.0.0.1:4401`
  - **Mobile Web**: `http://127.0.0.1:4402`
  - **Oracle 26ai (`resqcity-oracle-26ai`)**: `127.0.0.1:1521` (`FREEPDB1`)
  - **n8n (`resqcity-n8n`)**: `http://127.0.0.1:15679/`

## 2. Pre-M4 Oracle Backup & Applied Migration 004 Status
- A verified 4.9 MiB pre-Migration-004 Data Pump export exists inside `resqcity-oracle-26ai`: `/opt/oracle/admin/FREE/dpdump/55E54F210F100828E0630B00580ADFD0/resqcity_pre_m4_20261209.dmp`.
- **Applied (2026-12-09)**: `004_sangga_final_integration.sql` (`SANGGA_FINAL_MIGRATION_004|VERSION=004|PASS`) and `008_sangga_final_integration_contract.sql` (`SANGGA_FINAL_INTEGRATION_CONTRACT|PASS`) executed cleanly under temporary owner-authorized DDL grants, and `RESQCITY_APP` privileges were revoked back to `CREATE SESSION` (`INVALID_APP_OBJECTS=0`). Do not replay Migration `004` (its preflight intentionally fails closed on version 4 present).

## 3. Local Environment Secrets (`apps/api/.env` — gitignored)
`apps/api/src/main.ts` and `scripts/start-sangga-demo.ps1` auto-load `apps/api/.env` automatically (`ORACLE_PASSWORD`, `OPENROUTER_API_KEY`, `NVIDIA_API_KEY`, `RESQCITY_JWT_SECRET`, `RESQCITY_TRACKING_SECRET`, and `SANGGA_N8N_SERVICE_TOKEN` must remain in gitignored `apps/api/.env`, UTF-8 without BOM, never committed).

## 4. n8n Credentials & Corpus Ingestion (`http://127.0.0.1:15679/`)
- Both workflows, `SANGGA_N8N_SERVICE_TOKEN_CREDENTIAL` (`httpHeaderAuth`, `X-Sangga-Service-Token`), and `NVIDIA_NEMOTRON_CREDENTIAL` (`httpBearerAuth`, `nvidia/nemotron-3.5-embed-8b`) are imported in `resqcity-n8n`.
- **Completed (2026-12-09)**: **SANGGA — Knowledge Ingestion (NVIDIA Nemotron)** populated all `24` chunks (`12` SOP documents, `4096`-d `FLOAT32` vectors) into Oracle `FREEPDB1` `KNOWLEDGE_CHUNKS`, and **SANGGA — Emergency Assessment** (`8b4c9e10-3a72-4d5e-9c1f-2a8b6e4d1c01`) is published and active on a `10s` Schedule Trigger.
- Manual re-execution inside `resqcity-n8n` CLI requires `-e N8N_RUNNERS_BROKER_PORT=5689` because the running server holds port `5679`.

## 5. Permanent RBAC Command Center Accounts (Oracle `FREEPDB1`)
Citizen Mobile (`http://127.0.0.1:4402`) remains intentionally account-free (report-scoped `X-SOS-Tracking-Token` only).
Command Center (`http://127.0.0.1:4401`) has two permanent active staff accounts provisioned in `RESQCITY_APP.USERS` (alongside existing `operator` `USER_ID=341`):
- Administrator (`ADMIN`): username `sangga.admin` (`admin@sangga.local`, `USER_ID=424`)
- Dispatcher (`OPERATOR`): username `sangga.dispatcher` (`dispatcher@sangga.local`, `USER_ID=425`)

## 6. Starting & Checking All Services
```powershell
cd C:\Users\Papa\Desktop\Knowledgebase\Projects\ResQCity-sangga-v4
powershell -NoProfile -File scripts/start-sangga-demo.ps1 -CheckOnly
powershell -NoProfile -File scripts/start-sangga-demo.ps1 -StartServices -SkipBuild -ApiPort 4400 -CommandCenterPort 4401 -MobilePort 4402
```
Verify readiness:
- API Health: `GET http://127.0.0.1:4400/health`
- Command Center: `http://127.0.0.1:4401` (and `/admin` for `ADMIN` role)
- Mobile Web: `http://127.0.0.1:4402`
- n8n Health: `GET http://127.0.0.1:15679/healthz`

## 7. Synthetic Fixtures & Cleanup
- Prepare synthetic demo reports: `node scripts/sangga-demo-fixtures.mjs --prepare`
- Remove synthetic test artifacts cleanly after demo: `node scripts/sangga-demo-fixtures.mjs --cleanup` (requires Oracle env vars)
- Stop started node services: `powershell -NoProfile -File scripts/start-sangga-demo.ps1 -StopStarted`

## 8. Recovery Note (Data Pump Restore)
If Oracle `FREEPDB1` requires restoration to pre-Migration-004 state after an interrupted DDL run, stop the API/n8n workers first and restore `RESQCITY_APP` from `resqcity_pre_m4_20261209.dmp` using `impdp` on `FREEPDB1` (`TABLE_EXISTS_ACTION=REPLACE` / schema restore per owner authorization).
