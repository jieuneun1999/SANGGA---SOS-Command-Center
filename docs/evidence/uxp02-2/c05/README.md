# C05 Resources convergence

Date: 2026-10-28 Asia/Manila.
Branch: `codex/uxp02-2-command-center-blackened`.
Baseline HEAD: `ac1a3f829616b6c6f802ba054214f4766c1c7900` plus preserved C01-C04 local work.
Status: DEMO_READY_WITH_FIXTURES. Ready for owner visual review. No owner acceptance or live operational-readiness certification claimed.

## Scope and visual authority

Owner input is `Sangga Command Resources Dashboard.png`, 1672 x 941 pixels, archived unchanged as `reference-owner-supplied.png`. SHA256 `7b30e87495fde158c47685b138c398ee79fd4d84c18a9fcf6c9c55ed0a463bc2`.
The full supplied attachment was read; its available text ends midway through the final acceptance list. Its earlier detailed requirements and the frozen C05 contract are sufficient to execute this bounded pass.

Exactly three in-workspace categories replace the legacy simultaneous panels. The register/inspector split follows the reference at about 2:1. The shared SANGGA shell, C04 atmosphere and all C01-C04 product inputs are retained. No C06/C07 redesign, backend/Oracle changes, dependency changes, operational writes, Git checkpoint or publication.

The current engineering Manual, Workflow, Routing and Craft guidance, project/parent/nested AGENTS, frozen structure/map, design index, existing source/state/C04 evidence and installed Next CSS guidance govern this work. The existing UXP-02 implementation record contains the STANDARD packet, authority adaptations and throughput checkpoint. One owner and writer implement and review. Pstack Feature/How and Model the Domain organize the category-keyed selection. Impeccable Operate/craft-floor and selected critique/polish guidance provide the bounded visual review. Product Design image-to-code supplies image composition and rendered comparison, adapted to the existing production app and approved assets. No independent review is implied.

## Source inventory

All paths below are relative to `apps/command-center`.

- `components/resources-workspace.tsx` owns category navigation, category-keyed search/filter/selection, the integrated readiness header, active register, provider loading/recovery and row interactions.
- `components/resource-inspector.tsx` presents typed team/vehicle/inventory facts, actual returned responder identities, association fallbacks and recorded stock quantities.
- `components/resources-workspace.module.css` owns the reference geometry, tables, inspector, accessible state treatments and responsive behavior. It consumes the existing shared material variables without another gradient.
- `lib/resources-workspace-model.ts` retains pure projection/sorting/stock derivation, adds explicit active-category selection and unfiltered record counts, and filters real structured statuses/categories. Available responder/vehicle counts require confirmed AVAILABLE records rather than including unavailable variants if returned.
- `lib/resources-workspace-model.test.ts` retains the existing tests, adapts selection to the explicit category contract and adds regression cases for category isolation, stale selection, filters, refresh, unknown values and recorded stock preservation.
- `app/page.module.css` loses only the obsolete Resources styling block. Existing C01-C04 and legacy C06/C07 rules are preserved.
- `e2e/c05-fixture.ts` and `e2e/c05-convergence.spec.ts` provide isolated typed synthetic resource data, read-only HTTP interception, refresh events, screenshots, keyboard/filter/selection checks, failure recovery, responsiveness and Axe scans.

## Product constraints and deliberate reference deviations

The live source remains bound to the existing authenticated provider and Oracle-backed operational API contracts. Current team/responder/vehicle requests use available-only endpoints, so tab counts describe returned records and summary labels do not invent fleet or roster totals. A zero count means a known empty returned collection, not all-city unavailability. Initial loading/outage summaries remain indeterminate.

Team readiness is the existing `isReadyTeam` predicate, not status color alone. Team base coordinates are shown directly; district and barangay labels are not inferred from names. Neutral team icons are intentional because the team contract does not carry an emergency capability classification. Existing SANGGA branding and installed Phosphor icons are reused.

No fictional unavailable roster, eight-avatar illustration, complete membership denominator or team audit history is rendered. The inspector replaces these with actual readiness facts and, when present, returned responder records labeled as an available-only subset. Vehicles distinguish unassigned teams from unresolved team IDs. Unknown statuses retain their readable label with a neutral badge.

Inventory quantities use authoritative on-hand, reserved and available values as returned, including inconsistent values. No clamp, subtraction, utilization percentage or cross-unit total is invented. Classification/unit/holder/update gaps receive explicit fallbacks. Existing valid stock-summary calculations remain in the pure model; the header counts inventory records instead of adding incompatible units.

Only actual status and inventory-category filters are displayed. District/team-type filters, sorting controls and pagination are not simulated. Every returned matching record remains reachable in the independently scrolling register. All stock/assignment editing remains outside C05. The contextual Dispatches link opens the existing register only when a team has active dispatches; it does not fabricate a selected-record route.

## Evidence provenance

All new captures are browser renders of the real Next application driven by intercepted synthetic fixtures. They are not physical-device captures, real citizen data or new Oracle verification. A simulated Socket.IO connection is used only to test the existing provider reconciliation path. No HTTP operational writes are permitted by the fixture. The owner browser connector reports disabled in Work settings; the installed explicitly requested project Edge E2E harness supplies actual rendered verification.

`before/c05-before-1920x1080.png` captures the pre-C05 production build with the existing base fixture. The baseline unit run observed 113 passing tests. Source hashes are retained in `baseline-source.json`; prior C04 receipts stay historical and are not overwritten. Current final checks and screenshots will be recorded separately.

## Validation and owner review

Final verification passes 117 unit tests in 19 files, standalone TypeScript, full ESLint, exact final changed-file lint, production build and 40 Edge browser checks. Two historical baseline helpers are intentionally skipped. C05 itself passes all ten current checks, including 12 category/viewport combinations with zero Axe violations, fractional stock precision, no page-wide horizontal overflow, keyboard tab/row selection, filters/reset, category isolation, provider refresh/removal, empty states, unauthenticated entry, loading/error recovery and unchanged C04 materials. C01 map, C02, C03/layout, C04 and the seven-workspace shell/material checks also pass. No golden or tolerance was weakened.

The initial eight-pass/two-failure browser run and its extended layout diagnostic remain available as failed historical evidence. Semantic/scroll-focus issues were fixed; the holder fallback expectation was corrected at the test. An extra narrowly justified precision correction removes locale rounding of fractional stock values. The final build and browser checks exercise the exact recorded current source. Unit-model inputs remain unchanged after their 117-test run; UI-only corrections are separately verified in the final browser/build checks. `verification.json`, `exercised-source.json`, `verify-source.cjs` and `logs/` provide receipts. Source reconciliation preserves 368 preceding inputs with no unexpected changes. The frozen master, shared shell/materials, earlier map/mobile/backend source, dependencies and lockfile remain intact.

## Final renders

All links below are actual browser screenshots with synthetic fixtures.

- [Response Teams, 1920](final/c05-teams-1920x1080.png).
- [Vehicles, 1920](final/c05-vehicles-1920x1080.png).
- [Equipment & Supplies, 1920](final/c05-inventory-1920x1080.png).
- [Teams, 1680](final/c05-teams-1680x945.png), [1440](final/c05-teams-1440x900.png), [1024](final/c05-teams-1024x768.png).
- Vehicles and inventory have corresponding 1680/1440/1024 captures in `final/`.
- [Empty teams](final/c05-empty-team.png), [empty vehicles](final/c05-empty-vehicle.png), [empty inventory](final/c05-empty-inventory.png), [no matches](final/c05-no-matches.png).
- [Unresolved team](final/c05-missing-team.png), [unassigned team](final/c05-team-unassigned.png), [unclassified stock](final/c05-unclassified.png).
- [Loading](final/c05-loading.png), [error](final/c05-error.png), [signed out](final/c05-unauthenticated.png).
- [C04 material comparison](final/c04-material-reference.png).
- [Labeled full comparison](final/comparison.png), [focused inspector comparison](final/comparison-inspector.png). These are analysis composites; original screenshots and reference remain separate and unchanged.
- [Design QA](design-qa.md) records initial findings, corrections, final evidence and intentional deviations.

The final full and focused composites were inspected together with the reference. The frozen current shell intentionally retains its accepted 60px header and 64px rail instead of scaling the illustrative reference chrome. Actual data and unsupported fields differ for correctness. This is reference-aligned visual convergence, not a pixel-exact claim.

## Owner acceptance checklist and remaining boundaries

- [ ] Review Teams register/inspector proportions, selection, density and inherited background.
- [ ] Review complete Vehicles and Equipment & Supplies views.
- [ ] Confirm the truthful replacements for unsupported roster/history/district fields.
- [ ] Review smaller-screen table/inspector scrolling and keyboard behavior.
- [ ] Approve a separate Git checkpoint when satisfied.

No implementation blocker remains in the verified fixture scope. The current available-only API snapshot cannot establish total fleet/roster counts or omitted team capabilities/districts/activity. Full accessibility, additional text scales/assistive technology and fresh live operational-resource acceptance are separate open gates. At 1440, longer registers/inspectors can scroll independently; at 1024, the inspector stacks below the register. All matching records remain rendered and available through controlled scrolling. No resource editing, reservation or issuance UI was introduced. Owner acceptance is pending. The shared design/materials and C01-C04, C06-C07 content remain preserved.

Preview remains running at http://127.0.0.1:3100/resources. Build ID is recorded in verification.json. All work stays local and uncommitted. Canonical project lifecycle remains M6_M8_ACTIVE_WIP_VALIDATION. No M9, release or deployment claim. Stop after C05.
