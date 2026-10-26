> **HISTORICAL UXP-02 implementation/research plan — not the current visual palette authority (2026-10-26).** Preserve this document's analysis, contracts and retrospective statements. Its early deep-navy/electric-blue mockup emphasis has been superseded by [Blackened Navy v1](../docs/design/ResQCity_Blackened_Navy_Visual_Direction_v1.md). Screen/domain ownership is frozen in [Structure v1](../docs/design/ResQCity_Frozen_Screen_Structure_v1.md); when authorized, follow [UXP-02.1 resume handoff](../docs/design/ResQCity_UXP02_1_Resume_Handoff.md). No source revision, QA success, CP8 closure or M9 promotion follows from this notice.

---

# ResQCity UXP-02 Visual System Unification — Deep Research and Codex Implementation Plan

## Research verdict and current repository baseline

The research supports a clear next step: **UXP-02 should be a dedicated cross-surface visual-system convergence pass on top of `codex/uxp1-progress`, not another redesign and not another product milestone.** Its purpose is to bring the **Citizen SOS app and Command Center into the same finalized ResQCity visual language shown in your supplied mobile reference**, while preserving the operational architecture and M6–M8 behavior already verified.

The latest UI checkpoint confirms the concern you raised earlier: UXP-01 was intentionally limited to the Command Center and its test tooling; its evidence report explicitly states that **the Citizen mobile source was not changed**. UXP-01 established the seven Command Center routes—Live Operations, Overview, Incidents, Dispatches, Resources, Facilities, and History—and completed the map-first shell, operations drawer, responsive behavior, visual regression, accessibility checks, and real browser/API/Oracle acceptance. fileciteturn29file0L2-L2

The current canonical project state remains `M6_M8_ACTIVE_WIP_VALIDATION`, with the auxiliary `UXP1_READY` marker. The repository records migrations 1–3, SQL contracts `005/006/007`, the real M8 harness at `10/10`, API e2e at `50/50`, Command Center unit tests at `104/104`, mobile at `21/21`, and the final local browser acknowledge/reconnect flow verified against real Oracle. CP8 final reconciliation/release remains separate, which makes this an appropriate point to perform a presentation-only convergence pass before freezing the UI for release. fileciteturn28file0L2-L2

The existing UXP-01 plan also deliberately says that the Citizen mobile reference was a target for a **later dedicated polish pass**, while freezing its navigation framework, state management, SOS transport, SQLite queue, and networking during UXP-01. That is almost exactly the definition of the UXP-02 work now requested. fileciteturn15file0L2-L2

The current mobile implementation is already functionally substantial. It is an Expo/React Native application using React Native 0.86, Expo 57, SQLite, location, NetInfo, Safe Area Context, and Expo vector icons. fileciteturn25file0L2-L2 Its current `App.tsx` already has the real flow needed for the mockup direction: home, emergency category selection, location/details, a review step, offline/transmission handling, sent/error states, report history, and status tracking. It already announces status changes accessibly and distinguishes `RECEIVED` and `VERIFIED` from future dispatch stages. fileciteturn18file0L2-L2 fileciteturn31file0L2-L2

That means UXP-02 should **not rebuild the Citizen app from the mockup**. It should visually transform the working app into the mockup's design language.

The Command Center is equally mature structurally. Its current stack includes Next.js 16, React 19, MapLibre GL JS, Socket.IO, Phosphor icons, Playwright, axe, and Vitest. fileciteturn27file0L2-L2 UXP-01 already centralized a first generation of `--rc-*` theme variables, but the older large page stylesheet still contains substantial raw hexadecimal styling, so there is genuine token/convergence debt rather than a need for another architecture. fileciteturn20file0L2-L2 fileciteturn21file0L2-L2

The recommended placement is therefore:

```text
M6–M8 verified operational implementation
                │
                ▼
          UXP-01 READY
  Command Center professionalized
                │
                ▼
             UXP-02
   VISUAL SYSTEM UNIFICATION
       Citizen + Command Center
                │
                ▼
       Full regression + CP8
                │
                ▼
      Owner-controlled release
                │
                ▼
              M9+
```

**UXP-02 is not Milestone 9.** The frozen architecture remains authoritative: Oracle owns operational truth; n8n eventually coordinates orchestration; the LLM later interprets controlled context; and humans retain authority for consequential actions. fileciteturn16file0L2-L2 fileciteturn17file0L2-L2

## What the supplied mockups should actually become

The strongest conclusion from comparing all eight supplied references with the repository is that the screenshots should be treated as **visual specifications, not feature specifications**.

The Citizen reference gives you an unusually coherent visual identity:

```text
DEEP NAVY / ALMOST BLACK
          +
ELECTRIC OPERATIONAL BLUE
          +
EMERGENCY RED
          +
COOL WHITE / BLUE-GRAY TYPE
          +
SUBTLE LUMINOUS EDGES
          =
RESQCITY VISUAL IDENTITY
```

The Command Center mockups are already broadly in that same family, but the current implementation's UXP-01 palette is more muted, gray-charcoal, and restrained. The correct UXP-02 adjustment is **not to make the Command Center neon**; it is to shift its structural surfaces and interactive language closer to the richer navy/electric-blue system used by the finalized Citizen screens.

The two applications should feel related without becoming visually identical:

| Surface | Desired character |
|---|---|
| Citizen SOS | guided, calm, touch-first, emotionally obvious, strong emergency focal point |
| Command Center | dense, precise, map-first, scan-first, decision-oriented |
| Shared identity | deep navy, electric-blue interaction language, emergency red, cool white type, crisp blue-edged structures |

The mobile mockup should have the **highest visual authority** for palette and product identity. The Command Center mockups should have high authority for composition and density, but lower authority for data because several pictured elements do not exist in the current operational model.

### Mockup concepts to preserve or reject

| Mockup concept | UXP-02 treatment |
|---|---|
| Huge red Citizen SOS control | **Adopt strongly** |
| Deep navy Citizen background | **Adopt strongly** |
| Electric-blue outlines/location/transmission | **Adopt strongly** |
| Two-column emergency-category rhythm | **Adopt if current categories fit** |
| Blue concentric offline/transmission visualization | **Adopt**, tied to real queue state |
| Vertical Citizen status timeline | **Adopt**, using real states |
| Five-item Citizen nav shown in image | **Do not blindly reproduce** |
| Citizen responder name/officer/ETA | **Do not fabricate** |
| Citizen live unit tracking | **Do not fabricate** |
| Overview needs-attention / active-response composition | **Keep** |
| Overview fake weather | **Remove/defer** |
| Overview fake ETA | **Remove/defer** |
| Live Operations dominant map | **Keep** |
| Dashed mockup “route” | **Keep only as non-routing relationship geometry** |
| `Track Unit` | **Do not expose until live tracking exists** |
| Incident status progression | **Keep** |
| Full recent activity beside same progression | **Remove redundancy; use Timeline tab** |
| Dispatch Unit Readiness panel | **Remove; Resources/Overview own readiness** |
| Dispatch Recently Completed panel | **History owns completed records** |
| Resource summary | **Keep** |
| Duplicate resource donuts | **Remove** |
| Vehicle fuel/photo/live telemetry | **Do not invent** |
| Facility map + list + inspector | **Keep** |
| Hospital live occupancy/travel time | **Do not invent** |
| `Get Directions` | **Do not implement without routing** |
| History event/audit records | **Keep** |
| After-Action Reports / analytics | **Defer to M15** |

This is consistent with the decisions UXP-01 already made. For example, its finalized Incident workspace explicitly rejects showing both status progression and another complete recent-activity history on the default view; Dispatches rejects a duplicated readiness dashboard, fake ETA, and a fake `Track Unit`; Resources rejects invented fuel/telemetry; Facilities rejects hospital occupancy and routing without authoritative sources. fileciteturn14file0L2-L2

Likewise, UXP-01 already defines map relationship lines as **associations rather than travel routes**, implemented with MapLibre/GeoJSON and capped to avoid visual spaghetti. That rule should survive UXP-02 unchanged even though the new blue styling can make those relationships look more polished. fileciteturn13file0L2-L2

The core principle should therefore be:

> **Use the screenshots to decide how ResQCity looks, not to decide what ResQCity claims it can do.**

That distinction is especially important in an emergency-response project, where an attractive fake ETA, false facility capacity, or fictional “unit en route” status would be a correctness defect rather than harmless decoration.

## Research-backed mobile and command-center design rules

The visual target is not just aesthetically defensible; several parts line up very well with current mobile accessibility and public-safety interface guidance.

### Citizen controls should be unusually forgiving

Android's current quality guidance specifies at least **48 dp touch targets** for interactive controls and recommends 4.5:1 contrast for smaller text and 3:1 for large text and graphics. Android's accessibility documentation similarly recommends at least 48×48 dp focusable/touch areas and larger controls where practical. citeturn10search0turn10search4

That is particularly relevant to ResQCity because the app is explicitly meant to be operated during stressful situations. The SOS hero should therefore remain dramatically larger than the minimum, while compact controls such as back, notification, plus/minus, retry, and category controls should still expose at least a 48 dp interaction area.

React Native's current `Pressable` API supports a `HitRect` through `hitSlop`, allowing a visually small icon to have a larger activation region without distorting the design. citeturn11search3

Therefore UXP-02 should standardize:

```text
RC_TOUCH.min = 48
```

and audit all custom `Pressable` controls rather than merely checking the visible icon dimensions.

### Offline state deserves first-class visual treatment

The finalized mobile mockup's “Queued Offline” screen is one of the best ideas in the reference and should survive almost intact conceptually.

Android's official offline-first architecture guidance describes local persistent storage as central to offline operation and explicitly distinguishes queued and local-first/lazy write strategies. The guidance emphasizes that critical user-created data can be stored locally first so it is not lost when the network is unavailable. citeturn10search1

ResQCity already does exactly the important part: the Citizen queue is saved before the network attempt. So the UI should communicate this fact strongly:

```text
REPORT SAVED LOCALLY
        ↓
NETWORK UNAVAILABLE
        ↓
QUEUED FOR RETRY
        ↓
AUTO RETRY / RETRY NOW
        ↓
SENT
```

The mockup's blue concentric-rings design is appropriate as a **state communication motif**, but it should not be turned into a fake percentage-progress animation. There is no meaningful “52% transmitted” when the device is simply waiting for connectivity.

The existing implementation currently contains a visual queue-progress treatment. UXP-02 should replace any presentation that could be interpreted as determinate transmission progress with factual discrete states unless there is actual measurable transfer progress. fileciteturn31file0L2-L2

### Navigation must follow the real product, not the five icons in the mockup

The Citizen mockup shows:

```text
SOS
Incidents
Map
Alerts
Profile
```

That is visually plausible, but it is not automatically the application architecture.

Android's navigation guidance recommends three to five top-level destinations when a navigation bar is actually appropriate, with adaptive navigation patterns on larger layouts. citeturn11search5turn11search8

The important word is **destinations**. UXP-02 must not invent `Profile`, `Alerts`, a citizen map, or a new incident browser simply to fill five slots.

So the correct rule is:

> Use the reference's **bottom-navigation styling**, but only populate it with top-level screens that actually exist and have real behavior.

This is one place where architectural truth should visibly override pixel fidelity.

### Safe areas and larger text need explicit acceptance

Android exposes system window insets specifically so application UI is not obscured by status bars, navigation bars, display cutouts, or edge-to-edge system UI. citeturn11search2

The current app already uses `react-native-safe-area-context`, which is the right foundation. fileciteturn25file0L2-L2 UXP-02 should preserve it and test the prominent SOS CTA, bottom controls, and transmission CTAs under realistic status/navigation/gesture-bar conditions.

The same principle applies to text scaling: UXP-02 should allow cards to grow vertically rather than clipping emergency information merely to stay identical to the generated phone frame.

### Color must reinforce meaning, not become the only meaning

WCAG explicitly covers contrast, keyboard focus, non-text contrast, and the requirement not to use color as the sole mechanism for important information. citeturn10search6turn10search5

For ResQCity:

```text
RED
≠ the only evidence something is critical

GREEN
≠ the only evidence something is available

BLUE
≠ the only evidence something is selected
```

Instead:

```text
color
+ icon
+ text
+ shape / border / state label
```

For example:

```text
● HIGH PRIORITY
triangle/warning icon
red semantic treatment
```

or:

```text
✓ AVAILABLE
green status
explicit label
```

This is already consistent with UXP-01's accessibility philosophy and should remain a hard acceptance gate. fileciteturn29file0L2-L2

For the web Command Center, WCAG 2.2's AA target-size criterion is 24 CSS pixels with defined exceptions; ResQCity should keep the stronger existing project convention of roughly 44–48 px for major operator actions because mission-critical controls benefit from more forgiving hit areas. citeturn10search7turn10search9

### Motion should orient, not entertain

React Native exposes reduced-motion state through `AccessibilityInfo`, including `isReduceMotionEnabled()` and change events. citeturn11search12

MapLibre's `flyTo` already integrates operating-system reduced-motion preference: the animation is skipped and behaves effectively as `jumpTo` when reduced motion is active, unless the developer marks the animation `essential: true`. citeturn12search0

Therefore:

```text
DO:
selected-map fly-to
short press/selection transitions
one restrained new-critical pulse
SOS press response
subtle active-transmission rings

DON'T:
essential=true on ordinary map selection
all markers constantly pulsing
all cards glowing
animated borders everywhere
continuous “cyberpunk” background movement
```

The existing “map-first but quiet” operational philosophy should stay intact.

### The Command Center should optimize the common operating picture

FEMA's emergency-coordination material emphasizes operational coordination, situational assessment, resource coordination, and formation of a common operating picture to support decision-making. citeturn11search9turn12search16

NIST's Public Safety Communications Research UX program similarly emphasizes technology designed around responders' actual context, tasks, and requirements and describes the desired outcome as reliable, intuitive, mission-focused technology. citeturn12search14 NIST-supported first-responder research also specifically investigates balancing useful information with cognitive load and providing an appropriate amount of information under dangerous conditions. citeturn12search7turn12search11

That strongly supports the UXP-01 decisions that should remain in UXP-02:

```text
Live Operations
= map + attention queue + selected incident

Incidents
= incident record management

Dispatches
= response assignments

Resources
= teams / vehicles / inventory

Facilities
= hospitals / evacuation centers

History
= what already happened
```

Rather than putting all of that information into one giant glowing command-wall dashboard.

## Unified ResQCity design system

The screenshots make the desired palette much clearer than the UXP-01 implementation did. UXP-01 currently uses a restrained charcoal/navy system with `#59b5e8` as its primary accent. fileciteturn20file0L2-L2 The Citizen app separately has a local palette built around `#030D15`, `#D9484A`, `#20C997`, and `#2AB9D1`. fileciteturn18file0L2-L2

That duplication is exactly what UXP-02 should eliminate.

### Final semantic palette

The implementation plan defines this as the starting shared visual contract:

| Semantic role | Proposed token | Value | Primary use |
|---|---|---:|---|
| Canvas | `canvas` | `#020B14` | page/app background |
| Elevated canvas | `canvasElevated` | `#03101D` | top/bottom chrome |
| Surface | `surface1` | `#061522` | primary panels |
| Raised surface | `surface2` | `#091C2D` | cards/secondary panels |
| Selected surface | `surface3` | `#0D2438` | important context |
| Interactive surface | `surfaceInteractive` | `#0D2E4D` | selected rows/buttons |
| Border | `border` | `#123A59` | ordinary structure |
| Strong border | `borderStrong` | `#216B9B` | selected/active |
| Primary text | `text` | `#F7FBFF` | high-value text |
| Secondary text | `textMuted` | `#B2C3D4` | supporting text |
| Metadata | `textSubtle` | `#7F98AD` | timestamps/metadata |
| Electric blue | `accentBright` | `#159BFF` | focus/icons/map utility |
| Filled blue CTA | `accentAction` | `#0878D1` | accessible ordinary CTA |
| Emergency red | `danger` | `#D92D35` | filled emergency/critical CTA |
| Bright red | `dangerBright` | `#FF3B42` | SOS rim/glow/highlight |
| Danger wash | `dangerWash` | `#35151B` | critical selected surface |
| Warning | `warning` | `#F2AE3D` | queued/pending/warning |
| Success | `success` | `#25C78B` | healthy/available/completed |
| Filled success | `successAction` | `#16835E` | accessible positive CTA |

The distinction between `accentBright` and `accentAction` is intentional. The bright electric blue is excellent for outlines, focus rings, icons, maps, and luminous details, but a slightly deeper blue should be used when white text sits directly on a filled blue action. The same principle applies to bright red: `#FF3B42` is ideal for an SOS rim/glow, while the deeper red is a safer filled button surface. This follows WCAG's contrast requirements instead of forcing the exact brightest screenshot color behind text. citeturn10search0turn10search6

### One semantic system, not one identical component library

The implementation should share **meaning**, not literal React components.

```text
Citizen                  Command Center
-------                  --------------
RC_COLORS.canvas    ↔     --rc-canvas
RC_COLORS.danger    ↔     --rc-danger
RC_COLORS.accent    ↔     --rc-accent-bright
RC_COLORS.success   ↔     --rc-success
```

But:

```text
Citizen radius = 12–14px-ish
Command Center = 8–10px

Citizen spacing = touch-oriented
Command Center = scan-oriented

Citizen elevation = moderate
Command Center = mostly borders/dividers

Citizen glow = permitted around SOS/transmission
Command Center glow = rare
```

This keeps the applications visibly related without trying to build a risky cross-platform design-system package in the middle of M6–M8.

### Glow and gradient budget

The mockups use luminous edges effectively because the glow is concentrated around high-value elements.

UXP-02 should permit glow for only:

```text
Citizen SOS hero
current critical/new incident
selected map marker
small transmission/location core
very restrained brand shield
```

Everything else should remain mostly flat.

That means **no glowing metric cards, no glowing tables, no glowing navigation frame, and no neon cyan border around every panel**.

Likewise, gradients should be limited to the SOS hero/rings, perhaps the shield, and subtle overlay scrims. The core surfaces stay solid navy.

### Typography

No new remote font dependency is necessary. The current Command Center already uses an Inter/system stack and the Citizen app can remain on native/system typography. fileciteturn20file0L2-L2

The distinction should come from scale and hierarchy:

```text
CITIZEN
SOS             38–44
screen title    24–28
section title   18–20
body            15–17
metadata        13–14

COMMAND CENTER
workspace title 28–34
panel title     16–18
row primary     13–15
metadata        12–13
```

Operational counts/timestamps should continue using tabular numerals.

## Exact screen-by-screen implementation direction

### Citizen SOS

The largest gap from the current repository is here because UXP-01 intentionally left the mobile code untouched. fileciteturn29file0L2-L2

The implementation should begin by extracting the current local `COLORS` constant from `App.tsx` into:

```text
apps/mobile/src/theme/resqcity-theme.ts
```

with semantic exports for colors, spacing, radii, typography, and a 48 dp minimum target.

The domain/offline implementation under:

```text
apps/mobile/src/sos/
```

should be considered **read-only during UXP-02**.

#### SOS Home

Target composition:

```text
┌─────────────────────────────┐
│ ResQCity                🔔  │
│                             │
│ Emergency reporting ready  │  ← blue factual state
│                             │
│        ╭─────────╮          │
│      ╭─│         │─╮        │
│     │  │   SOS   │  │       │  ← dominant red
│      ╰─│         │─╯        │
│        ╰─────────╯          │
│                             │
│       Silent Mode           │
│                             │
│  GPS      NETWORK   QUEUE   │
│                             │
│ Current location            │
│                             │
│ real navigation only       │
└─────────────────────────────┘
```

The mockup's battery card should **not** automatically be copied because the current repository does not have a battery data dependency. Likewise, phrases such as “Trusted Network,” “Privacy First,” or similar marketing claims should not appear unless backed by actual implementation.

The red hero can use layered static rings plus a soft outer glow. It should not rapidly pulse indefinitely.

#### Incident type

Keep the two-column visual rhythm but populate it from the **existing category mapping**, not the mockup taxonomy.

Selected state:

```text
surfaceInteractive
+ accentBright border
+ clear selection icon/state
```

Category-specific icon colors can remain lightly expressive, but category cards should not become red/orange/green/blue mosaics. Severity owns strong semantic color.

#### Location and details

The current app already captures a real/demo location snapshot, accuracy, people count, optional description, and unavailable media state. fileciteturn31file0L2-L2

UXP-02 should visually recompose those existing controls.

Importantly, the mockup contains a small map card, but **UXP-02 should not add an entire mobile mapping SDK solely for visual parity**. A strong styled location panel with electric-blue GPS iconography, coordinates/address context if available, and accuracy state is sufficient until mobile mapping is a real requirement.

The existing media placeholder should stay explicitly unavailable rather than becoming a fake clickable upload box.

#### Review

The reference mockup visually collapses the workflow from details directly into transmission. The current app has a review screen, and deleting it would alter the existing flow.

Therefore the review screen stays, but it becomes much lighter:

```text
Emergency       FIRE
People          3
Location        ...
Network         OFFLINE

[ SEND SOS ]
[ Edit ]
```

No giant duplicate summary cards.

#### Transmission / offline

This screen should converge most aggressively toward the reference:

```text
        blue rings
            ◎
           ◎◎◎
            ☁

      QUEUED OFFLINE

Report saved locally.
It will send automatically
when connectivity returns.

✓ Report saved locally
○ Waiting for connection
✓ Auto-send enabled
```

The UI must be driven by the existing `PENDING`, `SENT`, and `ERROR` queue states rather than animation state. fileciteturn18file0L2-L2

#### Status tracking

The existing implementation already has a status timeline and maps observed operational state to `RECEIVED` and `VERIFIED`, while later dispatch states are currently future placeholders. fileciteturn31file0L2-L2

The mockup's visual timeline can therefore be adopted almost directly, but its fictional information cannot.

For today's API:

```text
✓ Report submitted
✓ Received             ← when authoritative
✓ Verified             ← when authoritative

○ Dispatch             ← future / awaiting
○ En Route             ← future / awaiting
○ On Scene             ← future / awaiting
○ Resolved             ← future / awaiting
```

Not:

```text
Police Unit 12A
Officer J. Ramirez
ETA 6 min
2.1 km away
```

unless a later milestone genuinely exposes those facts to the Citizen client.

### Live Operations

The current UXP-01 geometry is already correct and should not be replaced. Its evidence records a 272 px queue, 1216 px map and 320 px inspector at 1920×1080, with approximately two-thirds of the operational width remaining map. fileciteturn29file0L2-L2

UXP-02 changes **skin and visual hierarchy**, not geometry:

```text
before:
muted charcoal / teal-blue

after:
deep navy / electric blue
         +
stronger selected incident red
         +
brighter map utility symbols
         +
cleaner blue queue selection
```

The map remains calm. Electric blue belongs to operational overlays and selected relationships, not every street.

A new unacknowledged critical incident may receive one restrained red pulse. Verified/handled incidents should settle to steady markers.

No route/tracking change is permitted.

### Overview

The existing Overview definition is conceptually right: it should answer **what needs attention, what is responding, and what capacity remains**, with no more than four compact metrics. fileciteturn14file0L2-L2

The main UXP-02 improvement is sparse-data composition.

Instead of leaving enormous blank areas when only two records exist:

```text
┌ Metrics ───────────────────────────┐

┌ Needs Attention ─┐ ┌ Responses ──┐
│ adaptive rows     │ │ adaptive     │
│ meaningful empty │ │ content      │
└───────────────────┘ └──────────────┘

┌ Readiness / small map, if useful ─┐
```

The system should not insert fake events simply to make the page look busy.

### Incidents

Keep:

```text
filters/list | selected incident | quick actions
```

Strengthen:

```text
selected row
incident identity
severity/status hierarchy
tabs
small map preview
```

The electric-blue visual language should make tabs and selection far clearer than in the current implementation.

But the mockup's duplication must still be removed:

```text
Overview tab:
status progression

Timeline tab:
full detailed history
```

not both at once.

### Dispatches

Keep:

```text
Pending | Active Assignments | Selected Dispatch
```

Do not rebuild the mockup's Unit Readiness panel; Resources owns that concept.

Dispatch approval is an especially important place where visual polish must not alter architecture. The button can become a strong accessible green/blue operational CTA, but the real backend remains the M8 idempotent, lock-protected Oracle transaction. The UI is presentation and request state only.

A disabled or pending approval should clearly prevent an accidental second tap, but the database remains the real concurrency authority.

### Resources

This page should become a **clean operational inventory/asset workspace**, not a BI dashboard.

Preferred composition:

```text
Personnel   Vehicles   Equipment   Medical kits
        compact numerical summary

Response Teams
──────────────────────────────
...

Vehicles
──────────────────────────────
...

Inventory
──────────────────────────────
...

                 Selected Asset
```

The duplicate donut charts shown in the mockup should not survive.

State wording deserves special attention. A team can legitimately be database-state `AVAILABLE` while being unsuitable for a particular assignment. The UI should distinguish:

```text
State: AVAILABLE

Assignment eligibility:
Not eligible for this incident
Reason: ...
```

rather than presenting apparently contradictory labels.

### Facilities

The UXP-01 structure is already stronger than the visual mockup where data truth is concerned:

```text
Hospitals | Evacuation Centers

list              map             inspector
26–30%            44–50%          24–28%
```

fileciteturn14file0L2-L2

UXP-02 should make the map and selected facility visually richer with electric-blue selection and clearer facility markers, but should continue hiding unavailable hospital occupancy/capacity.

### History

History should visually converge toward the mockup's dense record-management aesthetic, but remain within the current M6–M8 boundary:

```text
Event History
Incident Archive
Dispatch History
Operator Audit
```

No After-Action Reports, analytics suite, PDF export, or reporting engine should be pulled forward from M15 just because those buttons look good in the mockup.

## Codex/Luna execution architecture and acceptance

The implementation artifact created from this research is:

**[Download the UXP-02 Codex/Luna implementation plan](sandbox:/mnt/data/ResQCity_UXP02_Visual_System_Unification_Codex_Luna_Plan.md)**

It is a roughly 47 KB execution plan intended to be dropped directly into the repository/Codex context. It includes authority precedence, architectural invariants, the finalized theme tokens, per-screen implementation rules, mockup exclusion rules, worker write scopes, sequencing, stop conditions, regression gates, visual evidence requirements, and final Definition of Done.

### Recommended branch

```text
base:
codex/uxp1-progress

new work:
codex/uxp02-visual-unification
```

`main` remains untouched until an explicit owner-controlled release.

### Worker sequence

The plan deliberately serializes files that would otherwise create Luna-worker conflicts:

| Packet | Responsibility | Critical boundary |
|---|---|---|
| `UXP02-GATE` | baseline, Git state, tests, color inventory | read-only |
| `UXP02-THEME` | shared semantic design contract | no layouts yet |
| `UXP02-MOBILE` | Citizen convergence | no `src/sos/*` behavior changes |
| `UXP02-WEB-CORE` | shell + Live Operations + map presentation | no data-model/API changes |
| `UXP02-WEB-WORKSPACES` | Overview through History | starts after WEB-CORE |
| `UXP02-QA` | a11y, visual regression, native evidence, live acceptance | no fake fixture inflation |

A particularly important orchestration rule is:

> **Only one worker owns `apps/command-center/app/page.module.css` at a time.**

That means WEB-CORE must integrate before WEB-WORKSPACES. This removes one of the highest-probability merge-conflict sources.

Theme work comes first. Mobile and WEB-CORE may only proceed after the semantic theme is integrated.

### Explicit write boundaries

UXP-02 should normally modify:

```text
apps/mobile/App.tsx
apps/mobile/src/theme/*

apps/command-center/app/*
apps/command-center/components/*
apps/command-center/e2e/*

docs/design/*
docs/evidence/uxp02/*
docs/milestones/*
```

It should **not** modify:

```text
apps/api/
database/
n8n/
docker/
Oracle migrations
PL/SQL
auth/RBAC contracts
realtime event contracts
frozen milestone document
```

The existing architecture explicitly keeps the Citizen app responsible for capture/offline queue behavior rather than authoritative emergency state, while Oracle owns persistent operational truth. fileciteturn16file0L2-L2 fileciteturn17file0L2-L2

### Stop instead of drifting

Codex/Luna must stop and report back if visual fidelity would require any of the following:

| Requested visual implication | Correct action |
|---|---|
| real Citizen responder/dispatch tracking | stop; needs new read contract |
| ETA | stop; needs authoritative calculation/source |
| road navigation route | stop; needs routing capability |
| hospital occupancy | stop; needs trustworthy data |
| Citizen map SDK | stop before adding dependency solely for mockup |
| new Oracle field | stop; outside UXP-02 |
| new API endpoint | stop; outside UXP-02 |
| changed queue semantics | stop; architecture violation |
| RBAC/auth change | stop; architecture violation |
| new frontend framework | stop; unnecessary |
| fake fixture rows to make page look full | reject |

### Testing must be stronger than visual snapshots

The Command Center already has Playwright visual, smoke, accessibility, and secondary-workspace suites. fileciteturn30file0L2-L2 UXP-02 should extend that harness rather than introducing another test stack.

Mobile gates:

```bash
pnpm --filter @resqcity/mobile test
pnpm --filter @resqcity/mobile typecheck
pnpm --filter @resqcity/mobile lint
pnpm --filter @resqcity/mobile export:android
```

Native acceptance additionally checks:

```text
online Home
offline Home
category selection
people-counter boundaries
message length boundary
review online/offline
save-before-send
offline persistence
retry after reconnect
error path
sent path
RECEIVED readback
VERIFIED readback
TalkBack
larger text
touch targets
reduced motion
```

Command Center gates:

```bash
pnpm --filter @resqcity/command-center test
pnpm --filter @resqcity/command-center typecheck
pnpm --filter @resqcity/command-center lint
pnpm --filter @resqcity/command-center build
pnpm --filter @resqcity/command-center test:e2e
pnpm --filter @resqcity/command-center test:visual
```

The viewport matrix remains:

```text
1920 × 1080
1680 × 945
1366 × 768
1024 × 768
390 × 844
```

WCAG 2.2 requires visible keyboard focus, keyboard accessibility, contrast, non-text contrast, and minimum pointer-target considerations; these therefore remain actual acceptance criteria rather than visual niceties. citeturn10search6turn10search7

The map should also retain nonessential `flyTo` behavior so MapLibre can automatically honor the user's operating-system reduced-motion preference. citeturn12search0

Finally, after visual QA, run the entire repository regression:

```bash
pnpm test
pnpm typecheck
pnpm lint
pnpm build
```

and then rerun the real project-specific evidence that already proved M6–M8:

```text
Oracle health
Spatial/VECTOR health
database contracts
M8 live transaction/concurrency harness
API e2e
authenticated browser action
realtime disconnect/reconnect
authoritative REST reconciliation
```

That final rerun is important even though UXP-02 does not touch Oracle: the release candidate should prove that the newly themed clients still expose and reconcile the exact behavior that was previously accepted.

The expected final state is:

```text
                 RESQCITY
                     │
          ONE VISUAL LANGUAGE
                     │
       ┌─────────────┴─────────────┐
       │                           │
       ▼                           ▼
 CITIZEN SOS                 COMMAND CENTER
 touch-first                 operations-first
 guided                      information-dense
 emotional clarity           decision clarity
       │                           │
       ├──── deep navy ────────────┤
       ├──── electric blue ────────┤
       ├──── emergency red ────────┤
       ├──── semantic status ──────┤
       └──── accessible type ──────┘
                     │
                     ▼
               SAME NESTJS/API
                     │
                     ▼
                  ORACLE
           authoritative truth
```

The UXP-02 Definition of Done is therefore not “the screenshots were copied.” It is:

> **The real, already-working ResQCity system visibly belongs to the finalized design shown in the mockups; Citizen and Command Center feel like one product; accessibility and public-safety usability improve; redundant mockup content disappears; all operational claims remain truthful; and the frozen Oracle/NestJS/PLSQL/realtime/offline architecture remains unchanged.**

## UXP-02.1 M01 execution, 2026-10-26

Owner-authorized STANDARD visual refactor. One execution owner and writer, no agents. Exact scope is M01 only. The owner's execution prompt is the active packet, superseding historical paused polish instructions for this slice. Base is verified remote `0e84eddf3e633979b59c5c37e7196ad00b408044`. Dedicated branch `codex/uxp02-1-mobile-blackened-revamp` uses the single isolated worktree `C:/Users/Papa/Desktop/Knowledgebase/Projects/ResQCity-uxp02-1`. Original checkout remains on `8452d834159d8dafbe93f82f8d2434fc4f9a6262` with unrelated dirty work, including Q4, preserved. A clean local commit is authorized after checks; push, merge, PR, release, backend writes, new SOS submissions and M02 onward are excluded. Recovery is the preserved original checkout; do not reset it. Maximum three visual corrections, six ordinary repairs.

### Authority and instruction loading

Read launcher/project/Knowledgebase AGENTS, current state, frozen technical architecture sections 4.1, 5.1, 6 and 7.1, the design index, frozen screen MD and CSV, Blackened Navy direction, manifest and resume handoff. Loaded Manual v4 working-software, mode/envelope, task-shape, protected-action, outcome and budget sections; Workflow contract/risk/build/acceptance/verification sections; Model Routing contracts/method/verification sections; Craft Pstack discovery/adaptations, how, architecture, UI, verification and one-writer sections.

Loaded installed Pstack 1.16.0 poteto-mode in a dedicated read, Refactoring playbook in its own read, how, model-the-domain, type-system-discipline, TypeScript best practices, laziness-protocol, prove-it-works, deslop, technical-writing and unslop. Loaded Codex tool mapping. Impeccable 4.6.0 SKILL, new-work, Android, adapt.native, audit.native, craft-floor and critique guidance supply the primary visual method. No engine binary exists locally, so context loading was not run and no engine downloaded. PRODUCT and approved design authority are read directly. No HTML detector or independent-review claim applies to native source. UI Skills registry downloads and overlapping design routers are omitted under the Craft Guide.

### Playbook task list

1. Pin the behavior contract first. Run the **how** skill over the affected subsystem to learn the contract, then write a characterization test, snapshot, or equivalence harness that captures current behavior before any structure moves. If the area has no coverage, write the pin before touching structure. Type check and lint are not a pin.
2. Name the structure the code is missing per **principle-model-the-domain**. Boring code stays when the shape is already clear and local. The reshape must delete branches or invalid states, not add indirection.
3. Name the target shape. State what the module layout, types, and call graph should be if built today (**principle-foundational-thinking**, **principle-redesign-from-first-principles**). If the target crosses a function boundary, run the **architect** skill for parallel design exploration of the shape before the move.
4. Subtract before you add. Delete dead code, collapse one-caller wrappers, drop redundant validators, and remove orphan references before introducing the new shape (**principle-subtract-before-you-add**). The smallest change that reaches the target shape ships (**principle-laziness-protocol**). A speculative cleanup that "might help" gets reverted.
5. Move in small behavior-preserving steps, each keeping the pin green. For API reshapes, migrate every caller and delete the old API in the same wave (**principle-migrate-callers-then-delete-legacy-apis**). No compatibility shims, no parallel old-and-new paths. Spot-check every rename against the actual files. Renames silently miss usages in strings, prose, and back-references. Delegate the mechanical edits through provider dispatch using your configured `feature, refactoring` descriptor (or its [role default](../references/model-catalog.md#role-defaults)) with `isolated-write`, a dedicated worktree, and a specific scope (file paths, the names being moved, the behavior to hold). Pick each subagent's effort for the job, per the Subagents section.
6. Prove behavior is unchanged on the real artifact, not "it compiles" (**principle-prove-it-works**). For larger reshapes, run an equivalence check: a script that diffs old-vs-new outputs, a recorded baseline replayed against the new code, or a smoke run on the matching surface via the driver skill (`run` for CLIs/TUIs, `verify` for UIs).
7. Confirm the change is worth keeping. The success measure is reduced reader load (**principle-minimize-reader-load**). If the diff does not lower reader load somewhere, revert it.
8. Rebase into small ordered commits. A subtraction commit, then the reshape, then any follow-on cleanup. Shape them with the **sequence-verifiable-units** principle skill, so each behavior-preserving slice stays green before the next. Run **Opening a PR**.

Adaptations under Craft Guide bounded adaptation. The owner performs the narrow how trace inline. No delegated mechanical writes, model panel, rebase or PR. The existing state/data shape is adequate, so no new state model or architecture abstraction is introduced. The smallest refactor keeps App as state owner and uses Home-only semantic colors and view composition. Behavioral characterization is the existing 61-test suite plus runtime navigation and a source comparison of out-of-scope functions. Self-review is labeled owner review. One local checkpoint replaces the playbook's ordered commits.

### Actual component and data relationships

App owns location capture, NetInfo connectivity, SQLite queue/coordinator, retry-on-connect, selected report, navigation and operations snapshot. Home receives immutable snapshots and existing callbacks. `openCategory` captures location then opens category without submitting. Only Review calls `submitReport`. Header's saved-report badge opens Reports. Home keeps SOS/Progress/Reports navigation, quiet-feedback toggle, queue summary and collapsible public service counts. The existing initial public snapshot GET is preserved; this change adds no requests. Shared theme and M02-M07 functions stay unchanged. Home-only overrides apply conditionally to the safe-area/frame/header/navigation. HomeStatusPanel replaces the redundant GPS/readiness/location blocks. Raster SOS hero is replaced with native circle, phone icon, rings and press feedback.

### Verification checkpoint and owner steering

Initial existing mobile suite passed 61 tests across 9 files. Original Q4 keyboard experiment is excluded and remains unaccepted. Existing emulator failed before boot with insufficient disk space; C: had about 2 GB free. No emulator data, cache or unrelated files were deleted. The owner then requested code and a phone-sized Expo web preview first, with Expo Go Android testing later. Native screenshots, safe-area/device fidelity and native interaction acceptance remain pending by that revised scope. Never label browser captures native. Expo preview uses owned session on port 8082; stop through that recorded process/session only. Existing dependency directories are reused via local junctions without new package dependencies.

Throughput checkpoint. Finish one Home composition, batch browser states and deterministic checks, make at most one material correction batch by default, confirm and stop before M02. Final outcome depends on observed checks; owner visual acceptance and Android validation remain open.

### M01 observed outcome

Final source and screenshot hashes are in `docs/evidence/uxp02-1/source-receipt.json`; test and runtime results are in the adjacent README. Final typecheck, lint, 61 tests, existing and Home contrast, source-boundary checker, diff check and 727-module Android export passed. The final App SHA-256 is `08f74f9bbe0551e653e89b72105c92d2452f25b1e3024a7ae951ce12f5704c09`. One observed visual correction batch was used. A separate missing browser switch checked state was corrected with explicit aria-checked and verified true/off without changing the callback or state owner. Fresh before/after web captures at 411 by 891 and compact 360 by 740, offline and category navigation evidence were inspected. Unsupported direct terminal browser capture was rejected by automatic review; provided CUA controls completed the work. No independent reviewer or HTML detector was used. Android device validation and final visual acceptance remain pending by owner steering. Owner review is the stop line; M02 remains untouched.

Specification verdict is PASS for the bounded web demonstration, NATIVE_PENDING for original Android acceptance. Engineering-quality verdict is PASS at owner self-review scope. Remaining limits include physical device, native font scaling/insets/TalkBack, real queued transport and existing Q4 failure. No backend write or unsupported capability was introduced. Local commit is authorized; no push, merge or PR. Recovery remains the preserved original checkout and the dedicated branch.

### Owner-requested M01 correction pass, 2026-10-26

Current packet is the owner's M01-only correction request in this chat. Baseline is local `c60193e205aa0b01f1dfe6eaa9adaa3357f26c53` on the same existing worktree/branch. Scope is only Home background, shadows, supporting color/surface treatment, and evidence. No additional worktree, agent, architecture change, dependency, other-screen redesign, push or merge. No new commit is assumed. Budget is one implementation batch followed by batched render/check confirmation. Android Expo Go remains deferred by prior owner instruction.

Reuse the Pstack Refactoring playbook, loaded native Impeccable instructions and Craft Guide focused-task adaptation. Source and current render show a solid circular backdrop, light pink SOS inset, red outer shadow and legacy cyan disclosure icons. Retain state owners, all callbacks and layout structure. Replace the circle with one soft full-Home radial blend, remove light/outer SOS shadows, darken Home-only panels/edges and quiet secondary accents. Use the existing installed React Native background-image API on native and its CSS equivalent on web, sharing one gradient token. This is editable native styling, not a wallpaper. Preserve the original screenshots/receipt and write fresh correction captures in `docs/evidence/uxp02-1/m01-correction/`.

Laziness Protocol keeps this a styling correction. Model the Domain leaves existing state/data shapes intact. Prove It Works requires a fresh render and actual navigation, not only export. Earlier authority and instruction-loading receipts remain historical and available in this same execution record; the current source reads, observed browser style values and final verification are recorded separately below.

#### Correction observed outcome

The one correction batch replaced the solid circle with a full-Home diffuse radial blend, removed light/outer SOS shadows, reduced ring/rim treatment, neutralized blue panel/frame edges, removed cyan service icons and active navigation fill, and subordinated the Citywide label. All actual controls and geometry remain. The final source hash for App is `6b2e43aa7bd0b6d548e0926a35f0c405fd1b4bcb9f20ac3f6f97f46d649f1ce5`. Fresh before/after, offline and compact renders are inspected; observed browser style confirms a 411 by 827 blend layer and dark-only inset. Full validation passed typecheck, lint, 61 tests, 727-module Android export, existing and Home contrast and scope checks. A removed StyleSheet alias was caught by the initial typecheck and replaced with explicit zero insets; that failed attempt is not reported as passing. Final source/check details are in `docs/evidence/uxp02-1/m01-correction/README.md` and `source-receipt.json`. This remains owner self-review, with Android/Expo Go and exact owner visual acceptance pending. No new commit, push or merge; stop at M01.

### Owner-directed image fidelity follow-up, 2026-10-26

Owner rejected the prior subtle background result, explicitly requested noticeable blended blur and removal of Citywide services from M01, and authorized continuing the correction to a visibly improved result. This supersedes preserving the optional Citywide presentation. Keep the existing dirty worktree, M01-only scope, one writer, no new dependency/architecture change, no commit/push/merge, and deferred native Expo Go validation. Use up to three materially justified render corrections, not an unbounded loop.

Actual assessment used the full supplied image and its first-phone crop, current browser render, and local pixel samples. Reference background samples away from controls include RGB 3/15/26 at normalized 22%/18%, 7/17/31 at 15%/28% and 4/16/28 at 17%/67%. The previous single gradient centered at Home 50%/40% hid its strongest color behind opaque SOS. Replace it with soft off-axis layers above-left, below-left and lower-right. Preserve graphite base and red direction. Remove optional Citywide rendering, its local disclosure state, dead count-only helper and ContextMetric component/styles. The inherited App operations data/effects remain unchanged to avoid altering the API boundary in this UI task. The source-scope check now explicitly identifies those two removed Home-only helpers as in-scope; other-function/style assertions and contrast thresholds remain strict. Increase space below the SOS art by the removed 48 px disclosure height, preserving button placement while moving status panels into the reference's lower support band.

#### Image fidelity observed result

The first implementation render has visible blended navy clouds in empty space above/below SOS, Citywide absent, and lower status panels. Actual samples at three normalized background positions are RGB 5/17/29, close to the reference samples 3/15/26, 7/17/31 and 4/16/28; this is bounded color evidence, not an exact-fidelity score. SOS center is 44.56% of viewport height versus approximately 44.8% in the cropped reference. The compact 360 by 740 render keeps all measured 48 px controls fully visible without horizontal overflow. SOS/Back and offline states were exercised; no submission occurred. Final typecheck, lint, 61 tests, 727-module Android export, contrast, scope and diff checks passed. Two unused Home-only helpers were removed as authorized; 36 other functions, 223 non-Home styles and all App logic/shared theme remain unchanged. Fresh source/capture hashes and comparison are in `docs/evidence/uxp02-1/m01-fidelity/`. Native validation and exact owner acceptance remain open. No further source polishing was needed after the batched render inspection. No commit/push/merge; stop at M01.

### M01 owner visual approval and local checkpoint, 2026-10-26

Owner explicitly approved the latest M01 source and m01-fidelity/after-411x891.jpg as the mobile implementation visual baseline in the Phase 2 prompt. Current App, Home theme and scope checker hashes match the existing fidelity receipt exactly; the source-scope and whitespace checks pass again. Preserve the approved SOS geometry/material and atmosphere. Native acceptance remains pending. The owner now authorizes a safely separable local checkpoint of these existing corrections before Phase 2; no push or merge.


## UXP-02.1 Phase 2 packet, 2026-10-26

Owner's current Phase 2 prompt is the active STANDARD packet. Baseline is local M01 approval checkpoint `3c5c1865a8e4d0e1975ced9af1deb9af6ce865fd`. Scope: extract the exact approved atmosphere into one shared content backdrop across M01–M07, revamp M02–M04, address M03 keyboard accessibility, and add optional restrained navigation continuity. M01 SOS, layout and material stay fixed. M05–M07 content, business logic, categories/API mappings, Command Center, backend and M9 stay fixed. One owner and writer; no agents, new worktree, packages, push, merge, rebase, reset or deployment. Two local checkpoints are explicitly authorized by the owner.

Reused complete instruction loads recorded above. Re-read Pstack Refactoring and Feature playbooks in dedicated calls; selected Impeccable Operate, animate, Android and craft-floor guidance. Craft Guide adaptation keeps the single coupled App state owner and writer; mandatory delegation/arena/rebase/PR steps do not apply under this packet's explicit safety limits. No Impeccable engine was installed or downloaded. Use current product/design authority directly, preserving the accepted material system rather than starting exploration.

Throughput checkpoint: (1) blocking steps: validate approved source hashes, scope, existing evidence and local checkpoint; completed. (2) independent workstreams: n/a, one coupled reporting flow and one source owner. (3) shared mutable state: App remains the owner of all drafts, queue and navigation. (4) smallest safe decomposition: one backdrop, one transition wrapper, one workflow step primitive, existing screen functions. No new theme framework.

Behavior pin: existing navigation/category/form/queue tests and AST comparisons against the approved checkpoint. Category choice continues immediately to Details, preserving the existing transition; its selection marker is visible on return. No redundant Continue gate is introduced to M02. Details keeps 1–99 and 250 characters, real location/demo warning, and Review/Edit/Send ownership. Review adds previously missing accuracy display from actual state. Unsupported media placeholder is removed.

Motion thesis: a short opacity continuity transition on route changes only, no initial entrance, no stagger, no animated background, unknown/reduced-motion preference defaults to no motion. Budget: initial implementation, all-screen/two-size inspection, one material correction batch, reverification; additional fixes only for concrete defects. Native keyboard acceptance cannot be inferred from web. Use a scrollable M03 body and separately reachable footer with keyboard overlap handling; native verification remains pending if no device is available.

### Phase 2 observed outcome and owner fit correction

Implemented one shared below-header backdrop from the unchanged approved Home theme, one reduced-motion-aware transition wrapper, and cohesive M02–M04 controls. App continues to own navigation, drafts, capture, queue, persistence and transport. The source comparison pins 33 unrelated functions and 210 styles, compares Home against the approved function with only the extracted background node removed, and confirms App logic plus category/location/transport/validation modules unchanged. M05–M07 header/navigation changes are canvas only; their content and styles are preserved.

The initial batched web inspection exposed the browser's white automatic input focus outline, an automation paste bypass of maxLength, and action-label alignment. One material correction batch removed the automatic outline while keeping the single outer focus border, clamped input to 250, and centered labels. Native/web driver selection removes the new unsupported-driver warning on web. TypeScript rejected outlineStyle none under the shared native/web style intersection; solid with zero width passed and removed the actual browser auto-outline. A source-check line-ending mismatch and Windows text-encoding artifact were caught and repaired before final passing checks; no relaxed baseline or contrast threshold was used.

The owner then supplied a live Review screenshot and requested fitted dimensions without unnecessary scrolling. This is explicit additional steering within M02–M04. Condensed M03's small-height layout and reduced Review row spacing; moved Review Edit/Send outside its ScrollView. Actual 360 × 740 measurements confirm normal M03 client/scroll height 604/604 and M04 544/544 at scrollTop 0. Continue and Edit/Send are fully visible at y 672–724 and y 610–662 / 672–724 respectively. All measured interactive targets remain at least 48 dp high. Long notes and reduced-height web layouts retain scrolling without losing the action footer. Native Q4 is still not accepted by this web result.

Final checks on the exercised product source passed: TypeScript, ESLint, 61 Vitest tests across 9 files, 729-module/20-asset Android bundle export, existing action contrast, Phase 2 actual-source contrast/scope, and diff whitespace. Contrast is 10.224:1 for white/dark cobalt, 5.168:1 white/emergency, 6.251:1 muted/input. The final Android artifact is index-0149e5c152b56a051e22f6cce946fe16.hbc. Repeated checks were required only after concrete corrections and the owner's added fit request. Final commands, outputs, source/capture hashes and before/after comparison are retained in docs/evidence/uxp02-1/phase2/.

Actual Expo web inspection covered M02–M04 at 411 × 891 and 360 × 740, all eight category transitions, retained selected check indicator, 1/99 boundaries, Review/Edit draft persistence, 250-character paste clamp, offline/online Review, scrolling and reduced motion. Normal motion produced intermediate opacity values 0.82 to 1; reduced motion produced no mutation and remained at 1. A 360 × 440 web height proxy kept Continue/input/counter available; it is not Android keyboard evidence. M01's exact observed SOS bounds match the approved baseline; before/after JPEG mean absolute channel difference is approximately 0.046 on 0–255. Every measured M01–M07 route has one noninteractive layer using the same gradient value.

M05/M06 empty and populated states and M07 status were visually inspected. Populated inspection used a single clearly marked SENT fixture in the otherwise absent localhost browser queue; no Send/Retry action was used. The fixture was removed and the original absent key read back. No native SQLite or backend record was created. The broad network capture is explicitly partial because it was truncated; a fresh final smoke window was complete, with two requests and zero POST. Browser online and motion settings were restored. The preview remains on port 8082 with owned session 44304. No connected Android device is available; Expo Go/device IME, font scaling, TalkBack and safe-area acceptance remain NATIVE_ACCEPTANCE_PENDING.

Specification self-review: PASS for the bounded web demonstration, owner visual review pending. Engineering-quality self-review: PASS at the exercised scope; no independent-review claim. No exact 1:1 visual parity claim. Deliberate reference deviations preserve immediate category navigation, the eight current mappings, 250 characters, truthful demo/GPS and nested navigation; no fake map/media affordance. M01 approved appearance is preserved. M05–M07 content redesign, Command Center, API/Oracle, n8n and M9 remain untouched. Local checkpoint authorized after full scoped diff review; no push/merge/deployment/release. Stop for owner review.

### Owner-requested M03 read-only map preview, 2026-10-26

Current narrow packet is the owner's request to integrate a proper location-map visual in M03, using the master reference's dark street map, centered marker and restrained halo. This explicitly supersedes the earlier exclusion of a map visual; it does not authorize interactive adjustment, geocoding, live responder tracking, backend changes, or M05 onward. Baseline is Phase 2 commit `6f03d25031c5ce7ce8384f3db9b274cacbe20e07`; clean branch/source identity verified before editing. One writer, no agents/dependencies, no new commit or publication assumed.

Reused loaded Pstack Feature/Refactoring, Impeccable native Operate and existing product context. Re-read Craft's approved-reference route and Impeccable craft-floor. Considered the newly available Product Design image-to-code/router instructions; its fresh prototype, ImageGen and template workflow does not apply to a bounded existing native-product correction under this owner's frozen architecture. No replacement prototype/design system or invented geographic art was generated. The approved master remains the material/composition authority. A deterministic geographic renderer uses actual OpenFreeMap/OpenMapTiles street/building geometry, following its documented attribution requirements, to create one bundled 1024-square snapshot centered on the app's public demo coordinates. No device coordinates are transmitted. Nine public tiles were fetched sequentially only for this demo-area asset; provenance records their URLs/hashes. The renderer and fetcher live in the existing evidence structure; raw working geometry remains ignored in tmp.

`LocationMapPreview` clips the bundled image around a Web Mercator projection of the current location; the marker remains centered while the geographic image shifts within its coverage. Out-of-coverage/invalid coordinates or image failure show an unavailable state with the original coordinates retained. Demo status remains explicit. Halo is a visual location highlight, not a measured accuracy radius. No fake map gestures, recenter button or address is introduced. The existing Update action retains real capture behavior. Smaller spacing and three input lines on compact screens make room for the map while preserving Continue and the 250-character limit. M01/shared atmosphere, M02/M04–M07, queue/transport/API/Oracle are unchanged.

Browser blocker: the provided CUA tool reports `Local browser use is disabled in Work settings` for both new and existing tabs after the owner's account switch. The owner authorized enabling browser access; tool discovery exposed no supported toggle, native computer control is unavailable, and a focused config read found no documented local browser flag to change. No global setting, policy, auth, plugin, trust or hidden app-state file was modified. Official OpenAI Browser guidance was consulted and the owner was directed to the app's browser-access settings. This is a runtime permission/availability blocker, not automatic approval-review rejection. Continue independent source/asset/testing work; do not claim a fresh M03 render, no-scroll fit, browser interaction or native acceptance until observed. The map asset itself was opened and visually inspected.

### UXP-02.1 mobile consolidation / M05–M07 packet, 2026-10-26

Current authority is the owner's latest bounded packet in this chat: M01–M04 directions are owner visually approved; preserve the new uncommitted M03 map, unify the existing mobile system and finish M05–M07. This supersedes the earlier stop-before-M05 instruction only. No automatic commit/push/merge, new worktree, dependency, backend/Oracle/n8n/M9 change, or Command Center work. One owner/writer; no delegated review claim. Baseline branch is `codex/uxp02-1-mobile-blackened-revamp`, HEAD `6f03d25031c5ce7ce8384f3db9b274cacbe20e07`. The dirty map and its evidence were inventoried before writing, and all four map file hashes were pinned separately. The original canonical checkout and unaccepted Q4 experiment remain untouched.

Authority discovery and loading: reused the Manual v4, Project Workflow, Model Routing, Craft, project instructions and prior source/architecture trace already loaded in this conversation; retrieved relevant Manual 352–394, Workflow 236–291, Routing 45–88 and Craft 275–342 sections for this pass. Read complete installed Pstack 1.16.0 poteto-mode SKILL in its own call, then its Refactoring playbook in another dedicated call. Loaded Impeccable extract/Operate/craft-floor support and Pstack Laziness Protocol / Prove It Works. The installed Impeccable executable/context discovery remains unavailable as recorded earlier; use the existing frozen product context, not an installed replacement. Read current state, design index, frozen structure/map, Blackened Navy direction, resume handoff and reference manifest. Actual master reference was opened and assessed. Local main and the original checkout predate these design files; all required authorities already exist on the active branch, so no older source or documentation is copied over current work.

Playbook sequence reused from the earlier verbatim Refactoring record: pin behavior; map ownership and types; define target; subtract redundant structure; migrate callers and delete old implementations; prove behavior; reduce reader load; review the checkpoint. Adaptations: inline source trace, one writer, no agents/panel/PR/rebase/commit. This is a presentation consolidation, not a new domain/state architecture. Keep queue, coordinator, transport, GPS and App state ownership intact. The throughput unit is shared primitives plus three bounded screens, followed by one focused material correction and final verification; further edits require a concrete defect.

Execution checklist:
- [x] A: baseline audit, dirty-map preservation, 69 tests / 10 files passing.
- [x] B: accepted material/atmosphere consolidated at existing theme owner; shared action, surface and status primitives; old Home theme path is a compatibility re-export only.
- [x] C: transmission uses a native cloud, semantic badge and quiet static orbits; retains reduced-motion and app-focus policy, local/save/retry states and valid actions.
- [x] D: saved history uses shared materials, readable state tags, original saved timestamp, separate checking/error/empty states, valid individual/bulk retry controls.
- [x] E: sent Result/Status share one selected-record identity, actual readback timeline and payload; pending/error still use transmission. Foreign readback is excluded from header, state and successful-check display.
- [x] F: one SOS/home, Progress/clock and Reports/document navigation vocabulary on all root routes. Cloud belongs to transmission as in the master. Accepted Home/SOS geometry and M02–M04 content/callbacks remain unchanged; M03 map is byte-identical.
- [ ] G: final exports, checks, source receipt and actual rendered/native acceptance reconciled below.

Observed correction trail: extraction first produced two duplicate-import lint warnings and these were removed. New presentation tests initially used an imprecise disabled-attribute assertion; corrected it to check the actual boolean disabled attribute. Missing ReactDOM server types are declared narrowly for the already-installed SSR API, with no package installation. One old header test assumed an observed reference could identify a report with no matching server identity; it was deliberately changed to require a neutral identity, with new foreign-record presentation tests enforcing the actual product boundary. No screenshot baseline or contrast threshold was changed. The migrated actual-owner contrast check exposed 4.424:1 emergency pressed text under inherited 0.78 group opacity. Increased shared action pressed opacity to 0.88 (4.795:1 worst checked case); M01 circular SOS interaction is untouched. A Node CommonJS lint-global annotation and whitespace cleanup fix the remaining mechanical validation defects.

Observed runtime boundary: CUA still reports `Local browser use is disabled in Work settings`, and `adb devices` lists no connected devices. Owner asked for exact settings steps during execution; official Browser settings documentation and matching Windows bug reports were consulted, and Settings > Browser > Agent permissions plus an explicitly qualified restart workaround were explained. No global setting, auth, browser database, system trust or hidden policy was changed. Tests with host doubles are presentation assertions, not browser/native visual or gesture verification. New M03 map rendering, current M05–M07 screenshots, native Q4/IME, text-scale and TalkBack acceptance remain open until observed.

#### Consolidation outcome and owner-directed polish

The final source review preserves M01–M04 functions and exact accepted material/atmosphere, plus all four pre-existing map hashes. All App state/effects, local persistence, transport, location capture and navigation callbacks are unchanged, with only Reports presentation props added. M07 additionally rejects foreign readback identity, explicitly shows unavailable GPS accuracy, and no longer substitutes reported time for unavailable received time. Nine new isolated component-presentation tests complement the original queue/history/form/navigation/motion/map suite.

During finalization the owner supplied actual M05 and M06 screenshots identifying wrapped half-width New Report / Return Home buttons and a visually heavy standalone Reports return button. This is explicit added polish scope. Read the complete installed Impeccable reference/polish.md in a dedicated call. Apply the local responsive/hierarchy correction without changing the incumbent identity: full-width New Report, shared borderless 48 dp Return Home text action, Reports return utility at the lower content edge, and reference-consistent top back arrow with a truthful Return Home label. Preserve all callbacks. Remove the duplicate Saved locally label/value wording. The two owner-provided before screenshots are archived in the current evidence directory; they are not agent after-state evidence. The optional icon / link tone is reused on M05–M07, not a second button implementation. Link contrast also passes 4.5:1, with at least 7.554:1 in checked pressed environments.

Final deterministic checks pass: TypeScript, ESLint without warnings/errors, 78 tests / 11 files, current-owner contrast, preservation and diff whitespace. Android/web exports are bound to final hashes in the receipt. The installed dependency paths were reused; no package or lockfile changes. A read-only SSR gallery provides 18 actual-component references at 411×891 and 360×740 using synthetic props, real RN Web styles and icon fonts. It never mounts App or runs SDK/network/store effects. Its controls are inert and zero safe-area/normal text scale are assumptions; it is not a browser screenshot, interactive runtime, native render, after-state visual inspection or final acceptance. Existing pointerEvents deprecation is nonfatal and documented.

The provided browser inventory still returns Local browser use is disabled in Work settings after the polish, and no Android device is connected. The owner asked about CLI configuration; no documented desktop browser-permission CLI switch was found or invented. The account/settings issue remains a technical boundary, not a new permission request. Current Expo HTTP availability and generated bundle are checked separately from rendered acceptance; owned CI-mode Metro is restarted to avoid stale indexing/source after extraction. The app-panel artifact open returned queued. No real report, seed, POST, acknowledgement, retry or Oracle write was performed.

Specification self-review: structural fidelity and deterministic product checks PASS; actual visual/runtime/native acceptance remains pending/blocked. Engineering-quality self-review: PASS within observed source/test scope, not independent review. G completes the available deterministic/export/reference handoff; fresh browser screenshots, M03 map after-layout fit, M05–M07 owner visual acceptance and native keyboard/Q4/Back/font-scale/TalkBack/reduced-motion runtime remain explicit open gates. The existing lifecycle marker remains unchanged. No automatic commit/staging/push/merge, release, Command Center, API/Oracle, n8n or M9 work. Full current handoff: docs/evidence/uxp02-1/consolidation/README.md.

### Physical Android and local operator integration, 2026-10-26

Owner visually accepts the current mobile direction and now requests physical Expo Go / API / Oracle / Command Center integration. The bounded active packet, complete source trace, authority reads, Pstack application/adaptations, throughput checkpoint and verification ledger are recorded in docs/evidence/uxp02-1/physical-integration/README.md. Preserve the full dirty consolidation/map baseline. No UI redesign, API architecture/schema changes, reseed, M9, commit, push or merge. A later explicit owner instruction authorizes upgrading the project from SDK 57 to 58 to match installed Expo Go 58.0.5 without uninstalling the phone app. Existing node_modules junctions are preserved under ignored tmp before an isolated worktree install. Original checkout dependencies remain untouched.

Observed continuation: the owner scanned the real LAN QR, authorized physical interaction and then explicitly authorized the prepared single synthetic submission, outage/retry/restart checks and acknowledgement. The controlled report is 644, client `resqcity-mvp981vz-2oro9rfc97`, reference `SOS-5EBEF1C7FE86201FE063020013ACD3C0`. Actual native persistence during API outage/cold restart, true phone offline state, automatic reconnect send, matching Command Center selection/map and real operator acknowledgement, and phone VERIFIED readback are recorded. Direct Oracle asserts one client row, one creation audit, one verification audit by operator and no incident link. Two same-ID POST replays still return 644. Actual browser API-disconnect/reconnect reconciliation refetches snapshot HTTP 200 without reload and retains one marker. No incident, dispatch or external communication action was executed.

Root-cause correction: mobile fetch had no deadline and could keep submission busy during the actual outage. Two focused regression tests failed before the fix. The transport now bounds fetch and response consumption at 15 seconds, aborts with the existing retryable NETWORK classification and clears timers. It preserves the payload/client identity and queue/API contracts. Three transport tests and all 81 tests/12 files pass; typecheck, lint, Android/web exports, contrast, emitted App JS/map preservation and whitespace pass on the final source. SDK 58 ref changes are type-only; approved App geometry/behavior and map hashes remain exact. No Command Center/API/database source change. Single writer; no agents, commit or publication. Existing local service sessions remain running.

Acceptance boundaries: Q4 is physically observed passing on this Vivo/keyboard at 72 and 250 characters, not a blanket device/accessibility acceptance. Actual GPS is outside the bundled map coverage; unavailable preview is truthful. Multi-report native retry, nonretryable native error, TalkBack/larger text/device matrix and independent updated-event capture remain NOT RUN. Two created notifications for the same identity were observed; storage and actual display remained deduplicated. An earlier uncontrolled receipt 641 is separately recorded and excluded. One automatic review blocked a combined restart command; normal Expo Reload completed safely afterward. Owner review and any local Git checkpoint remain separate. See the active evidence README and final-source-receipt.json for complete statuses, file hashes and runtime handles.

Initial preflight (historical, superseded by the observed continuation above): Docker Desktop and only the existing Oracle container were started. Oracle instance was OPEN, FREEPDB1 READ WRITE, RESQCITY_APP OPEN; database port remained loopback-only. The owner authorized existing-account login and provided a credential; values remained process-only and absent from this record. Owner confirmed mobile preview tabs closed to prevent automatic replay of previously queued web data while the API was brought online. Login alone did not authorize report writes or acknowledgement. At that checkpoint the stop was QR/service readiness pending physical interaction; subsequent owner authorization and actual runtime evidence are recorded above.

### Mobile Visual Acceptance + Physical E2E Integration Checkpoint, 2026-10-26

Owner packet: audit, curate, checkpoint and push the accepted M01–M07 Mobile work only to `origin/codex/uxp02-1-mobile-blackened-revamp`. Baseline `6f03d25031c5ce7ce8384f3db9b274cacbe20e07`. One owner and writer; no agents, new worktree, SOS/Oracle writes, history rewrite, main merge, PR, tag, deployment or next-phase implementation. The owner now approves all seven mobile presentations, the shared system, M03 map limitations and the observed physical acknowledgement slice. This supersedes prior pending-mobile acceptance statements without closing M6–M8 or accessibility gates.

Method discovery and loading: fully read installed Pstack 1.16.0 `poteto-mode` in its dedicated call, then the complete `figure-it-out` playbook in another. Loaded Deslop, TypeScript Best Practices/Type System Discipline, Technical Writing and Unslop support. Read project/parent instructions, relevant Manual/Workflow/Routing/Craft sections, canonical state, frozen structure/CSV/direction, resume handoff, reference manifest and actual evidence. No project verification SKILL exists; reused supported checks and repaired the stale preservation assertion. No UI-design skill or image generation is needed for this publication-only task. Owner prohibits screenshot regeneration, so redactions use deterministic opaque masks and provenance, not generative editing.

Playbook application: frame a verifiable result, inspect current worktree/remote ancestry, curate evidence before staging, run fresh non-destructive gates, review exact paths/blobs, commit atomic scopes, push normally, read back the remote. Adaptations: one owner; inline review rather than agents; existing ExecPlan carries the decision trail rather than a second ledger; no competing architecture, PR or shipping-to-main workflow. This packet is guarded for privacy/publication, with the owner's explicit scope and exact publication authorization controlling all effects. Existing raw evidence and services are preserved.

| Step | Decision and evidence | Result |
|---|---|---|
| Baseline | Branch/HEAD matched expectation; index initially empty; full dirty source/map retained | Verified |
| Canonical docs | Fetched main `336d6791476dcc67bb61956b4b9bccd2d1020dee`; frozen authorities matched branch baseline | No application merge required |
| Privacy | Actual captures contain personal GPS; preserve originals locally, publish labeled opaque-mask derivatives and hashes | Curated allowlist |
| Stale gate | Original function hashes failed only on SDK instance-ref names; emitted JavaScript matches preserved pre-upgrade App | Normalize exactly two type names; hashes unchanged |
| Fresh validation | 81 tests/12 files, TypeScript, lint, exports, contrast, material/map preservation and mobile-only importer scope | PASS; lint import warnings corrected with final targeted lint/test rerun |
| Commit shape | SDK dependencies and native ref types must stay with the accepted UI | One atomic source commit plus evidence/state commit |
| Acceptance | Owner accepts mobile visuals and observed native E2E scope | Future dispatch/accessibility/M6–M8 gates remain open |

Current evidence: `docs/evidence/uxp02-1/checkpoint-2026-10-26/README.md`. Historical native observations remain distinct from fresh checkpoint checks. Exactly-once realtime emission is unproven after two created notifications for one identity; in-coverage map, broad accessibility/devices, physical multi-report retry and fresh-session offline VERIFIED remain open. Report 641's origin is unproven. Future UXP-02.2 Command Center convergence is documented only, starting from the verified checkpoint on proposed `codex/uxp02-2-command-center-blackened`; it is not started. Canonical state remains `M6_M8_ACTIVE_WIP_VALIDATION`.

Specification self-review: bounded checkpoint scope and owner acceptance recorded; product/dispatch limits retained. Engineering-quality self-review: source, tests, scoped lockfile, evidence and actual diff reviewed; no independent-review claim. Publication remains contingent on staged privacy checks, normal push and fresh remote SHA verification.
