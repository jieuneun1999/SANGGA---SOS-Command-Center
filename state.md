# ResQCity canonical project state

STATE_VERSION: 9
STATE_MARKERS: 9/9
UPDATED: 2026-12-09 (Asia/Manila)
PROJECT: ResQCity
ROOT: .

## Lifecycle

STATUS: SANGGA_FINAL_PRESENTATION_READY
READINESS: CP1-CP7 have historical local Oracle/API/browser verification, including CP6 action/reconnect. Auxiliary `UXP1_READY` and `UXP2_DEMO_READY_IN_SANDBOX` remain historical UI checkpoints. Mobile M01–M07 and the observed physical integration slice retain their bounded acceptance. On 2026-10-28 the owner approves the current SANGGA Command Center C01–C07 visual direction, shared branding/shell/materials and separate login/startup presentation for a development checkpoint. On 2026-12-09 (final continuation on branch `final-presentation` & `main`), Phases A–C software implementation, work-item `LEASE_TOKEN` concurrency fencing, GloFAS Flood/GDACS/USGS/Weather/synthetic hazard connectors, `sangga-verify-v2.0.0`, DeepSeek V4.1 Flash (`deepseek/deepseek-v4.1-flash` via OpenRouter, `sangga-prompt-v2.0.0`, `reasoning: { enabled: false }`, `3500` max tokens, `45s` timeout), NVIDIA Nemotron `4096`-d corpus `v1.1.0` (`24` embedded chunks live in Oracle `FREEPDB1` after fixing `TO_VECTOR(..., *, FLOAT32)` `ORA-51801`), active port `4400` n8n workflows + service & NVIDIA credentials in `resqcity-n8n`, gitignored `apps/api/.env` auto-loading, permanent `sangga.admin` (`ADMIN`) & `sangga.dispatcher` (`OPERATOR`) accounts, Command Center `IntelligencePanel` & `/admin`, Mobile web/Android exports, Playwright `sangga-v4-admin-intelligence` E2E (`4/0/16`), API tests (`246/246` unit, `67/67` E2E), verified 4.9 MiB pre-M4 Oracle Data Pump backup, live Oracle Migration `004` + Contract `008` (`M4_EXIT=0`, `C8_EXIT=0`, `INVALID_APP_OBJECTS=0`), live `m8-oracle.live.ts` (`10/10` in `69.79s`), live `:4400`/`:4401`/`:4402`/`:15679` demo stack, live RBAC verification, and live end-to-end Flood SOS → active n8n → Spatial + 4 providers → Oracle Vector RAG → DeepSeek V4.1 Flash (`AVAILABLE`, `advisoryOnly: true`) completed cleanly. Only Physical Android device verification (`adb devices` empty) remains owner-deferred.
SCOPE: Preserved M0–M5 foundation, M6–M8 Oracle M8 release gate (`10/10` PASS live), and M9–M16 simplified academic intelligence pipeline verified live end-to-end in `docs/evidence/sangga-final-integration/ACCEPTANCE-MATRIX.md`.
NEXT_ACTION: Present live demo on `http://127.0.0.1:4401` (Command Center) & `http://127.0.0.1:4402` (Citizen SOS Mobile); complete owner-assisted Physical Android checklist when a device is attached.
ACTIVE_PACKET: SANGGA Final Intelligence Integration & Live System Acceptance (Continuation), 2026-12-09. Checkpoint `docs/evidence/sangga-final-integration/CHECKPOINT.md`.
CHECKPOINT: `docs/evidence/sangga-final-integration/CHECKPOINT.md` (latest) and `docs/evidence/sangga-final-integration/ACCEPTANCE-MATRIX.md`. The V4 visual checkpoint remains `docs/evidence/sangga-v4/CHECKPOINT.md`, and the M6–M8 functional checkpoint remains `docs/evidence/m6-m8-functional-e2e/CHECKPOINT.md`. Earlier untracked visual archives and raw runtime evidence stay local.

## SANGGA Final Continuation Integration (2026-12-09)

Executed on branch `final-presentation` inside `C:\Users\Papa\Desktop\Knowledgebase\Projects\ResQCity-sangga-v4` using 4 parallel/sequential specialist packets (`hydrogen-01-oracle-security`, `hydrogen-02-hazard-intel`, `hydrogen-03-n8n-rag-deepseek`, `hydrogen-04-frontend-qa`, all `Model: "pro"`):
- Started existing Docker containers `resqcity-oracle-26ai` (Oracle 26ai `23.26.3.0.0`, `FREEPDB1` `READ WRITE`) and `resqcity-n8n` (`2.36.9`, `http://127.0.0.1:15679/healthz` HTTP `200`). Created verified 4.9 MiB Data Pump backup `resqcity_pre_m4_20261209.dmp`. Executed `004_sangga_final_integration.sql` (`M4_EXIT=0`) and `008_sangga_final_integration_contract.sql` (`C8_EXIT=0`), revoked temporary DDL grants (`INVALID_APP_OBJECTS=0`), fixed Oracle 26ai `ORA-51801` in `oracle-intelligence.repository.ts` (`TO_VECTOR(..., *, FLOAT32)`), verified `m8-oracle.live.ts` (`10/10` in `69.79s`), provisioned permanent `sangga.admin` (`ADMIN`, `USER_ID=424`) and `sangga.dispatcher` (`OPERATOR`, `USER_ID=425`) accounts, verified live RBAC & fail-closed citizen report tracking, ran live NVIDIA `nvidia/nemotron-3.5-embed-8b` (`4096`-d) ingestion (`24` embedded chunks in `KNOWLEDGE_CHUNKS`), verified live `SANGGA — Emergency Assessment` with OpenRouter `deepseek/deepseek-v4.1-flash` (`reasoning: { enabled: false }`, `DEFAULT_MAX_TOKENS = 3500`, `DEFAULT_TIMEOUT_MS = 45_000`) + Oracle `VECTOR_DISTANCE` (`SOP-QC-FLD-03#1`) returning `AVAILABLE` / `advisoryOnly: true`, activated `8b4c9e10-3a72-4d5e-9c1f-2a8b6e4d1c01` on 10s Schedule Trigger, and launched live `:4400` / `:4401` / `:4402` services via `scripts/start-sangga-demo.ps1`.
- Wired `apps/api/src/main.ts` and `scripts/start-sangga-demo.ps1` to auto-load gitignored `apps/api/.env`, generated local secrets in `apps/api/.env`, and imported `SANGGA_N8N_SERVICE_TOKEN_CREDENTIAL` into `resqcity-n8n` via official container CLI.
- Added `LEASE_TOKEN` schema/Migration `004`/`008` assertions, `renew-lease`, stale worker `409` rejection, `alreadyProcessing` direct-fallback fencing, authoritative callback context reload + `sosReportId` check, and RAG model-consistency + cosine `0.65` weak-match cutoff.
- Expanded external hazard intelligence (`ExternalEvidenceService`) with UTC hourly Weather windows, Open-Meteo Flood / GloFAS (`m³/s`), geo/time-filtered GDACS alerts, tiered USGS seismic correlation, and opt-in clearly labeled synthetic flood sensors; upgraded `DeterministicVerificationService` to `sangga-verify-v2.0.0`; probed all 4 live public providers (`status: AVAILABLE`) + live opt-in synthetic sensor isolation cleanly.
- Migrated `AiAssessmentService` from Gemini to OpenRouter `deepseek/deepseek-v4.1-flash` (`SANGGA_PROMPT_VERSION = 'sangga-prompt-v2.0.0'`, `reasoning: { enabled: false }`, `DEFAULT_MAX_TOKENS = 3500`, `DEFAULT_TIMEOUT_MS = 45_000`) with strict JSON Schema output, concurrency/retry/token bounds, PII redaction, and Cases A–J tests (`17/17`); updated corpus to `v1.1.0`, configured port `4400` + `leaseToken` propagation + `50_000` ms assessment node timeout, imported `NVIDIA_NEMOTRON_CREDENTIAL`, ingested all `24` chunks (`4096`-d) into Oracle 26ai, and published/activated `SANGGA — Emergency Assessment` (`8b4c9e10-3a72-4d5e-9c1f-2a8b6e4d1c01`).
- Aligned Command Center `IntelligencePanel` & client adapter (`operations-client.ts`, `operational-types.ts`) and verified Mobile (`91/91` unit, `22/22` contrast, web & Android exports), Command Center (`142/142` unit, `next build --webpack`, focused Playwright `sangga-v4-admin-intelligence` `4/0/16`, full Playwright `348/71/116`), API (`246/246` unit, `67/67` E2E, `tsc`, `oxlint`, `nest build`), DB source contracts (`25/25`), and n8n/corpus contracts (`3/3`). See `docs/evidence/sangga-final-integration/ACCEPTANCE-MATRIX.md` and `STARTUP-AND-RECOVERY-RUNBOOK.md`.

## SANGGA V4 unified implementation (2026-11-08, DONE)

Branch `claude/sangga-v4-unified-implementation` in worktree `ResQCity-sangga-v4`, from `design/sangga-command-v4-desktop-revamp` `f95543c` (contains Citizen V4 `2276b2a` and M6–M8 base `67e538a`). Claude Code executed the owner's V4 implementation packet as STANDARD risk, single writer. Citizen M01–M07 and Command C01–C07 now implement the committed V4 references; Welcome shows on first launch only (versioned flag sangga.citizen.welcome.v1, storage failure skips it, never delays SOS); sign-in concept not built. No API, Oracle, Socket.IO, auth, login, dependency, lockfile or migration change; Mobile queue/transport/status logic untouched. Mobile 84/84, Command 132/132 unit, both typecheck/lint, Next webpack build and Android/web exports pass. The full 1680 e2e comparison and its pre-existing failures are recorded in docs/evidence/sangga-v4/README.md, with before/after boards. Installs used junctioned node_modules from the identical ResQCity-uxp02-1 install because the registry was unreachable. Owner decisions resolved 2026-11-08: C01 keeps V4 materials with pre-V4 column widths (map share 0.605 at 1680); Welcome shows on first launch only. Owner-authorized local commits in three checkpoints (Mobile, Command, evidence/state); checkpoint docs/evidence/sangga-v4/CHECKPOINT.md. Owner-authorized push 2026-11-08; the C01 width decision followed as 53f860a95b7b7ab57adb44afa169675e99a59b76. Owner-authorized PR https://github.com/jieuneun1999/ResQCity/pull/1 from claude/sangga-v4-unified-implementation into design/sangga-command-v4-desktop-revamp; first-launch-only Welcome followed as 6fef265. Owner-authorized merge 2026-11-08T14:31Z as merge commit 1167c49a8218a40535b2ed699002bfb9af49d03f (merge commit, history kept); the merged tree equals the tested head tree 0ee40f1. Main unchanged at 336d679. Packet DONE; no open V4 decisions. Follow-ups outside the packet: promotion to main (owner decision), owner-supplied production SANGGA vectors, upstream MDI v7.4.47 files for the five extracted glyphs, physical Android, and the e2e failures that also fail on the pre-V4 build. No deployment or M9. Lifecycle unchanged.

## M6–M8 functional checkpoint (2026-10-29, conditional development savepoint)

The owner-approved visual source is preserved under functional commit b59f84f27592c03bdaa34e488c8aea8c52d5c86a. All 22 source/test files match the validated bytes. Recorded checks pass API 163 unit/50 HTTP contract tests, Mobile 84, Command Center 132 unit/9 selected browser checks, database source contracts 20 and the opt-in real Oracle gate 10/10. Typecheck, lint, Nest/Next builds and Android/web exports pass. The real browser/API/Oracle/realtime scenario verifies outage/restart, lost-after-commit receipt and idempotent replay, matching C01 report/marker, acknowledgement and Mobile VERIFIED, incident linking, Spatial eligibility, dispatch reservation/replay/progression/release, C03 closure and C07 terminal history. Final synthetic report 685, race report 689, incident 718 and dispatch 317 were removed with their exact fixture graph; all 18 tracked table counts returned to baseline. No existing account/device or schema was targeted. Those tests retain their original execution times; publication does not rerun Oracle writes.

Current evidence: docs/evidence/m6-m8-functional-e2e/CHECKPOINT.md, RESULTS.md and source-manifest.json. The public citizen status source omits LINKED records; later dispatch/incident projection requires an approved contract and remains awaiting/unavailable. Physical Android/native SQLite/keyboard acceptance is DEFERRED BY OWNER; independent review and complete two-size operator acceptance remain open. M6_M8_ACTIVE_WIP_VALIDATION is retained; CP8 and M9 readiness are not declared. The owner authorizes this separate-branch checkpoint publication, with no merge, deployment, release or n8n implementation.

## SANGGA C01–C07 visual convergence checkpoint (2026-10-28)

OWNER_VISUAL_DIRECTION: APPROVED for this development checkpoint. C01 Live Operations, C02 Overview, C03 Incidents, C04 Dispatches, C05 Resources, C06 Facilities and C07 History are implemented in the current source. SANGGA branding, universal header/rail, restrained authenticated Blackened Navy atmosphere, separate login atmosphere, mobile incident glyph mapping and shared hospital/evacuation symbols are preserved. Frozen workspace and action ownership remain authoritative.

BRANCH: codex/uxp02-2-command-center-blackened. Starting HEAD is ac1a3f829616b6c6f802ba054214f4766c1c7900. Approved source commit is bb2011e89566f8d6d059656639deaae4beed3737. The checkpoint documentation commit follows it; branch HEAD and the final remote receipt identify the complete publication. Fresh checks pass 127 unit tests, 38 selected browser checks, build, standalone TypeScript, full lint and seven route HTTP smokes. The selected browser run has no skips, flaky outcomes or failures. No broad functional audit or production acceptance is implied. Comprehensive cross-workspace, native/backend, authorization, persistence, realtime and concurrency checks are planned separately. Existing mobile future-status, duplicate-notification, accessibility, map-coverage and M6–M8 limitations remain open. Publication excludes private/raw evidence and generated artifacts while preserving their local originals.

## C07 History (2026-10-28, ready for owner review)

DEMO_READY_WITH_FIXTURES. The supplied reference now informs a compact register and grouped selected-record inspector, retaining exactly Event History / Incident Archive / Dispatch History / Operator Audit and the existing Event History default. Shared mobile category symbols, restrained materials and the universal rail are preserved. Returned chronological events, terminal-only archive filtering, selected-source audit isolation, explicit missing values, keyboard tabs/search/selection/retry and accessible inspector scrolling are implemented without a new API or fabricated archive metadata.

Fresh exact-source checks: 127 unit tests across 21 files, 13 focused History tests, production webpack build, standalone TypeScript, full lint, 11 C07 browser checks and 18 map/workspace/login/motion regression checks pass. C07 renders cover four scopes at four sizes with sixteen zero-violation Axe scans. Prior source inputs are preserved: 8 scoped C07 changed/added files, 388 preceding inputs unchanged, no unexpected source drift. Frozen master unchanged. Actual screenshots and reference comparison are in the current checkpoint. Review is single-context; owner visual approval and live Oracle historical-read acceptance remain open. No Mobile/API/Oracle/dependency changes, operational writes, commit/push/merge/deployment or milestone promotion. Canonical lifecycle remains M6_M8_ACTIVE_WIP_VALIDATION.

## SANGGA selected A+1 refinement (2026-10-28, ready for owner review)

Owner-selected wordmark-left-aligned descriptor and supporting copy replace the previously centered text blocks. Tighter grouping, a shared 320ms pre-icon lead-in and finite stronger underline draw/light sweep retain the permanent line and existing connected divider/atmosphere. Fresh supported webpack build, standalone TypeScript, affected lint and 9/9 Edge browser checks pass. Five responsive renders and normal unpaused intro recording were inspected; a stale first controlled readback is excluded from visual proof. Strict left-edge alignment tolerances remain, no golden weakened. Source has 10 scoped changed owners and 118 preserved inputs. Single-context self-review only; owner visual acceptance remains pending. No Mobile/API/Oracle/data/dependency/C07/Git effects. See current checkpoint; canonical lifecycle unchanged.

## SANGGA identity polish (2026-10-28, ready for owner review)

Owner-requested typography and motion corrections preserve the original symbol/SANGGA paths while restoring the clipped S, retaining a full-word underline, replacing scattered subtitle rows with compact COMMAND CENTER, and centering responsive copy. The existing navy atmosphere now emerges with the name; the middle divider fades with content and form. Final production build, standalone TypeScript, affected lint and whitespace pass. Nine unique browser checks pass after an explicitly documented geometry-driver correction, retaining strict thresholds; five viewport layouts and actual renders were inspected. No new owner approval or full accessibility/performance claim. No Mobile/API/Oracle/dependency changes, data writes, C07 or Git operations. Prior C06 work and canonical lifecycle remain unchanged. Current receipts: docs/evidence/uxp02-2/brand-polish/README.md.

## C06 Facilities (2026-10-28, ready for owner review)

C06 now has exactly Hospitals and Evacuation Centers in a synchronized register / dominant real MapLibre map / actual-field inspector composition. One canonical medical-building and protective-shelter symbol system serves list, map, inspector and legend, including C01's optional facility layers. Category-safe selection, actual coordinate validity, search, keyboard marker controls and existing reconnect/public-snapshot behavior remain intact. Missing positions are never guessed; synthetic capacity remains prominent. The existing shared shell/background and C01 cartography are preserved. A concrete C01 passive-symbol hit interception is fixed through SOS stacking priority, preserving hover and real positions. Only the existing C03 outage test driver is stabilized; its production UI is unchanged.

Checks: 121 full unit tests pass; 28 affected checks pass again after final presentation repairs. Standalone TypeScript, full and affected lint, production build and Git whitespace checks pass. The broad Edge run observed 46 passes, three failures and three historical skips. Failures were investigated, repaired and reverified; final affected confirmation passes 14 checks with one historical helper skipped. Combined current unique browser coverage is 49 passes and three historical helpers skipped. Both C06 categories pass all four target viewports and eight zero-violation Axe scans; normal wide inspectors fit, and 1024 stacks safely with the selected register row visible. No golden or tolerance was weakened. Actual final screenshots, full/focused comparisons and source receipts are retained in docs/evidence/uxp02-2/c06.

A read-only existing local public snapshot returned 11 hospitals (none with coordinates) and 24 evacuation centers (all with valid coordinates). Two names in each category contain upstream replacement characters. The public-snapshot UI captures disclose those actual limitations; no source values or positions were invented or Oracle rows rewritten. These data-quality gaps, broader accessibility and final owner visual approval remain open. Review is DEGRADED single-context; status DEMO_READY_WITH_FIXTURES_AND_READONLY_PUBLIC_SNAPSHOT, not release readiness. Source reconciliation preserves 367 prior inputs outside nine scoped existing changes, with seven new application/test inputs and no unexpected change. A final whitespace-only cleanup has an identical-emitted-JavaScript proof.

No commit, push, merge, deployment, C07, Mobile, API/Oracle, authentication, dependency/lockfile, frozen-master or shared-background changes. Canonical M6_M8_ACTIVE_WIP_VALIDATION remains unchanged. Preview remains at http://127.0.0.1:3100/facilities.

## C05 Resources (2026-10-28, ready for owner review)

C05 now has exactly three category tabs with a dominant searchable register and category-matched inspector. Category-keyed filter/selection state prevents cross-category inspection and handles refresh/removal deterministically. Team readiness uses the existing helper; vehicle associations and canonical/unknown statuses remain truthful. Inventory preserves recorded quantities, units, missing classifications and fractional precision. No roster denominator, district/capability inference, fake audit history, inert controls or resource mutation was introduced. The existing provider/API contracts and frozen C04 background/shell are preserved.

The current pass observes 117 passing unit tests, standalone TypeScript, full and final changed-file lint, production build, and 40 passing Edge browser checks with two skipped historical baseline helpers. C05 has zero Axe violations across all 12 category/viewport combinations. Initial semantic/focus defects and a mistaken holder-fallback assertion were corrected; final actual screenshots and full/focused comparisons were inspected. Source receipts preserve 368 preceding inputs without unexpected changes. Broader real operational-resource acceptance, full accessibility and owner visual approval remain open. Review is DEGRADED single-context, not independent acceptance. No commit, push, deployment, API/Oracle/Mobile change or C06/C07 redesign. Canonical lifecycle remains M6_M8_ACTIVE_WIP_VALIDATION. See docs/evidence/uxp02-2/c05/README.md.

## C04 Dispatches and authenticated materials (2026-10-28, ready for owner review)

C04 follows the owner-supplied grouped register/selected-dispatch composition, with real assignment joins, lifecycle, allocation quantities, compact incident context and the existing valid next action. Terminal records remain accessible; recommendation approval/reservation remains in Live Operations. Server reconciliation, per-dispatch action feedback, repeated-click protection and unavailable/loading states preserve actual contracts. Unknown snapshot totals display an indeterminate value rather than a false zero. No operational writes were performed for this visual task.

One authenticated shell canvas now supplies restrained static navy diffusion and shared graphite materials across C01-C07. C01's real map is unchanged. C01-C03 geometry/content and C05-C07 content components are preserved; C05-C07 receive material integration only. Login, branded startup, Mobile, API/Oracle, package/lock and frozen master are unchanged. The owner reference is archived with provenance; final renders cover four widths and meaningful state variants. Standard C04 allocations fit at 1920, 1680 and 1440, with safe scrolling and a reachable next action at 1024.

Final source passes 113 unit tests, TypeScript, full lint, production build and 14 focused C04/C02 browser checks, including four-size C04 Axe with zero violations. A preceding broader regression passed 39 checks with five configured skips and two failures; the stale C02 background-owner assertion and the concrete C04 compact-height defect were corrected and rechecked. No golden or tolerance was weakened. Earlier passing C01 map, C03 layout/four-tab, route and motion checks exercise unchanged affected inputs; these are recorded separately from the final 14-check rerun. Source preservation verifies 107 prior inputs unchanged outside the seven intended existing style/workspace owners. Review is DEGRADED single-context, not independent approval. Exact 1:1, owner acceptance, full accessibility and live Oracle dispatch action acceptance are not claimed. Canonical lifecycle remains `M6_M8_ACTIVE_WIP_VALIDATION`; no commit, push, deployment, M9 or C05-specific redesign.

## C03 fitted-layout polish (2026-10-27, ready for owner review)

The owner retains C03's visual direction and requested a fitted desktop Overview, stable badge columns and aligned panel edges. Normal Overview now has no right-content overflow at 1920x930, 1680x900 and 1440x900; register scrolling remains independent. Controls occupy a stable footer across tabs. Lifecycle/Linked Reports share grid-row bounds. Duplicate status-change timestamps are consolidated into the header; longer summaries remain complete in a keyboard-scrollable two-line frame. Palette, type family, background, shared shell, map and functional contracts are preserved.

Fresh validation passes all 12 C03 browser checks, an additional Critical-label fit check, 113 unit tests, build, TypeScript and affected-file lint. Four-tab Axe has zero violations. Initial repros and the one material correction are retained in the follow-up receipt; no thresholds/goldens changed. This is owner-review readiness under a single-context review, not new visual acceptance, protected live-operation proof or milestone completion. All work remains uncommitted, preview stays running and C04 remains outside scope.

## UXP-02.2 C03 Incidents (2026-10-27, ready for owner review)

C03 now follows the supplied SANGGA incident register/detail composition with cohesive Overview, Timeline, Units and Reports panels, mobile category glyphs, the accepted static C02 atmosphere and integrated valid status/priority actions. All seven routes use the same compact navigation rail. The compact genuine MapLibre preview starts at the selected incident's actual coordinates; C01 retains its citywide startup behavior. Existing client/provider/backend contracts remain intact. A selection race is fixed so a completed mutation refresh cannot replace a different selected incident.

Fresh checks pass 113 unit tests, full lint, TypeScript and production build. The combined Edge regression observed 24 passes, five configured skips and one empty-state driver selector failure; after scoping that selector, all nine C03 checks pass. C01/C02 map, geometry, state/navigation and route regressions passed on the same production build. Final synthetic renders cover all four tabs at 1920, plus 1680/1440/1024 and meaningful empty/error/loading/missing-data variants. Four-tab Axe reports zero violations. No goldens were changed. The live unauthenticated incident GET returns 401; protected live incident inspection and real backend mutations are not claimed. Review uses one execution context, not an independent panel. Exact parity, final owner acceptance, broader accessibility and canonical M6–M8 acceptance remain open. Mobile, API/Oracle, package/lock, frozen master and C04 content are preserved. No commit, push or deployment.

## SANGGA atmosphere visibility correction (2026-10-27)

Owner requested more noticeable background travel. The login now preserves the same navy colors but moves broader diffused blooms through the center on a wider 16-second directional sweep. Text/form geometry and all auth/navigation behavior remain preserved. Manual pause, hidden-document suspension and reduced motion remain supported. Production build/typecheck and seven targeted browser checks pass; four-size accessibility reports zero Axe violations. Actual normal-playback recording and labeled controlled samples are saved in the current checkpoint. The initial browser run encountered disk exhaustion plus an intro observation race; the final driver uses DOM readiness, and a CLI trace-off retry preserves assertions/baselines. C: had approximately 90–120 MB free during verification. No files were deleted or operational writes made. Full prior tests are historical, not freshly rerun. See the current receipt for the final bounded lint status and owner-review limitations.

## SANGGA reload and workspace continuity (2026-10-27, ready for owner review)

Owner follow-up supersedes once-per-tab introduction suppression. Document reloads replay the introduction, including existing authenticated sessions, without re-authenticating or losing the selected route. Routine workspace navigation uses short interruptible exit/entrance fades; header and rail stay fixed. Supported Next Link navigation preserves ordinary link behavior. Real snapshot/map loaders remain tied to actual requests, with an additional native Next suspense fallback for route loading. No fabricated network percentage or mandatory skeleton over already available data.

Login refinement removes the redundant closing divider, tightens vertical rhythm, gives the Filipino statement a quieter supporting role and shortens the description without adding claims. One static-gradient layer moves slowly behind crisp content. Pause, hidden-document and reduced-motion controls apply. Source and evidence are local/uncommitted. Fresh checks and review status are recorded in the current checkpoint; the prior login-landing receipt is historical.

Final exact-source verification passes 111 unit tests across 19 files, lint, TypeScript, production build and 25 applicable Edge browser checks, with five configured-project skips. Four-size login geometry and zero Axe violations, authenticated/anonymous reload, sign-out, rapid navigation cancellation, Back, actual snapshot loading, atmosphere pause/preferences and C01/C02 regressions were exercised. Normal-playback recordings and separately labeled controlled samples are saved. No measured FPS, independent review, new owner acceptance, operational write or release claim.

## SANGGA default entry and shared branding (2026-10-27)

The latest owner request supersedes the earlier optional-login presentation: signed-out workspace URLs now land directly on SANGGA sign-in, sign-out returns there, and authenticated session restoration bypasses login without a mounted-landing flash. No new route or backend authorization contract. The shared header, browser title/icon and accessible app identity use the same current SANGGA lockup; the former visible ResQCity shield/wordmark and Operator access entry are removed. Technical session/package identifiers and stored records remain intact. Owner authorizes reuse of the current artwork; its reconstruction provenance remains explicit.

The introduction is extended to approximately 2.63 seconds, with a centered identity, decorative progress line reaching full before the measured move, and overlapping form/content reveal. Skip, Escape/Enter/Tab, pointer, resize, reduced motion and narrow layouts remain supported. The progress line does not claim API/Oracle readiness. Actual Edge images, normal-playback recording and source receipts are in the new checkpoint. Current 111 unit tests and 21 applicable browser checks pass with five configured-project skips; typecheck/build and full lint results are recorded there. Login errors/loading/success, stored-session reload, sign-out and direct signed-out deep links use isolated fixtures, with no live credentials or operational writes. Dashboard atmosphere/cartography/content, Mobile, API/Oracle and lifecycle remain unchanged. All work stays local/uncommitted for owner review.

## SANGGA authentication presentation (2026-10-27)

The owner supplied the final two-column SANGGA login and cinematic introduction brief. The existing shared-shell OperatorLoginDialog now renders a responsive full-viewport composition, exact Filipino statement, real username/password controls, show/hide and authorized-access note. Login-specific CSS owns its darker atmospheric background; C01-C07, MapLibre, Mobile and global tokens remain unchanged by this task. Existing authentication provider/client/contracts are preserved. A single logo element reveals centrally and moves to measured final bounds, with interruptible overlapping content/form reveals. Reduced motion/narrow layouts skip choreography; keyboard focus, trapping, close/restoration, session/reopen behavior remain supported.

Exact original V3 artwork was not found: the owner was asked for its local path, and the current local SVG reconstruction is explicitly labeled rather than claimed exact. Final brand/visual acceptance remains open. Actual Edge desktop/narrow, intro/mid/final captures, local recording, isolated authentication/accessibility checks, cross-screen regression and source receipts are in the checkpoint. Historical evidence and fresh results are separated there. No live credentials or operational writes, backend/Oracle changes, global rebrand, Git publication, production release or lifecycle promotion.

## UXP-02.2 — C02 local implementation (2026-10-27)

The owner supplied the final-polish Overview reference and accepts C01 as the shared desktop direction. C02 now uses the integrated four-segment summary, aligned attention/response lists and lower readiness strip, with the accepted compact shell. Actual mobile atmosphere colors/falloff blend through transparent C02 surfaces. Incident glyphs/accents/labels match Mobile and are checked against its source. Unsupported ETA and obsolete Overview styling are removed; current model filtering/counting/sorting, access control, provider refresh and valid navigation remain intact. Returned-list readiness figures are explicitly scoped and not invented citywide capacity.

Baseline 107 tests passed; current suite is 111 tests / 19 files PASS, lint/typecheck/build PASS. Combined C01/C02/routes passed 16 applicable browser checks with five project-specific skips. After the owner's additional blend/alignment instruction, five targeted browser checks passed, including C01 strict geometry; C02 Axe has zero violations. A fresh read-only actual API/render check matches 18 received reports to 18 rows out of 35 stored reports; protected figures remain sign-in-required in that fresh session. Authenticated populated/state variants are fixture evidence, not a new live protected-operational acceptance. Raw live geography stays local. Curated before/after renders, exact-source receipts, limitations and owner checklist are in the checkpoint. No backend/Mobile/dependency change, operational write, Git publication or C03 implementation. C02 is ready for owner review, not declared approved or released.

## UXP-02.2 — C01 local implementation (2026-10-27)

The owner authorized the supplied Live Operations reference and a map-first correction of C01 plus the shared Command Center shell. The mobile checkpoint was published and read back at `ac1a3f829616b6c6f802ba054214f4766c1c7900`; the dedicated local branch `codex/uxp02-2-command-center-blackened` starts there. Current C01 work is uncommitted. Mobile, API/Oracle/auth/realtime contracts, deep operational workflows, frozen architecture and C02–C07 content remain unchanged.

C01 now has bounded shell/workspace style owners, a compact queue, a report-owned inspector and a larger real MapLibre surface. The runtime uses the local dark vector style with authentic OpenFreeMap/OpenMapTiles data; legacy canvas tint filters are removed. Explicit Focus map and camera-only 30-degree perspective preserve real report coordinates, marker selection and north-up/reduced-motion behavior. No 3D building extrusion or fabricated operational data is introduced. Final source passes 107 unit tests, full lint, standalone TypeScript, production build and nine fixture-backed browser interaction/route checks. Four settled viewport renders, narrow detail/action access and return-to-map scrolling are verified; browser errors/API write attempts and serious/critical axe findings are zero within the documented exclusions. The unchanged historical screenshot test fails with 137,956 differing pixels; no baseline or threshold was changed. The evidence entrypoint separates deterministic checks, actual browser rendering, fixture behavior and owner acceptance still pending. No new SOS, acknowledgement or other database write is performed for this visual phase.

Current preview follow-up (2026-10-27): at the owner's request, the existing API has been restored and actual operator UI login succeeds in a separate visible Edge preview on port 3100. Oracle health and live snapshot pass; 35 existing reports remain unchanged, with the previously accepted phone test 644 selected. Only normal login was performed; no new SOS or operational action, source change, commit or push. The embedded browser requires its own sign-in. UXP-02.2 remains at owner visual review; earlier fixture-based test provenance and the failed historical screenshot gate are unchanged.

Map motion/loading correction (2026-10-27): marker transforms now remain under MapLibre ownership; received-only halos respect reduced motion. Startup waits for settled visible tiles/labels and avoids redundant resize/relationship reloads. The map/pin initializer and nonblocking pending-tile status are verified by 107 unit tests, lint, typecheck, build, four fixture browser tests and one read-only live startup check. Fast travel into uncached geography remains network-dependent. The owned idle development preview on 3001 is stopped; API 3000 and review 3100 remain available. Evidence: docs/evidence/uxp02-2/c01/map-motion-loading.json. No operational writes, commit or push. Owner review and canonical lifecycle remain unchanged.

Map reveal/slate follow-up (2026-10-27): one-time blur-to-sharp startup reveal and owner-selected cool slate major roads extend the existing map correction. Researched uncached-area limitations and tested larger offscreen canvases without demonstrated coverage benefit; no buffer or drag-physics change is adopted. Arbitrary uncached-area gaps remain open. Evidence and current-source gates are recorded in docs/evidence/uxp02-2/c01. Canonical lifecycle and no-Git boundary remain unchanged.

## 2026-10-26 — Mobile Visual Acceptance + Physical E2E Integration Checkpoint

The owner explicitly approves current M01–M07 visuals and the shared mobile design system for this development checkpoint; M03's implementation and truthful coverage limits are accepted. The observed native offline/restart/reconnect delivery, Oracle uniqueness, Command Center acknowledgement and phone VERIFIED readback are accepted within their recorded test scope. This supersedes historical pending-mobile/owner-review statements only. Historical Command Center visual failures remain open. Canonical lifecycle stays `M6_M8_ACTIVE_WIP_VALIDATION`; CP8, M6–M8 final reconciliation, full dispatch tracking, accessibility certification and release are not complete.

The owner authorizes exact-path commits and a normal push only to `codex/uxp02-1-mobile-blackened-revamp`. Source commit `39c84d686641fa52a234243b0b0b2e1c2957fd01` holds Mobile UI, map and SDK/native types atomically; curated evidence/state form a separate commit. Raw personal GPS captures and runtime credentials/session artifacts remain local; labeled redacted copies retain provenance hashes. Fresh non-destructive checks are separate from historical physical observations. No additional SOS or Oracle write was performed for publication. Main, API/Oracle/Command Center implementation, M9, tags, PRs, merges and deployments are outside this packet.

Future Dispatched, En Route, On Scene and Resolved remain awaiting authoritative operational information. Two created notifications for one report identity were observed despite one stored/displayed record; exactly-once realtime emission remains an investigation item. TalkBack/large text, more devices/keyboards, physical in-coverage map, physical multi-report Retry All and fresh-session offline VERIFIED persistence remain open. Historical report 641's origin remains unproven. See the current checkpoint for evidence and next-phase proposal.

## Physical local integration (2026-10-26)

Owner-authorized SDK 58 alignment and physical phone operation are complete for the exercised scope. Vivo V2109 / Expo Go 58.0.5 opened through the real LAN QR. The controlled synthetic report 644 survived an API outage and cold native restart, delivered automatically after Wi-Fi reconnection, and remained one Oracle row after two identical replays. Actual Command Center UI acknowledgement and phone VERIFIED readback match; Oracle confirms one CREATE_REPORT and one MARK_VERIFIED by operator, with no incident link. Native keyboard/250-character Continue, eight categories, Review/Edit, empty/pending/sent history and navigation were exercised. The outage exposed an unbounded mobile HTTP wait; a 15-second retryable transport deadline fixes it, with failing-before/passing-after tests. All 81 mobile tests, typecheck, lint, Android/web exports, contrast, App emitted-JS/map preservation and whitespace pass. See the active evidence matrix for remaining NOT RUN checks and the unrelated earlier receipt 641. This is a local demonstration, not blanket native acceptance, milestone promotion or release. Current approved visuals remain intact; no Command Center/API/schema/M9 source changes or Git publication.

## Mobile consolidation / M05–M07 (2026-10-26)

The owner approved M01–M04's direction and authorized the remaining Citizen Mobile screens. The existing theme now owns the exact accepted material and atmospheric values. Shared buttons, surfaces, state tags and stable SOS/Progress/Reports navigation replace legacy variants. M05 has a native cloud illustration and truthful transmission/retry states; M06 has concise history with distinct read/empty/error states; M07 uses the selected server-backed record, with future stages awaiting. M01–M04 content/geometry and the four M03 map files are preserved by source/hash checks. Source-rendered synthetic references cover M05–M07 at 411 × 891 and 360 × 740; these are not browser screenshots or native evidence. See [current evidence and open acceptance checklist](./docs/evidence/uxp02-1/consolidation/README.md). Work remains uncommitted. Command Center, API/Oracle, queue/transport contracts and M9 are unchanged.

## M03 map follow-up (2026-10-26, preserved baseline)

Owner requested the master reference's dark map preview inside Location & Details. The uncommitted follow-up adds one offline geographic snapshot of the existing public demo area and coordinate-driven centering within that coverage, with truthful unavailable/demo states and no map-adjustment affordance. TypeScript, lint, 69 tests, scope, contrast, web and Android exports pass. Actual M03 screenshots, compact fit and native acceptance remain unverified because local browser use is disabled in the current tool session. The owner authorized enabling it, but no supported toggle is exposed; no global settings were changed. See [M03 map evidence](./docs/evidence/uxp02-1/m03-map/README.md). No new commit or external report was made.

## Latest scoped Phase 2 checkpoint (2026-10-26)

On `codex/uxp02-1-mobile-blackened-revamp`, approved M01 corrections were checkpointed locally as `3c5c1865a8e4d0e1975ced9af1deb9af6ce865fd`. Its exact atmosphere is now shared by M01–M07. M02–M04 use restrained reporting controls, truthful location/accuracy, a 250-character field, preserved category mappings, and Review/Edit/Send ownership. M01 appearance and M05–M07 content are preserved. Navigation has a reduced-motion-aware 180 ms fade.

The owner's in-flight fit correction is implemented: normal M03 and M04 need no scrolling at 360 × 740; Continue and Review's Edit/Send actions remain visible outside scrolling content. Long notes, larger text and keyboard-constrained layouts retain scroll access. Native keyboard behavior remains unaccepted. Typecheck, ESLint, 61 mobile tests, Android bundle export, contrast, source-scope and whitespace checks passed. Web captures and source receipts are in the current checkpoint above. No real SOS was submitted; the temporary synthetic browser status fixture was removed and the original absent queue key restored. No Command Center, API/Oracle, M9, push, merge, deploy or release changes.

## Historical M01 implementation checkpoint (2026-10-26)

The owner authorized only M01 SOS Home under the approved Blackened Navy direction, then requested code and a phone-sized Expo web review before later Expo Go Android validation. The dedicated branch is `codex/uxp02-1-mobile-blackened-revamp`, based on verified implementation head `0e84eddf3e633979b59c5c37e7196ad00b408044`, in one isolated worktree. The original checkout and its dirty Q4 keyboard experiment remain preserved.

The actual React Native Home now uses near-black surfaces, editable circular SOS geometry, compact location/network information and retained queue and quiet-feedback controls. The latest owner-directed image-fidelity follow-up removes the optional Citywide disclosure and positions noticeable soft navy atmosphere in the empty space above and below SOS. Shared theme, App state/effects/requests/navigation logic, and M02-M07 functions are unchanged. The [M01 evidence](./docs/evidence/uxp02-1/README.md), including the latest uncommitted [image-fidelity follow-up](./docs/evidence/uxp02-1/m01-fidelity/README.md), separates fresh web captures, deterministic checks and pending device verification. All 61 mobile tests, typecheck, lint, contrast and Android bundle export passed. No emulator screenshot or native interaction is claimed. Exact visual acceptance remains with the owner. No M9, backend, Command Center, push, merge or release action is authorized by this checkpoint.

The frozen implementation document remains the governing technical authority:
[ResQCity_Project_Concept_Frozen_Implementation.md](./implementation/ResQCity_Project_Concept_Frozen_Implementation.md)

FROZEN_DOCUMENT_SHA256: 889441469B917CD557E7F3FD5E4AEDFFA123D6061881C67778A45B397F08F476
M2_PLAN_SHA256: 6DB599A9565B3EF4C8BF187F7843B33F6F71F59CF46094B7F33D30FCACAAF52F

## State markers

1. LIFECYCLE: `M3_M5_FIRST_SLICE_READY` (historical predecessor); current lifecycle: `M6_M8_ACTIVE_WIP_VALIDATION`.
2. READINESS: `ORACLE_BACKED_SOS_REALTIME_MAP_ACK_VERIFIED` is historical M3–M5 evidence; current M6–M8 Oracle/API validation, the M8 `10/10` live harness, and CP6 action/reconnect are verified locally but remain unreleased. Auxiliary UI-pass markers: `UXP1_READY` and `UXP2_DEMO_READY_IN_SANDBOX`; the UXP-02 marker records only the historical 2026-09-24 sandbox demo, while current owner visual acceptance remains failed/open.
3. RUNTIMES: Oracle was healthy, and the API and command-center were healthy during the final local acceptance; final Microsoft Edge headless action/reconnect at `1920x1080` against the real local API/Oracle passed for synthetic report `SIM-SOS-062`, with no horizontal overflow, preserved selection, observed reconnect snapshot, and empty console errors. The earlier authenticated 1920x1200 and 2560x1440 checks also had no viewport overflow. Expo/mobile regression remains green.
4. VALIDATION: The 2026-09-22 M6–M8 checkpoint recorded M8 live harness `10/10`, API e2e `50/50`, command-center unit `104/104`, command-center Playwright e2e `59` passed/`76` skipped, mobile `21/21`, root `pnpm test` `284` total, database contracts `005`/`006`/`007`, and workspace typecheck/lint/build checks. UXP-02 UI counts are in the 2026-09-24 subsection below; that pass did not rerun the M8 harness or SQL contracts.
5. BOUNDARIES: Historical M3–M5 implementation snapshot `90d4f1af84a3c9f3ed83ac4dba6504a2c83d393f` was pushed to private `origin/main` and remote readback matched it at that checkpoint. On Oct 11, read-only remote reconciliation found `main` at `e9ebd0c9df04e236c34489469a2a3af525324695`; this run does not change it. The M2 snapshot `3c0dbc4bae4613c62e441dcfa36798209b2979a8` remains historical. This state/documentation successor intentionally does not self-record its own future hash. No database/ERD change occurred.
6. NEXT_ACTION: External repository/GPT assessment of the latest preserved progress is next. UXP-02 product polishing remains paused after the strict Live Operations visual baseline failed. The owner subsequently authorized and completed presentation production; that does not close application visual acceptance.
7. M6_M8_ACTIVE: This private Git snapshot is intentionally WIP; live Oracle contracts, the M8 harness, and CP6 action/reconnect pass, while final reconciliation/release remains open.
8. UXP1_READY: Auxiliary UI-pass marker only; the UI/UX professionalization evidence is sandbox-verified and does not change canonical `STATUS` or promote this work to a canonical Milestone 9.
9. UXP2_DEMO_READY_IN_SANDBOX: Historical 2026-09-24 auxiliary sandbox demo checkpoint only; see [UXP-02 validation](./docs/evidence/uxp02/validation.md). It does not represent current owner visual acceptance, change canonical `STATUS`, or promote this work to Milestone 9.

## Latest progress checkpoint (2026-10-11)

The owner authorized saving and pushing all necessary latest project progress for assessment in ChatGPT. Starting HEAD is `2a828330ec39b2b885a3743e115443832eed9ce2` on `codex/uxp02-visual-unification`. The [assessment entrypoint](./docs/review/2026-10-11-progress/README.md), [checkpoint](./docs/review/2026-10-11-progress/checkpoint.md), and [execution packet](./implementation/ResQCity_2026-10-11_Progress_Checkpoint_ExecPlan.md) describe the exact scope and verification. Git history and remote readback identify the resulting commit; this state does not anticipate its own hash.

The final 98-second MP4, directly exported 21-page Canva PDF, editable deck backup, both low-fidelity wireframe boards and native Oracle SQL Developer evidence were already preserved in the Oct 8 presentation commit. The latest checkpoint adds final video composition/assets and QA receipts, Canva builders/outline/asset mapping and presenter content, wireframe exporter, frozen-plan coverage, and indexed mobile evidence. [Presentation delivery](./presentation/DELIVERY.md) identifies the final files. Historical artifact receipts describe their original verification dates, not new product acceptance.

The two remaining local application diffs are the unaccepted Q4 Android keyboard-avoidance expression and `maxDiffPixels: 30` visual-test tolerance. This checkpoint saves their exact unapplied patches for review while retaining the committed application and strict screenshot test. The live local files remain untouched. No keyboard fix, visual baseline repair, new SOS submission, database/schema change, M9 promotion, main merge or release is claimed. `M6_M8_ACTIVE_WIP_VALIDATION` and owner visual acceptance `FAILED_ACCEPTANCE`/open remain unchanged. Fresh checkpoint checks and any unverified boundaries are recorded separately in the current verification receipt.

## Historical UXP-02 checkpoint (2026-10-06)

UXP-02 remains paused; M6–M8 is active, incomplete, and unreleased. OWNER VISUAL ACCEPTANCE HAS NOT PASSED. The owner authorized a curated WIP commit and push on `codex/uxp02-visual-unification` from baseline `61ab5f59e37ad80db12fd4759ae4a3359b87d33b` solely for external repository/GPT review, despite the acknowledged Live Operations visual failure. This is a publication exception, not visual acceptance; Git history and remote readback identify the resulting commit. The 47-file checkpoint is approximately 3.3 MiB: 32 source/test/assets/baselines, 9 docs/config files, and six curated PNGs. Eleven existing baseline images are included unchanged as regression evidence only. The 448 historical evidence paths and unused `sos-home-fidelity-candidate.png` remain local; generated cache, build, dependency, environment, and runtime files are excluded. No new capture or submission, Oracle/backend change, or unmasked Command Center presentation capture occurred.

The Oct 5 strict visual results remain: Overview and five secondary workspace baselines passed after test-only Socket.IO and clock fixture corrections; Live Operations failed with 16,149 differing pixels and 24 tests not run. No baseline was regenerated or threshold loosened. `maxDiffPixels: 30` was excluded from the candidate while the real file remains unchanged. The Q4 native keyboard-avoidance failure remains preserved locally. Fresh Oct 6 nonvisual checks passed for the Q4-excluded mobile snapshot and Command Center candidate; the validation-harness failures and successful corrections are recorded in the [current WIP receipt](./docs/evidence/uxp02/validation.md#current-owner-authorized-wip-receipt-2026-10-06). No fresh screenshot, runtime, Oracle, or E2E verification was performed. UXP-02 owner visual acceptance remains open; no UXP-03, M9 promotion, main merge, or release is claimed.

## Current UXP-02 Phase N–P mobile Reports and Home checkpoint (2026-10-05)

Phases N, O, and P are source-complete at N attempt 2/6, O attempt 1/6, and P attempt 1/6. The parent audited the exact deltas: N reused the outlined Return home style in the saved Result, O changed four Home/SOS typography values, and P changed only the zero-or-one Retry all predicate and web width threshold. Final `apps/mobile/App.tsx` SHA-256 is `68CF90BCC01BA6C5B5092607FB6EDAF83F08FDFB6A5AEEAD869D7D5B6B53B248`. The Home and transmission assets and frozen implementation remain unchanged. Parent checks on final O and final P passed typecheck, full mobile lint, 61 tests across 9 files, contrast at 4.614:1 in normal and pressed states, `git diff --check`, and Android/web exports of 727/407 modules. These results are not final visual acceptance.

On the existing API 36 Pixel 9 Expo Go AVD at 1080×2424, density 420, and font scale 1, Home showed the larger Phase O wordmark and SOS label without clipping. The pre-P Reports capture showed the defect: Retry all remained visible with zero retryable reports and one existing SENT Medical report. The final P capture showed the same report and full server reference with Retry all absent. The two-or-more retryable bulk-action case and individual retry were not exercised.

The saved report remains report 605 with server reference `SOS-5D0E34213C491A38E063020013ACE3BF`. Read-only API readback returned one matching report in `VERIFIED`, with the original Sep 28 timestamp and coordinates `14.676, 121.0437`. Offline native status showed the status-read timeout and did not cache `VERIFIED`. Native Progress continued to show Sent to Operations, Offline, Not needed, and Previous retries 4. Progress action bounds passed the isolated fit check at 52.19 dp each. Native Back and Return home returned to Home with one saved report and queue count zero; Wi-Fi and mobile data ended at 0/0. No new SOS, acknowledgement, retry, deletion, or database write occurred in these phases.

The actual browser at 499×902 used the existing 390×844 phone frame without horizontal overflow. Empty browser Reports showed queue count zero in a separate web store. Widths below 480 px remain unchecked. The [evidence packet](./docs/evidence/uxp02/2026-10-05-mobile-report-and-home-polish/README.md) contains exactly 22 allowlisted native files; source and copied hashes match 22/22, with no extra capture files. The browser screenshots were not saved in this packet.

Owner visual acceptance remains `FAILED_ACCEPTANCE`/open. Category, Details, narrower browser widths, the fresh submission guard, physical-phone use, TalkBack, reduced motion, notification-shade behavior, and final owner reference review remain open. Keep Command Center deferred until mobile acceptance passes and SQL Developer deferred until UXP-02 is finished.

## Current UXP-02 Phase M mobile status identity checkpoint (2026-10-05)

Phase M source work is complete at attempt 2/6. Parent validation passed the targeted tests (28/28), full mobile suite (61 tests across 9 files), typecheck, full lint, contrast at 4.614:1 in normal and pressed states, Android and web exports, and `git diff --check`. The Android and web exports contained 727 and 407 modules. Current `App.tsx` SHA-256 is `BE734E240D51BD51ECE09102EFFBB897E0EF980747E57471AC01C7103D04A1EC`; the Home asset, transmission asset, and frozen implementation hashes remain unchanged.

On the existing API 36 Pixel 9 Expo Go AVD, New report and Return home both measured 137 px (52.19 dp), with 84.95 dp clearance above the bottom navigation. Offline Progress showed Sent to Operations, Offline, Not needed, and Previous retries 4. The offline status capture was taken before the read timed out, so it does not prove an immediate offline error state or cached VERIFIED. The online status showed VERIFIED, with Received and Verified complete and later steps still awaiting. Read-only API readback for existing report 605 remained VERIFIED with its original Sep 28 reported time and coordinates. No new SOS, acknowledgement, retry, or delete occurred in Phase M. Android Back from saved status returned Home with one saved report and queue zero; Wi-Fi and mobile data ended at 0/0.

The [Phase M evidence index](./docs/evidence/uxp02/2026-10-05-mobile-status-identity/README.md) covers 16 allowlisted native PNG and UIAutomator captures with matching source and copied SHA-256 hashes. Browser Home loaded at 499×902, but its queue count zero is separate from native state and does not establish full web acceptance. Expo manifest asset/font and existing web/development warnings remain; no clean-console claim is made. Owner visual acceptance remains `FAILED_ACCEPTANCE`/open. Saved Reports still needs closer reference alignment; the submission guard, physical-phone, TalkBack, reduced-motion, notification-shade, and final owner reference gates remain open. Keep Command Center and SQL Developer deferred.

## Current UXP-02 Phase L connected-delivery checkpoint (2026-10-05)

The authorized WSL update exited `0` and reported that the most recent version was already installed. Docker Desktop restarted and the existing `resqcity-oracle-26ai` container completed startup on its own. Current Docker health is `running/healthy`; read-only SQL*Plus reports `FREEPDB1 READ WRITE`. Sol did not execute `ALTER PLUGGABLE DATABASE`, `OPEN`, or `SAVE STATE`. The owner-password `RESQCITY_APP` connection succeeded read-only. The earlier API/key absence and emulator disconnect were initial-checkpoint facts, not the current Phase L result.

Under the owner's exact authorization, the parent generated a random 32-byte `RESQCITY_JWT_SECRET` only in the existing API process environment. The key was not printed, saved, or committed. The existing already-compiled API ran in owned session 92625 as child PID 22176. Existing operator login and `/me` checks confirmed the operator account had the ADMIN role twice. No account, password, role, schema, source, or persistent service configuration changed.

The parent recovered the existing ResQCity API 36 AVD without wiping or resetting userdata. It reached `boot_completed=1` at 1080×2424, density 420, and font scale 1. Home showed saved count 1 and queue count 1; the sole Reports row was the Sep 28 Medical Emergency saved for retry. Progress showed Saved locally, Offline, Automatic on reconnection, and Previous retries 4. Wi-Fi and mobile data were initially 0/0. The AVD used its default location, 39.23725, -123.15003 ±77 m; the saved payload retained 14.676, 121.0437.

The parent enabled Wi-Fi alone. The first capture named connected-progress was still offline and is not delivery evidence. Later native evidence showed the preserved report as RECEIVED and Online. The sent Reports row and scoped API reads identified report 605, client ID `resqcity-mukqxa6y-rxwm4ssjtz`, server reference `SOS-5D0E34213C491A38E063020013ACE3BF`, and original reported time `2026-09-28T04:27:06.586Z`. The parent acknowledged only that record; the acknowledgement response and a separate readback returned VERIFIED. No additional native report was created or submitted; the existing saved report auto-delivered. No independent database assertion about duplicate count or audit-row count is claimed.

Native Back from the verified Result returned Home with saved count 1 and queue count 0. The parent restored Wi-Fi and mobile data to 0/0. Reopened offline Progress showed Sent to Operations, Offline, Not needed, and Previous retries 4; it did not retain remote VERIFIED. Final Reports retained the same SOS, final Home showed saved count 1 and queue count 0, and the scoped API readback still returned VERIFIED with the original coordinates and reported time. No retry, duplicate report, reset, seed, migration, or data deletion occurred.

The isolated Received and Verified Progress fit checker runs both exited 0. Received New report and Return home measured 52.19 dp and 48 dp high, with 84.95 dp and 89.14 dp navigation gaps. Verified measured the same heights, with 103.24 dp and 107.43 dp gaps. These are bounded hierarchy checks, not a global accessibility pass. The exact 29 allowlisted PNG, UIAutomator XML, and video files were copied unchanged to the [Phase L evidence packet](./docs/evidence/uxp02/2026-10-05-mobile-connected-delivery/README.md). All 29 source and destination SHA-256 pairs matched with no missing, extra, or mismatched files. This connected path does not close owner visual acceptance. The submission guard, physical-phone, TalkBack, reduced-motion, notification-shade, and final reference gates remain open. Canonical status remains `M6_M8_ACTIVE_WIP_VALIDATION`; owner visual acceptance remains `FAILED_ACCEPTANCE`/open. Keep Command Center and SQL Developer deferred.

## Current UXP-02 Phase K native Progress fit checkpoint (2026-10-05)

Phase K attempt 1/6 changes only the `TransmissionRings` maximum from 340 dp to 260 dp. The existing safe-area width clamp and other source behavior remain unchanged. The parent reversed only this cap in memory and reproduced the pre-K `App.tsx` SHA-256 `F2C11698A362F06D4D88FDC589F66CDAF483EDAF75E7C4D88D7C8219A1B873E5`. The current source SHA-256 is `16B1D4C617B77921E1663F7CEC3B75A99A86240B3D952083CE00C51C0BE14669`. The Home and transmission assets remain `03A81E3B6151283E43DF89CBA9C1F4782CFC258AC4770934CB63F3097AC9C12C` and `04B98ABB0982CEB6219E958190F7D8AC9035ED9F98FCEA030F2A0DB2418494A2`.

The pre-K native hierarchy check failed because New report measured 48.38 dp against a 51.50 dp minimum. Return home measured 48 dp against 47.50 dp, and both action gaps above the Reports navigation exceeded 8 dp. The first Reload capture still showed the old 340 dp geometry and failed the same check. Metro file watching was disabled, so that capture is a stale-bundle diagnostic, not a new source repair. The parent stopped only its owned Metro session, restarted installed Expo offline on port 8081 with cache clear, CI mode, and a 768 MiB heap, then captured the current source. The fresh Progress and existing queued Result checks both exited 0. Current Progress measured New report at 52.19 dp with 84.95 dp clearance and Return home at 48 dp with 89.14 dp clearance. The parent reviewed the image; both actions were visible at rest.

Parent typecheck, full lint, 56 tests across 9 files, contrast at 4.614:1 normal and pressed, checker `node --check`, and `git diff --check` all exited 0. Fresh Metro logs reported 854 Android and 440 web source modules. Separate installed-Expo exports produced 727 Android and 407 web modules and both exited 0. Export logs contained `NO_COLOR`/`FORCE_COLOR` warnings; manifest-asset, shadow, and pointer-event warnings were seen in session/runtime logs. This is not a clean-console claim. See the [Phase K validation section](./docs/evidence/uxp02/validation.md#latest-phase-k-native-progress-fit-checkpoint-2026-10-05) and [capture index](./docs/evidence/uxp02/2026-10-05-mobile-progress-fit/README.md) for timing, stale-load, and per-file details.

On the API 36 Pixel 9 Expo Go AVD at 1080x2424, density 420, and font scale 1.0, the parent reviewed Home, Category, Details, Reports, Progress, and the existing Sep 28 PENDING cloud Result. Android Back returned Details to Category to Home and the PENDING Result to Home. Queue count 1 and retry count 4 remained intact. Wi-Fi and data readback stayed 0/0. No SOS was sent, Retry was not tapped, and no live API or Oracle write was observed. Network logs were not captured; normal background fetch effects remain possible. The app ended at Home.

The parent also exercised New report and Return home. New report ran the existing `resetReport` callback, which clears only volatile draft/readback/lastRecord state and returns Home; expecting Category was a verifier mistake. Reopening Progress showed Saved locally, Offline, and Previous retries 4 for the same record. Return home confirmed Home, Saved reports 1, and the SOS button. Queue count 1 and retry count 4 remained unchanged. No queue item was deleted; no SOS, Retry, or deliberate networking action occurred, and no live API or Oracle write was observed. Network logs were not captured, and normal background fetch effects remain possible.

The browser checks cover Home, Category, Details, and a 250-character Review at 360x800, plus current-source Home, empty Progress, and empty Reports at 390x844. The checked states had no horizontal overflow. Web queue count was 0 because browser state is separate from the native queue count 1. Review captures predate the Phase K cap change, which does not affect Review. These results close only the listed viewport checks, not online delivery or full web acceptance.

The current Progress clip was captured with a 6-second command limit. It is H.264 at 1080x2424 with 84 decoded frames and 5.105578 seconds actual duration. Five unaltered full-resolution frames were sampled at 1 fps. Parent analysis found bounded halo variation; region comparisons also found small pixel differences. This is not a whole-screen, performance, accessibility, background, or online-delivery result. The corrected Sep 21 reference remained read-only and was not copied. Overall owner visual acceptance remains `FAILED_ACCEPTANCE`/open. Native online delivery, the submission guard, SENT and status Result Back behavior, reduced motion, notification-shade behavior, full TalkBack, physical-phone use, and final owner reference acceptance remain open. Keep Command Center and Docker deferred until the mobile pass and SQL Developer deferred until UXP-02 is finished.

## Current UXP-02 Home material checkpoint (2026-10-05)

Phase I Home changes passed parent typecheck, lint, 56 tests across 9 files, Android and web exports, normal and pressed contrast at 4.614:1, and `git diff --check`. Android export completed 727 modules. Web export completed 407 modules in 7,169 ms. The final Home asset SHA-256 is `03A81E3B6151283E43DF89CBA9C1F4782CFC258AC4770934CB63F3097AC9C12C`; the transmission asset remains `04B98ABB0982CEB6219E958190F7D8AC9035ED9F98FCEA030F2A0DB2418494A2`.

The parent captured and reviewed the final-art Home at 1080x2424. A successful hierarchy dump confirms 48dp Home targets and a 220dp SOS action. Parent-reviewed native navigation covered Home → Category → Medical Details → Review without sending, plus Android Back through Details, Category, and Home. The parent also reopened the existing Sep 28 PENDING row through Progress and Reports, reviewed the same cloud Result, returned Home, and reopened Progress. Queue count 1 and retry count 4 remained unchanged. No report was sent or retried, and no API, database, queue, permission, device setting, or network state changed.

A bounded native Progress clip is H.264 at 1080x2424 with 90 decoded frames and 5.091189 seconds actual duration. Five unaltered full-resolution frames show measured halo variation within one annulus. This does not establish whole-screen, performance, accessibility, or online-delivery behavior. Thirty-one raw PNG, XML, and MP4 evidence files were copied with matching source and destination SHA-256 values. Overall owner visual acceptance remains `FAILED_ACCEPTANCE`/open, and Command Center remains deferred until mobile acceptance. See [the Phase I evidence index](./docs/evidence/uxp02/2026-10-05-mobile-home-material/README.md) and [UXP-02 validation](./docs/evidence/uxp02/validation.md).

## Current UXP-02 Phase J Details and Review checkpoint (2026-10-05)

Parent independently reversed the Phase J `App.tsx` changes in memory. After correcting an audit that omitted the old `reviewRowText` gap of 2, the reconstructed source matched the pre-Phase-J SHA-256 `1933EB85B55D40111D6AA645A608F37C89FA5EE8A755199D27BB4065BD2DEC03`. Current `App.tsx` SHA-256 is `F2C11698A362F06D4D88FDC589F66CDAF483EDAF75E7C4D88D7C8219A1B873E5`; no source repair was needed. Parent typecheck, full lint, 56 tests across 9 files, action contrast at 4.614:1 normal and pressed, `git diff --check`, and Android and web exports exited `0`. Export results and remaining warnings are in [Phase J validation](./docs/evidence/uxp02/validation.md). Exports do not establish native or owner acceptance.

Parent reviewed the current-source Details, Review, and long-text flow on the API 36 Pixel 9 Expo Go AVD. Android Back and the valid scroll-and-dismiss sequence exposed Continue after the native keyboard initially covered it. No keyboard fix was made. Home still shows Queue 1, and Reports and Progress still show the existing Sep 28 PENDING record with retry count 4. No report was sent or retried, and no API, Oracle, database, queue, credential, network, permission, or device-setting state changed. See the [Phase J evidence index](./docs/evidence/uxp02/2026-10-05-mobile-review-controls/README.md) for per-file limits.

Owner visual acceptance remains `FAILED_ACCEPTANCE`/open. Online delivery states, the submission guard, SENT and status Result Back behavior, reduced-motion and notification-shade behavior, TalkBack, physical-phone use, fresh small-viewport web review, and final reference acceptance remain open. Do not claim reference parity, `DEMO_READY`, or release readiness.

## Milestone 2 boundary

Milestone 2 is the verified Oracle operational-logic and deterministic-data
boundary built additively over the preserved M0/M1 foundation. It includes
public Quezon City reference data, synthetic academic operational fixtures,
five caller-transactional PL/SQL packages, operational views and SELECT-only
queries, and the corresponding contracts and documentation.

M0, M1, and M2 remain complete and preserved. The bounded M3–M5 first slice
now adds the local React Native/Expo SOS flow, durable SQLite queue, NestJS
validation and Oracle-backed persistence, post-commit realtime map alert, and
operator acknowledgement. The first-slice finish review, evidence, and
deferred boundaries are recorded in the [M3–M5 first-slice report](docs/milestones/m3-m5-first-slice-report.md) and [implemented design](DESIGN.md).
This does not claim global completion of every M3/M4/M5 ambition. No production
deployment, publication, or activation is claimed.

## M3–M5 first-slice boundary

The citizen app is a React Native/Expo surface with a durable local SQLite
queue written before transmission, distinct sent/pending/error states, retry,
and status/history read-back. NestJS owns validation, idempotency, transaction
ownership, and safe error mapping; the existing Oracle `PKG_SOS` package owns
the report and acknowledgement business boundary. A post-commit Socket.IO
event updates the command center without a manual refresh.

The command center is a map-first MapLibre surface with a georeferenced
Quezon City boundary, stored-coordinate markers, floating queue, inspector,
timeline, overlays, and screen-fixed HUD. Rail/marker selection smoothly
`flyTo`s the selected report while retaining the marker DOM; the fixed
full-map crosshair/reticle is removed. Weather/rain radar is truthfully
provider-unavailable and deferred to M11. Unsupported dispatch, contact,
request, notes, and media actions remain unavailable rather than placeholder
claims.

The complete local evidence and finish verdict are in the [M3–M5 first-slice report](docs/milestones/m3-m5-first-slice-report.md); the implemented visual world is in [DESIGN.md](DESIGN.md).

## M6–M8 active checkpoint

### Current continuation verification (2026-09-22)

- Oracle `resqcity-oracle-26ai` is healthy on `FREEPDB1`; migration ledger versions `1`, `2`, and `3` are each present once. Contracts `005`, `006`, and `007` pass; Spatial metadata/index counts are `8/8`, invalid objects are `0`, and temporary privileges/helpers/browser users are `0`.
- The authenticated M8 live harness passes `10/10`, including transaction rollback, idempotency, concurrency, and atomic dispatch/resource issuance. Oracle and Spatial/VECTOR health endpoints pass.
- Current regression evidence is API e2e `50/50`, command-center unit `104/104`, command-center Playwright e2e `59` passed/`76` skipped, mobile `21/21`, root `pnpm test` `284` total, database source contracts `20` tests, and clean workspace typecheck/lint/build checks.
- Pre-push verification on 2026-09-20 repeated the complete workspace suite, live M8 harness, database source contracts, Oracle health/Spatial/VECTOR probes, and localhost command-center HTTP check with passing results.
- Final Microsoft Edge headless acceptance ran at `1920x1080` against the real local API and Oracle with the local synthetic operator ADMIN account. Synthetic report `SIM-SOS-062` (id `302`) moved from UI `Received` through an HTTP `200` acknowledge to UI/API `Verified`/`VERIFIED`; the state persisted through reload and realtime disconnect/reconnect, the selected reference was preserved, a reconnect snapshot was observed, and console errors were empty. Geometry was queue `x76 y80 width272`, map `x360 y80 width1216`, inspector `x1588 y80 width320`; map share was `67.3%` excluding gutters (approximately `66.4%` including them), with visible canvas and no horizontal overflow. Direct Oracle readback confirmed `VERIFIED`, one `MARK_VERIFIED` audit record by `operator`, and zero temporary owner privileges. Earlier authenticated Edge checks at `1920x1200` and `2560x1440` also had no viewport overflow; the temporary account/profile was cleaned up afterward.

The bullets below are the historical 2026-09-17 checkpoint and are retained for
recovery context; the current verification above supersedes their open-state
claims where the live evidence now exists.

- Fresh 2026-09-17 local checks: database source tests `16/16`; serialized API `154/154`, command-center `23/23`, mobile `21/21`, and API e2e `46/46`; workspace typecheck/lint and API/command-center production builds pass. An initial parallel API run had two setup timeouts; the full serialized rerun passed.
- CP1–CP5 and CP7 local code exists, but all required real-Oracle and authenticated cross-app gates remain open. CP6 command-center implementation and browser validation have not started.
- Earlier live migration retries proved the temporary direct `CREATE TABLE`/`CREATE SEQUENCE` privileges allow eight valid Spatial indexes. Later retries exposed unqualified Oracle object dereferences and SYS-to-`MDSYS.SDO_GEOM` invoker-rights `ORA-06598`; source fixes and the exact owner-owned validation helper's live probe passed. The final complete migration, SQL contracts `005`/`006`/`007`, and live M8 harness have not passed.
- The last observed SQL state before the final restore attempt had migration version `3` absent and both temporary direct privileges revoked. A final clean-snapshot restore was started, but its process handle was no longer available and Docker Desktop's Linux engine was down on 2026-09-17; the current active-volume contents and Oracle runtime status are therefore **unknown**, not assumed clean or partial. Do not start the database or rerun migration until the exact volume is inspected.
- Preserved snapshots were previously byte-verified; their current availability must be reconfirmed when Docker returns. The migration source contract now passes `10/10` and contains no executable grant or revoke.
- No M6–M8 completion or release claim is made, and no secret is recorded.

## Auxiliary UXP-02 presentation checkpoint (2026-09-24)

- The Command Center and mobile use near-black surfaces with faint-blue structure. The unmasked Command Center was reviewed at `1920x1080`; the mobile web preview was refreshed, and the native app was reviewed in Expo Go on an Android API 36 emulator.
- Mobile's persistent Progress tab retains the truthful local queued/sent SOS status after navigation. The emulator check returned to Progress with a synthetic report still queued while the API and Oracle were stopped; the fixture was removed afterward.
- Mobile tests passed `30`; Command Center tests passed `106`, visual checks passed `11` with `24` viewport-scoped skips, and E2E checks passed `60` with `80` viewport-scoped skips. API E2E passed `50`; serialized API unit tests passed `159`. Root typecheck, lint, build, Android export, and web export passed. The implementation run had two API timeouts before its serialized rerun. The 2026-09-24 pre-push recheck had one default-worker API timeout; the isolated API test and full API suite with two workers then passed `159/159`.
- The final UXP-02 pass did not rerun the M8 live write harness or SQL contracts `005`/`006`/`007`. Physical-phone, TalkBack, large-text, and true device-offline acceptance are not claimed. Full results and screenshots are in [UXP-02 validation](./docs/evidence/uxp02/validation.md).

## Auxiliary UXP-02 latest mobile metadata checkpoint (2026-10-04)

Phase F adds source-grounded metadata typography/color changes and a parent-verified native follow-up. No lifecycle or acceptance state changes: `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION`, owner visual acceptance remains `FAILED_ACCEPTANCE`/open, and the historical `UXP2_DEMO_READY_IN_SANDBOX` marker remains only the 2026-09-24 sandbox demo.

- Parent observed Progress Saved/Offline values in neutral `#F7FBFF` with the offline-warning icon retained; bounded pixel regions showed no old green/amber value tint. Details count was exercised `1→2→1`, then Continue → Review without sending. Android Back traversed Review → Details → Category → Home; an existing Reports row opened the queued cloud Result and Back returned Home. The original Sep 28 synthetic `PENDING` record (queue 1, retryCount 4) was preserved.
- A real native Expo Go review on the existing API 36 Pixel 9 AVD (1080x2424, density 420, font scale 1.0) measured 38 visible controls across Home/Category/Details/Progress/Reports/Review, all at least 48dp. Expo Tools developer chrome was excluded; this is not a full accessibility review. Wi-Fi/data readback was 0/0. No SOS, Retry, queue clear, API/Oracle write, permission change, or clock change occurred.
- Parent independently ran typecheck, full mobile tests (48/8 files), lint, contrast (4.614:1 normal/pressed), and `git diff --check`, all exit 0. Serial Android/web exports also exited 0 (726 modules/37,292 ms; 333 modules/18,042 ms). Thirty allowlisted PNG/XML captures were copied unaltered; all 30 source/target SHA-256 pairs match. `refined-startup` is only a splash diagnostic. See [Phase F validation and capture index](./docs/evidence/uxp02/validation.md#latest-phase-f-mobile-metadata-checkpoint-2026-10-04) and [raw capture hashes](./docs/evidence/uxp02/2026-10-04-mobile-metadata-polish/README.md).
- Remaining mobile gates are native SENT/RECEIVED/VERIFIED/error/fallback, fresh offline save-before-send/online delivery, submission-guard and SENT/status Result Back, full TalkBack, physical-phone, unverified reduced-motion, and owner reference acceptance. Command Center/Docker then root/Oracle/release checks remain deferred. No full native, parity, cross-app, `DEMO_READY`, or release claim.

## Earlier UXP-02 Android Back checkpoint (2026-10-04)

The owner-selected current routing is the configured primary session (Astra requested) as orchestrator/validator and one serial Luna writer. This is an additive routing clarification, not a milestone or state promotion. `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION`, and owner visual acceptance remains `FAILED_ACCEPTANCE`/open. The historical `UXP2_DEMO_READY_IN_SANDBOX` marker remains only the 2026-09-24 sandbox demo.

- The owner's Oct 4 contextual approval authorized the narrow Android Back adapter to reuse existing in-app destinations. Parent independently confirmed native Details→Category→Home, Review→Details→Category→Home, Progress→Home, Reports→Home, queued PENDING Result→Home, and Home→Android launcher exit. With Gboard visible, the first Back only hid the IME and stayed on Details. A normal warm Expo link returned Home.
- The existing Sep 28 synthetic `PENDING` report (`retryCount` 4, queue count 1) remained intact through the checks. Parent opened that existing row from Reports to the queued cloud Result surface; Back returned Home. No SOS send, retry, queue clear, live API submission, or Oracle write occurred. Submission-guard and SENT/status Result Back behavior remain unverified.
- Evidence is unmodified native Expo Go on the existing API 36 Pixel 9 AVD, physical 1080x2424 / density 420 / font scale 1.0; it is not a physical phone or standalone APK. Captures include baseline, recovered screens, IME Back sequence, and diagnostics; the startup/SystemUI ANR and launcher captures are explicitly not successful app states. All 52 allowlisted PNG/XML files in the new evidence folder were copied byte-for-byte; every source existed and all source/target SHA-256 pairs matched. See [the native Back capture index](./docs/evidence/uxp02/validation.md#latest-native-android-back-checkpoint-2026-10-04) and [raw evidence index](./docs/evidence/uxp02/2026-10-04-mobile-back-polish/README.md).
- Phase E-B mobile regression, full mobile suite, typecheck, lint, contrast check, and `git diff --check` passed as previously recorded. Android export (726 modules in 47,605 ms) and web export (333 modules in 19,753 ms) exited `0`; these checks do not establish full native acceptance. The AVD used the existing app data; no account, permission, clock, API, database, or Git state was changed.
- Remaining mobile gates: owner reference acceptance; native SENT/readback/error/fallback and fresh offline save-before-send/online delivery; Back during submission guard and SENT/status Result; full TalkBack and physical-phone checks; reduced motion where unverified. Command Center/Docker remain deferred. Current CC/browser/API/operator, root/Oracle, and release gates follow only after mobile acceptance; SQL Developer remains deferred. No full native, TalkBack, parity, cross-app, `DEMO_READY`, or release claim is made.

## Earlier UXP-02 contrast and native input checkpoint (2026-10-04)

The serial mobile evidence checkpoint crossed midnight in Asia/Manila. It adds no milestone and changes no canonical lifecycle state. `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION`; owner visual acceptance remains `FAILED_ACCEPTANCE`/open. The existing `UXP2_DEMO_READY_IN_SANDBOX` marker remains only the historical 2026-09-24 sandbox demo.

- Parent independently verified the pressed emergency-primary text contrast before and after its one-property fix: the RED check measured normal `4.614:1` and pressed `3.391:1` (exit `1`); after the fix both states measured `4.614:1` (exit `0`). Fresh mobile typecheck, full lint, 30 tests across 8 files (started 23:31:13 on Oct 3, Asia/Manila), Android export (726 modules in 49,549 ms), web export (332 modules in 16,376 ms), and `git diff --check` all exited `0`.
- The only source change in this slice binds `primaryButtonPressed.backgroundColor` to existing `COLORS.red`; shadows, ordinary overrides, semantic theme, callbacks, labels, and navigation remain unchanged. After restarting Expo Go without clearing app data, the parent sampled normal and held native button surfaces as `#D92D35`. Releasing the held Continue action reached Review without sending.
- On the existing API 36 Pixel 9 AVD at physical 1080x2424, density 420, font scale 1.0, the parent exercised native people count 1 with decrement disabled and 99 with increment disabled; an extra increment remained at 99. The actual message input retained 250 characters (10 `A`, 240 `B`); an attempted 251st `C` was rejected. The keyboard displayed a floating handwriting toolbar, so this does not establish an unobstructed or general keyboard-layout pass.
- The existing Sep 28 synthetic `PENDING` report (`retryCount` 4, queue count 1) survived app restarts and Home → Progress → Reports navigation. No new SOS, retry, queue clear, live API submission, or Oracle write occurred. An initial startup hierarchy was still on the splash screen and was rejected; later captures confirmed the actual Home screen and preserved queue. The emulator was restored to physical size, density, font scale 1.0, and Home. Wi-Fi/data remained disabled; Metro on port 8081 was the only listener. HTTP 8081 returned the ResQCity page without directory listing. No global configuration, database, or permissions changed.
- Android Back from Details while the native input method was visible returned to the Android launcher; at that checkpoint the app had no hardware Back handler, and the owner decision was unanswered. This is a historical observation superseded by the later authorized adapter and native-path checkpoint above; the earlier capture itself remains unchanged.
- Exactly 24 named files (12 PNGs and 12 XML files) were copied byte-for-byte to [the Oct 4 mobile contrast evidence](docs/evidence/uxp02/validation.md#earlier-mobile-contrast-and-native-input-checkpoint-2026-10-04); all source files existed and all source/target SHA-256 pairs matched. The `contrast-details`, `continue-held`, and `post-ime-diagnostic` captures are stale/failure diagnostics only, not acceptance evidence.
- Remaining mobile gates: owner reference acceptance; the Android Back decision; native SENT/RECEIVED/VERIFIED/error/fallback and fresh offline save-before-send/online delivery; full TalkBack and physical-phone checks; reduced-motion checks where not independently tested. Command Center and Docker remain deferred until the mobile pass. After the mobile pass, continue Command Center 1920px/browser/API/operator validation, then root/Oracle reconciliation and release review. SQL Developer remains deferred. No full native acceptance, overall parity, cross-app pass, `DEMO_READY`, or release claim is made.

## Auxiliary UXP-02 refined mobile-only checkpoint (2026-10-03)

This Oct 3 checkpoint records the refined mobile native review and checks at that time. The Oct 4 checkpoint above supersedes its pressed-contrast and count/message-boundary open-state claims; its earlier captures and palette observations remain historical. No milestone or canonical state changes here.

- The owner's current sequence is MOBILE ONLY, then Command Center only after the mobile pass, to reduce PC pressure. Canonical `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION`; current owner visual acceptance remains `FAILED_ACCEPTANCE`/open. The historical `UXP2_DEMO_READY_IN_SANDBOX` marker remains only the 2026-09-24 sandbox demo.
- Parent-verified mobile typecheck, full lint, 30 tests across 8 files (test run began at 21:19:46 Asia/Manila), Android export (726 modules; 42,642 ms), web export, and `git diff --check` all exited `0`. Presentation-only slices refined transmission glyph/typography, category accents/weight, restrained inset surfaces, and the Details Continue chevron/highlight. Queue, status, callbacks, API mappings, and transmission semantics were preserved.
- Native evidence on the existing API 36 Pixel 9 Expo Go AVD, with app data preserved, shows the SOS control at 578x578px (0% axis difference; 220dp), category margins 53px/52px, and all eight mappings. At 360x800 (945x2100, density 420), Continue is fully visible after a small scroll at `(53, 1837, 893, 1984)` (147px / 56dp); this latest chevron proof is at font scales 1.0 and 1.3. All categories fit at normal text; at large text, labels wrap. Progress utility actions need a small scroll. No horizontal clipping was seen; no no-scroll or DOM-width claim is made.
- The existing Sep 28 synthetic PENDING report (retryCount 4, queue count 1) survived navigation/restart. Details 1→2→1→Continue→Review was exercised without sending. No new report, retry, SOS send, queue clear, API submission, or Oracle write occurred. No fresh offline submission, online delivery, SENT/readback, or fallback path was tested.
- A separate parent-computed accessibility check found emergency-primary pressed-state text contrast of `3.391:1` (`#F7FBFF` on `#FF3B42`) at 16dp bold, below the `4.5:1` target; the normal red state is `4.614:1`. This remains a pending source fix; normal-state captures do not establish pressed-state contrast.
- Twenty-two PNGs and 24 UIAutomator XML files (46 total) were copied byte-for-byte from the allowlisted Temp evidence set and SHA-256 matched. The unmodified Sep 21 reference hash remains `91C2D26F23032A56427455C06DAD80CDE9E079698333A9BA77EC77D21BED12F0`. `talkback-live` is a permission-prompt interruption diagnostic, not an app acceptance capture: first-run Android Accessibility Suite UI interrupted traversal; no permission or service preference change was retained.
- The task-started Next session was stopped and Docker Desktop stopped cleanly; no container/database changes occurred. Mobile Metro on 8081 and the existing AVD remain. HTTP 8081 returned the ResQCity page without directory listing; ports 3001, 3000, and 1521 had no listener. The in-app browser URL-policy restriction remains; the owner's normal fresh-link attempt did not load. No bypass, login/reset, or account change occurred.
- Remaining gates include fixing the pressed-state primary CTA contrast; owner mobile reference acceptance; fresh native SENT/RECEIVED/VERIFIED/error/fallback and online-delivery/offline-save paths; full TalkBack speech/focus and physical-phone checks; untested count-99/message-250 boundaries and system Back/reduced-motion checks; then current Command Center 1920px/browser/API/operator, root/Oracle reconciliation, and release review. SQL Developer remains deferred. No full native acceptance, overall parity, cross-app pass, `DEMO_READY`, or release claim is made.

See the [latest refined mobile capture index](./docs/evidence/uxp02/validation.md#refined-mobile-captures-2026-10-03) and the [continuation Run Packet](./docs/design/uxp02-mobile-reference-continuation.md).

## Earlier UXP-02 resumed/native checkpoint (2026-10-03)

The owner resumed the existing UXP-02 workstream on 2026-10-03; this adds no milestone and changes no canonical lifecycle state. `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION`; current owner visual acceptance remains `FAILED_ACCEPTANCE`/open. The `UXP2_DEMO_READY_IN_SANDBOX` marker above remains only historical 2026-09-24 sandbox evidence.

- Parent-verified mobile checks passed: typecheck, full lint, 30 tests across 8 files, Android export, and web export (all exit 0; the test run began at 19:02:33 Asia/Manila). Parent directly reviewed the changed files, outputs, and renders.
- Actual Android Expo Go proof used the existing API 36 Pixel 9 AVD, preserving app data. At 1080x2424/density 420 (about 411dp wide), the numeric SOS surface rendered square at 575x575px (0% axis mismatch, within the existing 3% check; the old render was 575x747px / 23.025%). Category outer margins were 53px left and 52px right, and all eight category mappings remain intact.
- At default font scale 1.0, Details Continue is fully visible; the 48dp outlined people controls were exercised 1→2→1→Continue→Review without sending. Progress reopened the existing Sep 28 synthetic PENDING record with retryCount 4 and queue count 1; the existing Reports record was reviewed. No new report, retry, SOS send, queue clear, live API submission, or Oracle write occurred.
- At font scale 1.3, Home, Progress, Details, and Reports wrap readably; Details scroll reveals the full Continue action. On native 360x800 (temporary 945x2100 at density 420), all eight category buttons fit; Details Continue and Progress utility actions require a small native scroll. No horizontal clipping was seen; no measured DOM-width or no-scroll claim is made. Display size was restored to 1080x2424 and font scale 1.0, read back, and left at Home.
- Parent-verified Command Center checks passed: typecheck, full lint, 106 tests across 18 files (test run began at 19:16:34 Asia/Manila), and `git diff --check`, all exit 0. Six structural palette roles match mobile; served CSS and HTTP 200 on ports 8081 and 3001 were confirmed. API port 3000 had no listener.
- Old in-app browser error pages remain subject to the URL-policy restriction; only their metadata was read after reconnect and a normal owner-open of the HTTP links was requested. No alternate browser route was used. No live operator/1920px Command Center review is claimed.
- The 11 existing screenshot-baseline changes and `maxDiffPixels: 30` threshold predate this turn; neither was changed nor accepted anew. `apps/api`, `database`, `apps/mobile/src/sos`, and `pnpm-lock.yaml` were not changed. The updated/added source remains uncommitted on the existing WIP branch; no Git publication, Docker change, credential storage, API or database write, or secret access occurred.
- Thirty-nine original evidence files (21 PNG captures and 18 UIAutomator XML files) were copied unaltered and SHA-256 matched against their Temp originals. See [UXP-02 validation and native capture index](./docs/evidence/uxp02/validation.md#native-captures-2026-10-03).
- Remaining gates include fresh native SENT/readback/fallback, an actual device-offline/online-delivery path, physical-phone and TalkBack checks, full owner reference acceptance, live/current browser and 1920px Command Center review, API/operator proof, root/Oracle reconciliation, and release review. No overall parity, full native acceptance, `DEMO_READY`, cross-app pass, or release is claimed. SQL Developer setup remains deferred.

## Auxiliary UXP-02 WIP progress checkpoint (2026-10-02)

### Earlier checkpoint at 12:24 Asia/Manila

This checkpoint is superseded for mobile scope by the 14:20 mobile-only evidence below. Its earlier Command Center and environment observations remain historical for this continuation.

- UXP-02 remains the existing presentation-only workstream; no new milestone is opened. Canonical `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION`. Current owner visual acceptance is `FAILED_ACCEPTANCE`/open; the `UXP2_DEMO_READY_IN_SANDBOX` marker above is only the historical 2026-09-24 sandbox demo.
- Mobile presentation work saved in progress: layered navy replaces the low-chroma secondary palette; Home, category, and transmission screens have adjusted density and typography; unavailable citywide data is stated factually; report and incident wording is distinguished; Saved Reports has a centered heading and separated metadata, status, and retry actions; duplicate bulk retry is suppressed when only one row is retryable.
- Command Center presentation work saved in progress: layered navy tokens and map grading, calmer type and borders, and an Overview readiness layout. A CSS-module compilation correction moved the `html` rule into global styles. No change was made to `apps/api`, the database, or the `src/sos` transport domain.
- The existing 11 screenshot-baseline changes and `maxDiffPixels: 30` LiveOps tolerance are saved in-progress assets, not final visual approval. Mobile typecheck/lint passed and its test run passed `30` across `8` at 12:24:27 on 2026-10-02. Command Center typecheck/lint and unit tests passed, with `106` tests across `18`, earlier in this continuation. The final targeted Command Center visual result was not recovered, so no visual pass is claimed. The historical Command Center E2E result of 60 passed/80 skipped predates the latest type edits and is not current final acceptance.
- Sol's 2026-10-02 in-app browser review covered mobile Home, category, details, review, empty Progress, and empty Reports at `390x844`, plus Home at `360x800`. DOM widths measured `390/390` and `360/360` with no horizontal overflow. At that review, the presentation had a near-black canvas, 24px wordmark, centered category/details/review headings, thinner SOS rings, small azure accents, and Home Demo location/Citywide services/active navigation surfaces matching readiness-card navy `#061624`; Review rows had 12px padding, rounded borders, and nonshrinking icons. The Home card measured `rgb(6, 22, 36)` and the Review icon had a 12px inset. The actual Expo app opened, rather than a directory listing. Local servers on ports `3001` and `8081` were listening. That Home capture predates the later SOS-artwork refinement below.
- No submission was performed during the current browser review and the browser queue was empty. Post-patch queued/sent states, populated Reports, and persistence after submission therefore remain visually unverified; current Reports review covered only its empty state. Historical 2026-09-28 evidence separately covered an offline synthetic SOS returning Home → Progress with the cloud-queued view retained at `390x844`, and no horizontal overflow at `360x800`; Home, category, details, review, queued, and Reports were inspected, as were the Command Center ready map at `1920x1080`, Overview, and Resources. That is historical work evidence, not fresh native proof.
- Docker Desktop failed to start and its daemon pipe was absent on readback, blocking operator login/API/Oracle live proof. Reload of the old-error Command Center browser tab was denied by security policy; manual open was requested and no workaround was used. The current native app after the latest edits, physical-phone use, TalkBack, large text, and the full final visual-baseline suite remain unverified. The 2026-09-24 fixture-cleanup note above is historical: a later 2026-09-28 emulator run retained a synthetic queued record, and the emulator was stopped rather than cleared. No database writes, commit, or push were performed for this 2026-10-02 evidence update.

### Latest mobile-only evidence at 14:20 Asia/Manila

- At the 14:20 mobile checkpoint, the test run started at 14:20:20 and completed with `30/30` tests across `8` files. Mobile typecheck, lint, Android/web exports, and `git diff --check` completed afterward, each with exit `0`; those results supersede the 12:24 checks but predate the subsequent Home-artwork refinement. Five serial slices cover Home, the remaining screens, refinements, image fallback, and queued-screen density.
- Sol inspected the final mobile files, images, and rendered screens at `390x844` and `360x800`. The measured document widths matched both viewports, with no horizontal overflow. The `390x844` review fit all tested actions. At `360x800`, utility actions need a small vertical scroll; the existing `ScrollView` remains available. No no-scroll claim is made.
- Measurements and presentation: actions are at least `48dp`; the live SOS control is `220dp`; the wordmark is `29px`; category icons are `44px` with two-line `16px` labels; and the details input accepts up to `250` characters. The lower people-count value `1` was exercised in the UI; the upper value `99` was checked from source only and was not exercised onscreen. Home, category, details, and review have captures at both widths.
- An isolated anonymous Playwright session, `uxp02-mobile-isolated-20261002`, intercepted or blocked all `/api/**` requests. Its offline synthetic SOS was saved as `PENDING`; Home to Progress retained the queued view. A prior online reload check retained its synthetic record. A mocked status sequence showed `RECEIVED`, then `VERIFIED`, while four future timeline stages remained `Awaiting`. After the density repair, the third synthetic record reopened through Home to Progress; populated Reports showed three synthetic records, one pending and two mock-sent. No real API or database write occurred.
- The owner's actual in-app browser remains on Home with Queue `0`; no owner submission was made. Sol closed the disposable Playwright session after capturing evidence. No user profile reset or queue clearing occurred. The earlier 2026-09-28 synthetic native queue remains preserved.
- Transmission rendered with its normal artwork and with a forced `404` plus local View-ring fallback in a separate isolated runtime check. The linked `queued-asset-fallback-final-390.png` is the post-repair natural offline first-visit fallback, not a forced-`404` screenshot; `queued-cold-web-asset-failure-390.png` is the pre-repair natural offline failure. The repair adds no transport or prefetch behavior. The [mobile reference continuation](./docs/design/uxp02-mobile-reference-continuation.md) records the sole Sep 21 reference, measured layout, mocked-flow boundaries, native attempts, and [linked captures](./docs/evidence/uxp02/validation.md).
- Two bounded native attempts ended before the app opened: quick boot returned `DEAD_OBJECT`; cold boot reached `bootcompleted`, then Android System UI stopped responding. The emulator was stopped without an app-data reset. The local-only System UI failure capture `docs/evidence/uxp02/2026-10-02-mobile-reference/native-system-ui-anr.png` records the failure, not native app acceptance. Physical-phone, TalkBack, large-text, true device-offline, and current native review remain open.
- This mobile-only pass did not touch Command Center or Docker. The full Command Center, root, Oracle, and release gates remain open. `apps/api`, `database`, `apps/mobile/src/sos`, and `pnpm-lock.yaml` are unchanged. No commit or push was performed. Current owner visual acceptance remains `FAILED_ACCEPTANCE`/open; no reference parity or `DEMO_READY` claim is made.

### Subsequent Home SOS artwork refinement (2026-10-02; independent render pending)

- A sixth serial presentation slice refined only deterministic SOS-home geometry: a narrow warm bevel, subtly recessed dark-red edge, focused upper-arc gloss, deeper lower-red falloff, and quieter outer rings. The live `220dp` Pressable and its text/behavior were not changed.
- `node docs/evidence/uxp02/generate-mobile-reference-artwork.mjs` exited `0`. The generated asset is `584×584` RGBA (`292dp` composition) with corner alpha `0`, an opaque core, and low-alpha surrounding geometry. The inner-bevel sample was `[252, 221, 217, 255]`. Regeneration preserved the required `transmission-rings.png` SHA-256 `04B98ABB0982CEB6219E958190F7D8AC9035ED9F98FCEA030F2A0DB2418494A2`.
- A post-regeneration mobile typecheck remains active as session `47109` after one bounded 30-second wait; no exit result is claimed. Lint, tests, and exports have not been rerun after this asset change. The final read-only `git diff --check` exited `0` after this state update.
- The 19 image files in the 14:20 evidence set were hash-matched by Sol against their originals; they are evidence copies, not new reference input. Every listed Home capture predates the current asset refinement. Sol's independent render and fresh app evidence remain pending.
- Canonical `STATUS` and owner acceptance are unchanged: `M6_M8_ACTIVE_WIP_VALIDATION` and `FAILED_ACCEPTANCE`/open. Native/System UI, accessibility, current Home render, and reference-parity gates remain open. No `DEMO_READY` or overall-pass claim is made.

## Repository and Git boundary

- Local WIP branch: `codex/uxp02-visual-unification`; the existing `main` branch remains the stable M3–M5 snapshot.
- GitHub origin: `https://github.com/jieuneun1999/ResQCity.git`.
- GitHub visibility: `PRIVATE`; default branch: `main`.
- Current UXP-02 presentation implementation checkpoint `40c57d1a0b83cabf1561a38b862ac73b724c53e0` is pushed to private `origin/codex/uxp02-visual-unification`; this state-document successor intentionally does not self-record its own future hash. This remains an unreleased progress snapshot.
- The selected 2026-10-06 curated source and documentation WIP on `codex/uxp02-visual-unification` is owner-authorized for external repository/GPT review from baseline HEAD `61ab5f59e37ad80db12fd4759ae4a3359b87d33b`, despite the documented Live Operations visual failure. Git history and remote readback identify its actual commit and publication state; this document records the baseline, not an anticipated hash. See the current UXP-02 checkpoint above.
- Earlier M6–M8 implementation checkpoint `83f23e0f5da7ec0562c2c15262ad5895fa0ef56d` is pushed to private `origin/codex/m6-m8-wip` and remains an unreleased progress snapshot.
- The immutable M3–M5 first-slice implementation snapshot is commit `90d4f1af84a3c9f3ed83ac4dba6504a2c83d393f`.
- That M3–M5 implementation commit is pushed to private `origin/main`, and `git ls-remote origin refs/heads/main` matched the exact hash.
- The exact immutable M2 implementation snapshot is commit `3c0dbc4bae4613c62e441dcfa36798209b2979a8`.
- The M2 implementation commit remains the predecessor/history boundary. This state/documentation transition is a successor to the M3–M5 implementation snapshot and intentionally does not self-record its own future hash.
- No production deployment, publication, or activation is implied by the repository boundary.
- No password, credential, token, or secret is recorded in this state file.

## Oracle AI Database 26ai Free

- Container: `resqcity-oracle-26ai`; network: `resqcity-dev`.
- Official image: `container-registry.oracle.com/database/free:latest`.
- Image digest: `sha256:f988b0c04c4c386cd306a2a914c0d7a9702d83acc31b064a28ad8eb6278a8fba`.
- Historical loopback binding: `127.0.0.1:1521->1521`; current local verification confirms the container is healthy and `FREEPDB1` is read/write.
- Last observed PDB before the interrupted restore: `FREEPDB1`, `READ WRITE`; migration versions `1` and `2` present and version `3` absent; both temporary direct privileges revoked. This is **not** a current-state claim.
- The last verified clean version-2 baseline had a finite `RESQCITY_APP` quota of `128 MiB` with approximately `20.8 MiB` used, `50` tables, `10` valid views, `5` valid package specifications and bodies, `204` indexes, `99` foreign keys, `538` enabled/validated constraints, and `0` invalid objects.
- The M0 probe table and its rollback evidence are preserved in the clean snapshot; no new M0 runtime claim is made from the currently unverified active volume.

## ResQCity-local n8n Community

- Container: `resqcity-n8n`; network: `resqcity-dev`.
- Image: `docker.n8n.io/n8nio/n8n:2.36.9`.
- Image digest: `sha256:a9e2e3c8006ed453238266669ea1274be7136f515abe290a2f75a0ab9044c93d`.
- Loopback binding: `127.0.0.1:15679->5678`; state: `running`; health: `healthy`; restart count: `0`.
- Health endpoint: `GET /healthz` returned `200 {"status":"ok"}` during verification.
- Workflow: `Verify ResQCity Oracle via NestJS` (`7e3b9f85-2f94-4ca3-8a34-4a9f5d7c2e61`).
- The M0 workflow remains an inactive/manual two-node flow: Manual Trigger → HTTP Request, posting to the NestJS Oracle feasibility endpoint.
- The controlled live feasibility execution previously passed with `status: ok` and `deletedRows: 1`; no new production workflow activation is claimed.

## M2 canonical artifacts

The M2 implementation and evidence are represented by these artifact groups:

- [M2 implementation plan](./implementation/ResQCity_Milestone_2_Full_Implementation_Plan.md) and [frozen concept](./implementation/ResQCity_Project_Concept_Frozen_Implementation.md).
- [Normal M2 migration](database/migrations/002_m2_operational_logic_and_seed.sql) and the [manual recovery artifact](database/migrations/manual/002_m2_resume_known_partial_ddl.sql) for the exact known partial-DDL, zero-seed, version-2-absent state.
- Four additive [schema fragments](database/schema/004_m2_public_reference_tables.sql), [operational extensions](database/schema/005_m2_operational_extensions.sql), [dispatch/resource bridge](database/schema/006_m2_dispatch_resource_allocations.sql), and [indexes](database/schema/007_m2_indexes.sql).
- Five [caller-transactional package artifacts](database/procedures/001_pkg_audit.sql), `PKG_SOS`, `PKG_INCIDENT`, `PKG_RESOURCE`, and `PKG_DISPATCH`.
- [M2 operational views](database/views/002_m2_operational_views.sql) and the [ten canonical M2 queries](database/queries/m2/001_sos_inbox.sql) through `010_hospital_directory.sql`.
- [Public-data manifest](docs/data/m2-public-data-manifest.md), [source manifest](database/seeds/source/manifest.json), official [source snapshots](database/seeds/source/), and [public seeds](database/seeds/public/).
- [Synthetic seeds](database/seeds/synthetic/) for academic users, response assets, resources, incidents, SOS reports, dispatches, history, evidence, and audit fixtures.
- Four Oracle contracts: [M1 schema](database/tests/001_m1_schema_contract.sql), [M2 schema](database/tests/002_m2_schema_contract.sql), [M2 business logic](database/tests/003_m2_business_logic_contract.sql), and [M2 seeds](database/tests/004_m2_seed_contract.sql).
- [M2 operational ERD](docs/erd/m2-operational-erd.md) and [M2 implementation report](docs/milestones/m2-implementation-report.md), with the M1 ERD and runbooks retained as the foundation.

The existing M0 artifacts remain canonical and are preserved:

- [README.md](./README.md);
- [oracle-feasibility.service.ts](apps/api/src/oracle-feasibility.service.ts);
- [oracle-feasibility.service.spec.ts](apps/api/src/oracle-feasibility.service.spec.ts);
- [oracle.controller.ts](apps/api/src/oracle.controller.ts);
- [000_m0_oracle_probe_bootstrap.sql](database/migrations/000_m0_oracle_probe_bootstrap.sql);
- [n8n compose](docker/n8n.compose.yml);
- [n8n workflow](n8n/workflows/verify-resqcity-oracle.json);
- [MapLibre view](apps/command-center/components/map-view.tsx);
- [Map configuration](apps/command-center/lib/map-config.ts);
- [Expo shell](apps/mobile/App.tsx).

## M1 foundation retained for continuation

M1 remains the additive Oracle DBMS foundation: migration version 1,
normalized core/reference schema, integrity constraints, indexes, audit fields,
initial views, ERD, and runbooks. Its eighteen M1 tables and four original
views remain available beneath the M2 additions. M1's exclusions were not
silently promoted: later application integration, graph/vector/RAG/AI,
authentication implementation, deployment, and production spatial behavior
remain deferred below.

## Public/reference observations

- Dataset sources: `6`.
- QC districts: `6`.
- Barangays: `142`; population checksum: `3,084,270`.
- Barangay aliases: `431`.
- Hospitals: `11`.
- Public evacuation rows: `422` (`415` flood/fire plus `7` earthquake).
- Operational evacuation centers: `24` (`4` per district).
- Evacuation-center hazard mappings: `48`.
- All six official snapshot SHA-256 values are verified by the manifest/source test; see the [M2 public-data manifest](docs/data/m2-public-data-manifest.md) rather than duplicating the hashes here.
- Public source spelling, PSGC normalization, alias reconciliation, and the synthetic operational-field warning remain documented by that manifest.

## Synthetic observations

- Users / citizens / devices: `26 / 20 / 24`.
- Teams / responders / capabilities / vehicles: `12 / 48 / 96 / 18`.
- Resources / inventory / movements: `13 / 108 / 61`.
- Incidents / SOS reports / incident-report links: `24 / 66 / 60`.
- Dispatches / allocations: `15 / 15`.
- History / evidence / audit rows: `94 / 12 / 39`.
- Incidents and SOS reports each cover all `6` QC districts after the canonical synthetic Pansol alignment.
- All major incident types and dispatch lifecycle statuses are represented.
- Synthetic users, assets, resource operations, incidents, dispatches, evacuation capacity, occupancy, and status values remain explicitly marked as academic fixtures, not public facts.

## Application runtime facts retained for continuation

### NestJS API

- Workspace: `apps/api`; package: `@resqcity/api`.
- `node-oracledb` version `7.0.1`; thin mode; verified connect string targeted `FREEPDB1`.
- M0 health, Oracle health, read/write, Spatial, and VECTOR feasibility probes passed.
- The first-slice API was checked at `http://localhost:3000`, including
  `GET /oracle/health` and `GET /api/operations/snapshot`; connection values
  remain externally supplied and no credential is recorded here.

### Next.js command center

- Workspace: `apps/command-center`; Next.js `16.3.3`; MapLibre GL `6.6.0`.
- A real MapLibre canvas rendered at `http://localhost:3001`, centered on
  Quezon City with the georeferenced boundary, stored-coordinate report
  markers, M2 overlays, map controls, queue, inspector, and realtime state.
- Rail/marker selection smoothly focuses stored coordinates without marker
  rebuild/pop; the map HUD remains screen-fixed while the boundary moves with
  the camera.

### React Native / Expo mobile

- Workspace: `apps/mobile`; Expo SDK `57.0.18`; React Native `0.86.3`.
- Android Studio, Android API 36 Google APIs x86_64 tooling, and the
  `ResQCity_API_36` emulator remain installed and available.
- The first-slice Expo web surface was checked at `http://localhost:8081`, and
  native Android evidence shows the SOS home/category flow at Android
  dimensions. Expo Android and web exports both passed.

## Recovery and validation evidence

### Migration recovery

- The normal M2 migration stopped before seed DML at its validity gate on the known partial-DDL state.
- The guarded manual recovery verified the exact partial-DDL state, verified empty seed targets, included public seeds before synthetic seeds, repeated the normal post-seed sanity gate, and recorded version 2 only after every gate passed.
- The ledger now contains version `1` exactly once and version `2` exactly once.
- A repeat recovery was rejected before DML with `ORA-20804`; checksum `1|26|142|15` remained unchanged.

### Database/runtime surface

- M1 schema contract: all markers `PASS`.
- M2 schema contract: all markers `PASS`.
- M2 business-logic contract: all markers `PASS`.
- M2 seed contract: all markers `PASS`, including the six-district incident and SOS coverage checks.
- Ten canonical M2 query scripts: `10/10` executed live.
- View rows: SOS inbox `6`, incident overview `24`, active dispatches `5`, available assets `52`, hospitals `11`, evacuation capacity `24`, timeline `94`.
- Invalid objects: `0`.

### Repository/application/documentation

- First-slice unit evidence: mobile `8` files / `21` tests, API `6` files /
  `26` tests, and command center `5` files / `23` tests; `70` unit tests
  passed with one worker per suite.
- API e2e: `3` files / `11` tests passed.
- Workspace lint, typecheck, and build passed with concurrency `1`; Nest build
  and Next `16.3.3` production build passed.
- Android export passed (`723` modules, `19` assets, `2.1 MB` HBC bundle).
- Expo web export passed (`327` modules, `982 KB` JavaScript bundle).
- Native `ResQCity_API_36` Android home/category evidence and desktop browser
  evidence passed the bounded visual/flow review.
- Final browser evidence: `0` console errors and `2` nonfatal warnings; no
  observed viewport overflow at `1680x945`, `2560x1440`, or `3840x2160`.
- Documentation links: `0` broken; secret scan: `0` findings.
- M2 ERD coverage: `20/20` entities and `27/27` M2 foreign keys.
- First-slice ERD closure: `git diff --name-only -- database` and
  `git status --short -- database` both empty; no schema/DDL/ERD change.
- Controlled cross-app Oracle handshake stored and read back
  `SOS-5AC69A671E60C47CE063030013ACCB91` as `VERIFIED` with persisted
  acknowledgement.

## Explicit exclusions and continuation

- **M3–M5 first slice:** bounded local citizen SOS, Oracle persistence,
  post-commit realtime map alert, map-first operator view, and persisted
  acknowledgement are ready as recorded above; this is not global completion
  of every M3/M4/M5 ambition.
- **M6–M8 active/unreleased boundary:** CP1–CP7 local implementation and
  validation, including the real CP6 action/reconnect acceptance, are current;
  final CP8 reconciliation/release review remains required. No completion or
  release claim is made.
- **M9:** new production n8n orchestration flows.
- **M10:** urgency, credibility, and abuse scoring.
- **M11:** runtime weather/disaster API ingestion, including live weather/rain
  radar provider integration.
- **M12:** Oracle Vector/RAG.
- **M13:** LLM/agentic assessment.
- **Later:** Graph implementation, authentication implementation, deployment, and other production publication/activation work.

No production deployment, publication, or activation is claimed by this state.

## Exact continuation instructions

1. Preserve the verified private `origin/main` boundary, the pushed M3–M5 implementation snapshot `90d4f1af84a3c9f3ed83ac4dba6504a2c83d393f`, and its canonical M2 predecessor `3c0dbc4bae4613c62e441dcfa36798209b2979a8`.
2. Preserve the clean and rollback snapshots and keep temporary direct privileges
   absent after use. The guarded migration, contracts `005`/`006`/`007`, and live
   M8 harness are now verified locally.
3. Complete final CP8 regression/reconciliation and release review. CP6
   browser action/reconnect is verified by the current Edge/API/Oracle evidence;
   M6–M8 remains active/unreleased until the owner completes the remaining
   review and explicitly authorizes release or merge.
4. Preserve the M0–M5 history and deferred boundaries; no production spatial,
   weather, AI, authentication, deployment, publication, or activation claim is
   implied.
5. Never record or retrieve passwords, tokens, credentials, or other secrets in project state.
