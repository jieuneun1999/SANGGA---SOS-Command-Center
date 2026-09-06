# ResQCity M3–M5 First-Slice ExecPlan

**Status:** completed finish record for the bounded M3–M5 first slice; the
implementation snapshot's Git gate is satisfied and this state successor is
non-self-referential

**Prepared:** 2026-09-03 (Asia/Manila)

**Scope:** one fully working M3–M5 first vertical slice: citizen SOS → local
durable queue → NestJS REST validation → Oracle `PKG_SOS` persistence →
post-commit WebSocket event → command-center map alert → operator
acknowledgement.

This plan is subordinate to the [frozen project concept](ResQCity_Project_Concept_Frozen_Implementation.md), the canonical [state record](state.md), and the product truth in [PRODUCT.md](PRODUCT.md). It is implementation memory and finish evidence, not authority for database changes, new dependencies, production release, or deployment. The owner-authorized first slice was implemented through bounded packets; Sol retains integration, final validation, and Git-gate ownership.

## Authority and current boundary

The current verified state is `M3_M5_FIRST_SLICE_READY` with
`ORACLE_BACKED_SOS_REALTIME_MAP_ACK_VERIFIED`, built on the preserved
`MILESTONE_2_COMPLETE` Oracle and deterministic-data baseline. The implemented
surfaces are a React Native/Expo citizen SOS app, a Next.js + MapLibre
command center, and a NestJS API using the existing M2 Oracle packages/views.
The M2 schema, packages, views, contracts, public-data manifest, synthetic
fixtures, and M2 ERD remain the authoritative persistence inputs; no DDL or
ERD relationship changed in this slice.

The frozen concept's M3, M4, and M5 exit criteria are retained exactly in
intent:

- M3 lets a citizen create an SOS whose validated report is persisted in
  Oracle, even when transmission is temporarily unavailable.
- M4 makes one committed report appear on the command-center map without a
  manual refresh.
- M5 makes the map-centered emergency interface recognizably usable for
  locating, reading, and acknowledging that report.

The conceptual distinction remains explicit:

```text
REPORT = what a citizen submitted
INCIDENT = the operational emergency event
```

This first slice does not silently claim that a report becomes a full incident,
that dispatch is complete, or that M6+ lifecycle behavior exists.

## Recorded first-slice result

The M3-A through M5-B implementation packets and finish review passed for the
bounded local vertical slice. The evidence is captured in the
[M3–M5 first-slice report](docs/milestones/m3-m5-first-slice-report.md) and the
implemented [design record](DESIGN.md). This readiness marker is not global
completion of every M3/M4/M5 ambition and does not promote M6–M13, production,
authentication, deployment, publication, or activation into scope.

## Direction contract (Impeccable new-work flow)

The supplied citizen and command-center mockups are the pinned A/C direction.
They are composition and atmosphere references, not evidence for brand claims,
customer claims, response guarantees, or completed features. The contract below
is the durable implementation brief for the first slice; the implemented world
is now recorded in [`DESIGN.md`](DESIGN.md) after its finish review.

The two supplied source documents (`UI UX ResQCity.md` and `m3 to m5
implementation.md`) remain read-only planning inputs and are preserved exactly.

**THESIS:** ResQCity makes a citizen's emergency state durable at the edge and
immediately legible to the operator who must act; it refuses the category-default
dashboard that hides the event behind a decorative hero, generic cards, or a
manual refresh.

**OWN-WORLD:** A trust-first dark emergency-response instrument: deep
navy/charcoal surfaces, strong readable type, semantic red/orange danger,
amber pending, green handled, and cool blue/teal utility; Material 3 Android
affordances for the citizen flow; a full-screen map, floating queue, and
compact operational readouts for the command center. No unsupported logo,
slogan, certification, or service promise is smuggled into the world.

**STORY:** A citizen chooses an emergency category, records people and
location context, and sees whether the SOS is sent, pending, or failed. The
operator sees the same committed report arrive without refreshing, selects it
to understand the details, follows the map to its coordinates, and
acknowledges it; the persisted status and marker state agree.

**FIRST VIEWPORT:** On Android/Expo, the first viewport puts one calm, dominant
SOS action in reach, with category/context controls and GPS/connectivity/queue
state visible without scrolling. On desktop web, the first viewport is a
full-screen Quezon City map with a compact status strip, a floating alert queue,
high-signal markers, and a report panel that opens beside the map when an item
is selected; no generic landing-page hero precedes the working surface.

**FORM:** Pinned map-first operational form, selected for this M3–M5 slice from
the supplied A/C direction; its position is the committed first form for this
plan, not a ranked menu of alternatives. No concept-seed key is invented in a
planning-only packet; the implemented result is documented in
[`DESIGN.md`](DESIGN.md) and the finish report.

**FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md

## Product outcome and acceptance model

The slice is complete only when a local synthetic citizen can create a report,
the report survives an offline boundary, the API validates and persists it via
the existing Oracle package, a subscribed command center receives the
post-commit event without a refresh, and an operator can acknowledge it through
the API and `PKG_SOS.MARK_VERIFIED`. The UI states, Oracle row, and map marker
must agree after each transition.

Oracle remains the source of truth. The API owns connection lifecycle,
validation, transaction ownership, commit/rollback, and error mapping. The
transaction ownership stays with the API. The mobile and command-center clients
never connect directly to Oracle or issue SQL. Existing M2 packages and read
models are reused before any schema or package change is proposed.

## M3 — Citizen SOS submission

### Citizen input contract

The Android/Expo flow must provide:

- emergency category selection backed by the M2 `SOS_EMERGENCY_TYPES` codes;
- a positive people count;
- GPS latitude, longitude, and available accuracy, plus a captured timestamp;
- an optional message/description with bounded API validation;
- visible connectivity and transmission state;
- a local durable queue record written before any REST transmission attempt.

The queue record must retain the client idempotency key, input payload,
creation time, retry state, and last error without storing credentials or
invented personal data. A process restart or temporary offline condition must
leave a pending report available for retry. A successful response marks the
same client record sent; a validation or transport failure preserves the record
and exposes an actionable error/pending state.

The local durable queue is written before any network transmission; this
ordering is an acceptance condition, not an optimization.

### REST and Oracle contract

The first slice uses a NestJS `POST /api/sos` route. Its request DTO and
server validation must reject missing/invalid emergency type, non-positive
people count, invalid coordinate ranges, future timestamps, and invalid
reference/context codes before invoking Oracle. It must map the local demo
device and actor context to existing active M2 synthetic records without
implementing authentication or embedding credentials.

The validated service calls `RESQCITY_APP.PKG_SOS.CREATE_REPORT` with the
existing M2 contract, including `CLIENT_REPORT_ID`, device, emergency type,
people count, optional description, reported timestamp, coordinates, GPS
accuracy, connectivity, transport, barangay, actor, and correlation values. The
API commits only after the package call and response checks succeed; on an
exception it rolls back and returns an error while leaving the local queue
retryable. The package's idempotency behavior must make a retry of the same
client report safe.

Success returns the Oracle report identity/reference and a sent state. Offline
or transient transport failure returns or retains pending state. Server
validation, Oracle, or unrecoverable request failure returns an error state
with a useful reason. The client must not display “sent” before the API has
confirmed the Oracle transaction.

### M3 exit gate

M3 is ready for M4 only when tests and local evidence demonstrate:

1. the queue row exists before the first network call;
2. offline/restart/retry behavior preserves the payload and idempotency key;
3. success, pending, and error states are distinct and accessible;
4. the REST route validates the request and calls the existing package;
5. Oracle read-back through an M2 view or an API read model shows the persisted
   report; and
6. a controlled failure rolls back the API transaction without losing the
   unsent local record.

## M4 — SOS → Oracle → map vertical slice

### Realtime path

Add a NestJS WebSocket gateway and a command-center WebSocket client subscriber
for the first-slice report event. Emit only after the Oracle commit has
succeeded, using a stable payload derived from the persisted report/read model
(`SOS_REPORT_ID`, reference, client id, type, people count, state, timestamp,
coordinates, barangay/district, and description as appropriate). A failed
transaction must never publish a phantom alert.

The command center maintains a new-alert state keyed by the persisted report
identity, places the coordinates marker at the stored longitude/latitude, and
renders basic report details from API data. A reconnect or event error must
surface an honest connection state and provide a recoverable read path; it must
not silently fabricate a marker or claim that a report was committed.

### M4 exit gate

With the API, Expo web SOS surface, and command center running on localhost, a
single controlled synthetic submission must visibly create a new map alert and
report-queue item in an already open command-center browser without a manual refresh
(the required visible no-refresh submission and WebSocket no-refresh evidence).
The evidence must include the submission time, API response, Oracle read-back
identity, WebSocket receipt, marker coordinates, and the browser state change.

## M5 — Map-first command center

### Working surface

Turn the M4 proof into the intended operator surface:

- full-screen QC map (Quezon City) as the primary canvas;
- low-density, high-signal SOS/incident markers with rippling new markers and a
  restrained pulsing new-alert treatment;
- a floating alert queue showing type, short context, time, state, and
  location/district when available;
- selection and `flyTo`/camera navigation to the stored coordinates;
- a selected report details panel/drawer that preserves map context;
- an acknowledge action that reaches the API and is persisted via
  `RESQCITY_APP.PKG_SOS.MARK_VERIFIED`;
- status visualization where acknowledged markers stop rippling but remain
  visible and the queue/panel agree with Oracle state;
- responder, evacuation-center, and hospital overlays sourced from the existing
  M2 read models (`V_AVAILABLE_RESPONSE_ASSETS`, `V_EVACUATION_CAPACITY`, and
  `V_HOSPITAL_DIRECTORY`) or an API projection over them;
- compact ops status UI around the map without displacing the report task.

The reduced-motion alternative replaces ripples and animated camera movement
with a static high-contrast new marker, an explicit selected/focus state, and
an immediate camera change or accessible “center on report” action. The UI
must honor both browser `prefers-reduced-motion` and Android Remove Animations.
No urgency state may depend on motion or color alone.

M5 does not add M7 spatial intelligence. Overlays use existing stored
coordinates/reference rows; there is no new point-in-polygon, nearest-neighbor,
spatial-index, weather, or production external-feed behavior in this slice.

### M5 exit gate

The command center is ready when an operator can open the map, notice a new
report, select it from either marker or queue, observe `flyTo`/its reduced-
motion alternative, read details, acknowledge it, and observe a persisted
status transition with the new-alert motion stopped. Existing M2 overlay data
must remain legible and toggleable without obscuring the primary alert task.

## End-to-end data and ownership contract

```text
Citizen input
    |
    v
Local durable queue (write before transmission)
    |
    +-- offline/error --> pending or error state, preserve record
    |
    v
NestJS POST /api/sos (DTO/reference validation)
    |
    v
PKG_SOS.CREATE_REPORT (Oracle transaction owned by API)
    |
    +-- failure --> rollback, no event, retryable client state
    |
    v
Oracle commit + persisted read model
    |
    v
NestJS WebSocket event (post-commit)
    |
    v
Command-center subscriber --> marker + floating queue + details
    |
    v
Operator acknowledge --> NestJS --> PKG_SOS.MARK_VERIFIED --> Oracle
```

The API may expose read routes for the M2 operational views needed by the
clients. Those routes are read-only projections; all writes remain behind the
M2 packages. Transaction ownership stays with the API caller because the M2
packages do not commit or roll back internally.

## Localhost targets and runtime boundary

The implementation runbook must keep the three local surfaces explicit and
non-colliding:

- **NestJS API:** `http://localhost:3000` (`PORT=3000`).
- **Next.js command center:** `http://localhost:3001`.
- **Expo web SOS app:** `http://localhost:8081`.

The local Oracle development container is reached only by the API through
externally supplied environment variables. No credential or secret is written
to the repository, test fixture, browser storage, or plan. Real Android export
and `ResQCity_API_36` emulator smoke validation happen later in the validation
matrix; Expo web is the first-slice browser path for the no-refresh proof.

## TDD sequencing and implementation packets

Every production implementation packet follows this non-negotiable order:

1. Read the relevant contract and current implementation.
2. Add focused tests for the intended behavior without weakening existing
   tests.
3. Run those tests and record the observed RED failure before writing the
   production implementation.
4. Implement the smallest coherent change.
5. Run the focused test again for GREEN, then the affected integration check.
6. Keep the next packet blocked until the current packet's evidence is
   recorded and reviewed by Sol.

The planned packet sequence is:

| Packet | Tests-first RED target | Implementation boundary | Green evidence |
| --- | --- | --- | --- |
| M3-A | Mobile input/state tests and queue persistence tests fail for missing SOS flow | Expo form model, SQLite durable queue, success/pending/error states, accessibility labels | Mobile unit tests; queue survives restart/offline simulation |
| M3-B | API DTO/controller/service and Oracle adapter contract tests fail for missing route | NestJS `POST /api/sos`, validation, package call, API transaction/error mapping | API unit/e2e plus Oracle write/read/rollback evidence |
| M4-A | Gateway event and post-commit ordering tests fail | NestJS WebSocket gateway and event contract | Gateway/API integration proves no pre-commit event |
| M4-B | Command-center subscriber/marker/detail tests fail | WebSocket client, new-alert state, coordinate marker, report details | Browser no-refresh event and marker/read-model reconciliation |
| M5-A | Map queue/panel/status/overlay tests fail | Full-screen map composition, queue, panel, status visuals, overlays | Frontend unit/integration and visual/flow evidence |
| M5-B | Acknowledge and reduced-motion tests fail | API acknowledgement action, `PKG_SOS.MARK_VERIFIED` path, motion alternative | Oracle ack read-back, no-ripple state, accessibility checks |
| Finish | Finish-review checklist fails until the artifact is recorded | Review, documentation, `DESIGN.md` generated from the built world | Reviewer verdict, documenter output, final matrix and state save |

No production code is written before the corresponding RED observation. A test
that passes before implementation is a baseline check, not the required TDD
gate; record what it proves and add a failing behavior assertion before the
packet proceeds.

## ERD closure task

Before persistence implementation, compare the planned request fields,
package calls, read projections, and acknowledgement path against
[`docs/erd/m1-core-erd.md`](docs/erd/m1-core-erd.md) and
[`docs/erd/m2-operational-erd.md`](docs/erd/m2-operational-erd.md), plus the M1/M2
schema fragments and contracts.

The expected M3–M5 path uses existing M2 tables, columns, package procedures,
and views, so if no DDL or schema relationship changes are required, record
that evidence in the implementation report and do not fabricate an ERD change.
If an entity or relationship genuinely changes, stop the current packet,
update/add the appropriate ERD and schema contract in a separate authorized
packet, and re-run ERD coverage before continuing. An application route or
WebSocket event alone is not an excuse to redraw a database relationship.

## Verification matrix

The matrix below is the acceptance model used for the authorized implementation
run. Its observed results are recorded in the [M3–M5 first-slice report](docs/milestones/m3-m5-first-slice-report.md).
This plan does not turn local synthetic evidence into a production claim.

| Area | Required evidence | Pass condition |
| --- | --- | --- |
| M3 mobile unit | Form fields, validation, queue-before-transmission, restart/offline, retry, sent/pending/error, accessible announcements | Focused tests pass after an observed RED run; no unsent payload is lost |
| M3 API unit/e2e | DTO validation, reference rejection, idempotency, package invocation, error/rollback mapping | `POST /api/sos` contract and e2e checks pass without direct UI SQL |
| Oracle live write/read/ack | Create via `PKG_SOS.CREATE_REPORT`, read through M2 view/API, acknowledge via `PKG_SOS.MARK_VERIFIED`, failure rollback | Persisted fields and status match API/UI; package transaction is caller-owned |
| M4 WebSocket | Gateway event ordering, payload, reconnect/error state, client subscriber | Event follows commit and open command center updates without refresh |
| M4 browser flow | Expo web submission to command center marker | Marker coordinates match persisted latitude/longitude and details are readable |
| M5 frontend unit/integration | Queue, marker, `flyTo`, panel, acknowledge, overlays, status transitions | Tests cover marker/queue/panel agreement and acknowledgement state |
| Root checks | `pnpm lint`, `pnpm test`, `pnpm typecheck`, `pnpm build` | All three workspace targets lint; full root checks exit 0 |
| Android | `pnpm --filter @resqcity/mobile export:android`, then emulator smoke on `ResQCity_API_36` | Export succeeds; later emulator flow shows accessible SOS states and no credential leakage |
| Desktop/mobile visual | Playwright desktop and mobile visual/flow checks against the pinned A/C direction | Full-screen map, queue, panel, SOS flow, responsive layouts, focus, and no-refresh behavior are evidenced at representative viewports |
| Accessibility/reduced motion | Keyboard/focus/ARIA, contrast, larger text, TalkBack labels, `prefers-reduced-motion`, Android Remove Animations | No color-only state; reduced-motion alternative is usable and announced |
| Performance | Lighthouse or equivalent desktop/mobile capture plus map/queue profiling | No blocking SOS path; bounded markers and overlays; observed results recorded without invented benchmarks |
| ERD | M1/M2 comparison and closure record | All implemented persistence relationships are covered, or a no-DDL/no-ERD-change record is explicit |
| Documentation | Relative Markdown link scan and plan/report consistency | Zero broken local links; `PRODUCT.md`, report, state, and plan agree on scope |
| Secrets | Scoped secret scan over changed files and config references | Zero credentials/tokens/password values; environment-only placeholders remain external |
| Git | Status, diff, branch, ancestry, remote, and final scoped diff review | Implementation snapshot is on private `origin/main` and the remote hash matches; the state successor remains non-self-referential |
| Finish | Impeccable finish review and documenter handoff | Five direction-contract blocks are present in the review; verdict is recorded; `DESIGN.md` describes the implemented world |

The final evidence packet must state actual commands and observed outputs. It
must not infer a live Oracle, WebSocket, Android, browser, or performance pass
from static source inspection.

## Safe synthetic demonstration data

Use only deterministic local fixtures derived from the verified M2 synthetic
records. New first-slice records, if needed, must use an unmistakable
`M3-DEMO-` or existing `SIM-` convention, be labelled synthetic in the UI and
report, and avoid real personal data, real emergency claims, or production
actors. Use active M2 synthetic users/devices and operator context selected by
fixture lookup; never add credentials to make the demo work.

Each demo run records the client idempotency key and correlation id so retries
are inspectable. API and contract tests run in isolated transactions or use
known safe fixture cleanup governed by the test harness. Do not delete,
truncate, or mutate public reference data to make a demo pass. Do not upload
media, call external weather/SMS providers, activate n8n production flows, or
present synthetic markers as live public incidents.

## Recovery and rollback

- **Mobile queue failure:** preserve the queue database and payload, expose an
  error/pending state, and retry after connectivity or schema recovery. Never
  clear a report merely because transmission failed.
- **API/Oracle failure:** rollback the caller-owned Oracle transaction, emit no
  WebSocket event, retain the local queue row, and record the correlation id
  and safe error class. Retry the same client report idempotently.
- **WebSocket failure:** keep the committed Oracle row authoritative, show a
  disconnected/stale state, and reconcile through a read route when the
  subscriber reconnects. Do not duplicate or invent reports.
- **Acknowledgement failure:** retain the new-alert state and marker pulse;
  show the failed action and allow a retry. Never claim `VERIFIED` before
  `PKG_SOS.MARK_VERIFIED` succeeds.
- **Schema surprise:** stop and re-run the ERD closure task. A required DDL,
  migration, package, or view change is a new bounded packet; do not improvise
  additive or destructive database changes inside the UI slice.
- **Application rollback:** disable the local first-slice route or UI entry,
  preserve the verified M2 database, and revert only the scoped implementation
  change through an authorized review. No production rollback, deployment, or
  destructive cleanup is part of this plan.

## State-save gate

Do not edit `state.md` during planning, tests-first RED, implementation, or
partial runtime checks. Only after the complete live matrix, finish review,
and documentation evidence passes may Sol update the canonical state.

The truthful result must describe **M3–M5 first-slice readiness**—for example,
an explicitly agreed `M3_M5_FIRST_SLICE_READY` lifecycle/readiness marker—while
preserving the fact that M6 and later work is not complete. It must include
the actual Oracle/API/browser/Android evidence, the scoped boundaries, the
current next action, and no invented successor hash. M3–M5 readiness must not
be recorded from tests alone or by marking later milestones complete.

## Finish review and DESIGN.md handoff

`PRODUCT.md` is the durable product truth created before visual implementation.
The first-slice UI has now been built and reviewed against the direction
contract and desktop/mobile evidence. The reviewer verdict is PASS for the
bounded local slice, with deferred items recorded in the
[finish report](docs/milestones/m3-m5-first-slice-report.md). The resulting
[`DESIGN.md`](DESIGN.md) describes the implemented world rather than a pre-build
wish list.

The finish handoff must include the direction contract's THESIS, OWN-WORLD,
STORY, FIRST VIEWPORT, FORM, and exact FINISH sentence, plus the final review
verdict, open items if any, screenshot paths, detector results where required,
and the boundary that synthetic data and M2 references are not production
claims.

## Final Git and release gate

The final Git/release gate is satisfied for the immutable M3–M5 implementation
snapshot `90d4f1af84a3c9f3ed83ac4dba6504a2c83d393f`: the private
`jieuneun1999/ResQCity` repository uses `origin/main`, the worktree was clean
after the push, and `git ls-remote origin refs/heads/main` matched that exact
hash. The older M2 snapshot `3c0dbc4bae4613c62e441dcfa36798209b2979a8` remains
the predecessor/history boundary. This state/documentation successor does not
self-record its own future hash.

The satisfied gate covered:

1. repository root, current branch, ancestry, and clean intended scope;
2. the exact changed-file diff and generated artifacts;
3. all validation-matrix results, including secret scan and documentation links;
4. no credentials, tokens, generated secrets, or user-provided source changes;
5. private GitHub repository visibility and `origin/main` target;
6. the commit parent and remote fast-forward/ancestry relationship; and
7. the commit message and included paths describe M3–M5 first-slice readiness
   only.

The implementation snapshot was committed and pushed after those checks. The
state and documentation successor must not self-record its own hash. No deployment,
publication, activation, production endpoint, external provider binding, or
production n8n workflow is implied by this plan.

## Explicit exclusions

The following are outside this ExecPlan and require a new owner-authorized
scope:

- authentication implementation, operator roles, JWTs, or credential storage;
- AI, LLM, Vector, RAG, Graph, or automated incident assessment;
- production n8n workflows, external weather/SMS/maps providers, or runtime
  external feeds;
- media/photo/audio evidence and upload/CDN handling;
- hardware SOS gestures, power-button/shake/voice triggers, and background
  emergency services;
- production deployment, publication, activation, cloud infrastructure, or
  release operations;
- M6 incident/responder/resource/dispatch lifecycle expansion and advanced
  dispatch concurrency;
- M7 production Spatial metadata/indexes, point-in-polygon, nearest-neighbor,
  radius intelligence, or spatially derived barangay behavior;
- M8–M13 realtime polish beyond this first event, map UX expansion, scoring,
  runtime feeds, Vector/RAG, and LLM/agentic work;
- any schema/ERD change not proven necessary by the closure task; and
- any claim that synthetic local evidence represents a live public emergency
  service or production response guarantee.

## Plan completion gate

The plan and `PRODUCT.md` were confirmed present, internally consistent, and
subordinate to the frozen concept and `state.md` before implementation. The
M3–M5 first-slice exit gates, local verification matrix, finish review,
`DESIGN.md` handoff, state-save evidence, and satisfied Git gate are recorded
in the [implementation report](docs/milestones/m3-m5-first-slice-report.md).
The truthful current result is `M3_M5_FIRST_SLICE_READY`; the next action is
owner review of the live local surfaces, followed only by separately
authorized planning for the next bounded milestone.
