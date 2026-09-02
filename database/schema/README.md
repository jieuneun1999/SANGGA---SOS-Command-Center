# ResQCity Oracle schema

Milestone 1 schema definitions are split by dependency order:

1. [`001_m1_reference_tables.sql`](001_m1_reference_tables.sql) creates the migration ledger, status/reference tables, and deterministic reference codes.
2. [`002_m1_core_tables.sql`](002_m1_core_tables.sql) creates the 18 normalized emergency-information tables under `RESQCITY_APP`.
3. [`003_m1_indexes.sql`](003_m1_indexes.sql) creates retrieval and foreign-key-supporting indexes.

Run [`../migrations/001_m1_oracle_foundation.sql`](../migrations/001_m1_oracle_foundation.sql) as `/ AS SYSDBA`; do not run the fragments out of order. The migration performs a first-run preflight and never drops or overwrites existing objects.
