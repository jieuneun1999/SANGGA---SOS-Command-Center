# C07 History, ready for owner review

Date: 2026-10-28, Asia/Manila. Branch: `codex/uxp02-2-command-center-blackened`. Starting/current committed HEAD: `ac1a3f829616b6c6f802ba054214f4766c1c7900`, plus preserved intentional local work. **DEMO_READY_WITH_FIXTURES**, not owner acceptance or production release readiness. Canonical lifecycle remains `M6_M8_ACTIVE_WIP_VALIDATION`.

## Delivered scope

The reference's compact History heading, four-tab strip, search, dense selected-row register and top-aligned grouped inspector are implemented as editable React/CSS. The established SANGGA shell, 64px navigation rail, authenticated atmosphere and existing workspace motion remain intact. Shared mobile category glyphs/semantic accents are reused. The previous oversized introduction, text-only scope navigation, loose record cards and obsolete History CSS block are removed at their actual owners.

The four frozen scopes remain exactly **Event History, Incident Archive, Dispatch History and Operator Audit**. Event History stays the default. All counts derive from returned records, with explicit snapshot/source limits. Incident Archive includes RESOLVED/CLOSED only; Dispatch History includes COMPLETED/CANCELLED only. Operator Audit displays only AUDIT rows belonging to the selected valid terminal incident/dispatch. No live map, operational mutation, third filters sidebar, analytics strip or unsupported feature is introduced.

## Source changes

| File under `apps/command-center/` | Responsibility |
| --- | --- |
| `components/history-workspace.tsx` | Existing provider/client/state lifecycle, four scopes, search/reset, keyboard tabs, stable register columns, selection and detail/error/retry presentation. |
| `components/history-record-inspector.tsx` | Selected identity, actual facts, source-backed related records/allocations, shared chronological timeline, reason/correlation disclosures and provenance. |
| `components/history-workspace.module.css` | Scoped register/inspector geometry, material inheritance, type roles, status/category treatment, focus and responsive layouts. |
| `app/page.module.css` | Remove the obsolete History-only styling block. Remaining operational `.historyGrid` styles are preserved. |
| `lib/history-workspace-model.ts` | Retain projections/search/terminal filters; reject unrelated/stale audit detail; deterministic chronological ordering and explicit Asia/Manila formatting with year. |
| `lib/history-workspace-model.test.ts` | Audit source isolation, immutable timeline ordering/missing timestamps and UTC-to-PHT year rollover regressions. |
| `e2e/c07-fixture.ts` | Isolated synthetic returned incident/dispatch/detail records for visual and behavior checks. |
| `e2e/c07-convergence.spec.ts` | Four-size/four-scope rendering, Axe, keyboard/search/selection/races/auth/loading/error/empty/partial/zoom and C05/C06 navigation regression. |

State, design index and the existing UXP implementation record are updated with this bounded checkpoint. This evidence directory holds the supplied reference, original actual captures, comparisons, verification driver and receipts; it is not a new design authority.

## Historical integrity and interaction

The existing typed `HistoryRecord`/`HistoryDetailInput` projections, OperationsProvider and operations client still own data. A same-row click no longer clears its already-loaded detail into a loading state that cannot refetch. Audit projection now checks valid source kind/ID before exposing rows, preventing old detail from briefly supplying another source's audit register. Existing effect cleanup prevents late responses from replacing new selections. Failed detail reads have an explicit retry of that same key.

Timeline entries are the actual returned rows, ordered oldest first; equal/unknown times use deterministic IDs/type and unavailable times stay unavailable. No progression stages, actors or timestamps are manufactured. Reasons/correlation IDs remain available through native keyboard-accessible disclosures. Status transitions and recorded actors stay visible. PHT means `Asia/Manila`; UTC stored values are unchanged, and dates include the year. The register remains newest first, explicitly labeled.

Incident relationships come from returned linked reports and the operational snapshot joined by incident ID. Dispatch allocations show actual returned quantities and resolve names only through authoritative inventory records; missing names stay inventory references. No closing operator or archival classification is inferred from unrelated data. No new polling or API/schema contract.

## Actual renders and comparison

Primary 1920×1080 captures, all **isolated synthetic fixtures**, not live Oracle evidence:

- [Event History](final/event-history-1920.png)
- [Incident Archive](final/incident-archive-1920.png)
- [Dispatch History](final/dispatch-history-1920.png)
- [Operator Audit](final/operator-audit-1920.png)

Responsive examples: [1680](final/incident-archive-1680.png), [1440](final/incident-archive-1440.png), [1024 register](final/incident-archive-1024.png), [1024 inspector with keyboard access](final/compact-inspector-1024.png), [200% zoom](final/history-200-percent.png).

Comparison: [owner reference beside actual implementation](reference-vs-actual.png), [baseline beside final](before-vs-after.png). Originals are untouched; comparison copies are uniformly resized and explicitly labeled. The before capture uses the preceding sparse E2E fixture and the after uses a richer C07 fixture, so row-population differences are disclosed. The selected C07 incident `SIM-INC-0118` remains the same between initial/final implementation captures.

`reference-owner-supplied.png` is the unchanged supplied PNG. `comparison.json` records its hash/dimensions and justified deviations. Exact pixel parity is **not** claimed. Unsupported image-only date/status/district querying, pagination/lifetime totals, Resource Archive/System Activity tabs, raw-record action, unreturned closing actor and fabricated resource movements are deliberately omitted. Actual content and the accepted restrained material system control density/color. A compact source notice replaces unsupported coverage claims.

## Validation and provenance

See `verification.json` for reconciled final results, source identities, exact counts and remaining gates. Raw receipts are retained:

- `unit-current.txt`: **127/127 tests, 21 files PASS**, including 13 History model checks. `history-unit.txt` independently confirms the 13 focused checks.
- `build-final.txt`: supported webpack production build PASS, including TypeScript; build ID `1ic5yCE8BqSknBHLkC_Vz`.
- `typecheck-final.txt`: fresh standalone TypeScript PASS, exit 0.
- `lint-full.txt`: full Command Center ESLint PASS, exit 0. Affected lint receipts are also retained.
- `browser-final.json` / `.txt`: **11/11 C07 checks PASS**. Four scopes × four target sizes produce sixteen zero-violation Axe scans, no page-wide horizontal overflow, no C07 API write requests and no page errors in those checked renders.
- `browser-regression.json` / `.txt`: **18/18 PASS**, targeted C01–C06, universal rail and SANGGA login/session/motion regression. No skipped, flaky or unexpected outcomes in this run.
- `compact-access.txt` and `final/compact-inspector-access.json`: extra actual narrow keyboard-scroll access PASS.
- `detector-final.txt`: zero mechanical findings, not a proof of visual quality.
- `source-verification.json`: exact-source reconciliation and preservation of prior work; `verify-source.cjs` reruns it.

The initial baseline full-unit attempt encountered >5-second timeouts in two unrelated suites during memory pressure and was stopped without treating it as a passing baseline. The current suite rerun uses one worker/no file parallelism, unchanged test assertions/timeouts, and passes all 127 tests. The first concurrent standalone TypeScript attempt raced Next's generated type-file regeneration; it is superseded by the successful build and final sequential standalone check. The first in-progress build observed the newly added formatter import before its model export was written; the source was frozen before the successful clean builds. These failed/tooling observations remain in their raw receipts rather than being relabeled.

The first C07 browser run passed five behavior checks and failed its responsive case at a real inspector keyboard-scroll accessibility issue. The batched correction fixed that, density, typography, encoding and timeline context. The final responsive cases are split by viewport, retaining all original assertions and thresholds. No screenshot golden was regenerated or weakened. Initial/diagnostic captures remain historical; `final/` is the current review candidate. [Critique and polish record](critique-and-polish.md) distinguishes manual judgment from deterministic evidence and owner acceptance.

All browser cases use the existing isolated fixture harness, blocking actual API writes. C07 read-only behavior, selected-record audit boundaries and auth gates are verified at that layer. This pass does **not** establish new live Oracle historical-read acceptance or full assistive-technology certification. The existing root signed-out gate intentionally displays SANGGA sign-in instead of mounting History; protected records/reads are not exposed. No credential access or backend write was needed.

## Remaining limits and owner acceptance

- Source coverage remains the returned public/operational snapshot and selected detail, not an all-time archive or global ledger.
- At 1024 the register and inspector stack. Long returned detail and smaller desktop heights can require inspector scrolling; keyboard access is retained rather than hiding facts to force a sample screenshot height.
- Missing actors, assignments, locations, names and times remain explicit. Rich fixtures are not operational data.
- Broader screen-reader/cross-browser acceptance and the owner's artistic approval remain open. The Impeccable review is **DEGRADED single-context**, not independent review.

Owner review checklist:

- [ ] Approve Incident Archive composition against the supplied reference and justified contract differences.
- [ ] Approve all four scopes' typography, register alignment, selection and inspector hierarchy.
- [ ] Approve timeline density and expandable recorded context.
- [ ] Review responsive scrolling and keyboard focus behavior with actual returned records.
- [ ] Separately authorize any future controlled Git checkpoint; none is performed here.

No Citizen Mobile, API, Oracle, dependencies, login/startup or C01–C06 layout redesign. The shared CSS change removes only obsolete History-owned declarations. No commit, push, merge, deployment, M9 or M15 work. Preview remains running at `http://127.0.0.1:3100/history` for owner review.
