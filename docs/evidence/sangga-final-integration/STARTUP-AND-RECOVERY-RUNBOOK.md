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
`apps/api/src/main.ts` and `scripts/start-sangga-demo.ps1` auto-load `apps/api/.env` automatically. Generated `RESQCITY_JWT_SECRET`, `RESQCITY_TRACKING_SECRET`, and `SANGGA_N8N_SERVICE_TOKEN` are already written locally in gitignored `apps/api/.env`. Fill only:
- `ORACLE_PASSWORD`: exact existing password for `RESQCITY_APP` (or run owner-authorized `ALTER USER RESQCITY_APP IDENTIFIED BY ...;` if `ORA-01017` occurs)
- `OPENROUTER_API_KEY`: OpenRouter API key (`OPENROUTER_MODEL=deepseek/deepseek-v4.1-flash`)
- `NVIDIA_API_KEY`: NVIDIA API key (`nvidia/nemotron-3.5-embed-8b`) for API-host fallback alongside n8n

## 4. n8n Credential & Corpus Ingestion (`http://127.0.0.1:15679/`)
Both workflows and `SANGGA_N8N_SERVICE_TOKEN_CREDENTIAL` (`httpHeaderAuth`, `X-Sangga-Service-Token` matching `apps/api/.env`) are already imported into `resqcity-n8n`. Remaining step:
1. Open `http://127.0.0.1:15679/` -> **Credentials** -> create/update Bearer Auth **`NVIDIA Nemotron API Key`** (`nvidia/nemotron-3.5-embed-8b`).
2. Run **SANGGA — Knowledge Ingestion (NVIDIA Nemotron)** manually once (with API running on `:4400`) to embed and upsert the 12 SOP documents / 24 chunks into Oracle 26ai `KNOWLEDGE_CHUNKS`.
3. Activate **SANGGA — Emergency Assessment** when presenting or running live synthetic tests.

## 5. Starting & Checking All Services
```powershell
cd C:\Users\Papa\Desktop\Knowledgebase\Projects\ResQCity-sangga-v4
powershell -NoProfile -File scripts/start-sangga-demo.ps1 -CheckOnly
powershell -NoProfile -File scripts/start-sangga-demo.ps1 -StartServices -ApiPort 4400 -CommandCenterPort 4401 -MobilePort 4402
```
Verify readiness:
- API Health: `GET http://127.0.0.1:4400/health`
- Command Center: `http://127.0.0.1:4401` (and `/admin` for `ADMIN` role)
- Mobile Web: `http://127.0.0.1:4402`
- n8n Health: `GET http://127.0.0.1:15679/healthz`

## 6. Synthetic Fixtures & Cleanup
- Prepare synthetic demo reports: `node scripts/sangga-demo-fixtures.mjs --prepare`
- Remove synthetic test artifacts cleanly after demo: `node scripts/sangga-demo-fixtures.mjs --cleanup` (requires Oracle env vars)
- Stop started node services: `powershell -NoProfile -File scripts/start-sangga-demo.ps1 -StopStarted`

## 7. Recovery Note (Data Pump Restore)
If Oracle `FREEPDB1` requires restoration to pre-Migration-004 state after an interrupted DDL run, stop the API/n8n workers first and restore `RESQCITY_APP` from `resqcity_pre_m4_20261209.dmp` using `impdp` on `FREEPDB1` (`TABLE_EXISTS_ACTION=REPLACE` / schema restore per owner authorization).
