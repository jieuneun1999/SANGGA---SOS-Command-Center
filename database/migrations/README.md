# Oracle migrations

These SQL*Plus entrypoints are first-run, fail-fast migrations. They are not
general repair scripts and do not contain passwords or other credentials.

## Entry points

- [`000_m0_oracle_probe_bootstrap.sql`](000_m0_oracle_probe_bootstrap.sql) is the narrowly scoped M0 Oracle feasibility-probe bootstrap. Run it manually as `/ AS SYSDBA`; it is not a repeatable M1/M2 migration.
- [`001_m1_oracle_foundation.sql`](001_m1_oracle_foundation.sql) creates the verified M1 relational foundation and records migration version 1 only after its object gates pass.
- [`002_m2_operational_logic_and_seed.sql`](002_m2_operational_logic_and_seed.sql) is the normal M2 first-run entrypoint. It fails closed when M2 objects or version 2 already exist, and it never attempts to repair a partial M2 state.
- [`manual/002_m2_resume_known_partial_ddl.sql`](manual/002_m2_resume_known_partial_ddl.sql) is an emergency/manual resume artifact for one exact known partial-DDL state. It must not be used for a normal first run.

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
