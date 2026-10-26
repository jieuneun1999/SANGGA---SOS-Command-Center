# M01 blackened correction pass

One owner-requested M01 correction batch on `codex/uxp02-1-mobile-blackened-revamp`, based on local `c60193e205aa0b01f1dfe6eaa9adaa3357f26c53`. Changes remain uncommitted for review. No extra worktree, dependency, global theme change, commit, push or merge.

## Before and after

| Concern | Before | Corrected result observed in Expo web |
|---|---|---|
| Background blend | Solid 106-percent circular navy layer around SOS, with a visible disc boundary | One full-Home, transparent radial blend over `#07090D`; measured layer is 411 by 827 below the header. Soft color interpolation diffuses the edge without a blur dependency or wallpaper. |
| Blue appearance | Cool blue panel edges and old bright cyan Citywide icons | Graphite panels `#0B0E13`, quiet edge `#1A2028`, muted supporting icons and a smaller secondary disclosure label. Real GPS may still use a restrained blue icon. |
| Whitish haze | Computed SOS shadow included `rgba(255,150,150,0.22)` inset plus a red outer glow | Both removed. Only `rgba(72,4,14,0.34)` dark inset remains. No white/light or outer SOS shadow. |
| Old UI traits | Boxed pink active-tab fill, brighter secondary row and blue frame edge | Transparent Home active-tab surface, red active icon/text, quieter secondary row and Home frame edge. Controls remain functional. |
| Circular SOS | Glossy soft highlight and 1.5 px rim | Matte red `#CB2030`, 1 px rim, lower-opacity rings. Diameter stays 243.6 px; tap, labels, icon and navigation are preserved. |

[Before, 411 by 891](before-411x891.jpg) and [after, 411 by 891](after-411x891.jpg) are fresh matched captures of the actual Expo application. The corrected screen reads black/graphite first, with a low-contrast navy undertone and emergency red as the focal action. This is a visual comparison, not an exact 1:1 acceptance claim.

Additional captures show [offline](after-offline-411x891.jpg) and [compact 360 by 740](after-360x740.jpg). These are browser renders, not native Android evidence. The owner's Expo Go device check remains deferred. Original captures and source receipt in the parent directory are historical to the first checkpoint and have not been overwritten.

## Files

Product edits are limited to `apps/mobile/App.tsx` and `apps/mobile/src/theme/sos-home-theme.ts`. The existing ExecPlan and evidence index are updated; this correction folder contains four JPEGs, browser observations, source/check receipt and this handoff. No functional elements were deleted.

The installed React Native types expose native radial gradients; matching parser and Android implementation files are present locally. Native receives `experimental_backgroundImage`; web receives its CSS equivalent, using one shared gradient string. This proves API availability and bundle compatibility, not native rendered fidelity. A first typecheck caught the removed `StyleSheet.absoluteFillObject` alias; explicit inset-zero positioning fixed it before final validation. No stale result is counted as passing.

## Final validation

Commands use existing local binaries, as documented in the prior checkpoint, to avoid the pnpm launcher issue. No package installation ran in this correction pass.

| Check | Observed result |
|---|---|
| `node node_modules/typescript/bin/tsc --noEmit`, apps/mobile | Exit 0. |
| `node node_modules/eslint/bin/eslint.js .`, apps/mobile | Exit 0. |
| `node node_modules/vitest/vitest.mjs run --maxWorkers=1`, apps/mobile | Exit 0, 61 tests across 9 files at 15:33:06 Asia/Manila. |
| `node node_modules/expo/bin/cli export --platform android --output-dir dist --max-workers 1`, apps/mobile | Exit 0, 727 modules, 20 assets. Final bundle `index-386c9283cd8ef1d03ac1c013316fbf9d.hbc`. |
| Existing action contrast helper | Exit 0, 4.614:1 normal and pressed. |
| Existing M01 scope/contrast checker | Exit 0. 38 unaffected functions, 223 shared styles, App state/effects/callbacks/requests and shared theme unchanged. SOS text 5.168:1; secondary text on new panel 10.611:1. |
| `git diff --check` | Exit 0. |
| Actual browser | Full-size gradient present; no horizontal overflow at 411 by 891 or 360 by 740; all measured compact targets at least 48 by 48 CSS px. SOS opens the existing eight-category screen; Back returns Home. Offline indicator updates and returns Online after restoring browser network emulation. |

[Browser observations](browser-checks.json) and [source/check receipt](source-receipt.json) bind these results to the exercised source. No SOS was sent, queue record fabricated, backend mutated, or real device setting changed.

## Stop and review

The [phone-sized preview](http://localhost:8082/) is left open online at 411 by 891. Its owned session is 1527; stop only that process/session when review ends. Metro runs in CI mode, so a later source change requires restarting it and reloading.

Specification review passes the bounded M01 styling/web scope. Engineering-quality self-review confirms the same state/callback owners, shared palette untouched and no new dependencies. Pstack Refactoring and native Impeccable guidance from this conversation were reused, with the focused-task/one-owner adaptation recorded in the ExecPlan. This is not independent review. No new visual exploration or second polishing cycle was performed.

Exact owner visual acceptance and native Android rendering remain open. M02-M07, Command Center, API, Oracle, n8n, dispatch and M9 are unchanged. Existing Q4 keyboard limitations remain outside this correction. Stop at M01.
