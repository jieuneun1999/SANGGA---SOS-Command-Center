# ResQCity — Design Authority & Navigation

**START HERE** for every future ResQCity UI/UX task. This directory is the current design-document entrypoint across `main` and the M6–M8/UXP branches.

## Current / governing documents

| Order | Document | Role |
|---|---|---|
| 1 | [Frozen Screen Structure v1](./ResQCity_Frozen_Screen_Structure_v1.md) | **APPROVED/FROZEN information architecture**: seven Mobile visual surfaces across three tabs, seven Command Center workspaces, one deep owner per domain. |
| 2 | [Frozen Screen Map CSV](./ResQCity_Frozen_Screen_Map_v1.csv) | Machine-readable mapping of routes/state, screen content, action ownership, forbidden duplication, current implementation source. |
| 3 | [Blackened Navy Visual Direction v1](./ResQCity_Blackened_Navy_Visual_Direction_v1.md) | **APPROVED aesthetic direction**: black/graphite, faint navy, dark-cobalt ordinary actions and red SOS; Mobile implemented/accepted for this checkpoint, Command Center convergence pending. |
| 4 | [Reference Manifest](./REFERENCE_ASSETS.md) | What visual images were selected, which files are still missing from Git, and how to distinguish references from runtime evidence. |
| 5 | [UXP-02.1 Resume Handoff](./ResQCity_UXP02_1_Resume_Handoff.md) | Safe implementation sequence and acceptance plan **after** the reference images are committed. |

## Authority and scope

Implementation status, 2026-10-26: the owner approves the current M01–M07 mobile presentation and shared system for a development checkpoint, accepts M03's truthful map coverage limits, and accepts the observed physical reporting-through-acknowledgement flow. See [checkpoint and fresh validation](../evidence/uxp02-1/checkpoint-2026-10-26/README.md) and [redacted physical evidence](../evidence/uxp02-1/physical-integration/README.md). Future dispatch stages, broader accessibility and final M6–M8 acceptance remain open.

- Functional/DBMS authority is the actual frozen project implementation contract, API/Oracle schema and current verified source.
- The **screen MD + CSV** own navigation, exact destinations, screen composition boundaries and anti-redundancy.
- The **Blackened Navy** doc owns the approved identity, now implemented in Mobile and proposed for the next Command Center phase. It supersedes old color/mood guidance without changing validated functional contracts.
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

Citizen Mobile now uses consolidated Blackened Navy tokens, shared controls/background and the accepted M01–M07 surfaces. Command Center visual convergence remains planned as **UXP-02.2**, starting from the verified mobile checkpoint in a separately authorized phase. M6–M8 stabilization remains active and incomplete. M9 remains excluded.
