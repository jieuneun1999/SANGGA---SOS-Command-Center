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

Historical attachment `ResQCity_UXP02_Visual_System_Unification_Codex_Luna_Plan.md` was referenced in the originating chat; its sandbox download is not a published repository link.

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
5. Move in small behavior-preserving steps, each keeping the pin green. For API reshapes, migrate every caller and delete the old API in the same wave (**principle-migrate-callers-then-delete-legacy-apis**). No compatibility shims, no parallel old-and-new paths. Spot-check every rename against the actual files. Renames silently miss usages in strings, prose, and back-references. Delegate the mechanical edits through provider dispatch using your configured `feature, refactoring` descriptor (or its `role default` in the installed Pstack catalog, not a repository-relative document) with `isolated-write`, a dedicated worktree, and a specific scope (file paths, the names being moved, the behavior to hold). Pick each subagent's effort for the job, per the Subagents section.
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

### UXP-02.2 C01 map-first implementation, 2026-10-26

Owner packet is the supplied C01 premium implementation brief and Live Emergency Operations Dashboard image. Dedicated local branch `codex/uxp02-2-command-center-blackened` starts from remotely verified `ac1a3f829616b6c6f802ba054214f4766c1c7900`. Index/worktree were clean; related app thread inventory showed only this active session. Existing worktree/dependencies/services are reused; approved Mobile remains unchanged. C01/shared shell, authentic map styling, operator-controlled perspective, queue and inspector are in scope. C02–C07 content, deep drawer workflows, API/Oracle/auth/realtime contracts, consequential writes, M9, commits, pushes and merges are excluded.

Loaded Pstack 1.16.0 poteto-mode completely in a dedicated call, then complete Refactoring and Feature playbooks in separate calls. Feature governs because explicit perspective adds presentation behavior. Loaded How, Prove It Works and Laziness Protocol; reused this conversation's Manual v4/Workflow/Routing/Craft and TypeScript guidance. Read current state, frozen C01 ownership and actual accepted mobile tokens. Loaded Impeccable 4.6.0, ran its context once successfully, read omitted PRODUCT.md fully, historical DESIGN context, selected Operate/new-work guidance and craft-floor before UI edits. Newer frozen documents and approved image override old PRODUCT/DESIGN milestone/color statements. No global update, concept tournament, raster generation or replacement root design authority is performed. Installed Next.js server/client and CSS guidance was read.

Feature steps are applied within the one-owner packet: (1) inline How trace; (2) established architecture and pinned direction, no parallel design exploration; (3) throughput checkpoint below; (4) primary owner implements/reviews, no delegated or independent-review claim; (5) actual browser and supported checks; (6) no rebase/commit because explicitly forbidden; (7) no contested direction/panel; (8) no PR. This adapts lower-priority delegation/Git defaults to the controlling owner scope.

Throughput checkpoint: blocking work is branch/source preservation, actual baseline and tests. Read-only map/source/schema investigation is independent. Existing provider retains server/auth/reconciliation state; MapView retains real map/markers/camera. One writer keeps shared CSS and map changes coordinated. Bounded phases A–G are baseline, semantic desktop foundation, layout/cartography, perspective, queue/inspector, one rendered correction batch and final regression.

Baseline: 106 Command Center tests in 18 files PASS. Initial isolated Playwright capture timed out before React hydration and is not render evidence. Existing CUA browser at 1920×1080 rendered correctly; measured map 1214.5×920.859375, queue 272 wide, inspector 320 wide. Ordinary pane capture clipped the image; documented full-page capture produced verified 1920×1080 dimensions. Raw baseline stays under ignored tmp because it contains physical GPS. The prompt's approximate 1200px target would shrink the measured map, so default layout reclaims gutters/height and Focus map optionally hides the inspector without changing routes.

Root cause: runtime overrides the tested local vector style with hosted OpenFreeMap dark. Two canvas filter generations culminate in sepia/hue/saturation tinting. Use a deliberate real vector style at runtime, preserving provider/source/font/sprite metadata checked against official documentation. Keep QC boundary, actual coordinates and operational associations. Move C01 and shared shell to bounded CSS owners rather than appending to 9000 lines of historical overrides; secondary workspace content remains at its original owner.

Data shape is local search text, inspector visibility, explicit refocus revision and `MapViewMode = 2d | perspective`. No backend/persisted state added. Default is north-up 2D; perspective is operator-controlled and disabled for narrow maps/reduced motion. Height/extrusion claims require actual mapped height provenance. Hover, marker selection, report-driven focus and drawer callbacks remain. Existing providers, auth and transport are unchanged.

Continuation and final verification, 2026-10-27: usage interruption preserved the complete local diff. One material correction batch addressed wrapped references/filters, repeated acknowledgement/location text, warning/legend overlap and narrow inspector access. Actual inspection then exposed premature resize screenshots and compressed intrinsic inspector height; map idle/settled geometry now controls capture readiness. The final concrete navigation correction scrolls View on map back to the map from narrow details. No further aesthetic exploration was performed. Canonical state and owner-approved Mobile source remain intact.

Final exact source checks: 107 unit tests / 18 files, full ESLint, standalone TypeScript and production build PASS. The final fixture-backed Playwright run passes nine tests: dedicated map/viewport behavior, all seven routes, and the unchanged strict 1920px geometry check. It proves exact selected coordinates, marker/queue agreement, hover title, preserved camera location during resize, Focus map, explicit 30-degree pitch, reduced-motion return to 2D, search/filter/empty behavior, supported overlays, C01A drawer/Escape, refocus, settled four-viewport rendering, narrow action access and return to map. Browser/page errors and API write attempts are zero. Axe's serious/critical findings are zero within existing MapLibre exclusions; incomplete contrast/ARIA checks and broader manual accessibility remain open.

The unchanged historical screenshot gate is FAIL: 137,956 differing pixels, reported ratio 0.07. It is an observed redesign difference requiring human review, not a passing visual gate. Snapshot updates were explicitly disabled and no threshold changed. Initial developer-browser attempts failed on cold hydration, unavailable launcher paths and an interrupted server; final verification uses the installed Edge executable, a rebuilt HTTP-ready production preview and synthetic read-only API fixtures. A generated-type race in an earlier standalone typecheck was resolved by rerunning after generation settled; no source type exception was added.

At 1920×1080 the actual map grows from 1214.5×920.86 to 1256×968, or 8.7% more area; Focus map reaches 1576×968 (29.8% wider than baseline). At 1440×900 it is 836×788; at 1024×768 it is 700×656 with accessible report details below. Real OpenFreeMap/OpenMapTiles roads/water/land/buildings remain interactive. Camera tilt only is implemented; some authentic sample height attributes exist, but citywide height coverage and extrusion performance were not established, so no 3D buildings are claimed.

Evidence entrypoint: `docs/evidence/uxp02-2/c01/README.md`; exact source/evidence hashes, scope checks and exit receipts: `verification.json`. Seven inspected synthetic browser PNGs are curated. The private before capture and initial/transient captures remain ignored locally. Historical baseline/diff/trace are retained without changing the baseline. Final production preview readback on 3100 is HTTP 200 and stays running. The 3001 development listener remains present but its final HTTP request timed out at 30 seconds; use 3100 for review. The API on 3000 was not running after interruption, so final queue/inspector behavior is fixture evidence, not a new live Oracle/realtime or authentication-write acceptance claim. No SOS, acknowledgement, incident, dispatch, API/schema change, commit, push, merge, C02 redesign or M9 action occurred.

Specification self-review: exercised C01/shared-shell contract PASS; owner visual acceptance remains pending and the historical strict screenshot gate remains failed. Engineering-quality self-review: dedicated style ownership, final source/diff and rendered behavior reviewed by the primary owner; no independent reviewer was used. Stop for owner C01 visual review. No Git checkpoint or next design phase is authorized by this completion record.

Operator preview follow-up, 2026-10-27: the owner explicitly requested account lookup and sign-in to view existing SOS submissions. The documented synthetic operator account was verified by actual UI login HTTP 200. Existing Oracle was already healthy; the existing API was restarted with process-only configuration and narrowly allowed local preview origins, with no source, schema, account or credential change. Oracle health and the operations snapshot return HTTP 200; report count remains 35 before/after. A separate visible Edge window is signed in and displays the existing phone test report 644 in VERIFIED. The embedded browser has a separate session and was not automated. The only recorded automation HTTP write is `/api/auth/login` (normal last-login update); no SOS, acknowledgement, incident or dispatch action ran. The original private screenshot and runtime helper remain ignored under `tmp/uxp22/`; no token, password or personal GPS is added to curated evidence. API and signed-in preview stay running. This follow-up restores live review readiness without changing the earlier fixture-based QA provenance, failed historical screenshot gate, owner-review stop or canonical lifecycle.


### C01 marker anchoring correction — 2026-10-27

Owner reported map icons trailing/bouncing during a drag and requested report attention animation. Loaded the complete Pstack Bug fix playbook in its own call and Systematic Debugging; retained the controlling one-writer packet and no-commit/no-PR boundary rather than applying the playbook delegation/Git defaults. Traced MapLibre inline positioning versus CSS transform interpolation. A real-map, normal-motion browser reproduction measured 19.59579796793185px maximum anchoring error and failed the unchanged 1.5px tolerance. An initial sampler expired before the drag and was corrected to span the actual interaction; that initial insufficient sample is not treated as bug evidence.

The correction removes transform transitions and hover/selection transforms from positioned marker roots. Received reports gain a slow, three-second repeating halo on a separate pseudo-element, preserving solid category symbols and selection rings. Verified reports stay quiet; reduced-motion removes the halo. MapLibre keeps sole ownership of root positioning for reports and facility/response markers. No location, report status, transport, authentication or operational action changes. The first corrected browser run measured 0.2983990616607411px maximum anchoring error across 11,944 samples and 120 distinct positions, passing the original 1.5px limit. Received-only halo, solid symbol, verified and reduced-motion checks passed.

### C01 initial rendering and fast-pan continuation — 2026-10-27

Owner clarified that choppiness occurs in the separate Edge preview while tiles are still loading and subsides after full rendering. Loaded the complete Pstack Perf issue playbook and Benchmark checklist in separate calls, preserving the one-writer/no-Git packet adaptation. Two single live diagnostics on the 35-report view observed the initial map reveal with `data-map-idle=false`; the read-only live regression failed with expected true/received false. The fixture alone initially missed this race. Hardware-backed Edge diagnostics showed settled map drawing without long frame stalls in the sampled pan, but these are single diagnostic runs, not repeated benchmark or general FPS claims. Exact personal geography in live captures remains ignored/private.

The source exposed startup content on load/render before final label placement, repeated resize work when mapReady changed, and then reloaded the same relationship GeoJSON when mapReady became true. The first correction passed all four fixture browser tests but the live check caught the remaining redundant relationship reload. The final correction waits for the initial idle event, resizes only for actual container geometry changes, and updates relationship data when its actual input changes rather than when visibility changes. All authoritative relationship updates remain intact, including updates arriving before initial readiness.

The loader now uses a folded-map/pin illustration and a restrained indeterminate ring. It stops when hidden and respects reduced motion. The local style no longer downloads an unused sprite sheet; a diagnostic observed two sprite requests even though no local layer used sprites. Real vector data, ordinary camera easing and report coordinates remain unchanged. A full-view loader is used only at startup. Afterward, a delayed, nonblocking Loading map detail status reports actual pending tiles while keeping gestures and controls available. Fast movement into uncached geography can still require external tile downloads; no zero-latency/worldwide-preload claim or artificial basemap is introduced. Installed MapLibre tile-manager source confirms that loaded parent/child coverage is reused where available, and unavailable tiles still require loading. One fast-pan diagnostic overlapped rebuilding production artifacts and timed out; it is excluded from performance evidence.

Final exact-source verification and curated motion/loading evidence are recorded in docs/evidence/uxp02-2/c01 after the final live-readiness gate. Earlier fixture-only passes remain historical observations, not substitutes for that gate. Canonical lifecycle, owner review, failed historical screenshot comparison and no-commit/no-push boundaries remain unchanged.


Final motion/loading verification: 107 unit tests / 18 files, lint, standalone TypeScript, production build, four fixture browser tests and the read-only live initial-reveal gate PASS on the final source. The separate 35-report Edge diagnostic confirms settled first reveal, actual pending-tile indication, recovery and no API writes/HTTP errors; no general FPS speedup is claimed. Curated receipts and final fixture captures are updated at docs/evidence/uxp02-2/c01. The owned idle development process on 3001 was verified and stopped after available RAM fell below 1 GB; API and review preview remain running. Specification and engineering-quality self-review pass within the exercised scope, with owner visual review still pending; no independent-review or broader operational acceptance is claimed.

### C01 uncached-area investigation and reveal refinement — 2026-10-27

The owner asked for supported research and delegated the mitigation choice. Re-read complete installed poteto-mode in a dedicated call, Prototype and Feature playbooks in separate calls; applied Impeccable Animate and craft-floor to the accepted identity. Reused Manual/Workflow/Routing/Craft authority and the one-writer/no-Git adaptations. Discovery, implementation and observed validation are recorded separately here and in the C01 evidence entrypoint.

Throughput checkpoint: preserve current branch/source and establish actual loading behavior first. Prototype coverage and release-coast diagnostics are blocking evidence for interaction changes; road paint and one-time reveal are independently scoped, but one owner writes shared map styling. Do not rebuild served Next artifacts during browser measurements. Data shape remains the existing initial readiness state plus a CSS animation, with no new persisted or backend state. No delegated reviewer, SDK upgrade, global configuration change, commit or push is implied.

Official MapLibre maintainer discussion 6937 and tile lifecycle documentation distinguish network caches from decoded/renderable tiles and identify no general public neighbor-preload control. The catalogued maplibre-preload plugin targets scripted movements using internal machinery, so it is not selected as a proven manual-pan fix. Five interleaved fresh-context runs per 0/64/128 px buffer variant showed no separation in the nearby-pan coverage proxy, with canvas area increasing about 25/52 percent. Frame intervals overlap; no FPS benefit is claimed. The prototype is removed from the application test tree and remains ignored scratch evidence. Five separate read-only live release-coast runs measured about 27–181 px after a 400 px drag, insufficient evidence for an excessive-inertia diagnosis. Preserve current drag physics and camera easing.

Authorized refinement changes motorway/trunk paint to cool slate and adds a one-time 420 ms blur-to-sharp initial reveal. The blur ends at filter none and reduced motion disables it. No continuous blur, larger canvas or tile-internal hack is introduced. Arbitrary uncached-area gaps remain explicitly open; a bounded locally served regional vector tile package is a future investigation, not a current implementation or zero-latency promise. See the C01 evidence entrypoint for research links and exact-source validation after the final render checks. Canonical lifecycle and owner acceptance boundaries remain unchanged.

Observed refinement verification: 107 unit tests / 18 files, lint, standalone TypeScript, production build, four fixture browser scenarios and one read-only live startup scenario PASS. Initial reveal is idle, computed animation lasts 0.42 seconds, initial filter is blur(6px), final filter is none; reduced-motion checks pass. Marker anchoring remains 0.2984 px maximum against the unchanged 1.5 px tolerance. Actual desktop, Focus map and compact captures inspected; four viewport renders refreshed. Browser/console errors and attempted fixture API writes are zero. Oracle health and restarted owned production preview read back HTTP 200; API and preview stay running. Whitespace passes, index remains empty and protected source paths have no diff. Specification self-review passes for the implemented reveal/color refinement, with arbitrary uncached gaps explicitly unresolved; engineering-quality self-review passes within the tested scope. No independent reviewer or complete gap-elimination claim. Historical screenshot FAIL, owner visual review, lifecycle and no-publication boundary remain intact.

## UXP-02.2 C02 Overview convergence — 2026-10-27

STANDARD bounded packet. Owner's attached C02 brief and final-polish image authorize Overview implementation while preserving current C01 source, frozen workspace ownership, Mobile, backend/API/Oracle/auth/realtime contracts and all existing dirty work. Branch remains codex/uxp02-2-command-center-blackened at ac1a3f8 with uncommitted C01 progress. No commits, pushes, new worktrees, operational writes, dependency changes or C03 redesign. Result is C02_READY_FOR_OWNER_REVIEW, not milestone completion. Six repair attempts maximum, two failures per hypothesis maximum; initial batched render inspection, one focused correction batch and confirmation.

Loaded Manual working-software/risk/feature/budget sections, Workflow STANDARD/verification, Routing one-writer constraints and Craft authority adaptation/UI/verification sections. Read complete installed Pstack 1.16.0 poteto-mode in a dedicated call and Feature playbook separately, How, Laziness Protocol, TypeScript and Type System Discipline; reused this session's prove-it-works and writing instructions. Loaded Impeccable 4.6.0, Operate, Polish, selected established-world new-work guidance and craft-floor before UI edits. Reuse the earlier successful once-per-session context; no replacement identity, new design-authority document or image generation. Read applicable project/Next instructions, frozen C02 ownership, current implementation and mobile RC_ATMOSPHERE. Frozen and current owner authorities override historical PRODUCT/DESIGN milestone/color text.

Feature playbook task list and adaptations:
1. `how` over the affected subsystem. Trace provider snapshots through deriveOperatorOverview to the existing route and shared shell; execution owner performs this directly.
2. `architect` for parallel design exploration. Skip parallel exploration: supplied image and current model pin the boundaries; inline component design is sufficient under Craft adaptation.
3. Write the throughput checkpoint as four todo items. Blocking first steps: source preservation, before captures and baseline model checks. Independent workstreams: presentation styling and model payload/ETA cleanup are separable but remain one writer. Shared mutable state: provider/auth contracts remain unchanged; Overview gets its own CSS owner and only its route opts into the accepted compact shell. Smallest safe decomposition: one owner handles header/summary/list/readiness rendering and scoped model presentation fields; no extra abstraction layer.
4. Delegate code-writing through provider dispatch. Adapt to controlling one-writer packet: primary owner implements and self-reviews, no delegated/independent review claim.
5. Verify on the matching surface. Real Next/Edge captures at 1920, 1680, 1440 and compact; current model/unit checks, auth/loading/empty/unavailable/refresh/navigation, accessibility and C01 regression.
6. Rebase into small, ordered commits. Skip: owner explicitly forbids Git mutation/publication.
7. If the design is contested, `interrogate` before shipping. Skip: pinned image and inherited shell; no contested new design decision.
8. Run Opening a PR. Skip: not authorized.

Named data shape remains OperatorOverviewModel with its four metrics, discriminated public/operational attention and access/readiness variants. Add only actual category/location presentation fields and actual listed readiness denominators; remove the placeholder-only ETA field. Preserve filtering, sorting, critical counting, team eligibility and dispatch semantics. Report links select the existing report before returning to C01; operational links use existing workspace routes because unsupported deep-link parameters are not invented. Refresh reuses provider loadSnapshot/loadOperational, with no new polling. Summary retains distinct teams/responders; no cross-category sum. Readiness uses teams/responders/vehicles, not fictional equipment/facilities.

Visual extraction: preserve accepted 60 px header/64 px rail, Overview active, near-black surfaces and Phosphor icons. Integrated four-segment situation summary; 55.5/44.5 attention/response split; matching panel boundaries; compact rows; full-width readiness band. C02-only broad CSS atmospheric gradients retain the exact mobile RGB/alpha falloff with proportionally broadened desktop ellipses. Foreground has no blur/filter and background is noninteractive/static. Actual reference data and unsupported actions are not copied. Before screenshot captured using existing deterministic read-only fixtures; raw C01 control capture retained for regression comparison.

Owner steering: use accepted mobile incident icons and critique spacing/typography during implementation. Inspected CATEGORY_OPTIONS and native API fallbacks; replace desktop incident substitutes with the same named Material Community SVG glyphs and exact mobile accents. Eight small vendored SVGs from upstream MaterialDesign-SVG v7.4.47 plus license/source metadata avoid a 1.3 MB font or a new dependency. A cross-app regression reads the accepted mobile source and checks all eight glyph/accent pairs. Backend FLOOD/TRAPPED map to tsunami/alert; OTHER and unrecoverable local category distinctions remain generic. C01 glyphs/layout stay outside this pass.

Midway review is DEGRADED: single-context (controlling one-owner packet), not independent dual-agent Impeccable critique. Applied Critique design-review guidance after reviewing actual 1920/1440/1024 renders, before detector output. Strengths: coherent summary/list/readiness hierarchy, distinct truthful capacity figures and native category glyphs; aligned panels, zero horizontal overflow and zero Axe violations in initial render check. Material findings for the one correction batch: sixth response clipped at 1920, references truncate too early at 1440, 10 px status text too small, and opaque panel material hides most atmosphere. Also clarify View all to View reports for the mixed attention panel because only the report register route exists; incident rows retain their own valid workspace links. Preserve actual incident titles; public generated category labels may use the accepted mobile names. No renewed design exploration, automatic delegation or authority-document replacement.

Observed final C02 verification: baseline 107/18 PASS, current 111/19 unit tests PASS, lint/typecheck and production build PASS. Initial critique detector returned [] / exit 0. The focused correction made all six response rows visible at 1920 and improved smaller-desktop references/badges. Combined C01/C02/route run: 16 PASS, five configured-project SKIP. During that run the owner added a specific request for noticeably stronger mobile blending and aligned readiness columns; this authorizes an additional bounded material correction, not an unbounded polish loop. Reduced C02 panel/metric alpha to 0.28/0.22, removed the first readiness column's 14 px indent and matched its icon width/gap to the section heading. No full-screen blur or filter is used.

Rebuilt and reverified latest source: five targeted C02/state/navigation/C01-geometry browser checks PASS. Actual three-desktop readiness heading/first-label x positions match within 1 px; panel geometry, six-response visibility, no document overflow and zero C02 Axe violations pass. Inspected final desktop, 1440 and compact-readiness renders. The fresh live public GET-only path returns 35 stored reports and 18 RECEIVED; actual C02 renders 18 attention rows, with protected metrics truthfully sign-in-required. No new live protected-account acceptance or operational write is claimed. Final fixture screenshots are curated separately from raw private live geography. Specification self-review passes within the implemented C02 brief with listed reference/data deviations; engineering-quality self-review passes within observed checks. Owner visual acceptance, broader accessibility, historical visual-baseline differences and canonical M6–M8 gates remain open. Keep source uncommitted, API/preview running, and stop before C03.

## UXP-02 SANGGA authentication experience (2026-10-27, active)

STANDARD local presentation packet. Owner supplied the final SANGGA login image and exact attachment 51923361-8ea5-4f57-a24c-e5c22ec1de91. Preserve current uncommitted C01/C02 and Mobile, shared-shell OperatorLoginDialog, public read-only routes, provider/client/session/auth contracts and all C01-C07 backgrounds. No new route, dependency, backend change, account access, operational write, Git commit/push/merge or deployment. One owner/writer; six repair attempts, at most two failures per hypothesis. Final owner review remains required.

Pstack 1.16.0 poteto-mode and complete Feature playbook loaded in dedicated calls; How, Model the Domain, TypeScript Best Practices, Type System Discipline and Prove It Works read. Impeccable 4.6.0, Animate and Craft Floor loaded; established context reused without rerunning its once-per-session command. Canonical Manual authority/skill boundaries, Workflow STANDARD loop/budget, Routing one-owner and Craft adaptations/UI-image route loaded. Local Next use-client/CSS Modules instructions loaded. No project-local verification skill exists; existing Playwright fixture/config and application checks are the supported driver. Under the canonical Craft adaptation, design/implementation/review remain owner-run, not independent delegation; commits, rebasing and PR steps stay closed.

Feature task list:
1. `how` over the affected subsystem. Complete: shell always mounts OperatorLoginDialog; provider owns open state, fields, loginBusy/error and client login, closing, session and sign-out. Existing modal traps Tab, closes on Escape and restores trigger focus. New presentation stays inside this owner.
2. `architect` for parallel design exploration. Adapted: approved reference fixes composition; compare inline only. Select one real logo element with responsive measured transform/WAAPI rather than duplicate crossfade logos or a new route/library. No parallel agents.
3. Write the throughput checkpoint as four todo items. Blocking first steps: source/authority/baseline/asset audit. Independent workstreams: n/a, one tightly coupled modal. Shared mutable state: auth remains provider-owned; intro is local presentation state only. Smallest safe decomposition: static scoped module and brand asset, then one interruptible intro, then browser evidence.
4. Delegate code-writing. Adapted to controlling one-writer instruction; owner implements. Named presentation state is intro/settled, with once-per-tab noncredential introduction receipt; authentication state remains unchanged.
5. Verify on the matching surface. Pending: settled static render before motion, then real browser centered/mid/final frames, four viewports, keyboard/reduced-motion/error/loading/session tests, C01/C02 regression and full static checks.
6. Rebase into small, ordered commits. Skip: owner forbids Git mutation.
7. If design is contested, interrogate before shipping. Skip: exact approved reference, no independent review claim.
8. Run Opening a PR. Skip: not authorized.

Baseline: current branch codex/uxp02-2-command-center-blackened, HEAD ac1a3f829616b6c6f802ba054214f4766c1c7900; existing dirty work preserved. 111 tests / 19 files pass. Before screenshot captured through the actual existing modal using isolated synthetic fixtures, no real credentials or writes. No standalone SANGGA vector exists in the project. Local approved V3 board found and inspected; owner asked for original artwork path. Temporary local vector reconstruction is explicitly not an exact canonical logo and must be disclosed/replaced if the original becomes available.

Visual plan: reference-proportioned two columns, exact supplied copy, one Filipino closing statement instead of three feature indicators, dark login-only static gradients, single form panel, quiet border, blue action, existing Phosphor field controls, no global token changes. Focal motion: one lockup reveals centrally and moves continuously to its final measured bounds; copy/panel overlap its arrival. Transform/opacity only, no runtime blur/library; reduced motion and narrow layouts skip spatial choreography; Enter/pointer bypass, Escape closes. No focus on hidden fields. Intro must not rerun on ordinary shell rerenders/routes/reopen.

Final bounded review/application: inspected actual 1920/1440/narrow and controlled browser centered/moving/final frames. The first captures exposed a harness image-decode race; fixed the driver rather than treating a missing capture logo as product truth. The focused correction makes COMMAND tracking match the lockup width better, separates the 400 ms reveal / 200 ms hold / 600 ms movement easing, and darkens the button's light gradient endpoint/hover for text contrast. Added explicit authenticated-user bypass and a ref fallback when presentation storage is unavailable. No further visual exploration. A subsequent React lint repair names the mutable prop introSeenRef; no lint rule disabled.

Observed verification: baseline/current 111 unit tests across 19 files pass. Combined real Edge fixture suite passed 20 / skipped five configured-project cases, including C01 actual tile loading/pans/anchoring, C02 states and all seven route smokes. Post-correction verification passed nine / skipped two, including all four login tests, four C02 tests and strict C01 geometry. The final ref-naming-only rebuild and login verification are recorded in the final receipt. Axe finds zero dialog violations; all four viewports have no horizontal overflow, and narrow Sign In is scroll-reachable. Existing authentication receives the same request, with 401/403, empty/loading/success/reload/sign-out/reopen exercised only through isolated fixture endpoints. No real credentials, API writes, provider/client or backend changes. Current C02 1920 capture is PNG-byte-identical to its previous evidence; smaller captures are not byte-identical and are not claimed pixel passes. Every product file in the prior C02 source manifest is unchanged; only its shared E2E fixture gains an optional null initial session. Historical old C01 golden failure remains open and no baselines are regenerated.

The normal-playback WebM was captured locally after changing the recording driver's initial navigation from full-load wait to DOM readiness plus actual UI/animation state; first attempt timed out, and no timeout was inflated. Logo final-frame PNG equals the independently settled login PNG exactly. No measured FPS/smoothness guarantee is claimed. Specification self-review is conditional on original approved artwork and owner visual review; engineering self-review is bounded by observed checks, not an independent panel. Canonical lifecycle remains M6_M8_ACTIVE_WIP_VALIDATION. Keep preview/API running and all changes local/uncommitted; stop before dashboard/Citizen redesign.

## SANGGA default entry and shell polish (2026-10-27, owner follow-up)

The owner now explicitly changes the prior optional-login requirement: SANGGA sign-in becomes the default signed-out Command Center landing surface, replacing the old visible Operator access entry. This is a deliberate UI access-policy change authorized by the latest request, not a backend authorization rewrite. Existing seven workspace routes, sessions and server RBAC remain authoritative. No new /login route, API change or global public API protection claim. Approved dashboard backgrounds and content remain intact; shared visible branding now uses SANGGA.

STANDARD Feature continuation, one owner/writer, six-repair budget; reuse previously loaded canonical Manual, Next CSS/use-client, Pstack Feature/How/Model the Domain/Prove It Works and Impeccable Animate/Polish/Craft Floor. Feature steps remain as above: understand restoration before editing; inline design selects shell-level presentation gate rather than routing/backend changes; one coupled stream, provider owns session restoration, local intro owns motion; delegate/Git/PR steps adapted closed under controlling policy. Blocking first step: inspect stored-session hydration to avoid a login flash. Smallest decomposition: explicit session-ready signal, default landing composition, shared artwork/header metadata, longer intro and affected browser tests. Existing original-logo fidelity limitation persists; latest owner asks to reuse the current logo.

Motion plan: 450 ms reveal, approximately 1250 ms center hold including a decorative introduction-progress line reaching full, then 800 ms measured move. Panel overlaps arrival; overall approximately 2630 ms. Progress is aria-hidden presentation timing, never fabricated API/Oracle readiness or a blocking network percentage. Enter/Tab/Escape, direct pointer/Skip introduction and reduced motion can bypass. Existing authenticated sessions bypass intro, preserve their selected route and do not mount a signed-out dashboard. Sign-out returns to the settled landing. API/Oracle, Mobile, package/lock, operational actions and Git mutation remain out of scope. Verify actual fresh/deep-link entry, reload/restoration, sign-out, auth failures/loading/success, brand/metadata, progress/full/move/final frames, compact sizes and C01/C02 regression. Prior login evidence is historical; new evidence belongs in login-landing.

Observed completion for this follow-up: 111 unit tests / 19 files PASS; production build PASS; standalone TypeScript PASS. Combined Edge run passes 21 applicable checks, five configured-project skips, covering five updated SANGGA tests, C01 actual pan/loading/anchoring/camera behavior, all four C02 checks, all seven route smokes and strict C01 geometry. Final full lint outcome is recorded in the evidence receipt. Axe reports zero landing violations. Direct /incidents entry shows sign-in, without workspace DOM/navigation; signed-in reload MutationObserver detects no mounted-landing flash; sign-out returns to the landing with cleared password/session. Current metadata/favicon/header checks pass. Motion sampling proves full line at 1650 ms before the centered lockup moves, with final state and reduced-motion/narrow/skip paths exercised. Normal playback recorded locally. Actual desktop/mid-transition/final/header renders inspected in a bounded round; no additional visual correction justified. No disabled lint/tests, threshold/baseline change, operational write, dependency update, Mobile/API/Oracle modification, Git staging/commit/push or milestone promotion. Engineering self-review passes observed scope; owner visual acceptance remains open. Historical login receipts remain unchanged in their original directory; current source/results are under login-landing.

## SANGGA reload, workspace motion and login copy refinement (2026-10-27)

STANDARD Feature continuation, one owner/writer, no Git or operational writes. Preserve current dirty C01/C02 work and existing session/API semantics. Canonical Manual/Craft adaptations and complete Pstack poteto-mode/Feature reads reused and refreshed; Impeccable Animate, Polish and Craft Floor read. Impeccable context already loaded once this session. Owner-run review is DEGRADED: single-context (controlling one-owner packet), not an independent dual-agent critique. Questions skipped because owner supplied the preference and authorized implementation.

Feature checklist continues the eight steps above. How complete: provider owns session restoration/auth; AppShell gates signed-out content; Next Link owns seven-workspace navigation; real queue/map loading already exists. Architect adapted to inline comparison under the one-writer boundary. Throughput checkpoint: blocking first steps were current source/runtime/research audit; independent streams n/a, shared shell/navigation/auth presentation are coupled; shared mutable state remains provider session vs local presentation; smallest safe decomposition is scoped copy/background, supported navigation wrapper, session introduction and real suspense fallback, then exact-source browser verification. Delegate/rebase/PR steps remain closed by controlling policy. No new dependency or experimental React/Next feature flag.

Impeccable design assessment before detector: duplicate horizontal rules and the 60 px closing gap overemphasized the Filipino statement and disconnected the message from its logo. Preserve all factual copy; remove the redundant divider, reduce statement size, tighten description/closing rhythm. Approved color and logo remain. Motion thesis: SANGGA identity is the one authored introduction; every document reload may replay it, including restored sessions, while routine navigation uses 120 ms exit/220 ms entrance and keeps header/rail fixed. Current content remains partly visible during route waits; real Next suspense and existing data/map loaders represent actual readiness, never a staged network percentage. Intro progress remains decorative brand timing. Preference/skip/resize paths remain available.

Research decision: https://web.dev/articles/animations-guide recommends transform/opacity to avoid layout/paint and cautions against blanket will-change. Installed Next Link docs confirm onNavigate supports preventDefault and excludes modified/external/download clicks. Choose supported Link + WAAPI instead of an experimental ViewTransition dependency or WebGL snapshots. One static-gradient login pseudo-layer drifts via transform over 32 seconds; no changing gradient stops or runtime blur. Pause control, hidden-document pause and reduced-motion disable are included. No measured FPS claim. Existing background content/materials on C01-C07 and map behavior are outside the change.

Validation pending. Historical login-landing receipts remain untouched; fresh evidence belongs in docs/evidence/uxp02-2/motion-polish.

Observed final verification: initial implementation passed 111 unit tests, lint/typecheck/build and 25 applicable browser checks with five configured-project skips. Actual desktop/compact renders exposed a redundant three-line description; the one focused correction shortened it without new factual claims. Source review also found long-intro replay on sign-out after removing sessionStorage suppression; a document-local presentation marker fixes this while naturally resetting on reload. Motion preference changes canceling an in-flight exit now commit the intended navigation unless superseded by a newer request. No extra design exploration.

After that batch, exact final source passes all 111 unit tests / 19 files, full lint, standalone TypeScript and production webpack build. Combined Edge verification again passes 25 / skips five configured-project cases, including all C01 map/pan/anchor/readiness checks, C02 states and route selection, all seven workspace route smokes, login/auth/error/loading/accessibility, normal/reduced intro paths and four new motion/loading checks. Zero Axe landing violations and empty Impeccable detector findings. Inspected final 1920/1440/390 rendering and controlled intro frames; normal login/workspace recordings and separately sampled atmosphere endpoints are saved. Seven prior protected style/client/dependency inputs and the actual MapView component match their existing receipts. Mobile/API/lock/package scope remains unchanged. No baseline regeneration, disabled rule, live credential, operational write, Git staging/commit/push or milestone promotion. Specification self-review passes the implemented owner scope with documented artwork/browser/performance limits; engineering self-review passes observed checks, not an independent assessment. Owner visual/motion acceptance remains pending. Preview remains running on 127.0.0.1:3100.

## SANGGA atmosphere visibility follow-up (2026-10-27)

Owner requests noticeably wider login atmosphere movement, including the center. Focused CSS-only material continuation under the existing STANDARD packet and one-writer boundary; reuse Pstack Feature/How and Impeccable Animate/Polish instructions from this session, with Craft Floor refreshed immediately before editing. No new framework, dependency, data behavior or workspace content change. Current branch/dirty work/owned production preview verified. Historical motion-polish receipt remains untouched. Blocking step is inspection of the actual small corner-bound path; independent streams n/a; shared state unchanged; smallest decomposition is one background owner plus its duration expectation and actual browser renders. Prior Feature delegation/Git/PR adaptations remain closed.

Change plan: preserve all three navy color/alpha values, relocate the main atmosphere toward the content center, broaden its soft falloff, increase transform travel from 4% to 24% horizontally and 2.8% to 15% vertically, and shorten the one-way cycle from 32 to 16 seconds. Overscan increases only enough to keep moving layer edges outside the viewport. Foreground remains stationary and unfiltered. Pause, hidden-document suspension, reduced motion and all auth/navigation behavior stay intact. Verify actual desktop/compact renders and normal playback plus targeted login/pause checks. New evidence belongs in atmosphere-visibility, separate from previous acceptance history. No full test expansion for a bounded CSS correction unless observed defects justify it.

Observed result: production build and its TypeScript phase pass. First targeted browser run passed five and failed two; the recorded failures were ENOSPC on context close and a page-load/intro observation race under slow local startup. C: had about 90–120 MB free; owner was asked to free space, without automatic deletion. Change only the driver's goto/reload wait to DOM readiness rather than waiting until the short intro has already ended. Final CLI trace-off run preserves all assertions and visual thresholds and passes seven checks, including four-size geometry/zero Axe violations, normal intro/reload/skip behavior, auth/session continuity and manual/hidden/reduced atmosphere controls. The first parallel lint was stopped to bound resource contention, not counted as passing. Final bounded lint status is recorded in the receipt. Normal playback and three separately controlled atmosphere positions are captured successfully. Actual desktop endpoints show the navy crossing from the left into the center while content stays crisp. No second visual correction is justified; no measured FPS claim. Original motion-polish evidence remains untouched. Source scope remains CSS plus affected test-driver expectations, documentation and curated evidence; no operational or Git effects.

Final scoped lint passes for both affected test files. Capture driver exits 0 after saving ordinary playback and three distinct sampled transforms; final desktop endpoints inspected. Source/evidence receipt records the preserved prior inputs, seven passing browser cases, initial infrastructure/driver failures and successful bounded retry. Preview remains running; stronger atmosphere awaits owner review. No Git mutation or cleanup.

## UXP-02.2 C03 Incidents and universal compact rail (2026-10-27, active)

STANDARD Feature packet. Current branch codex/uxp02-2-command-center-blackened, HEAD ac1a3f829616b6c6f802ba054214f4766c1c7900; preserve all existing uncommitted C01/C02/login work. Owner attachment 33a3b501-3b4b-49cf-a596-6a43de2ccd51 plus SANGGA Command Center Incident Dashboard.png authorizes the C03 four-tab revamp. Latest owner explicitly extends scope to a universal compact Live Operations/Overview rail across all seven workspaces. No C04 content redesign, Mobile/API/Oracle/contract changes, real mutations, credentials, cleanup or Git publication. Canonical lifecycle remains M6_M8_ACTIVE_WIP_VALIDATION. C: has roughly 70 MB free; owner asked to free 2–3 GB. Source work continues independently; resource failures do not become product passes.

Loaded/reused authority: canonical Knowledgebase/project/Command Center AGENTS, current state/design index, frozen C03 screen MD/CSV, Blackened Navy direction/reference manifest/handoff, actual C01/C02/SANGGA source and receipts. Canonical Manual feature/architecture/verification/protected-action/budget sections, Workflow STANDARD/acceptance, Routing one-owner and Craft UI/adaptation/source-binding sections read. Complete installed Pstack poteto-mode 1.16.0 and Feature playbook previously read in dedicated calls this session and reused; How, Model the Domain, TypeScript Best Practices/Type System Discipline and Prove It Works reused. Impeccable 4.6.0 context already run once this session; no rerun. Operate and Craft Floor refreshed; Animate/Polish/Critique guidance reused under canonical one-owner adaptation. Installed Next CSS/use-client guides apply. Existing Playwright drivers are project verification; no project-local verification skill was found. Six repair attempts, at most two failures per hypothesis; one batched visual inspection, one intentional correction batch, then confirmation. Any further correction needs concrete defects and remaining budget. No independent-review claim.

Feature checklist: 1 how complete, existing model owns selection/filter/sort/lifecycle/unit projection, provider owns operational collection/session, client owns protected detail/status/priority calls. 2 architect adapted inline to pinned reference and one-writer packet: retain provider/model; use a dedicated C03 CSS module and small pure tab sections rather than another store/router. 3 throughput checkpoint: blocking first steps are authority/source/reference/before capture and baseline tests; independent streams n/a for shared selection/detail/action context; shared mutable state remains component-local with atomic pending-action/feedback identities; smallest safe decomposition is register/detail shell, tab presenters, existing map preview and universal rail. 4 delegation adapted closed under one-writer control. 5 verify real Next/Edge fixture path, all tabs/variants, mutations only through explicit isolated mocks, C01/C02 and all routes after rail change. 6 rebase/commits skipped, not authorized. 7 interrogate skipped, no contested design; owner-run specification/quality review remains labeled. 8 PR skipped, not authorized.

Image extraction: retain accepted 60 px header/64 px compact rail; near-black authenticated C02 atmosphere, never animated login gradients. Left register about one third, right persistent identity/tabs with two-column Overview and integrated controls below. Compact rows, mobile category glyph mapping, quiet panels/badges, strong title and restrained blue underline. Detail panes reflow at smaller sizes with independent list/detail scrolling. Timeline uses actual event kind/actor/reason, Units remains observational, Reports owns real linked descriptions and timestamps. Sum label is People reported with overlap caveat. Preserve five canonical incident stages; only recorded timestamps appear. Convert display only to Asia/Manila with unit coverage. Reuse shared workspace entrance; internal panels get a short reduced-motion-aware opacity reveal while keeping the map mounted. Source audit found an existing stale-detail race when a mutation refresh completes after selecting another incident, plus pending-action state reset during selection. Fix that narrow root cause and cover it with delayed fixture regression.

### Owner-prioritized storage audit (2026-10-27)
C03 verification paused for critically low C: space (about 11 MiB). Read-only audit found roughly 532 MiB current compiler cache, 107 MiB stopped dev output, and 1.07 GiB old canonical compiler/dev artifacts. Automatic execution policy rejected both recursive cache cleanup and the narrower generated-pack file allowlist. No files deleted; no source, tests, evidence, dependencies, or database changes. Audit: tmp/uxp22/cleanup-audit-2026-10-27.json. Existing preview HTTP 200. Full 5 GB loss attribution remains unproven; new build/export work waits for disk recovery.


### Storage recovery completed after renewed authorization (2026-10-27)
Removed 2,197 verified untracked generated files (1,814,987,744 bytes): current Webpack compiler packs, stopped current dev output, and older canonical compiler/dev caches. Left directories in place. Free space recovered to about 1.82 GB. Source/test tracked diff SHA-256 before and after cleanup matched f64a5a81b0809b6175b60198a16d397d50eefd3e84b58fe52652c9d130f609ee. Active preview HTTP 200. No authored source/tests, dependencies, evidence, database data or production runtime files removed. Exact local removal manifests and audit are under tmp/uxp22/cleanup-*.json. Earlier blocked-cleanup status above is superseded. Full 5 GB historical attribution remains unproven. C03 implementation and its unverified status are preserved; caches regenerate on subsequent builds.
C03 resumed after owner-authorized cache recovery. Refreshed complete Pstack poteto-mode/Feature, Impeccable entrypoint and selected Operate/Craft Floor/Polish guidance; canonical one-owner adaptations remain controlling. Model the Domain keeps the existing incident/detail/dispatch contracts and canonical five-stage registry; Prove It Works requires fresh real Edge tab/state/action evidence rather than compilation alone. Current exact tree passes TypeScript and 113 unit tests across 19 files. Browser fixtures allow mutation requests only through explicitly intercepted local handlers, never the live backend. Full lint/build and rendered material review remain pending.

### C03 verification and owner-review handoff (2026-10-27)

Observed final source passes 113 unit tests across 19 files, full lint, final driver lint, standalone TypeScript and production build. Initial C03 browser attempt had four driver failures (hidden attribution selector, filter label lookup, and safe error/route-announcer expectations); no assertions or timeouts weakened. Combined correction verification had 24 passes, five existing project-specific skips and one duplicate hidden/visible empty-message selector failure. After scoping that driver to the active Reports panel, all nine C03 checks pass. C01/C02 and all route regressions passed on the same production build. Actual final four-tab, four-size and state captures are under docs/evidence/uxp02-2/c03/final. All four tab headers share identical bounds, Axe has zero violations, and selected map camera coordinates match the fixture.

Bounded owner-run Impeccable review is DEGRADED single-context under the controlling one-writer packet. Its material correction tightens register rows to fit all nine at 1920, raises responsive badges/lifecycle labels to 11 px, and fixes initial preview camera centering at its actual owner. Full map startup remains citywide and existing C01 pan/readiness/anchoring/focus/perspective checks pass. CLI detector returns [] with exit 0; no overlay or independent critique claimed. Source verification proves 20 earlier application inputs, unrelated shared CSS and protected paths remain unchanged. Existing source/ref compatibility and canonical frozen master are preserved.

Live unauthenticated GET /api/incidents returns 401. No new credentials, protected live incident capture, actual incident-changing API call or Oracle write was used. Status/priority and delayed selection are proven through isolated intercepted mocks only. Specification and engineering self-review pass within documented limits; owner visual acceptance, full accessibility, protected real-data verification and canonical M6-M8/release gates remain open. See the C03 README, verification/source receipts and review. Status DEMO_READY_WITH_MOCKS. Keep preview/API running, all source local/uncommitted, and stop before C04.

### C03 fitted-layout and alignment polish (2026-10-27, active)

Owner retains the approved direction and requests normal desktop Overview fit, aligned paired panels and consistent badge columns. Pstack Bug fix steps: reproduce on the actual Edge surface (complete: 796 px content / 667 px available at 1920x930; badge columns shift by 20 px), trace CSS ownership (independent flex columns, intrinsic badge widths and controls inside body scroll), plan/implement one scoped fix, then same-surface verification. Delegation, commits and PR adapted closed under canonical one-writer policy and owner no-publication boundary. Impeccable Layout/Polish and explicitly requested frontend-design guidance preserve palette/type/identity; inline review is single-context, not independent critique. Throughput: blocking first repro and source preservation; independent streams n/a for shared layout; mutable report/auth/action state unchanged; one writer owns three C03 presentation files and a focused browser regression. Data remains OperationalIncidentDetail; named grid areas and fixed badge tracks express layout instead of new stores or theme layers. Controls move to a stable footer; normal density tightens; long content retains scrolling; record/tab changes reset body scroll. Prior receipts remain historical. No backend/Mobile/package/operational writes or Git mutation.

C03 layout follow-up completed: initial reproduction failed at 796/667 px and shifting badge tracks. Initial rendered implementation passed 11/12 checks but retained 2 px and 35 px overflow at smaller desktops; the one material correction consolidates duplicate timestamps into the existing selected header, bounds summaries in a keyboard-scrollable two-line frame, and tightens compact heading/timeline/report spacing. Confirmation passes all 12 C03 browser checks, plus a supplemental Critical-label/text-fit check. Final normal Overview content/available values are 531/531 (1920x930), 501/501 (1680x900) and 482/482 (1440x900); panel edges and footer remain aligned with one/two reports and long summaries. Keyboard End reaches long summary text. All 113 units, final production build, exact TypeScript and affected lint pass; four-tab Axe returns zero violations. Preserve prior C03 receipts as historical; new evidence is docs/evidence/uxp02-2/c03/layout-polish. Review is single-context, not independent; owner acceptance remains pending. Same colors, fonts, icons, atmosphere, shared shell and backend contracts; three C03 product files plus one browser test changed. No live writes, dependencies, Mobile/API edits or Git mutation. Preview remains running; stop before C04.

## UXP-02.2 C04 Dispatches and shared authenticated materials (2026-10-27 through 2026-10-28, ready for review)

STANDARD bounded owner packet is the supplied C04 prompt. Preserve current dirty branch ac1a3f8 and all C01-C03/mobile/login source. No operational writes, commits, pushes or C05-C07 feature redesign.

Pstack Feature steps: 1. `how` over the affected subsystem. 2. `architect` for parallel design exploration. 3. Write the throughput checkpoint as four todo items. 4. Delegate code-writing through provider dispatch. 5. Verify on the matching surface. 6. Rebase into small, ordered commits. 7. If the design is contested, `interrogate` before shipping. 8. Run Opening a PR.

Adaptations under canonical Craft Guide: grounding/design/implementation/review inline by one owner and writer; delegated/panel steps not run, review DEGRADED single-context. Commit/rebase/PR steps excluded by exact owner scope. No material architectural fork; reuse provider, model and API clients.

- Blocking first steps: read current prompt, source/contracts, frozen ownership; preserve baseline hashes and actual renders; baseline unit checks.
- Independent workstreams: source/material/test work sequential under one owner; independent read-only inspection and checks can batch.
- Shared mutable state: single writer for shell/page CSS and C04; no second dispatch store.
- Smallest safe decomposition: shared shell material variables, C04 scoped components/CSS, deterministic isolated browser fixture and evidence.

Loaded Pstack 1.16.0 poteto-mode and Feature completely, how, TypeScript/type-system-discipline/model-the-domain; Impeccable Operate/craft floor and product-design image-to-code/router. Existing session context reused rather than rerun. Manual/Workflow/Routing/Craft relevant authority retrieved. Next installed CSS guide loaded. Image-to-code adapted to existing production repo, installed fonts/icons and supplied logo; no generated replacement assets, no new template, no new reference, no competing design authority.

Data shape remains OperationalDispatch plus OperationalDispatchDetail, joined by IDs to current snapshot for incident/team/responder/vehicle/inventory context. Canonical model owns grouping and progression. Lifecycle timestamps only from HISTORY status records; no invented dispatch time or notifications. Existing search/status filters retained unless real additional controls are justified.

Background owner moves to authenticated AppShell, with one atmosphere and standard/raised/selected material roles. C01 map and all C01-C03 geometry preserved. Login and startup unchanged. Browser connector reports disabled; installed explicit project E2E screenshot/check path remains available. Actual results pending.

C04 initial rendered review and focused correction, continued 2026-10-28 Asia/Manila: scoped layout/filters/cross-workspace checks pass. Progression and selection race pass. Initial conflict-driver failure came from the unscoped Next route announcer; the existing alert assertion is now scoped. The material batch increases upper diffusion .18 to .24 and changes standard panel alpha .60 to .36, improves compact assignment density, stretches allocation entries to the actual count and presents Cancelled separately. Confirmation showed allocations still below the fold at 1680; a concrete follow-up extends compact vertical rules through 1700px and asserts complete allocation bounds at wide sizes. Critical/low linked-incident priority colors retain semantic red/green. No C01-C03 geometry, map, login or Mobile changes.

Regression repair evidence: 39 applicable browser checks passed and five configured skips; two failures remained. C02's three-gradient assertion targeted the former page background rather than the new shell; its target is repaired and a new assertion verifies the page no longer draws a competing background. No threshold/golden changes. C04 allocations ended at 938.125px in a 900px viewport. Attack the Premise replaced repeated spacing guesses with a measured compact-grid probe (ignored tmp). It identified duplicated context/section supporting copy and intrinsic row heights, not missing overall screen height. A prototype reduced the footprint before source adoption. Compact rules now omit only redundant explanations/type repetition (the same type remains in the header and assignment facts), remove an unnecessary priority margin, use tighter inter-section gaps and retain actual payloads, font sizes and safe scrolling. Trial records are prototype-only; final source requires actual re-render. No project verification SKILL.md was found; the existing typed model/unit/E2E procedures are used directly.


C04 completion receipt: final source passes build, TypeScript, full ESLint, 113 unit tests and 14 focused C04/C02 browser checks. Prior broader regression yielded 39 passes, five configured skips and the two subsequently repaired failures; unchanged C01/C03/map/navigation inputs preserve those observed passes separately. Final compact allocations fit at 1920/1680/1440; 1024 scrolls safely. Four-size C04 Axe has zero violations. Unknown snapshot counts remain indeterminate during loading/outage and recover truthfully. Source verification preserves 107 prior inputs outside the seven authorized existing product owners. Actual final screenshots and normalized full/focused comparisons were inspected. Review remains DEGRADED single-context, owner approval pending. No operational writes, Git publication, API/Oracle/Mobile/login/map/dependency edits or next-screen redesign. See docs/evidence/uxp02-2/c04/README.md and verification.json. Preview 3100 remains running.

## UXP-02.2 C05 Resources (2026-10-28, active)

STANDARD bounded owner packet is the supplied C05 prompt and Resources image. Actual branch codex/uxp02-2-command-center-blackened, HEAD ac1a3f829616b6c6f802ba054214f4766c1c7900. Preserve all preceding uncommitted work. The supplied prompt ends mid-sentence in acceptance criterion 22; its complete available text was read. Earlier explicit scope and the coherent preceding requirements govern. No commits, pushes, backend mutations, dependencies, shell/material retuning or C06/C07 redesign.

Authority loaded: applicable launcher/project/parent/nested AGENTS, current state, frozen C05 structure/map, design index, existing C04 receipt, relevant canonical Manual/Workflow/Routing/Craft sections and installed Next CSS guidance. Complete installed Pstack poteto-mode and Feature playbook read in dedicated calls. How, Model the Domain, Impeccable Operate/craft-floor and image-to-code applied. Prior same-session Impeccable context is retained without rerunning setup. Canonical project authority adapts prototype/asset-generation/delegation/Git defaults: existing production source and brand/icon assets, one writer, inline design/self-review, no new worktree, commit or PR. No independent-review claim.

Feature steps: 1 How traces provider snapshot -> pure resource projection -> active register/inspector. 2 Architecture stays at current model and small scoped presenters, no store/router/API change. 3 Throughput checkpoint follows. 4 Primary owner writes under governing one-writer boundary. 5 Actual isolated Edge browser tests plus current supported checks. 6 Rebase/commits skipped because not authorized. 7 Panel skipped, direction already pinned. 8 PR skipped, not authorized.

- Blocking first steps: Git/worktree, full prompt, image, data shape, source/material inspection, before capture and baseline checks.
- Independent workstreams: n/a, one component/model integration and one writer. Independent deterministic checks may run concurrently.
- Shared mutable state: category-keyed local filter/selection records; active category determines the only valid inspector projection.
- Smallest safe decomposition: existing pure derivation, C05 workspace/register, asset inspector and one scoped CSS Module. Background and shell byte-preserved.

Model the Domain shaped the category union and category-keyed local selections. Search/status/classification filters use actual structured fields only. Available responders/vehicles count confirmed AVAILABLE records, retaining truthful counts when a fuller fixture/snapshot includes unavailable records. Existing stock summary derivations remain untouched; the new summary counts inventory records rather than mixing physical units. No team capability is inferred from names, so team icons remain neutral. Missing roster denominators, district/address and history are omitted, not simulated.

Before render uses existing production server and isolated synthetic base fixture. New source preservation baseline captured before product edits. Browser connector was disabled in preceding verification; explicit installed project E2E remains the actual browser path. No live operational data or writes are needed. Verification and rendered review remain pending.

C05 initial review: before capture and 113-unit baseline passed. Initial production build/typecheck and full lint pass; current model suite passes 117 tests. Initial browser run passes eight behavior/state checks, with one definition-list/keyboard-scroll accessibility failure and one incorrect holder-fallback test expectation. A follow-up batched layout scan captured all three categories at four sizes, preserving the strict geometry/zero-Axe gates and exposing the same semantic/scroll-focus defects. The driver now records every size before asserting, rather than aborting capture at the first violation; no tolerance or golden changed.

Single-context Impeccable review identified the inspector starting one tab-height too low, undersized category-tab proportions and unnecessary roster repetition. The one material correction aligns the inspector with the category tabs, widens tabs to reference proportions, removes duplicate readiness from team facts while preserving its dedicated section, compacts actual responder rows into two columns, improves badge readability to 11px and gives each inspector the correct category icon. Definition lists now use valid term/definition grouping; inventory units live within definitions. Overflowing inspectors become keyboard-focusable. The holder fallback remains unchanged; the test now expects the actual available holder type instead of incorrectly declaring all holder data missing. Detector scans return []/exit 0 for both C05 TSX targets; no injected overlay or independent assessment is claimed. Direct browser connector remains disabled. Next production build took substantially longer under observed low available RAM; owner closed unused apps. No unrelated process or service was stopped. Only the exact owned preview was paused for build and restarted on 3100.

C05 pre-handoff source review found a concrete precision issue in the new locale formatter: its default fractional precision could round returned stock values. Replaced it with the original number string representation and added a rendered fractional-quantity assertion. This is a justified data-fidelity correction, not an additional aesthetic pass. The final exercised source snapshot was renewed before validation. Exact final production build passes, alongside standalone TypeScript/full lint. Source reconciliation currently verifies 376 application/test inputs, no changes since the recorded snapshot and 368 preceding inputs preserved outside five scoped baseline paths (the fifth is the newly created C05 driver included in the before snapshot). Frozen master hash remains unchanged. Current Edge run exercises C01-C05 and the universal-material regression without changing historical screenshots, thresholds or contracts; results pending.

C05 final confirmation (2026-10-28): exact current production build, standalone TypeScript, full lint, final changed-file lint and 117-unit model suite pass within the recorded source scopes. The final Edge run passes 40 checks with two skipped historical capture helpers, including C01 map interactions, C02, C03/fitted layout, C04, seven-workspace rail/materials and all ten C05 current checks. C05 has zero Axe violations in 12 category/viewport combinations. All final screenshots and labeled full/focused reference comparisons were inspected; earlier semantic/scroll-focus findings are resolved. Final source reconciliation reports 376 inputs, no changed-since-snapshot inputs and 368 preserved prior inputs outside the five scoped baseline paths. Frozen master hash is unchanged. No golden/tolerance reduction, real operational write, dependency change, Git mutation or later-workspace redesign. Review remains DEGRADED single-context; specification and engineering self-review pass within the synthetic/browser scope, owner acceptance remains pending. Status DEMO_READY_WITH_FIXTURES; canonical M6_M8_ACTIVE_WIP_VALIDATION remains unchanged. Preview 3100 stays running. See docs/evidence/uxp02-2/c05/README.md and verification.json. Stop after C05.


## UXP-02.2 C06 Facilities (2026-10-28, ready for owner review)

STANDARD bounded packet: complete owner C06 prompt (1421 lines) and SANGGA Command Center Map reference. Current branch codex/uxp02-2-command-center-blackened, HEAD ac1a3f829616b6c6f802ba054214f4766c1c7900. Preserve all C01-C05 uncommitted work. No backend/Oracle writes, Mobile/login/background redesign, dependency changes, commits, pushes or C07 work.

Authority: canonical project/parent/launcher and nested Next instructions, current state/frozen screen ownership/design direction/previous evidence; relevant Manual/Workflow/Routing/Craft guidance retained and refreshed. Pstack poteto-mode and Feature playbook completely read in dedicated calls; How and Model the Domain applied to the existing provider -> pure projection -> controlled facility selection. Installed Next CSS guide and Impeccable craft floor read. Impeccable Operate/critique/polish plus image-to-code references retained from this session. No second design system or scaffold. Deterministic local symbol geometry is explicitly authorized by C06 and shared across all four presenters and C01 overlays.

Feature adaptation: How before edits; minimal typed map extension instead of a new mapping stack; one owner/writer rather than delegated architecture/build/review. Review DEGRADED single-context. No panel, worktree, rebase, commit or PR under this packet. Installed browser connector was unavailable in prior same-session checks; existing explicit Edge/Playwright harness supplies actual browser evidence, no global settings changed.

- Blocking first steps: verified branch/source/status, full packet/reference, current facilities/model/shared map; source preservation baseline and actual before captures.
- Independent workstreams: none; map, register and inspector share one integration owner. Independent checks may batch within machine capacity.
- Shared mutable state: one category-safe selected facility key; selectedAlertId remains separate. Ref synchronization avoids rebuilding the map on selection.
- Smallest safe decomposition: canonical symbol metadata and presenter, existing MapView facility-selection extension, scoped Facilities CSS/component, pure projection and isolated tests/evidence.

Before capture passed for both C06 categories and C01 existing facility layers using a synthetic snapshot and the real basemap. Source baseline is docs/evidence/uxp02-2/c06/baseline-source.json. Initial unit baseline started before edits but resource contention delayed completion; do not treat it as exact pre-edit evidence if modules were read after changes. Current checks will be rerun against the final source snapshot.

C06 initial rendered pass: production build, initial standalone TS/targeted lint and 119 current unit tests pass. Initial Edge run: five current checks pass, one historical helper skipped, two failures. Both categories at all four target sizes pass zero-Axe and width/viewport geometry checks. List/keyboard-marker identity and map/marker survival pass; C01 optional hospital/evacuation/both overlays and selected SOS preservation pass. The search case passed its data/selection assertions but timed out taking an evidence screenshot under observed resource contention. The refresh fixture incorrectly sent an SOS-created event to refresh facility fields; source tracing shows the existing public snapshot reloads on reconnect. The driver is corrected to exercise that actual reconnect path without changing the provider/API. No threshold or golden changed.

Single-context material correction: bring the map context label above its canvas, keep the selected row visible within the register during selection/resize, fit the evacuation disclosure at shorter desktop heights, use valid icon-containing definition terms, and give facility focus a street-readable zoom before initial reveal. The facility legend receives scoped pointer interaction rather than C01-wide behavior changes. C01 report camera/pulsing/cartography/background remain intact. New source formatting uses the already-installed TypeScript formatter, no package installation. Impeccable detector returns [] for both C06 markup owners, exit 0. Final exact source/build/checks and confirmation pending.

C06 final source static gates: 121/121 unit checks across 20 files pass, standalone TypeScript and full ESLint exit0, final production build exit0. Unit import time was 262.16s under current resource pressure; tests themselves 317ms. Checks were serialized and only the exact owned preview was paused/restarted. Source reconciliation: 383 inputs, eight scoped existing owners changed, 368 preceding inputs preserved, no unexpected change. Frozen master hash unchanged.

Additional read-only evidence: existing local GET /api/operations/snapshot returned 11 hospitals and 24 evacuation centers. Only those facility fields were retained in ignored local tmp; all SOS records excluded. All 11 hospitals currently have null coordinates; all 24 centers have valid coordinates. Two hospital and two center names contain replacement characters in upstream text. No coordinates/names are invented or silently repaired; actual public-snapshot UI captures are added alongside clearly synthetic fixtures. This is a data limitation, not authorization for Oracle enrichment or backend changes.

Full rendered confirmation exposed two concrete issues requiring bounded follow-up: (1) the new larger passive evacuation symbol intercepts a nearby unselected SOS marker in C01; correct stacking priority is required while retaining facility hover and exact positions, not force-clicking/ignoring the regression. (2) the historical C03 outage driver enables success before clicking Retry, allowing legitimate concurrent startup/reconnect recovery to remove the button. Gate fixture success on the actual browser Retry click, retaining every unavailable/no-invented-record assertion and requiring the real button interaction. No production C03 change or threshold reduction. Remaining C06/current regression cases are still running; collect all material defects before the repair build.

C06 bounded completion: all 121 full unit checks pass. After the final presentation repairs, the 28 affected MapView/facility/symbol checks, affected lint and production build pass. Standalone TS/full lint already passed before those bounded presentation/driver repairs; the repair build typechecks the complete current program. Full Edge confirmation first recorded 46 passes, three failures and three historical skips. After addressing the C01 SOS stacking regression, C03 outage fixture race, C06 caption locator and the subsequently exposed duplicate-copy height defect, the final affected run passes 14 checks with one historical helper skipped. Current unique browser coverage is 49 passed / three historical helpers skipped, with all failed cases specifically reverified and no unresolved failure. C02-C05 unaffected source/surface inputs retain their passing broad-run evidence; no threshold/golden was weakened.

Final actual captures and normalized reference/monochrome/cartography comparisons were visually inspected. Both categories pass all four sizes; eight Axe scans report zero violations, normal wide inspectors fit without content overflow, and compact layout preserves readable scroll access and the selected row. Native marker Enter/Space, category keyboard navigation, collapse/expand, source-key reconciliation, empty/loading/error/missing geometry, read-only basemap failure and public source fields pass. Public snapshot limitations are explicitly retained: 11 hospitals without coordinates, 24 mapped centers, four upstream malformed names. No guessed positions or text repair, operational write, package change or schema work. Raw facility-only read receipt stays ignored/local; curated actual screenshots and receipt hashes disclose provenance.

The last Git whitespace check caught one empty indented line left by removing duplicate caveats. It was removed and proven to emit byte-identical JavaScript; see whitespace-equivalence.json. No executable change occurred after the successful repair build. Final source snapshot covers 383 inputs, 367 prior inputs preserved outside nine scoped existing application/test owners, seven new inputs and no unexpected change. The ninth existing owner is the deliberately repaired C03 verification driver, not a C03 production redesign. Frozen master, shared atmosphere, login, Mobile, API/Oracle and dependencies remain unchanged. Specification and engineering self-review pass in the recorded scope, DEGRADED single-context; owner artistic review and broader assistive-technology acceptance remain open. Status DEMO_READY_WITH_FIXTURES_AND_READONLY_PUBLIC_SNAPSHOT; canonical lifecycle unchanged. Keep preview 3100 running and stop before C07/commit/push/merge/deployment.


### UXP-02.2 C06 follow-up — hospital references and Command Center identity (2026-10-28, in progress)

Owner scope: diagnose missing hospital pins; add reviewed source-labeled application map locations first, then synchronize the same local Oracle coordinates; change the visible identity to SANGGA / COMMAND / CENTER and author icon-first assembly before measured settling. No C07, operational write, Git publication, package or architecture change. The hospital reference update is a separate, explicitly owner-authorized public reference enrichment; SOS, incident and dispatch records are outside its SQL scope.

Discovery: actual read-only snapshot and OS-authenticated local Oracle count confirm all 11 hospitals have null scalar coordinates and null geometry. The original official seed intentionally leaves these null. Canonical hospital symbols work; the absence is a data gap. Eight direct Wikidata P625 values and three explicitly labeled OSM-via-Mapcarta campus values were matched against the official city directory and rounded to existing Oracle precision. Provenance and SQL live under `docs/evidence/uxp02-2/c06-followup/`; the reference JSON is the shared app/update value list. The normalizer matches code plus normalized name, preserves valid recorded positions, and supplies missing map positions with visible source links. No runtime geocoder, fictional entrance or availability promise.

Method: reuse prior complete Pstack poteto-mode/feature, TypeScript and Impeccable/image-to-code authority reads from this active execution. Additional complete `impeccable/reference/animate.md` read; actual installed Next CSS guidance inspected. Motion thesis: one document-load identity assembly (center icon, slide to lockup, fade wordmark, settle), shared for sign-in and restored-session startup; fast existing workspace motion retained. Transform/opacity only, no new dependencies, existing interruption/reduced-motion controls retained. One owner/writer; Impeccable review remains DEGRADED single-context, not independent acceptance. Baseline hashes captured before edits. No memory/policy libraries modified.

Verification in progress: focused reference/state/copy unit checks pass 14/14. Initial standalone typecheck exposed an internal coordinate narrowing error; fixed at the local owner using an immutable coordinate alias before proceeding. Production build and rendered review are in progress. Do not infer completion or database application from this paragraph.


C06 follow-up completion (2026-10-28): final production build/TypeScript and affected lint pass, full unit suite passes 124/124, and final Edge regression passes 22/22 after source-link polish and the driver data-attribute correction. The 127 source/test/brand inputs have no drift from the exercised source receipt; 104 preceding inputs are byte-preserved, 23 changed/new, none deleted. Actual icon-only/assembled/settled and public hospital renders were inspected. Both facility categories retain their map/list/inspector behavior, and the existing C01 map pan/loading/anchoring gates pass. Following the owner's explicit app-first-then-Oracle instruction, exactly eleven previously absent hospital coordinate/geometry records were synchronized in one guarded local transaction; all eleven committed API scalar points and WGS84 point/SRID fields read back consistently. Optional MDSYS geometry helper was blocked by existing ORA-06598 inheritance; no grants or auth/schema changes were attempted. No SOS/incident/dispatch write, mobile/API code change, C07, M9, commit, push or deployment. Evidence: `docs/evidence/uxp02-2/c06-followup/README.md`. DEMO_READY for owner visual review; canonical M6_M8_ACTIVE_WIP_VALIDATION remains unchanged. Preview kept running on 127.0.0.1:3100.


### SANGGA lockup typography correction (2026-10-28, in progress)

Owner rejected the two stretched COMMAND/CENTER rows and simultaneous reveal. This bounded polish replaces only the descriptor typography and name/descriptor sequencing, preserving the accepted icon/SANGGA paths, login layout, atmosphere, final positions and C06 data/map work. Root cause is SVG textLength=520 on two short words. New descriptor is one compact centered COMMAND CENTER line in the existing UI font role (600 weight, .16em tracking); SANGGA fades first, descriptor second, completed identity settles afterward. Impeccable typeset/polish and craft floor used; pre-edit detector [] demonstrates why manual source/render critique is necessary. Review is explicitly DEGRADED single-context under the packet's one-owner adaptation. Evidence: docs/evidence/uxp02-2/brand-polish/. No database write, dependencies, commit/push or C07.


Brand polish owner steering during inspection: initial implementation built and passed nine browser checks. Owner then requested the draw line under SANGGA and reported a clipped S. Root cause: the separate wordmark viewBox starts at x=215 while the skewed first glyph extends to approximately x=195.7. Expanded viewBox/layout preserves original glyphs and fixes crop. The intro-only line is now a child of the wordmark; fixed login/session progress DOM, CSS and duplicate animation code are removed. The line appears with SANGGA, descriptor follows with restrained COMMAND/CENTER weight contrast, full identity settles on the existing timeline. Added actual SVG-bounds and underline placement checks, plus two-frame capture synchronization after paused WAAPI sampling. Final rebuild/reverification in progress; no backend/data/Git effects.


Additional explicit owner steering: preserve the underline after the animation at the full word width, remove the lower short stroke, polish both COMMAND CENTER and the body copy alignment, connect background arrival to the identity and fade the center divider. Implemented a glyph-width persistent line, removed obsolete rule markup/styles, centered the body text into a compact hierarchy, and reused the exact existing login palette/drift through one shared brand-atmosphere CSS primitive for both introduction owners. Added a finite opacity envelope synchronized with the name and a divider opacity arrival synchronized with panel/content. Pause/reduced-motion and the frozen dashboard material remain intact. No further product scope, data mutation or Git action. Final verification in progress; earlier nine-test receipts remain intermediate, not current acceptance.


Brand-polish completion (2026-10-28): full SANGGA glyphs are preserved, the full-word underline remains after settlement, compact COMMAND CENTER follows the name, body copy and tablet logo are centered, the unchanged navy palette arrives with the identity, and the middle divider fades alongside content/form. Final build, standalone TypeScript and affected lint pass. Nine unique browser checks pass: eight in the full current-production run plus final affected confirmation after correcting the driver to sample actual visible glyph paths rather than conservative SVG box corners. Original strict sub-1px tolerances remain. Five responsive widths and actual final renders were inspected. Final source inventory: 128 inputs, 13 changed/new, 115 preceding inputs preserved, none deleted; production source unchanged after final build. Evidence and reconciliation: docs/evidence/uxp02-2/brand-polish/README.md. DEMO_READY for owner review, DEGRADED single-context assessment, canonical M6_M8_ACTIVE_WIP_VALIDATION unchanged. No Mobile/API/Oracle/dependency changes, operational writes, C07, Git publication or deployment. Preview 3100 remains running.


### SANGGA owner-selected aligned column and underline sweep (2026-10-28, in progress)

Owner selected layout A and motion 1 after screenshot-based design feedback. All supporting copy and COMMAND CENTER will align with the visible SANGGA left edge; icon remains beside the column. Tighten grouping, preserve factual copy/brand paths/material, add one brighter underline draw/light sweep that resolves to the permanent thin line. Additional owner request: a short atmospheric lead-in before the icon appears. No artificial backend readiness claim.

Pstack 1.16.0 poteto-mode and Feature playbook fully reread in dedicated calls; canonical parent/project/Craft authority and nested Next styling guidance inspected. Existing How trace: shared SanggaBrand -> shared finite WAAPI identity sequence -> login and restored-session owners. Data shape remains Animation[] with one shared finite lead-in constant; no added state/store/framework. Model the Domain and Type System Discipline applied to keep one timing owner and the existing settled/intro lifecycle. Impeccable polish/animate guidance reused, craft floor reread immediately before edits; context launcher already ran this session and is not rerun. One owner/writer adaptation under canonical Craft rules; no delegated architecture, provider panel, worktree, commits or PR. Assessment remains DEGRADED single-context, not independent acceptance.

Feature throughput checkpoint:
- Blocking first steps. Preserve current dirty baseline, exact source hashes and prior renders; confirm selected A+1 and startup delay.
- Independent workstreams. n/a, one coupled branding composition/sequence with one writer. Independent checks can run concurrently.
- Shared mutable state. Existing animation cancellation and intro/settled lifecycle remain the sole owners; shared timing must update login and session consumers together.
- Smallest safe decomposition. One writer edits shared brand/sequence, responsive copy CSS and affected browser checks; then one batched rendered inspection, one material correction batch if needed and final confirmation.

Verification targets: actual visible-ink left alignment at five sizes; no clipping/overflow; initial invisible-logo lead-in; full underline draw, single sweep and settled line; divider/atmosphere continuity; reduced motion, interruption, restored-session/header and auth/navigation behavior. Current preview stays running. No backend/data/mobile/dependency/Git publication or C07 scope.


A+1 completion (2026-10-28): all supporting text and COMMAND CENTER now align with the visible SANGGA left edge, with tighter grouping and responsive type. A shared 320ms lead-in precedes the icon; the underline draws with temporary stronger emphasis and one finite light sweep before returning to its permanent thin state. Existing divider/content/form fades retain continuity. Supported webpack build, standalone TypeScript, affected lint and all nine current Edge browser checks pass. Five-size strict visible-ink alignment, narrow zero-violation Axe, sign-in/session/navigation/reduced-motion and actual normal-playback recording were verified. One stale controlled first-frame capture is explicitly excluded from lead-in visual proof; unpaused recording resolves it. The initial unsupported Turbopack and recorder-API invocations are retained as tooling failures, followed by successful supported checks. Final source inventory has 128 inputs, 10 scoped changed owners, 118 preceding inputs preserved, none deleted. Actual before/after renders show the chosen one-column relationship; single-context specification and engineering self-review pass, owner visual review remains pending. Evidence: docs/evidence/uxp02-2/brand-polish/aligned-column/README.md. No further material correction required. No Mobile/API/Oracle/data/dependency/C07/Git publication effects; canonical lifecycle unchanged, preview kept on 3100.


### UXP-02.2 C07 History (2026-10-28, STANDARD packet, in progress)

Owner authorizes local C07 visual convergence to the supplied History image and full attached brief, with exactly Event History / Incident Archive / Dispatch History / Operator Audit. Default Event History preserved; reference captures select Incident Archive. Frozen contracts and current data override fictional filters/operators/records. Preserve all C01–C06 and A+1 login/startup work. No commit/push/merge/deploy, backend/schema/data/Mobile/M9/M15 changes or operational writes.

Authorities: canonical parent/project/nested AGENTS, Manual/Workflow/Routing/Craft sections, state and current UXP record, frozen C07 structure/map/blackened direction, related frozen master/M2 sections and C03–C06 evidence inspected. Installed Pstack 1.16.0 poteto-mode and Feature playbook complete reads retained from this session. Impeccable complete SKILL, Operate/layout/typeset and prior polish/critique guidance applied, craft floor reread. Context launcher already ran once this session, not rerun. Cached Product Design image-to-code path is no longer installed/exposed; use Impeccable's approved-image route (extract editable geometry/type/material and compare actual renders), no installation or replacement design world. Existing Next CSS guide retained. One owner/writer adaptation per Craft; independent critique not claimed (DEGRADED single-context). Existing Edge/Playwright harness is the project verification path and supported test files are explicitly required by the brief.

Feature steps: How traces provider snapshots -> existing typed HistoryRecord discriminated union -> deriveHistoryWorkspaceModel -> category-keyed detail request -> inspector. Architect adaptation: retain that proven boundary, add bounded presentation owners and chronological ordering helper, no new client/store/routes. Data shape remains HistoryRecord and HistoryDetailInput plus existing selected source; guard audit projection by matching returned detail identity to the selected valid terminal source. Fix same-row reselect loading at its local owner.

Throughput checkpoint:
- Blocking first steps. Exact dirty baseline/source snapshot and original rendered screenshots; baseline full unit checks; inspect complete brief and current contracts.
- Independent workstreams. n/a for writers; shared History state/model/presentation need one integrated owner. Read-only checks may overlap.
- Shared mutable state. One provider/client and existing request cancellation; keep detail response keyed to source identity, not a second global ledger.
- Smallest safe decomposition. History workspace for state/register, small record-inspector/timeline presenter and one scoped CSS module; reuse existing icons/models/formatters. No shared redesign or added dependencies.

Task sequence: baseline -> shared C07 foundation and Incident Archive -> Event/Dispatch/Audit presentations -> batched four-scope/four-size rendered critique -> one deliberate material correction batch -> regression/source reconciliation. Verify terminal filters, audit isolation, late response cleanup, search/selection/keyboard, auth/loading/error/empty/missing values, actual timelines, UTC-to-Asia/Manila display without changing stored values, no write requests. Capture reference comparison and actual renders; owner acceptance stays open.

C07 completion (2026-10-28): DEMO_READY_WITH_FIXTURES. The reference-based compact register, selected-row geometry and grouped inspector now cover all four frozen scopes; shared category symbols and material/navigation/motion remain. Existing typed projections/provider/client remain the data authority. Same-row reselection no longer clears loaded detail; audit projection rejects stale unrelated detail. Timeline sorting is deterministic and immutable, PHT formatting includes the year, absent metadata stays absent. Eight scoped source/test owners changed or added; obsolete History-only CSS removed. No Mobile/API/Oracle/dependency or frozen-master changes.

Initial rendered inspection found inaccessible inspector scrolling, loose density, mojibake in the new presenter and excessive timeline context. One batched material correction fixed keyboard focus/scroll, responsive density and UTF-8 content, with native disclosures preserving recorded reasons/correlation. Final four-scope/four-size captures, 200% zoom, long/missing values, auth/loading/error/empty states and reference comparison were inspected. Smaller heights retain accessible scrolling rather than hiding returned facts. No visual baselines or thresholds weakened. Impeccable specification-compliance and engineering-quality self-review pass within the stated contract adaptations; independent review remains DEGRADED single-context, owner artistic acceptance open.

Fresh exact-source checks pass: 127 unit tests/21 files, 13 focused History tests, webpack production build (1ic5yCE8BqSknBHLkC_Vz), sequential standalone TypeScript, full ESLint, 11/11 C07 browser checks, 18/18 C01–C06/rail/login/motion regression checks and extra 1024px inspector keyboard access. Sixteen C07 Axe scans report zero violations. Exact-source verification preserves 388 preceding inputs, changes only 8 C07 owners, reports no unexpected paths/drift and confirms the frozen master unchanged. Initial memory-pressure/concurrent-tooling failures are preserved and explained in the evidence rather than relabeled. All browser data is isolated synthetic fixtures; no new live Oracle acceptance or data write. Evidence and owner checklist: docs/evidence/uxp02-2/c07/README.md. Preview remains running at 127.0.0.1:3100/history. No commit/push/merge/deployment; M6_M8_ACTIVE_WIP_VALIDATION remains unchanged.

### C01–C07 owner-approved visual checkpoint publication (2026-10-28)

The current owner packet explicitly approves the SANGGA C01–C07 visual direction and authorizes bounded checkpoint commits plus a normal push to codex/uxp02-2-command-center-blackened in jieuneun1999/ResQCity. This supersedes preceding visual-review-pending and no-Git instructions only within this publication scope. It does not authorize redesign, a full functional audit, new data writes, Mobile/backend changes, merge, release, deployment or M9/M10/M15 expansion. Lifecycle remains M6_M8_ACTIVE_WIP_VALIDATION.

STANDARD checkpoint contract and designed Pstack figure-it-out phases are recorded in docs/evidence/uxp02-2/command-center-checkpoint/README.md. The installed poteto-mode 1.16.0 and figure-it-out instructions were read in dedicated complete calls. Relevant Manual/Workflow/Routing/Craft authority, parent/canonical-project/nested instructions, current state/implementation and frozen design files were retrieved. Supporting show-me-your-work, technical-writing, unslop, deslop, no-comments, how and Prove It Works were loaded. Canonical Craft adapts delegated review/PR defaults to this bounded one-owner/writer checkpoint; no new provider, agent, worktree or PR. Source/comment review is explicitly single-context, not independent review. No broad refactoring or application edits are justified merely by a style review.

How trace retained from actual source: seven-route registry to the existing OperationsProvider/client and domain models; shared shell/session identity and bounded workspace presenters; MapLibre state and category-safe facility markers; History terminal projections and selected-detail audit. Data and consequential mutations stay with their existing owners. No new operational contract, store or theme. The publication artifact is a reviewed path/hash manifest, portable validation receipts, synthetic visual evidence and remote readback. Prove It Works changes the publication gate to staged-blob/hash verification followed by an actual fresh remote SHA check.

Throughput checkpoint: establish branch/remote ancestry and evidence privacy first; inventory 95 source/test/asset changes, then run installed one-worker checks and review curated evidence. Source and documentation remain one writer. Build/type generation stays sequential, followed by browser checks against the stable production preview. Existing 400 MB-plus historical evidence stays local; curated copies and explicitly redacted path-only receipt derivatives are published. A local source snapshot and staged allowlist prevent unrelated changes from entering the checkpoint. Two coherent commits may separate source from documentation so the documentation records the exact source commit without rewriting history. Final proof belongs in the checkpoint entrypoint and receipt.

The remote branch was absent at preflight; origin/main was 336d6791476dcc67bb61956b4b9bccd2d1020dee. Frozen screen structure/map/direction match remote main. The accepted implementation branch carries additional master/reference/evidence records absent from older main, which are preserved rather than deleted or merged. Fresh 127/127 unit tests, supported webpack build, sequential TypeScript and full lint have passed. Bounded fixture browser checks are in progress. The owned preview was no longer listening at preflight and was restarted only after the fresh build; unrelated API/Oracle services were untouched. Current source remains visually unchanged by this publication work.

Checkpoint completion preparation (2026-10-29): source commit bb2011e89566f8d6d059656639deaae4beed3737 contains all 95 reviewed source/test/asset files. Fresh build, TypeScript, full lint, 127 unit tests, 38 selected browser checks and seven route smokes pass. No selected browser test was skipped/flaky/failed; no assertion or golden changed. Fourteen unchanged synthetic captures and path-redacted receipt derivatives are curated. Raw historical archives remain local. Two icon provenance/license text files received LF-only normalization after runtime testing, with tested/committed hashes disclosed. Design-index CRLF whitespace, two document encoding roundtrips and three unavailable historical links were repaired before staging. No runtime code changed during publication. The documentation commit names the exact source and retains the NOT STARTED audit handoff. The command runner rejected one oversized documentation-update command before execution; smaller patches continued the authorized work. Final normal push and fresh remote readback remain the publication gate. Canonical lifecycle is unchanged.
