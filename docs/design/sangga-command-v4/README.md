# SANGGA Command V4 — Desktop UI/UX revamp (design reference)

**Status:** owner-preferred visual direction and implementation reference, 2026-11-08 (Asia/Manila). **Design only.** This commit changes no Command Center, Mobile, API, Oracle, Socket.IO or test source. The 2026-10-28 C01–C07 visual checkpoint, the frozen screen structure and the canonical `state.md` lifecycle (`M6_M8_ACTIVE_WIP_VALIDATION`) are unchanged. This document does not accept implementation, accessibility or release readiness.

**Base inspected:** `apps/command-center` at `codex/m6-m8-functional-e2e` `67e538ae9dbbc3371dcb4c3e3449e7b449e3a7f9`. That commit carries the C01–C07 visual convergence plus later functional fixes, so it is newer than `codex/uxp02-2-command-center-blackened` (`e21701b`). This branch sits on top of `design/sangga-citizen-v4-mobile-revamp` so both V4 references live together.

**Design canvas:** the interactive canvas is the owner's private Claude Design artifact, <https://claude.ai/artifact/J2cQAZcagB74qjQwznP8uQ>. Its source is mirrored in [`canvas/`](canvas/) (see [Canvas source](#canvas-source)).

**Companion:** [SANGGA Citizen V4](../sangga-citizen-v4/README.md) is the mobile half of the same system. Category colours, status colours, the atmosphere and the panel material are shared.

---

## For the implementing agent — read this first

1. This is a **visual pass on the existing Command Center**. Keep every workspace, tab, filter, control, label, inspector field, route and behaviour. Do not add buttons, navigation modules or data.
2. **MapLibre stays** (owner decision, 2026-11-08). Keep OpenFreeMap vector tiles, attribution, camera policy, layer toggles and the facility-selection contract. Only paint colours and marker styling change. See [MapLibre basemap](#maplibre-basemap-kept-colours-only).
3. The prototype map is an illustrative SVG. It shows intended chrome and marker styling only. It is not a replacement for the real map.
4. The login is **out of scope**. Its mismatch is recorded as a separate recommendation.
5. Work in small PRs, one surface at a time, with before/after screenshots at 1920 × 1080 and 1024 × 768. Recapture `docs/evidence` renders after each PR.
6. Treat the renders in [`renders/`](renders/) as the visual target and the tables below as the spec. Where they disagree, the tables win.

---

## Renders

Synthetic design renders produced from the canvas source with the Design canvas runtime and the Inter typeface. They are **not** app captures. Every record uses a `SIM-` prefix.

### Workspaces at 1920 × 1080

| C01 Live Operations | C02 Overview | C03 Incidents |
|---|---|---|
| <img src="renders/c01-live-operations.webp" width="300" alt="C01"> | <img src="renders/c02-overview.webp" width="300" alt="C02"> | <img src="renders/c03-incidents-overview.webp" width="300" alt="C03"> |

| C04 Dispatches | C05 Resources | C06 Facilities | C07 History |
|---|---|---|---|
| <img src="renders/c04-dispatches-approved.webp" width="225" alt="C04"> | <img src="renders/c05-resources-teams.webp" width="225" alt="C05"> | <img src="renders/c06-facilities-hospitals.webp" width="225" alt="C06"> | <img src="renders/c07-history-incident-archive.webp" width="225" alt="C07"> |

### States

- **C01:** `c01-received-report` (Received report, Acknowledge report primary), `c01-operations-drawer` (drawer representation)
- **C03:** `c03-incidents-timeline`, `c03-incidents-units`
- **C04:** `c04-dispatches-recommended` (defers to Live Operations), `c04-dispatches-terminal` (Cancelled, read-only)
- **C05:** `c05-resources-vehicles`, `c05-resources-equipment`
- **C06:** `c06-facilities-evacuation` (synthetic capacity block)
- **C07:** `c07-history-event`, `c07-history-dispatch`, `c07-history-audit`

### Viewports

`vp-1680-c01`, `vp-1440-c03`, `vp-1024-c01`.

### Boards

- `board-main-prototype`: review controls and per-workspace notes
- `board-before-after`: real 1920 captures beside V4
- `board-design-system`: the shared system
- `board-analysis`: mobile-to-desktop analysis, audit, final review
- `board-handoff`: implementation handoff

---

## Design tokens

Extend the existing names in `apps/command-center/components/command-shell.module.css` (`.appShellLive`). Do not introduce a parallel token set.

| Token | Current | V4 |
|---|---|---|
| `--rc-canvas` | `#07090d` | kept |
| `--rc-surface-1 / -2 / -3` | `#0b1017 / #0e151e / #101b28` | kept |
| `--rc-text / -muted / -subtle` | `#f5f7fb / #b6c1d0 / #8594a7` | kept |
| `--rc-accent` | `#268cff` | kept (selection, focus) |
| `--rc-accent-action` | `#123c72` | `#2468c8`, button gradient `#2468c8 → #1a55a8`, border `rgb(120 170 255 / .30)` |
| `--rc-danger` | `#e23842` | `#ff4d5e` for tags and the CRITICAL glyph |
| `--rc-warning` | `#d9a34a` | `#e9bd6c` for tags; keep `#d9a34a` for fills |
| `--rc-success` | `#55b896` | kept |
| `--dashboard-atmosphere` | 85/68 · 76/72 · 80/64 % ellipses | `radial-gradient(ellipse 72% 58% at 12% 6%, rgb(18 62 108 / .22), transparent 70%), radial-gradient(ellipse 58% 52% at 52% 58%, rgb(12 42 78 / .08), transparent 70%), radial-gradient(ellipse 62% 46% at 94% 98%, rgb(14 44 79 / .09), transparent 70%), #07090d` |
| `--dashboard-panel` | `rgb(11 16 23 / .36)` | `linear-gradient(180deg, rgb(18 26 36 / .66), rgb(11 16 23 / .62))` |
| `--dashboard-border` | `#1b2938` | `rgb(255 255 255 / .065)` |
| `--dashboard-selected` | `rgb(16 31 46 / .96)` | fill `rgb(38 140 255 / .09)`, border `rgb(38 140 255 / .48)` |

`app/globals.css` still declares the older `#020914`-era `--rc-*` values, which `.appShellLive` overrides. Align or alias them so the values live in one place. Do this last.

### New tokens

**Incident status**

| Status | Colour |
|---|---|
| OPEN | `#ff6a72` |
| ACKNOWLEDGED | `#e9bd6c` |
| IN_PROGRESS | `#5aa9ff` |
| RESOLVED | `#55b896` |
| CLOSED | `#8594a7` |

**Dispatch status**

| Status | Colour |
|---|---|
| RECOMMENDED | `#e9bd6c` |
| APPROVED | `#7ab8ff` |
| EN_ROUTE | `#5aa9ff` |
| ARRIVED | `#2ccbcd` |
| COMPLETED | `#55b896` |
| CANCELLED | `#8594a7` |

**Report status**

| Status | Colour |
|---|---|
| RECEIVED | `#e9bd6c` |
| VERIFIED | `#55b896` |

**Priority**

| Priority | Colour |
|---|---|
| LOW | `#8594a7` |
| MEDIUM | `#b6c1d0` |
| HIGH | `#f2a33a` |
| CRITICAL | `#ff4d5e` |

**Category** (shared with Citizen V4). Each sits on a disc with a 10% tint and a 34% ring.

| Category | Colour |
|---|---|
| MEDICAL | `#ff4d5e` |
| FIRE | `#ff7a45` |
| POLICE | `#3da5ff` |
| TRAFFIC | `#f6b240` |
| NATURAL_DISASTER | `#2ccbcd` |
| HAZARD | `#9b7bff` |
| UTILITY_OUTAGE | `#36c2ea` |
| OTHER | `#a9b8c8` |

**Facility symbols** stay canonical (`facility-symbol.tsx`):

| Facility | Symbol colour | Background |
|---|---|---|
| Hospital | `#43c6c8` | `#103036` |
| Evacuation center | `#7bcba5` | `#173329` |

## Shared primitives

| Primitive | Spec |
|---|---|
| Panel | radius 12, 1 px `rgb(255 255 255 / .065)`, `--dashboard-panel`, inset top `rgb(255 255 255 / .035)`, 12 px gutters |
| Register row | radius 10, 10–11 px padding, transparent border. Selected uses `--dashboard-selected`; hover adds a 2.5 % white lift only |
| Status tag | 6 px dot + uppercase text, 10.5 px / 600 / `.12em`. No filled pill |
| Priority glyph | four 3 px bars, heights 4 / 6 / 8 / 10, filled to level in the priority colour, rest `rgb(255 255 255 / .14)` |
| Category disc | 32–36 px in rows, 50 px in inspector headers, Lucide-style icon at a 1.6–1.8 stroke |
| Eyebrow | 10.5 px / 600 / `.14em` caps, `#8594a7` |
| Primary button | height 32–38, radius 8, action gradient. **One per decision area** |
| Secondary button | border `rgb(255 255 255 / .10)`, background `rgb(255 255 255 / .02)` |
| Focus | `0 0 0 2px #07090d, 0 0 0 4px #268cff` |
| Type | Inter, tabular numbers. Display 20/26, title 16–18/22, body 13/19, meta 11.5–12/16. **Nothing operational below 10.5 px** |
| Motion | selection 140 ms ease-out, map focus 360 ms `cubic-bezier(.2,.8,.2,1)`, toast fade 200 ms. Honour `prefers-reduced-motion` |

## Shell

- **Rail (76 px, `workspace-rail.tsx`):** the active item gets a `rgb(38 140 255 / .10)` fill and a `.32` border instead of a solid block. Labels are 10 px or larger and icons 20 px.
- **Header (56 px, `top-status-bar.tsx`, `sangga-brand.tsx`):**
  - mark, wordmark and the COMMAND CENTER caption
  - the breadcrumb `Command Center / {workspace} {sub}`
  - the realtime pill (connected, or Attention · Realtime issue)
  - the clock
  - the operator block and Sign out
- **Main:** the atmosphere sits behind translucent panels.

## Per-workspace spec

Column widths step at a content width (`cw`) of 1600 and 1200 px.

| Workspace | Layout | V4 changes | Must stay |
|---|---|---|---|
| **C01 Live Operations** | Queue 340 / 304 / 256, map, inspector 380 / 332 / 284 | The queue row, map marker ring and inspector header share one selection. Acknowledge report is primary only while Received; after that Open operations leads and Report acknowledged is a quiet confirmation. The map chrome consolidates into a title chip, one control stack, a collapsible legend and one layers bar. Below 1200 the legend starts collapsed, Focus map goes icon-only (keeping its accessible name) and layer labels shorten. The queue row shows the place only, with the district in the inspector | Filters, search, linked-incident rule ("A VERIFIED SOS report is not automatically an incident"), Operations Drawer sections and controls, View on map, Focus map, map layers |
| **C02 Overview** | KPI strip, two register columns, readiness strip | Four KPIs in one strip with labelled pairs (teams, responders). Needs attention and Active responses use the shared register row. Readiness ratios are labelled, e.g. `5 / 9 listed` | Refresh, View reports, View all, View resources, and their destinations |
| **C03 Incidents** | Register 600 / 470 / 380 with filters, detail column | Priority glyph plus status tag. Flattened Overview panels. Category discs | Overview / Timeline / Units / Reports tabs, the fixed Incident Controls footer (Update Status primary, Set Priority secondary), lifecycle stepper |
| **C04 Dispatches** | Grouped register, detail grid | The identity and status lead the header, with the incident on a secondary line. The stepper sits next to a single Next authorized action panel | Mark En Route / Arrived / Complete (`nextDispatchAction`), RECOMMENDED copy and Open Live Operations, terminal read-only copy, CANCELLED kept separate from the stepper, Resource allocations with View resources |
| **C05 Resources** | Slim summary strip, tabbed table, inspector | Shared table with tabular columns, dot tags, hairline-grouped inspector | The three tabs, search, status filter, Reset, the "Available-only snapshot" note, every inspector field |
| **C06 Facilities** | Register, scoped facility map, inspector | Canonical symbols as one tile style, shared selection ring, compact legend | Hospitals / Evacuation Centers tabs. "Live bed availability is not provided." Synthetic capacity stays inside a labelled block. Facilities without coordinates show "No position" and no marker. No invented coordinates |
| **C07 History** | Four scope tabs, register table, record inspector | Read-only stated once in the header. Dot-node timeline with `from → to` and actor on separate lines. Fixed register grid | All four scopes. Event History stays the app default; Incident Archive is the reference capture. Operator Audit stays scoped to the selected source record and states that it is "not a global audit ledger" |

## MapLibre basemap (kept, colours only)

Change only paint values in `DEFAULT_MAP_STYLE` (`apps/command-center/lib/map-config.ts`) and the overlay layers in `components/map-view.tsx`. These are starting values: tune them against real tiles at zoom 11–16, and keep place labels at 4.5:1 contrast or better.

| Layer | Current | V4 starting value |
|---|---|---|
| `background` | `#070e15` | `#080c12` |
| `landcover` | `#0e1d1b` @ .65 | `#0c1714` @ .55 |
| `landuse-residential` | `#0d1720` @ .60 | `#0b121b` @ .60 |
| `landuse-park` | `#11241f` @ .72 | `#0c1714` @ .70 |
| `water` | `#071925` | `#0b1826` |
| `waterway` | `#28536b` | `#1d3a52` |
| `building` fill / outline | `#162433` / `#22394a` | `#111a25` / `#1a2635` |
| `road-casing` | `#0a121b` | `#070a0f` |
| `road-network` ramp | `#658197 · #456176 · #304c60 · #20394c` | `#3e5670 · #2e4560 · #21324a · #1a2838` |
| `railway` | `#465360` | `#2e3845` |
| `boundary` | `#36556c` | `#2a3c50` |
| water / road / place labels | `#74a1bc · #92a8ba · #afc4d5` | `#5f86a6 · #7f8fa2 · #9aa9ba`, halo `#080c12` |
| QC boundary line (`map-view.tsx`) | `#216B9B` @ .50 | `#5AA9FF` @ .32, optional 6 / 5 dash |
| Operational link (`map-view.tsx`) | `#216B9B` @ .68 | `#268CFF` @ .55, halo `#07090D` |

**Markers (`map-view.module.css`):**

- Retint the category classes to the V4 accents and use the category-disc treatment.
- The selected marker gets a 3 px canvas gap and a 2 px `#268CFF` ring.
- Keep marker sizes, the focus-visible styles, the Received pulse and the reduced-motion rule.

## Implementation sequence

| Step | Scope | Files |
|---|---|---|
| P1 | Tokens and shell | `command-shell.module.css`, `workspace-rail.tsx`, `top-status-bar.tsx`, `sangga-brand.tsx` |
| P2 | Shared primitives: status tag, priority glyph, register row, category disc, buttons, focus | shared component or CSS module, then adopt per workspace |
| P3 | C01 and map | `command-center-shell.tsx`, `live-operations.module.css`, `map-view.tsx`, `map-view.module.css`, `lib/map-config.ts`, `operations-drawer.tsx` |
| P4 | C02–C07, one per PR | `operator-overview.*`, `incidents-workspace.*`, `incident-detail-sections.tsx`, `dispatches-workspace.*`, `dispatch-detail-sections.tsx`, `resources-workspace.*`, `resource-inspector.tsx`, `facilities-workspace.*`, `facility-symbol.*`, `history-workspace.*`, `history-record-inspector.tsx` |
| P5 | Clean-up | `app/globals.css` token alignment. Hard-coded colours in `app/page.module.css` (4,975 lines), replaced as each surface is touched. No structural rewrite |

## Acceptance criteria

- **Visual match:** at 1920 × 1080, each C01–C07 capture matches its render here in layout, hierarchy and colour, allowing for normal rendering differences and real data.
- **Type size:** no text that carries operational meaning renders below 10.5 px.
- **Status and priority:** they never share the same visual form.
- **Selection:** the selected record shows the same blue in the register row, the map marker and the inspector.
- **1024 × 768:** no horizontal scroll and no clipped primary actions.
- **Focus:** a visible focus ring on every interactive element.
- **Contrast:** WCAG AA for text on panels.
- **Motion:** `prefers-reduced-motion` removes map fly-to and fade transitions.
- **Tests:** existing unit and e2e tests pass unchanged, except for snapshots and visual baselines that the restyle intentionally changes.

## Functional preservation

- **Controls and data:** every current label, button, tab, filter and inspector field stays, with the same behaviour and API calls.
- **Named actions:**
  - Acknowledge report
  - Open operations
  - View on map
  - Focus map
  - map layers
  - Update Status
  - Set Priority
  - Mark En Route, Mark Arrived and Mark Complete
  - Open Live Operations
  - View resources
  - Refresh
  - Reset
  - Sign out
- **Dispatch approval:** RECOMMENDED dispatches still defer approval and resource reservation to Live Operations deep controls.
- **Out of scope:** no API contract, Oracle schema, Socket.IO, auth, login or Mobile changes.

## Regression surfaces

- **`map-view`:** marker states, popups, attribution and layer toggles (701 lines of CSS); `map-view.test.ts`.
- **`live-operations-model.test.ts`:** selection and filter behaviour.
- **`app/page.module.css`:** overrides that target class names the shell changes.
- **Overlays:** `operator-login-dialog`, `session-introduction` and `mobile-incident-sheet` sitting over the new atmosphere.
- **Realtime Attention state:** colours in the header and toasts.
- **Evidence:** checkpoint renders and the screenshot scripts under `docs/evidence/uxp02-2`.

## Audit summary (current build)

Sources: `docs/evidence/uxp02-2/command-center-checkpoint/renders/*.png` (1920 × 1080) and the `apps/command-center` source at the base commit.

### Strengths to keep

- **Base and layout:** the graphite and blue base, the 76 px rail and the three-column workspace pattern.
- **Map:** the real MapLibre map with OpenStreetMap attribution.
- **Copy:** honest operational wording, such as "Available-only snapshot" and "Live bed availability is not provided".
- **Structure:** the shared register, detail and inspector pattern across C03–C07.
- **Lifecycle:** steppers in C03 and C04, and read-only scoping in C07.

### Issues

| Issue | Where |
|---|---|
| Rows, rail labels and header meta sit around 8–10 px at 1920. | all |
| Priority and status are both filled, bordered pills (HIGH next to IN PROGRESS); C02 merges them as `CRITICAL · OPEN`. | C02–C04 |
| Bordered cards are nested inside bordered panels. | C03, C04 |
| The selected state differs between workspaces, and the map marker only partly matches it. | C01, C03, C06 |
| Map chrome is split across separate floating pieces. | C01 |
| Readiness and capacity pairs are unlabelled. | C02 |
| Panels stretch to full height when there are few records. | C01 |
| The active rail item is a solid block. | shell |
| Tokens are duplicated between `globals.css` and `.appShellLive`. | tokens |

### Separate recommendation (not part of this pass)

The login uses a brighter, more saturated atmosphere and a larger wordmark than the app shell. Align it in a separate change. No Google or Microsoft sign-in is proposed.

### Noted, not designed

These would change functionality, so they are out of scope:

- keyboard register navigation
- saved filters
- marker clustering
- live bed availability, which has no data source

## Prototype limitations

- **Map:** an illustrative SVG base layer with approximate positions. The production map remains MapLibre.
- **Operations Drawer:** shown as a representation of its existing sections. Its deep controls are not simulated.
- **Interactions:** acknowledge, status, priority and dispatch-progress actions only change local prototype state. The clock, Refresh and Sign out are simulated with toasts.
- **Selects:** native select menus. Production keeps its existing select component.
- **Data:** synthetic `SIM-` records only. Hospital names are real Quezon City facilities used as labels; their contacts, references and positions in the prototype are not authoritative.

## Canvas source

[`canvas/`](canvas/) mirrors the Claude Design canvas files.

- `canvas.json`: layout and board index.
- `App.dc.html`: the shell (rail, header, toasts, workspace routing). It mounts the seven workspace components.
- `W01.dc.html` … `W07.dc.html`: the workspace content for C01–C07, each with its simulated interactions.
- `Main.dc.html`: the review prototype (workspace and viewport switcher, realtime toggle, reset, notes).
- `C01-LiveOperations.dc.html` … `C07-History.dc.html`: 1920 × 1080 gallery frames.
- `Responsive.dc.html`: viewports at 1680, 1440 and 1024.
- `BeforeAfter.dc.html`, `System.dc.html`, `Analysis.dc.html`, `Handoff.dc.html`: comparison and documentation boards.

The files load the Design canvas runtime (`./support.js`), which is not committed. They render inside the canvas, not as standalone pages. They reference canvas-hosted `/_blob/` assets, which are copies of repo files:

| Blob id | Repo file |
|---|---|
| `010310a9b04ab3d4253c72f9c21eacca` | `apps/command-center/public/brand/sangga-mark.svg` |
| `f952ceb23aa111b2a9e4b87edbd9c460` | `apps/command-center/public/brand/sangga-wordmark.svg` |
| `ae6ce87632466aa082e61852dcb1f9bc` | `docs/evidence/uxp02-2/command-center-checkpoint/renders/c01-live-operations.png` |
| `c200282773685db372c499bd6c553e22` | `…/renders/c02-overview.png` |
| `be694dc4d96dc26f1dbf6e0aa5aae065` | `…/renders/c03-incidents.png` |
| `54b4781e993759c557dd40d17661af39` | `…/renders/c04-dispatches.png` |
| `b2fd7235ddb1005ae116d0fd0c090449` | `…/renders/c05-teams.png` |
| `f085bbbc86dc338230e1e6cab29bc9d3` | `…/renders/c06-hospitals.png` |
| `857279d7ed92a1f935af97006dbd9845` | `…/renders/c07-incident-archive.png` |

The prototype is a design simulation. It has no live API, Oracle, Socket.IO, account or emergency-service connection.

## Open decisions

- **Basemap values:** final tuning against real tiles. The table holds starting values only.
- **Shared primitives:** whether they become a small shared component set or stay as CSS-module patterns per workspace.
- **Login:** when to align it with the V4 shell, as a separate change.
- **Long names at 1024 × 768:** whether category names should wrap instead of truncate in the C01 queue.
