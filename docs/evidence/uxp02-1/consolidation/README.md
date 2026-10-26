# UXP-02.1 — mobile consolidation and M05–M07 review

**Historical implementation record, superseded acceptance status:** on 2026-10-26 the owner approved the current M01–M07 visual presentation and accepted the observed physical integration scope. See [accepted checkpoint](../checkpoint-2026-10-26/README.md) and [actual redacted device evidence](../physical-integration/README.md). Pending statements and the checklist below describe the earlier consolidation session, not current owner approval. Historical raw source/validation receipts remain local; fresh public receipts are in the checkpoint directory. The source gallery is reproducible, synthetic SSR context, not physical evidence. No acceptance threshold was changed.

**Implemented locally; browser/native and M05–M07 owner acceptance remain pending.** This is a source-review handoff, not final visual acceptance or release readiness.

Branch: `codex/uxp02-1-mobile-blackened-revamp`. Baseline and current HEAD: `6f03d25031c5ce7ce8384f3db9b274cacbe20e07`. M01 local checkpoint: `3c5c1865a8e4d0e1975ced9af1deb9af6ce865fd`. No new commit, staging, push, merge, reset, deployment or milestone promotion was performed. The owner's current packet supersedes the previous stop-before-M05 boundary. Pre-existing dirty M03 map work is preserved.

## Review references and evidence limits

The locally generated gallery at `tmp/uxp02-1-mobile-gallery/index.html` contains 18 references: nine state variants at **411 × 891** and **360 × 740**. It is intentionally excluded from publication; use the reproduction command below.

| Screen | Variants |
| --- | --- |
| M05 | Offline pending, online pending, send error, sent |
| M06 | Empty, populated mixed history, local-store read error |
| M07 | Awaiting readback, matched verified readback |

Reproduce with `node docs/evidence/uxp02-1/consolidation/render-state-gallery.cjs` from the worktree root. The generated HTML stays in ignored `tmp/`; its source/hash is recorded in `source-receipt.json`. The generator renders the actual current screen components through the installed React Native Web and ReactDOM server renderer, using their real styles and icon fonts. It does not mount App or run effects. SDK boundaries are inert; records are explicitly synthetic. Controls are static and nonfunctional. Normal text scale and zero safe-area insets are assumed. It is not a browser screenshot, interactive test, native render, map verification or proof of no clipping. The artifact has not been visually inspected in a browser during this pass. An app-panel request to open it returned `queued`, not observed-open success.

The actual Expo preview remains at `http://localhost:8082/`. Its HTML and generated development bundle return HTTP 200 and the bundle includes the new transmission component. HTTP availability is not rendered visual verification. CI-mode Metro was restarted after adding extracted component files to repair a stale file index; the old server had temporarily failed to resolve `MobilePrimitives`. Current ownership/session and final source hashes are in the receipt.

Fresh screenshots are unavailable: the supplied CUA browser inventory reports `Local browser use is disabled in Work settings`. Existing Phase 2 screenshots are historical and intentionally not relabeled as current. No terminal browser, hidden CDP, browser settings database, authentication or policy workaround was used. The owner authorized enabling access; no supported CLI toggle was found. Official settings instructions and an explicitly qualified Windows restart workaround were provided in chat.

## Shared design-system inventory

| Owner | Responsibility |
| --- | --- |
| `apps/mobile/src/theme/resqcity-theme.ts` | Canonical accepted `RC_MATERIAL`, exact `RC_ATMOSPHERE`, semantic role aliases, typography including action text, spacing, radii and 48 dp target floor |
| `apps/mobile/src/theme/sos-home-theme.ts` | Compatibility re-export only; no separate palette or atmosphere definitions |
| `apps/mobile/src/ResQCityScreenBackground.tsx` | Single noninteractive atmospheric composition around all mobile routes; efficient existing native/web gradient APIs |
| `apps/mobile/src/MobilePrimitives.tsx` | `MobileButton` ordinary/emergency/quiet/link variants, `MobileSurface`, `StatusTag`, pressed/disabled/busy semantics |
| `apps/mobile/App.tsx` | Existing contextual header, ReportStep, form and counter owners, stable BottomNav, bounded M05–M07 screen composition |
| `apps/mobile/src/ScreenTransition.tsx` | Existing reduced-motion-aware navigation fade, unchanged |

The accepted Home material values and three atmospheric gradient strings are exactly preserved. Existing role aliases now resolve to those accepted values instead of an older saturated-blue palette. M03/M04 action geometry and resting colors are unchanged after extraction. The only deliberate action interaction adjustment is higher shared pressed opacity, required by measured contrast; the Home circular SOS is not migrated or changed. Legacy raster transmission rings, bright ring/core treatment, glossy action shadows, duplicated button implementations and unreachable non-SENT detail content were removed at their owners. Existing unreferenced source assets remain archived rather than deleted.

All root tabs use **SOS/home, Progress/clock, Reports/document** with a selected red icon/label and quiet inactive states. Selected/disabled accessibility states accompany color. The master reference's **cloud belongs to offline/transmission status**; it is implemented there with a semantic badge and restrained native orbits, not substituted for the Progress navigation clock. Cloud pulsing occurs only during an active operation, respects reduced motion and app focus, and conveys no transfer percentage.

### Owner screenshot-directed button polish

The owner supplied [M05's wrapped half-width buttons](owner-before-m05-buttons.png) and [M06's heavy standalone Return Home](owner-before-m06-return.png) during execution. These are real before-state evidence supplied by the owner, not new captures from the agent. Read the complete installed Impeccable `reference/polish.md` for this correction, preserving the established identity and behavior. Classified the half-width footer as a local responsive/hierarchy defect, and repeated card-like utility actions as design-system drift. New Report now occupies a full-width quiet action below the transmission action. Return Home uses an icon-free, borderless, secondary text treatment with a 48 dp target across M05–M07. In Reports, that utility moves to the lower content edge instead of appearing as another list card. Progress/Status's top Home control now uses the reference's back arrow with a truthful Return Home accessibility label. All callbacks are retained. The repeated "Saved locally / Saved locally" row now reads "Report / Saved locally". Resting M01–M04 controls and circular SOS are unaffected.

The gallery was regenerated from the corrected source. Fresh after screenshots, real text wrapping/placement and native behavior still require browser/device inspection. The owner-provided before images do not establish the after result or clear the runtime gate.

## M01–M07 status and background assessment

| Screen | Current source | Acceptance |
| --- | --- | --- |
| M01 SOS Home | Accepted content, callbacks, SOS geometry and HOME material/atmosphere preserved; common navigation retained | Owner direction approved; fresh common-system visual regression and native pending |
| M02 Category | Same eight definitions, mappings, selection and geometry | Owner direction approved; fresh rendered regression pending |
| M03 Details | Same map/component/asset, location updates, counter, 250-character field, fixed Continue and keyboard handling | Owner direction approved; map rendering/fit and native Q4 pending |
| M04 Review | Same payload, Edit/Send ownership, fitted action footer and geometry | Owner direction approved; fresh rendered regression pending |
| M05 Transmission | Cloud/status hierarchy; local-save, connection, retry and sent-to-operations presentation; no lifecycle timeline | Implemented; source-rendered variants available; owner visual acceptance pending |
| M06 Saved Reports | Shared row surfaces/tags, saved timestamp/reference, loading/read-error/empty states; valid individual and bulk retry | Implemented; source-rendered variants available; owner visual acceptance pending |
| M07 Detail/Status | One SENT Result/Status surface; matched identity/readback, payload, confirmed Received/Verified and awaiting future stages | Implemented; source-rendered variants available; owner visual acceptance pending |

The root background surrounds every existing mobile route once, remains noninteractive, and uses the exact accepted gradient tokens. Headers/nav use the same near-black material. M05–M07 no longer own a competing page backdrop. This is verified at source/token level; fresh side-by-side browser and Android background consistency remains unobserved. No exact 1:1 screenshot parity is claimed.

Material deviations from the generated master are deliberate: dark-cobalt ordinary actions follow the newer owner-approved baseline; the cloud uses restrained native vectors instead of a glossy illustration; real taxonomy retains Utility Outage; Details retains 250 characters and the working read-only geographic snapshot without invented photo upload, address adjustment or live tracking. No unsupported auto-send toggle, transfer percentage or dispatch confirmation is copied from the reference. Nested reporting-step navigation follows the frozen structure rather than generated image inconsistencies.

M07's payload comes from the selected saved record. Foreign readback cannot identify or verify it. Missing GPS accuracy is explicit. A reported timestamp is not substituted for an unavailable received timestamp. A successful-check time appears only with matched readback. PENDING/ERROR records still render M05 through ResultScreen, SENT renders M07 there, and the explicit status route reuses M07. Existing successful submission still lands on Progress with View Report Status; this existing navigation contract is unchanged.

## M03 map preservation findings

`LocationMapPreview.tsx`, `location-map.ts`, its test and the bundled PNG match all four preflight SHA-256 values in `map-baseline-hashes.json`. The accepted Details function is unchanged apart from the shared button's name. The eight map tests pass: projected demo-coordinate centering, geographic image shift and invalid/uncovered coordinate/dimension fallback. No geocoding, live routing, map gestures, responder tracking, location disclosure or new request is added. Existing demo labeling, read-only behavior, coverage limits, loading/image-failure handling and Update callback are preserved.

At this historical consolidation pass, on-layout centering, image visibility, overlap and compact fit were **NOT VERIFIED**. The later physical test observed usable Details/keyboard and truthful outside-coverage fallback; it did not establish physical in-coverage imagery. Coverage remains limited to the bundled public demo area.

## Automated validation

| Gate | Actual result |
| --- | --- |
| Baseline Vitest | PASS — 69 tests / 10 files before this consolidation |
| Final mobile Vitest | PASS — 78 tests / 11 files |
| TypeScript | PASS — `node node_modules/typescript/bin/tsc --noEmit` |
| ESLint | PASS — `node node_modules/eslint/bin/eslint.js .`, no remaining warnings/errors |
| Android export | PASS — 732 modules / 20 assets; final artifact in receipt |
| Web export | PASS — 413 modules / 20 assets; final artifact in receipt |
| Existing contrast entrypoint | PASS — migrated to actual shared component owner; threshold remains 4.5:1 |
| Contrast states | Ordinary 10.224:1 normal / at least 8.519:1 pressed; emergency 5.168:1 normal / at least 4.795:1 pressed; metadata 5.973:1 on raised surface |
| Preservation checker | PASS — accepted screen functions, App state/queue/navigation behavior, exact material/atmosphere and all map hashes |
| Whitespace / scope review | PASS — final `git diff --check`; no API/web/Oracle/M9/package/lockfile changes |
| Source-rendered references | Generated successfully — 18 static references, not visually accepted |
| Expo HTTP smoke | PASS — root and current development bundle HTTP 200 |
| Native runtime | NOT RUN — `adb devices` lists no connected device |
| Browser rendered QA | BLOCKED — local browser tool setting/session error |

Run mobile commands from `apps/mobile`, using existing local dependencies. Exports use `CI=1`, `EXPO_OFFLINE=1`, `NODE_OPTIONS=--max-old-space-size=768`, `--max-workers 1`, with output under ignored `dist/android` and `dist/web`. No dependency reinstall or destructive cleanup occurred. Current preservation check: `node docs/evidence/uxp02-1/consolidation/check-preservation.cjs`. Contrast: `node docs/evidence/uxp02/check-mobile-action-contrast.cjs`. Its prior implementation parsed deleted legacy button styles; it now forwards to `apps/mobile/scripts/check-contrast.cjs`, which evaluates actual shared style/token expressions and checks both resting and opacity-composited pressed states. Historical phase-specific scope scripts retain their original boundaries; they are not current acceptance gates.

The existing header test expecting an unassociated observed reference was deliberately corrected to require a neutral title when no selected-record identity matches. New presentation tests reject foreign verification/check times and retain all future stages as awaiting. This is an explicit product-truth correction, not a regenerated visual baseline. One nonfatal React Native Web `pointerEvents` deprecation remains visible in SSR/development logs; the existing background remains noninteractive.

## Offline, retry and workflow evidence

The existing coordinator tests pass for save-PENDING-before-transport ordering, retriable failure retaining the saved record and retry metadata, non-retriable ERROR retention, recovery/retry after restart using the original client ID, and duplicate submissions retaining an idempotency key. History/status tests preserve newest-record selection and actual backend state mapping. Category and validation tests retain all eight category mappings and current payload validation. Transition tests cover Details → Review and every system Back destination.

Nine new component presentation tests use host doubles and static ReactDOM rendering. They verify disabled retry during offline/unknown connectivity or an active attempt, status action only with a server-backed SENT record, loading/error distinct from empty history, Retry All only with multiple retryable records, no SENT retry, PENDING/ERROR using transmission, matched-only lifecycle/check time, truthful missing accuracy/time, four future-awaiting stages, and stable tab icons plus selected/blocked semantics.

These are deterministic isolated checks. No real SOS, production record, browser queue seed, backend POST, acknowledgement, transport retry or Oracle write was performed. Live SQLite persistence, actual reconnect, server readback, native Back/gestures, keyboard/scroll, font scaling, TalkBack and reduced-motion runtime are not newly proven by these tests. The previous Q4 native experiment remains unaccepted and untouched in the original checkout.

## Changed files

Product changes this pass:

- `apps/mobile/App.tsx`
- `apps/mobile/src/MobilePrimitives.tsx`
- `apps/mobile/src/ResQCityScreenBackground.tsx`
- `apps/mobile/src/theme/resqcity-theme.ts`
- `apps/mobile/src/theme/sos-home-theme.ts`

Verification changes:

- `apps/mobile/src/mobile-flow-presentation.test.tsx`
- `apps/mobile/src/react-dom-server.d.ts` — narrow types for the existing installed server-render API
- `apps/mobile/src/status-announcements.test.ts` — intentional identity-boundary expectation
- `apps/mobile/scripts/check-contrast.cjs`
- `docs/evidence/uxp02/check-mobile-action-contrast.cjs`
- This evidence directory's preservation checker, baseline/hash records, renderer and source/validation receipt

Existing records updated: `state.md`, `implementation/UXP-02 implementation.md`, `docs/design/README.md`, `docs/evidence/uxp02-1/README.md`. The already-dirty map source/PNG/tests/evidence and `REFERENCE_ASSETS.md` changes predate this pass and remain preserved; do not mistake them for unrelated files to discard.

## Owner-acceptance checklist and open gates

- [ ] Inspect actual current M01–M07 in Expo web at both phone sizes; capture fresh screenshots and compare accepted M01–M04, cloud, nav, material and clipping.
- [ ] Inspect M03 map after layout/image loading, unavailable/out-of-coverage states and retained location Update.
- [ ] Confirm M05–M07 visual acceptance for the meaningful state variants in the source-rendered gallery.
- [ ] Exercise isolated offline/save/error/retry/reconnect/server-readback behavior in a controlled runtime without real SOS records.
- [ ] Verify native system Back, safe areas, keyboard-open long Details input and visible Continue; Q4 remains `NATIVE_ACCEPTANCE_PENDING`.
- [ ] Verify larger text, touch targets, TalkBack, contrast in actual rendering, reduced motion and app background/resume.
- [ ] Review complete dirty diff, then explicitly authorize a bounded local Git checkpoint if accepted. No commit/push is automatic.

Specification self-review: structural and deterministic product checks PASS; current visual/runtime/native acceptance remains blocked/pending. Engineering-quality self-review: PASS at source/test scope; no independent reviewer or owner acceptance claim. Project lifecycle remains `M6_M8_ACTIVE_WIP_VALIDATION`. Command Center, NestJS, API contracts, Oracle, n8n, dispatch behavior and M9 remain unchanged.
