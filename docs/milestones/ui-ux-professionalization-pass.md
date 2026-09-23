# ResQCity UI/UX Professionalization Pass — Evidence Report

**Result:** `DEMO_READY_IN_SANDBOX` for the command-center UI, test harness, and completed local API/Oracle/Edge acceptance.

**Review status:** auxiliary marker `UXP1_READY`; active WIP, unreleased, undeployed, and not a production completion or release claim.

**Evidence basis:** the UI/UX professionalization implementation plan (sections 34–45), current project state, current repository/diff, and the verification evidence recorded for this continuation.

## Source and boundary

- Source branch: `codex/m6-m8-wip`.
- Source/base evidence: `HEAD ecbf530`; `origin/main e9ebd0c`, with `origin/main` an ancestor of `HEAD`.
- The implementation is confined to the command-center surface and test tooling, plus the authoritative root lockfile. The citizen mobile source was not changed.
- Oracle/NestJS/PLSQL architecture, report/incident semantics, RBAC, dispatch transitions, and realtime contracts remain outside the UI pass.
- No commit, push, deploy, publish, or activation was performed for this report.

## Screens and system direction

The pass professionalizes the shared command-center shell and these seven routes without introducing new operational data: Live Operations (`/`), Overview (`/overview`), Incidents (`/incidents`), Dispatches (`/dispatches`), Resources (`/resources`), Facilities (`/facilities`), and History (`/history`). The shared work includes the compact navigation/top-status treatment, map-first Live Operations composition, selected-incident inspector, deep Operations Drawer access, workspace-specific information hierarchy, and the existing MapLibre surface.

The visual system is centralized around a restrained navy/charcoal token contract:

- canvas and three dark surfaces (`--rc-canvas`, `--rc-surface-1` through `--rc-surface-3`);
- border and stronger-border tokens for dividers and selected states;
- primary, muted, and subtle text tokens with tabular numerals for operational counts and timestamps;
- one cool accent for ordinary actions and selection;
- semantic danger, warning, and success colors used for meaning rather than category decoration;
- small, consistent radii and restrained borders, with shadows reserved for true overlays such as the drawer or mobile sheet.

The resulting hierarchy favors scan-first typography, compact rows, dividers over nested cards, and a calm map palette. It does not rely on large gradients, glassmorphism, neon category backgrounds, or decorative color entropy.

## Live Operations geometry

The desktop acceptance evidence keeps the map dominant while retaining the queue, inspector, and deep controls:

| Viewport | Queue | Map content | Inspector | Map share / result |
| --- | ---: | ---: | ---: | --- |
| 1920×1080 | 272 px | 1216 px | 320 px | approximately 66.4%; passes |
| 1680×945 | 272 px | 976 px | 320 px | approximately 61.3%; passes |
| 1366×768 | 248 px | 718 px | 288 px | final share is at least 58%; passes after the narrow desktop adjustment |

At 1024×768 the inspector stacks below the operational workspace. At 390×844 the map is visible first, with the collapsed/expanded incident sheet behavior and focus-safe Operations Drawer path passing. The checked desktop states have no horizontal overflow; the map is not covered by the inspector, the top chrome remains within the plan's limit, and deep M6–M8 controls remain reachable through Operations.

## Relationship-line semantics

Relationship lines are supplemental context, not routing. They appear only when a meaningful context is selected and are capped at five visible links, with simplified/sampled geometry. The supported meanings include an assigned team or base to the selected incident, a selected incident to a selected hospital or evacuation candidate, and a linked SOS to its incident.

The implementation does not present these lines as roads, travel paths, navigation geometry, distance, ETA, or live vehicle movement. Lines are suppressed in default overview context and are reduced or disabled under reduced-motion and mobile conditions as appropriate. Critical state remains understandable from the underlying text, icon, and controls without relying on the lines.

## Intentionally excluded concepts

The pass does not fabricate or promote unsupported mockup concepts into product behavior. It intentionally excludes fake ETA or routing, live GPS, weather or rain-radar providers, hospital occupancy/capacity claims, telemetry, M15 analytics/reporting, M17 tracking, and AI/RAG behavior. It also does not add a new API, database schema, Oracle contract, n8n flow, or production fixture to make the visuals resemble a reference image. Existing synthetic values remain test/mock data and are not public operational facts.

## Browser and visual evidence

The Playwright harness covers the required viewports 1680×945, 1366×768, 1024×768, and 390×844, plus the explicitly added 1920×1080 HQ project. Live Operations visual baselines passed for all five configured projects. The six secondary workspace baselines passed at 1680×945. Across the visual run, 11 baseline checks passed and 24 project-matrix cases were intentionally skipped where secondary-workspace baselines are not defined.

The deterministic browser harness uses self-contained test fixtures and an ADMIN session in test-only storage; those fixture runs do not call Oracle, use credentials, or perform production writes. Separately, the completed live acceptance used Microsoft Edge headless against the real local API and Oracle with the local synthetic operator account. External basemap variability is narrowly masked only where required for deterministic screenshots; primary panels and complete pages are not masked.

## Accessibility and deterministic regression

- Axe serious/critical checks pass on all seven command-center routes at the 1680 project, with only the documented narrow MapLibre-internal exclusions for the external canvas/attribution boundary.
- Keyboard and focus checks cover route/workspace navigation, Facilities arrow-key tabs, mobile sheet focus safety, Escape/focus return, and Operations Drawer reachability.
- Severity is communicated with text and icon rather than color alone; reduced-motion behavior and mobile touch-target requirements were checked.
- Command-center unit suite: `104/104`.
- Command-center typecheck, lint, and production build: pass.
- Command-center Playwright e2e: `59` passed, `76` skipped.
- Visual baseline run: `11` passed, `24` skipped.
- Mobile unit suite: `21/21`; mobile typecheck, lint, and Android export: pass. Mobile source was preserved.
- API e2e: `50/50`.
- Root `pnpm test`: `284` total; root typecheck, lint, and build: pass.

These results establish a reproducible local UI and mock-harness boundary. The completed credentialed local acceptance below closes the previously open browser action/reconnect gate for this sandbox evidence.

## Current Oracle and account readback

The supplied local runtime readback reports:

- Oracle is healthy, with `FREEPDB1` read/write.
- Migration ledger versions `1`, `2`, and `3` are present.
- SQL contracts `005`, `006`, and `007` pass.
- Temporary `RESQCITY_APP` direct `CREATE TABLE` and `CREATE SEQUENCE` grants count is `0`.
- The local test operator is `operator`, with password `admin123`; the account is `ADMIN` and `ACTIVE`, has a stored password hash, and `bcryptjs` comparison against that test password succeeds.

The operator account is a local test fixture only. No Oracle username, password, connection string, token, schema secret, or other Oracle credential is recorded in this report.

## M6–M8 acceptance reconciliation

The real M8 Oracle live harness passed `10/10`. Final Microsoft Edge headless action/reconnect validation then ran at `1920x1080` against the real local API and Oracle with the local synthetic operator account. The target was synthetic report `SIM-SOS-062` (id `302`):

- Initial UI status was `Received`.
- Acknowledge returned HTTP `200`.
- The UI changed to `Verified`; API readback returned `VERIFIED`.
- `VERIFIED` persisted after page reload and after realtime disconnect/reconnect.
- The selected reference was preserved, a reconnect snapshot was observed, and console errors were empty.

The observed live geometry was queue `x76 y80 width272`, map `x360 y80 width1216`, and inspector `x1588 y80 width320`. Map share was `67.3%` of panel widths, or approximately `66.4%` including the two 12px gutters. The map canvas was visible and there was no horizontal overflow.

Direct Oracle readback confirmed report `SIM-SOS-062` as `VERIFIED` with actor `operator`, exactly one `MARK_VERIFIED` audit record by `operator`, and zero temporary owner privileges. Durable ignored evidence is retained at:

- `output/playwright/uxp01-live/result.json`
- `output/playwright/uxp01-live/live-action-1920x1080.png`
- `output/playwright/uxp01-live/live-reconnect-1920x1080.png`

All values in this acceptance are local synthetic academic data. This evidence verifies the sandboxed UI/API/Oracle action and reconnect path; it does not claim production deployment, publication, activation, merge, or release. Release and merge remain separate explicit owner actions.
