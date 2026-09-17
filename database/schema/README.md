# ResQCity Oracle schema

Schema fragments are split by dependency order and are included by the
versioned migrations. Do not run fragments out of order or treat them as
repeatable repair scripts.

## Milestone 1 foundation

1. [`001_m1_reference_tables.sql`](001_m1_reference_tables.sql) creates the migration ledger, status/reference tables, and deterministic reference codes.
2. [`002_m1_core_tables.sql`](002_m1_core_tables.sql) creates the 18 normalized emergency-information tables under `RESQCITY_APP`.
3. [`003_m1_indexes.sql`](003_m1_indexes.sql) creates retrieval and foreign-key-supporting indexes.

## Milestone 2 additive delta

1. [`004_m2_public_reference_tables.sql`](004_m2_public_reference_tables.sql) adds the public provenance, QC district/barangay, alias, hospital, public evacuation-site, and evacuation-center hazard tables.
2. [`005_m2_operational_extensions.sql`](005_m2_operational_extensions.sql) adds SOS/reference code tables and allocation statuses, then adds nullable references and constrained operational columns to the M1 evacuation-center, SOS-report, and incident tables.
3. [`006_m2_dispatch_resource_allocations.sql`](006_m2_dispatch_resource_allocations.sql) adds the dispatch-to-inventory reservation bridge with named foreign keys, uniqueness, and quantity/state checks.
4. [`007_m2_indexes.sql`](007_m2_indexes.sql) adds the M2 retrieval and foreign-key-leading indexes.

The M2 delta is additive-only: it preserves all 18 M1 core tables and their
existing semantics, adds 13 tables plus the documented M1 columns and
constraints, and does not drop, truncate, rename, or rebuild existing data.
The normal entrypoint is
[`../migrations/002_m2_operational_logic_and_seed.sql`](../migrations/002_m2_operational_logic_and_seed.sql),
which performs the M1 and first-run/overlap preflights before including these
fragments.

## M6-M8 CP2/M8 authentication and idempotency delta

[`008_m6_m8_auth_and_idempotency.sql`](008_m6_m8_auth_and_idempotency.sql) is
an additive, migration-owned fragment that adds nullable
`USERS.PASSWORD_HASH VARCHAR2(255 CHAR)` and the transaction-owned
`IDEMPOTENCY_COMMANDS` command ledger. The ledger stores a UUID key, command,
authenticated actor, request fingerprint, correlation id, and safe dispatch
result metadata; it never stores credentials. It must be included only by the
guarded version-3 entrypoint
[`../migrations/003_m6_m8_operational_core.sql`](../migrations/003_m6_m8_operational_core.sql).
It contains no password values and is not a standalone repair script. Each
consequential dispatch command inserts and completes its row in the same
NestJS-owned transaction; a failed transaction rolls the ledger row back.
Approval may intentionally carry an omitted or empty `resourceRequests` list
because the existing caller-transactional dispatch package permits a dispatch
with no allocations. When requests are supplied, the API rejects duplicate
inventory IDs, validates positive quantities, and reserves them once in
ascending inventory-ID order.

## M7 Oracle Spatial foundation

[`009_m7_spatial.sql`](009_m7_spatial.sql) is included immediately after the
authentication fragment by the guarded version-3 entrypoint. It adds the
additive `RESQCITY_APP.BARANGAY_BOUNDARIES` table with a unique barangay
identity, provenance foreign keys, an SRID-4326 geometry check, and no seed
rows. It also adds nullable `RESPONDER_TEAMS.LOCATION`, backfilled from
`BASE_LONGITUDE`/`BASE_LATITUDE` as an SRID-4326 point wherever both legacy
coordinates are present, with a validated type/SRID check. It registers
longitude-then-latitude SRID-4326 metadata for the seven point layers
(`SOS_REPORTS`, `INCIDENTS`, `EVACUATION_CENTERS`, `VERIFICATION_EVIDENCE`,
`HOSPITALS`, `PUBLIC_EVACUATION_SITES`, and `RESPONDER_TEAMS`) plus the future
boundary layer, then creates eight `MDSYS.SPATIAL_INDEX_V2` domain indexes.
Point indexes use `layer_gtype=POINT`; the boundary-ready index uses
`layer_gtype=MULTIPOLYGON`, which includes `POLYGON` in Oracle's geometry-type
hierarchy.

Before either M6-M8 schema include, migration 003 checks the prerequisites that
the Spatial domain-index path needs: direct `CREATE TABLE` and `CREATE SEQUENCE`
rows for `RESQCITY_APP` in `DBA_SYS_PRIVS`, plus at least 64 MiB remaining in
the owner's default-tablespace quota (unless unlimited) and at least 64 MiB of
usable current or autoextend capacity. The gates are read-only and do not
change quota. They were added after a clean live attempt failed at the first
`SPATIAL_INDEX_V2` with `ORA-29855`/`ORA-13249`/`ORA-13231`/`ORA-01031` while
`MDSYS` attempted to create an internal `RESQCITY_APP.MDRT_*` table; the owner
had only `CREATE SESSION` and no role-based grant. Migration 003 never grants
or revokes privileges and does not use `ANY` privileges.

The following is a non-executed example of the one-time local DBA prerequisite
and cleanup. Both actions are sensitive, are limited to the owner schema, and
require exact owner authorization:

```sql
-- Non-executed example; run only after exact owner authorization.
GRANT CREATE TABLE, CREATE SEQUENCE TO RESQCITY_APP;

-- After migration 003, contracts 005/006/007, and live validation pass:
REVOKE CREATE TABLE, CREATE SEQUENCE FROM RESQCITY_APP;
```

Because Oracle DDL may persist after a later failure, any partial M6-M8 DDL
requires restoring the clean version-2 snapshot before retrying migration 003;
do not run schema fragments as repair scripts. M6-M8 remains active/unreleased
until the live restore, migration, contracts, and runtime validation pass.

The official PSA and Quezon City source snapshots provide barangay identities,
directories, and facility records, but they do not provide QC polygon
coordinates. The official [Philippine Geoportal](https://geoportal.gov.ph/)
catalog exposes layer metadata, while anonymous WFS access was observed to
return HTTP 401 in this run. Consequently no polygon is fabricated, traced, or
approximated: containment remains an explicit `NO_BOUNDARY_DATA`/no-match
state until an authoritative feature collection is supplied. Migration 003 is
not considered applied or complete until CP5 extends and validates it.
