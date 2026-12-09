# SANGGA — CC105 presentation readiness

Branch `final-presentation`, base commit `8ea6bf6`, working tree changes not committed.
Verified locally on 2026-12-09 against the running stack: API :4400, Command Center :4401, Mobile web :4402, Oracle 26ai `FREEPDB1`.

Status words: **PASS** (exercised and observed), **BLOCKED** (needs an owner action), **DEFERRED** (not done in this pass, reason given).

## 1. Database design and integrity — PASS

- 65 tables, 57 primary keys, 107 foreign keys, 34 unique constraints, 435 check constraints (read from `USER_CONSTRAINTS`).
- No foreign key uses `ON DELETE CASCADE` or `SET NULL`. Every delete is an explicit, checked operation.
- Every foreign-key column except `BARANGAY_BOUNDARIES.DATASET_SOURCE_ID` (reference data, rarely joined) leads an index.
- `RESOURCE_INVENTORY` enforces exactly one holder (team or evacuation center), a unique holder per resource, and reserved ≤ on hand.

## 2. CRUD and transactions — PASS (unit + RBAC e2e), live UI pass BLOCKED

- New admin endpoints: responders (create, update, delete), capabilities (assign, remove), holdings (create, delete), and safe delete for teams, vehicles and catalog items.
- Each delete runs in one transaction. It locks the row `FOR UPDATE`, counts references server-side, and returns `409` with an archive hint when blocked. ORA-02292 is mapped to `409`, and an audit snapshot is written through `PKG_AUDIT.LOG_EVENT`.
- Holdings start at 0. Stock enters only through an audited Receive movement.
- Updates never send immutable codes. Create and update payloads are separate types with field validation.
- Evidence: API admin unit tests 16/16 and RBAC e2e 9/9. OPERATOR gets `403` and anonymous callers get `401` on all 12 new endpoints. Command Center Playwright admin/drawer specs pass 4/4 against the production build.
- **BLOCKED:** a live, signed-in create/archive/delete run on synthetic `DEMO-QA` records needs the owner to sign in. Passwords are not in the repo and were not entered by the agent.

## 3. SQL demonstration — PASS

`demo-queries.sql` holds 12 read-only queries, all executed successfully against the live schema:
aggregation with conditional counts, multi-table joins, date arithmetic, `LISTAGG`, `EXISTS`, `HAVING`, analytic running totals, outer joins, Oracle Spatial `SDO_NN`, `RANK()`, audit accountability and lifecycle history.

Flood check (Q5): two teams hold a current `WATER_RESCUE` capability (`SIM-TEAM-D1-A`, `SIM-TEAM-D2-A`). Both are currently `DEPLOYED`. A flood SOS will therefore show the labelled fallback team list in Dispatch unless one of them is set back to Active.

## 4. Performance and indexing — PASS, scale test DEFERRED

`explain-plans.txt` holds the four plans:

| Access path | Plan |
| --- | --- |
| Recent SOS by status | `INDEX RANGE SCAN RQC_M1_SOS_STATUS_IX` + `SORT ORDER BY STOPKEY` |
| Dispatches for an incident | `INDEX RANGE SCAN RQC_M1_DISPATCH_INCIDENT_IX` |
| Holding lookup by resource + team | `INDEX SKIP SCAN RQC_M1_RINV_HOLDER_IX` |
| Nearest hospitals | `DOMAIN INDEX RQC_M7_HOSPITALS_LOCATION_SX` (Spatial) |

Lists that can grow are bounded: the admin audit is capped at 200 rows, and the operational lists are per-incident or per-holding.

**DEFERRED:** loading a larger synthetic dataset. It needs an isolated schema or PDB, and the packet forbids writing bulk test data into the owner database or creating a replacement database.

## 5. Security and roles — PASS

- Exactly two staff roles: ADMIN and OPERATOR (shown as Dispatcher). Citizen mobile stays account-free.
- All new endpoints use `JwtAuthGuard` + `RolesGuard` + `@Roles(ADMIN)`. Denials are covered by the e2e suite.
- No credentials appear in code, logs, fixtures or this evidence. Local `.env` files are untouched.

## 6. UI/UX — PASS (fixtures and rendered builds)

- **Operations drawer:** Assessment | Evidence | Dispatch tabs. The intelligence panel stays mounted, so a tab switch makes no new API or LLM call; the Playwright spec asserts this. Three separate priorities are shown (deterministic urgency, AI suggestion, committed), with no silent HIGH default. "Use suggested priority" is a deliberate action. Only the legal next status is offered. Teams are labelled qualified, general or fallback. Holdings show on hand, reserved, available and unit. Rule checks and diagnostics are collapsed.
- **Administration:** six sections. Codes are read-only on edit, required and optional fields are marked, and there is an unsaved-changes guard. Deletes require a named confirm dialog, with an archive fallback when blocked.
- **Mobile:** refined SOS button (deeper crimson, hairline ring, matte housing), with screenshots before and after at 360×740, 393×852 and 411×891. New **Pin location on map** lets a reporter tap the Quezon City map or pick a random spot, so demo reports spread out instead of stacking on one point. The pin is labelled "Pinned on map" and is never presented as GPS.
- **Friction pass (admin and dispatcher):** the assessment now reads top-down: authority chips, three-way priority, AI summary with recommended review, then verification. Model reasons, SOP refs and limitations sit under one "Why" disclosure. A skeleton shows while the assessment loads or a direct run is in progress. Tab and section switches fade in over 180 ms, and the animation is disabled under reduced motion. The Resources inspector now says *why* a team is not ready.
- Screenshots are in `screenshots/`.

## 7. SDG alignment — PASS (narrative)

- **SDG 11 (Sustainable cities and communities), target 11.5:** faster, location-aware coordination of disaster response in Quezon City. Flood capability matching, evacuation-center capacity and Spatial proximity reduce response friction.
- **SDG 3 (Good health and well-being), target 3.d:** medical SOS reports are linked to the nearest hospitals, and medical capability is tracked per responder with expiry.

## Backup and restore — DEFERRED

A restore must target an isolated database, never the owner's working database, and the dump must not be committed. No isolated target exists in this environment, so this was not run.

Owner procedure:
1. Run `expdp` of schema `RESQCITY_APP` into a directory object on the container volume.
2. Run `impdp` with `REMAP_SCHEMA=RESQCITY_APP:RESQCITY_RESTORE_QA` into a scratch PDB or schema.
3. Compare row counts per table.
4. Drop the scratch target.

## Verification run

| Check | Result |
| --- | --- |
| API unit (admin) / RBAC e2e | 16/16, 9/9 |
| Command Center tsc, eslint, vitest | clean, clean, 145/145 |
| Command Center `next build --webpack` | PASS (11 routes) |
| Command Center Playwright admin + drawer (1680) | 4/4 |
| Mobile tsc, eslint, vitest | clean, clean, 95/95 |
| Mobile web export + pin flow in Chrome | PASS, 0 POST requests during the test |
