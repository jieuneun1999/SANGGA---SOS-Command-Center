# C03 Incidents is ready for owner review

Latest owner-requested refinement: [fitted Overview, aligned panels, stable footer and fixed badge columns](layout-polish/README.md). Its source/validation receipt supersedes the presentation snapshot below; earlier evidence remains historical.

2026-10-27, Asia/Manila. `DEMO_READY_WITH_MOCKS` for the verified browser interaction path. Owner visual acceptance remains pending. Canonical lifecycle stays `M6_M8_ACTIVE_WIP_VALIDATION`.

Branch `codex/uxp02-2-command-center-blackened`; unchanged HEAD `ac1a3f829616b6c6f802ba054214f4766c1c7900`. All C03 and earlier C01/C02/login work remains local/uncommitted. No staging, commit, push, merge or deployment.

Preview: [C03 Incidents](http://127.0.0.1:3100/incidents). The existing production preview remains running. Its real signed-out entry is SANGGA sign-in; the populated evidence below uses explicitly isolated synthetic browser fixtures.

## Actual implementation

The earlier three-region incident page is replaced with the reference's register and selected-detail hierarchy. Overview, Timeline, Units and Reports share a stable identity/header, compact tab strip, static authenticated C02 atmosphere, mobile category glyphs and integrated controls. The sidebar is the accepted 64 px compact C01/C02 rail on all seven workspaces, with its existing 48 px narrow treatment.

- Overview presents real incident facts, reported people counts with an overlap caveat, summary, five-stage incident lifecycle, genuine MapLibre preview and concise linked-report context.
- Timeline renders actual recorded status/audit event kind, action, actor and reason. An audit event never becomes a status transition. Missing timestamps remain unavailable.
- Units renders existing incident-linked dispatch/team/responder/vehicle projections read-only, with actual assignment statuses and missing-value fallbacks.
- Reports presents actual linked SOS identity, category, relationship, report status, message, people, coordinates and reported/received times in native expandable rows.
- Controls retain `nextIncidentStatus`, `client.transitionStatus`, `client.setPriority`, detail refresh and operational reconciliation. Unchanged targets, pending actions, missing details and terminal status disable invalid actions. Success/conflict feedback stays attached to its incident.
- A delayed mutation refresh cannot replace another selected incident or enable a concurrent mutation. Pure display formatting uses `Asia/Manila`, including date rollover, without changing stored timestamps.
- Existing workspace entrance motion is retained. Internal tab panels use a 180 ms opacity reveal and disable it under reduced motion. Panels stay mounted so the map survives tab switches.

The compact preview now initializes around the selected authoritative coordinates at zoom 14. C01's existing citywide initialization, pan, hover, focus and camera behavior remains unchanged and passes the dedicated map regressions. No raster map substitute, fake GPS, routing or tracking was introduced.

## Renders and comparison

All four primary images use the same selected synthetic incident `SIM-INC-014`. These are genuine Edge captures of the running Next.js application. They are not concept images or native-device evidence.

| State | Actual render |
|---|---|
| Overview, 1920 × 1080 | [Overview](final/c03-overview-1920x1080.png) |
| Timeline, 1920 × 1080 | [Timeline](final/c03-timeline-1920x1080.png) |
| Units, 1920 × 1080 | [Units](final/c03-units-1920x1080.png) |
| Reports, 1920 × 1080 | [Reports](final/c03-reports-1920x1080.png) |
| 1680 × 945 | [Overview](final/c03-overview-1680x945.png) |
| 1440 × 900 | [Overview](final/c03-overview-1440x900.png) |
| 1024 × 768 | [Overview](final/c03-overview-1024x768.png), [reachable controls](final/c03-controls-1024x768.png) |
| Signed out | [Actual landing composition with fixture sign-out](final/c03-auth-required.png) |
| Empty register | [Empty](final/c03-empty-register.png) |
| No linked reports / units | [Reports](final/c03-no-linked-reports.png), [Units](final/c03-no-units.png) |
| Loading / detail error | [Loading](final/c03-detail-loading.png), [Error](final/c03-detail-error.png) |
| No location / unavailable snapshot | [Location](final/c03-no-location.png), [Snapshot](final/c03-snapshot-unavailable.png) |
| Action conflict | [Conflict](final/c03-action-conflict.png) |

[Before Overview](before-1920x1080.png) shows the wide sidebar, narrow register, redundant workspace heading and detached action panel. The final render unifies those regions and displays all nine fixture rows at 1920. Before captures of the other three tabs remain adjacent. The baseline map was captured while initializing; this comparison does not measure map-loading performance.

The single material correction batch tightened register row line height/padding, raised responsive badges/lifecycle labels from 10 to 11 px and centered the preview camera. Selected identity bounds match across all four tabs. The detail content reflows at 1024; independent scrolling keeps the actions reachable without document-wide horizontal overflow. Typography and icon treatment follow C01/C02 and Mobile. No new font, package or theme framework.

See [bounded critique and separate review verdicts](review.md). This is an execution-owner review under the canonical one-writer adaptation, not independent critique or pixel-exact acceptance.

## Observed verification

| Check | Actual result |
|---|---|
| Current mobile-independent Command Center unit suite | PASS, 113 tests / 19 files; C03 model has 8 passing tests |
| Full ESLint | PASS; final test-driver file lint also PASS |
| TypeScript | PASS, final standalone check and production build |
| Next.js production build | PASS, all seven workspace routes generated |
| Initial C03 browser run | 4 PASS / 4 FAIL; driver selectors and expected safe client error messages corrected |
| Combined C01/C02/C03/routes after material correction | 24 PASS / 5 configured SKIP / 1 FAIL; the failure was a duplicate hidden/visible empty-message driver selector |
| Final targeted C03 confirmation | PASS, all 9 tests after scoping that selector; production UI unchanged |
| Four-tab Axe | Zero violations; keyboard tab arrows/Home/End and focus exercised |
| Geometry | 1920/1680/1440/1024 checked; stable header, no horizontal document overflow and reachable actions |
| Map | Real external vector tiles rendered; selected fixture coordinates asserted; same canvas retained across tabs |
| Full-map C01 regression | PASS, fast pans, tile readiness/reveal, motion-enabled marker anchoring, focus/perspective and responsive geometry |
| C02 regression | PASS, four composition/access/state/navigation checks with its unchanged atmosphere |
| Universal navigation | PASS, seven routes retain the same 64 px rail and correct active selection |
| Mutation semantics | PASS in isolated intercepted fixtures only; valid status/priority, unchanged/closed disabling, conflict feedback and delayed refresh selection |
| Live read-only boundary | `/api/incidents` returns 401 without credentials; no protected records or real incident actions exercised |
| Impeccable CLI detector | `[]`, exit 0; no browser overlay claimed |
| Protected inputs | PASS, 20 earlier application inputs unchanged; unrelated legacy shared CSS prefix/suffix unchanged; frozen master preserved |
| Git whitespace | PASS after final documentation normalization |

The five skips belong to existing project/viewport guards in the combined suite, not C03. No assertion threshold or golden was changed. Tests use existing dependencies, Edge and the existing review config; `--trace off` limits disk growth. Raw attempts remain under `tmp/uxp22/c03-*`; selected logs and structured receipts are in this directory.

## Source ownership and reproducibility

Application changes are limited to these files under `apps/command-center/`:

- `components/incidents-workspace.tsx` owns selection, existing actions, filters and the register/detail shell.
- `components/incident-detail-sections.tsx` contains focused incident presenters.
- `components/incidents-workspace.module.css` owns C03 materials/layout/states; the obsolete C03-only section is removed from `app/page.module.css`.
- `components/incident-map-preview.tsx` uses the dedicated style owner and memoization; `components/map-view.tsx` narrowly handles preview-only initial camera selection.
- `components/workspace-rail.tsx`, `components/command-shell.module.css` and `components/app-shell.tsx` integrate the universal compact rail and C03's accepted shell palette.
- `lib/incidents-workspace-model.ts` and its test add safe Philippine-time/coordinate presentation helpers.
- `e2e/c03-fixture.ts` and `e2e/c03-convergence.spec.ts` provide isolated fixtures and behavioral proof.

Documentation updates are confined to `state.md`, the existing UXP-02 execution record, the design index and this evidence directory. Existing unrelated dirty work is preserved. The source receipt and rerunnable `verify-source.cjs --check` bind the exercised source and protected inputs. Logs record exact validation outcomes; `verification.json` separates automated, mock, live and owner-review gates.

From `apps/command-center`, use the existing local Node executable with:

```powershell
node node_modules/vitest/vitest.mjs run --exclude 'e2e/**' --maxWorkers=1
node node_modules/eslint/bin/eslint.js
node node_modules/typescript/bin/tsc --noEmit --incremental false
node node_modules/next/dist/bin/next build --webpack
$env:RESQCITY_BROWSER_EXECUTABLE='C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
node node_modules/@playwright/test/cli.js test e2e/c03-convergence.spec.ts --config=../../docs/evidence/uxp02-2/c01/playwright.review.config.ts --trace off
```

Run `node docs/evidence/uxp02-2/c03/verify-source.cjs --check` from the repository root. Do not invoke snapshot-update commands. No live test incident is required.

## Intentional reference deviations and limits

- The accepted compact C01/C02 rail and existing SANGGA asset win over small illustrative shell differences. Prior artwork provenance remains in the login handoff; no logo was redrawn here.
- Incident statuses remain the canonical five stages. Illustrative dispatch-specific En Route/Monitoring stages are not added to incident progression.
- Counts, timestamps, people and rows come from contracts. People totals may overlap. No fictional address, team, timestamp, assignment or citywide capacity is inserted.
- The real OpenFreeMap/MapLibre geography and existing preview interaction/control set differ from illustrative map artwork. No unsupported external-map or dispatch action is added.
- Long titles/references may truncate in narrow registers; the selected identity and expanded report retain their full content. Compact native filter selected text can abbreviate at 1024; expanding the control exposes its complete option labels.
- At smaller desktops, detail/actions scroll and stack. Sparse Units/Reports data does not gain filler to mimic a populated screenshot.
- Protected live incident inspection is BLOCKED in the fresh unauthenticated check. Real status/priority writes and Oracle persistence were NOT RUN. Existing auth/client/provider/API/Oracle contracts are unchanged.
- Broader assistive-technology, 200% zoom/large-text, other browsers/devices and exact visual parity remain unaccepted. No measured FPS or full accessibility certification.
- Historical pixel-golden differences remain open; no baseline regeneration. M6–M8 validation and release gates remain open; M9 is excluded.

## Owner acceptance checklist

- [ ] Approve final register/detail proportions, typography, atmosphere and universal sidebar.
- [ ] Review the same selected incident in Overview, Timeline, Units and Reports.
- [ ] Review compact scrolling and action placement.
- [ ] Separately inspect genuine protected incident data using an existing authorized session.
- [ ] Authorize any future real operational mutation, Git checkpoint or C04 implementation explicitly.

No Mobile, API/Oracle, database schema, package/lock or frozen architecture changes. No C04 redesign, dispatch/resource action, AI expansion, automatic commit or publication.
