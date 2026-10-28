# SANGGA Command Center C01–C07 visual checkpoint

Publication date: 2026-10-29, Asia/Manila. Owner visual approval: 2026-10-28. Project: SANGGA Command / ResQCity. Branch: `codex/uxp02-2-command-center-blackened`. Starting HEAD: `ac1a3f829616b6c6f802ba054214f4766c1c7900`.

The owner approves the current visual direction across C01–C07, SANGGA branding, authenticated shell, Blackened Navy material system and separate login/startup experience. This supersedes the earlier visual-review-pending statements only. It does not turn fixture checks or earlier bounded runtime observations into complete functional or production acceptance.

Source commit: `bb2011e89566f8d6d059656639deaae4beed3737`, `feat(command-center): checkpoint SANGGA C01-C07 visual convergence`. The following documentation commit supplies this checkpoint record. Source and documentation publish together on the [development branch](https://github.com/jieuneun1999/ResQCity/tree/codex/uxp02-2-command-center-blackened). The containing Git commit identifies the documentation revision without a self-referential SHA. Final push acceptance requires fresh remote HEAD to match local HEAD, reported in the execution receipt. Canonical lifecycle remains `M6_M8_ACTIVE_WIP_VALIDATION`.

## Execution contract

This is a STANDARD repository checkpoint with an explicitly authorized normal commit and push to the existing development branch. One owner and writer. No new design, dependency change, operational write, credential retrieval, Citizen Mobile change, branch rewrite, merge, tag, release, deployment or comprehensive functional audit.

Definition of done: the reviewed source, tests, documentation and curated safe evidence are committed; fresh bounded checks are reconciled; a normal push publishes exactly the intended branch; a fresh remote readback matches the local committed HEAD; `main` is unchanged; every excluded local artifact is accounted for. Stop on remote divergence, unexpected sensitive material in the proposed commit or a critical new regression. Original evidence and dirty work stay intact. Recovery preserves local commits and reports the smallest blocker without resetting history.

Pstack 1.16.0 `poteto-mode` and `figure-it-out` were read completely in dedicated calls. Supporting `show-me-your-work`, `deslop`, `technical-writing`, `unslop` and `principle-prove-it-works` were loaded. Manual 01, Workflow 02, Routing 05 and Craft 06 sections, canonical parent/project instructions, actual worktree state, nested Next instructions and frozen authorities were inspected. The missing worktree-root AGENTS file is not invented; the canonical project's explicit pointer remains controlling. No application code is being authored in this checkpoint.

Designed workflow, following figure-it-out:

1. Read the Principles section of poteto-mode. Frame the exact branch, approval and publication predicate.
2. Phase A: Frame. Inventory tracked, untracked, ignored and remote state. Preserve the current source.
3. Phase B: Design the workflow. Separate source, historical evidence, safe curated evidence and next-audit documentation.
4. Phase C: Run the loop. Verify source inventory, security scope, current tests/build/browser behavior and staged contents before committing. Push only after every blocking gate passes.
5. Phase D: Keep the audit trail. Record decisions and proof pointers in `decisions.tsv` as the run advances.
6. Phase E: Verify and hand back. Read back remote SHA, published tree, local status and unchanged main. Stop before the planned functional audit.

Throughput checkpoint: remote ancestry and evidence privacy are the first unknowns. Source and documentation are one coordinated writer; read-only checks may overlap, but build/type generation stays sequential. Existing typed workspace models, provider, client and route registry remain untouched. The artifact shape is an explicit path/hash manifest, validation receipts and publication receipt. No new store or theme. Pstack delegation/panel/PR defaults are adapted under Craft's one-owner boundary; self-review is not independent review, and no PR or merge is authorized. Evidence can prove only its exercised layer. Prove It Works requires actual staged blobs and fresh remote readback rather than relying on earlier receipts.

## Frozen architecture

The [screen structure](../../../design/ResQCity_Frozen_Screen_Structure_v1.md), [screen map](../../../design/ResQCity_Frozen_Screen_Map_v1.csv), [Blackened Navy direction](../../../design/ResQCity_Blackened_Navy_Visual_Direction_v1.md) and [frozen master](../../../../implementation/ResQCity_Project_Concept_Frozen_Implementation.md) remain authoritative. This checkpoint does not amend them.

The seven primary routes remain Live Operations, Overview, Incidents, Dispatches, Resources, Facilities and History. Historical reports and implementation records retain their original dates and acceptance limits. Current owner visual approval is recorded here and in `state.md`.

## C01–C07 inventory

All seven workspaces are implemented in the current local source and visually approved by the owner for this development checkpoint. Their bounded automated coverage and actual operational acceptance remain distinct.

| Workspace | Implemented ownership and preserved behavior | Main source under `apps/command-center/` |
| --- | --- | --- |
| C01 Live Operations | SOS queue, dominant real MapLibre map, selected report, acknowledgement, Operations Drawer, realtime provider and optional facility layers. Map markers remain geographically anchored; initial readiness/reveal and nonblocking detail loading are retained. | `components/command-center-shell.tsx`, `live-operations.module.css`, `map-view.tsx`, `lib/map-config.ts`. |
| C02 Overview | Situation summary, Needs Attention, Active Responses and supported readiness groups derived from existing snapshots. No fabricated ETA or extra capacity domains. | `components/operator-overview.tsx`, `operator-overview.module.css`, `lib/operator-overview-model.ts`. |
| C03 Incidents | Register and selected Overview/Timeline/Units/Reports, actual status/priority actions, source-backed details and consistent selected identity. | `components/incidents-workspace.tsx`, `incident-detail-sections.tsx`, `incidents-workspace.module.css`, `lib/incidents-workspace-model.ts`. |
| C04 Dispatches | Recommended/pending handoff, active assignments, selected dispatch, actual response/allocations, lifecycle and supported next action. Existing recommendation approval remains human-controlled. | `components/dispatches-workspace.tsx`, `dispatch-detail-sections.tsx`, `dispatches-workspace.module.css`, existing dispatch model/client. |
| C05 Resources | Read-only Response Teams, Vehicles and Equipment & Supplies, actual availability quantities, category-safe filtering/selection and matching inspectors. | `components/resources-workspace.tsx`, `resource-inspector.tsx`, `resources-workspace.module.css`, `lib/resources-workspace-model.ts`. |
| C06 Facilities | Hospitals/Evacuation Centers, scoped real MapLibre map, synchronized register/marker/inspector and the same hospital/shelter symbols in C01. Hospital campus references retain source labels and truthful limitations. | `components/facilities-workspace.tsx`, `facility-symbol.tsx`, `lib/facility-symbols.ts`, `hospital-map-references.ts` and bundled reference JSON. |
| C07 History | Read-only Event History, Incident Archive, Dispatch History and selected-record Operator Audit, actual returned timeline/relationships and explicit missing values. Event History remains default. | `components/history-workspace.tsx`, `history-record-inspector.tsx`, `history-workspace.module.css`, `lib/history-workspace-model.ts`. |

The frozen registry still has exactly seven routes. The existing typed models, OperationsProvider, API client and operational action owners remain in place. Source-level review found no missing C07 implementation, extra primary workspace, new backend endpoint, dependency change or dispatch automation. Filtering/order/availability, source-key isolation and human action regressions are covered at the stated unit/fixture-browser layer. These checks are not a comprehensive live operational audit.

## Shared identity and materials

One SANGGA symbol/wordmark/COMMAND CENTER composition serves the header, sign-in and restored-session introduction. `public/brand/SOURCE.md` discloses that the SVG is a local reconstruction of the owner-supplied artwork, not an original production vector or a pixel-identical claim. The current owner-approved composition includes a brief pre-icon atmosphere, name/descriptor sequence, permanent underline and finite sweep.

`command-shell.module.css` owns the universal header/rail and authenticated near-black, subtle navy diffusion with controlled panel translucency. Scope CSS inherits the established material and semantic colors. `operator-login.module.css` and `brand-atmosphere.module.css` retain the separate login atmosphere. WorkspaceMotion preserves short exit/entry transitions, Back/navigation cancellation, reduced motion and loading tied to actual snapshot requests. No heavy runtime blur or new motion dependency was added by this checkpoint.

Shared incident glyphs reuse the accepted mobile visual mapping and local masks without modifying Mobile. `facility-symbols.ts` supplies canonical hospital and evacuation symbols to C06 and C01. Facility record labels are DOM text, and only fixed local symbol geometry is drawn. Hospital public campus coordinates retain attribution and do not imply a verified entrance, routing or live bed availability.

## Verification and security

Current commands, exits, source identity and results are reconciled in `verification.json` before publication. `source-inventory.json` records the 95 changed/new Command Center source/test/asset files relative to the accepted mobile HEAD. `publication-files.json` is the exact reviewed commit allowlist. `audit-checkpoint.py` checks file boundaries, source hashes, staged paths and high-confidence secret patterns without printing contents. Explicit synthetic fixture tokens/passwords are test data, not operator credentials.

The supported local checks use installed dependencies: Vitest with one worker and no file parallelism; `next build --webpack`; sequential `tsc --noEmit`; full ESLint; and the existing Edge/Playwright fixture suites through `playwright.checkpoint.config.ts`. Software WebGL is a reproducibility choice, not an FPS benchmark. No goldens, tolerances or assertions are relaxed. Browser operational writes are intercepted by the isolated fixture harness; no live SOS or Oracle write is made.

Only a curated set of actual synthetic browser captures is published. Screenshot content and provenance are reviewed separately from text scanning. Fresh logs/JSON are explicitly labeled redacted derivatives where machine-local paths are replaced; their raw originals remain under ignored `tmp/`. No private phone capture, real operator/citizen record, session value, `.env`, credential file, build output, runtime cache or dependency directory is included. Public hospital campus locations and explicitly synthetic test coordinates are allowed and labeled. Existing historical state/source-manual paths are inherited configuration documentation, not newly published credentials.

Fresh validation on the unchanged candidate passes **127 unit tests in 21 files, 38 selected browser checks, production webpack build, standalone TypeScript, full ESLint and seven route HTTP checks**. The selected browser run has zero skipped, flaky or unexpected outcomes. Its source/config and exact selection are in [the sanitized browser receipt](browser-fresh.json). Nonselected historical golden/baseline and live-only helpers are NOT RUN, not counted as passes. There are no failures in this fresh validation run. [Verification](verification.json) separates these results from historical findings.

Review used the actual source, selected diffs, domain-model/action boundaries, source hashes, secret scan and actual captures. The large shared stylesheet deletion moves prior workspace ownership into scoped modules rather than removing the approved workspaces. Deslop/no-comments review found no checkpoint-blocking style defect and made no application edits. Type System Discipline retains existing discriminated domain contracts instead of introducing publication-only application types. Review remains single-context and does not claim independent model agreement.

## Curated actual renders

All fourteen images below are **unchanged byte copies of actual Edge captures from this checkpoint's fresh isolated fixture run**, not generated mockups or live Oracle evidence. Operator identities, responders, contacts, record references, quantities and operational coordinates are synthetic fixture values. Their interface dates are fixture clock values. The basemap is real public geography. [Capture hashes and provenance](screenshots.json) identify every original local source. No real phone screenshots or personal GPS observations are included.

| View | Actual render |
| --- | --- |
| C01 Live Operations | [Map, queue and selected report](renders/c01-live-operations.png) |
| C02 Overview | [Situation overview](renders/c02-overview.png) |
| C03 Incidents | [Selected incident overview](renders/c03-incidents.png) |
| C04 Dispatches | [Selected dispatch and supported action](renders/c04-dispatches.png) |
| C05 Resources | [Teams](renders/c05-teams.png), [Vehicles](renders/c05-vehicles.png), [Equipment & Supplies](renders/c05-inventory.png) |
| C06 Facilities | [Hospitals](renders/c06-hospitals.png), [Evacuation Centers](renders/c06-evacuation-centers.png) |
| C07 History | [Event History](renders/c07-event-history.png), [Incident Archive](renders/c07-incident-archive.png), [Dispatch History](renders/c07-dispatch-history.png), [Operator Audit](renders/c07-operator-audit.png) |
| Login | [Current SANGGA sign-in](renders/sangga-login.png) |

## Historical evidence

The original C01–C07, login, motion, brand-polish and hospital-enrichment evidence directories remain intact locally. They include redundant captures, environment diagnostics and some private runtime references. They are not bulk-published. Earlier design-index links point here deliberately so remote reviewers do not land on missing local archives. The new curated captures/receipts below are the GitHub review entrypoints. This checkpoint does not relabel old screenshots or historical failures as fresh passes.

Historical bounded observations include the accepted native Mobile reporting-through-acknowledgement slice and the separately owner-authorized local hospital coordinate update. No new physical-device, Oracle write, operator acknowledgement, hospital DML or dispatch lifecycle acceptance is established during publication. Earlier screenshot-golden drift and tool/fixture failures remain historical limitations, not silently regenerated baselines.

## Known limitations

- Full C01–C07 functional end-to-end integration audit is not started. No production readiness, M6–M8 completion, CP8 completion, M9/M10/M15 completion or release is claimed.
- Citizen Dispatched, En Route, On Scene and Resolved remain awaiting unless authoritative committed operational information confirms them. The full citizen dispatch lifecycle is not accepted.
- Historical replay/reconnect testing observed two `sos.created` notifications for one report identity, with one Oracle row and one displayed report/marker. Exactly-once event emission remains unproven and open for investigation.
- Uncached basemap areas can briefly lack tiles during rapid travel. Initial readiness/reveal does not eliminate network/worker/GPU latency. No measured FPS gain is claimed. External basemap/worker availability remains a runtime dependency.
- Hospital references are campus points, not verified entrances. Public/secondary-source distinctions remain in the reference records. Two upstream hospital names retain replacement characters. Evacuation-capacity values retain synthetic disclosure and are not hospital bed availability.
- History covers returned snapshots and selected-record details, not a global/all-time audit ledger. Unsupported image-only filters, pagination totals, actors and events are not invented.
- Long records and smaller viewports retain accessible scrolling rather than clipping facts. Broader screen-reader/TalkBack/large-text, additional devices/keyboards and cross-browser acceptance remain open.
- Historical native in-coverage map rendering, physical multi-report Retry All and offline persistence of server VERIFIED after a fresh session were not established. The origin of historical report #641 remains unproven. These inherited gaps are not retested here.

## SANGGA — C01–C07 Functional End-to-End Integration Audit: Pending

Status: **NOT STARTED**. Begin from the published checkpoint identified in the final receipt. Do not treat this plan as audit execution or production readiness.

| Boundary | Planned audit |
| --- | --- |
| Citizen Mobile to Command Center | SOS payload, native offline queue/restart/reconnect, idempotency, Oracle receipt, realtime arrival, acknowledgement and matching mobile status. |
| C01 Live Operations | Queue consistency, selected details, acknowledgement, Operations Drawer and shared facility overlays. |
| C02 Overview | Derived summary accuracy, snapshot freshness, Needs Attention, Active Responses and readiness projections. |
| C03 Incidents | Human-authorized creation/linking, status/priority transitions, timeline, reports and unit projection. |
| C04 Dispatches | Recommendations, authorization, reservation/assignment, supported lifecycle/cancellation/release and cross-record consistency. |
| C05 Resources | Team/vehicle availability, inventory quantities, reservation/issuance effects and fresh read-only projections. |
| C06 Facilities | Public fields/coordinate provenance, category symbols, selection synchronization, C01 compatibility and synthetic evacuation-capacity disclosure. |
| C07 History | Public events, terminal incidents/dispatches, selected-record audit, timeline integrity and truthful source limits. |
| Cross-cutting | Authentication/authorization, NestJS/Oracle, Socket.IO/reconciliation, errors/retry/concurrency, audit/data integrity, accessibility and responsive behavior. |

No new synthetic SOS, incident, dispatch or database write is authorized by this audit plan. A future execution packet must identify its environment, data and human-authorized actions.

Publication hygiene normalizes CRLF to LF in two new icon provenance/license text files only. Tested and committed hashes are both retained for these metadata files. Application/test/artwork inputs are unchanged. The design index whitespace and three unavailable historical links were repaired before staging; raw/local originals remain preserved.

## Reproduce bounded verification

Use installed dependencies in `apps/command-center`. Run `node node_modules/vitest/vitest.mjs run --exclude "e2e/**" --maxWorkers=1 --no-file-parallelism`, `node node_modules/next/dist/bin/next build --webpack`, then `node node_modules/typescript/bin/tsc --noEmit` and `node node_modules/eslint/bin/eslint.js .`. Keep build and generated-type checks sequential. Start the reviewed production preview with `node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3100` only if that port is not already owned by the correct preview.

For browser checks, set `RESQCITY_BROWSER_EXECUTABLE` to an installed supported browser and run the app-local Playwright CLI with `--config ../../docs/evidence/uxp02-2/command-center-checkpoint/playwright.checkpoint.config.ts`. Exact spec selection and grep are preserved in `browser-fresh.json` under `config.argv`. Evidence output directories can point into ignored `tmp/`. Historical baseline/live-only helpers are not self-contained synthetic checks. No screenshot update flag is used.

From repository root, `python docs/evidence/uxp02-2/command-center-checkpoint/audit-checkpoint.py` verifies the reviewed manifest and current source hashes. During staging, use `--source-stage` or `--docs-stage` for the two exact commit groups. An empty index after committing is supported. Excluded local archives can remain untracked.
