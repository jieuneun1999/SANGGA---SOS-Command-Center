# ResQCity Milestone 2 implementation report

**Status:** MILESTONE_2_COMPLETE — Oracle operational logic and deterministic
public/synthetic seed data verified in the development environment.

**Date:** 2026-09-02 (Asia/Manila)

This report records the observed Milestone 2 implementation boundary. The
canonical continuation record is now [`../../state.md`](../../state.md), which
records `MILESTONE_2_COMPLETE` and `ORACLE_OPERATIONAL_LOGIC_AND_SEED_VERIFIED`.
That state/documentation transition is carried by a non-self-referential
successor and intentionally does not record its own hash. No password, token,
or other secret is recorded here.

## M2 objectives

Milestone 2 extends the verified M1 Oracle foundation with:

- provenance-backed Quezon City public/reference data;
- additive operational references for SOS, incidents, resources, and dispatch;
- caller-transactional PL/SQL business boundaries with audit/history behavior;
- stable operational views and SELECT-only operator queries; and
- deterministic public and academic synthetic seed fixtures with exact sanity gates.

M2 remains Oracle-centered. It does not begin the mobile/server product
integration or any later application, realtime, AI, deployment, or production
hardening milestone.

## Implementation files and groups

- **Schema:** [`database/schema/004_m2_public_reference_tables.sql`](../../database/schema/004_m2_public_reference_tables.sql), [`005_m2_operational_extensions.sql`](../../database/schema/005_m2_operational_extensions.sql), [`006_m2_dispatch_resource_allocations.sql`](../../database/schema/006_m2_dispatch_resource_allocations.sql), and [`007_m2_indexes.sql`](../../database/schema/007_m2_indexes.sql).
- **ERD:** [`m2-operational-erd.md`](../erd/m2-operational-erd.md) documents the additive M2 entities, M2-added columns, and every M2 foreign-key relationship while retaining the M1 ERD as the base.
- **Migration:** [`database/migrations/002_m2_operational_logic_and_seed.sql`](../../database/migrations/002_m2_operational_logic_and_seed.sql) is the normal first-run entrypoint. [`database/migrations/manual/002_m2_resume_known_partial_ddl.sql`](../../database/migrations/manual/002_m2_resume_known_partial_ddl.sql) is an emergency-only resume artifact for the exact known partial-DDL, zero-seed, version-2-absent state.
- **Packages:** [`database/procedures/001_pkg_audit.sql`](../../database/procedures/001_pkg_audit.sql) through [`005_pkg_dispatch.sql`](../../database/procedures/005_pkg_dispatch.sql).
- **Views and queries:** [`database/views/002_m2_operational_views.sql`](../../database/views/002_m2_operational_views.sql) and the ten scripts under [`database/queries/m2/`](../../database/queries/m2/).
- **Public data:** [`database/seeds/public/`](../../database/seeds/public/) fragments `001`–`005`, with source snapshots documented in the [M2 public-data manifest](../data/m2-public-data-manifest.md).
- **Synthetic data:** [`database/seeds/synthetic/`](../../database/seeds/synthetic/) fragments `010`–`015`, explicitly marked as academic fixtures.
- **Contracts:** [M1 schema](../../database/tests/001_m1_schema_contract.sql), [M2 schema](../../database/tests/002_m2_schema_contract.sql), [M2 business logic](../../database/tests/003_m2_business_logic_contract.sql), and [M2 seed](../../database/tests/004_m2_seed_contract.sql).

The M0 application shells, Docker/n8n feasibility artifacts, and frozen
concept remain bounded to their existing scopes.

## Schema delta

The M2 schema is additive-only and preserves all 18 M1 core tables and their
semantics. It adds these 13 tables:

`DATASET_SOURCES`, `QC_DISTRICTS`, `BARANGAYS`, `BARANGAY_ALIASES`,
`HOSPITALS`, `PUBLIC_EVACUATION_SITES`, `EVACUATION_CENTER_HAZARDS`,
`SOS_EMERGENCY_TYPES`, `CONNECTIVITY_STATES`, `TRANSPORT_METHODS`,
`SOS_TO_INCIDENT_TYPE_MAP`, `RESOURCE_ALLOCATION_STATUSES`, and
`DISPATCH_RESOURCE_ALLOCATIONS`.

It adds nullable public-site/barangay/synthetic references to
`EVACUATION_CENTERS`, mobile idempotency and SOS context fields plus named
foreign keys to `SOS_REPORTS`, a barangay reference to `INCIDENTS`, and the
dispatch-to-inventory reservation bridge with named uniqueness, quantity, state,
and ownership constraints. The M2 schema fragment adds 27 retrieval and
foreign-key-leading indexes. No M2 schema fragment performs a drop, truncate,
rename, or destructive rebuild.

## Package contracts

All five package specifications and bodies were observed valid in the live
database and passed the M2 business-logic contract:

- `PKG_AUDIT` records validated JSON/event metadata in the caller's transaction.
- `PKG_SOS` validates, creates idempotent client reports, and verifies or cancels reports.
- `PKG_INCIDENT` creates incidents from reports, links reports, sets priority, and controls status transitions.
- `PKG_RESOURCE` receives, issues, transfers, reserves, issues reserved quantities, and releases reservations with stable locking and audit events.
- `PKG_DISPATCH` creates recommendations and controls approval, en-route, arrival, completion, and cancellation transitions with related asset/audit updates.

The package boundaries do not commit or roll back internally; transaction
ownership remains with the caller.

## Operational views and queries

The live view surface contains ten valid views: the four M1 read models remain
available, `V_EVACUATION_CAPACITY` is enhanced compatibly, and M2 adds
`V_SOS_INBOX`, `V_INCIDENT_OVERVIEW`, `V_ACTIVE_DISPATCHES`,
`V_AVAILABLE_RESPONSE_ASSETS`, `V_HOSPITAL_DIRECTORY`, and
`V_INCIDENT_TIMELINE`. The ten canonical M2 query scripts execute successfully
and are SELECT-only operator/developer projections.

Observed view rows are: SOS inbox `6`, incident overview `24`, active
dispatches `5`, available assets `52`, hospitals `11`, evacuation capacity
`24`, and timeline `94`.

## Observed public data

| Dataset surface | Observed result |
| --- | ---: |
| Source records | 6 |
| QC districts | 6 |
| Barangays / population checksum | 142 / 3,084,270 |
| Barangay aliases | 431 |
| Government hospitals | 11 |
| Public evacuation sites | 422 (415 flood/fire + 7 earthquake) |
| Operational evacuation centers | 24 (4 per district) |
| Evacuation-center hazard mappings | 48 |

The official snapshots, retrieval metadata, hashes, normalization, alias
reconciliation, and synthetic-field warning are in the [public-data manifest](../data/m2-public-data-manifest.md).

## Observed synthetic data

| Synthetic surface | Observed result |
| --- | ---: |
| Users / citizens / devices | 26 / 20 / 24 |
| Responder teams / responders / capabilities / vehicles | 12 / 48 / 96 / 18 |
| Resources / inventory rows / movements | 13 / 108 / 61 |
| Incidents / SOS reports / incident-report links | 24 / 66 / 60 |
| Dispatches / resource allocations | 15 / 15 |
| Incident-status history / evidence / audit rows | 94 / 12 / 39 |

These are academic operational fixtures. Evacuation capacity, occupancy, and
status values are explicitly synthetic and are not public government facts.
Following the final alignment of the earthquake exercise (`SIM-INC-006` with
`SIM-SOS-022` through `SIM-SOS-024`) to District 3 Pansol, synthetic incidents
and synthetic SOS reports each cover all six QC districts. All major incident
types and dispatch lifecycle statuses are represented; synthetic values remain
explicitly marked.

## Migration and recovery note

The normal M2 first-run migration passed its preflights, created the additive
schema, packages, and views, and stopped at its validity gate before any public
or synthetic seed DML. The guarded manual resume artifact then verified the
exact partial-DDL state, verified empty seed targets, included public seeds
before synthetic seeds, repeated the normal migration's exact post-seed sanity
gate, and recorded version 2 only after every gate passed.

The live ledger now observes version 1 exactly once and version 2 exactly once.
A repeated recovery attempt was rejected before DML with `ORA-20804`, and the
checksum remained `1|26|142|15`.

## Validation evidence

| Check | Observed result |
| --- | --- |
| M1 schema contract | All markers `PASS` |
| M2 schema contract | All markers `PASS` |
| M2 business-logic contract | All markers `PASS` |
| M2 seed contract | All markers `PASS` |
| Ten canonical M2 query scripts | 10/10 executed live |
| `pnpm lint` | exit 0 |
| `pnpm test` | 13/13 passed |
| `pnpm typecheck` | exit 0 |
| `pnpm build` | exit 0 |
| API e2e suite | 6/6 passed |
| Android export | exit 0 |
| `node --test database/tests/m2-source-snapshots.test.cjs` | 6/6 passed |
| Migration ledger | version 1 = 1, version 2 = 1 |
| `RESQCITY_APP` invalid objects | 0 |
| Documentation links | 0 broken |
| M2 ERD coverage | 20/20 entities; 27/27 M2 foreign keys |
| Secret scans | 0 findings |
| Staged diff check | passed for the immutable implementation snapshot |

The final Oracle surface observed 50 tables, 10 valid views, five valid
package specifications, five valid package bodies, 204 indexes, 99 foreign
keys, and 538 enabled and validated constraints. The Oracle container was
`resqcity-oracle-26ai` on network `resqcity-dev`, using the official `latest`
image at digest
`sha256:f988b0c04c4c386cd306a2a914c0d7a9702d83acc31b064a28ad8eb6278a8fba`,
bound to `127.0.0.1:1521`, running, healthy, and restart `0`. `FREEPDB1` was
`READ WRITE` with `AL32UTF8`; the finite quota was `128 MiB` and observed
`RESQCITY_APP` use was `20.8 MiB`.

The verified n8n runtime was `resqcity-n8n` on `resqcity-dev`, using
`docker.n8n.io/n8nio/n8n:2.36.9` at digest
`sha256:a9e2e3c8006ed453238266669ea1274be7136f515abe290a2f75a0ab9044c93d`,
bound to `127.0.0.1:15679`, running, healthy, and restart `0`. Its M0
feasibility workflow remains inactive/manual; no production workflow
activation is claimed.

## Known deferred items and M2 exclusions

Per [section 21 of the M2 plan](../../ResQCity_Milestone_2_Full_Implementation_Plan.md),
the following remain deferred:

- **M3:** React Native SOS form, SQLite mobile offline queue, NestJS production SOS endpoint, and mobile/server domain integration.
- **M4:** WebSocket realtime alerts and the SOS-marker realtime vertical slice.
- **M5:** Full map-first command-center UX.
- **M6:** Operator application lifecycle UI.
- **M7:** Production Spatial metadata/indexes, point-in-polygon barangay derivation, and nearest responder/hospital/evacuation queries.
- **M8:** Advanced dispatch concurrency hardening.
- **M9:** New production n8n orchestration flows.
- **M10:** Urgency, credibility, and abuse scoring.
- **M11:** Runtime weather/disaster API ingestion.
- **M12:** Oracle Vector/RAG.
- **M13:** LLM/agentic assessment.
- **Later:** Graph implementation, authentication implementation, and deployment.

**M3 has not begun.** No M3 code, runtime integration, or production endpoint
is claimed by this report.

## Canonical Git boundary and state transition

- The GitHub repository is `PRIVATE`, its default branch is `main`, and the exact immutable M2 implementation snapshot is commit `3c0dbc4bae4613c62e441dcfa36798209b2979a8`.
- That implementation commit is pushed to `origin/main`; `git ls-remote origin refs/heads/main` matched the exact hash.
- [`state.md`](../../state.md) is now the canonical M2 continuation state with `MILESTONE_2_COMPLETE` and `ORACLE_OPERATIONAL_LOGIC_AND_SEED_VERIFIED`.
- The state/documentation update is carried by a non-self-referential successor; its hash is intentionally not recorded in itself or this report.
- No production deployment, publication, or activation is claimed.
