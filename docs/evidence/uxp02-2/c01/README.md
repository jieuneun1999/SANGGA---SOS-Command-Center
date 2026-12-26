# UXP-02.2 — C01 Live Operations review

Started 2026-10-26; continued 2026-10-27, Asia/Manila. Local owner review only. Canonical lifecycle remains `M6_M8_ACTIVE_WIP_VALIDATION`.

Branch: `codex/uxp02-2-command-center-blackened`. Baseline: `ac1a3f829616b6c6f802ba054214f4766c1c7900`, the remotely verified mobile checkpoint. No C01 commit, push, merge, release or operational write is authorized or performed.

## Scope and material system

The supplied Live Emergency Operations Dashboard image governs visual composition, subject to actual product contracts and the owner's larger-map instruction. Accepted Mobile materials govern the restrained near-black/navy identity. Pstack Feature and Impeccable were applied by one execution owner/writer; see the existing UXP-02 implementation record for instruction loading and adaptations.

- `command-shell.module.css` owns the shared header, seven-workspace rail and semantic shell roles. Live Operations receives accepted near-black, graphite, quiet border, white/secondary text and dark cobalt action values. Other workspace content retains its existing owners.
- `live-operations.module.css` owns C01 layout, queue, search/filter, report inspector, action hierarchy and responsive behavior. It replaces C01's dependency on accumulated page-level overrides.
- `map-config.ts` owns authentic dark cartography. `MapView` uses that style at runtime, with the existing public override retained. The canvas's sepia/hue/saturation filters are removed.
- The default map remains north-up 2D. Focus map reclaims inspector width. Perspective is explicitly operator-controlled, 30-degree camera tilt only, with reduced-motion and narrow-map fallbacks. Real buildings remain flat geometry; no extrusion or fabricated heights are implemented. Sample vector attributes contain some real heights, but citywide coverage and extrusion performance were not established in this bounded pass.
- Report identity, receipt/verification and incident lifecycle remain separate. The inspector shows actual report payload and actual linked operations only. Empty severity, ETA, assignment and unavailable layer placeholders are removed from C01. Existing C01A operations/authentication/acknowledgement callbacks remain unchanged.

## Evidence provenance

The `after-*.png` captures are actual browser renders using the repository's synthetic API fixture and real OpenFreeMap tiles. They are not generated mockups, native evidence or proof of a new Oracle/realtime transaction. Fixture HTTP writes are rejected and WebSocket failure is deliberately simulated; the visible Attention/Realtime issue state is truthful to that fixture.

The initial capture batch did not wait for resized map tiles and is excluded from the curated set. The verification driver now waits for actual map idle, settled geometry and completed frames. The final passing run's captures and `browser-verification.json` supersede that batch. All four final viewport renders, the expanded map, camera-only perspective and narrow detail/action capture were inspected.

The actual pre-change live screenshot is preserved unchanged at ignored local path `tmp/uxp22/before-live-1920x1080.png`. It contains personal device coordinates and an operator identity, so it is excluded from the curated publication set. Its report data/camera differ from the synthetic after captures; this is a visual/material comparison, not a controlled pixel comparison. Historical strict screenshot baselines are retained unchanged.

## Initial C01 verification (before motion/loading correction)

Initial baseline: 106 unit tests passed. Final exact implementation: 107 tests / 18 files PASS; full ESLint PASS; standalone TypeScript PASS; production build PASS with all ten static pages. One earlier typecheck raced Next's generated development types; the final settled run passed. Earlier isolated browser attempts encountered cold development hydration, unavailable browser launcher paths, and an interrupted preview server. The final run used a verified installed Edge executable and an HTTP-ready production server.

Final Playwright behavior/regression run: **9 PASS**. This includes the dedicated map/viewport interaction test, all seven route smoke checks, and the unchanged strict 1920px desktop geometry test. The map test verifies real vector rendering, queue/marker selection, exact stored coordinates, preserved location during Focus map resize, explicit 30-degree pitch, reduced-motion reset to 2D, search/empty state/status filters, layer changes, C01A drawer opening/Escape, explicit refocus, all four viewport bounds, narrow details/actions and return-to-map scrolling. No page errors, console errors or API write attempts were observed. Axe found zero serious/critical violations with the existing MapLibre exclusions; `aria-prohibited-attr` and `color-contrast` remain incomplete/manual checks.

The unchanged historical strict screenshot test is **FAIL — 137,956 pixels differ (reported ratio 0.07)**. This is retained as an observed difference requiring owner review, not relabeled PASS. Its canvas/attribution/clock masks remain as before. `--update-snapshots=none` prevented replacement; no tolerance was weakened. Raw actual/diff/trace remain under ignored `tmp/uxp22/final-results/visual-Live-Operations-visual-baseline-live-operations-1920/`. Proposed new unmasked renders are separately named here. Final commands/exit codes, scope checks and hashes are in `verification.json`; curated logs retain provenance and label any path normalization.

Specification self-review: bounded C01/shared-shell implementation and fixture behavior meet the exercised contract; final human visual acceptance remains open. Engineering-quality self-review: actual source/diff, dedicated style owners, final build/tests and rendered output reviewed by the primary owner; no independent-review claim. The old page stylesheet remains for other workspaces, while C01 no longer depends on its accumulated overrides.


## Map motion and loading correction (2026-10-27)

The owner reported trailing markers, incomplete first-load rendering and temporary gaps during fast pans. Marker roots now leave transforms entirely to MapLibre; a received-only halo pulses on a separate pseudo-element. Verified markers remain steady, category symbols stay solid and reduced-motion removes animation.

The map now stays covered until its first idle state, including visible tiles and label placement. Redundant readiness-triggered resize and relationship-GeoJSON reloads are removed; actual geometry and relationship changes still update normally. A folded-map/pin loader replaces the three dots and stops when hidden. Two unused sprite requests are removed from the local style.

Fast pans into uncached geography still need real tile downloads. A delayed, nonblocking Loading map detail indicator makes that state explicit while preserving gestures and controls. This does not claim that arbitrary unseen areas can render without network data.

Fresh exact-source verification: **107 unit tests / 18 files, lint, standalone TypeScript, production build, four fixture browser tests and one read-only live startup test PASS**. The live gate initially caught a race missed by fixtures and now passes on the existing 35-report view. A separate hardware-backed Edge diagnostic confirms the initial settled reveal, pending-tile indicator, recovery and zero HTTP/API-write errors. These single diagnostics are not a repeated FPS benchmark. [Motion/loading receipt](./map-motion-loading.json) and [loader render](./map-loader.png) record the observations. Live captures containing personal geography remain ignored/private.

The seven curated map/viewport captures and browser measurements are refreshed from the final fixture run. Historical screenshot baseline/thresholds remain untouched; the earlier 137,956-pixel FAIL is retained as an earlier-snapshot observation, not rerun or relabeled as a passing visual gate. Owner visual acceptance remains pending. The idle owned 3001 development server was stopped to release memory; API 3000 and production review 3100 remain running. No operational data, Mobile/API source, dependencies, commits or pushes change.

## Rendered references

- [1920 × 1080](./after-1920x1080.png), [1680 × 945](./after-1680x945.png), [1440 × 900](./after-1440x900.png), [1024 × 768](./after-1024x768.png).
- [Expanded map](./focus-map-1920x1080.png), [camera-only perspective](./perspective-1920x1080.png), [narrow report details/actions](./narrow-report-details-1024x768.png).
- [Browser measurements, errors, write-attempt and accessibility record](./browser-verification.json).

## Reproduce locally

Use the installed project dependencies. Build/start Command Center locally, then run the installed Playwright CLI with `--config docs/evidence/uxp02-2/c01/playwright.review.config.ts` and `c01-convergence.spec.ts`. `RESQCITY_REVIEW_URL` can select the running local server. `RESQCITY_BROWSER_EXECUTABLE` can select an already installed browser without installation or global changes. `RESQCITY_C01_EVIDENCE_DIR` selects an explicit capture directory; otherwise Playwright's ordinary output directory is used.

The review configuration uses software WebGL for reproducible real-vector rendering. It is not GPU performance evidence. A production server is preferable to avoid unrelated development HMR timing. Never load operational credentials into the fixture or remove its write rejection.

Final runtime readback: the production review preview at `http://127.0.0.1:3100/` returns HTTP 200 and remains running. The development listener on 3001 remains present but its final HTTP request timed out at 30 seconds; use 3100 for this review. The API on 3000 is not running after the session interruption, so a newly opened live page cannot populate its queue until the existing backend is restored. The inspected queue/inspector captures and interaction checks here use isolated read-only fixtures; no fresh live backend acceptance is claimed.

**Later owner-authorized sign-in follow-up, 2026-10-27:** the existing API is restored. Oracle health and the live operations snapshot return HTTP 200 with 35 existing reports. Actual UI login as the existing local test operator succeeds (HTTP 200) in a separate visible Edge preview, with existing report 644 selected and VERIFIED. Report count remains 35 and the only automated HTTP write is login; no SOS or operational action is executed. The embedded browser's session remains separate. The private live screenshot is intentionally excluded because it contains personal geography; [safe readiness receipt](./operator-preview-readiness.json) records only the bounded observations. This supersedes the earlier API-stopped runtime observation, without relabeling fixture tests as live E2E tests.

## Uncached-area research and reveal refinement — 2026-10-27

The owner delegated the technical choice after asking about brief gaps during extreme pans, a softer initial reveal, and cool slate major roads. The current follow-up adds a one-time 420 ms blur-to-sharp fade after initial map readiness. The filter returns to `none` afterward, and reduced motion disables the animation. Motorway/trunk paint changes from warm brown to cool slate; road geometry, actual report coordinates, marker anchoring and camera behavior are preserved.

Research: the [MapLibre maintainer discussion](https://github.com/maplibre/maplibre-gl-js/discussions/6937) identifies the absence of a general neighboring-tile preload option. [Tile lifecycle documentation](https://github.com/maplibre/maplibre-gl-js/blob/main/developer-guides/life-of-a-tile.md) separates fetching, worker processing and rendering. The catalogued [maplibre-preload plugin](https://github.com/AbelVM/maplibre-preload) targets scripted camera movements and uses internal tile machinery; it is not adopted as a proven arbitrary-pan remedy. A browser HTTP cache hit alone does not establish that a tile is decoded and GPU-ready.

The offscreen-canvas prototype used five fresh, interleaved Edge contexts per variant and held new geographic requests during two nearby pans. The 64 px and 128 px buffers increased canvas pixels by approximately 25% and 52%. All variants already showed zero flat-background blocks under the diagnostic proxy, so this test did not demonstrate improved coverage. It also does not establish that buffers can never help other trajectories. Frame interval ranges overlapped; no FPS improvement is claimed. The enlarged canvas is rejected for this pass. Raw synthetic prototype screenshots, analysis and scratch harness remain local under `tmp/uxp22/buffer-prototype/`.

Five separate live, GET-only fast-drag diagnostics measured roughly 27–181 px of additional release coast after a 400 px direct drag. These observations do not support diagnosing runaway inertia as the cause, so drag physics are retained. No dependency, SDK internal hook, invisible second map, artificial geography or oversized render surface is added.

**Remaining limitation:** previously unvisited areas can briefly lack tiles while requests and processing complete. Startup waits for readiness, while subsequent tile loading remains nonblocking and indicated truthfully. This pass does not claim to eliminate arbitrary uncached-area gaps. A bounded, locally served Quezon City vector-tile package is a future option to evaluate for network independence; it is not implemented or claimed to eliminate worker/GPU latency here. Current-source verification is recorded separately in `verification.json` and `map-reveal-verification.json`.

Fresh refinement verification: **107 tests / 18 files, lint, standalone TypeScript, production build, four fixture browser scenarios and one read-only live startup check PASS**. The observed first reveal is idle, starts at `blur(6px)` for `0.42s`, then returns to `filter: none`; reduced motion disables the animation. Marker anchoring remains within the unchanged 1.5 px tolerance (observed maximum 0.2984 px). Fixture browser errors, console errors and attempted API writes are zero. The production preview and Oracle health read back HTTP 200. Desktop, Focus map and compact rendered screenshots were inspected; the four viewport captures are refreshed. The historical screenshot difference remains an earlier failed gate, not rerun or rebaselined. See [research receipt](./map-uncached-research.json), [reveal observation](./map-reveal-verification.json) and [latest fixture render](./after-1920x1080.png). Source fingerprint and curated log provenance are in `verification.json`; originals remain local. No API/Oracle write, dependency change, commit or push is performed.

## Owner acceptance checklist

- [ ] C01 composition, typography, queue density and report/action hierarchy.
- [ ] Default cartography and map size; Focus map balance.
- [ ] Camera movement and marker selection; optional perspective.
- [ ] Narrow report-detail access and independent scrolling.
- [ ] Approve C01 as the desktop baseline before a later Git checkpoint or C02 work.

Mobile source, API/Oracle/auth/realtime contracts, deep operational workflows, C02–C07 content, dependencies and frozen architecture must remain unchanged. This pass does not rerun native SOS delivery/acknowledgement or close broader accessibility, M6–M8, CP8, exactly-once notifications or dispatch-lifecycle acceptance.

## Before/after assessment

| Area | Observed before | Implemented after |
| --- | --- | --- |
| Shell | Small brand, compact unlabeled rail and blue panel chrome | Clear brand/context, named seven-workspace rail and nearly black structure |
| Queue | Raw category keys, missing severity placeholders, repeated metadata | Readable category labels, real reference, location/people/time, local search and status filters |
| Inspector | Report presented as selected incident, repeated reference/acknowledgement, empty assignment/ETA rows | Selected report with payload, actual accuracy, optional description and truthful linked operations |
| Map | Hosted style plus stacked canvas tint filters | Locally owned real vector cartography with road/land/water/building hierarchy |
| Map space | 1214.5 × 920.86 at 1920 × 1080 | 1256 × 968 normally; 1576 × 968 in Focus map |
| Narrow desktop | Inspector could disappear | 700 × 656 map first; explicit detail access, reachable actions and return-to-map scrolling |

Default map width increases 3.4%, map area 8.7%; Focus map is 29.8% wider than the measured baseline. This is a measured improvement rather than a claim that the default width doubled. The map occupies 65.4% of the entire 1920px viewport normally and 82.1% in Focus map. Queue/inspector remain useful at 280/320px normally; at 1440px they reduce to 252/288px around an 836px map.

Reference deviations are deliberate: actual reports/locations/statuses replace illustrative screenshot data; only three supported overlay toggles are shown; there is no fake geographic search, activity tab, unsupported layer or fabricated dispatch information. Existing map-category colors remain intact, even where the reference uses different colors. The source's actual geography, label availability and selected zoom determine cartography rather than reproducing drawn roads. This is not claimed as exact 1:1 parity.

Automated accessibility retains the existing MapLibre-internal exclusions. Zero serious/critical findings do not certify the cartographic canvas, all text scales, keyboard/browser combinations or manual screen-reader behavior. Axe's incomplete checks still need human review.
