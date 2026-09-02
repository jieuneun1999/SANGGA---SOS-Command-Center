# ResQCity canonical project state

STATE_VERSION: 2
STATE_MARKERS: 6/6
UPDATED: 2026-09-02 (Asia/Manila)
PROJECT: ResQCity
ROOT: C:\Users\Papa\Desktop\Knowledgebase\Projects\ResQCity

## Lifecycle

STATUS: MILESTONE_2_COMPLETE
READINESS: ORACLE_OPERATIONAL_LOGIC_AND_SEED_VERIFIED
SCOPE: Frozen Milestone 2 only; M3 requires explicit owner authorization.
NEXT_ACTION: wait for explicit Milestone 3 authorization.

The frozen implementation document remains the governing technical authority:
[ResQCity_Project_Concept_Frozen_Implementation.md](./ResQCity_Project_Concept_Frozen_Implementation.md)

FROZEN_DOCUMENT_SHA256: 889441469B917CD557E7F3FD5E4AEDFFA123D6061881C67778A45B397F08F476
M2_PLAN_SHA256: 6DB599A9565B3EF4C8BF187F7843B33F6F71F59CF46094B7F33D30FCACAAF52F

## State markers

1. LIFECYCLE: `MILESTONE_2_COMPLETE`
2. READINESS: `ORACLE_OPERATIONAL_LOGIC_AND_SEED_VERIFIED`
3. RUNTIMES: Oracle and n8n are running and healthy; the preserved M0 probe and feasibility artifacts remain available.
4. VALIDATION: M1 and M2 contracts, live M2 queries, application checks, Android export, source snapshots, documentation links, ERD coverage, and secret scans passed.
5. BOUNDARIES: implementation snapshot `3c0dbc4bae4613c62e441dcfa36798209b2979a8` is pushed to private `origin/main` and remotely matched.
   The state/documentation successor intentionally does not self-record its own hash.
6. NEXT_ACTION: wait for explicit Milestone 3 authorization.

## Milestone 2 boundary

Milestone 2 is the verified Oracle operational-logic and deterministic-data
boundary built additively over the preserved M0/M1 foundation. It includes
public Quezon City reference data, synthetic academic operational fixtures,
five caller-transactional PL/SQL packages, operational views and SELECT-only
queries, and the corresponding contracts and documentation.

M0 and M1 remain complete and preserved. M3 has not begun: no mobile SOS form,
SQLite offline queue, production NestJS SOS endpoint, or mobile/server domain
integration is represented as complete. No production deployment, publication,
or activation is claimed.

## Repository and Git boundary

- Local branch: `main`.
- GitHub origin: `https://github.com/jieuneun1999/ResQCity.git`.
- GitHub visibility: `PRIVATE`; default branch: `main`.
- The exact immutable M2 implementation snapshot is commit `3c0dbc4bae4613c62e441dcfa36798209b2979a8`.
- That implementation commit is pushed to `origin/main`, and `git ls-remote origin refs/heads/main` matched the exact hash.
- The state/documentation transition is a successor to that implementation snapshot and intentionally does not self-record the successor's hash.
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

## Application and M0 runtime facts retained for continuation

### NestJS API

- Workspace: `apps/api`; package: `@resqcity/api`.
- `node-oracledb` version `7.0.1`; thin mode; verified connect string targeted `FREEPDB1`.
- M0 health, Oracle health, read/write, Spatial, and VECTOR feasibility probes passed.
- The credential-bearing API process was stopped after verification.

### Next.js command center

- Workspace: `apps/command-center`; Next.js `16.3.3`; MapLibre GL `6.6.0`.
- A real MapLibre canvas rendered at `1161x512`, centered on Quezon City
  (`14.6760, 121.0437`), with navigation controls and no browser warnings/errors.
- The M0 shell truthfully states that live SOS and Oracle data are not connected; M3 application integration has not begun.

### React Native / Expo mobile

- Workspace: `apps/mobile`; Expo SDK `57.0.18`; React Native `0.86.3`.
- Android Studio, Android API 36 Google APIs x86_64 tooling, and the
  `ResQCity_API_36` emulator remain installed and available.
- The M0 app ran on the Android emulator and displayed the ResQCity shell.
- Emulator and Metro were stopped after verification; installed tooling remains.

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

- `pnpm lint`: exit `0` for all three targets.
- `pnpm test`: `13/13` passed on the canonical final rerun.
- `pnpm typecheck`: exit `0`.
- `pnpm build`: exit `0`.
- API e2e: `6/6`.
- Android export: exit `0`.
- Source snapshot tests: `6/6`.
- Documentation links: `0` broken.
- M2 ERD coverage: `20/20` entities and `27/27` M2 foreign keys.
- Secret scans: `0` findings.
- Staged diff check: passed for the immutable implementation snapshot.

## Explicit exclusions and continuation

- **M3:** not begun; no React Native SOS form, SQLite mobile offline queue, production NestJS SOS endpoint, or mobile/server domain integration.
- **M4:** WebSocket realtime alerts and the SOS-marker realtime vertical slice.
- **M5:** full map-first command-center UX.
- **M6:** operator application lifecycle UI.
- **M7:** production Spatial indexes/metadata, point-in-polygon barangay derivation, and nearest responder/hospital/evacuation behavior.
- **M8:** advanced dispatch concurrency hardening.
- **M9:** new production n8n orchestration flows.
- **M10:** urgency, credibility, and abuse scoring.
- **M11:** runtime weather/disaster API ingestion.
- **M12:** Oracle Vector/RAG.
- **M13:** LLM/agentic assessment.
- **Later:** Graph implementation, authentication implementation, deployment, and other production publication/activation work.

No production deployment, publication, or activation is claimed by this state.

## Exact continuation instructions

1. Preserve the verified private `origin/main` boundary and the canonical M2 implementation snapshot `3c0dbc4bae4613c62e441dcfa36798209b2979a8`.
2. Do not begin M3 until the owner explicitly authorizes Milestone 3.
3. Keep M3 and all later exclusions above intact; M2 completion does not imply mobile/server integration, production spatial behavior, realtime, AI, authentication, deployment, or activation.
4. Never record or retrieve passwords, tokens, credentials, or other secrets in project state.
