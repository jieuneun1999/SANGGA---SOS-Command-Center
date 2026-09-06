# ResQCity canonical project state

STATE_VERSION: 3
STATE_MARKERS: 6/6
UPDATED: 2026-09-06 (Asia/Manila)
PROJECT: ResQCity
ROOT: C:\Users\Papa\Desktop\Knowledgebase\Projects\ResQCity

## Lifecycle

STATUS: M3_M5_FIRST_SLICE_READY
READINESS: ORACLE_BACKED_SOS_REALTIME_MAP_ACK_VERIFIED
SCOPE: Preserved M0–M2 foundation plus the bounded local M3–M5 first slice; M6+ remains excluded.
NEXT_ACTION: Owner review of the live local surfaces; only when separately authorized, plan the next bounded milestone (M6 or another explicitly chosen scope).

The frozen implementation document remains the governing technical authority:
[ResQCity_Project_Concept_Frozen_Implementation.md](./ResQCity_Project_Concept_Frozen_Implementation.md)

FROZEN_DOCUMENT_SHA256: 889441469B917CD557E7F3FD5E4AEDFFA123D6061881C67778A45B397F08F476
M2_PLAN_SHA256: 6DB599A9565B3EF4C8BF187F7843B33F6F71F59CF46094B7F33D30FCACAAF52F

## State markers

1. LIFECYCLE: `M3_M5_FIRST_SLICE_READY`
2. READINESS: `ORACLE_BACKED_SOS_REALTIME_MAP_ACK_VERIFIED`
3. RUNTIMES: Oracle `resqcity-oracle-26ai`, NestJS API, Expo web, and Next.js command center were running and returned the documented local health/HTTP checks; the preserved n8n/M0 artifacts remain available.
4. VALIDATION: M2 contracts and live queries remain verified; the first slice passed the documented 70 unit tests, 11 API e2e tests, workspace lint/typecheck/build, Android/web exports, native Android evidence, browser flow, and finish review.
5. BOUNDARIES: M3–M5 implementation snapshot `90d4f1af84a3c9f3ed83ac4dba6504a2c83d393f` is pushed to private `origin/main` and `git ls-remote origin refs/heads/main` matched it. The M2 snapshot `3c0dbc4bae4613c62e441dcfa36798209b2979a8` remains its predecessor/history. This state/documentation successor intentionally does not self-record its own future hash. No database/ERD change occurred.
6. NEXT_ACTION: Owner review of the live local surfaces; only when separately authorized, plan the next bounded milestone (M6 or another explicitly chosen scope).

## Milestone 2 boundary

Milestone 2 is the verified Oracle operational-logic and deterministic-data
boundary built additively over the preserved M0/M1 foundation. It includes
public Quezon City reference data, synthetic academic operational fixtures,
five caller-transactional PL/SQL packages, operational views and SELECT-only
queries, and the corresponding contracts and documentation.

M0, M1, and M2 remain complete and preserved. The bounded M3–M5 first slice
now adds the local React Native/Expo SOS flow, durable SQLite queue, NestJS
validation and Oracle-backed persistence, post-commit realtime map alert, and
operator acknowledgement. The first-slice finish review, evidence, and
deferred boundaries are recorded in the [M3–M5 first-slice report](docs/milestones/m3-m5-first-slice-report.md) and [implemented design](DESIGN.md).
This does not claim global completion of every M3/M4/M5 ambition. No production
deployment, publication, or activation is claimed.

## M3–M5 first-slice boundary

The citizen app is a React Native/Expo surface with a durable local SQLite
queue written before transmission, distinct sent/pending/error states, retry,
and status/history read-back. NestJS owns validation, idempotency, transaction
ownership, and safe error mapping; the existing Oracle `PKG_SOS` package owns
the report and acknowledgement business boundary. A post-commit Socket.IO
event updates the command center without a manual refresh.

The command center is a map-first MapLibre surface with a georeferenced
Quezon City boundary, stored-coordinate markers, floating queue, inspector,
timeline, overlays, and screen-fixed HUD. Rail/marker selection smoothly
`flyTo`s the selected report while retaining the marker DOM; the fixed
full-map crosshair/reticle is removed. Weather/rain radar is truthfully
provider-unavailable and deferred to M11. Unsupported dispatch, contact,
request, notes, and media actions remain unavailable rather than placeholder
claims.

The complete local evidence and finish verdict are in the [M3–M5 first-slice report](docs/milestones/m3-m5-first-slice-report.md); the implemented visual world is in [DESIGN.md](DESIGN.md).

## Repository and Git boundary

- Local branch: `main`.
- GitHub origin: `https://github.com/jieuneun1999/ResQCity.git`.
- GitHub visibility: `PRIVATE`; default branch: `main`.
- The immutable M3–M5 first-slice implementation snapshot is commit `90d4f1af84a3c9f3ed83ac4dba6504a2c83d393f`.
- That M3–M5 implementation commit is pushed to private `origin/main`, and `git ls-remote origin refs/heads/main` matched the exact hash.
- The exact immutable M2 implementation snapshot is commit `3c0dbc4bae4613c62e441dcfa36798209b2979a8`.
- The M2 implementation commit remains the predecessor/history boundary. This state/documentation transition is a successor to the M3–M5 implementation snapshot and intentionally does not self-record its own future hash.
- No production deployment, publication, or activation is implied by the repository boundary.
- No password, credential, token, or secret is recorded in this state file.

## Oracle AI Database 26ai Free

- Container: `resqcity-oracle-26ai`; network: `resqcity-dev`.
- Official image: `container-registry.oracle.com/database/free:latest`.
- Image digest: `sha256:f988b0c04c4c386cd306a2a914c0d7a9702d83acc31b064a28ad8eb6278a8fba`.
- Loopback binding: `127.0.0.1:1521->1521`; state: `running`; health: `healthy`; restart count: `0`.
- PDB: `FREEPDB1`, `READ WRITE`; character set: `AL32UTF8` retained.
- Finite `RESQCITY_APP` quota: `128 MiB`; observed use: `20.8 MiB`.
- Migrations version `1` and version `2` each exist exactly once.
- Total `RESQCITY_APP` tables: `50`, including preserved M0/M1 tables and M2 additions.
- Valid views: `10`.
- Valid package specifications: `5`; valid package bodies: `5`.
- Indexes: `204`; foreign keys: `99`; enabled and validated constraints: `538`.
- Invalid objects: `0`.
- The M0 probe table remains present and its rollback behavior remains verified.

## ResQCity-local n8n Community

- Container: `resqcity-n8n`; network: `resqcity-dev`.
- Image: `docker.n8n.io/n8nio/n8n:2.36.9`.
- Image digest: `sha256:a9e2e3c8006ed453238266669ea1274be7136f515abe290a2f75a0ab9044c93d`.
- Loopback binding: `127.0.0.1:15679->5678`; state: `running`; health: `healthy`; restart count: `0`.
- Health endpoint: `GET /healthz` returned `200 {"status":"ok"}` during verification.
- Workflow: `Verify ResQCity Oracle via NestJS` (`7e3b9f85-2f94-4ca3-8a34-4a9f5d7c2e61`).
- The M0 workflow remains an inactive/manual two-node flow: Manual Trigger → HTTP Request, posting to the NestJS Oracle feasibility endpoint.
- The controlled live feasibility execution previously passed with `status: ok` and `deletedRows: 1`; no new production workflow activation is claimed.

## M2 canonical artifacts

The M2 implementation and evidence are represented by these artifact groups:

- [M2 implementation plan](./ResQCity_Milestone_2_Full_Implementation_Plan.md) and [frozen concept](./ResQCity_Project_Concept_Frozen_Implementation.md).
- [Normal M2 migration](database/migrations/002_m2_operational_logic_and_seed.sql) and the [manual recovery artifact](database/migrations/manual/002_m2_resume_known_partial_ddl.sql) for the exact known partial-DDL, zero-seed, version-2-absent state.
- Four additive [schema fragments](database/schema/004_m2_public_reference_tables.sql), [operational extensions](database/schema/005_m2_operational_extensions.sql), [dispatch/resource bridge](database/schema/006_m2_dispatch_resource_allocations.sql), and [indexes](database/schema/007_m2_indexes.sql).
- Five [caller-transactional package artifacts](database/procedures/001_pkg_audit.sql), `PKG_SOS`, `PKG_INCIDENT`, `PKG_RESOURCE`, and `PKG_DISPATCH`.
- [M2 operational views](database/views/002_m2_operational_views.sql) and the [ten canonical M2 queries](database/queries/m2/001_sos_inbox.sql) through `010_hospital_directory.sql`.
- [Public-data manifest](docs/data/m2-public-data-manifest.md), [source manifest](database/seeds/source/manifest.json), official [source snapshots](database/seeds/source/), and [public seeds](database/seeds/public/).
- [Synthetic seeds](database/seeds/synthetic/) for academic users, response assets, resources, incidents, SOS reports, dispatches, history, evidence, and audit fixtures.
- Four Oracle contracts: [M1 schema](database/tests/001_m1_schema_contract.sql), [M2 schema](database/tests/002_m2_schema_contract.sql), [M2 business logic](database/tests/003_m2_business_logic_contract.sql), and [M2 seeds](database/tests/004_m2_seed_contract.sql).
- [M2 operational ERD](docs/erd/m2-operational-erd.md) and [M2 implementation report](docs/milestones/m2-implementation-report.md), with the M1 ERD and runbooks retained as the foundation.

The existing M0 artifacts remain canonical and are preserved:

- [README.md](./README.md);
- [oracle-feasibility.service.ts](apps/api/src/oracle-feasibility.service.ts);
- [oracle-feasibility.service.spec.ts](apps/api/src/oracle-feasibility.service.spec.ts);
- [oracle.controller.ts](apps/api/src/oracle.controller.ts);
- [000_m0_oracle_probe_bootstrap.sql](database/migrations/000_m0_oracle_probe_bootstrap.sql);
- [n8n compose](docker/n8n.compose.yml);
- [n8n workflow](n8n/workflows/verify-resqcity-oracle.json);
- [MapLibre view](apps/command-center/components/map-view.tsx);
- [Map configuration](apps/command-center/lib/map-config.ts);
- [Expo shell](apps/mobile/App.tsx).

## M1 foundation retained for continuation

M1 remains the additive Oracle DBMS foundation: migration version 1,
normalized core/reference schema, integrity constraints, indexes, audit fields,
initial views, ERD, and runbooks. Its eighteen M1 tables and four original
views remain available beneath the M2 additions. M1's exclusions were not
silently promoted: later application integration, graph/vector/RAG/AI,
authentication implementation, deployment, and production spatial behavior
remain deferred below.

## Public/reference observations

- Dataset sources: `6`.
- QC districts: `6`.
- Barangays: `142`; population checksum: `3,084,270`.
- Barangay aliases: `431`.
- Hospitals: `11`.
- Public evacuation rows: `422` (`415` flood/fire plus `7` earthquake).
- Operational evacuation centers: `24` (`4` per district).
- Evacuation-center hazard mappings: `48`.
- All six official snapshot SHA-256 values are verified by the manifest/source test; see the [M2 public-data manifest](docs/data/m2-public-data-manifest.md) rather than duplicating the hashes here.
- Public source spelling, PSGC normalization, alias reconciliation, and the synthetic operational-field warning remain documented by that manifest.

## Synthetic observations

- Users / citizens / devices: `26 / 20 / 24`.
- Teams / responders / capabilities / vehicles: `12 / 48 / 96 / 18`.
- Resources / inventory / movements: `13 / 108 / 61`.
- Incidents / SOS reports / incident-report links: `24 / 66 / 60`.
- Dispatches / allocations: `15 / 15`.
- History / evidence / audit rows: `94 / 12 / 39`.
- Incidents and SOS reports each cover all `6` QC districts after the canonical synthetic Pansol alignment.
- All major incident types and dispatch lifecycle statuses are represented.
- Synthetic users, assets, resource operations, incidents, dispatches, evacuation capacity, occupancy, and status values remain explicitly marked as academic fixtures, not public facts.

## Application runtime facts retained for continuation

### NestJS API

- Workspace: `apps/api`; package: `@resqcity/api`.
- `node-oracledb` version `7.0.1`; thin mode; verified connect string targeted `FREEPDB1`.
- M0 health, Oracle health, read/write, Spatial, and VECTOR feasibility probes passed.
- The first-slice API was checked at `http://localhost:3000`, including
  `GET /oracle/health` and `GET /api/operations/snapshot`; connection values
  remain externally supplied and no credential is recorded here.

### Next.js command center

- Workspace: `apps/command-center`; Next.js `16.3.3`; MapLibre GL `6.6.0`.
- A real MapLibre canvas rendered at `http://localhost:3001`, centered on
  Quezon City with the georeferenced boundary, stored-coordinate report
  markers, M2 overlays, map controls, queue, inspector, and realtime state.
- Rail/marker selection smoothly focuses stored coordinates without marker
  rebuild/pop; the map HUD remains screen-fixed while the boundary moves with
  the camera.

### React Native / Expo mobile

- Workspace: `apps/mobile`; Expo SDK `57.0.18`; React Native `0.86.3`.
- Android Studio, Android API 36 Google APIs x86_64 tooling, and the
  `ResQCity_API_36` emulator remain installed and available.
- The first-slice Expo web surface was checked at `http://localhost:8081`, and
  native Android evidence shows the SOS home/category flow at Android
  dimensions. Expo Android and web exports both passed.

## Recovery and validation evidence

### Migration recovery

- The normal M2 migration stopped before seed DML at its validity gate on the known partial-DDL state.
- The guarded manual recovery verified the exact partial-DDL state, verified empty seed targets, included public seeds before synthetic seeds, repeated the normal post-seed sanity gate, and recorded version 2 only after every gate passed.
- The ledger now contains version `1` exactly once and version `2` exactly once.
- A repeat recovery was rejected before DML with `ORA-20804`; checksum `1|26|142|15` remained unchanged.

### Database/runtime surface

- M1 schema contract: all markers `PASS`.
- M2 schema contract: all markers `PASS`.
- M2 business-logic contract: all markers `PASS`.
- M2 seed contract: all markers `PASS`, including the six-district incident and SOS coverage checks.
- Ten canonical M2 query scripts: `10/10` executed live.
- View rows: SOS inbox `6`, incident overview `24`, active dispatches `5`, available assets `52`, hospitals `11`, evacuation capacity `24`, timeline `94`.
- Invalid objects: `0`.

### Repository/application/documentation

- First-slice unit evidence: mobile `8` files / `21` tests, API `6` files /
  `26` tests, and command center `5` files / `23` tests; `70` unit tests
  passed with one worker per suite.
- API e2e: `3` files / `11` tests passed.
- Workspace lint, typecheck, and build passed with concurrency `1`; Nest build
  and Next `16.3.3` production build passed.
- Android export passed (`723` modules, `19` assets, `2.1 MB` HBC bundle).
- Expo web export passed (`327` modules, `982 KB` JavaScript bundle).
- Native `ResQCity_API_36` Android home/category evidence and desktop browser
  evidence passed the bounded visual/flow review.
- Final browser evidence: `0` console errors and `2` nonfatal warnings; no
  observed viewport overflow at `1680x945`, `2560x1440`, or `3840x2160`.
- Documentation links: `0` broken; secret scan: `0` findings.
- M2 ERD coverage: `20/20` entities and `27/27` M2 foreign keys.
- First-slice ERD closure: `git diff --name-only -- database` and
  `git status --short -- database` both empty; no schema/DDL/ERD change.
- Controlled cross-app Oracle handshake stored and read back
  `SOS-5AC69A671E60C47CE063030013ACCB91` as `VERIFIED` with persisted
  acknowledgement.

## Explicit exclusions and continuation

- **M3–M5 first slice:** bounded local citizen SOS, Oracle persistence,
  post-commit realtime map alert, map-first operator view, and persisted
  acknowledgement are ready as recorded above; this is not global completion
  of every M3/M4/M5 ambition.
- **M6:** operator application lifecycle UI.
- **M7:** production Spatial indexes/metadata, point-in-polygon barangay derivation, and nearest responder/hospital/evacuation behavior.
- **M8:** advanced dispatch concurrency hardening.
- **M9:** new production n8n orchestration flows.
- **M10:** urgency, credibility, and abuse scoring.
- **M11:** runtime weather/disaster API ingestion, including live weather/rain
  radar provider integration.
- **M12:** Oracle Vector/RAG.
- **M13:** LLM/agentic assessment.
- **Later:** Graph implementation, authentication implementation, deployment, and other production publication/activation work.

No production deployment, publication, or activation is claimed by this state.

## Exact continuation instructions

1. Preserve the verified private `origin/main` boundary, the pushed M3–M5 implementation snapshot `90d4f1af84a3c9f3ed83ac4dba6504a2c83d393f`, and its canonical M2 predecessor `3c0dbc4bae4613c62e441dcfa36798209b2979a8`.
2. Owner review of the live local surfaces is the next action; only when separately authorized, plan the next bounded milestone (M6 or another explicitly chosen scope).
3. Keep the M6+ exclusions above intact; first-slice readiness does not imply
   production spatial behavior, live weather, AI, authentication, deployment,
   publication, activation, dispatch, or response guarantees.
4. Never record or retrieve passwords, tokens, credentials, or other secrets in project state.
