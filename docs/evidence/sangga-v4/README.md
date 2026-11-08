# SANGGA V4 unified implementation, owner review

**Status:** implemented for owner review, 2026-11-08 (Asia/Manila). Committed locally in three checkpoints (Mobile, Command, evidence) on `claude/sangga-v4-unified-implementation`, based on `design/sangga-command-v4-desktop-revamp` at `f95543c8c1ec5c6fcf1ca94bde90399cae0d9ddd`, which contains Citizen V4 (`2276b2a`) and the M6–M8 functional baseline (`67e538a`). Pushed to origin for tracking; no PR, merge, deployment or M9 work. See [CHECKPOINT.md](CHECKPOINT.md). Canonical lifecycle stays `M6_M8_ACTIVE_WIP_VALIDATION`.

**Scope:** visual convergence of Citizen Mobile M01–M07 and Command Center C01–C07 to the committed V4 references. No API, Oracle, Socket.IO, authentication, login, dependency, lockfile or migration change. Transport, queue, idempotency, status-truth and dispatch logic are unchanged. In the Mobile `App` component, every state hook, effect and handler (`submitReport`, `retryRecord`, `refreshQueue`, readback polling, connectivity) is untouched; the only edits there are display props (`waitingCount`, `eyebrow`, `reportsWaiting`, `onChangeCategory`), moving the header inside the existing atmosphere, and deleting two formatting helpers the old layout used.

## Comparison boards

Each board places the committed V4 render (synthetic design), the actual app before, and the actual app after side by side.

- Citizen: [`mobile/`](mobile/), 29 boards at 393 × 852, plus 360 × 740 and 411 × 891 for M01, M02, M03, M04, M06 and M07.
- Command: [`command/boards/`](command/boards/), 64 boards covering C01–C07 and their states at 1920 × 1080, 1680 × 945, 1440 × 900 and 1024 × 768. A reference column exists where V4 committed a render for that state and size.

## How the captures were made

- **Mobile.** `capture-mobile.cjs` drives a real Expo web export in installed Chrome through the citizen flow. API calls are answered in-browser with synthetic `SIM-` fixtures; the transport-state captures use real offline mode, a held request (sending) and seeded queue records. "Before" is exported from a `git archive` of the base commit so no edited source can leak in. This is web rendering, not native Android, native SQLite or a software keyboard.
- **Welcome.** Welcome shows on first launch only (owner decision 2026-11-08): a versioned flag `sangga.citizen.welcome.v1` is read synchronously before first render (expo-sqlite kv-store on native, localStorage on web), written when the citizen leaves Welcome, and any storage failure skips Welcome so it never stands between a citizen and SOS. Android back on Welcome goes to SOS home. Bump the key version to show it again after a major update. `capture-mobile.cjs` launches with fresh storage at 393, 360 and 411 wide, captures Welcome, taps Continue to SOS, reloads, and records that the flag was written, Welcome did not return and the SOS button is present (`welcomeChecks` in the capture receipt, all pass). `render-welcome.cjs` is the earlier component-only render, kept for reference.
- **Command.** `command/capture.spec.ts` runs against `next build --webpack` production servers for before (pristine `git archive`) and after, using the repository's own E2E fixtures, which reject every non-GET request. Map tiles are real OpenFreeMap tiles.
- **Boards.** `compose-comparison.cjs`.

## Tests

Raw logs are under the ignored `tmp/v4-evidence/`.

| Check | Before | After V4 |
|---|---|---|
| Mobile typecheck | pass | pass |
| Mobile unit (vitest) | 84/84 | 84/84 |
| Mobile lint | n/a | 0 errors, 0 warnings |
| Mobile contrast gate (`scripts/check-contrast.cjs`) | n/a | 22/22 pairs ≥ 4.5:1 |
| Mobile web and Android export | web pass | web pass, Android pass (775 modules) |
| Mobile flow capture (real export, fixtures) | 28 screenshots | 28 screenshots, no app page errors |
| Command typecheck, lint | pass | pass |
| Command unit (vitest) | 132/132 | 132/132 |
| Command `next build --webpack` | pass | pass |
| Command capture spec, 4 viewports | 28/28 | 28/28 |
| Command repo e2e, project `live-operations-1680` | 77 passed, 18 failed, 8 skipped | 75 passed, 20 failed, 8 skipped (before the last fixes) |

The 1680 before/after runs share one `e2e/` folder, so the baseline also ran the updated assertions. The failures that remain on V4 also fail on the untouched build, with one exception noted below:

- Axe on `/` and `/facilities`: the facility legend is `aria-hidden` until real tiles finish loading while its `<summary>` stays focusable.
- `c01:93` marker drag sample count, `c03:24` all nine rows visible without scrolling, `c04:172` and `c04:199` loading states, `c06-followup` (needs an opt-in live receipt), `sangga-login:116` intro centring, `smoke:201` "marked synthetic" text.
- Seven screenshot-baseline tests (`visual.spec`, `secondary-workspaces`); the V4 restyle intentionally changes these and their goldens were not updated.
- `c01:8` fast pans across uncached tiles: failed on the baseline in an isolated probe, passed in its full run; network dependent.

V4-only failures found and fixed: C03 badge clipping and track width, C04 status track overflow, C06 inspector fit and nested borders, C02 row-border height. Assertions updated because the V4 table deliberately changes them: Medical accent `#FF4D5E` (C02), rail 76 px (C03), Focus-map growth and the measured per-viewport map sizes (C01). After those fixes, a targeted rerun on the final committed source passed 20/20 (2 project-scoped skips): every affected C01, C02, C03, C04, C06, C07 and smoke spec. The full suite was not rerun on the other four projects.

## C01 column widths (owner decision, 2026-11-08)

The owner kept the V4 look and delegated the map share. C01 keeps the V4 materials and 12 px gutters with the pre-V4 queue and inspector widths (280/320, 252/288 at 1550 px or less, 260 with the inspector stacked at 1050 px or less) instead of the V4 table (340/380). Measured map share of the content width is 0.657 at 1920, 0.605 at 1680 and 0.579 at 1440. Before V4 it was 0.677, 0.629 and 0.608; the V4 table gave 0.584, 0.53 and 0.50. `smoke.spec.ts` is back to its original assertions, including the 0.58 floor at 1680, and passes. The queue filter bar is tightened at 1550 px or less, and a measured check found no clipped queue control at 1920, 1680, 1440, 1280 or 1024.
