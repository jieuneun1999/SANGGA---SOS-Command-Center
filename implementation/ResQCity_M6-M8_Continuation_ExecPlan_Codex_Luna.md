# ResQCity M6–M8 Continuation ExecPlan
## Codex Orchestrator + Luna Worker Packets

**Project:** ResQCity — Oracle-Powered Agentic Disaster Response & Citizen SOS Information Management System
**Combined release:** Milestones 6–8 — Operational Response Core
**Purpose:** Resume and complete the existing M6–M8 WIP implementation without architectural drift, duplicated work, or premature M9+ scope
**Target branch:** `codex/m6-m8-wip`
**Current WIP snapshot:** `cff100f37334dbb6d0caa9efb0249729f38be730`
**Stable branch:** `main`
**Implementation authority:** `implementation/ResQCity_M6-M8_Operational_Response_Core_Implementation_Plan.md`
**Frozen architecture authority:** `implementation/ResQCity_Project_Concept_Frozen_Implementation.md`
**Current continuation state:** `state.md`
**Execution mode:** one writer at a time, checkpointed, evidence-driven, fail-closed

---

# 1. Purpose of This Continuation Plan

This file does **not** redefine M6–M8.

It exists only to resume the already-started implementation from the current WIP branch and drive the remaining work to completion against the authoritative M6–M8 implementation plan.

The current repository already contains substantial M6–M8 backend, Oracle, Spatial, authentication, transaction, idempotency, and realtime work. Therefore the remaining implementation must:

1. preserve existing working code;
2. verify unfinished database/runtime work before adding more features;
3. close known gaps only;
4. complete the command-center operational workflow;
5. prove M6, M7, and M8 against real local Oracle;
6. rerun all regression and acceptance gates;
7. update final documentation only after evidence exists;
8. avoid any M9+ implementation.

No worker may reinterpret the architecture or create parallel replacements for existing modules.

---

# 2. Authority Order

If any implementation decision conflicts with another artifact, use this order:

```text
1. ResQCity_Project_Concept_Frozen_Implementation.md
2. ResQCity_M6-M8_Operational_Response_Core_Implementation_Plan.md
3. Current repository schema/packages/contracts
4. state.md
5. This continuation ExecPlan
6. Worker implementation notes
```

This continuation file is subordinate to the frozen architecture and main M6–M8 plan.

---

# 3. Current Verified WIP Boundary

> **Continuation note (2026-09-20):** The open-gate list below is the
> pre-recovery snapshot retained for provenance. Current local verification
> supersedes it where evidence now exists: Oracle migration `003`, contracts
> `005`/`006`/`007`, the authenticated M8 harness (`10/10`), and the
> command-center authenticated large-screen browser layout are verified. The
> remaining WIP gate is browser-side action/reconnect reconciliation plus the
> final regression and release review. No push or release is implied.

Current branch:

```text
codex/m6-m8-wip
```

Current WIP commit:

```text
cff100f37334dbb6d0caa9efb0249729f38be730
```

Current snapshot already contains source implementation for:

```text
CP1  Oracle platform/request foundation
CP2  Authentication + RBAC
CP3  M6 incident/assets/resources/dispatch APIs
CP4  M7 Spatial schema/query/API source
CP5  M8 atomic dispatch/idempotency/concurrency source
CP7  Backend committed-event realtime layer
```

The current snapshot does **not** yet prove completion because these gates remain open:

```text
- exact active Oracle volume state
- clean/recovered Oracle v2 baseline
- successful migration 003
- SQL contracts 005/006/007
- real authenticated M6 Oracle flow
- real M8 concurrency/idempotency/rollback harness
- command-center CP6 workflow
- browser-side realtime reconciliation
- ISSUE_RESERVED operational workflow gap
- final full regression matrix
- final documentation/release evidence
```

Current source/test evidence already recorded in the repo:

```text
database source tests         16/16
API unit tests               154/154
command-center unit tests     23/23
mobile unit tests             21/21
API e2e tests                 46/46
workspace typecheck           PASS
workspace lint                PASS
API production build          PASS
command-center build          PASS
```

These results are useful but are **not sufficient** for M6–M8 completion.

---

# 4. Non-Negotiable Architecture Invariants

Every worker must preserve all of the following.

```text
Oracle AI Database 26ai Free
= sole authoritative operational database

NestJS
= authentication, authorization, validation, transaction orchestration,
  safe error mapping, correlation, and post-commit event publication

PL/SQL
= database business invariants and state transitions

Next.js command center
= operator UI, not source of truth

MapLibre
= visualization only, not geographic authority

Socket.IO
= notification/reconciliation trigger, not durable state

n8n
= not part of M6–M8 runtime execution

AI / LLM
= not part of M6–M8

REPORT != INCIDENT

client-supplied actorUserId
= never trusted

consequential state changes
= authenticated + authorized + transactional

database COMMIT
= occurs before realtime publication

realtime failure
= never rolls back committed Oracle state

synthetic operational data
= always labelled synthetic
```

Do not introduce another operational database or direct client→Oracle writes.

---

# 5. Existing Modules Must Be Reused

Current implemented backend areas include:

```text
apps/api/src/auth/
apps/api/src/common/
apps/api/src/oracle/
apps/api/src/incidents/
apps/api/src/assets/
apps/api/src/resources/
apps/api/src/dispatches/
apps/api/src/spatial/
apps/api/src/realtime/
apps/api/src/sos/
```

Current important database boundaries include:

```text
PKG_SOS
PKG_INCIDENT
PKG_RESOURCE
PKG_DISPATCH
PKG_AUDIT
```

Do not create parallel replacements such as `new-dispatch/`, `oracle2/`, `spatial-v2/`, or duplicate domain models unless a refactor is explicitly approved.

---

# 6. Known Remaining Functional Gap

One master-plan capability is not yet clearly exposed through the current API workflow:

```text
PKG_RESOURCE.ISSUE_RESERVED
```

The system already supports reservation, release, and ordinary `ISSUE_STOCK`, but ordinary stock issue is not the same as issuing stock already reserved for a dispatch.

M6 requires:

```text
RESERVED
   ↓
ISSUED
```

and, when appropriate:

```text
RESERVED
   ↓
RELEASED
```

Preferred direction:

```text
POST /api/dispatches/:dispatchId/allocations/:allocationId/issue
```

or an equivalent dispatch-oriented route consistent with existing conventions.

The workflow must authenticate the actor, validate role and allocation ownership, call the existing `PKG_RESOURCE.ISSUE_RESERVED`, return committed state, and publish post-commit events.

---

# 7. Execution Discipline for Luna Workers

Only one worker may modify the repository at a time.

Each packet must define:

```text
WRITE SCOPE
READ SCOPE
DO NOT TOUCH
REQUIRED TESTS
STOP CONDITION
EVIDENCE TO RETURN
```

Workers must never commit, push, merge, alter `main`, start M9+, store credentials, or silently skip failing gates.

---

# 8. Required Resume Sequence

Proceed in this order:

```text
R0  Repository/state sanity check
R1  Oracle/Docker exact-state recovery
R2  Migration 003 + SQL contracts
R3  Real authenticated M6 Oracle flow
R4  Real M8 concurrency/idempotency/rollback harness
R5  Close remaining backend functional gaps
R6  Command-center CP6 operational workflow
R7  Realtime reconnect/reconciliation
R8  Full cross-app acceptance and regression
R9  Final documentation/state/release gate
```

---

# 9. Packet R0 — Resume Sanity Check

## Goal

Confirm the branch, tree, docs, and current source state before mutation.

## Write scope

```text
NONE
```

## Required checks

Confirm branch, HEAD lineage, clean/known working tree, `main` unchanged, state/plan/ExecPlan consistency, migration 003, contracts 005/006/007, and live M8 harness presence.

Run serialized smoke regression:

```text
database source tests
API unit tests
API e2e
command-center unit tests
mobile unit tests
typecheck
lint
API build
command-center build
```

Stop if unknown user changes or branch ancestry contradict the documented WIP state.

---

# 10. Packet R1 — Oracle Runtime Recovery

## Goal

Determine the exact current Oracle/Docker state and restore a known-good v2 baseline if necessary.

The active Oracle volume is currently **unknown** because Docker stopped during a restore attempt.

Do not assume the restore completed or failed cleanly.

Inspect:

```text
container presence and health
active Docker volume identity
preserved clean/rollback snapshots
FREEPDB1 state
RESQCITY_SCHEMA_MIGRATIONS
presence of v3 objects
partial Spatial metadata/indexes
temporary owner privileges
invalid objects
```

Required target before R2:

```text
v1 present
v2 present
v3 absent
clean M2 baseline
temporary CREATE TABLE privilege absent
temporary CREATE SEQUENCE privilege absent
0 unexpected invalid objects
```

If uncertain, restore the verified clean v2 snapshot using the existing runbook.

---

# 11. Packet R2 — Migration 003 and Oracle Contracts

## Goal

Install the additive M6–M8 database delta successfully against real Oracle.

## Write scope if fixes are actually needed

```text
database/migrations/003_m6_m8_operational_core.sql
database/schema/008_m6_m8_auth_and_idempotency.sql
database/schema/009_m7_spatial.sql
database/tests/005_m6_m8_auth_contract.sql
database/tests/006_m7_spatial_contract.sql
database/tests/007_m8_atomic_dispatch_contract.sql
database/migrations/README.md
```

Preserve:

```text
USERS.PASSWORD_HASH
IDEMPOTENCY_COMMANDS
RESPONDER_TEAMS.LOCATION
BARANGAY_BOUNDARIES
8 Spatial metadata layers
8 Spatial V2 indexes
migration version 3
```

Known Oracle failures already encountered:

```text
ORA-06598
ORA-29855
ORA-13249
ORA-13231
ORA-01031
```

Preserve the existing privilege preflight, storage preflight, owner-owned definer helper, and no-GRANT/no-REVOKE-inside-migration policy.

Required gates:

```text
version 3 recorded exactly once
005 PASS
006 PASS
007 PASS
0 invalid objects
8 Spatial metadata rows
8 valid Spatial V2 indexes
IDEMPOTENCY_COMMANDS valid
PASSWORD_HASH valid
RESPONDER_TEAMS.LOCATION valid
BARANGAY_BOUNDARIES valid
temporary privileges revoked
duplicate migration attempt fails closed
```

Do not fabricate barangay polygons. `NO_BOUNDARY_DATA` is acceptable until authoritative polygons exist.

---

# 12. Packet R3 — Real Authenticated M6 Oracle Flow

## Goal

Prove M6 backend behavior against the migrated local Oracle database.

Required live flow:

```text
login as OPERATOR
GET /api/auth/me
list incidents
create incident from SOS
read incident detail
link another SOS
set priority
perform legal status transition
read timeline
list teams/responders/vehicles
list hospitals/evacuation centers
list inventory
create dispatch recommendation
read recommendation
prove recommendation alone did not mutate availability
```

Authorization checks must prove 401, 403, inactive-user rejection, proper role matrix, and server-derived actor identity.

Data checks must prove `REPORT != INCIDENT`, proper link rows, duplicate-link rejection, controlled state transitions, and database-backed timeline/audit.

---

# 13. Packet R4 — Real M8 Oracle Harness

## Goal

Prove M8 guarantees against real Oracle.

Required cases:

```text
same-team concurrent approval
same-vehicle concurrent approval
resource oversubscription
inverse inventory request ordering
stale/closed incident
exact idempotent retry
idempotency-key misuse/conflict
injected mid-transaction failure
rollback integrity
post-commit readback consistency
```

Atomic approval must preserve dispatch, incident, team, responder, vehicle, allocations, inventory reservation, history, audit, and idempotency result as one transaction.

Conflicting selected assets must return controlled conflict; do not use `SKIP LOCKED` for explicitly selected assets.

---

# 14. Packet R5 — Close Backend Feature Gaps

## Goal

Close only verified remaining M6–M8 backend gaps.

Mandatory known gap: reserved resource issuance.

Add a dispatch-oriented workflow around `PKG_RESOURCE.ISSUE_RESERVED`.

Required checks:

```text
allocation exists
allocation belongs to dispatch
dispatch state allows issue
quantity legal
role authorized
cannot issue more than reserved-unissued amount
retry cannot double-issue
committed readback authoritative
audit/movement rows exist
events after commit
```

Do not build procurement, supplier, or ERP features.

---

# 15. Packet R6 — Command-Center CP6

## Goal

Expose the M6–M8 backend through the existing map-first command center.

Primary write scope:

```text
apps/command-center/
```

Keep one application with operational workspaces:

```text
Live Operations
Incidents
Dispatches
Resources
Facilities
```

Do not build a decorative generic dashboard.

Required workflows:

```text
SOS → Create Incident / Link Existing
Incident detail / linked reports
Priority and status
Timeline
Nearby incidents
Suitable teams
Hospitals
Evacuation centers
Dispatch recommendation
Team/responder/vehicle/resource selection
Approve
EN_ROUTE
ARRIVED
COMPLETE
CANCEL
reserved allocation issue
```

Do not optimistically show success before committed API response.

Handle known 400/401/403/404/409/423/500/503 states explicitly and refresh authoritative state after conflicts.

---

# 16. Packet R7 — Realtime Client Reconciliation

## Goal

Complete the browser side of CP7.

Preserve existing backend event contracts.

On event:

```text
identify affected entity
invalidate/refetch authoritative state
```

On reconnect:

```text
Socket.IO reconnect
↓
REST authoritative refetch
↓
reconcile incidents/dispatches/assets/resources
```

REST wins on ambiguity.

Required tests:

```text
missed event recovery
duplicate event safety
out-of-order event safety
reconnect reconciliation
post-commit update visibility
transport failure isolation
no duplicate semantic UI action on idempotent replay
```

---

# 17. Packet R8 — Full Acceptance and Regression

Run the complete database, API, browser, mobile, and M0–M5 regression matrix.

Database gates:

```text
migration 003 installed
duplicate/re-run guard proven
005 PASS
006 PASS
007 PASS
0 invalid objects
8 metadata rows
8 valid Spatial indexes
temporary privileges absent
```

API gates:

```text
all unit tests
all API e2e tests
real M6 flow
real M8 harness
auth matrix
error taxonomy
idempotency
rollback
concurrency
post-commit events
```

Browser gates must exercise:

```text
login
SOS selection
create/link incident
priority/status
Spatial candidates
dispatch recommendation
resource request
approval
conflict recovery
EN_ROUTE
ARRIVED
resource issue/release
COMPLETE/CANCEL
timeline
reconnect reconciliation
```

Mobile regression must preserve the M3–M5 SOS flow and exports/native smoke where available.

---

# 18. Milestone Acceptance Gates

## M6

M6 is complete only when an authenticated operator can manage report→incident, linked reports, priority/status, operational assets/facilities/inventory, dispatch lifecycle, reserved resource issue/release, and database-backed history/audit.

## M7

M7 is complete only when Oracle Spatial correctly supports nearby reports, nearby incidents, suitable team candidates, hospitals, evacuation centers, and all metadata/index contracts.

Barangay containment may explicitly return `NO_BOUNDARY_DATA` until authoritative polygons are available; never fabricate them.

## M8

M8 is complete only when real Oracle proves atomic approval, deterministic locking, concurrency safety, oversubscription safety, stale-state rejection, idempotency, rollback integrity, audit/history correctness, and post-commit realtime behavior.

---

# 19. Combined Release Demo Scenario

Use synthetic academic data only.

```text
1. login as OPERATOR
2. submit citizen SOS
3. show SOS persisted
4. show realtime map alert
5. open report
6. query nearby incidents
7. create incident
8. prove report remains separate
9. set priority
10. query suitable teams
11. show unavailable/unsuitable options excluded
12. query hospitals/evacuation centers
13. create dispatch recommendation
14. request resources
15. approve atomically
16. show team/responder/vehicle/resource state
17. show audit/history
18. issue reserved resource
19. EN_ROUTE
20. ARRIVED
21. COMPLETE
22. resolve/close incident
23. show final timeline
24. run same-team race
25. run rollback/oversubscription test
```

This should visibly prove relational modeling, PK/FK/constraints, SQL/views, PL/SQL, ACID transactions, locking, idempotency, Spatial, audit/history, and committed-only realtime.

---

# 20. Packet R9 — Final Documentation and Release Gate

Only after R8 passes, update:

```text
README.md
state.md
DESIGN.md
docs/README.md
docs/milestones/m6-m8-operational-response-core-report.md
docs/erd/m6-m8-operational-core-erd.md
implementation/ResQCity_M6-M8_Operational_Response_Core_ExecPlan.md
database/migrations/README.md
apps/api/test/live/README.md
```

Replace WIP wording only with observed evidence.

Correct stale wording that still says authentication implementation is later. M6–M8 now includes local academic JWT/RBAC; only production identity-provider integration remains later.

Final checks:

```text
git diff --check
Markdown link validation
secret scan
no passwords
no JWTs
no Oracle credentials
no provider tokens
no production-service claims
```

Only then is the branch ready for owner review and merge to `main`.

---

# 21. Luna Worker Packet Template

Use this exact structure for every worker:

```text
PACKET:
<name>

GOAL:
<single bounded outcome>

AUTHORITY:
- frozen implementation
- M6–M8 implementation plan
- continuation ExecPlan
- state.md

READ:
<files to inspect first>

WRITE:
<exact writable files>

DO NOT TOUCH:
<explicit exclusions>

IMPLEMENT:
<exact behavior>

TEST:
<exact checks>

STOP IF:
<conditions requiring orchestrator decision>

RETURN:
- files changed
- tests run
- pass/fail
- unresolved issues
- architectural observations
- no commit/push
```

---

# 22. Suggested Luna Packet Breakdown

```text
LUNA-00  Resume audit
LUNA-01  Oracle active-volume inspection/recovery
LUNA-02  Migration 003 + Oracle contracts
LUNA-03  Real authenticated M6 verification/fixes
LUNA-04  Real M8 live harness verification/fixes
LUNA-05  ISSUE_RESERVED workflow
LUNA-06  Command-center auth/navigation shell
LUNA-07  Incident workspace + SOS create/link
LUNA-08  Dispatch/resource workflow
LUNA-09  Spatial candidate presentation
LUNA-10  Realtime reconciliation
LUNA-11  Browser/e2e acceptance
LUNA-12  Full regression + mobile compatibility
LUNA-13  Final docs/state/ERD evidence
```

One writer at a time. Do not parallelize workers that modify shared contracts.

---

# 23. Anti-Drift Checklist

Before accepting any worker diff:

```text
[ ] Oracle still sole source of truth
[ ] no second operational DB
[ ] no direct client→Oracle
[ ] no AI/LLM
[ ] no n8n production work
[ ] no M9+ scoring/evidence/RAG
[ ] no duplicate incident/dispatch/resource model
[ ] REPORT != INCIDENT preserved
[ ] actor server-derived
[ ] PL/SQL reused
[ ] transaction ownership preserved
[ ] realtime after commit only
[ ] MapLibre visualization only
[ ] no fabricated public/government data
[ ] no secrets
[ ] synthetic fixtures still labelled
```

---

# 24. Explicit M9+ Exclusions

Do not implement:

```text
n8n production orchestration
urgency scoring
credibility scoring
abuse-risk scoring
Open-Meteo/USGS/GDACS/PHIVOLCS runtime enrichment
PAGASA
live radar
Oracle Vector/RAG
embeddings
LLM assessment
agentic recommendation
AI approval workflow
historical analytics expansion
M16 broad hardening
automatic disaster clustering
SMS/relay/LoRa/satellite
route optimization
Property Graph
production deployment
production identity provider
```

---

# 25. Definition of Done

Do not declare M6–M8 complete until all are evidenced:

```text
1. Oracle runtime state known
2. migration 003 succeeds
3. contracts 005/006/007 pass
4. auth/RBAC works against real Oracle
5. report→incident works
6. incident lifecycle works
7. assets/facilities/resources work
8. dispatch recommendation works
9. atomic approval works
10. resource reservation works
11. reserved-resource issue works
12. dispatch progression works
13. resource release works
14. Spatial queries work with indexes
15. concurrency conflicts safe
16. idempotency works
17. rollback leaves no partial state
18. audit/history reconstructable
19. realtime post-commit only
20. reconnect REST reconciliation works
21. command-center workflow complete
22. M0–M5 regressions pass
23. mobile remains compatible
24. browser acceptance passes
25. no secrets
26. docs/ERD/state updated
27. no M9+ scope in branch diff
```

---

# 26. Exact Next Action

Do **not** start new UI work first.

Begin with:

```text
LUNA-00
LUNA-01
```

and prove the exact Docker/Oracle active-volume state.

Only after the clean baseline and migration 003 path are verified should backend-gap closure and CP6 continue.

---

# 27. Final Direction

Continue M6–M8 as one combined release with independently provable M6, M7, and M8 gates.

Optimize for:

```text
correct relational state
+ authenticated human actions
+ Oracle-owned geographic facts
+ safe PL/SQL-backed operations
+ explicit ACID transactions
+ deterministic concurrency
+ idempotent commands
+ auditable history
+ committed-only realtime
+ authoritative REST reconciliation
+ operator-usable command-center workflows
```

The goal is to complete the Operational Response Core strongly enough that M9–M14 can later build orchestration, evidence, RAG, and agentic recommendation on top of a stable DBMS-centered system.
