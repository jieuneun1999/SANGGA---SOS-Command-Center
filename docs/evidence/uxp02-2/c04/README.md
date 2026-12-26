# C04 Dispatches and shared authenticated materials

Status: ready for owner review. Final source validation passes; owner acceptance remains pending.
Date: started 2026-10-27, continued 2026-10-28 Asia/Manila.
Branch: `codex/uxp02-2-command-center-blackened`.
HEAD: `ac1a3f829616b6c6f802ba054214f4766c1c7900`, with intentionally preserved local work.

## Reference and scope

The owner supplied `C:/Users/Papa/Downloads/SANGGA Command Dispatch Center.png` (1672 x 941). It controls C04 composition, not operational payloads or the rejected strong blue illumination. Full-view comparisons normalize this reference to 1920 x 1080; captures themselves are actual browser PNGs. They are not original physical-device or live Oracle evidence.

The authenticated shell now owns a single static near-black atmosphere. C01-C03 retain their compositions. C05-C07 inherit materials only. Login, startup, Mobile, APIs, Oracle, map cartography/markers, frozen master and dispatch contracts remain intact. No commit, push, release or real operational write is authorized or performed.

## Implementation and file inventory

- `apps/command-center/components/dispatches-workspace.tsx` owns the grouped register, selected record, existing provider/client calls, refresh and action state. The original `deriveDispatchesWorkspaceModel`, `buildDispatchLifecycle` and `nextDispatchAction` still own domain decisions.
- `components/dispatch-detail-sections.tsx` presents assignment facts, dispatch lifecycle, linked incident, recent actual event and resource allocations. Snapshot joins use authoritative IDs for incident/team/responder/vehicle/inventory names; missing names retain codes or an inventory reference.
- `components/dispatches-workspace.module.css` owns C04 geometry, responsive rules, semantic badges and compact form/action states.
- `components/app-shell.tsx` and `components/command-shell.module.css` scope shared authenticated materials. C04 uses the same edge-to-edge content wrapper as C01-C03. Existing C05-C07 padding is retained.
- `components/live-operations.module.css`, `components/operator-overview.module.css` and `components/incidents-workspace.module.css` consume the central canvas/material rather than separate local backgrounds. Their geometry is preserved.
- `app/page.module.css` removes the obsolete C04 block and changes only the three legacy C05-C07 broad panel material owners. Other historical local work is preserved.
- `e2e/c04-fixture.ts` and `e2e/c04-convergence.spec.ts` provide isolated typed synthetic data, API guards, screenshots and interaction checks. `e2e/c02-convergence.spec.ts` now verifies the shared shell as background owner and rejects a competing page gradient.
- Existing state, design index and UXP-02 implementation record point to this bounded subphase. No competing design authority is created.

Paths above are relative to `apps/command-center` after the first entry unless otherwise explicit. The final receipt enumerates exact source hashes and baseline preservation.

## Shared materials

The root `#07090d` canvas has three broad radial regions. Upper-left diffusion uses `rgb(18 65 114 / .24)`, the central blend `rgb(12 48 88 / .13)` and the peripheral falloff `rgb(14 44 79 / .09)`. These are static gradients, with no runtime blur, image, per-card gradient or additional dependency.

Standard panels use one `rgb(11 16 23 / .36)` role; raised detail/allocation material uses `.84` and the selected role `.96`. Solid input/action surfaces preserve readability. The standard alpha is deliberately lower than the prompt's illustrative 94-97% starting opacity: the initial .60 panel still concealed the subdued canvas. The correction exposes restrained depth without brightening the content or introducing glass blur. This is a rendered design judgment, not a quantified perceptual-color certification.

The shared roles are canvas, panel, raised, selected, quiet border and focus. Login returns before the authenticated shell mounts; its CSS and source remain byte-identical to the captured baseline. C01's actual map canvas receives no opacity/filter/cartographic changes.

## Data and actions

Pending recommendations, active Approved/En Route/Arrived assignments, terminal Completed/Cancelled and unknown statuses remain separate. Terminal records are available through their disclosure and existing status filters. Search/status filtering, deterministic sorting and selection retain the existing model. No decorative Type/Date controls are introduced.

Assignment fields show existing snapshot names only when the associated ID resolves; otherwise the real assignment code or Unassigned is used. Available-only snapshot endpoints may omit deployed assets, so fallback codes are intentional. Resource cards show real reserved/issued quantities and status; an unresolved name becomes `Inventory #...`.

Dates use the existing Asia/Manila formatter. Requested is not relabeled Dispatched. Stage timestamps come only from HISTORY events with the matching status; missing times remain unrecorded and future stages await. Cancelled is a separate terminal outcome. Recent activity is actual returned event data, not fabricated notes or an editable notes feature.

Supported progression remains Approved -> En Route -> Arrived -> Completed through the existing authenticated client. Repeated clicks are guarded synchronously. Detail and snapshot are refreshed after success; conflict 409/423 triggers reconciliation, and refresh failure disables further action until recovery. Action feedback is tied to the originating dispatch, so completing an earlier request cannot overwrite a newly selected record. Recommended dispatch approval/reservation stays in Live Operations. Cancellation/release capabilities in deeper workflows are preserved. No responder notification promise, ETA, route or live tracking is added.

The C03 link opens the existing Incidents register; this task does not add an unsupported selected-record URL contract or modify C03 navigation behavior.

## Evidence

All screenshots use isolated synthetic browser sessions. The visible Realtime issue is truthful fixture behavior, not an actual backend outage diagnosis. Private citizen/operator data and credentials are not used.

- [Before C04](before/c04-before-1920x1080.png).
- [1920 approved](final/c04-approved-1920x1080.png), [1680 approved](final/c04-approved-1680x945.png), [1440 approved](final/c04-approved-1440x900.png), [1024 responsive](final/c04-approved-1024x768.png).
- [Recommended](final/c04-recommended.png), [Completed](final/c04-completed.png), [Cancelled](final/c04-cancelled.png).
- [Conflict](final/c04-conflict.png), [detail error](final/c04-detail-error.png), [empty](final/c04-empty.png), [loading](final/c04-loading.png), [unavailable fields](final/c04-unavailable-fields.png).
- [C01](final/materials-live.png), [C02](final/materials-overview.png), [C03](final/materials-incidents.png), [C05](final/materials-resources.png), [C06](final/materials-facilities.png), [C07](final/materials-history.png).
- [Unchanged login](final/materials-login-unchanged.png).
- `initial/comparison.png` and `final/comparison.png` are labeled comparison composites, not untouched source images. `final/comparison-assignment.png` gives a readable focused comparison.

## Verification and limits

Final validation passes 113 Command Center unit tests across 19 files, full lint, TypeScript, production build and 14 focused C04/C02 browser checks. The preceding broader run observed 39 passes, two failures and five configured skips; the two failures were repaired and rechecked without weakening assertions. C01 map/interaction, C03 four-tab/layout, route and motion passes are preserved as separately dated observations on unchanged affected sources.

Model the Domain keeps grouping and progression in the existing model. Type System Discipline reuses actual contract types and per-dispatch action state. Attack the Premise replaced repeated compact-spacing guesses with measured intrinsic-height evidence. These are applied engineering decisions, not independent review.

Fresh results and retained logs are recorded in `verification.json`; source hashes are in `exercised-source.json`. Run `node docs/evidence/uxp02-2/c04/verify-source.cjs` from the repository root to detect source drift and verify baseline preservation. Initial source/read/build path errors, a baseline fixture mismatch and an unscoped Next alert selector are retained as driver/setup failures, not concealed product failures. No assertion/golden threshold is weakened.

Browser checks cover data joins, missing inventory fallback, all progression stages, repeated clicks, 409 reconciliation, 403 feedback, detail error/retry, selection race, empty/loading/unknown/terminal presentation, signed-out protection, four viewport widths, no horizontal overflow and C04 Axe. Existing C01/C02/C03, route and motion checks provide affected regression coverage. Broader manual accessibility, long production payload combinations and live Oracle dispatch mutations remain outside this visual verification. The legacy screenshot baseline has known historical visual drift and is not silently updated or claimed accepted.

## Owner acceptance checklist

- [ ] C04 composition, density, typography and action hierarchy approved.
- [ ] Upper-left/central/peripheral atmospheric visibility is restrained but noticeable.
- [ ] Graphite panel readability and selection treatment approved.
- [ ] Compact desktop and narrow scrolling behavior approved.
- [ ] Actual-data naming/codes, supported-action scope and screenshot deviations accepted.
- [ ] Existing login and C01-C03 presentation preserved to owner satisfaction.

This is a mobile-preserving Command Center subphase under `M6_M8_ACTIVE_WIP_VALIDATION`. Final M6-M8, future mobile dispatch status acceptance, production release, M9 and C05-specific redesign remain open or excluded.
