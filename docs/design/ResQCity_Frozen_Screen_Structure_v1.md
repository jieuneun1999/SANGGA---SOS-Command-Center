# ResQCity — Frozen Screen Structure v1.0

> **Status:** APPROVED / FROZEN SCREEN INFORMATION ARCHITECTURE  
> **Freeze date:** 2026-10-25 (Asia/Manila)  
> **Design authority:** this document + `ResQCity_Frozen_Screen_Map_v1.csv`  
> **Audited implementation source:** `codex/uxp02-visual-unification` @ `8452d834159d8dafbe93f82f8d2434fc4f9a6262`  
> **Purpose:** define the canonical product screen/workspace structure before the next visual-reference regeneration and implementation-convergence pass.
>
> This freeze changes **screen ownership and information architecture only**. It does not claim that `main` contains the latest application implementation, close M6–M8, promote M9, or establish final visual acceptance.

---

## 1. Governing rules

### 1.1 Functional truth vs visual truth

- **Repository / API / Oracle contracts determine WHAT exists and what the product may claim.**
- **Approved Citizen Mobile and Command Center references determine HOW the product should look.**
- Generated references must never invent unsupported functionality.
- Existing implementation structure must not force poor visual composition when the same functionality can be represented more cleanly.

### 1.2 One deep owner per information domain

A concept may appear as a small summary elsewhere, but its **full detail, controls, history, and tables belong to one canonical surface**.

| Domain | Deep owner |
|---|---|
| Citizen SOS creation | Mobile SOS workflow |
| Local transmission / retry state | Mobile Progress |
| Citizen saved-report list | Mobile Reports |
| Confirmed citizen report lifecycle | Mobile Report Detail / Status |
| Live incoming SOS + operational map | Command Center Live Operations |
| Situation summary | Command Center Overview |
| Incident lifecycle + linked reports | Command Center Incidents |
| Dispatch lifecycle + human-approved actions | Command Center Dispatches |
| Teams / vehicles / inventory readiness | Command Center Resources |
| Hospitals / evacuation centers | Command Center Facilities |
| Terminal records / selected-record audit | Command Center History |

### 1.3 Anti-redundancy rule

Do not reproduce the same complete content block in multiple screens.

Examples:

- Full report status timeline appears only in **Mobile Report Detail / Status**.
- Progress shows local transport state and a concise latest state; it does not reproduce the full server lifecycle.
- Live Operations may show an incident/dispatch **summary**, but deep lifecycle controls live in Incidents/Dispatches.
- Overview contains summaries only; it does not become a second incident register, dispatch register, resource table, or map.
- Full resource registers appear only in Resources.
- Full facility registers/maps appear only in Facilities, except map markers used as context in Live Operations.
- Full audit/timeline history appears only in History or the selected Incident/Dispatch detail where operationally necessary.
- Shared connection/time/operator information appears only in the global Command Center shell.

### 1.4 State variants are not new screens

Loading, empty, error, offline, authentication-required, confirmation, and responsive/mobile-sheet states are **variants of their parent screen**, not additional top-level screens.

### 1.5 No unsupported placeholder features

Do not visually reserve permanent dashboard real estate for:

- road ETA or routing ETA;
- live responder GPS tracking;
- live hospital bed availability;
- unverified hospital operational capacity;
- current weather as a generic dashboard widget;
- autonomous AI dispatch;
- unsupported media upload;
- fictional government integrations;
- global AI/agent dashboards;
- global verification dashboards;
- fake urgency/credibility/abuse scores before M10 exists.

Spatial distance is not road ETA.  
SOS report is not incident.  
Local save is not server receipt.  
Server receipt is not verification.

---

# 2. Canonical product topology

```text
RESQCITY
│
├── CITIZEN MOBILE
│   │
│   ├── Root tab: SOS
│   │   ├── M01 SOS Home
│   │   ├── M02 Emergency Category
│   │   ├── M03 Location & Details
│   │   └── M04 Review SOS
│   │
│   ├── Root tab: Progress
│   │   └── M05 Progress / Transmission
│   │
│   ├── Root tab: Reports
│   │   └── M06 Saved Reports
│   │
│   └── M07 Report Detail / Status
│       └── entered from Progress, Reports, or successful submission
│
└── COMMAND CENTER
    │
    ├── C01 Live Operations
    │   ├── live SOS queue
    │   ├── primary Quezon City operational map
    │   ├── selected report / linked-incident inspector
    │   └── C01A Operations Drawer
    │
    ├── C02 Overview
    ├── C03 Incidents
    ├── C04 Dispatches
    ├── C05 Resources
    ├── C06 Facilities
    └── C07 History
```

No additional top-level screens are approved for V1.

---

# 3. Citizen Mobile — frozen structure

## Shared mobile shell

### Root navigation

Exactly three root destinations:

```text
SOS          Progress          Reports
```

Do not add Map, Alerts, Profile, AI, or Settings as root tabs unless a later owner-approved product requirement changes the freeze.

### Header behavior

- Home: ResQCity identity + saved-report entry/badge.
- Workflow steps: contextual title + Back.
- Progress / Report Detail: contextual status title + Home/back behavior.
- Bottom navigation stays visible on root/status surfaces where it does not interfere with submission.

---

## M01 — SOS Home

**Canonical purpose:** fastest possible entry into SOS creation while showing only the citizen/device readiness context needed before reporting.

### Owns

- primary SOS action;
- current GPS/readiness signal;
- current network state;
- local queue count/state;
- current device/demo location summary;
- quiet/silent feedback toggle;
- optional collapsible citywide-service counts from the public operations snapshot;
- link/entry into Saved Reports.

### Does not own

- emergency category selection;
- report form fields;
- report lifecycle timeline;
- full saved-report history;
- command-center operational detail;
- incident/dispatch information.

### Visual authority

Retain the approved Mobile reference as the primary visual anchor.

---

## M02 — Emergency Category

**Canonical purpose:** choose the citizen-facing emergency category and immediately continue into details.

### Approved categories

1. Medical Emergency
2. Fire & Smoke
3. Police / Crime
4. Traffic Accident
5. Natural Disaster
6. Hazard / Utility
7. Utility Outage
8. Other Emergency

The citizen vocabulary may map to a smaller backend taxonomy. The UI must not invent new Oracle/API enum values.

### Owns

- category grid;
- selected category state;
- concise reassurance that the report will be saved locally before transmission.

### Does not own

- GPS detail card;
- people count;
- message;
- network readiness cards;
- report status.

---

## M03 — Location & Details

**Canonical purpose:** capture the minimum report payload beyond emergency category.

### Owns

- current location and GPS accuracy;
- Update Location action;
- people affected counter;
- optional message up to the supported limit;
- selected category summary;
- field-level validation;
- Continue to Review.

### Does not own

- citywide-service counts;
- local queue history;
- transmission status;
- full category grid;
- server lifecycle.

### Media rule

If media upload is not implemented, do not create a prominent fake upload workflow. A small unavailable/unsupported note may remain only if it helps set truthful expectations.

---

## M04 — Review SOS

**Canonical purpose:** final human confirmation before submission.

### Owns

A concise confirmation of the exact report payload:

- emergency type;
- people affected;
- location;
- network/send implication;
- optional message;
- Send SOS;
- Edit Report.

This duplication is **intentional confirmation**, not dashboard redundancy.

### Does not own

- citywide counts;
- retry history;
- server lifecycle timeline;
- incident/dispatch information.

---

## M05 — Progress / Transmission

**Canonical purpose:** show the latest locally saved report's transport state.

### Owns

- saved-locally state;
- connection state;
- automatic/manual retry state;
- retry attempts where useful;
- queued / error / sent-to-operations state;
- Retry Now when valid;
- View Report Status when a server-backed report exists;
- New Report / Return Home.

### Must remain concise

When a report has been sent, Progress should summarize **transport progress**, then route the user to M07 for server lifecycle detail.

### Does not own

- full Received → Verified → future dispatch timeline;
- full saved-report list;
- incident/dispatch detail.

---

## M06 — Saved Reports

**Canonical purpose:** local device history/index of SOS reports.

### Owns

- saved report rows;
- emergency type;
- local/send state;
- relevant timestamp;
- server reference when available;
- individual retry when valid;
- bulk retry only when more than one retryable item exists;
- open report detail.

### Does not own

- full lifecycle timeline;
- full report payload presentation;
- citywide operational context.

---

## M07 — Report Detail / Status

**Canonical purpose:** one canonical detailed citizen view for a selected report.

### Important implementation mapping

The current code uses the same `ResultScreen` for the internal `result` and `status` states. The freeze preserves that concept:

- `result` + PENDING/ERROR → render the M05 transmission pattern.
- `result` + SENT → render M07.
- `status` → render M07.

Do **not** design separate Result and Status pages that duplicate each other.

### Owns

- report reference;
- confirmed report state;
- Received / Verified status timeline;
- future dispatch stages shown only as explicitly awaiting when not confirmed;
- emergency type;
- people affected;
- location;
- reported time;
- message;
- last successful status check where available;
- New Report / Return Home.

### Does not own

- local saved-report list;
- retry queue dashboard;
- command-center incident details;
- invented dispatch progress.

---

# 4. Command Center — frozen shell

## Shared shell

The shell owns information that should not be repeated inside every workspace:

- ResQCity identity;
- Operations Command Center label;
- system/realtime connection state;
- current time/date;
- operator identity / sign in / sign out;
- workspace navigation rail.

### Workspace order

1. Live Operations
2. Overview
3. Incidents
4. Dispatches
5. Resources
6. Facilities
7. History

Operator login remains a modal/dialog, not a route.

---

# 5. Command Center workspaces

## C01 — Live Operations

**Canonical purpose:** immediate real-time triage and map awareness.

This is the map-first hero workspace and remains closest to the approved Command Center reference.

### Frozen composition

```text
┌──────────────────┬────────────────────────────┬─────────────────────┐
│ LIVE SOS QUEUE   │                            │ SELECTED REPORT /   │
│                  │  QUEZON CITY LIVE MAP      │ LINKED INCIDENT     │
│ Received         │                            │                     │
│ Verified         │  SOS markers               │ immediate context   │
│ New signals      │  responder/facility layers │ concise assignment  │
│                  │                            │ summary             │
└──────────────────┴────────────────────────────┴─────────────────────┘
```

### Owns

- committed incoming SOS queue;
- Received / Verified queue filters;
- primary interactive Quezon City operational map;
- new/unacknowledged visual attention;
- layer controls;
- selected report immediate context;
- linked incident / dispatch summary when one exists;
- acknowledgement/open behavior;
- entry to Operations Drawer;
- deep links into Incidents/Dispatches when needed.

### Inspector naming rule

Before a report is linked to an incident, it is **Selected Report**.  
After a linked incident exists, the inspector may show **Linked Incident** context.

Do not label every citizen report as an incident.

### Does not own

- full incident timeline;
- full dispatch lifecycle;
- complete resource tables;
- complete facility register;
- global history/audit timeline;
- road ETA.

---

## C01A — Operations Drawer

**Classification:** overlay supporting Live Operations; not a top-level screen.

**Canonical purpose:** bridge a selected SOS report into controlled operational state without reproducing every deep workspace.

### Owns

- operator authentication gate;
- create incident from report;
- link report to existing incident;
- Oracle Spatial context/candidates;
- initial operational selection needed to create a dispatch recommendation;
- concise confirmation of committed actions;
- route/open deep workspace for continued incident/dispatch management.

### Anti-duplication boundary

The target visual implementation should **not duplicate the entire Incidents and Dispatches lifecycle UI inside the drawer**.

Preferred long-term ownership:

```text
Live Operations Drawer
report triage
→ create/link incident
→ spatial context
→ create/prepare dispatch recommendation
→ Open Incident / Open Dispatch

Incidents
deep incident lifecycle

Dispatches
approval + dispatch lifecycle
```

The current implementation may expose more actions in the drawer; the next convergence pass should rationalize them toward this ownership model without removing backend capabilities.

---

## C02 — Overview

**Canonical purpose:** glanceable situation brief.

### Owns

- Needs Attention metric;
- Responding metric;
- available response-capacity summary;
- Critical Incidents metric;
- short Needs Attention list;
- short Active Responses list;
- readiness/capacity summary.

### Does not own

- full map;
- incident detail;
- dispatch lifecycle;
- full teams/vehicles/inventory tables;
- facility register;
- history timeline;
- road ETA.

### ETA rule

Do not reserve an ETA field while routing/road ETA is not authoritative. Remove placeholder ETA from the regenerated target composition.

---

## C03 — Incidents

**Canonical purpose:** operational system of record for incident management.

### Frozen composition

```text
┌──────────────────────┬─────────────────────────────────────────┐
│ INCIDENT REGISTER    │ SELECTED INCIDENT                       │
│ Search / filters     │ identity + priority + status            │
│                      │ compact location preview                │
│ incident rows        │                                         │
│                      │ Overview | Timeline | Units | Reports    │
│                      │                                         │
│                      │ selected tab content                    │
│                      │ valid incident actions                  │
└──────────────────────┴─────────────────────────────────────────┘
```

### Owns

- incident register;
- search/filter by real incident fields;
- incident priority;
- incident status/lifecycle;
- incident overview;
- incident timeline;
- assigned units/dispatch projections;
- linked reports;
- compact incident location preview;
- valid status/priority actions.

### Future extension home

When M9–M14 are actually implemented, incident detail is the primary home for:

- Evidence;
- deterministic Assessment;
- RAG/SOP context;
- agent Recommendation.

These must remain hidden/unavailable until the underlying milestones exist.

### Does not own

- full citywide live map;
- full dispatch register;
- resource register;
- facility register.

---

## C04 — Dispatches

**Canonical purpose:** human-controlled response-assignment lifecycle.

### Frozen composition

```text
Pending / Recommended     Active Assignments

┌──────────────────────┬─────────────────────────────────────────┐
│ DISPATCH LIST        │ SELECTED DISPATCH                       │
│ Search / filters     │ incident + assignment facts             │
│                      │                                         │
│ Recommended/Pending  │ Recommended → Approved → En Route       │
│ Active               │ → Arrived → Completed / Cancelled       │
│                      │                                         │
│                      │ one valid next action                    │
└──────────────────────┴─────────────────────────────────────────┘
```

### Owns

- dispatch register;
- pending/recommended assignments;
- active assignments;
- selected dispatch detail;
- team/responder/vehicle assignment facts;
- dispatch lifecycle;
- resource allocations attached to dispatch;
- valid human-authorized next action;
- cancellation/release behavior where supported.

### Does not own

- incident editing beyond linked context;
- full resource inventory management;
- map routing/ETA;
- autonomous approval.

---

## C05 — Resources

**Canonical purpose:** inspect operational readiness across people, vehicles, and stock.

### Structural refinement approved for next visual pass

The current implementation renders Response Teams, Vehicles, and Equipment & Supplies as simultaneous sections. For the frozen visual structure, use **category tabs/segmented navigation** to reduce vertical repetition while preserving all existing data.

```text
RESOURCES

Readiness summary + search/filter

Response Teams | Vehicles | Equipment & Supplies

┌────────────────────────────────┬─────────────────────────┐
│ ACTIVE CATEGORY REGISTER       │ SELECTED ASSET          │
│                                │ INSPECTOR               │
│ rows/table                     │                         │
└────────────────────────────────┴─────────────────────────┘
```

### Owns

- response-team readiness;
- responder availability summary where returned;
- vehicles;
- inventory/equipment/supplies;
- available quantities only where authoritative;
- selected asset facts.

### Does not own

- dispatch approval;
- dispatch resource issuance workflow;
- incident management;
- facility capacity.

Resource reservation/issuance tied to a response remains part of the controlled dispatch workflow.

---

## C06 — Facilities

**Canonical purpose:** inspect hospitals and evacuation centers geographically.

### Frozen tabs

- Hospitals
- Evacuation Centers

### Frozen composition

```text
┌────────────────────┬──────────────────────────┬─────────────────────┐
│ FACILITY REGISTER  │ SCOPED FACILITY MAP      │ SELECTED FACILITY   │
│ Search             │                          │ INSPECTOR           │
│                    │ active-tab markers       │ actual public fields│
│ facilities         │                          │                     │
└────────────────────┴──────────────────────────┴─────────────────────┘
```

### Owns

- hospital list;
- evacuation-center list;
- facility search;
- scoped facility map;
- facility identity/location/contact fields;
- evacuation capacity fields when actually returned;
- clear synthetic labeling when capacity values are synthetic.

### Does not own

- dispatch/routing actions;
- road ETA;
- live hospital bed availability;
- incident management.

This workspace remains display/reference oriented.

---

## C07 — History

**Canonical purpose:** read-only review of recorded/terminal activity and selected-record audit evidence.

### Frozen tabs

1. Event History
2. Incident Archive
3. Dispatch History
4. Operator Audit

### Frozen composition

```text
History scope tabs
Search

┌──────────────────────┬─────────────────────────────────────────┐
│ RECORDS              │ RECORD DETAIL                           │
│ reference/status     │ facts                                   │
│ timestamp/actor      │ returned timeline                       │
│                      │ selected-record audit where valid        │
└──────────────────────┴─────────────────────────────────────────┘
```

### Owns

- public event snapshot history;
- terminal incident archive;
- terminal dispatch history;
- selected incident/dispatch audit rows;
- record detail and returned timeline.

### Important truth boundary

Operator Audit is **selected-record audit**, not a claim of a complete global audit console unless the backend later implements one.

### Future M15 extension home

M15 historical/readiness/post-incident analytics may extend this workspace with explicitly implemented analysis such as response-time summaries, utilization, and after-action views.

Do not add a separate top-level Analytics dashboard by default.

### Does not own

- write actions;
- active response control;
- live map.

---

# 6. Primary map ownership

To avoid “map everywhere” repetition:

| Surface | Map role |
|---|---|
| Live Operations | **Primary full operational map** |
| Facilities | Scoped hospital / evacuation-center map |
| Incidents | Compact selected-incident location preview only |
| Overview | No map |
| Dispatches | No map until real routing exists |
| Resources | No map by default |
| History | No map by default |

---

# 7. Future milestone placement — no new top-level dashboards

Future capability should enrich existing surfaces.

| Future milestone | Primary UI home | Secondary summary |
|---|---|---|
| M9 n8n orchestration | background/system behavior; no user-facing dashboard required | operational status/errors only when useful |
| M10 urgency / credibility / abuse | Incident detail → Assessment | concise Live Operations indicator after implemented |
| M11 external evidence | Incident detail → Evidence | concise evidence count/state in Live Operations |
| M12 Vector / RAG | Incident detail → SOP / retrieved guidance | none by default |
| M13 agent assessment | Incident detail → Assessment | concise summary only |
| M14 human recommendation approval | Incident detail → Recommendation, then Dispatches for consequential action | Live Operations may show recommendation-ready state |
| M15 historical/readiness | History + Overview | domain summaries |
| M16 hardening | existing screens | no new route |
| M17 stretch | only if explicitly approved | no automatic route creation |

No top-level AI, Agent, Evidence, Verification, Analytics, or Automation dashboard is approved in V1.

---

# 8. Visual-reference generation set

Retain the two already-approved visual anchors:

1. **Mobile SOS Home**
2. **Command Center Live Operations**

Generate derived references for:

### Mobile

1. Emergency Category
2. Location & Details
3. Review SOS
4. Progress / Transmission
5. Saved Reports
6. Report Detail / Status

### Command Center

7. Overview
8. Incidents
9. Dispatches
10. Resources
11. Facilities
12. History

Therefore the complete visual system is:

```text
2 retained anchors
+
12 derived references
=
14 primary reference screens
```

Do not create separate primary references for:

- Result vs Status;
- Login modal;
- Operations Drawer;
- loading;
- empty;
- error;
- offline;
- responsive sheets.

Those are derived component/state references after the primary screens are approved.

---

# 9. Visual-system inheritance

## Mobile anchor

All derived mobile screens inherit:

- deep navy rather than flat black;
- clear layered surfaces;
- electric/azure operational blue;
- emergency red for consequential/SOS actions;
- cool white / blue-gray typography;
- restrained amber/green semantic states;
- subtle luminous edges;
- high legibility under stress;
- mobile-first ergonomics.

## Command Center anchor

All command-center workspaces inherit:

- the same ResQCity identity;
- denser operator-oriented information hierarchy;
- map-first treatment only where the screen owns a map;
- restrained motion;
- strong selected/active states;
- consistent shell/navigation;
- no generic “AI dashboard” visual language.

Different workspaces may use different compositions. Do not force all seven into the same three-column template.

---

# 10. Freeze acceptance checklist

A future generated reference or implementation is acceptable only if all are true:

- [ ] It maps to one approved screen/workspace in this document.
- [ ] Its primary content belongs to that screen's owned domain.
- [ ] It does not reproduce another workspace's full content.
- [ ] It does not invent unsupported backend/Oracle facts.
- [ ] Report and incident semantics remain separate.
- [ ] Spatial distance is not presented as road ETA.
- [ ] Human authorization remains visible for consequential dispatch.
- [ ] Shared shell information is not repeated inside each page.
- [ ] Loading/error/empty/auth states are treated as variants, not routes.
- [ ] Future M9–M15 concepts remain hidden until implemented.
- [ ] Mobile uses exactly SOS / Progress / Reports as root tabs.
- [ ] Command Center uses exactly the seven frozen workspaces.
- [ ] Visual identity follows the approved Mobile or Command Center anchor.
- [ ] Responsive behavior preserves hierarchy rather than creating new product surfaces.

---

# 11. Change control

This screen architecture is **FROZEN v1.0**.

Any future change that:

- adds/removes a root mobile tab;
- adds/removes a Command Center workspace;
- moves deep ownership of a domain;
- adds a new permanent map;
- creates a new AI/automation/analytics dashboard;
- changes report-vs-incident semantics;

requires explicit owner approval and a versioned update to both:

- `docs/design/ResQCity_Frozen_Screen_Structure_v1.md`
- `docs/design/ResQCity_Frozen_Screen_Map_v1.csv`

Minor visual changes, responsive variants, component states, and accessibility improvements do not require an information-architecture version bump unless they change screen ownership or navigation.

---

## Frozen decision

**Citizen Mobile:** 3 root tabs, 7 canonical visual surfaces.  
**Command Center:** 7 top-level workspaces plus controlled overlays.  
**Visual references:** retain Mobile Home + Live Operations; generate 12 derived screens.  
**No redundant top-level dashboards. No duplicated deep domain surfaces.**

This is the approved screen map to use for the next ResQCity visual-direction image generation and later UI implementation convergence.
