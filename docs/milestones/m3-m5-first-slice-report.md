# ResQCity M3–M5 first-slice implementation report

**Result:** `LIFECYCLE/STATUS M3_M5_FIRST_SLICE_READY`

**Readiness:** `ORACLE_BACKED_SOS_REALTIME_MAP_ACK_VERIFIED`

**Review verdict:** PASS for the bounded local M3–M5 first slice

**Date:** 2026-09-06 (Asia/Manila)

This report closes the implemented first vertical slice: React Native/Expo
citizen SOS → durable local queue → NestJS validation → Oracle `PKG_SOS`
persistence → post-commit Socket.IO event → command-center map alert →
operator acknowledgement. It does not claim global completion of every M3,
M4, or M5 ambition, production readiness, or live emergency-service behavior.

## Finish handoff

**THESIS:** ResQCity makes a citizen's emergency state durable at the edge and
immediately legible to the operator who must act; it refuses the
category-default dashboard that hides the event behind a decorative hero,
generic cards, or a manual refresh.

**OWN-WORLD:** A trust-first dark emergency-response instrument: deep
navy/charcoal surfaces, strong readable type, semantic red/orange danger,
amber pending, green handled, and cool blue/teal utility; Material 3 Android
affordances for the citizen flow; a full-screen map, floating queue, and
compact operational readouts for the command center. No unsupported logo,
slogan, certification, or service promise is treated as product evidence.

**STORY:** A citizen chooses an emergency category, records people and
location context, and sees whether the SOS is sent, pending, or failed. The
operator sees the same committed report arrive without refreshing, selects it
to understand the details, follows the map to its coordinates, and
acknowledges it; the persisted status and marker state agree.

**FIRST VIEWPORT:** On Android/Expo, the first viewport puts one calm,
dominant SOS action in reach, with category/context controls and
GPS/connectivity/queue state visible without scrolling. On desktop web, the
first viewport is a full-screen Quezon City map with a compact status strip, a
floating alert queue, high-signal markers, and a report panel beside the map;
no generic landing-page hero precedes the working surface.

**FORM:** Pinned map-first operational form, selected for this first slice from
the supplied Option C/3 direction. The map is the command-center working
canvas; queue, inspector, timeline, layer HUD, and compact status readouts
support the report task.

**FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md

The finish review passes the direction contract at the bounded first-slice
level. The implemented visual/interaction record is
[`DESIGN.md`](../../DESIGN.md).

## What is implemented

### M3 citizen SOS

- The actual client is React Native/Expo with Android-oriented portrait
  dimensions and safe-area behavior.
- The Option C/3-inspired flow presents a dominant SOS action, emergency
  category choices mapped to supported M2 emergency types, people affected,
  captured coordinates/accuracy, optional bounded description, review, and
  sent/pending/error/status/history states.
- A durable local SQLite queue record is written before the first REST
  transmission attempt. It retains the idempotency key, payload, creation time,
  retry state, and safe error information.
- Offline/transport failure preserves the record as pending or error and makes
  retry available. The client does not display sent before API confirmation.

### M4 Oracle and realtime path

- NestJS owns request validation, Oracle connection/transaction lifecycle,
  commit/rollback, idempotency handling, and safe error mapping.
- The API calls the existing Oracle `RESQCITY_APP.PKG_SOS.CREATE_REPORT` and
  publishes only after a successful commit. Acknowledgement calls the existing
  `PKG_SOS.MARK_VERIFIED` path and emits the updated state after persistence.
- The command center receives the post-commit report event without a manual
  browser refresh and reconciles marker, queue, inspector, and status state
  from the API/read model.

### M5 command center

- The operator surface is map-first: a real MapLibre Quezon City map is the
  dominant canvas, supported by a compact top status strip, live-operations
  rail, report inspector, timeline, layer HUD, and map controls.
- The Quezon City administrative boundary is georeferenced map geometry. It
  moves and zooms with the map camera; the frame, panels, legend, controls, and
  other HUD elements stay screen-fixed.
- Selecting a left-rail incident or marker smoothly `flyTo`s the report's
  stored coordinates. Existing marker DOM is retained and updated in place, so
  the selected marker does not pop or get rebuilt.
- The fixed full-map crosshair/reticle was removed while the focus motion was
  retained. Reduced-motion behavior provides a static/high-contrast focus
  alternative.
- Existing M2 responder, evacuation-center, and hospital read-model data is
  exposed as map overlays. Unsupported dispatch, contact, request, notes, and
  media actions are visibly unavailable rather than presented as working
  placeholders.
- Weather/rain radar is truthfully marked provider-unavailable and deferred to
  M11 weather/disaster API ingestion.

## Controlled Oracle cross-app evidence

The final controlled local handshake used the synthetic SOS reference
`SOS-5AC69A671E60C47CE063030013ACCB91` with description
`Final cross-app Oracle handshake 2026-09-06`. The report was stored through
the API/Oracle path, arrived at the command center, was acknowledged, and was
read back as `VERIFIED` with the acknowledgement persisted.

The local development surfaces returned HTTP 200 during final runtime checks:

| Surface | URL | Observed result |
| --- | --- | --- |
| Citizen Expo web | [localhost:8081](http://localhost:8081) | 200 |
| Command center | [localhost:3001](http://localhost:3001) | 200 |
| NestJS API | [localhost:3000](http://localhost:3000) | 200 |
| Oracle health | [API Oracle health](http://localhost:3000/oracle/health) | 200, `status: ok`, database `oracle` |
| Operations snapshot | [API operations snapshot](http://localhost:3000/api/operations/snapshot) | 200, current read model |

The Oracle development container was `resqcity-oracle-26ai`, healthy on
loopback `127.0.0.1:1521`. The current operations snapshot contained `16` SOS
inbox rows, `13` response assets, `24` evacuation centers, and `11` hospitals;
report statuses were `11 VERIFIED` and `5 RECEIVED`.

## Validation evidence

The following results were observed during the final local validation run. One
worker was used for deterministic Windows resource usage; the API suite used
extended hook/test timeouts for a transient default hook timeout, with no
assertion failure.

| Area | Command/result |
| --- | --- |
| Mobile unit | `8` files, `21` tests passed |
| API unit | `6` files, `26` tests passed |
| Command-center unit | `5` files, `23` tests passed |
| Total unit evidence | `70` tests passed |
| API e2e | `3` files, `11` tests passed |
| Workspace lint | pnpm recursive lint, concurrency `1`, exit `0` |
| Workspace typecheck | pnpm recursive typecheck, concurrency `1`, exit `0` |
| Workspace build | pnpm recursive build, concurrency `1`, exit `0`; Nest and Next 16.3.3 production build passed |
| Android export | Expo Android export passed: `723` modules, `19` assets, `2.1 MB` HBC bundle |
| Web export | Expo web export passed: `327` modules, `982 KB` JavaScript bundle |
| Native Android evidence | `ResQCity_API_36` emulator screenshots show the native SOS home/category flow |
| Desktop browser | Real MapLibre/QC boundary and Oracle-backed report data; `0` console errors, `2` nonfatal warnings |
| Responsive desktop | No observed viewport overflow at `1680x945`, `2560x1440`, and `3840x2160` |

The two browser warnings were a transient WebSocket close during reload/HMR and
a missing map sprite image warning; neither blocked the validated flow. The
final owner-side browser capture also showed realtime connected, report
selection/focus, and persisted map state.

Curated evidence copied into the repository:

- [Native Android SOS home](../evidence/m3-m5/mobile-native-home.png)
- [Native Android category](../evidence/m3-m5/mobile-native-category.png)
- [Command center at 1680x945](../evidence/m3-m5/command-center-1680x945.png)

The source captures for the larger desktop checks remain in local run output:
`output/playwright/command-center-final-current-2560x1440.png` and
`output/playwright/command-center-final-current-3840x2160.png`. Generated
output is ignored; the three curated captures above are the retained review
artifacts.

## ERD and database closure

The implemented slice reuses existing M2 tables, columns, views, and the
caller-transactional `PKG_SOS` procedures. No schema, DDL, package, view,
migration, or relational relationship changed.

Both `git diff --name-only -- database` and
`git status --short -- database` were empty. Therefore no ERD modification is
required and [`docs/erd/m2-operational-erd.md`](../erd/m2-operational-erd.md)
remains authoritative. The application route and WebSocket event do not invent
a new database relationship.

## Boundaries and open items

This report records first-slice readiness, not a claim that every later
milestone is complete. The following remain deferred or excluded:

- M6 operator incident/responder/resource/dispatch lifecycle UI and advanced
  dispatch behavior;
- M7 production Spatial metadata/indexes, point-in-polygon, nearest-neighbor,
  radius intelligence, and derived barangay behavior;
- M8–M10 later realtime/map polish, concurrency hardening, and scoring;
- M11 weather/disaster API ingestion, including live weather/rain-radar feed;
- M12 Vector/RAG and M13 LLM/agentic assessment;
- authentication, production n8n, external provider binding, deployment,
  publication, activation, media upload, and hardware SOS behavior; and
- formal production performance benchmarking or a production accessibility
  certification.

Unsupported actions are disabled or explicitly unavailable in the current UI.
No user password, token, credential, or secret is recorded in the project.

## Synthetic-data boundary

The local/test demonstration uses deterministic M2 fixtures and clearly
labelled first-slice records. These are not live public incidents, production
actors, emergency-service coverage, response guarantees, or evidence that a
real responder has been dispatched. Oracle remains authoritative inside the
local development demonstration, while production identity, providers,
operations, and guarantees remain outside this report.

## Git handoff

The immutable M3–M5 implementation snapshot
`90d4f1af84a3c9f3ed83ac4dba6504a2c83d393f` was committed and pushed to the
private `origin/main`; `git ls-remote origin refs/heads/main` matched the
exact hash, and the worktree was clean immediately after the push. The M2
snapshot `3c0dbc4bae4613c62e441dcfa36798209b2979a8` remains the predecessor/
history boundary. This state/documentation successor intentionally does not
record its own future commit hash. The next action is owner review of the live
local surfaces; planning the next bounded milestone requires separate
authorization.
