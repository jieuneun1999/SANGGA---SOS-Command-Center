# C03 fitted layout and stable alignment

2026-10-27, Asia/Manila. Owner-requested refinement of the existing accepted visual direction. Ready for owner review, not new visual approval or release acceptance. All changes remain local/uncommitted on `codex/uxp02-2-command-center-blackened`, HEAD `ac1a3f829616b6c6f802ba054214f4766c1c7900`.

## What changed

The normal desktop Overview fits the available viewport. Incident Controls stays in a stable footer across all four tabs. The register keeps independent scrolling; long Timeline/Reports content and compact layouts can still scroll in their content region. New record/tab selections reset the content region to its top.

One named grid aligns Facts/Summary with Location, then Lifecycle with Linked Reports. Both lower panels have matching top and bottom edges with either one or two linked reports. Register priority/status badges use reserved tracks, so labels of different lengths no longer shift column positions. Critical text and all existing lifecycle labels fit their badges.

The existing status-change time remains in the selected header; redundant copies are removed from Facts and Controls. Summary has a consistent two-line frame, with native scrolling and keyboard access to the complete text when longer. Changing incidents resets that summary element. Header, field, timeline and row spacing is tightened without changing the palette, family, icons, category meanings or background.

Only three product files changed in this follow-up: `components/incidents-workspace.tsx`, `components/incident-detail-sections.tsx`, and `components/incidents-workspace.module.css` under `apps/command-center`. The new `e2e/c03-layout.spec.ts` checks actual viewport fit, shared row geometry, badge placement, keyboard access to long text and stable footer placement.

## Actual browser comparison

All captures are the running Next.js application in Edge with isolated synthetic data. None is a live protected or native-device capture. The owner's raw screenshots are not copied into this evidence directory.

| State | Render |
|---|---|
| Before at actual browser height | [1920 × 930](before/overview-1920x930.png) |
| Fitted normal Overview | [1920 × 930](final/overview-1920x930.png) |
| Smaller desktop | [1680 × 900](final/overview-1680x900.png), [1440 × 900](final/overview-1440x900.png) |
| One linked report / long summary | [Consistent panel frames](final/long-summary-one-report.png) |
| Compact actions | [1024 × 768](final/compact-actions.png) |
| All four tab states | [Overview](final/tabs/c03-overview-1920x1080.png), [Timeline](final/tabs/c03-timeline-1920x1080.png), [Units](final/tabs/c03-units-1920x1080.png), [Reports](final/tabs/c03-reports-1920x1080.png) |

Before correction, content measured 796 px inside 667 px available at 1920 × 930. Priority/status positions shifted by 20 px between fixture rows. Both regression repros failed before editing. Initial implementation passed 11/12 checks but still overflowed by 2 px at 1680 and 35 px at 1440. One focused correction removed duplicate timestamps, bounded long summaries and adjusted compact header/lifecycle/row spacing.

Final measured content/available heights are 531/531 at 1920 × 930, 501/501 at 1680 × 900 and 482/482 at 1440 × 900. Normal Overview has no vertical overflow in its right content region. Full row data remains present; no overflow is concealed by `overflow:hidden` on that region. Smaller heights, action feedback and unusually long content elsewhere can legitimately require scrolling.

## Observed verification

- 12/12 combined C03 browser checks PASS, including all nine existing functional/state/accessibility checks and three new layout checks.
- Additional Critical-label/long-status width check PASS, including actual text-fit and fixed-column assertions.
- 113 unit tests across 19 files PASS. Production build and TypeScript PASS. Affected-file lint PASS; exact final driver TypeScript/lint receipts are recorded in `verification.json`.
- Four-tab Axe reports zero violations. Summary text is reachable by keyboard; End scrolls it without moving the action footer. All seven route rail checks continue to pass.
- Layout detector reports `[]`, exit 0. No visual baseline or assertion tolerance was weakened. Source/input preservation is checked against the previous C03 receipt.

Impeccable Layout/Polish is the primary workflow. The explicitly requested frontend-design skill informed stable grouping and density while keeping the pinned identity. Review is DEGRADED single-context under the canonical one-owner packet; no independent critique is claimed. Pstack Bug fix drives actual reproduction, root-cause ownership and same-surface confirmation. One implementation pass, one rendered inspection, one material correction and confirmation were performed. No new design exploration, dependency or theme system.

Earlier C03 receipts remain historical and are not regenerated to hide this follow-up. Current source and validation evidence is in `verification.json`; original logs are retained under `tmp/uxp22/c03-layout-*`. The preview stays running at [C03 Incidents](http://127.0.0.1:3100/incidents).

Backend contracts, state transitions, map source/camera logic, shared rail, C01/C02, Mobile, packages/lockfile and the frozen master remain unchanged by this polish. No credentials, actual incident writes, Oracle changes, Git commit or push. Protected live-data and broader assistive-technology/large-text acceptance remain the earlier separate gates. Owner approval of these fitted layouts is pending; stop before C04.
