# SANGGA Local Presentation Startup & Recovery Runbook

Target worktree: `C:\Users\Papa\Desktop\Knowledgebase\Projects\ResQCity-sangga-v4` (branch `final-presentation`).

## 1. Prerequisites & Port Allocation
- Windows reserved TCP ranges (`2926-3225` etc.) are avoided using:
  - **NestJS API**: `http://127.0.0.1:4400` (`http://host.docker.internal:4400` from inside Docker n8n)
  - **Command Center**: `http://127.0.0.1:4401`
  - **Mobile Web**: `http://127.0.0.1:4402`
  - **Oracle 26ai (`resqcity-oracle-26ai`)**: `127.0.0.1:1521` (`FREEPDB1`)
  - **n8n (`resqcity-n8n`)**: `http://127.0.0.1:15679/`

## 2. Pre-M4 Oracle Backup Verification & Migration 004 Activation
A verified 4.9 MiB pre-Migration-004 Data Pump export already exists inside `resqcity-oracle-26ai`:
- `/opt/oracle/admin/FREE/dpdump/55E54F210F100828E0630B00580ADFD0/resqcity_pre_m4_20261209.dmp`

After explicit owner DBA authorization (migration scripts intentionally never execute `GRANT` or `REVOKE`):
```powershell
# 1. Grant required temporary DDL privileges inside FREEPDB1
@"
ALTER SESSION SET CONTAINER = FREEPDB1;
GRANT CREATE TABLE, CREATE SEQUENCE TO RESQCITY_APP;
EXIT;
"@ | docker exec -i resqcity-oracle-26ai sqlplus -s / as sysdba

# 2. Apply Migration 004 from /tmp/sangga-m4/migrations inside container (or fresh repo copy)
docker exec -i resqcity-oracle-26ai bash -c "cd /tmp/sangga-m4/migrations && sqlplus -s /nolog @004_sangga_final_integration.sql"

# 3. Run live Oracle contract test 008
docker exec -i resqcity-oracle-26ai bash -c "cd /tmp/sangga-m4/tests && sqlplus -s /nolog @008_sangga_final_integration_contract.sql"

# 4. Revoke temporary DDL privileges immediately afterward
@"
ALTER SESSION SET CONTAINER = FREEPDB1;
REVOKE CREATE TABLE, CREATE SEQUENCE FROM RESQCITY_APP;
EXIT;
"@ | docker exec -i resqcity-oracle-26ai sqlplus -s / as sysdba
```

## 3. Local Environment Secrets (`apps/api/.env` — gitignored)
Copy [apps/api/.env.example](../../../apps/api/.env.example) to `apps/api/.env` and fill locally (NEVER commit):
- `ORACLE_USER=RESQCITY_APP`, `ORACLE_PASSWORD=...`, `ORACLE_CONNECT_STRING=127.0.0.1:1521/FREEPDB1`
- `RESQCITY_JWT_SECRET=...`, `RESQCITY_TRACKING_SECRET=...`, `SANGGA_N8N_SERVICE_TOKEN=...`
- `NVIDIA_API_KEY=...` (if running API-host ingestion/fallback alongside `nvidia/nemotron-3.5-embed-8b`)
- `OPENROUTER_API_KEY=...` (`OPENROUTER_MODEL=deepseek/deepseek-v4.1-flash`, `OPENROUTER_BASE_URL=https://openrouter.ai/api/v1`)
- `SANGGA_ENABLE_SYNTHETIC_SENSORS=false` (`true` only when demonstrating simulated QC sensors)

## 4. n8n Credential & Corpus Ingestion (`http://127.0.0.1:15679/`)
Both workflows (`SANGGA — Knowledge Ingestion (NVIDIA Nemotron)` and `SANGGA — Emergency Assessment`) are imported cleanly and set `active: 0` with `SANGGA Runtime Config` pointing to `http://host.docker.internal:4400`.
1. Open `http://127.0.0.1:15679/` and configure:
   - Header Auth credential (`SANGGA Service Token (X-Sangga-Service-Token)`): header `X-Sangga-Service-Token`, value matching `SANGGA_N8N_SERVICE_TOKEN`.
   - Bearer Auth credential (`NVIDIA Nemotron API Key`): token matching your NVIDIA API key.
2. Run **SANGGA — Knowledge Ingestion (NVIDIA Nemotron)** manually once to embed and upsert the 12 SOP documents / 24 chunks into Oracle 26ai `KNOWLEDGE_CHUNKS`.
3. Activate **SANGGA — Emergency Assessment** only while presenting or testing with controlled synthetic SOS records (preventing unnecessary LLM/embedding calls when idle).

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
