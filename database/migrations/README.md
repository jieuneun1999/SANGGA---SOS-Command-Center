# Oracle migrations

`000_m0_oracle_probe_bootstrap.sql` is the narrowly scoped Milestone 0 first-run bootstrap for the API feasibility probe. Run it manually inside the existing Oracle container as `/ as sysdba`; it is intentionally not a repeatable Milestone 1 migration.

`001_m1_oracle_foundation.sql` is the versioned Milestone 1 entrypoint. It connects as `/ AS SYSDBA`, switches to `FREEPDB1`, checks that `RESQCITY_APP` exists and that every M1 target object is absent, then includes the reference tables, core tables, indexes, and operational views in dependency order. It records migration version 1 only after all objects are created.

One-time local DBA prerequisite: the M0 probe owner must have at least a finite 128 MiB quota on its default tablespace. In the current local setup the default tablespace is `USERS`, so run this once as a local DBA before the migration:

```sql
ALTER USER RESQCITY_APP QUOTA 128M ON USERS;
```

This is a finite local-development quota, not a production sizing decision. The migration accepts an unlimited quota, checks the quota before any M1 DDL, and never changes the user or quota itself. If `RESQCITY_APP.DEFAULT_TABLESPACE` is not `USERS`, apply the equivalent one-time local DBA quota command to that default tablespace instead.

Safe container workflow (the host path is copied as a complete database tree; no credential is embedded):

```powershell
$env:DOCKER_HOST = 'npipe:////./pipe/dockerDesktopLinuxEngine'
Remove-Item Env:DOCKER_CONTEXT -ErrorAction SilentlyContinue
docker cp .\database resqcity-oracle-26ai:/tmp/resqcity-m1-20260902
docker exec -it --workdir /tmp/resqcity-m1-20260902/migrations resqcity-oracle-26ai sqlplus -L '/ as sysdba' '@001_m1_oracle_foundation.sql'
```

The copied tree must be available at `/tmp/resqcity-m1-20260902` for the command above (use a fresh container-side copy directory when repeating the run). The `--workdir` is required because the migration's `@@../schema/...` includes are relative to `database/migrations`. The migration is fail-fast and does not drop, truncate, overwrite, grant, or request a password. Run the live contract afterward with [`../tests/001_m1_schema_contract.sql`](../tests/001_m1_schema_contract.sql).
