# SANGGA default entry and shared branding

2026-10-27. Owner follow-up to the first login review. Local work on `codex/uxp02-2-command-center-blackened`; no commit, push, merge or deployment.

The latest request intentionally supersedes the earlier optional-login entry. Signed-out Command Center routes now show the SANGGA sign-in landing surface directly. Existing signed-in sessions restore their current workspace, and sign-out returns to this landing. This is a frontend presentation/access-policy change; API authentication, RBAC, public read-model endpoints, payloads and Oracle contracts are unchanged. No `/login` route or invented backend protection is introduced.

The existing SANGGA lockup now appears in the authenticated header. The old red shield/ResQCity header identity and Operator access button are removed. Browser metadata, accessible application copy and favicon use SANGGA. Technical package names, stored-session keys and persisted report descriptions remain intact so existing sessions/data are not broken by a visual rebrand. The owner requested reuse of the current lockup; its original reconstruction provenance remains in `public/brand/SOURCE.md`, with no new exact-original-artwork claim.

The intro lasts approximately 2.63 seconds. One sharp logo reveals centrally over 450 ms, remains centered while a restrained two-pixel line fills, then moves to its actual final bounds over 800 ms. Copy/form reveals overlap arrival. The line reaches full before movement and fades away; it is decorative introduction progress, not a fabricated connection/Oracle percentage. The background remains static. There is no heavy animation dependency, large blur or recurring glow. Enter, Tab, Escape, pointer interaction and Skip introduction bypass; reduced motion/narrow screens show the settled form immediately. Escape cannot expose a signed-out dashboard. The optional reauthentication overlay retains its close semantics for an already signed-in session.

Session restoration has an explicit readiness signal, preserving the existing session retrieval mechanism. An unhydrated/returning user is not mistaken for a fresh signed-out user, and an authenticated reload must not briefly mount login or replay its intro. Workspace content/navigation are unmounted while signed out. App/backend authorization semantics have not been replaced by a client-side gate.

## Review artifacts

Actual Edge captures and receipts are stored beside this file after the checks complete:

- `settled-1920x1080.png`, `settled-1680x945.png`, `settled-1440x900.png` and narrow form captures.
- `intro-centered.png`, `intro-progress-full.png`, `intro-moving.png`, `intro-final.png`.
- `intro-recording.webm` records ordinary playback, not a generated motion mockup.
- `dashboard-live-1920x1080.png` and `dashboard-overview-1920x1080.png` show the shared SANGGA header using isolated synthetic data.
- `motion.json`, `authentication.json`, `layout-accessibility.json` and `verification.json` bind behavior and source to observed checks.

Frame samples use the actual browser animation timeline. Screenshots/test data are isolated fixtures, not native or fresh live-operator/Oracle evidence. No real credentials or operational writes are used. Historical login screenshots and receipts remain in `../login`; they are not overwritten to claim the old default-entry behavior is current.

The primary source owners are `components/app-shell.tsx`, `components/operations-provider.tsx`, `components/operator-login-dialog.tsx`, its scoped stylesheet, `components/top-status-bar.tsx`, the shell's brand-only CSS, metadata/copy and the shared brand SVGs. `lib/map-config.ts` changes its style name only; cartography, camera and tile behavior are preserved. Applicable E2E expectations now check automatic landing/sign-out rather than an obsolete access button. The copy regression requires SANGGA and rejects ResQCity in the application identity. Canonical dashboard background layers, Mobile, API/Oracle, package manifests and lockfile are unchanged in this follow-up.

Owner review remains required for the longer choreography, loading-line appearance and dashboard lockup scale. No exact raster parity, FPS guarantee, broad manual accessibility certification or production release is claimed. Canonical lifecycle stays `M6_M8_ACTIVE_WIP_VALIDATION`.

## Actual verification results

111 unit tests across 19 files PASS. Full ESLint PASS, standalone TypeScript PASS and production webpack build PASS. The combined Edge run passes 21 tests with five configured-project skips; this includes all five SANGGA tests, four C01 map checks, four C02 checks, seven route smokes and strict C01 geometry. Landing Axe violations are zero. No screenshot baselines, tolerances or lint rules were weakened. `git diff --check` passes; the index is empty.

Rendered review confirms a centered sharp lockup with a quiet full line, a continuous move into the left column, the final usable form and the shared SANGGA header on Live Operations/Overview. A browser observer confirms that authenticated reload does not mount the login landing. Root/deep-link entry, masked/show password, required fields, 401/403/loading/success, stored session, sign-out, Escape/keyboard/pointer/skip/preference/resize and narrow behavior pass through isolated fixtures. The recording is ordinary captured playback, not an FPS measurement.

The manifest binds 18 source/record inputs and 21 evidence files. Seven protected material/client/dependency inputs match previous receipts exactly; unchanged dashboard CSS comes from the respective C01/C02 source receipts, not from a missing entry in the wrong receipt. The only provider addition is session-restoration readiness. No fresh live credential, API/Oracle write, dependency update, Mobile change, Git staging or publication occurred. Preview and SVG icon each return HTTP 200 on the existing server at `http://127.0.0.1:3100/`.

Changed-file inventory for this follow-up is the shell/entry/login/header owners and scoped styles, layout metadata, command-center copy/test, map style name, derived SVG mark, login/C02 E2E tests, existing state/ExecPlan/design index and this evidence folder. The initial optional-login implementation and unrelated C01/C02 dirty work are preserved separately. No additional visual correction was needed after the batched rendered inspection. Reload the preview; sign out to see the landing when already authenticated. A fresh private session plays the longer introduction, without clearing existing browser data.
