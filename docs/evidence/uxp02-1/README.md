# UXP-02.1 mobile review checkpoints

Latest: [2026-10-26 accepted mobile checkpoint](checkpoint-2026-10-26/README.md), with owner-approved M01–M07, SDK 58, fresh validation and a scoped development-branch publication. [Actual physical integration evidence](physical-integration/README.md) is curated/redacted and distinguished from historical source-rendered references. Future dispatch stages and broader acceptance remain open. The historical records below do not supersede this acceptance.

Preserved baseline: [M03 read-only map preview](m03-map/README.md), [consolidation history](consolidation/README.md) and [Phase 2](phase2/README.md). Phase 2 screenshots predate the map addition and M05–M07 work. M01 checkpoint `3c5c186` remains in history. Earlier pending-native statements below are historical, with only the specifically observed physical gates superseded.

The earlier receipts and scope checks retain their historical scope and dates. Use the consolidation preservation checker for current source; older M01/Phase 2/map-only checkers intentionally exclude later authorized work.

Current owner-directed image assessment and Citywide removal are recorded in [M01 image fidelity follow-up](m01-fidelity/README.md). Prior correction receipts below remain historical.

Latest owner-requested styling correction is recorded in [M01 correction](m01-correction/README.md). The original receipt below belongs to checkpoint `c60193e`; its screenshots and hashes are preserved.

M01 SOS Home is ready for owner review in the Expo web preview. Android validation through the owner's Expo Go is pending, as requested after the emulator disk-space failure. This is a local web demonstration, not native acceptance or release readiness. Stop before M02.

## Source and reference

Branch `codex/uxp02-1-mobile-blackened-revamp` starts from verified remote implementation head `0e84eddf3e633979b59c5c37e7196ad00b408044`. The local checkpoint is the commit containing this receipt; inspect `git log -1` on that branch. The worktree is `C:/Users/Papa/Desktop/Knowledgebase/Projects/ResQCity-uxp02-1`. Original checkout, Q4 and visual experiments remain intact.

[Full approved reference](../../design/references/citizen-mobile-blackened-v1.png) is a byte-identical owner attachment. [M01 crop](../../design/references/citizen-mobile-blackened-m01-crop.png) isolates the first phone without repainting it. Provenance and SHA-256 are in the [manifest](../../design/REFERENCE_ASSETS.md) and [source receipt](source-receipt.json).

## Implemented result

The React Native implementation replaces the raster hero with native circle, phone icon, SOS text, restrained rims and press feedback. Near-black canvas and Home-only semantic tokens replace the older blue appearance. Location and Network have compact panels. Queue, quiet feedback, saved-report entry and collapsible citywide counts remain functional. Duplicate GPS/readiness/location blocks and obsolete Home styles were removed. An observed missing checked state on the web switch was fixed with explicit `aria-checked`, then retested on/off.

Modified product files are `apps/mobile/App.tsx` and `apps/mobile/src/theme/sos-home-theme.ts`. Other changes are the existing ExecPlan, canonical state, reference manifest/assets and this evidence directory. No new dependency or theme framework was added.

## Inspect the actual web renders

[Live phone preview](http://localhost:8082/) remains open at 411 by 891. Owned Expo session is `67251`; stop that session only when the review is finished. Metro runs in CI mode; a source change requires restarting that owned process and reloading the page. The temporary baseline server on 8083 was stopped.

| Capture | Source and conditions |
|---|---|
| [Before, 411 by 891](m01-before-web-411x891.jpg) | Fresh preserved original checkout render. Its Home equals the implementation baseline; the unrelated Q4 dirty expression is recorded in source-receipt.json. |
| [After, 411 by 891](m01-web-411x891.jpg) | Updated source, browser online, GPS unavailable and truthfully labeled, empty browser queue. |
| [Offline](m01-web-offline-411x891.jpg) | Browser network emulation only; Offline and auto-retry text observed, then restored online. |
| [Compact, 360 by 740](m01-web-360x740.jpg) | No horizontal overflow; 48 px minimum interactive bounds measured. |
| [SOS opens Category](m01-web-sos-opens-category.jpg) | Existing eight categories, no category selection or submission. M02 is unchanged. |

These are browser screenshots from the actual Expo application. None is Android/emulator evidence. Browser storage is separate from native SQLite. No queued report was fabricated, submitted, retried or deleted.

## Verification on final source

The repository pnpm launcher did not dispatch the first filtered command reliably and began a workspace install check; it was stopped. Final checks invoked the existing local binaries directly, equivalent to the package scripts. No package installation was needed. The unsupported `--manage-package-manager-versions=false` attempt was not a passed check.

| Check | Actual result |
|---|---|
| `node node_modules/typescript/bin/tsc --noEmit` in apps/mobile | Exit 0. |
| `node node_modules/eslint/bin/eslint.js .` in apps/mobile | Exit 0. |
| `node node_modules/vitest/vitest.mjs run --maxWorkers=1` in apps/mobile | Exit 0, 61 tests in 9 files. Final run at 15:14:27 Asia/Manila. |
| `node node_modules/expo/bin/cli export --platform android --output-dir dist --max-workers 1` in apps/mobile | Exit 0, 727 modules, 20 assets. Final bundle `index-10332372249539aa5ca3d6904fac961a.hbc`. Export only, not a device launch. |
| `node docs/evidence/uxp02/check-mobile-action-contrast.cjs` | Exit 0, existing shared emergency action 4.614:1 normal and pressed. |
| `node docs/evidence/uxp02-1/check-m01-scope.cjs` | Exit 0. 38 unaffected functions, 223 shared styles, App state/effects/request/navigation logic and shared theme unchanged. Home raster removed. |
| Home token contrast | Text/canvas 18.578:1, secondary/surface 10.473:1, warning/surface 8.438:1, success/surface 7.888:1, SOS text 5.175:1, active navigation 5.924:1. Token checks, not full native accessibility certification. |
| `git diff --check` | Exit 0. |

In the running browser, SOS opened Category and Back returned Home. Progress and Reports opened existing empty states. The saved-report header opened Reports. Quiet feedback toggled visually and exposed `aria-checked=true`, then returned off. Citywide disclosure showed the actual unavailable state, then collapsed. Offline changed the network presentation and was restored. The bounded request observation during navigation contained one Metro HEAD and no POST. Initial startup requests were outside that observation; unchanged App effects still perform the existing public snapshot read. No claim that Home performs zero requests is made.

[Interaction evidence](web-interactions.json) retains observed UI and bounds. Existing shadow/pointerEvents deprecation warnings and a deliberate Metro restart disconnect warning were observed. No clean-console claim is made.

## Acceptance and limits

Structural fidelity passes at source and web-navigation level. Product fidelity passes the preserved behavior checks; real queue and Android interaction remain device gates. Visual fidelity follows the near-black reference with owner approval pending. One visual correction batch adjusted SOS scale/placement and compacted the demo-location warning. A separate observed switch accessibility defect was repaired and verified. No endless polish loop was run.

The SOS diameter is 243.6 px at 411 px viewport width, about 59 percent, close to the reference proportion. Its center is approximately 388 px vertically at 891 px height. Exact one-to-one acceptance is not claimed. Material differences retain the real shield mark, tap-to-report copy, unavailable GPS warning, and extra compact queue/quiet/citywide controls. The red surface is deliberately less glossy under the governing direction. Native system bars, safe areas, font scaling, TalkBack, physical-phone rendering and reduced-motion behavior remain unverified. Home introduces no perpetual motion.

The existing Q4 Android keyboard failure is preserved outside this branch's source and is not fixed or accepted here. No M02-M07 visual redesign, Command Center, API, Oracle, n8n, dispatch, M9 promotion, push, merge, PR, deployment or release occurred.

## Method and review

The existing ExecPlan records the actual Manual, Workflow, Model Routing and Craft sections loaded, Pstack 1.16.0 Refactoring playbook and Impeccable 4.6.0 native guidance. Model the Domain kept App as the sole state owner. Laziness Protocol replaced the redundant Home blocks without another framework. Prove It Works required actual web interactions and captures. Type System Discipline kept typed existing callbacks and snapshots.

Method is owner-run design review only; detector not applicable to native source. Independent review was not run under the one-owner scope. Impeccable's unavailable engine was not downloaded. Approved visual authority replaced open-ended direction exploration. Specification review passes the bounded source/web scope, with native acceptance pending. Engineering-quality review finds a coherent Home-only palette, unchanged outside functions/styles and no additional dependency; this is self-review, not independent review.

Automatic approval review blocked terminal-based Playwright capture without a detailed reason. The provided in-app browser controls completed capture and interaction verification. This did not block the final browser evidence.

Next action is owner visual review of the open 411 by 891 preview. Android testing through Expo Go comes later. Do not proceed to M02 until the owner accepts M01 and authorizes continuation.
