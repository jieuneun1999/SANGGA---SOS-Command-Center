# Oracle migrations

These SQL*Plus entrypoints are first-run, fail-fast migrations. They are not
general repair scripts and do not contain passwords or other credentials.

## Entry points

- [`000_m0_oracle_probe_bootstrap.sql`](000_m0_oracle_probe_bootstrap.sql) is the narrowly scoped M0 Oracle feasibility-probe bootstrap. Run it manually as `/ AS SYSDBA`; it is not a repeatable M1/M2 migration.
- [`001_m1_oracle_foundation.sql`](001_m1_oracle_foundation.sql) creates the verified M1 relational foundation and records migration version 1 only after its object gates pass.
- [`002_m2_operational_logic_and_seed.sql`](002_m2_operational_logic_and_seed.sql) is the normal M2 first-run entrypoint. It fails closed when M2 objects or version 2 already exist, and it never attempts to repair a partial M2 state.
- [`manual/002_m2_resume_known_partial_ddl.sql`](manual/002_m2_resume_known_partial_ddl.sql) is an emergency/manual resume artifact for one exact known partial-DDL state. It must not be used for a normal first run.
- [`003_m6_m8_operational_core.sql`](003_m6_m8_operational_core.sql) is the
  guarded, not-yet-applied version-3 M6-M8 entrypoint. It includes the CP2
  nullable `USERS.PASSWORD_HASH` column, the M8 transaction-owned
  `IDEMPOTENCY_COMMANDS` ledger, and the M7 boundary-ready Spatial
  metadata/index foundation, including the persisted responder-team base point.
  It remains first-run/fail-closed until all M8 runtime and live concurrency
  gates are validated.

## M2 preconditions and execution order

Run the normal M2 entrypoint from `database/migrations` as `/ AS SYSDBA` with
the `FREEPDB1` pluggable database selected:

```powershell
cd database/migrations
sqlplus / as sysdba
@002_m2_operational_logic_and_seed.sql
```

Before any M2 DDL, the entrypoint verifies that `RESQCITY_APP` exists, the M1
ledger contains version 1 exactly once, version 2 is absent, all required M1
objects and base columns are valid, no M2 target object or additive column
overlaps an existing object, and the user quota/default tablespace has the
required headroom. In the current local setup the owner uses `USERS`; the
one-time local DBA prerequisite, when needed, is:

```sql
ALTER USER RESQCITY_APP QUOTA 128M ON USERS;
```

Verify `RESQCITY_APP.DEFAULT_TABLESPACE` first and apply the equivalent
finite local-development quota command if it is not `USERS`. The migration
does not change the quota itself.

The normal M2 include order is:

1. M2 schema fragments [`004`](../schema/004_m2_public_reference_tables.sql), [`005`](../schema/005_m2_operational_extensions.sql), [`006`](../schema/006_m2_dispatch_resource_allocations.sql), and [`007`](../schema/007_m2_indexes.sql).
2. Package specifications and bodies [`001_pkg_audit.sql`](../procedures/001_pkg_audit.sql) through [`005_pkg_dispatch.sql`](../procedures/005_pkg_dispatch.sql).
3. M2 operational views [`002_m2_operational_views.sql`](../views/002_m2_operational_views.sql), followed by the program-object and valid-view gate.
4. Public seeds `001`–`005`, then synthetic seeds `010`–`015`.
5. The exact post-seed sanity gate, followed only then by the version-2 ledger insert and final commit.

All `@@` paths are relative to the entrypoint's `database/migrations`
directory. Use a complete, current copy of the repository database tree when
running inside a container.

## Failure, recovery, and testing policy

The normal M2 and manual-resume entrypoints use SQL*Plus `WHENEVER SQLERROR ... ROLLBACK` and
`WHENEVER OSERROR ... ROLLBACK`, with autocommit disabled. The normal M2
entrypoint validates every required program object before seed DML and records
version 2 last. Oracle DDL may persist after a failed first-run validity gate,
so a rerun of the normal entrypoint is intentionally rejected rather than
attempting a destructive repair.

Use the manual resume script only when all of these facts are already observed:

- normal M2 DDL, packages, and views completed and stopped at the validity gate;
- no public or synthetic seed rows were applied;
- version 1 exists exactly once and version 2 is absent; and
- the script's exact M2 table, column, package, view, index, validity, and empty-seed-target gates pass.

Invoke it from its own directory so its relative includes resolve:

```powershell
cd database/migrations/manual
sqlplus / as sysdba
@002_m2_resume_known_partial_ddl.sql
```

It does not recreate schema or views, fails before DML when the known state is
not present, repeats the normal post-seed gate, and records version 2 only at
the end. Do not use it as the normal first-run path.

Run the live contracts after a migration with [M1 schema contract](../tests/001_m1_schema_contract.sql), [M2 schema contract](../tests/002_m2_schema_contract.sql), [M2 business-logic contract](../tests/003_m2_business_logic_contract.sql), and [M2 seed contract](../tests/004_m2_seed_contract.sql). The repository-only source snapshot check is [`m2-source-snapshots.test.cjs`](../tests/m2-source-snapshots.test.cjs). Observed M2 results and the local/unreleased boundary are recorded in the [M2 implementation report](../../docs/milestones/m2-implementation-report.md).

## M6-M8 combined version-3 entrypoint (CP2 + M7 + M8 foundation)

Run the guarded combined M6-M8 slice only after M2 version 2 is present. From this
directory, invoke:

```powershell
sqlplus / as sysdba
@003_m6_m8_operational_core.sql
```

The entrypoint fails closed when version 3, `USERS.PASSWORD_HASH`, the
`IDEMPOTENCY_COMMANDS` table/index, the `RESPONDER_TEAMS.LOCATION` target
column, any M7 target object, or any M7 metadata row already exists. It records
version 3 exactly once as `M6_M8_OPERATIONAL_CORE` only after authentication,
idempotency, boundary, team-location, metadata, Spatial-index, and
geometry/backfill postflight gates pass. Runtime approval and live concurrency
validation remain separate release gates and must pass before treating the
migration as an applied/released M6-M8 system.

Run the matching authentication contract at
[`../tests/005_m6_m8_auth_contract.sql`](../tests/005_m6_m8_auth_contract.sql).
Run the read-only Spatial contract at
[`../tests/006_m7_spatial_contract.sql`](../tests/006_m7_spatial_contract.sql).
Run the read-only M8 schema/package contract at
[`../tests/007_m8_atomic_dispatch_contract.sql`](../tests/007_m8_atomic_dispatch_contract.sql).

## Guarded recovery and validation (M6-M8 active/unreleased)

Migration `003` is a first-run, fail-closed entrypoint. Oracle DDL
auto-commits, so a later gate can still leave a partial state; never rerun it
against that state and never use an in-place repair or cleanup script. The
first local live attempt stopped during metadata registration with `ORA-06598`:
in Oracle 26ai,
`MDSYS.SDO_UTIL.INSERT_SDO_GEOM_METADATA` is `AUTHID CURRENT_USER` when invoked
through `SYS`. Version 3 was not recorded, but three target objects and two
columns were auto-committed.

The corrected source uses the temporary
`RESQCITY_APP.RQC_M7_REGISTER_METADATA_TMP AUTHID DEFINER` helper, calls the
supported metadata API as the owner, and then drops the helper. It grants no
`INHERIT PRIVILEGES` and uses no credential workaround. The repository source
contract is 5/5 in the current local run, as checked by
[`m7-spatial-source-contract.test.cjs`](../tests/m7-spatial-source-contract.test.cjs),
but a live rerun remains required. Static/source checks do not constitute live
Oracle evidence.

The subsequent clean version-2 restore reproduced a separate first-run root
cause at the first `SPATIAL_INDEX_V2`: Oracle returned
`ORA-29855`/`ORA-13249`/`ORA-13231`/`ORA-01031` while `MDSYS` attempted to create
an internal `RESQCITY_APP.MDRT_*` table. Direct inspection showed that
`RESQCITY_APP` had only `CREATE SESSION` and no role-based grant, while its
finite `USERS` quota was 128 MiB with approximately 20.8 MiB used. Migration
003 therefore now fails closed before either schema include with two
owner-scoped gates: `DBA_SYS_PRIVS` must show direct `CREATE TABLE` and
`CREATE SEQUENCE` grants, and the owner quota (unless unlimited) plus current or
autoextend default-tablespace capacity must each retain at least 64 MiB. The
gates emit `M6_M8_PRIVILEGE_PREFLIGHT|PASS` and
`M6_M8_STORAGE_PREFLIGHT|PASS`; migration 003 does not change quota.

For a local retry, the following is a non-executed example only. These are
sensitive, owner-scoped DBA actions that require exact owner authorization for
each use; they grant no `ANY` privilege, and migration 003 never grants or
revokes them:

```sql
-- Non-executed example; run only after exact owner authorization.
GRANT CREATE TABLE, CREATE SEQUENCE TO RESQCITY_APP;

-- After migration 003, contracts 005/006/007, and live validation pass:
REVOKE CREATE TABLE, CREATE SEQUENCE FROM RESQCITY_APP;
```

Oracle DDL may auto-commit before a later gate fails. Any partial DDL therefore
requires restoring the clean `resqcity-oracle-data-pre-m6m8-20260913` snapshot
before retry; do not rerun migration 003 against a partial state or use an
in-place repair script. M6-M8 remains active/unreleased until the restore,
migration, contracts, and live validation are separately observed.

The current clean offline snapshot volume is
`resqcity-oracle-data-pre-m6m8-20260913`. Restoring it into the exact active
volume `resqcity-oracle-data` is destructive and requires exact owner
authorization. Before any restore, the owner must provide this sentence
verbatim; its presence in this runbook is not authorization:

```text
I authorize replacing the Docker volume resqcity-oracle-data with the contents of resqcity-oracle-data-pre-m6m8-20260913.
```

After that authorization, the restore sequence is prose-only: stop the exact
Oracle container `resqcity-oracle-26ai`; validate its exact mounts and volume
bindings, including the snapshot source and active destination; clear only the
contents of the exact active volume; copy the snapshot contents into that
volume; restart the exact container and complete its health check; then verify
that `FREEPDB1` is read/write, migration versions 1 and 2 are present exactly
once, version 3 is absent, and no M6-M8 target objects or metadata rows overlap
the preserved state.

Once the clean restore is verified, apply
[`003_m6_m8_operational_core.sql`](003_m6_m8_operational_core.sql) from
`database/migrations` using a current database-tree copy inside the container
or a host SQL*Plus client. Then run contracts `005/006/007` in order using
[`005_m6_m8_auth_contract.sql`](../tests/005_m6_m8_auth_contract.sql),
[`006_m7_spatial_contract.sql`](../tests/006_m7_spatial_contract.sql), and
[`007_m8_atomic_dispatch_contract.sql`](../tests/007_m8_atomic_dispatch_contract.sql).
Rerun `003` afterward to prove it fails closed before mutation on the recorded
version-3 state. Only after those checks pass, run the opt-in real-Oracle M8
harness according to the [live README](../../apps/api/test/live/README.md).

The source-contract result and the live Oracle restore, migration, contracts,
and harness results must remain separately reported. Until every live gate is
observed, M6-M8 remains active/unreleased; this runbook makes no completion,
release, deployment, publication, or activation claim.
