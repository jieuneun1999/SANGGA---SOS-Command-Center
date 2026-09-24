# ResQCity canonical project state

STATE_VERSION: 8
STATE_MARKERS: 9/9
UPDATED: 2026-09-24 (Asia/Manila)
PROJECT: ResQCity
ROOT: C:\Users\Papa\Desktop\Knowledgebase\Projects\ResQCity

## Lifecycle

STATUS: M6_M8_ACTIVE_WIP_VALIDATION
READINESS: CP1-CP7 are verified against the live local Oracle/API/browser evidence, including CP6 action/reconnect. Auxiliary markers `UXP1_READY` and `UXP2_DEMO_READY_IN_SANDBOX` record UI-only checkpoints; neither changes canonical status or promotes this work to Milestone 9. Final reconciliation and release/merge remain separate owner actions. No release claim is made.
SCOPE: Preserved M0–M5 foundation and first slice; M6–M8 is active/incomplete, not excluded.
NEXT_ACTION: Finish final CP8 reconciliation/release review. Keep release/merge as separate explicit owner actions; do not push or release without explicit authorization.

The frozen implementation document remains the governing technical authority:
[ResQCity_Project_Concept_Frozen_Implementation.md](./implementation/ResQCity_Project_Concept_Frozen_Implementation.md)

FROZEN_DOCUMENT_SHA256: 889441469B917CD557E7F3FD5E4AEDFFA123D6061881C67778A45B397F08F476
M2_PLAN_SHA256: 6DB599A9565B3EF4C8BF187F7843B33F6F71F59CF46094B7F33D30FCACAAF52F

## State markers

1. LIFECYCLE: `M3_M5_FIRST_SLICE_READY` (historical predecessor); current lifecycle: `M6_M8_ACTIVE_WIP_VALIDATION`.
2. READINESS: `ORACLE_BACKED_SOS_REALTIME_MAP_ACK_VERIFIED` is historical M3–M5 evidence; current M6–M8 Oracle/API validation, the M8 `10/10` live harness, and CP6 action/reconnect are verified locally but remain unreleased. Auxiliary UI-pass markers: `UXP1_READY` and `UXP2_DEMO_READY_IN_SANDBOX`.
3. RUNTIMES: Oracle was healthy, and the API and command-center were healthy during the final local acceptance; final Microsoft Edge headless action/reconnect at `1920x1080` against the real local API/Oracle passed for synthetic report `SIM-SOS-062`, with no horizontal overflow, preserved selection, observed reconnect snapshot, and empty console errors. The earlier authenticated 1920x1200 and 2560x1440 checks also had no viewport overflow. Expo/mobile regression remains green.
4. VALIDATION: The 2026-09-22 M6–M8 checkpoint recorded M8 live harness `10/10`, API e2e `50/50`, command-center unit `104/104`, command-center Playwright e2e `59` passed/`76` skipped, mobile `21/21`, root `pnpm test` `284` total, database contracts `005`/`006`/`007`, and workspace typecheck/lint/build checks. UXP-02 UI counts are in the 2026-09-24 subsection below; that pass did not rerun the M8 harness or SQL contracts.
5. BOUNDARIES: M3–M5 implementation snapshot `90d4f1af84a3c9f3ed83ac4dba6504a2c83d393f` is pushed to private `origin/main` and `git ls-remote origin refs/heads/main` matched it. The M2 snapshot `3c0dbc4bae4613c62e441dcfa36798209b2979a8` remains its predecessor/history. This state/documentation successor intentionally does not self-record its own future hash. No database/ERD change occurred.
6. NEXT_ACTION: Complete final CP8 reconciliation/release review. Keep temporary owner privileges absent except during an explicitly authorized migration attempt, and keep release/merge as separate owner actions.
7. M6_M8_ACTIVE: This private Git snapshot is intentionally WIP; live Oracle contracts, the M8 harness, and CP6 action/reconnect pass, while final reconciliation/release remains open.
8. UXP1_READY: Auxiliary UI-pass marker only; the UI/UX professionalization evidence is sandbox-verified and does not change canonical `STATUS` or promote this work to a canonical Milestone 9.
9. UXP2_DEMO_READY_IN_SANDBOX: Auxiliary sandbox demo checkpoint only; see [UXP-02 validation](./docs/evidence/uxp02/validation.md). It does not change canonical `STATUS` or promote this work to Milestone 9.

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

## M6–M8 active checkpoint

### Current continuation verification (2026-09-22)

- Oracle `resqcity-oracle-26ai` is healthy on `FREEPDB1`; migration ledger versions `1`, `2`, and `3` are each present once. Contracts `005`, `006`, and `007` pass; Spatial metadata/index counts are `8/8`, invalid objects are `0`, and temporary privileges/helpers/browser users are `0`.
- The authenticated M8 live harness passes `10/10`, including transaction rollback, idempotency, concurrency, and atomic dispatch/resource issuance. Oracle and Spatial/VECTOR health endpoints pass.
- Current regression evidence is API e2e `50/50`, command-center unit `104/104`, command-center Playwright e2e `59` passed/`76` skipped, mobile `21/21`, root `pnpm test` `284` total, database source contracts `20` tests, and clean workspace typecheck/lint/build checks.
- Pre-push verification on 2026-09-20 repeated the complete workspace suite, live M8 harness, database source contracts, Oracle health/Spatial/VECTOR probes, and localhost command-center HTTP check with passing results.
- Final Microsoft Edge headless acceptance ran at `1920x1080` against the real local API and Oracle with the local synthetic operator ADMIN account. Synthetic report `SIM-SOS-062` (id `302`) moved from UI `Received` through an HTTP `200` acknowledge to UI/API `Verified`/`VERIFIED`; the state persisted through reload and realtime disconnect/reconnect, the selected reference was preserved, a reconnect snapshot was observed, and console errors were empty. Geometry was queue `x76 y80 width272`, map `x360 y80 width1216`, inspector `x1588 y80 width320`; map share was `67.3%` excluding gutters (approximately `66.4%` including them), with visible canvas and no horizontal overflow. Direct Oracle readback confirmed `VERIFIED`, one `MARK_VERIFIED` audit record by `operator`, and zero temporary owner privileges. Earlier authenticated Edge checks at `1920x1200` and `2560x1440` also had no viewport overflow; the temporary account/profile was cleaned up afterward.

The bullets below are the historical 2026-09-17 checkpoint and are retained for
recovery context; the current verification above supersedes their open-state
claims where the live evidence now exists.

- Fresh 2026-09-17 local checks: database source tests `16/16`; serialized API `154/154`, command-center `23/23`, mobile `21/21`, and API e2e `46/46`; workspace typecheck/lint and API/command-center production builds pass. An initial parallel API run had two setup timeouts; the full serialized rerun passed.
- CP1–CP5 and CP7 local code exists, but all required real-Oracle and authenticated cross-app gates remain open. CP6 command-center implementation and browser validation have not started.
- Earlier live migration retries proved the temporary direct `CREATE TABLE`/`CREATE SEQUENCE` privileges allow eight valid Spatial indexes. Later retries exposed unqualified Oracle object dereferences and SYS-to-`MDSYS.SDO_GEOM` invoker-rights `ORA-06598`; source fixes and the exact owner-owned validation helper's live probe passed. The final complete migration, SQL contracts `005`/`006`/`007`, and live M8 harness have not passed.
- The last observed SQL state before the final restore attempt had migration version `3` absent and both temporary direct privileges revoked. A final clean-snapshot restore was started, but its process handle was no longer available and Docker Desktop's Linux engine was down on 2026-09-17; the current active-volume contents and Oracle runtime status are therefore **unknown**, not assumed clean or partial. Do not start the database or rerun migration until the exact volume is inspected.
- Preserved snapshots were previously byte-verified; their current availability must be reconfirmed when Docker returns. The migration source contract now passes `10/10` and contains no executable grant or revoke.
- No M6–M8 completion or release claim is made, and no secret is recorded.

## Auxiliary UXP-02 presentation checkpoint (2026-09-24)

- The Command Center and mobile use near-black surfaces with faint-blue structure. The unmasked Command Center was reviewed at `1920x1080`; the mobile web preview was refreshed, and the native app was reviewed in Expo Go on an Android API 36 emulator.
- Mobile's persistent Progress tab retains the truthful local queued/sent SOS status after navigation. The emulator check returned to Progress with a synthetic report still queued while the API and Oracle were stopped; the fixture was removed afterward.
- Mobile tests passed `30`; Command Center tests passed `106`, visual checks passed `11` with `24` viewport-scoped skips, and E2E checks passed `60` with `80` viewport-scoped skips. API E2E passed `50`; serialized API unit tests passed `159`. Root typecheck, lint, build, Android export, and web export passed. The implementation run had two API timeouts before its serialized rerun. The 2026-09-24 pre-push recheck had one default-worker API timeout; the isolated API test and full API suite with two workers then passed `159/159`.
- The final UXP-02 pass did not rerun the M8 live write harness or SQL contracts `005`/`006`/`007`. Physical-phone, TalkBack, large-text, and true device-offline acceptance are not claimed. Full results and screenshots are in [UXP-02 validation](./docs/evidence/uxp02/validation.md).

## Repository and Git boundary

- Local WIP branch: `codex/uxp02-visual-unification`; the existing `main` branch remains the stable M3–M5 snapshot.
- GitHub origin: `https://github.com/jieuneun1999/ResQCity.git`.
- GitHub visibility: `PRIVATE`; default branch: `main`.
- Current UXP-02 presentation implementation checkpoint `40c57d1a0b83cabf1561a38b862ac73b724c53e0` is pushed to private `origin/codex/uxp02-visual-unification`; this state-document successor intentionally does not self-record its own future hash. This remains an unreleased progress snapshot.
- Earlier M6–M8 implementation checkpoint `83f23e0f5da7ec0562c2c15262ad5895fa0ef56d` is pushed to private `origin/codex/m6-m8-wip` and remains an unreleased progress snapshot.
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
- Historical loopback binding: `127.0.0.1:1521->1521`; current local verification confirms the container is healthy and `FREEPDB1` is read/write.
- Last observed PDB before the interrupted restore: `FREEPDB1`, `READ WRITE`; migration versions `1` and `2` present and version `3` absent; both temporary direct privileges revoked. This is **not** a current-state claim.
- The last verified clean version-2 baseline had a finite `RESQCITY_APP` quota of `128 MiB` with approximately `20.8 MiB` used, `50` tables, `10` valid views, `5` valid package specifications and bodies, `204` indexes, `99` foreign keys, `538` enabled/validated constraints, and `0` invalid objects.
- The M0 probe table and its rollback evidence are preserved in the clean snapshot; no new M0 runtime claim is made from the currently unverified active volume.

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

- [M2 implementation plan](./implementation/ResQCity_Milestone_2_Full_Implementation_Plan.md) and [frozen concept](./implementation/ResQCity_Project_Concept_Frozen_Implementation.md).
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
- **M6–M8 active/unreleased boundary:** CP1–CP7 local implementation and
  validation, including the real CP6 action/reconnect acceptance, are current;
  final CP8 reconciliation/release review remains required. No completion or
  release claim is made.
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
2. Preserve the clean and rollback snapshots and keep temporary direct privileges
   absent after use. The guarded migration, contracts `005`/`006`/`007`, and live
   M8 harness are now verified locally.
3. Complete final CP8 regression/reconciliation and release review. CP6
   browser action/reconnect is verified by the current Edge/API/Oracle evidence;
   M6–M8 remains active/unreleased until the owner completes the remaining
   review and explicitly authorizes release or merge.
4. Preserve the M0–M5 history and deferred boundaries; no production spatial,
   weather, AI, authentication, deployment, publication, or activation claim is
   implied.
5. Never record or retrieve passwords, tokens, credentials, or other secrets in project state.
