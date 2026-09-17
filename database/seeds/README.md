# Oracle seed data

Milestone 2 seed fragments are one-time SQL*Plus DML included by
[`../migrations/002_m2_operational_logic_and_seed.sql`](../migrations/002_m2_operational_logic_and_seed.sql)
after all schema, package, and view validity gates pass. Public/reference data
is loaded before the synthetic operational fixtures. The migration owns the
transaction and records version 2 only after its exact post-seed sanity gate.

## Public and reference data

- [`public/001_dataset_sources_and_districts.sql`](public/001_dataset_sources_and_districts.sql) loads the six source records, six QC districts, SOS/connectivity/transport/allocation code sets, and SOS-to-incident mappings.
- [`public/002_qc_barangays.sql`](public/002_qc_barangays.sql) loads all 142 PSA barangays and the explicit source-name aliases. The live observed alias count is 431.
- [`public/003_qc_hospitals.sql`](public/003_qc_hospitals.sql) loads all 11 government hospitals from the QC guide.
- [`public/004_qc_evacuation_catalog.sql`](public/004_qc_evacuation_catalog.sql) loads 415 flood/fire rows and seven earthquake rows, for 422 public evacuation-site rows; source duplicates are retained.
- [`public/005_operational_evacuation_subset.sql`](public/005_operational_evacuation_subset.sql) loads 24 coordinate-verified operational centers, four per district, and 48 center/hazard mappings.

Source snapshots and provenance are frozen in [`source/manifest.json`](source/manifest.json)
and summarized in the [M2 public-data manifest](../../docs/data/m2-public-data-manifest.md).

## Synthetic operational data

The six [`synthetic/`](synthetic) fragments are academic fixtures, not public
facts:

- `010_demo_users_devices.sql`: 26 users, 20 citizens, and 24 devices.
- `011_response_assets.sql`: 12 responder teams, 48 responders, 96 capabilities, and 18 vehicles.
- `012_resources_inventory.sql`: 13 resources, 108 inventory rows, and 61 resource movements.
- `013_incidents_reports.sql`: 24 incidents, 66 SOS reports, and 60 incident/report links.
- `014_dispatches_allocations.sql`: 15 dispatches and 15 resource allocations.
- `015_history_evidence_audit.sql`: 94 incident-status history rows, 12 evidence rows, and 39 audit rows.

Operational evacuation capacity, occupancy, status, and center-code values are
explicitly marked synthetic. The official source page does not provide those
values; no public fact is represented as synthetic. Synthetic identifiers use
the `SIM-`/`SYN-` conventions enforced by the seed gate.

Do not run seed fragments out of order or independently against a populated
schema. For a failed normal M2 run, the manual resume script is emergency-only
for its exact partial-DDL, zero-seed, version-2-absent state; see the
[migration recovery policy](../migrations/README.md).

## M6-M8 CP2 authentication provisioning

[`synthetic/016_m6_m8_auth_provisioning.sql`](synthetic/016_m6_m8_auth_provisioning.sql)
is an operator-run academic provisioning artifact. It accepts only bound
`demo_username` and `demo_password_hash` values, validates an academic
`SIM-`/`SYN-` user and bcrypt hash shape, and writes only the hash to an active
user row. The repository contains no plaintext password or hash. The caller
must obtain the bcrypt hash outside Git and bind both values from its protected
environment/secret store; do not put values in this SQL file or substitute a
plaintext password. Declare and bind both variables in the protected client
session before invoking the script; the script intentionally does not issue
`VARIABLE` declarations because SQL*Plus would reset caller-provided binds.
For example, in an already protected SQL*Plus session:

```sql
VARIABLE demo_username VARCHAR2(128)
VARIABLE demo_password_hash VARCHAR2(255)
-- Bind both variables through the approved secret-bearing client here.
@synthetic/016_m6_m8_auth_provisioning.sql
```

Provisioning is intentionally separate from migration 003.
