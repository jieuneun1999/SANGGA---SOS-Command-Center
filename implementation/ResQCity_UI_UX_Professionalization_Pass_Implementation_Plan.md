# ResQCity UI/UX Professionalization Pass
## Final Codex Implementation Plan — UI-Only, Architecture-Preserving

**Project:** ResQCity — Oracle-Powered Agentic Disaster Response & Citizen SOS Information Management System  
**Pass name:** `UXP-01 — Operational UI/UX Professionalization Pass`  
**Classification:** Cross-cutting presentation/UX checkpoint; **not a new canonical numbered milestone**  
**Placement:** After the current M6–M8 operational core implementation/validation work and before M9 orchestration/evidence work  
**Current source branch:** `codex/m6-m8-wip`  
**Current canonical state:** `M6_M8_ACTIVE_WIP_VALIDATION`  
**Primary visual reference:** finalized ResQCity Live Operations reference image supplied with this plan  
**Research authority:** `deep-research-report (8).md`  
**Frozen architecture authority:** `implementation/ResQCity_Project_Concept_Frozen_Implementation.md`  
**Operational implementation authority:** existing M6–M8 implementation plan + current repository code  
**Execution rule:** UI/UX polish only. No backend, Oracle, DBMS, workflow, or milestone-semantic drift.

---

# 0. Executive Directive

This pass exists to make the current ResQCity user interfaces feel like a serious emergency-operations platform without changing what the system fundamentally is.

The current system already has the correct technical and operational foundation. The goal is not to redesign the product, invent new workflows, or make image-generation mockups become product requirements.

The goal is:

```text
CURRENT FUNCTIONAL RESQCITY
        +
disciplined visual tokens
        +
map-dominant operational hierarchy
        +
clear workspace separation
        +
nontechnical operator-facing views
        +
reduced visual entropy
        +
responsive operational UX
        =
PROFESSIONAL RESQCITY UI
```

The implementation must preserve all current M0–M8 behavior.

The **written specification in this file is authoritative over every supplied image**.

Images define:

```text
visual tone
layout inspiration
density
relative hierarchy
spacing
map emphasis
```

Images do **not** automatically define:

```text
new data
new business logic
new backend endpoints
new milestones
new routing capability
new ETA capability
new live sensor capability
new external integrations
new database entities
```

If an image implies a feature that this document explicitly excludes, **do not implement the feature**.

---

# 1. Milestone Placement

Do not renumber the frozen roadmap.

Do not create a canonical `M9` for this work.

Use the internal checkpoint:

```text
UXP-01
Operational UI/UX Professionalization Pass
```

It sits conceptually here:

```text
M0–M5 foundation / first slice
        ↓
M6–M8 Operational Response Core
        ↓
UXP-01 UI/UX Professionalization Pass
        ↓
M9–M11 Evidence / Verification Core
        ↓
M12–M14 Knowledge + Agentic Decision Support
        ↓
M15 historical/readiness
        ↓
M16 final reliability/hardening
        ↓
M17 stretch / live tracking / advanced operations
```

This checkpoint does **not** alter the frozen milestone document.

When complete, documentation may record:

```text
UXP1_READY
```

or equivalent as an auxiliary state marker.

Do not claim UXP-01 complete if the current M6–M8 browser action/reconnect acceptance remains unverified.

Recommended branch flow:

```text
codex/m6-m8-wip
        ↓
finish/preserve current M6–M8 browser acceptance evidence
        ↓
create UI polish branch/checkpoint
        ↓
UXP-01
        ↓
full regression
        ↓
owner review
```

`main` remains untouched until the owner explicitly authorizes release/merge.

---

# 2. Current Repository Boundary

At the start of this plan, current project state records:

```text
STATUS:
M6_M8_ACTIVE_WIP_VALIDATION

READINESS:
CP1–CP5 and CP7 verified against live local Oracle.
CP6 implementation and layout checks current.
Credentialed citizen-SOS → Oracle → command-center browser flow,
action/reconnect acceptance, and final reconciliation remain open.
```

Current evidence already includes:

```text
Oracle migration versions 1/2/3
Oracle Spatial metadata/indexes 8/8
0 invalid objects
M8 live harness 10/10
API unit tests 159
API e2e tests 50
command center tests 46
mobile tests 21
database source contracts 20
workspace typecheck/lint/build clean
```

Therefore UXP-01 must **not** reopen verified backend/database logic.

---

# 3. Authority Precedence

If instructions conflict, follow this order:

```text
1. Frozen implementation architecture
2. Current verified repository behavior
3. M6–M8 implementation contracts
4. This final UXP-01 specification
5. Deep-research report
6. Final Live Operations visual reference
7. Older generated mockups
```

Important:

> The final Live Operations image is a visual reference, not a literal feature contract.

Older generated Overview / Incidents / Dispatches / Resources / Facilities / History images are composition references only.

Do not blindly reproduce unsupported values, fake ETA, fake weather, fake occupancy, or mock data shown in generated images.

---

# 4. Non-Negotiable Architectural Invariants

The following must remain unchanged:

```text
Oracle AI Database 26ai Free
= sole authoritative operational database

NestJS
= application boundary, auth, validation, transaction orchestration

PL/SQL
= DBMS business invariants and operational transitions

Next.js command center
= operator presentation/application surface

React Native + Expo
= citizen SOS application

MapLibre GL JS
= sole map renderer

Oracle Spatial
= geographic authority

Socket.IO
= post-commit notification / reconciliation signal

REST
= authoritative client readback

REPORT != INCIDENT

human authorization
= required for consequential dispatch actions

n8n production orchestration
= NOT part of this pass

AI / RAG / LLM
= NOT part of this pass
```

Do not modify:

```text
apps/api/
database/
n8n/
implementation/ResQCity_Project_Concept_Frozen_Implementation.md
```

except documentation references explicitly approved at the final documentation checkpoint.

No frontend view may:

```text
connect directly to Oracle
invent operational facts
invent ETA
bypass NestJS auth/RBAC
change dispatch semantics
change resource reservation semantics
change incident/report relationships
```

---

# 5. Intentional Final Product Direction

The design goal is:

> **Calm operational intelligence.**

Not:

```text
cyberpunk dashboard
generic SaaS admin template
Dribbble card mosaic
neon map concept
Palantir clone
government portal template
```

The final surface must feel:

```text
dark
precise
quiet
dense only where necessary
spacious where decisions happen
semantic rather than decorative
```

The core visual rule is:

```text
90% structural navy / charcoal / neutrals
interaction blue only where needed
red only for emergency/consequence
amber only for warning/pending
green only for healthy/verified/completed
```

No emergency category receives its own decorative color family.

Category distinction should come primarily from:

```text
icon
label
text
shape/context
```

Severity/state owns color.

---

# 6. Final Visual Token Contract

Codex must centralize the command-center theme before screen-specific restyling.

Use:

```css
:root {
  --rc-canvas: #030810;

  --rc-surface-1: #07111b;
  --rc-surface-2: #0b1722;
  --rc-surface-3: #0f1d29;

  --rc-border: #1b3041;
  --rc-border-strong: #29465b;

  --rc-text: #eef4f7;
  --rc-text-muted: #a8bac5;
  --rc-text-subtle: #7e95a3;

  --rc-accent: #59b5e8;

  --rc-danger: #f45b52;
  --rc-warning: #e3a744;
  --rc-success: #62c986;

  --rc-radius-sm: 4px;
  --rc-radius-md: 8px;
}
```

## Hard styling rules

```text
Main panel:
surface-1
1px border
8px max radius
no decorative glow

Nested section:
prefer divider
avoid nested rounded card

Selected row:
surface-3
accent left border/indicator

Primary ordinary action:
blue accent

Critical/destructive:
red only when action is truly critical

Warning:
amber

Success/healthy:
green

Shadow:
only for true overlay/drawer/sheet

Large gradients:
forbidden

Glassmorphism:
forbidden as primary system

Neon glow:
forbidden except tiny incident pulse/selection emphasis

Category-specific decorative backgrounds:
forbidden
```

## Typography

Use a neutral professional UI face.

Preferred web target:

```text
Inter Variable
400 / 500 / 600
```

If local Inter is not already available, use a dependency/approved local asset strategy consistent with repository policy.

Do not block the pass over font procurement.

Fallback:

```text
system-ui, sans-serif
```

Recommended scale:

```text
11 px  micro metadata
12 px  secondary operational data
13–14 px body
14–16 px panel title
18–20 px selected incident title
22–24 px compact KPI
```

Use:

```css
font-variant-numeric: tabular-nums;
```

for:

```text
time
counts
capacity
inventory
status metrics
future ETA
```

---

# 7. Navigation Architecture — Final Synthesis

The deep research originally recommended avoiding a full generic sidebar.

The final product direction has since frozen these operator workspaces:

```text
Overview
Live Operations
Incidents
Dispatches
Resources
Facilities
History
```

This is the one deliberate refinement to the research report.

To preserve its underlying principle, implement the navigation as a **thin operational workspace rail**, not a large admin sidebar.

## Secondary workspaces

At normal desktop width:

```text
expanded compact rail:
~180–220 px
```

Allowed content:

```text
icon
workspace name
short optional subtitle
active indicator
```

Forbidden:

```text
large cards
KPIs inside navigation
nested accordion trees
marketing copy
decorative illustration
```

## Live Operations exception

Live Operations must collapse navigation to:

```text
56–64 px icon rail
```

or equivalent narrow mode.

Reason:

> the map is the primary operational canvas.

The Live Operations screen must not surrender significant width to global navigation.

---

# 8. Route / Workspace Map

Final route target:

```text
/                  Live Operations
/overview          Overview
/incidents         Incidents
/dispatches        Dispatches
/resources         Resources
/facilities        Facilities
/history           History
```

If changing the existing root route would create unnecessary regression risk, retain `/` for current command-center entry and map routes using redirects/layout wrappers.

Do not change APIs just to populate pages.

Every workspace must derive from existing application state/client methods.

---

# 9. Global Shell

Create one reusable operator shell.

Suggested component:

```text
components/
  app-shell.tsx
  workspace-rail.tsx
  top-status-bar.tsx
```

Global shell owns:

```text
ResQCity identity
workspace navigation
operator identity
system status
clock
page content slot
```

Do not repeat global header markup per page.

## Top bar

The final header must be compact.

Preferred:

```text
ResQCity | Operations Command Center

● Operational          10:42 PM          Operator
```

Allowed:

```text
location context
connection state
```

Not allowed during this pass:

```text
fake weather
fake live city metrics
M11 external provider data
```

If weather provider data is unavailable:

```text
do not render a weather value
```

---

# 10. LIVE OPERATIONS — FINAL AUTHORITATIVE SPEC

This is the highest-priority screen.

The supplied final Live Operations image defines:

```text
color direction
dark map treatment
queue concept
selected context
relationship-line visual grammar
professional operational tone
```

The written rules below override literal image contents.

## 10.1 Desktop layout

At >= 1366 px:

```text
┌──────┬──────────────┬──────────────────────────────────┬────────────┐
│ NAV  │ INCIDENT     │                                  │ INCIDENT   │
│ RAIL │ QUEUE        │               MAP                │ INSPECTOR  │
│      │              │                                  │            │
└──────┴──────────────┴──────────────────────────────────┴────────────┘
│                         LAYER BAR                                  │
└────────────────────────────────────────────────────────────────────┘
```

Target widths:

```text
nav rail:
56–64 px

queue:
248–288 px
target 272 px

map:
fluid
>= 58% of operational workspace width
prefer 60%+ at 1680 px

inspector:
288–320 px
never > 320 px

gap:
~12 px
```

Map dominance is a release gate.

## 10.2 What remains in the queue

Queue contains:

```text
Active Incidents count
severity/type filter controls
incident rows
selected row emphasis
timestamp
location
severity/status text
```

Keep rows dense.

Do not create giant incident cards.

No large explanatory paragraphs.

## 10.3 Default map

Default map should be calm.

Visible:

```text
QC basemap
QC boundary if useful
incident markers
response assets
facilities if enabled
subtle road hierarchy
labels
```

Not visible by default:

```text
relationship arcs everywhere
animated route effects
heavy heatmaps
weather overlay
full resource overlays
multiple simultaneous pulsing halos
```

## 10.4 Right inspector — simplify aggressively

Default inspector must show only immediate selected-incident context:

```text
Incident reference
Incident type
Priority / severity
Location

Current operational status

Assigned team/unit
Assigned vehicle if present

ETA:
— if unavailable

Primary action:
OPEN OPERATIONS

Secondary:
VIEW DETAILS
ADD NOTE
```

Optional:

```text
people affected
```

only when real data exists.

Do not permanently show:

```text
full incident timeline
full report history
resource reservation UI
dispatch state machine
long notes
media
verification evidence
resource inventory
duplicate live activity
```

Those belong in:

```text
Incidents workspace
Dispatches workspace
Operations Drawer
later Evidence workspace
```

## 10.5 Operations Drawer

Do not delete existing `operational-workspace.tsx`.

Relocate deep M6–M8 controls into:

```text
operations-drawer.tsx
```

Opened through:

```text
OPEN OPERATIONS
```

Drawer may contain existing:

```text
incident lifecycle controls
link/create incident operations
dispatch recommendation/approval
resource reservation/issue/release
asset assignment
Spatial candidate context
```

No M6–M8 operation may disappear because the inspector becomes smaller.

## 10.6 Bottom area

Final Live Operations uses **one compact layer/status bar**.

Recommended content:

```text
Map Layers
[Incidents] [Units] [Facilities] [Traffic] [Hazards]

connection / last refresh at far right
```

Do not add a second full live-activity timeline here if incident history exists elsewhere.

Avoid duplicate representations of the same events.

---

# 11. Map Styling — Final Contract

The current map is structurally good.

Do not replace it.

Keep:

```text
MapLibre GL JS
OpenFreeMap/OpenMapTiles-derived style
existing QC map config
existing accessible marker behavior
existing fallback rendering
```

## Retone basemap

Reduce hue variation from non-semantic features.

Target:

```text
land/canvas     charcoal navy
minor roads     muted blue-gray
major roads     restrained desaturated blue
buildings       low-contrast navy
parks           muted deep green-gray
water           dark desaturated blue
labels          neutral off-white / muted blue-gray
QC boundary     subtle cool-blue line
```

Do not make normal roads neon cyan.

The map should support overlays rather than compete with them.

---

# 12. Operational Relationship Lines

This pass may add Palantir-inspired connection lines.

They are **relationship geometry**, not road routing.

## Current valid meaning

Examples:

```text
assigned team/base  ─ curve → selected incident

selected incident   ─ curve → selected hospital candidate

selected incident   ─ curve → selected evacuation candidate

linked SOS          ─ subtle link → incident
```

## Never imply

```text
road route
travel path
navigation geometry
distance
ETA
vehicle live movement
```

unless authoritative routing/live-position data exists.

## Final style

Assigned relationship:

```text
#59B5E8
2.0–2.25 px
80–90% opacity
solid or gently dashed
```

Candidate:

```text
#7E95A3
1.25–1.5 px
~50% opacity
dashed
```

Reference:

```text
muted neutral
1 px
35–45%
```

Use dark halo beneath a selected relationship.

Maximum:

```text
3 normal
5 absolute maximum
```

visible at once.

Relationships appear only when context is selected.

No lines in default overview state.

## Technical implementation

Use:

```text
GeoJSON source
MapLibre line layer(s)
```

No:

```text
deck.gl
Mapbox GL
three.js
SVG overlay spaghetti
DOM canvas hacks
```

Curves may be sampled quadratic Bézier display geometry.

They must be named internally:

```text
relationship
operational-link
association
```

not:

```text
route
travelRoute
navigationPath
```

unless later replaced by authoritative routing.

---

# 13. 2.5D Map Policy

2.5D is allowed but subordinate.

Use native MapLibre `fill-extrusion`.

Only:

```text
desktop
selected incident
zoom >= 15
pitch ~24–28°
```

Default city overview:

```text
pitch 0–8°
extrusions effectively invisible
```

Narrow/mobile:

```text
pitch 0
no extrusion
```

Reduced motion:

```text
no animated camera pitch
```

Do not add:

```text
terrain
satellite dependency
photorealistic buildings
3D vehicle models
custom WebGL engine
```

If 2.5D harms readability or performance, disable it.

Map comprehension wins.

---

# 14. OVERVIEW — Final Operator Dashboard

Overview is a nontechnical operational summary.

It is not Oracle Database Actions.

It is not a generic KPI dashboard.

It must answer:

```text
What needs attention?
What is responding?
What capacity remains?
```

## Final composition

Use:

```text
compact summary rail

main:
Needs Attention
Active Responses

side / lower:
Readiness summary
small City Overview map snapshot if useful
```

## Summary metrics

Maximum 4:

```text
Needs Attention
Responding
Available Teams/Units
Critical Incidents
```

Do not show the same metric again in multiple donut/gauge formats.

## Active responses

Show:

```text
incident
assigned unit/team
lifecycle status
timestamp
ETA —
```

Current ETA rule:

```text
no authoritative ETA field
→ "ETA —"
→ "ETA unavailable"
```

Never generate demo/random ETA in the production view.

## Small map

Optional.

The Overview map is a snapshot.

It must not become another Live Operations page.

No deep inspector.

No relationship clutter.

---

# 15. INCIDENTS — Final Workspace

Purpose:

> inspect and manage incident records, not monitor the whole city.

Final structure:

```text
left:
filters + incident list

center:
selected incident workspace

right:
quick actions
```

## Left

Allowed:

```text
date filter
incident type
severity
status
search
incident list
```

Avoid filter overload.

## Center

Show:

```text
incident identity
priority
status
source/report context
people affected if available
summary
location
small map preview
status progression
tabs
```

Tabs may include:

```text
Overview
Timeline
Units
Reports
Attachments only if actually supported
```

## Right

Only:

```text
current status
quick actions
```

Examples:

```text
Update Status
Assign/Reassign
Add Note
Escalate
```

Only wire actions that already exist.

## Explicit redundancy removal

Do not show:

```text
Status Progression
AND
another full Recent Activity timeline
```

on the same default view.

Detailed history belongs under:

```text
Timeline
```

---

# 16. DISPATCHES — Final Workspace

Purpose:

> manage pending and active dispatch state.

Final structure:

```text
left:
Pending Dispatches

center:
Active Assignments

right:
Selected Dispatch
```

Top summary may show compact counts:

```text
Pending
Active
En Route
On Scene
Completed Today
```

Use text/status cells, not oversized decorative cards.

## Remove redundancies

Do not place a full:

```text
Unit Readiness dashboard
```

inside Dispatches.

That belongs to:

```text
Resources
Overview
```

Do not place a large:

```text
Recently Completed
```

area by default.

Completed dispatches belong to:

```text
History
```

A small count is sufficient.

## ETA

If no authoritative ETA:

```text
ETA —
```

No fabricated minute count.

## Tracking button

If live vehicle tracking does not exist:

Do not label the action:

```text
Track Unit
```

as though GPS tracking is implemented.

Use:

```text
VIEW ASSIGNMENT
OPEN ON MAP
```

based on existing capability.

---

# 17. RESOURCES — Final Workspace

Purpose:

> inspect operational personnel/assets/inventory readiness.

Final structure:

```text
compact summary
response teams
vehicles
equipment & supplies
selected asset inspector
```

## Summary

Use direct numbers:

```text
Personnel
Vehicles
Equipment
Medical kits
```

Avoid decorative donut repetition.

## Remove redundancy

Do not show:

```text
top availability totals
AND
identical Resource Availability donut charts
```

Keep one.

Prefer compact summary + detailed tables.

## Selected asset

May show existing fields:

```text
type
unit ID
home/base
current state
assigned team
maintenance metadata if real
```

Do not invent:

```text
fuel level
service status
telemetry
live coordinates
```

unless actual data exists.

## Assignment

Resources is not a second Dispatches page.

Prefer:

```text
OPEN IN DISPATCH
VIEW DETAILS
```

over duplicating dispatch assignment logic.

---

# 18. FACILITIES — Final Workspace

The supplied earlier Facilities mockup was too squeezed.

Final structure:

```text
top:
Hospitals | Evacuation Centers

left:
facility search/list

center:
large facility map

right:
selected facility inspector
```

Target proportions:

```text
list 26–30%
map 44–50%
inspector 24–28%
```

Map must remain readable.

## Facility list

Allowed:

```text
name
type
district/location
distance only if current system actually computes it
operational status if modeled
evacuation capacity if modeled
```

## Hospital rule

Do not show live:

```text
beds
occupancy
availability
```

unless the repository has trustworthy current data.

If absent:

```text
hide field
```

Do not simulate it.

## Evacuation centers

Capacity/occupancy may be shown where existing schema/state supports it.

## Contacts

Show:

```text
phone
email
address
```

only when data-backed.

## Actions

Safe actions:

```text
LOCATE ON MAP
COPY CONTACT
CALL
EMAIL
```

only where available.

Do not implement:

```text
GET DIRECTIONS
```

unless real routing exists.

## Facility imagery

Do not make facility photo acquisition a requirement.

A photo may appear only if a real source exists and is already available.

---

# 19. HISTORY — Final Workspace

Current scope:

```text
Event History
Incident Archive
Dispatch History
Operator Audit
```

This is a query/presentation layer over existing audit/history data.

Do not implement M15 features early.

Explicitly defer:

```text
After-Action Reports
trend analytics
readiness analytics
long-range performance analytics
automated reports
```

unless an existing implementation already supports them.

No M15 schema or API work may be added in UXP-01.

---

# 20. CITIZEN MOBILE — FROZEN

The latest citizen mobile reference is accepted.

Do not redesign it during UXP-01.

Visual flow remains:

```text
SOS Home
→ Incident Type
→ Location & Details
→ Offline / Transmission
→ Status Tracking
```

No new navigation framework.

No state-management replacement.

No SOS transport changes.

No SQLite queue changes.

No networking changes.

No new mobile features.

Allowed only:

```text
regression fixes caused by shared visual-token changes
small copy/accessibility correction
critical layout bug
```

Otherwise:

```text
NO TOUCH
```

The mobile reference is a frozen visual target for a later dedicated polish if requested.

---

# 21. Explicit Unsupported / Later-Milestone Features

The images may contain these.

Do not implement them now.

| Feature | Treatment |
|---|---|
| Dynamic vehicle ETA | M17 / advanced tracking |
| Live moving unit GPS | M17 |
| Road/navigation routing | M17 |
| Grab-style route progress | M17 |
| Weather values/layers | M11 |
| External hazard evidence | M11 |
| AI recommendations | M13–M14 |
| RAG/SOP assistant | M12–M14 |
| After-action reporting expansion | M15 |
| Historical analytics | M15 |
| Automatic incident clustering | M17/stretch |
| Satellite dependency | Excluded from this pass |
| Live hospital occupancy | Only if authoritative data exists |
| Live facility online telemetry | Only if modeled/data-backed |
| Production notification service | Later |
| Media workflow | Only if current implementation exists |

Mockups never override this table.

---

# 22. Responsive Operator UX

Do not stack:

```text
queue
map
inspector
```

into one giant page on phone width.

## Desktop >= 1366

Full operational layout.

## Tablet / narrow desktop

Reduce:

```text
queue width
inspector width
navigation rail
```

Map remains dominant.

## <= ~760 px

Use:

```text
map first
top compact header
Alerts trigger
bottom incident sheet
```

Collapsed selected-incident sheet:

```text
~96 px visible
```

Expanded:

```text
<= 72dvh
```

Sheet contains:

```text
incident
severity
status
assigned team
vehicle if present
ETA —
OPEN OPERATIONS
CLOSE
```

Queue becomes:

```text
Alerts (N)
```

sheet/drawer.

No 2.5D pitch on narrow screens.

Touch actions:

```text
44 px minimum
target 48 px
```

Do not add third-party bottom-sheet library.

---

# 23. Component Architecture

Recommended additive structure:

```text
apps/command-center/
  app/
    globals.css
    layout.tsx
    page.tsx
    overview/
      page.tsx
    incidents/
      page.tsx
    dispatches/
      page.tsx
    resources/
      page.tsx
    facilities/
      page.tsx
    history/
      page.tsx

  components/
    app-shell.tsx
    workspace-rail.tsx
    top-status-bar.tsx

    command-center-shell.tsx

    incident-queue.tsx
    incident-inspector.tsx
    operations-drawer.tsx

    operator-overview.tsx

    incidents-workspace.tsx
    dispatches-workspace.tsx
    resources-workspace.tsx
    facilities-workspace.tsx
    history-workspace.tsx

    mobile-incident-sheet.tsx

    map-view.tsx

  lib/
    map-config.ts
    operational-links.ts
    operational-links.test.ts

    existing operations client/state/types
```

This is guidance, not an instruction to fragment code gratuitously.

If existing components already cleanly own these concerns:

```text
reuse them
```

Avoid refactor-for-refactor's-sake.

---

# 24. Data Usage Rule

Every new screen must answer:

```text
Where does this field come from?
```

Allowed sources:

```text
existing NestJS REST response
existing Socket.IO invalidation/reconciliation
existing OperationalSnapshot/state
existing Oracle-backed entities exposed by API
```

Forbidden:

```text
hard-coded operational count
random ETA
static fake facility capacity
static weather
invented live position
invented incident history
```

Decorative fixture data is permitted only inside:

```text
storybook/test/visual fixture
```

never production runtime.

---

# 25. Realtime Rule

Preserve:

```text
Oracle COMMIT
   ↓
Socket.IO event
   ↓
browser invalidates/reconciles
   ↓
REST authoritative state
```

UI polish may not change this.

On reconnect:

```text
refetch authoritative state
```

Do not trust missed event history as durable state.

---

# 26. Visual Foundation Implementation Packet

## Goal

Freeze tokens and visual language.

## Read

```text
apps/command-center/app/globals.css
apps/command-center/app/page.module.css
apps/command-center/app/layout.tsx
current DESIGN.md
deep-research report
```

## Write

```text
apps/command-center/app/globals.css
apps/command-center/app/layout.tsx
theme/helper files only if necessary
```

## Tasks

```text
add --rc-* tokens
reduce one-off color usage
normalize focus-visible
normalize typography
tabular numerals
reduced-motion helper
```

Do not change behavior.

## Gate

```bash
pnpm --dir apps/command-center run test
pnpm --dir apps/command-center run typecheck
pnpm --dir apps/command-center run lint
pnpm --dir apps/command-center run build
```

---

# 27. Shell / Navigation Packet

## Goal

Create the shared operational shell without changing backend behavior.

## Tasks

```text
shared top bar
shared workspace navigation
compact secondary workspace rail
collapsed Live Operations rail
route switching
preserve auth/session state
```

Do not fetch duplicate operational state per nav item unnecessarily.

Do not introduce a new global state library.

---

# 28. Live Operations Packet

## Goal

Match the final visual composition while obeying written corrections.

## Tasks

```text
collapse global rail
queue ~272 px
inspector <= 320 px
map >= 58%
remove inspector full timeline
remove duplicated live activity
move deep controls to Operations Drawer
retone map
relationship lines
compact layer strip
```

## Explicit image corrections

Ignore these image implications:

```text
ETA 6 min
2.1 km travel distance
red line as road route
weather value
full persistent timeline
Track Unit as live GPS tracking
```

Implement:

```text
ETA —
relationship connection
OPEN OPERATIONS
OPEN ON MAP / VIEW ASSIGNMENT
```

based on real capability.

---

# 29. Workspace Pages Packet

Implement sequentially:

```text
Overview
Incidents
Dispatches
Resources
Facilities
History
```

Do not create all pages blindly in one huge diff.

Each page must:

```text
use existing state/API
remove redundancies
avoid unsupported fields
pass unit/type/lint/build
```

Recommended ordering:

```text
Overview
Incidents
Dispatches
Resources
Facilities
History
```

---

# 30. Map Packet

## Files

Likely:

```text
apps/command-center/lib/map-config.ts
apps/command-center/lib/operational-links.ts
apps/command-center/components/map-view.tsx
apps/command-center/components/map-view.module.css
tests
```

## Tasks

```text
retone basemap
selected-context relationship source
line halo/foreground
max 5 links
optional 2.5D focus
reduced-motion support
mobile pitch 0
```

## Tests

Assert:

```text
normal state relationship count == 0
selected context relationship count <= 5
mobile pitch == 0
reduced motion does not ease/pitch
no relationship labelled route
```

---

# 31. Overview Packet

Derive only existing facts.

No new API.

No schema edits.

No fake ETA.

If current backend does not provide:

```text
low-stock count
```

derive it only if existing inventory state safely permits deterministic calculation.

Otherwise omit it.

Overview failure must not affect Live Operations.

---

# 32. Facilities Packet

Special safety rule:

Before rendering any facility metric, verify the actual type contract.

For hospitals:

```text
capacity absent
→ hide capacity
```

For evacuation center:

```text
capacity exists
→ display
```

Never normalize missing hospital capacity into `0`.

`0` could falsely mean zero capacity.

Use:

```text
null / unavailable
```

and omit.

---

# 33. History Packet

Read-only-first.

Use current:

```text
incident history
dispatch lifecycle
audit/event data
```

No M15 implementation.

No report-generation subsystem.

---

# 34. Test and Acceptance Harness

Add Playwright visual/e2e only if not already present.

Preferred:

```text
@playwright/test
@axe-core/playwright
```

Test viewports:

```text
1680 x 945
1366 x 768
1024 x 768
390 x 844
```

## Live Operations desktop pass criteria

```text
map >= 58% operational content width
queue 248–288 px
inspector <= 320 px
top chrome <= 64 px where applicable
no horizontal overflow
deep M6–M8 controls reachable
map never covered by inspector
```

## Phone web criteria

```text
map visible first
incident sheet collapsed ~96 px
expanded <= 72dvh
touch actions >= 44 px
no horizontal overflow
sheet keyboard/focus safe
```

---

# 35. Accessibility Gate

Automated:

```text
axe
```

Manual:

```text
keyboard navigation
focus visibility
screen-reader labels
status not color-only
reduced motion
touch targets
```

Severity must be communicated with:

```text
icon + text
```

not red alone.

Operational relationship lines are supplemental only.

Critical state must still be understandable without them.

---

# 36. Performance Gate

Maintain:

```text
one MapLibre renderer
```

No:

```text
deck.gl
Mapbox GL
three.js
continuous 3D animation
```

Relationship constraints:

```text
<= 5 links
<= ~33 sampled coordinates each
update only when selected context changes
```

Extrusions:

```text
zoom >= 15 only
desktop focus only
```

---

# 37. Regression Gate

Before accepting UXP-01:

```bash
pnpm --dir apps/command-center run test
pnpm --dir apps/command-center run typecheck
pnpm --dir apps/command-center run lint
pnpm --dir apps/command-center run build
```

If Playwright added:

```bash
pnpm --dir apps/command-center run test:e2e
pnpm --dir apps/command-center run test:visual
```

Mobile regression even though mobile is frozen:

```bash
pnpm --dir apps/mobile run test
pnpm --dir apps/mobile run typecheck
pnpm --dir apps/mobile run lint
pnpm --dir apps/mobile run export:android
```

Repository:

```bash
pnpm test
pnpm typecheck
pnpm lint
pnpm build
```

Then rerun current M6–M8 browser action/reconnect acceptance.

UI polish must not hide an existing operational regression.

---

# 38. No-Architectural-Drift Gate

Before final review:

```bash
git diff --name-only <BASE>...HEAD
```

Expected changes should remain under:

```text
apps/command-center/
docs/
test tooling
```

Citizen mobile only if a regression fix is required.

The pass should contain no implementation changes under:

```text
apps/api/
database/
n8n/
```

unless the owner separately authorizes a real defect fix discovered by testing.

A defect fix must be isolated from the UI polish diff.

Frozen plan must remain unchanged.

---

# 39. Documentation Completion

Add a dedicated report:

```text
docs/milestones/ui-ux-professionalization-pass.md
```

or:

```text
docs/ui/uxp-01-professionalization-report.md
```

Do not call it canonical `Milestone 9`.

Document:

```text
source branch/base
screens changed
tokens
Live Operations map ratio
relationship-line semantics
unsupported mockup features intentionally excluded
browser viewport evidence
a11y results
regression results
M6–M8 acceptance rerun
```

Update `state.md` only after evidence exists.

Suggested auxiliary marker:

```text
UXP1_READY
```

while preserving canonical milestone state.

---

# 40. Explicit Things Codex Must NOT Do

Do not:

```text
redesign citizen mobile
replace MapLibre
add Mapbox
add deck.gl
add three.js
add new DB
add new API because a mockup needs data
add weather provider
add routing provider
add live GPS
invent ETA
invent distance
invent hospital occupancy
invent facility status
invent telemetry
implement M15 analytics
implement M17 tracking
implement AI/RAG
change Oracle schema
change PL/SQL
change RBAC
change dispatch transitions
change report/incident model
change realtime semantics
```

Do not use generated mockup values as fixtures in production code.

Do not use fake values to make a screenshot resemble the reference.

Truthfulness beats visual similarity.

---

# 41. Explicit Things Codex SHOULD Do

Do:

```text
reuse current components
reuse current application state
reuse current API
reuse current auth
reuse current realtime reconciliation
reuse current operational-workspace controls
split presentation concerns only where helpful
centralize styling
reduce color entropy
reduce nested cards
reduce duplicate information
make map dominant
make nontechnical operational views readable
move deep actions out of Live Operations inspector
use semantic relationship lines
add automated visual/a11y acceptance
```

---

# 42. Worker Execution Order

Use one writer per overlapping file scope.

Recommended sequence:

```text
UXP-00 Baseline / current M6–M8 acceptance snapshot
UXP-01 Visual token freeze
UXP-02 Shared shell + navigation
UXP-03 Live Operations layout / inspector / drawer
UXP-04 Map retone + relationships + optional 2.5D
UXP-05 Overview
UXP-06 Incidents
UXP-07 Dispatches
UXP-08 Resources
UXP-09 Facilities
UXP-10 History
UXP-11 Responsive operator behavior
UXP-12 Visual/a11y tests
UXP-13 Full regression + M6–M8 reacceptance
UXP-14 Documentation/evidence
```

Do not parallelize workers editing:

```text
page.module.css
command-center-shell.tsx
map-view.tsx
shared navigation
```

unless worktree ownership is explicitly separated and merge conflicts are planned.

---

# 43. Codex Worker Packet Template

Every worker must receive:

```text
PACKET:
<name>

GOAL:
<one bounded outcome>

AUTHORITY:
- frozen implementation
- current repository
- this UXP-01 plan
- deep-research report
- visual reference, secondary only

READ FIRST:
<files>

WRITE:
<exact files>

DO NOT TOUCH:
<files/scopes>

IMPLEMENT:
<exact behaviors>

IMAGE RULE:
visual composition only
written spec wins

TEST:
<commands>

STOP IF:
<conditions>

RETURN:
files changed
tests run
pass/fail
screenshots if applicable
unsupported assumptions found
no commit/push unless orchestrator authorizes
```

---

# 44. Definition of Done

UXP-01 is complete only when all are true:

```text
[ ] M6–M8 operational behavior preserved
[ ] Live Operations map >= 58% desktop workspace
[ ] Live Operations nav rail collapsed
[ ] queue within target width
[ ] inspector <= 320 px
[ ] deep operations reachable via drawer/workspace
[ ] no duplicated timeline/activity on default Live Operations
[ ] map palette is neutral navy/charcoal
[ ] semantic colors follow token contract
[ ] no category rainbow
[ ] no fake ETA
[ ] no fake route
[ ] no fake weather
[ ] relationship lines are semantic and contextual
[ ] <= 5 visible relationship links
[ ] Overview uses real state only
[ ] Incidents removes duplicate history presentation
[ ] Dispatches removes resource/history redundancy
[ ] Resources removes duplicated donut/summary concepts
[ ] Facilities does not invent hospital capacity
[ ] History does not implement M15 early
[ ] citizen mobile remains unchanged except approved regression fix
[ ] responsive map-first phone behavior passes
[ ] accessibility gates pass
[ ] command-center tests pass
[ ] mobile regressions pass
[ ] repository test/type/lint/build pass
[ ] M6–M8 action/reconnect acceptance still passes
[ ] no backend/database/n8n drift
[ ] docs/evidence updated truthfully
```

---

# 45. Final Product State After This Pass

The desired result is:

```text
BEFORE

Strong DBMS/operational architecture
+ working SOS and command center
+ strong M6–M8 backend
+ visually inconsistent command-center styling
+ map sometimes crowded/compressed
+ too many local colors/card treatments
+ deep actions competing with map
+ operator information scattered


AFTER

SAME Oracle/NestJS/PLSQL architecture
+ SAME M0–M8 operational behavior
+ coherent navy/charcoal design system
+ map-dominant Live Operations
+ slim context inspector
+ explicit deep Operations Drawer
+ semantic operational relationships
+ calm workspace-specific pages
+ nontechnical Overview
+ clean Incidents/Dispatches/Resources/Facilities/History separation
+ no redundant screen content
+ no fake operational data
+ no premature later-milestone features
+ responsive operator UX
+ reproducible visual/a11y acceptance
```

That is UXP-01.

It is a **professionalization pass**, not a systems redesign.

---

# 46. Exact Codex Kickoff Instruction

Use this as the top-level orchestration instruction:

> Implement `UXP-01 — ResQCity Operational UI/UX Professionalization Pass` exactly according to `ResQCity_UI_UX_Professionalization_Pass_Implementation_Plan.md`. Treat the frozen architecture and current `codex/m6-m8-wip` implementation as immutable functional authority. This is a presentation-layer pass only. Do not modify `apps/api/`, `database/`, `n8n/`, PL/SQL, Oracle schema, operational DTO semantics, auth/RBAC, realtime semantics, or frozen milestone definitions. The supplied final Live Operations image is a secondary visual composition reference only; when it conflicts with this MD, this MD wins. Never implement fake ETA, fake route geometry, fake weather, fake hospital occupancy, fake live tracking, or any later-milestone capability just because it appears in a mockup. Preserve every M6–M8 action. First establish a passing baseline, then execute the worker packets sequentially, rerunning targeted tests after each packet. Finish with full workspace regression, browser visual/a11y acceptance, and M6–M8 action/reconnect revalidation before declaring the pass ready.

---

# 47. Final Freeze

After UXP-01 passes:

```text
freeze command-center visual system
freeze Live Operations composition
freeze workspace navigation
freeze citizen mobile reference
```

Do not keep iterating the overall UI during M9–M14 unless later capabilities require a specific additive surface.

Future milestone UI should inherit this design system instead of redesigning ResQCity again.

