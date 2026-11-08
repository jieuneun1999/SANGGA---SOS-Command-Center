# ResQCity — Design Authority & Navigation

**START HERE** for every future ResQCity UI/UX task. This directory is the current design-document entrypoint across `main` and the M6–M8/UXP branches.

## Current / governing documents

Mobile design proposal, 2026-11-01: [SANGGA Citizen V4 UI/UX revamp](sangga-citizen-v4/README.md) records the owner-preferred next visual direction for M01–M07, plus an optional Welcome and an unconnected sign-in concept. It includes the audit, tokens, synthetic renders, canvas source and implementation handoff. It is design only: no mobile source changed, the 2026-10-26 mobile checkpoint and canonical state are unchanged, and implementation needs a separate authorized pass.

Command Center design reference, 2026-11-08: [SANGGA Command V4 UI/UX revamp](sangga-command-v4/README.md) carries the Citizen V4 language into C01–C07 without changing workspaces, controls or behaviour. It includes the audit, tokens, per-workspace spec, MapLibre colour-only basemap values (MapLibre is kept), synthetic renders, canvas source and the implementation sequence. It is design only: no Command Center source changed, the 2026-10-28 visual checkpoint and canonical state are unchanged, and implementation needs a separate authorized pass.

[Mobile UI screenshot gallery, M01 to M07](MOBILE_UI_REFERENCE.md) collects the latest available committed phone and web captures, including SOS Home, all reporting steps, transmission, saved reports and status. Capture dates, platform and redactions are labeled.

Owner-approved checkpoint, 2026-10-28: [SANGGA C01–C07 visual convergence](../evidence/uxp02-2/command-center-checkpoint/README.md) records all seven implemented workspaces, approved shared identity/materials, current bounded validation and curated synthetic renders. Full functional end-to-end audit and production readiness remain pending. Canonical state remains `M6_M8_ACTIVE_WIP_VALIDATION`. The current Command Center branch is `codex/uxp02-2-command-center-blackened`.

Earlier summaries below are dated implementation history. Their then-pending visual review and stop points do not override this owner-approved checkpoint.

Historical C06 implementation, 2026-10-28: C06 Facilities evidence (local historical evidence; [published checkpoint](../evidence/uxp02-2/command-center-checkpoint/README.md#historical-evidence)) covers both frozen categories, the shared MapLibre facility-selection contract, canonical hospital/shelter symbols across C06 and C01, truthful capacity/geometry states and final rendered comparisons. Current checks pass within the documented synthetic/read-only scope. The existing public snapshot lacks all hospital positions and contains four malformed names; no data is invented. Source remains local/uncommitted and ready for owner review. The approved background, login, Mobile, backend and frozen architecture are preserved. Stop before C07 or publication.

Historical C05 implementation, 2026-10-28: C05 Resources evidence (local historical evidence; [published checkpoint](../evidence/uxp02-2/command-center-checkpoint/README.md#historical-evidence)) covers the three-category register/inspector convergence, truthful readiness/stock projections, category-scoped selection, responsive/keyboard/accessibility checks and actual rendered comparisons. It inherits the unchanged C04 shared material system (local historical evidence; [published checkpoint](../evidence/uxp02-2/command-center-checkpoint/README.md#historical-evidence)). Earlier workspace composition, login, maps, Mobile and backend contracts are preserved. Current source is local/uncommitted and ready for owner review; no frozen-architecture change or milestone completion. C06/C07 content redesign remains outside this pass.

| Order | Document | Role |
|---|---|---|
| 1 | [Frozen Screen Structure v1](./ResQCity_Frozen_Screen_Structure_v1.md) | **APPROVED/FROZEN information architecture**: seven Mobile visual surfaces across three tabs, seven Command Center workspaces, one deep owner per domain. |
| 2 | [Frozen Screen Map CSV](./ResQCity_Frozen_Screen_Map_v1.csv) | Machine-readable mapping of routes/state, screen content, action ownership, forbidden duplication, current implementation source. |
| 3 | [Blackened Navy Visual Direction v1](./ResQCity_Blackened_Navy_Visual_Direction_v1.md) | **APPROVED aesthetic direction**: black/graphite, faint navy, dark-cobalt ordinary actions and red SOS; Mobile and C01–C07 visual direction accepted for their bounded development checkpoints; functional acceptance remains separate. |
| 4 | [Reference Manifest](./REFERENCE_ASSETS.md) | What visual images were selected, which files are still missing from Git, and how to distinguish references from runtime evidence. |
| 5 | [UXP-02.1 Resume Handoff](./ResQCity_UXP02_1_Resume_Handoff.md) | Safe implementation sequence and acceptance plan **after** the reference images are committed. |

## Authority and scope

Implementation status, 2026-10-26: the owner approves the current M01–M07 mobile presentation and shared system for a development checkpoint, accepts M03's truthful map coverage limits, and accepts the observed physical reporting-through-acknowledgement flow. See [checkpoint and fresh validation](../evidence/uxp02-1/checkpoint-2026-10-26/README.md) and [redacted physical evidence](../evidence/uxp02-1/physical-integration/README.md). Future dispatch stages, broader accessibility and final M6–M8 acceptance remain open.

- Functional/DBMS authority is the actual frozen project implementation contract, API/Oracle schema and current verified source.
- The **screen MD + CSV** own navigation, exact destinations, screen composition boundaries and anti-redundancy.
- The **Blackened Navy** doc owns the approved identity, implemented in Mobile and the current owner-approved Command Center visual checkpoint. It supersedes old color/mood guidance without changing validated functional contracts.
- Older `/DESIGN.md` documents the M3–M5 implemented first-slice UI; `/UI UX ResQCity.md` is exploratory M3–M5 UX research with speculative ideas. Neither is a current feature checklist or competing palette authority.
- UXP-01 report and UXP-02 implementation/continuation/evidence packets are dated implementation history. **Don't execute historical instruction packets as current authorization.**
- `state.md` (where present) and validation reports govern actual milestone readiness. A visual-direction approval is NOT production/release/owner UI implementation acceptance.

## Branch policy

The frozen screen docs and current visual-direction/index/manifest/handoff files should be **identical across the four existing branches**:

- `main` — documentation authority, older app implementation.
- `codex/m6-m8-wip` — historical M6–M8 operational implementation.
- `codex/uxp1-progress` — historical Command Center UXP-01 checkpoint.
- `codex/uxp02-visual-unification` — preserved predecessor implementation branch.

Current mobile checkpoint branch: `codex/uxp02-1-mobile-blackened-revamp`. Its M01–M07 implementation is the accepted mobile baseline. Do not replace it with predecessor source. The original document-synchronization policy above does not authorize merges or rewriting branch-specific acceptance records.

**Do not merge or reset application code across branches just to synchronize documents.** Do not claim any WIP branch is released into `main`. Each branch's source and milestone state remain independent.

## Navigation by task

- **Generate images:** screen CSV → Blackened Navy visual direction → reference manifest → generate derived screens. No fake features.
- **Implement Mobile:** active RN/Expo source → M01–M07 contract → approved mobile target → native/keyboard/offline QA.
- **Implement Command Center:** current seven-route registry → C01–C07 contract → blackened map-first reference → responsive/map/E2E QA.
- **Confirm what works:** `state.md`, current milestone evidence and actual source; do not rely on an image-generation board.
- **Need historical research:** root `UI UX ResQCity.md`, root `DESIGN.md`, and dated UXP reports.

## Current known implementation delta

Owner visibility follow-up, 2026-10-27: the login-only atmosphere now sweeps more visibly through the center with broader diffusion and a 16-second directional path, retaining the same navy palette and accessibility controls. See atmosphere-visibility evidence (local historical evidence; [published checkpoint](../evidence/uxp02-2/command-center-checkpoint/README.md#historical-evidence)). Earlier motion-polish captures remain historical; no dashboard or frozen functional contract changes.

Latest motion refinement, 2026-10-27: owner-requested document-reload introductions and short workspace transitions now accompany the default sign-in entry. Login copy hierarchy is tighter, with slow navy atmosphere motion behind the content and explicit pause/reduced-motion behavior. Current motion-polish evidence (local historical evidence; [published checkpoint](../evidence/uxp02-2/command-center-checkpoint/README.md#historical-evidence)) supersedes only the prior once-per-tab/no-ambient-motion presentation details. Dashboard materials, frozen routes and functional authority remain preserved; owner review is pending.

Latest owner follow-up, 2026-10-27: the Command Center uses SANGGA sign-in as its default signed-out entry, replacing the prior optional access-button presentation. The existing seven workspace routes and backend contracts remain; authenticated sessions restore their workspace. Shared visible web branding now uses the current SANGGA artwork. This bounded owner-requested entry/branding change is documented in login-landing evidence (local historical evidence; [published checkpoint](../evidence/uxp02-2/command-center-checkpoint/README.md#historical-evidence)), without rewriting the frozen master or extending the login-only atmosphere into dashboards.

Citizen Mobile uses consolidated Blackened Navy tokens, shared controls/background and the accepted M01–M07 surfaces. Command Center **UXP-02.2** now has local C01–C06 convergence on its separate development branch; see `state.md` and the latest C06 review evidence (local historical evidence; [published checkpoint](../evidence/uxp02-2/command-center-checkpoint/README.md#historical-evidence)) for current source, owner-review status and limitations. Earlier C01–C05 evidence remains dated historical context rather than a global acceptance or release claim. This is not final Command Center acceptance or a release. M6–M8 stabilization remains active and incomplete. M9 remains excluded.

2026-10-28 C06 follow-up: source-labeled hospital location enrichment and SANGGA Command Center identity/startup refinement are recorded in follow-up evidence (local historical evidence; [published checkpoint](../evidence/uxp02-2/command-center-checkpoint/README.md#historical-evidence)). Original C06 evidence is preserved; this is a bounded owner-requested correction, not a replacement visual authority.


2026-10-28 identity polish: the full SANGGA word, permanent underline, compact COMMAND CENTER typography and connected atmosphere/content/divider arrival are ready for owner review. See current brand-polish evidence (local historical evidence; [published checkpoint](../evidence/uxp02-2/command-center-checkpoint/README.md#historical-evidence)). This supersedes only the earlier subtitle/intro presentation; C06 hospital references, operational backgrounds and frozen contracts remain intact.


2026-10-28 owner-selected A+1 refinement: current aligned-column evidence (local historical evidence; [published checkpoint](../evidence/uxp02-2/command-center-checkpoint/README.md#historical-evidence)) supersedes the centered-copy composition. One wordmark-left-aligned column, brief pre-icon atmosphere and finite underline sweep preserve the existing material and functional contracts. Ready for owner review, not a new milestone or release.

2026-10-28 C07 History: current implementation and review evidence (local historical evidence; [published checkpoint](../evidence/uxp02-2/command-center-checkpoint/README.md#historical-evidence)) covers the reference-based register/inspector, all four frozen scopes, actual returned timelines and responsive/accessibility checks. Event History remains the default; Incident Archive is the reference capture. Unsupported image-only filters, global ledgers and fabricated metadata are omitted. C01–C06, shared identity and frozen authorities remain preserved. DEMO_READY_WITH_FIXTURES; owner approval and live historical-data acceptance remain separate, canonical M6–M8 state unchanged.
