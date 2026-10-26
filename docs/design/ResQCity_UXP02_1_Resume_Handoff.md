# ResQCity — UXP-02.1 Visual Convergence Resume Handoff

**Planning only; no implementation executed by this document.**

**Checkpoint successor, 2026-10-26:** the historical sequence below has now produced owner-accepted M01–M07 Mobile and the observed physical E2E slice. Resume from `codex/uxp02-1-mobile-blackened-revamp`, preserving its current source. [Acceptance, fresh checks and limitations](../evidence/uxp02-1/checkpoint-2026-10-26/README.md) supersede historical pending-mobile gates only. The original Q4 experiment in the predecessor checkout remains preserved; keyboard Continue passed on the tested Vivo, with broader device/accessibility acceptance still open. UXP-02.2 Command Center convergence is planned separately; do not start it from this handoff automatically.

## Preflight

1. Confirm active implementation branch `codex/uxp02-visual-unification`; check the latest remote SHA and **preserve local/uncommitted state**, especially the known unaccepted Android Q4 keyboard experiment.
2. Read `state.md`, [design index](./README.md), [screen structure](./ResQCity_Frozen_Screen_Structure_v1.md), [screen CSV](./ResQCity_Frozen_Screen_Map_v1.csv), [Blackened Navy direction](./ResQCity_Blackened_Navy_Visual_Direction_v1.md), and [reference manifest](./REFERENCE_ASSETS.md).
3. Obtain exact approved image files; archive with provenance. Do not silently choose an older blue-first reference.
4. Audit mobile `resqcity-theme.ts`, web `globals.css` and `page.module.css`. Map hard-coded values to design roles before touching screens; token changes are NOT safe blind replacement.

## Execution order

- **Phase A — design system:** cross-surface foundations/roles; mobile and web adapters; testable semantic color, typography, spacing and focus/press states.
- **Phase B — Mobile:** SOS Home → Category → Details/keyboard → Review → Progress/Offline → Reports → Report Detail/Status. Preserve existing queue/data behavior and navigation. Avoid implementing generated fake photo/map/press-and-hold/category elements.
- **Phase C — Command Center:** shell + map-first Live Operations → Overview → Incidents → Dispatches → Resources → Facilities → History. Avoid duplicate deep panes, use full map only where screen owner requires it.
- **Phase D — QA:** side-by-side native/browser captures, real responsive and accessibility review; source-based tests; product/Oracle/API regression; known keyboard failure; finalize owner visual acceptance separately.

## Hard constraints

- **Do not run M9/n8n/AI/Vector** as part of the visual convergence.
- **Do not merge `main` application code** or force-push WIP.
- **Do not fabricate location/ETA/hospital capacity/live response status**.
- **Do not create new root screens or copy the mockup's unsupported navigation**.
- **Do not loosen screenshot thresholds or replace regression baselines just to pass**.
- **Do not call this released/ready merely because tokens or images were updated**.

## Stop line / deliverable at next execution

A bounded source implementation with per-screen evidence of three passes:

1. **Structural fidelity:** screen matches its owner, no repetition.
2. **Visual fidelity:** distinctly near-black and premium, not blue-first.
3. **Product fidelity:** every visible claim and action is implemented and authorized.

UXP-02.1 ends only after successful source/runtime validation and owner acceptance. CP8/release reconciliation is a separate decision.
