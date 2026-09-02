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
