# ResQCity M6–M8 Operational Response Core
## Authoritative Combined Implementation Plan

**Project:** ResQCity — Oracle-Powered Agentic Disaster Response & Citizen SOS Information Management System  
**Combined release:** Milestones 6–8  
**Release name:** Operational Response Core  
**Intended implementer:** Codex or another code-generation/engineering agent working against the existing ResQCity repository  
**Primary academic emphasis:** Information Management / DBMS correctness, operational integrity, spatial intelligence, transactional safety, and auditable state change  
**Status of this document:** Implementation authority for the M6–M8 combined release, subordinate to the project’s frozen system architecture and existing M0–M5 verified implementation

---

# 1. Executive Summary

ResQCity has already crossed the first major product boundary: a citizen SOS can be created in the React Native/Expo client, durably queued locally, submitted through NestJS, persisted through Oracle, published only after commit, and shown in the map-first command center where an operator can acknowledge it.

M6–M8 must now turn that reporting surface into an **operational response system**.

The target capability is:

> An authenticated operator can take a committed SOS report, create or link it to an operational incident, inspect suitable responders/assets/facilities using authoritative Oracle state and Oracle Spatial, prepare a dispatch, reserve resources, approve the dispatch through one transactionally safe backend operation, and progress the dispatch and incident lifecycle while preserving history, auditability, and realtime post-commit updates.

This release deliberately remains **deterministic and human-operated**. It does **not** implement n8n production enrichment, urgency/credibility/abuse scoring, external hazard evidence, RAG, LLM assessment, AI recommendations, automatic disaster clustering, SMS fallback, or final production hardening. Those remain later milestones.

The strongest architectural rule remains unchanged:

```text
Client action
   ↓
NestJS validation + authorization
   ↓
Oracle package / SQL transaction
   ↓
COMMIT
   ↓
Post-commit Socket.IO event
   ↓
Command-center reconciliation
```

No realtime event, UI state, automation workflow, or future AI agent may become a second operational source of truth.

---

# 2. Research Basis and Design Rationale

This plan was informed by the existing ResQCity repository state and current implementation patterns, plus authoritative implementation guidance for Oracle transactions/locking, Oracle Spatial, node-oracledb, NestJS authentication/authorization, and secure future agent boundaries.

Key researched conclusions applied here:

1. **Explicit transaction ownership matters.** node-oracledb does not auto-commit ordinary DML by default; related operational state changes should be committed together or rolled back together. Dispatch approval and resource reservation therefore form one explicit M8 unit of work.
2. **Selected operational assets must not be silently skipped under contention.** Oracle `SELECT ... FOR UPDATE` is appropriate for locking exact team/vehicle/inventory rows. `NOWAIT` or bounded `WAIT` can surface controlled contention. `SKIP LOCKED` is useful for queue-consumer patterns but is not appropriate when an operator explicitly selected a specific responder, vehicle, or inventory row.
3. **Spatial reasoning belongs in Oracle, not only in frontend JavaScript.** Oracle Spatial operators such as `SDO_RELATE`, `SDO_WITHIN_DISTANCE`, and `SDO_NN` support containment, radius, and nearest-neighbor queries backed by spatial indexes.
4. **Backend authorization must own consequential permissions.** NestJS guards/policies and JWT-based identity are the application boundary for operator identity; the client must not submit or choose an arbitrary actor ID.
5. **Later AI must remain recommendation-only.** Future agents may read typed operational facts and propose actions, but they must not bypass RBAC, PL/SQL rules, or human approval. This M6–M8 release intentionally creates the transactional and authorization boundaries that later AI must call through.

Authoritative references are listed at the end of this document.

---

# 3. Current-State Assumptions

Codex must verify these before changing code. Do not assume them blindly.

## 3.1 Expected current state

The repository is expected to preserve the verified M0–M5 implementation, including:

- React Native + Expo + TypeScript citizen application;
- durable SQLite SOS queue before first transmission;
- NestJS + TypeScript API;
- official `node-oracledb` integration;
- Oracle AI Database 26ai Free as the only operational database;
- `PKG_SOS` backed report creation and acknowledgement/verification path;
- Next.js + React + TypeScript command center;
- MapLibre GL JS map-first operational UI;
- Socket.IO publication after successful Oracle commit;
- existing Oracle schema, views, packages, indexes, public QC reference data, and synthetic academic operational fixtures;
- existing M2 packages including `PKG_INCIDENT`, `PKG_RESOURCE`, `PKG_DISPATCH`, and `PKG_AUDIT`;
- existing incident, dispatch, responder/team, vehicle, evacuation, resource, inventory, audit, and history tables.

## 3.2 Current state must remain working

The M3–M5 vertical slice is a regression boundary.

After M6–M8:

- citizen SOS submission must still work;
- idempotent client retries must still not create duplicate SOS reports;
- reports must still be persisted before realtime publication;
- existing map report markers must still reconcile from Oracle-backed state;
- operator report acknowledgement must not regress;
- existing public QC reference data must remain intact;
- synthetic operational data must remain clearly labelled as academic/demo data.

---

# 4. Preflight Repository Assessment Gate

Before implementation, Codex must produce a short factual inventory from the current repository and live Oracle schema.

## 4.1 Inspect the repository

Confirm exact current paths for:

- NestJS module registration;
- Oracle connection helper(s);
- SOS repository/service/controller/gateway;
- current shared contracts/types;
- command-center incident/report state management;
- existing Socket.IO event conventions;
- current database migration runner and migration ledger;
- current PL/SQL package specs/bodies;
- current operational views;
- current schema contract tests;
- current seed scripts and public/synthetic data manifests.

## 4.2 Inspect Oracle metadata

Query and record:

- all current incident status codes;
- all current dispatch status codes;
- responder/team status values;
- vehicle status values;
- resource allocation status values;
- movement types;
- role codes;
- existing geometry columns, `USER_SDO_GEOM_METADATA`, and spatial indexes;
- current package signatures for `PKG_INCIDENT`, `PKG_RESOURCE`, `PKG_DISPATCH`, `PKG_AUDIT`;
- existing constraints preventing duplicate active assignments, if any;
- current views useful for operations/available assets/inventory;
- whether barangay polygon geometry already exists anywhere.

## 4.3 Freeze actual reference codes

Known frozen codes from the current schema must be reused where present.

Expected incident statuses:

```text
OPEN
ACKNOWLEDGED
IN_PROGRESS
RESOLVED
CLOSED
```

Expected dispatch statuses:

```text
RECOMMENDED
APPROVED
EN_ROUTE
ARRIVED
COMPLETED
CANCELLED
```

Expected application roles:

```text
CITIZEN
OPERATOR
RESOURCE_MANAGER
ADMIN
```

For team, responder, vehicle, inventory, and allocation status vocabularies, **read the repository/database first and reuse current codes**. Do not invent prettier frontend-only status values.

---

# 5. Non-Negotiable Architecture Invariants

These rules override implementation convenience.

1. Oracle remains the authoritative operational source of truth.
2. Citizen, command-center, and future agent clients never connect directly to Oracle.
3. NestJS owns request validation, authentication, authorization, transaction orchestration, and safe error mapping.
4. PL/SQL packages continue to own important database business invariants and state transitions.
5. Existing packages are reused/extended; do not create parallel business logic that competes with them.
6. Consequential operations use explicit transactions.
7. Realtime events are emitted only after successful database commit.
8. A WebSocket failure after commit must never cause the database transaction to roll back or be repeated automatically.
9. `REPORT != INCIDENT` remains a core modeling rule.
10. Priority, status, future urgency, future credibility, and future abuse risk remain separate concepts.
11. MapLibre visualizes location; Oracle Spatial answers authoritative geographic questions.
12. No second operational database is introduced.
13. No Firebase/Supabase/PostgreSQL/Pinecone/Neo4j shadow state is introduced.
14. n8n remains outside the critical M6–M8 transaction path.
15. AI/LLM code is out of scope for this release.
16. Human authorization is required for dispatch approval and other consequential actions.
17. Every consequential operation must be attributable to an authenticated actor.
18. The client never supplies trusted `actorUserId`; actor identity is derived from authenticated server context.
19. Audit/history is not optional logging; it is part of operational correctness.
20. Existing synthetic operational fixtures must never be represented as real government live data.

---

# 6. Combined M6–M8 Release Goal

The release is complete only when this end-to-end flow works against real local Oracle state:

```text
Committed SOS
   ↓
Authenticated operator reviews report
   ↓
Search nearby incidents
   ↓
Create new incident OR link to existing incident
   ↓
Set/adjust priority and lifecycle
   ↓
Oracle Spatial returns relevant geographic context
   ↓
Operator reviews suitable teams / vehicles / facilities / inventory
   ↓
Create dispatch recommendation
   ↓
Select resource reservations
   ↓
Approve dispatch atomically
   ↓
Oracle locks/revalidates operational rows
   ↓
Dispatch approved + resources reserved + incident state/history/audit updated
   ↓
COMMIT
   ↓
Realtime post-commit command-center update
   ↓
EN_ROUTE → ARRIVED → COMPLETED
   ↓
Incident RESOLVED → CLOSED
   ↓
Full history and audit remain queryable
```

---

# 7. Exact In-Scope Feature Catalogue

## 7.1 M6 — Report-to-Incident Management

### Feature M6.1 — Create incident from SOS report

Operator can create a new incident from a committed SOS report.

Requirements:

- use existing `PKG_INCIDENT.CREATE_FROM_REPORT` where compatible;
- preserve original SOS row unchanged;
- create incident reference through Oracle rules, not frontend logic;
- create `INCIDENT_REPORT_LINKS` relation;
- write incident history/audit through existing package behavior;
- return committed incident + link state;
- emit realtime update only after commit.

### Feature M6.2 — Link SOS report to existing incident

Operator can link an unlinked or appropriately linkable SOS to an existing incident.

Requirements:

- use existing `PKG_INCIDENT.LINK_REPORT` where compatible;
- reject invalid incident/report IDs;
- reject illegal duplicate links;
- preserve link type/provenance;
- do not overwrite report coordinates/text/timestamp;
- surface controlled conflict if report state changed concurrently.

### Feature M6.3 — View incident-linked reports

Incident inspector shows all linked SOS reports with:

- report reference;
- emergency type;
- reported/received time;
- location;
- report status;
- people affected;
- reporter/device context only where appropriate for operator role;
- link metadata.

### Feature M6.4 — Nearby incident suggestions

When reviewing a report, operator may query nearby active incidents using M7 Spatial services to support “create vs link” decision.

This is advisory only. M7 does not auto-link reports.

---

## 7.2 M6 — Incident Lifecycle and Priority

### Feature M6.5 — Incident state transition

Use existing Oracle state-machine rules.

Expected lifecycle:

```text
OPEN
  ↓
ACKNOWLEDGED
  ↓
IN_PROGRESS
  ↓
RESOLVED
  ↓
CLOSED
```

Codex must inspect existing package legality rules and must not broaden legal transitions without a documented migration and tests.

Each transition records:

- incident ID;
- old status;
- new status;
- actor;
- timestamp;
- reason where required;
- correlation ID.

### Feature M6.6 — Priority management

Use existing `PKG_INCIDENT.SET_PRIORITY` and priority reference data.

Requirements:

- only authorized roles may change priority;
- current priority must be displayed separately from incident status;
- changes are auditable;
- frontend labels map to database codes rather than inventing independent values.

---

## 7.3 M6 — Operational Asset Read Models

### Feature M6.7 — Team availability view

Expose authoritative team state, including where supported:

- team identifier/reference/name;
- current status;
- base/current location representation;
- active dispatch association;
- responder membership;
- capability summary;
- assigned vehicle if modeled.

The UI must distinguish “nearest” from “nearest suitable and available.”

### Feature M6.8 — Responder capability view

Expose responder/team capability types from the database.

Suitability filters must be deterministic. Example:

```text
required capability = WATER_RESCUE
team status allows assignment
no conflicting active dispatch
```

Do not infer skills from free text.

### Feature M6.9 — Vehicle availability view

Expose:

- vehicle identifier;
- type;
- current status;
- current dispatch if any;
- associated team if modeled;
- location if modeled.

The backend must prevent conflicting active assignment.

### Feature M6.10 — Evacuation-center operational view

Expose only values actually modeled or seeded:

- location;
- capacity;
- current occupancy where available;
- remaining capacity derived from authoritative values;
- operational status;
- hazard mappings where implemented.

Do not fabricate real-time government shelter availability.

### Feature M6.11 — Hospital reference view

Expose public/reference information and distance where M7 supports it.

Do not invent live bed counts, staffing, or ER capacity unless the database genuinely models them.

---

## 7.4 M6 — Resource Inventory and Reservation

### Feature M6.12 — Inventory visibility

Resource manager/operator (according to RBAC) can inspect:

- resource type;
- inventory holder/location;
- quantity on hand;
- quantity reserved;
- available quantity;
- last update;
- recent movement history.

Use database/view-derived quantities.

### Feature M6.13 — Reserve resources for dispatch

Use existing `PKG_RESOURCE.RESERVE_FOR_DISPATCH`.

Rules:

- reservation is distinct from issue/consumption;
- resource availability must be revalidated under lock;
- active allocation must reference dispatch and inventory row;
- quantity must remain non-negative and within unreserved stock;
- reservation writes audit/history as designed.

### Feature M6.14 — Issue reserved resources

Use `PKG_RESOURCE.ISSUE_RESERVED`.

This converts reserved stock into issued stock/movement according to existing package rules.

### Feature M6.15 — Release reservation

Use `PKG_RESOURCE.RELEASE_RESERVATION` for cancelled/reduced response plans where legal.

### Feature M6.16 — Resource stock operations

Preserve existing package operations for authorized resource-management users:

- receive stock;
- issue unreserved stock;
- transfer stock.

These are in scope only to the extent necessary to make M6 inventory state operational and testable. Do not build a full ERP inventory application.

---

## 7.5 M6 — Dispatch Lifecycle

### Feature M6.17 — Create dispatch recommendation

Use existing `PKG_DISPATCH.CREATE_RECOMMENDATION`.

A recommendation may include:

- incident;
- team;
- optional responder;
- optional vehicle;
- later resource allocations associated with the dispatch.

Creation does not equal approval.

### Feature M6.18 — Approve dispatch

Approval is a consequential M8 transaction, not a simple CRUD status update.

Approval must:

- derive actor from JWT/auth context;
- lock and revalidate incident/team/vehicle/resource state;
- reserve required resources in the same unit of work;
- call approved PL/SQL package operations;
- update incident/asset state according to current schema/package rules;
- write history/audit;
- commit once;
- publish realtime events only after commit.

### Feature M6.19 — Dispatch state progression

Use existing package transitions:

```text
RECOMMENDED
   ↓
APPROVED
   ↓
EN_ROUTE
   ↓
ARRIVED
   ↓
COMPLETED
```

Cancellation:

```text
RECOMMENDED / APPROVED / permitted active state
   ↓
CANCELLED
```

Codex must inspect package rules to determine exactly which source states can cancel or transition.

### Feature M6.20 — Incident/dispatch timeline

Command center shows a chronological, database-backed operational timeline containing relevant:

- SOS receipt;
- report acknowledgement;
- incident creation/linking;
- priority changes;
- incident status transitions;
- dispatch creation;
- approval;
- en route;
- arrival;
- completion/cancellation;
- resource reservation/issue/release;
- incident resolution/closure.

Timeline is derived from history/audit tables/views, not ephemeral browser state.

---

# 8. M7 — Oracle Spatial Intelligence

M7 moves geographic reasoning into Oracle.

## 8.1 Spatial storage model

Preflight must inspect current geometry state.

### Preferred additive design if barangay polygons do not yet exist

Create a dedicated table rather than overloading reference identity rows:

```text
BARANGAY_BOUNDARIES
- BARANGAY_BOUNDARY_ID PK
- BARANGAY_ID FK UNIQUE
- GEOMETRY SDO_GEOMETRY NOT NULL
- SRID
- DATASET_SOURCE_ID FK
- SOURCE_FEATURE_ID
- SOURCE_UPDATED_AT nullable
- CREATED_AT
- UPDATED_AT
```

Rationale:

- keeps `BARANGAYS` as stable reference identity;
- preserves geometry provenance/versioning;
- allows future replacement of public polygon source without altering barangay identity;
- makes spatial metadata/index ownership explicit.

If equivalent geometry already exists, **reuse it** and do not create a duplicate table.

## 8.2 Point geometry

Operational point entities should have Oracle Spatial-compatible geometry where needed.

Prefer additive geometry columns/views/generated maintenance over replacing current latitude/longitude fields immediately.

Raw latitude/longitude may remain for API interoperability and human inspection.

## 8.3 Spatial metadata and indexes

For every persisted geometry used by M7:

- define correct SRID;
- register metadata where required;
- create `SPATIAL_INDEX_V2` / supported Oracle 26ai spatial index form as appropriate;
- validate geometry;
- add schema contract tests proving index presence/validity;
- avoid unindexed full scans in demo-critical queries.

## 8.4 Point-in-polygon barangay derivation

Contract:

```text
input: latitude, longitude
output: barangayId, barangayDisplayName, districtNo, matchStatus
```

Use Oracle Spatial containment/topological relationship functions, typically `SDO_RELATE` with an appropriate mask.

Rules:

- derive barangay server-side;
- if point lies outside known QC geometry, return controlled no-match state;
- do not trust citizen-entered barangay as authoritative if spatial derivation is available;
- do not overwrite original report coordinates.

## 8.5 Nearby SOS query

Contract:

```text
input:
- source report or point
- radiusMeters
- optional time window
- optional emergency type filter

output:
- report id/reference
- distanceMeters
- report time
- emergency type
- status
```

Use `SDO_WITHIN_DISTANCE` or equivalent indexed pattern.

This is a primitive for later verification; M7 does not classify corroboration.

## 8.6 Nearby active incidents

Contract:

```text
input:
- report/point
- radiusMeters
- active incident status filter

output:
- incident id/reference
- status
- priority
- distanceMeters
- linked report count
```

Used by operator when deciding whether to create a new incident or link to an existing one.

## 8.7 Nearest suitable team

Ranking must combine spatial distance with deterministic operational filters.

Candidate eligibility:

```text
team status allows assignment
AND no conflicting active dispatch
AND required capability exists if supplied
AND valid location exists
```

Then rank eligible candidates by distance.

Important: nearest geographic team is not automatically the recommended operational team. M7 returns factual candidates; human operator chooses.

## 8.8 Nearest hospital

Return public/reference hospitals ordered by spatial distance.

Do not imply live capacity unless modeled.

## 8.9 Suitable evacuation centers

Filter before ranking:

```text
operational state permits use
AND remaining capacity >= requestedCapacity (when supplied)
AND hazard mapping compatible when applicable
AND valid geometry exists
```

Then rank by distance.

## 8.10 Clustering primitives only

M7 may expose:

- reports within radius;
- reports within time window;
- count/density primitives;
- same/similar emergency-type filters.

M7 must **not** implement automatic full disaster-cluster creation. That remains stretch/later scope.

---

# 9. M8 — Transactional Dispatch and Audit Integrity

M8 is mandatory. It is not a polish milestone.

## 9.1 Transaction owner

NestJS owns the connection and final `commit()` / `rollback()` boundary for combined application operations.

PL/SQL procedures remain caller-transactional unless the existing package explicitly documents otherwise.

No nested autonomous commit is introduced into dispatch/resource packages.

## 9.2 Atomic dispatch approval unit of work

A single approval operation should conceptually perform:

```text
BEGIN TRANSACTION

1. resolve authenticated actor
2. lock dispatch row
3. validate dispatch status == RECOMMENDED
4. lock incident row
5. validate incident is active/assignable
6. lock selected team row
7. validate team is assignable
8. lock selected responder if present
9. validate responder availability/capability
10. lock selected vehicle if present
11. validate vehicle availability
12. lock required inventory rows in deterministic order
13. revalidate available quantity under lock
14. reserve each resource using approved package operation
15. approve dispatch using PKG_DISPATCH
16. apply any required incident/team/vehicle state transitions through approved database boundaries
17. verify resulting state
18. write/verify audit + history
19. COMMIT

AFTER COMMIT
20. publish dispatch/incident/asset/resource realtime events
```

If any required step fails before commit:

```text
ROLLBACK ALL DATABASE CHANGES
```

## 9.3 Stable lock ordering

To reduce deadlock risk, lock in a documented deterministic order.

Recommended global order:

```text
DISPATCH
→ INCIDENT
→ TEAM
→ RESPONDER
→ VEHICLE
→ INVENTORY rows ordered by INVENTORY_ID ascending
→ ALLOCATION rows ordered by ALLOCATION_ID ascending when needed
```

If existing packages already impose another lock order, conform to the existing consistent order rather than creating a conflict.

## 9.4 Lock contention behavior

For explicitly selected assets:

- prefer `FOR UPDATE NOWAIT` or bounded `WAIT n` at the application/package boundary where appropriate;
- map lock contention to a controlled conflict response;
- never silently skip the operator-selected asset via `SKIP LOCKED`;
- client should refresh/reconcile and show that state changed.

## 9.5 Resource oversubscription protection

Mandatory concurrency case:

```text
available = 10
Operator A attempts reserve 8
Operator B attempts reserve 7 concurrently
```

Expected:

- one transaction succeeds first;
- second transaction revalidates under lock and fails with controlled insufficient-availability conflict;
- final reserved quantity never exceeds legal stock.

## 9.6 Team/vehicle double-assignment protection

Mandatory concurrency case:

```text
Operator A approves Dispatch A with Team 3
Operator B approves Dispatch B with Team 3 concurrently
```

Expected:

- at most one approval succeeds;
- second receives controlled conflict;
- no final state shows the same exclusive asset on two active dispatches.

Repeat for vehicle.

## 9.7 Rollback proof

Mandatory failure injection:

```text
incident valid
team valid
vehicle valid
resource reservation fails
```

After failure:

```text
dispatch approved? NO
team newly assigned? NO
vehicle newly deployed? NO
resources reserved? NO
incident advanced because of this dispatch? NO
partial history/audit representing success? NO
```

Failure/audit records may exist only if deliberately modeled outside the business transaction and clearly distinguish failure from success.

## 9.8 Idempotency

Consequential POST/command endpoints should support an idempotency or command key where duplicate HTTP response ambiguity could otherwise repeat an operation.

At minimum:

- dispatch creation should not duplicate on client retry;
- dispatch approval should not reserve resources twice;
- state-transition endpoints should return current state safely when the exact same command is retried after an ambiguous network result.

Preferred request headers/fields:

```text
Idempotency-Key: UUID
X-Correlation-Id: UUID (server may generate if absent)
```

Persist idempotency only where needed; do not build a generic distributed workflow engine.

## 9.9 Correlation IDs

Every consequential request gets a correlation ID propagated through:

```text
HTTP request
→ NestJS log context
→ Oracle session/client identifier where practical
→ PL/SQL package call
→ audit/history
→ realtime event metadata
```

---

# 10. Authentication and RBAC

M6–M8 introduces consequential actions; synthetic default operator identity is no longer sufficient for those operations.

## 10.1 Authentication model

Implement backend-controlled JWT authentication suitable for a local academic prototype.

Requirements:

- password hashes only, never plaintext;
- login endpoint returns short-lived access token;
- server resolves user and active status from Oracle;
- JWT subject maps to Oracle user identity;
- role claims may be included but server must be able to revalidate as appropriate;
- actor user ID comes from authenticated request context only;
- secrets remain environment supplied.

## 10.2 Initial permissions matrix

| Capability | CITIZEN | OPERATOR | RESOURCE_MANAGER | ADMIN |
|---|---:|---:|---:|---:|
| Submit SOS | Yes | Optional test/admin only | No | Yes |
| View own SOS status | Yes | Yes | No/limited | Yes |
| View operational reports/incidents | No | Yes | Limited as needed | Yes |
| Create/link incident | No | Yes | No | Yes |
| Change incident priority/status | No | Yes | No | Yes |
| View responder/team/vehicle state | No | Yes | Yes | Yes |
| Create dispatch recommendation | No | Yes | No/optional | Yes |
| Approve/cancel/progress dispatch | No | Yes | No | Yes |
| View inventory | No | Yes | Yes | Yes |
| Receive/transfer/issue stock | No | No/limited | Yes | Yes |
| Reserve resource for dispatch | No | Yes through dispatch workflow | Yes where policy permits | Yes |
| Release reservation | No | Yes where dispatch workflow permits | Yes | Yes |
| Administrative reference-data changes | No | No | No | Yes |

Exact endpoint permissions must be encoded centrally and tested.

## 10.3 Guard architecture

Recommended NestJS pattern:

```text
JwtAuthGuard
   ↓
RolesGuard / policy guard
   ↓
Controller
   ↓
Service
   ↓
Repository / Transaction runner
```

Do not rely on hidden UI buttons as authorization.

---

# 11. NestJS Target Organization

Do not rewrite the entire API. Add modules around the existing architecture.

Recommended organization:

```text
apps/api/src/
  auth/
    auth.module.ts
    auth.controller.ts
    auth.service.ts
    jwt.strategy.ts
    jwt-auth.guard.ts
    roles.guard.ts
    roles.decorator.ts
    auth.types.ts

  oracle/
    oracle.module.ts
    oracle-pool.service.ts
    oracle-transaction.service.ts
    oracle-error-map.ts
    oracle-context.service.ts

  incidents/
    incidents.module.ts
    incidents.controller.ts
    incidents.service.ts
    incidents.repository.ts
    incidents.contract.ts
    incidents.gateway.ts (or shared operations gateway)

  operations/
    operations.controller.ts
    operations.service.ts
    operations.repository.ts

  assets/
    assets.module.ts
    assets.controller.ts
    assets.service.ts
    assets.repository.ts

  resources/
    resources.module.ts
    resources.controller.ts
    resources.service.ts
    resources.repository.ts

  dispatch/
    dispatch.module.ts
    dispatch.controller.ts
    dispatch.service.ts
    dispatch.repository.ts
    dispatch-transaction.service.ts
    dispatch.contract.ts

  spatial/
    spatial.module.ts
    spatial.controller.ts
    spatial.service.ts
    spatial.repository.ts
    spatial.contract.ts

  realtime/
    operations.gateway.ts
    realtime-publisher.ts
```

If current repo structure favors the existing `sos/` module with shared operations services, adapt rather than mechanically creating every folder.

## 11.1 Oracle connection pool

Move M6–M8 operational paths toward a process-level `node-oracledb` pool.

Requirements:

- pool created once at app startup;
- explicit min/max/increment/queue timeout appropriate for local prototype;
- no connection opened per module constructor;
- every acquired connection is released in `finally`;
- transaction runner controls commit/rollback;
- expose pool statistics for diagnostics if supported and useful.

Do not over-size the pool for Oracle Free resource limits.

## 11.2 Transaction runner

Provide one reusable service conceptually like:

```ts
runInTransaction<T>(
  context: OperationContext,
  work: (connection: OracleConnection) => Promise<T>,
): Promise<T>
```

Behavior:

1. acquire pooled connection;
2. set correlation/user/module metadata where practical;
3. execute callback;
4. commit exactly once on success;
5. rollback on error;
6. preserve original error;
7. release connection;
8. return committed result.

Realtime publication occurs outside this transaction runner after success.

---

# 12. REST API Contract Plan

Exact paths may adapt to existing API conventions, but semantics must remain stable.

## 12.1 Authentication

```text
POST /api/auth/login
GET  /api/auth/me
```

## 12.2 Incidents

```text
GET  /api/incidents
GET  /api/incidents/:incidentId
POST /api/incidents/from-report
POST /api/incidents/:incidentId/reports
POST /api/incidents/:incidentId/priority
POST /api/incidents/:incidentId/status
GET  /api/incidents/:incidentId/timeline
```

Example create-from-report body:

```json
{
  "sosReportId": 123,
  "title": "Flooding near creek",
  "summary": "Water level increasing; residents requesting evacuation.",
  "priorityCode": "HIGH"
}
```

Actor user ID is not accepted from client.

## 12.3 Asset/read models

```text
GET /api/assets/teams
GET /api/assets/responders
GET /api/assets/vehicles
GET /api/facilities/hospitals
GET /api/facilities/evacuation-centers
```

Filters may include availability/capability/incident context where deterministic.

## 12.4 Resources

```text
GET  /api/resources/inventory
GET  /api/resources/inventory/:inventoryId
GET  /api/resources/inventory/:inventoryId/movements
POST /api/resources/receive
POST /api/resources/issue
POST /api/resources/transfer
```

Reservation/issue/release used by dispatch should normally be mediated through dispatch workflow endpoints rather than arbitrary operator calls.

## 12.5 Dispatch

```text
GET  /api/dispatches
GET  /api/dispatches/:dispatchId
POST /api/dispatches
POST /api/dispatches/:dispatchId/approve
POST /api/dispatches/:dispatchId/en-route
POST /api/dispatches/:dispatchId/arrived
POST /api/dispatches/:dispatchId/complete
POST /api/dispatches/:dispatchId/cancel
GET  /api/dispatches/:dispatchId/timeline
```

Example create recommendation:

```json
{
  "incidentId": 44,
  "teamId": 7,
  "responderId": null,
  "vehicleId": 12,
  "resourceRequests": [
    { "inventoryId": 201, "quantity": 20 },
    { "inventoryId": 305, "quantity": 5 }
  ]
}
```

If resource requests are stored only at approval time under current schema, keep them in a validated command DTO until the atomic approval command. Do not create shadow browser state that claims reservation occurred.

## 12.6 Spatial

```text
GET /api/spatial/resolve-barangay?lat=&lng=
GET /api/spatial/nearby-reports?lat=&lng=&radiusMeters=&minutes=
GET /api/spatial/nearby-incidents?lat=&lng=&radiusMeters=
GET /api/spatial/teams?incidentId=&capabilityCode=&limit=
GET /api/spatial/hospitals?incidentId=&limit=
GET /api/spatial/evacuation-centers?incidentId=&requiredCapacity=&limit=
```

Prefer incident/report IDs over trusting arbitrary client coordinates when the location already exists in Oracle.

---

# 13. Error Taxonomy

Map Oracle/domain failures to stable API error codes.

Recommended application error envelope:

```json
{
  "error": {
    "code": "TEAM_NOT_AVAILABLE",
    "message": "The selected team is no longer available.",
    "correlationId": "...",
    "retryable": false
  }
}
```

Required categories:

```text
AUTH_REQUIRED                 401
FORBIDDEN                     403
NOT_FOUND                     404
INVALID_STATE_TRANSITION      409
ASSET_CONFLICT                409
TEAM_NOT_AVAILABLE            409
VEHICLE_NOT_AVAILABLE         409
INSUFFICIENT_RESOURCE         409
LOCK_CONFLICT                 409 or 423 (choose one convention and test it)
IDEMPOTENCY_CONFLICT          409
VALIDATION_ERROR              400
SPATIAL_NO_MATCH              200 with explicit no-match OR 404 depending endpoint semantics
DATABASE_UNAVAILABLE          503
INTERNAL_ERROR                500
```

Do not leak raw Oracle SQL, schema names, passwords, connection strings, stack traces, or internal package details to normal clients.

Log the Oracle error internally with correlation ID.

---

# 14. Socket.IO Event Contract Plan

Preserve current `sos.created` / `sos.updated` behavior.

Add only events backed by committed Oracle state.

Recommended events:

```text
incident.created
incident.updated
incident.report-linked

dispatch.created
dispatch.updated

asset.team.updated
asset.vehicle.updated

resource.inventory.updated
resource.allocation.updated

operations.snapshot-invalidated (optional coarse reconciliation signal)
```

Each event should include:

```json
{
  "eventId": "uuid",
  "eventName": "dispatch.updated",
  "occurredAt": "ISO-8601",
  "correlationId": "uuid",
  "entityId": 123,
  "entityVersion": 7,
  "payload": {}
}
```

`entityVersion` is recommended if a safe version/update counter already exists or can be added cleanly. If not, use authoritative `updatedAt` and fetch-on-event reconciliation.

## 14.1 Reconciliation rule

Socket.IO is a notification channel, not durable state storage.

On reconnect or ambiguous event ordering:

```text
client fetches authoritative incident/operations snapshot from REST
```

No UI workflow should depend on never missing a Socket.IO packet.

---

# 15. Database Change Strategy

## 15.1 Additive migrations

Use a new M6–M8 migration version following existing migration conventions.

Rules:

- no destructive rewrite of M1/M2 schema unless proven necessary;
- preserve existing IDs/foreign keys;
- schema changes are additive where possible;
- every new object has a schema contract assertion;
- every new reference code has deterministic seed/contract tests;
- DDL deployment is treated separately from runtime DML rollback because Oracle DDL may commit.

## 15.2 Likely database changes

Only implement if missing after preflight:

- authentication credential/hash columns or credential table;
- token/session support if the chosen JWT design requires persistent refresh/revocation state;
- idempotency command table for consequential operations if no equivalent exists;
- geometry columns or point-geometry maintenance for reports/incidents/assets/facilities;
- barangay boundary geometry table if not present;
- spatial metadata and indexes;
- operational views optimized for incident inspector/dispatch planning;
- unique/conditional constraints or supporting indexes needed for assignment integrity;
- updated package procedures required for one atomic approval transaction.

## 15.3 Avoid unnecessary schema expansion

Do not create new tables duplicating:

- incidents;
- report links;
- dispatches;
- resource allocations;
- audit logs;
- incident status history;
- responder capabilities;
- inventory movement.

Reuse the normalized M2 model.

---

# 16. PL/SQL Strategy

## 16.1 Reuse current packages

Expected existing package boundaries:

```text
PKG_INCIDENT
PKG_RESOURCE
PKG_DISPATCH
PKG_AUDIT
PKG_SOS
```

Codex must read complete specs and bodies before modifying them.

## 16.2 Extend only when orchestration cannot be safely expressed from NestJS

There are two acceptable patterns:

### Pattern A — NestJS caller transaction orchestrates package calls

Preferred when existing packages already expose all required primitives safely.

```text
one Oracle connection
→ PKG_RESOURCE.RESERVE_FOR_DISPATCH(...)
→ PKG_DISPATCH.APPROVE_DISPATCH(...)
→ PKG_INCIDENT.TRANSITION_STATUS(...)
→ COMMIT
```

### Pattern B — Add one coarse-grained PL/SQL operation

Use only if package-level locking/invariants require database-side coordination impossible to guarantee cleanly with separate calls.

Example conceptual procedure:

```text
PKG_DISPATCH.APPROVE_WITH_RESOURCES(...)
```

If added:

- it remains caller-transactional;
- it validates all inputs;
- locks in deterministic order;
- calls existing internal helpers rather than duplicating rules;
- does not commit internally;
- has direct PL/SQL contract tests.

---

# 17. Audit and History Requirements

Every consequential action must be reconstructable.

Minimum audit facts:

```text
actor user
actor role/context
entity type
entity id
operation/action
old state where practical
new state where practical
correlation id
server timestamp
metadata identifying package/module
```

History and audit have different purposes:

```text
HISTORY = operational lifecycle chronology
AUDIT   = who/what/when evidence for state-changing actions
```

Do not replace one with the other.

Recommended Oracle session instrumentation where practical:

```text
DBMS_SESSION.SET_IDENTIFIER(correlation/user context)
DBMS_APPLICATION_INFO.SET_MODULE(...)
DBMS_APPLICATION_INFO.SET_ACTION(...)
```

These are diagnostic/audit aids, not substitutes for domain audit rows.

---

# 18. Command-Center UI Integration

Do not redesign the already completed map-first UI from scratch.

M6–M8 should deepen it.

## 18.1 Left operations rail

Add or evolve sections/tabs:

```text
SOS
INCIDENTS
DISPATCHES
```

Keep the map dominant.

## 18.2 Incident inspector

Selected incident panel should include:

- incident reference;
- status;
- priority;
- title/summary;
- linked SOS reports;
- map/location context;
- nearby incidents;
- suitable response assets;
- relevant facilities;
- dispatches;
- resource allocations;
- operational timeline.

## 18.3 Create/link workflow

From a selected SOS:

```text
[Create Incident]
[Link to Existing]
```

Nearby incident results should show distance and basic state, but operator makes final decision.

## 18.4 Dispatch planning panel

Operator can inspect/select:

- eligible team;
- optional responder;
- vehicle;
- resource requests;
- spatial distance/context;
- validation warnings.

Before approval show a confirmation summary.

Approval button must not optimistically claim success before API commit.

## 18.5 Conflict UX

On `409` conflict:

```text
"Team 7 is no longer available. Operational state has been refreshed."
```

Then refetch affected incident/assets.

Do not hide concurrency errors behind generic “Something went wrong.”

## 18.6 Realtime behavior

Post-commit updates should refresh:

- incident status/priority;
- dispatch status;
- team/vehicle assignment;
- resource availability;
- timeline;
- map markers/overlays as applicable.

---

# 19. Observability and Logging

Academic prototype does not require production SRE infrastructure, but important state changes must be diagnosable.

## 19.1 Structured application logs

Log:

- timestamp;
- level;
- correlation ID;
- authenticated user ID/role (non-sensitive representation);
- module/action;
- entity IDs;
- duration;
- success/failure;
- safe Oracle error classification.

Never log passwords, JWTs, database passwords, or full sensitive payloads.

## 19.2 Useful metrics/counters

Track at least in logs or lightweight metrics:

- Oracle pool in-use/available;
- DB operation latency;
- transaction commits/rollbacks;
- lock conflicts;
- deadlocks if observed;
- Spatial query latency;
- auth failures;
- authorization denials;
- Socket.IO publication failures;
- REST reconciliation requests.

OpenTelemetry may be added only if it stays proportionate; it is not an M6–M8 completion blocker.

---

# 20. Security Requirements for the Academic Prototype

1. No secrets committed to Git.
2. Passwords are hashed with an appropriate password hashing function/library.
3. JWT signing secret/key is environment supplied.
4. CORS is explicitly configured, not `*` for authenticated operational APIs.
5. Input DTOs use whitelist validation.
6. SQL uses bind variables.
7. IDs from clients are authorization-checked and domain-validated.
8. Actor identity is server-derived.
9. Consequential endpoints require role authorization.
10. Error responses avoid raw SQL/Oracle internals.
11. Login has basic brute-force protection suitable for local prototype (simple rate limit is sufficient).
12. No client can submit arbitrary SQL or PL/SQL.
13. Future AI tooling must call typed APIs, never raw write-capable database access.

---

# 21. Test Strategy

M6–M8 should significantly expand automated database-backed tests.

## 21.1 Unit tests

Cover:

- auth service and guards;
- DTO validation;
- role permission policies;
- incident service orchestration;
- dispatch state mapping;
- error mapping;
- realtime publication only after service success;
- spatial parameter validation;
- idempotency behavior.

## 21.2 API integration tests

Against NestJS with test Oracle configuration:

- login/auth required;
- forbidden role cases;
- create incident from report;
- link report;
- illegal duplicate link;
- legal/illegal incident transitions;
- priority update;
- dispatch recommendation creation;
- dispatch approval;
- en-route/arrived/completed/cancel flows;
- inventory read and authorized stock mutations;
- safe conflict responses.

## 21.3 Real Oracle contract tests

Add SQL/PLSQL test scripts for:

- new schema objects;
- new reference values if any;
- package validity;
- exact foreign keys/constraints;
- audit/history behavior;
- transaction rollback behavior;
- geometry metadata/indexes;
- Spatial correctness.

## 21.4 Spatial tests

Use deterministic known points.

Cases:

- point clearly inside known QC barangay;
- point near polygon boundary;
- point outside QC;
- nearby report inside radius;
- report just outside radius;
- nearest candidate ordering;
- unavailable nearest team excluded;
- suitable farther team included;
- evacuation capacity filter;
- hospital distance ordering.

## 21.5 Mandatory concurrency tests

### Case C1 — Same team

Two concurrent approvals attempt same team.

Pass:

```text
exactly one succeeds
other returns controlled conflict
one final active assignment
```

### Case C2 — Same vehicle

Same expectation.

### Case C3 — Resource oversubscription

Two concurrent reservations exceed aggregate available stock.

Pass:

```text
final reserved <= legal available
one request fails cleanly
```

### Case C4 — Multiple inventory rows

Two transactions request overlapping resources in different client order.

Pass:

```text
backend/database sorts lock acquisition deterministically
no avoidable deadlock
consistent result
```

### Case C5 — Incident changed before approval

Operator plans against active incident, second operator resolves/closes it, first then approves dispatch.

Pass:

```text
first operator approval revalidates and fails controlled state conflict
```

## 21.6 Rollback/failure injection tests

Inject failure after one or more intermediate package calls but before commit.

Verify no partial business state remains.

## 21.7 Realtime tests

- no event before commit;
- commit succeeds then event emitted;
- event emitter failure does not undo committed transaction;
- reconnect triggers REST reconciliation;
- duplicate idempotent command does not produce duplicate semantic event.

## 21.8 Regression suite

All M0–M5 existing tests remain green.

---

# 22. Deterministic Synthetic Demo Scenario

Use clearly labelled academic fixtures.

Recommended scenario:

```text
Incident type: FIRE or FLOOD
Location: known QC barangay covered by public boundary geometry
Citizen SOS: synthetic test report
Nearby existing incident: one candidate within chosen radius
Response teams: at least 3 candidates
  - nearest but unavailable
  - farther and suitable/available
  - available but missing required capability
Vehicles: at least 2, one already assigned
Resources: one inventory with limited quantity
Evacuation centers/hospitals: multiple ranked candidates
```

Demo flow:

1. Submit SOS from mobile.
2. Verify Oracle row exists.
3. Observe post-commit map alert.
4. Authenticate as operator.
5. Open SOS.
6. Show nearby incident query.
7. Create a new incident or intentionally link based on scenario.
8. Show derived barangay.
9. Show candidate teams and explain why unavailable/unsuitable options are excluded.
10. Show nearest hospitals/evacuation centers.
11. Create dispatch recommendation.
12. Add resource reservations.
13. Approve dispatch.
14. Show committed team/vehicle/resource/incident/dispatch changes.
15. Show audit/history rows.
16. Move dispatch to EN_ROUTE, ARRIVED, COMPLETED.
17. Resolve and close incident.
18. Show final timeline.
19. Run a prepared concurrency demonstration showing second conflicting assignment is rejected.
20. Run a rollback demonstration proving failed reservation leaves no partial dispatch approval.

---

# 23. Acceptance Criteria by Original Milestone

## 23.1 M6 Exit Criteria

M6 is complete when an authenticated operator can:

- take a committed SOS;
- create an incident from it or link it to an existing incident;
- inspect all linked reports;
- change incident priority through controlled Oracle logic;
- progress legal incident statuses;
- inspect responder/team capabilities and availability;
- inspect vehicle state;
- inspect evacuation/hospital reference/operational state supported by data;
- inspect inventory;
- create a dispatch recommendation;
- reserve/issue/release resources through approved workflows;
- progress dispatch lifecycle;
- view database-backed operational history.

All consequential actions are attributable to authenticated actors.

## 23.2 M7 Exit Criteria

M7 is complete when Oracle can correctly and efficiently answer:

- which QC barangay contains a report/incident point;
- which SOS reports are within a specified radius/time window;
- which active incidents are nearby;
- nearest eligible team candidates under deterministic availability/capability filters;
- nearest hospitals;
- nearest suitable evacuation centers with capacity constraints where data supports it.

MapLibre visualizes results; it does not own the authoritative geographic logic.

Spatial metadata/indexes and contract tests must pass.

## 23.3 M8 Exit Criteria

M8 is complete when:

- dispatch approval + resource reservations execute as one consistent unit of work;
- row locking prevents same-team/same-vehicle conflicting active assignment;
- inventory cannot be oversubscribed under concurrency;
- lock conflicts are returned as controlled application conflicts;
- injected failures roll back all dependent changes;
- audit/history accurately reflect committed actions;
- idempotent retries do not duplicate dispatch/reservations;
- realtime publication occurs only after commit;
- concurrent and rollback tests pass against real Oracle.

---

# 24. Combined Release Exit Criteria

The Operational Response Core is ready only if all of the following are true:

```text
[ ] M0–M5 regressions pass
[ ] JWT + RBAC protects consequential operations
[ ] no synthetic default operator is used as the trusted actor for M6–M8 commands
[ ] report → incident workflow works
[ ] incident lifecycle works
[ ] dispatch lifecycle works
[ ] resource reservation/issue/release works
[ ] Oracle Spatial queries work with indexes
[ ] command center exposes the workflow without abandoning map-first design
[ ] atomic approval transaction works
[ ] same-team concurrency test passes
[ ] same-vehicle concurrency test passes
[ ] resource oversubscription test passes
[ ] rollback test passes
[ ] audit/history reconstruct committed actions
[ ] events are post-commit only
[ ] REST reconciliation restores authoritative state after realtime interruption
[ ] all new tests + existing tests pass
[ ] migrations are repeatable/guarded under project conventions
[ ] no secrets committed
[ ] documentation and ERD are updated if schema changed
[ ] synthetic data remains labelled synthetic
```

---

# 25. Implementation Sequence for Codex

Codex should implement this as one combined release with checkpointed internal phases.

## Checkpoint 0 — Baseline and inventory

- run all existing tests/lint/typecheck/build;
- inspect current schema/package/view/reference codes;
- produce no-code-change factual inventory;
- identify exact gaps vs this plan.

**Gate:** baseline green and no architecture contradiction discovered.

## Checkpoint 1 — Oracle platform hardening

- introduce process-level connection pool if not already present;
- transaction runner;
- consistent Oracle error mapping;
- correlation/session instrumentation.

**Gate:** M3–M5 behavior still passes.

## Checkpoint 2 — Authentication/RBAC

- password/hash support if missing;
- login/me endpoints;
- JWT guard;
- role guard/policies;
- replace default operator resolution for M6–M8 consequential endpoints.

**Gate:** permission matrix tests pass.

## Checkpoint 3 — M6 incident APIs

- incident read model;
- create-from-report;
- link-report;
- priority;
- status;
- timeline.

**Gate:** incident flow works against real Oracle.

## Checkpoint 4 — M6 assets/resources APIs

- team/responder/vehicle read models;
- inventory/read movement views;
- authorized stock operations needed for demo.

**Gate:** operational state queryable and validated.

## Checkpoint 5 — M6 dispatch APIs

- recommendation creation;
- dispatch read model;
- lifecycle endpoints except final atomic approval if still pending M8;
- resource request DTO/representation.

**Gate:** recommendation can be created and viewed without falsely mutating availability.

## Checkpoint 6 — Command-center M6 workflow

- incident list/inspector;
- create/link interaction;
- asset/resource selection;
- dispatch panel;
- timeline.

**Gate:** UI represents only committed state.

## Checkpoint 7 — M7 geometry model

- confirm or create geometry storage;
- import/seed barangay polygons with provenance;
- metadata/indexes;
- point geometry support.

**Gate:** geometry/index contracts pass.

## Checkpoint 8 — M7 spatial APIs

- resolve barangay;
- nearby reports/incidents;
- suitable teams;
- hospitals;
- evacuation centers.

**Gate:** deterministic spatial tests pass.

## Checkpoint 9 — M8 atomic dispatch approval

- implement single transaction orchestrator;
- deterministic locks;
- revalidation;
- resource reservation;
- dispatch approval;
- required incident/asset changes;
- commit once.

**Gate:** happy-path transaction passes and resulting state reconciles.

## Checkpoint 10 — M8 concurrency/idempotency

- same team race;
- same vehicle race;
- resource oversubscription;
- overlapping multi-inventory locks;
- idempotent retry.

**Gate:** all conflicts safe and deterministic.

## Checkpoint 11 — Realtime expansion

- add committed incident/dispatch/asset/resource events;
- reconnect reconciliation;
- publication failure behavior.

**Gate:** no pre-commit event and no rollback from post-commit emitter failure.

## Checkpoint 12 — Final command-center integration

- spatial candidate presentation;
- conflict refresh UX;
- lifecycle/timeline polish needed for functionality;
- no M16-style broad polish creep.

## Checkpoint 13 — Documentation/release evidence

- update ERD if schema changed;
- update migration docs;
- write M6–M8 implementation report;
- record deterministic demo evidence;
- run secret scan;
- run complete regression/test matrix.

---

# 26. Files/Areas Likely to Change

Actual paths must be confirmed from repo.

Likely areas:

```text
apps/api/src/app.module.ts
apps/api/src/main.ts
apps/api/src/sos/* (minimal compatibility changes only)
apps/api/src/auth/*
apps/api/src/oracle/*
apps/api/src/incidents/*
apps/api/src/assets/*
apps/api/src/resources/*
apps/api/src/dispatch/*
apps/api/src/spatial/*
apps/api/src/realtime/*

apps/command-center/*
packages/types/*
packages/shared/*

database/migrations/*
database/schema/*
database/procedures/*
database/views/*
database/queries/*
database/spatial/*
database/tests/*
database/seeds/public/* (only geometry/reference data)
database/seeds/synthetic/*

docs/erd/*
docs/milestones/*
docs/data/*
README.md
state.md
```

Do not touch unrelated UI, portfolio, automation, Vector/RAG, or AI files.

---

# 27. Anti-Scope-Creep Guardrails

The following are explicitly **not** M6–M8 implementation work:

```text
n8n production enrichment workflows
urgency scoring
credibility scoring
abuse-risk scoring
Open-Meteo / USGS / GDACS / PHIVOLCS live evidence ingestion
weather/rain radar provider activation
Oracle Vector Search corpus/RAG
embedding generation
LLM incident assessment
AI dispatch recommendation
human approval of AI recommendation
historical analytics dashboards
advanced post-incident readiness analytics
full OpenTelemetry rollout
production cloud deployment
production accessibility certification
automatic disaster cluster creation
SMS fallback
nearby-device relay
LoRa/satellite
animated live responder GPS tracking
advanced route optimization
Oracle Property Graph stretch work
```

Interfaces may be designed so these features can plug in later, but they must not be prematurely implemented.

---

# 28. Future AI-Agent Readiness Created by M6–M8

Although AI is out of scope, M6–M8 must establish safe boundaries for later agent milestones.

Future agent access should look like:

```text
AI agent
   ↓ read-only typed tools
Incident facts / Spatial facts / resource availability / evidence / SOP retrieval
   ↓
Recommendation object
   ↓
Human operator
APPROVE / MODIFY / REJECT / INVESTIGATE
   ↓
NestJS auth + domain validation
   ↓
Oracle transaction
```

Never:

```text
LLM → arbitrary SQL → operational UPDATE/COMMIT
```

Future AI must not:

- self-authorize dispatch;
- choose its own database actor identity;
- bypass RBAC;
- bypass `PKG_DISPATCH`/`PKG_RESOURCE`/`PKG_INCIDENT` rules;
- issue/reserve inventory directly;
- execute raw write SQL;
- treat stale context as current state without revalidation.

M8 transactional revalidation is what makes later recommendations safe to convert into human-approved actions.

---

# 29. DBMS Concepts Demonstrably Integrated

The final class demo should make these visible rather than merely describing them in documentation.

## Relational modeling

```text
SOS_REPORTS
↕ INCIDENT_REPORT_LINKS
INCIDENTS
↕ DISPATCHES
↕ DISPATCH_RESOURCE_ALLOCATIONS
RESOURCE_INVENTORY
```

## Primary/foreign keys and integrity constraints

Demonstrate invalid relationship rejection.

## SQL joins and views

Show incident with linked reports/assets/dispatch/timeline.

## PL/SQL

Show package-backed state transition and dispatch/resource operations.

## Transactions / ACID

Demonstrate atomic approval and rollback.

## Concurrency control

Demonstrate `SELECT ... FOR UPDATE` behavior through competing operators/requests.

## Oracle Spatial

Demonstrate point-in-polygon and nearest eligible asset/facility query.

## Audit/history

Demonstrate who performed action, when, and resulting state chronology.

This is the strongest academic proof that ResQCity is a database-centered information system, not merely a map UI with AI features.

---

# 30. Final Demo Script

1. Start Oracle, API, command center, and mobile app.
2. Log in as a known synthetic academic OPERATOR.
3. Submit a synthetic SOS from the mobile app.
4. Show SQLite pending/sent behavior briefly if needed.
5. Show SOS row in Oracle or an API-backed report view.
6. Show realtime command-center alert.
7. Open report and show derived barangay.
8. Query nearby active incidents.
9. Create new incident.
10. Show `SOS_REPORTS` unchanged and `INCIDENT_REPORT_LINKS` created.
11. Set priority.
12. Move incident through legal status as required.
13. Query suitable teams; show nearest unavailable team excluded and farther capable available team included.
14. Query hospitals/evacuation centers by distance/capacity.
15. Create dispatch recommendation with team/vehicle/resources.
16. Approve dispatch.
17. Show one database transaction changed dispatch/resource/incident/asset state.
18. Show audit/history entries.
19. Progress dispatch to EN_ROUTE → ARRIVED → COMPLETED.
20. Resolve/close incident.
21. Show final timeline.
22. Run concurrency test where second operator tries same team; show controlled conflict.
23. Run rollback test where resource reservation fails; show no partial approval.
24. Explain that AI is deliberately not used yet; later AI can recommend only because the operational DBMS layer is already safe and authoritative.

---

# 31. Definition of Done for the Coding Agent

Codex must not report the release complete merely because code compiles.

It may mark M6–M8 complete only when it has produced evidence for:

```text
1. repository baseline preserved
2. schema/package changes migrated
3. Oracle objects valid
4. auth/RBAC enforced
5. incident flow demonstrated
6. dispatch flow demonstrated
7. resource reservations demonstrated
8. Spatial queries demonstrated
9. concurrency conflict demonstrated
10. rollback demonstrated
11. post-commit realtime behavior demonstrated
12. regression suite passed
13. documentation/ERD updated
14. no secret leakage
15. synthetic-data boundary documented
```

If any item is unverified, report it as incomplete rather than inferring success.

---

# 32. Authoritative Reference Links

These sources informed the implementation constraints and should be consulted during coding when exact Oracle/NestJS syntax is needed.

## Oracle SQL locking / transaction processing

- Oracle Database 26ai SQL `SELECT` reference (`FOR UPDATE`, `NOWAIT`, `WAIT`, `SKIP LOCKED`):  
  https://docs.oracle.com/en/database/oracle/oracle-database/26/sqlrf/SELECT.html
- Oracle Database 26ai application developer SQL/locking guidance:  
  https://docs.oracle.com/en/database/oracle/oracle-database/26/adfns/sql-processing-for-application-developers.html
- Oracle Database 26ai PL/SQL transaction processing/control:  
  https://docs.oracle.com/en/database/oracle/oracle-database/26/lnpls/transaction-processing-and-control.html

## node-oracledb

- Transaction management:  
  https://node-oracledb.readthedocs.io/en/latest/user_guide/txn_management.html
- Connection handling and pooling:  
  https://node-oracledb.readthedocs.io/en/latest/user_guide/connection_handling.html

## Oracle Spatial

- Querying Spatial data:  
  https://docs.oracle.com/en/database/oracle/oracle-database/26/spatl/querying-spatial-data.html
- `SDO_WITHIN_DISTANCE`:  
  https://docs.oracle.com/en/database/oracle/oracle-database/26/spatl/sdo_within_distance.html
- `SDO_RELATE`:  
  https://docs.oracle.com/en/database/oracle/oracle-database/26/spatl/sdo_relate.html
- `SDO_NN_DISTANCE`:  
  https://docs.oracle.com/en/database/oracle/oracle-database/26/spatl/sdo_nn_distance.html

## Oracle diagnostics/audit support

- `DBMS_APPLICATION_INFO`:  
  https://docs.oracle.com/en/database/oracle/oracle-database/26/arpls/DBMS_APPLICATION_INFO.html
- Application context / client identity:  
  https://docs.oracle.com/en/database/oracle/oracle-database/26/dbseg/using-application-contexts-to-retrieve-user-information.html
- Unified audit policy creation:  
  https://docs.oracle.com/en/database/oracle/oracle-database/26/dbseg/creating-custom-unified-audit-policies.html

## NestJS security

- Authentication:  
  https://docs.nestjs.com/security/authentication
- Authorization:  
  https://docs.nestjs.com/security/authorization

## Future AI-agent safety boundaries

- OWASP GenAI — Excessive Agency:  
  https://genai.owasp.org/llmrisk/llm062025-excessive-agency/
- OWASP GenAI — Prompt Injection:  
  https://genai.owasp.org/llmrisk/llm01-prompt-injection/
- NIST AI RMF Generative AI Profile:  
  https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence
- ReAct: Synergizing Reasoning and Acting in Language Models:  
  https://arxiv.org/abs/2210.03629

---

# 33. Final Implementation Directive

Treat M6–M8 as **one combined release with three independently testable milestone gates**.

Do not optimize for the fastest visible UI result. Optimize for:

```text
correct relational state
+ explicit authorization
+ Oracle-owned geographic facts
+ transactionally safe dispatch/resource changes
+ deterministic concurrency behavior
+ auditable history
+ post-commit realtime reconciliation
```

The intended result is not a generic dashboard and not an AI demo.

It is a working emergency-response information-management core whose database behavior is strong enough that later verification, evidence, RAG, and agentic recommendation layers can safely build on top of it.

