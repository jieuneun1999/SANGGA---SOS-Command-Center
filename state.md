# ResQCity canonical project state

STATE_VERSION: 1
STATE_MARKERS: 6/6
UPDATED: 2026-09-02 (Asia/Manila)
PROJECT: ResQCity
ROOT: C:\Users\Papa\Desktop\Knowledgebase\Projects\ResQCity

## Lifecycle

STATUS: MILESTONE_1_COMPLETE
READINESS: ORACLE_DBMS_FOUNDATION_VERIFIED
SCOPE: Frozen Milestone 1 only. Milestone 2 requires explicit owner authorization.

The frozen implementation document remains the governing technical authority:
[ResQCity_Project_Concept_Frozen_Implementation.md](./ResQCity_Project_Concept_Frozen_Implementation.md)

FROZEN_DOCUMENT_SHA256: 889441469B917CD557E7F3FD5E4AEDFFA123D6061881C67778A45B397F08F476

## State markers

1. LIFECYCLE: `MILESTONE_1_COMPLETE`
2. READINESS: `ORACLE_DBMS_FOUNDATION_VERIFIED`
3. RUNTIMES: Oracle and n8n are healthy; the M0 probe table remains available.
4. VALIDATION: M1 migration, schema contract, repository checks, and runtime checks passed.
5. BOUNDARIES: implementation commit `ba9641917eca2a07a229c595d1ce44f4a7ea7bf0` is verified on `origin/main`; no password or secret is recorded here.
6. NEXT_ACTION: wait for explicit Milestone 2 authorization.

## Milestone 1 boundary

The verified M1 boundary is the Oracle DBMS foundation: migration version 1,
normalized core/reference schema, integrity constraints, indexes, audit fields,
initial views, ERD, and runbooks.

The following remain outside M1 and are not represented as complete:

- later PL/SQL business logic;
- scenarios and seeds;
- API/UI integration;
- graph, vector, RAG, and AI work;
- authentication implementation;
- deployment;
- production spatial indexes.

## Repository and Git boundary

- Local branch: `main`.
- GitHub origin: `https://github.com/jieuneun1999/ResQCity.git`.
- GitHub visibility: `PRIVATE`.
- Git release: implementation commit `ba9641917eca2a07a229c595d1ce44f4a7ea7bf0` was pushed successfully to `origin/main`.
- `git ls-remote` matched the exact implementation commit hash.
- GitHub repository `jieuneun1999/ResQCity` is `PRIVATE` and its default branch is `main`.
- Local `main` tracks `origin/main`.
- The implementation commit is the canonical non-self-referential implementation snapshot.
- This record is carried by a state-only successor commit; that commit hash is intentionally not self-recorded.
- No password, credential, token, or secret is recorded in this state file.

Release verification is complete. The next state transition is an explicit
Milestone 2 authorization only.

## Oracle AI Database 26ai Free

- Container: `resqcity-oracle-26ai`; network: `resqcity-dev`.
- Image: `container-registry.oracle.com/database/free:latest`.
- Image digest: `sha256:f988b0c04c4c386cd306a2a914c0d7a9702d83acc31b064a28ad8eb6278a8fba`.
- Loopback binding: `127.0.0.1:1521->1521`; container health: `healthy`.
- PDB: `FREEPDB1`, `READ WRITE`; character set: `AL32UTF8`.
- The M0 probe table remains present and its M0 rollback behavior remains verified.
- M1 live migration version `1` passed.
- M1 schema counts: `18` core tables, `18` reference/ledger tables, and `4` valid views.
- M1 relationship and integrity counts: `72` foreign keys; `407` enabled and validated constraints across `RESQCITY_APP`.
- Total `RESQCITY_APP` indexes: `149`, including M0, constraint, and system indexes.
- Invalid objects: `0`.
- `RESQCITY_APP` finite quota: `128 MiB`; current use is about `15.1 MiB` on `USERS`.
- The rollback-only schema-contract markers all passed, including the connected fixture.
- Implementation commit `ba9641917eca2a07a229c595d1ce44f4a7ea7bf0` is the verified
  pushed implementation snapshot; this record is carried by a state-only successor
  commit whose hash is intentionally not self-recorded.
- No application password or other secret is recorded in this file or the repository state.

## ResQCity-local n8n Community

- Container: `resqcity-n8n`; network: `resqcity-dev`.
- Image: `docker.n8n.io/n8nio/n8n:2.36.9`.
- Image digest: `sha256:a9e2e3c8006ed453238266669ea1274be7136f515abe290a2f75a0ab9044c93d`.
- Loopback binding: `127.0.0.1:15679->5678`; health endpoint: `GET /healthz` returned `200 {"status":"ok"}`.
- Container health: `healthy`.
- Workflow: `Verify ResQCity Oracle via NestJS`.
- Workflow ID: `7e3b9f85-2f94-4ca3-8a34-4a9f5d7c2e61`.
- Readback remains an inactive/manual two-node flow: Manual Trigger → HTTP Request,
  POSTing to the NestJS Oracle feasibility endpoint.
- The controlled live execution previously passed with `status: ok` and `deletedRows: 1`.

## M1 canonical artifacts

The M1 implementation is represented by these artifact groups:

- the version-1 M1 migration in `database/migrations/`;
- three schema fragments in `database/schema/`;
- the initial view fragment in `database/views/`;
- the rollback-only contract test at [001_m1_schema_contract.sql](database/tests/001_m1_schema_contract.sql);
- the M1 ERD in `docs/`;
- the M1 operational runbooks in `docs/`.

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
- The M0 shell truthfully states that live SOS and Oracle data are not connected.

### React Native / Expo mobile

- Workspace: `apps/mobile`; Expo SDK `57.0.18`; React Native `0.86.3`.
- Android Studio, Android API 36 Google APIs x86_64 tooling, and the
  `ResQCity_API_36` emulator remain installed and available.
- The M0 app ran on the Android emulator and displayed the ResQCity shell.
- Emulator and Metro were stopped after verification; installed tooling remains.

## Verification evidence

M1 database/runtime evidence:

- M1 live migration version `1` passed.
- The schema contract executed its metadata assertions and all rollback-only
  fixture markers passed.
- Observed schema: `18` core tables, `18` reference/ledger tables, `4` valid
  views, `72` foreign keys, `149` indexes, `407` enabled+validated constraints,
  and `0` invalid objects.
- The contract fixture left no persisted sentinel rows.
- Oracle and n8n containers are healthy.

Repository/application evidence:

- `pnpm lint` → exit `0`.
- Unit tests → `13/13` passed.
- `pnpm typecheck` → exit `0`.
- `pnpm build` → exit `0`.
- API e2e tests → `6/6` passed.
- Android export → exit `0`.

## Exact continuation instructions

1. Preserve the verified private `origin/main` release boundary and the canonical
   implementation snapshot `ba9641917eca2a07a229c595d1ce44f4a7ea7bf0`.
2. Do not begin Milestone 2 until the owner explicitly authorizes it.
3. Keep the M1 exclusions intact: no later PL/SQL business logic, scenarios or
   seeds, API/UI integration, graph/vector/RAG/AI, auth implementation,
   deployment, or production spatial indexes.
4. Never record or retrieve passwords, tokens, or other secrets in project state.
