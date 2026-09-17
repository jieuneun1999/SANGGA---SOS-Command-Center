# ResQCity M6–M8 operational response core report

**Result/Status:** `M6_M8_IMPLEMENTATION_ACTIVE`

**Readiness:** `LOCAL_CODE_VALIDATED_ORACLE_RUNTIME_UNVERIFIED`

**Review verdict:** `INCOMPLETE — active/unreleased`

**Date:** 2026-09-17 (Asia/Manila)

This report records the active local M6–M8 implementation checkpoint. It does
not claim that M6–M8 is complete, released, deployed, published, activated, or
ready for real emergency service. The governing authorities are the
[implementation plan](../../implementation/ResQCity_M6-M8_Operational_Response_Core_Implementation_Plan.md),
[ExecPlan](../../implementation/ResQCity_M6-M8_Operational_Response_Core_ExecPlan.md),
[frozen implementation concept](../../implementation/ResQCity_Project_Concept_Frozen_Implementation.md),
and [canonical project state](../../state.md).

## Frozen architecture

- Oracle is the system of record and authoritative Spatial engine.
- NestJS owns authentication, RBAC, validation, transaction ownership,
  correlation, safe error mapping, and post-commit event publication.
- PL/SQL packages remain caller-transactional; callers own commit and rollback.
- Reports remain distinct from incidents; a report may be linked to an incident
  but is not silently promoted to one.
- MapLibre is visualization only; it is never the geographic authority.
- Humans approve consequential actions. Suggestions remain advisory and no
  client-provided actor identity is trusted.
- The React Native/Expo citizen SOS flow remains preserved and compatible.
- n8n production orchestration, AI, live weather, and RAG are outside this
  M6–M8 scope; no such capability is claimed here.

## Implemented local checkpoints

### CP1 — Oracle platform and request foundation

The API has a process-level Oracle pool with deterministic lifecycle handling,
an explicit transaction runner with one commit or rollback, correlation-id
middleware, structured safe errors, and a stable Oracle error taxonomy. These
paths are covered by the local API validation below. No real-Oracle M6–M8 gate
is marked passed.

### CP2 — Authentication and RBAC

Local behavior covers environment-supplied JWT signing, authentication and
role guards, typed request actors, active-user/role checks for consequential
operations, and bounded login throttling. The additive password-hash schema
and real-Oracle login flow remain un-applied/unverified behind migration 003;
no live authentication gate is marked passed.

### CP3 — Incidents, assets, resources, and dispatch APIs

Local API implementation covers incident list/detail/create-from-report/link,
linked reports and nearby-incident advisory handoff, priority, status, and
timeline; team/responder/vehicle/hospital/evacuation reads; inventory
receive/issue/transfer plus reservation/issue/release operations; and dispatch
recommendation, list/detail, atomic approval, progress, cancel, and timeline
flows. Committed readback, authorization, validation, and safe error behavior
are locally covered. The authenticated M6 flow against real Oracle remains
required.

### CP4 — Spatial repository and schema

The additive Spatial schema, read-only SQL contract, Oracle-backed repository,
and API routes are present. The source contract is `10/10`: it checks direct
owner privileges and storage headroom before DDL, qualified Oracle geometry
dereferences, the temporary owner-owned validation helper, and read-only
contract routing without embedding grants or credentials. Earlier live attempts
proved the eight Spatial indexes can become valid with temporary owner-scoped
privileges, but the complete migration and live Spatial contracts have not
passed. The final restore's state is unverified while Docker is unavailable.

### CP5 — Atomic approval, concurrency, idempotency, and live harness

Local implementation covers atomic dispatch approval, deterministic ascending
lock order, UUID idempotency, controlled conflict mapping, rollback behavior,
and the opt-in real-Oracle M8 harness. The harness has cases for same-team,
same-vehicle, oversubscription, inverse inventory order, stale incident,
exact retry, and rollback. The harness has not been run against a clean,
migration-003-applied Oracle state; no real-Oracle CP5 gate is marked passed.

### CP7 — Committed-only realtime

The API has one typed committed-event publisher and Socket.IO transport while
preserving `sos.created` and `sos.updated`. Incident, dispatch, team/vehicle,
inventory, and allocation events carry UUID event IDs, request correlation IDs,
authoritative returned timestamps, bounded sanitized payloads, and deterministic
fanout. Local tests prove publication occurs only after the transaction runner
resolves, failed transactions emit nothing, idempotent replays do not duplicate
events, and publisher/transport failures do not replace committed API results.
Reconnect REST reconciliation and live-Oracle event observation remain
required; CP7 is not complete.

## Validation evidence

The following are local, static, or preliminary checks only. None substitutes
for the guarded restore, real-Oracle migration, database contracts, or
authenticated live workflow.

| Area | Observed result | Boundary |
| --- | --- | --- |
| API full unit | `154/154` across `33` files | Local test suite |
| Command-center unit | `23/23` across `5` files | Local test suite; CP6 has not started |
| Mobile unit | `21/21` across `8` files | Local compatibility regression |
| Total unit | `198/198` | Preliminary cross-workspace regression |
| API e2e | `46/46` across `9` files | Local Nest/e2e suite; not real-Oracle evidence |
| Typecheck | Pass | Serialized three-application workspace check |
| Lint | Pass | Serialized three-application workspace check |
| Build | Pass | NestJS and Next.js 16.3.3 production build |
| Android export | Pass; `723` modules, `19` assets, `2.1 MB` HBC bundle | Preliminary Expo compatibility evidence |
| Web export | Pass; `327` modules, `19` assets, `982 KB` JavaScript bundle | Preliminary Expo compatibility evidence |
| Diff check | Pass | Local `git diff --check` check |
| M7 Spatial source contract | `10/10` | Static/source-only contract; no complete live migration claim |
| Secret scan | Preliminary repository-only scan of `292` tracked/untracked files; no private-key or provider-token pattern, with only intentional sanitizer fixture and env-placeholder review | Preliminary; final scan remains pending |

## Oracle live state

- Docker Desktop's Linux engine was unavailable on 2026-09-17. The current
  container, PDB, and active-volume state could not be inspected. Do not assume
  that the interrupted final restore completed or that version `3` exists.
- The first migration `003` attempt stopped at metadata registration with
  `ORA-06598`. Its partial state was preserved in rollback snapshot
  `resqcity-oracle-data-partial-pre-restore-20260914`.
- The active volume was restored byte-for-byte from clean snapshot
  `resqcity-oracle-data-pre-m6m8-20260913`; the clean preflight found versions
  1/2 only, no target overlap, and no invalid objects.
- The subsequent clean attempt stopped at the first `SPATIAL_INDEX_V2` with
  `ORA-29855`/`ORA-13249`/`ORA-13231`/`ORA-01031` while `MDSYS` attempted to
  create an internal `RESQCITY_APP.MDRT_*` table. Direct inspection found only
  `CREATE SESSION`, no role-based grant, and sufficient 128 MiB owner quota.
- Subsequent authorized attempts reached all eight valid Spatial indexes but
  stopped at Oracle object-dereference and `MDSYS.SDO_GEOM` invoker-rights
  postflights. The temporary direct privileges were revoked after each failed
  attempt. The alias fixes and owner-owned `AUTHID DEFINER` geometry helper
  passed source checks, and the exact helper section passed a live probe.
- The last observed SQL state had version `3` absent. A final clean restore
  was started before the Docker engine became unavailable; its completion is
  **unverified**. The preserved clean and rollback snapshots must be
  re-inspected when Docker returns. Migration 003 never grants or revokes a
  privilege itself.

Fresh 2026-09-17 local snapshot checks passed: database source `16/16`,
serialized API `154/154`, command-center `23/23`, mobile `21/21`, API e2e
`46/46`, workspace typecheck/lint, and API/command-center production builds.
An initial parallel API run had two setup timeouts; the complete serialized
rerun passed. These checks do not replace live Oracle or browser evidence.

The [migration runbook](../../database/migrations/README.md) is authoritative
for this guarded recovery boundary. No password, token, credential, or secret
is included in this report.

## ERD and schema delta

The additive static delta is documented in the
[M6–M8 operational-core ERD](../erd/m6-m8-operational-core-erd.md). Schema
fragments 008/009 and migration 003 add `USERS.PASSWORD_HASH`, the
`IDEMPOTENCY_COMMANDS` command/result ledger, `RESPONDER_TEAMS.LOCATION`, and
the provenance-aware `BARANGAY_BOUNDARIES` table. The persistent relationship
delta is three foreign keys: actor users to idempotency commands, barangays to
their optional boundary, and dataset sources to boundary provenance. Eight
Spatial metadata/index layers cover persisted point geometries and the
boundary-ready multipolygon layer. No fabricated barangay polygons are
seeded, and these static artifacts do not prove live installation.

The relevant validation artifacts are the [M6–M8 database gates](../../database/tests/README.md),
[auth contract 005](../../database/tests/005_m6_m8_auth_contract.sql),
[Spatial contract 006](../../database/tests/006_m7_spatial_contract.sql),
[M8 contract 007](../../database/tests/007_m8_atomic_dispatch_contract.sql),
[Spatial source contract](../../database/tests/m7-spatial-source-contract.test.cjs),
and the [credential-gated M8 live harness README](../../apps/api/test/live/README.md).

## Required remaining gates

M6–M8 remains active until all of these are evidenced from the current
workspace and runtime:

1. Authorized clean restore of the active Oracle volume from the preserved
   snapshot, followed by a temporary owner-scoped `CREATE TABLE` and
   `CREATE SEQUENCE` grant, using the guarded procedure in the [migration runbook](../../database/migrations/README.md).
2. Corrected migration `003`, then SQL contracts [005](../../database/tests/005_m6_m8_auth_contract.sql),
   [006](../../database/tests/006_m7_spatial_contract.sql), and
   [007](../../database/tests/007_m8_atomic_dispatch_contract.sql).
3. A fail-closed rerun of migration `003` after version 3 is recorded.
4. Live M8 concurrency, idempotency, and rollback evidence, plus the
   authenticated real-Oracle M6 flow; revoke both temporary owner privileges
   and verify their absence after the live gates.
5. CP6 map-first command-center validation with browser evidence at desktop
   and large-screen Chrome and Edge dimensions.
6. CP7 reconnect REST reconciliation and live committed-event observation.
7. Final mobile compatibility/native evidence and M0–M5 regression; repeat the
   complete workspace validation matrix after CP6. Preliminary Android/web
   exports and the current cross-workspace suites pass as recorded above.
8. The final secret scan, `DESIGN.md`/state/report finalization, and inspection
   of current diffs and runtime/browser evidence.
9. Final release/merge to `main` only after every gate above passes. The
   owner separately authorized an interim WIP push to `codex/m6-m8-wip`; that
   snapshot is not completion, release, or a `main` update.

## Exact next action

Only after the owner resumes the goal, verify Docker Desktop and the exact
active-volume/snapshot state; the interrupted restore is not assumed complete.
Then follow the guarded restore and temporary owner-privilege procedure in
[`database/migrations/README.md`](../../database/migrations/README.md), then
apply corrected `003`, run contracts `005/006/007`, prove the fail-closed
rerun, run the opt-in harness described in the [live README](../../apps/api/test/live/README.md),
and revoke and verify absence of both temporary privileges.
This report points to the runbook rather than reproducing raw destructive
commands and does not request or contain any credential.

## Synthetic-data and safety boundary

All operational values in this local checkpoint are synthetic academic/test
fixtures. This is not production data, production identity, a deployment,
publication, activation, emergency-service coverage, emergency-service
guarantee, or proof that a real responder has been dispatched. No n8n/AI/
weather/RAG provider is bound in this slice, and no secret is recorded.

## Git handoff

The owner authorized an interim private WIP commit/push on
`codex/m6-m8-wip`, with stable `main` left untouched. This is source backup,
not a release or a verified Oracle/application runtime. Preserved predecessor
snapshots are `90d4f1af84a3c9f3ed83ac4dba6504a2c83d393f` (M3–M5 first
slice) and `3c0dbc4bae4613c62e441dcfa36798209b2979a8` (M2 history).
