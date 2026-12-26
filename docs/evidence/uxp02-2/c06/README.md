# UXP-02.2 C06 Facilities — implementation and review evidence

Date: 2026-10-28 Asia/Manila. Branch: `codex/uxp02-2-command-center-blackened`. Starting/current Git HEAD: `ac1a3f829616b6c6f802ba054214f4766c1c7900`. Existing C01-C05 changes remain local and uncommitted. C06 owner acceptance is pending. Canonical lifecycle remains `M6_M8_ACTIVE_WIP_VALIDATION`.

Status: DEMO_READY_WITH_FIXTURES_AND_READONLY_PUBLIC_SNAPSHOT. Ready for owner visual review. This is browser/synthetic presentation evidence, not live Oracle availability or an operational mutation.

## Implementation and architecture

C06 retains exactly Hospitals and Evacuation Centers. The register, existing real MapLibre canvas and selected-facility inspector form one three-column workspace. Wide proportions are 24:49:27; narrow desktop layouts retain an accessible register and stack map/inspector without horizontal overflow. `/facilities` joins the existing edge-to-edge route predicate; the shared header, rail, motion and frozen atmosphere are unchanged.

`MapLoader -> MapView` remains the sole map implementation. The optional controlled `facilitySelection` contract supplies category, selected key, selection callback and explicit refocus revision. Hospital keys are `hospital:{id}`, evacuation keys are `evacuation-center:{id}`. The existing SOS selection contract remains separate. Selection updates marker presentation/camera without remounting the map. Stable filtered record arrays avoid rebuilding markers on a selection-only render. Search constrains register and markers together; stale or category-incompatible selection is reconciled by the existing pure model.

Facility-only mode excludes SOS/responder markers and operational relationship layers. Only valid geographic coordinates produce markers; absent/invalid geometry never produces an approximate point. Missing-coordinate records remain searchable and inspectable. Existing real street styling, attribution, camera controls, initial readiness/reveal, resize and reduced-motion behavior are reused. The error surface discloses map load failure while the independent reference fields remain usable.

## Canonical symbols

- Geometry/type metadata: `apps/command-center/lib/facility-symbols.ts`.
- React/DOM presenters: `apps/command-center/components/facility-symbol.tsx`.
- Shared optical dimensions: `apps/command-center/components/facility-symbol.module.css`.
- Hospital: a medical building with an incorporated small cross, muted teal `#43C6C8` on `#103036`.
- Evacuation center: a protective roof with two occupancy figures, sage `#7BCBA5` on `#173329`.

Both use local 24 x 24 vector geometry, common 1.65 stroke and consistent optical boxes. The exact same path definitions are used in the register, inspector, map markers and legend. C01 optional facility overlays reuse them as passive context; C06 markers are native buttons with type/name/status labels and a restrained selected ring. Type color never means availability. No external icon URLs, emojis or pulse effects are used for facilities. Record text is assigned through React escaping or safe DOM attributes; only fixed local geometry is drawn.

## Public data fidelity

Hospital name, reference, ownership, recorded status/activity, address, district/barangay, contact and coordinates come from the current public snapshot/projection. Hospital disclosure: “Facility reference information. Live bed availability is not provided.” No capacity or bed count is invented.

Evacuation capacity, occupied and available values are displayed independently as supplied, including zero and unknown values; no arithmetic substitutes a missing field. Synthetic operational values are labeled immediately next to capacity. Directory presence and recorded activity never guarantee present operational availability. The workspace has no booking, dispatch, route, ETA, administration or resource allocation actions. Search uses loaded reference fields rather than a new geocoder.

## Changed-file inventory

Existing product owners changed: `components/facilities-workspace.tsx`, `lib/facilities-workspace-model.ts`, `components/map-view.tsx`, `components/map-view.module.css`, `components/map-view.test.ts`, `components/app-shell.tsx`, `app/page.module.css`, `lib/facilities-workspace-model.test.ts`, plus the narrowly repaired existing `e2e/c03-convergence.spec.ts` outage driver (all under `apps/command-center`). Old Facilities CSS is removed at its owner rather than layered over. New product files: scoped Facilities CSS and the three canonical symbol files listed above. New verification files: `lib/facility-symbols.test.ts`, `e2e/c06-fixture.ts`, `e2e/c06-convergence.spec.ts`. Existing state/design index/ExecPlan and this evidence subtree record the bounded phase.

No Citizen Mobile, API, Oracle/schema, authentication/login, shared background, dependency or lockfile changes are authorized or intended. No commit, push, merge, release, deployment or C07 implementation.

## Verification and provenance

`baseline-source.json` was captured before product changes. `exercised-source.json` and `verify-source.cjs` bind final checks to exact source and reconcile every prior application/test input outside the scoped owners. The earlier C05 results remain historical, not silently relabeled C06 results.

The initial baseline Vitest fork worker stalled under resource contention and was stopped; no exact pre-edit unit baseline pass is claimed. The supported same unit suite with one thread worker passed 119 checks after initial implementation. The final full suite passes 121 checks in 20 files. After the final presentation repairs, all 28 affected checks pass again. Standalone TypeScript, full ESLint, final affected-file lint and the latest production build pass. See `verification.json` for exact scope and source receipts.

The supplied reference is copied unchanged as `reference-owner-supplied.png`. `before/` contains actual isolated Edge baseline captures for both old C06 categories and C01 facility context. `final/` contains actual Edge captures using explicitly synthetic GET fixtures, numeric public API IDs and the real read-only OpenFreeMap basemap. C06 non-GET API handling remains blocked. Existing operational regression drivers may simulate commands entirely within isolated routes; no live credentials or real operational writes are involved. Socket events in these checks are simulated refresh/reconciliation evidence, not proof of live backend delivery.

Direct browser connector probe returned “Local browser use is disabled in Work settings”; the already-installed explicit project Edge/Playwright path supplies browser verification without changing global configuration or installing an engine.

## Visual review and owner gate

Impeccable Operate/craft floor and image-to-code are applied to the pinned reference, existing production app and accepted SANGGA shell. Review is **DEGRADED: single-context**, under the governing one-owner packet; no independent critique or owner approval is implied. Full/focused comparisons and the bounded correction/confirmation record are inspected and recorded in `design-qa.md`. Specification and engineering self-review pass within the recorded scope; owner approval remains pending.

Intentional differences: actual facility count/order/coordinates and facts follow the supplied snapshot, not screenshot sample values; the real accepted C01 cartography is preserved; one functional loaded-facility search replaces unsupported geocoding/decorative filter controls. The established shell and frozen atmosphere win over older image chrome. No claim of literal pixel equality or live facility availability.

Owner review checklist:
- [ ] Both category compositions, density and inspector typography match the intended reference closely.
- [ ] Building and protective-shelter symbols are clear and consistent across C06 and C01.
- [ ] List/marker selection and camera behavior feel restrained and coherent.
- [ ] Public limitations, missing coordinates and synthetic capacity are clear.
- [ ] Responsive layout, keyboard flow and source-data fidelity are acceptable.

C06 approval remains an owner decision. Stop before C07 and any Git publication.


## Final verification results

- Full mobile-independent Command Center unit suite: **121 passed / 20 files**. Final affected unit rerun: **28 passed / 3 files**.
- Standalone TypeScript, full ESLint, final affected-file lint, production build and `git diff --check`: **PASS**.
- Broad Edge run: **46 passed, 3 failed, 3 historical helpers skipped**. Failures were investigated and repaired, not hidden: C01 passive facility hit interception; a C03 fixture recovery race; a C06 exact-text locator. A subsequent focused layout probe revealed duplicate capacity caveats causing 1440px-height overflow; redundant copy was consolidated without removing any fact or synthetic warning.
- Final affected Edge confirmation: **14 passed, 1 historical helper skipped**. Combined current unique coverage is **49 passed, 3 historical capture helpers skipped**, with no unresolved failure. Raw broad and confirmation JSON reports remain separate.
- All C01 map checks pass after priority repair: initial readiness/reveal, motion/anchoring, fast-pan interactivity, report hover/selection/camera, controls and viewport fit.
- C02-C05 presentation, state/navigation, universal rail and shared-material regression checks pass in the broad run on their preserved inputs. C03's revised outage driver additionally passes in the final confirmation; its production UI is unchanged.
- C06: eight category/viewport Axe scans report **zero violations**; all four target sizes pass geometry/overflow checks. Normal wide inspectors fit completely at 1920, 1680 and 1440. At 1024 the inspector stacks below the map with safe scrolling; the register retains and reveals its selected row.
- List/keyboard marker selection, same-map/same-marker survival, missing/invalid geometry, search reconciliation, reconnect refresh/removal, zero/null/synthetic capacities, empty/loading/error/retry and basemap failure pass.
- No visual goldens or acceptance tolerances were weakened. No new dependencies or real operational writes.

A final whitespace-only source cleanup has an explicit identical-emitted-JavaScript proof in `whitespace-equivalence.json`; no executable UI change occurred after the repair build. Source reconciliation now covers 383 application/test inputs, 367 prior inputs preserved, nine scoped existing changes (including the existing C03 verification-driver repair), seven new inputs and zero unexpected changes. `changed-files.json` is the bounded manifest; the preceding C01-C05 dirty work remains intact.

## Read-only public data findings

One existing local `GET /api/operations/snapshot` returned **11 hospitals and 24 evacuation centers**. Only facility fields were retained in ignored local tmp; no SOS data was retained in that capture input. The two public-snapshot screenshots replay these actual returned fields through the existing boundary parser, using synthetic authentication/clock/socket context. Header clock/realtime labels in those captures are not live integration evidence.

**All 11 returned hospitals lack coordinates.** Their records remain inspectable and honestly show Location unavailable, with no guessed marker. All 24 returned centers have valid coordinates and are plotted at the supplied positions. Capacity synthetic flags remain visible. Two hospital and two center names contain upstream replacement characters; the UI preserves them rather than silently inventing repaired names. These are data-quality limitations for a separately authorized future pass, not a reason to seed or rewrite Oracle during C06.

Coordinates are formatted to five decimal places in the inspector; marker and camera targets use the supplied numeric precision. No bed, routing, ETA, tracking or availability guarantee is added. External basemap access and the previously documented uncached fast-pan loading limits remain separate concerns. Broader screen-reader/text-zoom acceptance remains open.

## Rendered review entrypoints

| Evidence | Path |
| --- | --- |
| Hospitals, mapped synthetic fixture, 1920 | [Hospital composition](final/c06-hospitals-1920x1080.png) |
| Evacuation centers, synthetic fixture, 1920 | [Evacuation composition](final/c06-evacuation-centers-1920x1080.png) |
| Actual public hospital fields, no invented positions | [Public hospitals](final/c06-public-hospitals-no-coordinates.png) |
| Actual public evacuation-center fields/positions | [Public centers](final/c06-public-evacuation-centers.png) |
| 1680, 1440 and 1024 variants, both categories | [Raw captures](final/) |
| Keyboard/map-selected center | [Selection](final/c06-map-selected-evacuation-center.png) |
| Zero/synthetic capacity | [Capacity](final/c06-zero-availability-synthetic.png) |
| Unavailable capacity | [Unavailable](final/c06-unavailable-capacity.png) |
| Missing coordinates | [Missing geometry](final/c06-missing-coordinates.png) |
| Map failure with usable records | [Map unavailable](final/c06-map-unavailable.png) |
| Empty/loading/error/no results | [State captures](final/) |
| C01 hospitals | [Hospital layer](final/c01-hospital-reference-overlay.png) |
| C01 evacuation centers | [Evacuation layer](final/c01-evacuation-reference-overlay.png) |
| C01 both layers and selected SOS | [Both layers](final/c01-both-facility-overlays.png) |
| Full/focused owner reference comparison | [Full](reference-comparison-full.png), [focused](reference-comparison-focused.png) |
| Before/after actual rendering | [Comparison](before-after-full.png) |
| C01 cartography before/after | [Cartography](c01-cartography-comparison.png) |
| Canonical type geometry in monochrome | [Symbols](facility-symbols-monochrome.png) |
| Source, checks and limitations | [Verification](verification.json), [source receipt](exercised-source.json), [file manifest](changed-files.json) |

The accepted shared background, login, Citizen Mobile, API/Oracle, manifests/lockfile, frozen master and earlier workspace layouts remain preserved. The current local preview stays available at `http://127.0.0.1:3100/facilities`. No commit, push, merge, deployment or C07 work occurred.
