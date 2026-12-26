# SANGGA login and workspace motion refinement

2026-10-27. Local, uncommitted owner-review checkpoint on `codex/uxp02-2-command-center-blackened`, based on `ac1a3f829616b6c6f802ba054214f4766c1c7900`. Canonical lifecycle remains `M6_M8_ACTIVE_WIP_VALIDATION`. This is not a release or independent visual acceptance.

## Result

The login message has one divider, a more compact description and a smaller Filipino closing statement. The description now reads “Review emergency reports and coordinate authorized response operations.” Existing meaning and authorized-operator scope are preserved. The form, current SANGGA artwork and approved palette remain.

The navy atmosphere uses one static-gradient pseudo-element moving slowly via transform, with a 32-second alternating cycle. Text and form surfaces have no runtime blur. A pause/resume control, hidden-document pause and reduced-motion behavior apply. The color stays behind the interface; it does not travel across text or controls.

Every document reload can replay the introduction. Signed-in refresh preserves the current route/session and moves the centered identity toward its actual header bounds. A document-local presentation marker prevents replay on sign-out/reopen; no sessionStorage intro suppression remains. Reduced motion and compact viewports bypass spatial choreography. Enter, Escape, Tab, pointer, resize and preference changes can skip. The progress line represents brand introduction timing, never API or Oracle progress.

Workspace links use the installed Next Link `onNavigate` API, a 120 ms exit and 220 ms entrance. Header/rail remain fixed. Rapid choices cancel obsolete animation requests, and browser Back receives an entrance. Reduced motion navigates immediately. Current content remains partly visible while waiting, with a bounded opacity recovery if routing stalls. The existing map's camera, tile system and readiness presentation are unchanged. A small Next `loading.tsx` supplies a genuine Suspense fallback; it is not artificially shown on cached routes. Existing snapshot loading is tested with a held request.

## Review method and rationale

Impeccable Animate/Polish/Craft Floor and Pstack Feature guided this bounded pass. Review is **DEGRADED: single-context (controlling one-owner packet)**, not an independent dual-agent critique. The owner supplied the target and authorized the refinements, so no preference question was needed. Before detector output, the rendered assessment identified duplicate rules, the oversized closing statement, excessive separation and a three-line redundant description. One focused correction shortened that description and prevented long intro replay on sign-out. Questions skipped because the requested direction was explicit.

The implementation follows [web.dev's animation guidance](https://web.dev/articles/animations-guide) on transform/opacity and avoiding unnecessary layout/paint or blanket layer promotion. Local installed Next Link/loading documentation was also read. No dependency, experimental ViewTransition flag, full-map snapshot or gradient-stop animation was added. This architecture is not a measured FPS guarantee.

## Evidence and validation

`verification.json` records the actual results and hashes of the exercised final source. The initial combined run passed 25 applicable browser checks with five configured-project skips. Final-source results are recorded separately after the focused correction.

All new browser captures and recordings use the actual production Next app with isolated synthetic fixtures. No live credentials, backend login or operational write was performed. External map tiles are real read-only geographic resources. These are desktop Edge captures, not physical Android evidence. Controlled animation frames are labeled as samples; normal-playback videos are separate.

- `before-login-1920x1080.png` is an untouched copy of the preceding login-landing checkpoint.
- `settled-1920x1080.png`, `settled-1680x945.png`, `settled-1440x900.png`, `settled-390x844.png` and `narrow-form.png` show final responsive rendering.
- `intro-centered.png`, `intro-progress-full.png`, `intro-moving.png` and `intro-final.png` are controlled introduction samples.
- `login-normal-playback.webm` and `workspace-normal-playback.webm` show ordinary playback.
- `atmosphere-sampled-0ms.png` and `atmosphere-sampled-32000ms.png` show controlled atmosphere endpoints, not two naturally elapsed photographs.
- `actual-snapshot-loading.png` shows a real held fixture request and its existing queue skeleton.
- `motion.json`, `atmosphere.json`, `restored-session.json`, `workspace-transitions.json` and `layout-accessibility.json` contain observed browser receipts.

Use the existing Playwright review config at `../c01/playwright.review.config.ts` with `sangga-login.spec.ts`, `workspace-motion.spec.ts`, `c01-convergence.spec.ts`, `c02-convergence.spec.ts` and `smoke.spec.ts`. Set `RESQCITY_BROWSER_EXECUTABLE` to the local Edge executable and `RESQCITY_LOGIN_EVIDENCE_DIR` to a new evidence directory. Keep historical evidence untouched. Supported app checks are Vitest excluding E2E with one worker, ESLint, TypeScript `--noEmit` and Next production build `--webpack`.

## Boundaries and remaining acceptance

Owner visual/motion approval remains pending. The current SVG is still the explicitly documented reconstruction, not an original production logo. No exact 1:1 artwork or hardware FPS guarantee is claimed. Broader accessibility and other browsers/devices remain open. The five viewport/project-specific skips are not passes. Historical C01 visual-golden differences are not resolved by this suite; no baseline or threshold was changed. Cached routes may never show the new Suspense skeleton, which is intentional.

Mobile, backend/API/Oracle contracts, stored data, dispatch actions, dependencies, C01 cartography and C02 material CSS remain preserved. Technical ResQCity identifiers are retained. No commit, push, merge, deployment or milestone promotion occurred. The local preview remains available at `http://127.0.0.1:3100/`.
