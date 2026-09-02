# ResQCity documentation

Milestone 1 database references:

- [`erd/m1-core-erd.md`](erd/m1-core-erd.md) — finalized normalized core ERD, integrity policy, migration order, and M1 boundaries.
- [`../database/migrations/001_m1_oracle_foundation.sql`](../database/migrations/001_m1_oracle_foundation.sql) — fail-fast first-run Oracle entrypoint.
- [`../database/tests/001_m1_schema_contract.sql`](../database/tests/001_m1_schema_contract.sql) — live metadata and transaction-scoped fixture contract.

Before the migration, a local DBA must perform this one-time prerequisite in the current `USERS` default tablespace:

```sql
ALTER USER RESQCITY_APP QUOTA 128M ON USERS;
```

This is a finite local-development quota. The M1 entrypoint accepts unlimited quota, validates at least 128 MiB before any DDL, and never changes the user or quota. Verify `RESQCITY_APP.DEFAULT_TABLESPACE` first; if it is not `USERS`, use the equivalent one-time local DBA command for that default tablespace.

Safe local execution copies the complete `database` tree into the existing Oracle container and invokes the migration as `/ AS SYSDBA`; credentials are never placed in this repository:

```powershell
$env:DOCKER_HOST = 'npipe:////./pipe/dockerDesktopLinuxEngine'
Remove-Item Env:DOCKER_CONTEXT -ErrorAction SilentlyContinue
docker cp .\database resqcity-oracle-26ai:/tmp/resqcity-m1-20260902
docker exec -it --workdir /tmp/resqcity-m1-20260902/migrations resqcity-oracle-26ai sqlplus -L '/ as sysdba' '@001_m1_oracle_foundation.sql'
docker exec -it --workdir /tmp/resqcity-m1-20260902/tests resqcity-oracle-26ai sqlplus -L '/ as sysdba' '@001_m1_schema_contract.sql'
```

The copied tree must be available at `/tmp/resqcity-m1-20260902`; the migration command's `--workdir` is the copied `migrations` directory so its relative `@@../schema/...` includes resolve. Use a fresh container-side copy directory when repeating the run. No `/tmp` path is embedded in the SQL migration itself.

Milestone 1 stops at the relational foundation: no PL/SQL business procedures, scenario seeds, API/UI integration, graph/vector/RAG/AI behavior, deployment, or production spatial index is included.
