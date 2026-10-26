# UXP-02.1 — M02–M04 mobile flow ready for review

State: **DEMO_READY for Expo web / OWNER_REVIEW_PENDING / NATIVE_ACCEPTANCE_PENDING**. This is a UI checkpoint, not M6–M8 release acceptance or M9 promotion.

Branch: `codex/uxp02-1-mobile-blackened-revamp`. Implementation baseline: owner-approved M01 checkpoint `3c5c1865a8e4d0e1975ced9af1deb9af6ce865fd`, created locally from the approved uncommitted corrections after `c60193e`. The Phase 2 checkpoint is the commit containing this receipt. Worktree: `C:/Users/Papa/Desktop/Knowledgebase/Projects/ResQCity-uxp02-1`.

## Implementation and fidelity

`apps/mobile/src/ResQCityScreenBackground.tsx` renders the exact approved `SOS_HOME_ATMOSPHERE` gradients and near-black base. It is mounted once below the header, remains noninteractive, and surrounds every route. There is no runtime blur or new dependency. M01 retains its 411 × 827 backdrop coordinate space and approved circular SOS bounds: x 83.703125, y 275.203125, width/height 243.59375 at the 411 × 891 viewport. M01's palette, rings, action, geometry, supporting controls and navigation styling are preserved.

M02 has a three-step indicator, left-aligned task heading, compact equal category tiles, quiet borders, a restrained selected surface and an explicit check icon. All eight original definitions/API mappings remain unchanged, including Utility Outage. Selecting still opens Details immediately, as in the existing workflow. A separate M02 Continue gate was deliberately not introduced.

M03 groups the selected category, truthful location/demo warning, coordinates/accuracy, update action, 1–99 counter and optional 250-character input. It removes the unsupported media placeholder, cyan/blue panel treatment, nested counter borders and excessive spacing. Continue uses dark cobalt `#123C72`, with no decorative shadow. The actual input handler also clamps pasted values to 250. Focus has a single blue outer border; the browser's white automatic outline is removed. The smaller-height composition reduces explanatory copy, spacing and location padding without shrinking 48 dp actions.

M04 presents the actual draft, now including previously omitted GPS accuracy. Rows use quiet separators instead of a blue container. Edit is secondary and Send SOS carries emergency red. Both actions sit outside the scrolling summary. At 360 × 740 the normal Details and Review contents fit without page scrolling; long notes, larger fonts and constrained heights retain access through scrolling instead of clipping.

`apps/mobile/src/ScreenTransition.tsx` adds one 180 ms opacity transition from 0.82 to 1 on route changes, including root tabs. There is no initial entrance, remount key, delayed input, new navigation state or animated background. Native uses the existing Animated driver; web uses its supported JS path. Reduced/unknown motion preferences skip the fade. App remains the draft/navigation/queue owner.

## Actual renders

All images are actual Expo web captures, not native screenshots or generated mockups.

| Screen | Reference viewport | Compact viewport |
|---|---|---|
| M02 | [411 × 891](m02-411x891.jpg) | [360 × 740](m02-360x740.jpg) |
| M03 | [411 × 891](m03-411x891.jpg) | [360 × 740, fitted](m03-360x740.jpg) |
| M04 | [411 × 891](m04-411x891.jpg) | [360 × 740, fitted](m04-360x740.jpg) |

Additional states: [250-character M03](m03-long-360x740.jpg), [long-note Review with fixed actions](m04-long-360x740.jpg), [offline Review](m04-offline-411x891.jpg), and [reduced-height web proxy](m03-web-height-proxy-360x440.jpg). The last image simulates less web viewport space; it does not test Android IME.

Before captures are `m02-before-411x891.jpg`, `m03-before-411x891.jpg`, `m04-before-411x891.jpg`. `m03-focus-initial-411x891.jpg` and `m03-long-360x740-initial.jpg` are rejected initial focus/spacing states, not accepted current renders. The owner's in-flight screenshot prompted the fitted M03 layout and fixed M04 footer. This was a concrete owner-requested correction after the initial batched material inspection.

Before versus after: the old category inset blue shadow and reassurance box are gone; the Details media block, excessive gaps and nested counter borders are gone; Review's blue boxed rows and in-scroll actions are replaced by a compact summary and a fixed action area. The approved M01 background is reused exactly rather than being approximated per screen. Quiet navy ambience remains visible in open areas; no gray/white haze is added. M01 before/after JPEGs differ by mean RGB channel absolute error approximately 0.046 on a 0–255 scale, with exact observed SOS geometry; this is preservation evidence, not an exact reference-parity score.

## M01–M07 consistency

| Screen | Background assessment | Content scope |
|---|---|---|
| M01 | Same near-black base and approved atmosphere; same layer height and SOS geometry | Appearance preserved; [capture](m01-after-411x891.jpg) |
| M02 | One shared gradient layer; no blue card fills or pale shadows | Revamped in this phase |
| M03 | Same gradient, quiet field surfaces, dark cobalt action | Revamped; compact layout and keyboard handling in scope |
| M04 | Same gradient behind grouped summary; integrated near-black action footer | Revamped; fitted normal layout |
| M05 | Same shared layer and shell canvas in empty and SENT-fixture states | Content/styles unchanged; [empty](m05-empty-411x891.jpg), [fixture](m05-fixture-411x891.jpg) |
| M06 | Same shared layer and shell canvas in empty and fixture states | Content/styles unchanged; [empty](m06-empty-411x891.jpg), [fixture](m06-fixture-411x891.jpg) |
| M07 | Same shared layer behind existing status surfaces | Content/styles unchanged; [synthetic fixture](m07-fixture-411x891.jpg) |

M05–M07 still contain their existing foreground colors, cards, artwork and navigation icons. Their redesign is deliberately deferred. Their shared canvas/header/navigation background integration is complete. No horizontal overflow was observed in measured routes; every measured route had exactly one background layer with pointer events disabled.

## Verification

Current commands use existing local executables; no launcher repair or installation was performed. Exact outputs are in [validation results](validation-results.json), and source/capture hashes are in [source receipt](source-receipt.json).

| Check | Actual result |
|---|---|
| `node node_modules/typescript/bin/tsc --noEmit` | PASS, exit 0 |
| `node node_modules/eslint/bin/eslint.js .` | PASS, exit 0 |
| `node node_modules/vitest/vitest.mjs run --maxWorkers=1` | PASS, 61 tests across 9 files, including current navigation/category/form/queue coverage |
| Offline Android export, one worker | PASS, 729 modules, 20 assets; `index-0149e5c152b56a051e22f6cce946fe16.hbc` |
| Existing mobile action contrast checker | PASS, 4.614:1 normal/pressed legacy emergency action |
| Phase 2 scope/contrast checker | PASS: 33 other functions and 210 other styles unchanged; App state/effects/requests/navigation logic unchanged; Home preserved except backdrop extraction; header/nav changes background only; taxonomy/transport/validation unchanged |
| New action/input contrast from actual source | White/dark cobalt 10.224:1; white/emergency 5.168:1; muted/input 6.251:1 |
| Git whitespace | PASS |
| Web flow | All eight category transitions, Back, Review/Edit draft persistence, 1/99 disabled boundaries, 250-character paste clamp, offline/online implication, fixed action visibility and scrolling exercised |
| Reduced motion | PASS on web: no opacity mutation, opacity 1; normal route transition produced intermediate values 0.82 → 1 |
| Compact normal layout | M03 scroll/client height 604/604; M04 544/544, both at 360 × 740 with scrollTop 0. Continue and Edit/Send bounds are fully visible; see [fit measurements](fit-checks.json) |
| No submission smoke | Final complete request window: two retained requests, zero POST, no truncation. Earlier broad request window was truncated and is explicitly partial |

M03's implementation has a scrollable body and separately reachable Continue footer. Android overlap handling measures residual overlap against keyboard screen coordinates, avoiding duplicate padding when the window already resizes; iOS keeps its existing KeyboardAvoidingView behavior. Focus and keyboard events expose the input/counter. Native success is not inferred from those code paths or the web height proxy.

Browser checks are in [browser-checks.json](browser-checks.json), [motion-checks.json](motion-checks.json) and [final smoke network](final-smoke-network.json). Native/emulator: `adb devices` returned no device. The earlier disk-space boot failure is historical; no emulator was started or files cleaned during this phase, consistent with the owner's web-first / later Expo Go preference. Android IME/Q4, device font scaling, TalkBack, safe areas and physical touch behavior remain **NATIVE_ACCEPTANCE_PENDING**. Android export is compile/package evidence only.

## Data and boundaries

The original browser queue key was absent. For M07/M05 populated-background inspection only, one [clearly synthetic SENT fixture](status-fixture.json) was inserted into this localhost browser's localStorage. SENT excludes retry transport. No Send, Retry or submit action was invoked. It was removed afterward; read-back confirmed the original absent key and empty Home state. No native SQLite record or server SOS was created. Connectivity and reduced-motion emulation were restored.

No API, Oracle, NestJS, n8n, Command Center or M9 source was modified. No dependency or theme framework was introduced. Original checkout and its unrelated Q4 work remain preserved. No push, merge, rebase, reset, deployment or release occurred.

## Review limits

Specification self-review: PASS for the bounded web demonstration, pending owner visual acceptance and native verification. Engineering-quality self-review: PASS at the exercised scope; no independent-review claim. The reference's fabricated map/photo controls, 500-character counter and Rescue Assist taxonomy were not copied. M02 preserves immediate selection navigation, and nested reporting screens preserve existing root-navigation behavior. These are intentional product-contract deviations from the reference composition. Exact 1:1 parity is not claimed. Stop before M05–M07 content redesign.

Product files: `apps/mobile/App.tsx`, `apps/mobile/src/ResQCityScreenBackground.tsx`, `apps/mobile/src/ScreenTransition.tsx`. Records: this existing evidence tree, `docs/evidence/uxp02-1/README.md`, `implementation/UXP-02 implementation.md`, and `state.md`.
