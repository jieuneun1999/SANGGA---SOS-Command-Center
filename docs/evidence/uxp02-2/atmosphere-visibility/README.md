# Login atmosphere visibility correction

2026-10-27. Owner-requested refinement of the current SANGGA login. Local and uncommitted on `codex/uxp02-2-command-center-blackened`. Canonical lifecycle remains `M6_M8_ACTIVE_WIP_VALIDATION`.

The preceding motion-polish implementation kept the atmosphere near the corners and moved it only slightly. The owner requested visible movement through more of the screen, including the center. This correction changes only the login background composition/path and its existing duration expectation. Typography, form, logo, introduction, authentication, workspace transitions, dashboard and Mobile are preserved.

## Change

- Preserve the exact three existing navy colors and alpha values.
- Move the primary diffused bloom inward and broaden its falloff, so navy passes behind the center instead of staying outside the content.
- Increase horizontal transform travel from 4% to 24% of the atmosphere layer and vertical travel from 2.8% to 15%.
- Reduce each directional sweep from 32 seconds to 16 seconds, with a smooth alternating return.
- Keep the moving layer's edges outside the viewport. Text and form stay stationary and unfiltered.
- Retain manual pause/resume, hidden-document suspension and reduced-motion behavior.

No new dependency, runtime blur, animated gradient stops, operational write or Git publication. This is a visibility adjustment, not a measured FPS improvement or a new design direction. Existing motion-polish evidence is historical and untouched.

## Evidence

The final verification receipt records actual results and final source hashes. Browser captures use the real production Next application with isolated synthetic fixtures, no real credentials and no API writes.

`atmosphere-normal-playback.webm` shows ordinary elapsed playback. The three `atmosphere-sampled-*ms.png` images are separately controlled animation samples at 0, 8000 and 16000 ms. `samples.json` records their actual computed transforms. `compact-atmosphere.png` shows compact rendering. Login screenshots and accessibility/pause receipts come from the existing targeted Playwright tests.

The seven targeted checks cover the five SANGGA login tests, restored-session reload and navy-atmosphere behavior using the existing C01 Playwright review config. Production build including TypeScript and all seven final browser checks pass. Axe reports zero violations in the four-size login check. The prior full 111-unit/25-browser checkpoint is historical; a full unchanged-workspace suite is not repeated for this CSS-only correction. No test baseline or threshold is regenerated. Owner visual approval of the stronger movement remains pending.

The initial browser run passed five checks and failed two. One reported `ENOSPC` while closing its context, with only approximately 90 MB free on C:. The other observed the intro after it had already finished because the driver waited for full page load. The corrected driver observes DOM readiness; the bounded retry turns off trace capture through the CLI without changing any assertion or visual threshold. All seven then pass. Original failure artifacts remain local. The owner was asked to free space; no automatic cleanup occurred. Lint status is recorded separately in `verification.json`; the interrupted initial parallel lint run is not a pass.

Final scoped lint passes for both affected test files. Ordinary playback capture and all three controlled-position samples completed successfully; their actual transforms differ. Actual desktop/compact rendering and endpoint captures were inspected in one bounded review. The preview remains running for owner review. Everything stays local and uncommitted.
