# ResQCity — Blackened Navy Operations: Visual Direction v1.0

**Authority:** APPROVED VISUAL DIRECTION (not implemented UI acceptance)  
**Decision date:** 2026-10-26 (Asia/Manila)  
**Phase:** UXP-02.1 — Frozen Screen-System Convergence, under active M6–M8 stabilization  
**Screen/function authority:** [Frozen Screen Structure v1](./ResQCity_Frozen_Screen_Structure_v1.md) and [Screen Map CSV](./ResQCity_Frozen_Screen_Map_v1.csv)  
**Reference status:** in-conversation owner-approved reference compositions; exact binary image assets are **not yet checked into Git**. See [reference manifest](./REFERENCE_ASSETS.md).

> **Canonical current visual direction:** almost-black / charcoal/graphite first, with barely perceptible cold navy depth; focused cobalt/azure accent only when needed; concentrated emergency red. **NOT** the older saturated blue/navy dashboard direction. Preserve the approved near-black Citizen Mobile aesthetic and apply its material language to the Command Center without copying mobile geometry onto desktop.

## 1. Decision and authority hierarchy

1. **What exists and how it behaves:** frozen project architecture + current code + API/Oracle contracts. Generated image text or controls have zero authority to change functionality.
2. **What screen owns each element:** frozen screen MD and CSV above. Keep exactly Mobile SOS / Progress / Reports and seven Command Center workspaces.
3. **How it looks:** this visual-direction contract + the latest owner-approved near-black Citizen Mobile image and blackened-graphite Command Center exploration, when archived in the expected reference paths. The visual board's fabricated content/navigation is **not authoritative**.
4. **Implementation baseline:** existing tokens/CSS/React Native components are historical/current code, **not** a veto over the approved aesthetic.
5. **Old exploratory guidance:** root `UI UX ResQCity.md`, M3–M5 `DESIGN.md`, UXP-01, and early UXP-02 packets are retained for historical rationale, not competing current color/feature authority.

Approval of this document authorizes a **future controlled visual implementation pass**; it does not establish a passed accessibility review, fully accepted reference parity, M6–M8 release, M9 start, or new API behavior.

## 2. Five nonnegotiable design principles

- **Near-black by default.** The first impression is blackened graphite, not a blue dashboard.
- **Navy is felt, not flooded.** Navy exists as a cool undertone in elevated surfaces, rare edge highlights, and carefully localized atmospheric depth.
- **Blue earns attention.** Ordinary focus, valid primary actions, selected elements, and relevant map context can use restrained blue. Do not saturate every border or button.
- **Red owns emergency.** The circular Mobile SOS and genuinely critical/urgent states carry controlled, recognizable emergency red.
- **Structure is sensed, not outlined.** Use spacing, typography, contrast, and quiet hairline separation before adding a new container, divider, or glow.

## 3. Directional design tokens (targets, NOT already shipped)

These are **visual targets**, not permission for blind global search/replace of existing implementation colors. Verify rendered surfaces, semantic use, text contrast, press/focus/disabled states, and map visibility before locking implementation values.

| Role | Target | Application |
|---|---|---|
| Canvas / main backdrop | `#07090D` | Dominant near-black field |
| Deep background | `#090D13` | App frame, recessed regions |
| Primary surface | `#0B1017` | Default panels |
| Raised surface | `#0E151E` | Inspector, cards and overlays |
| Selected surface | `#101B28` | Focused/selected areas only |
| Quiet navy edge | `#152334` | Low-contrast structure |
| Focused edge | `#1B324A` | Selection and focused control |
| Operational blue | `#268CFF` | Icons/focus, restrained |
| Bright blue highlight | `#43A3FF` | Rare small focal elements |
| Emergency red | `#E23842` | SOS and critical emphasis |
| Critical red | `#FF4650` | Critical status/urgent highlighting |
| Primary text | `#F5F7FB` | Foreground / headers |
| Secondary text | `#B6C1D0` | Supporting content |
| Muted text | `#8594A7` | Metadata (validate legibility) |

**Button correction:** the owner rejected overly light, bright-blue full-width Continue buttons. Ordinary primary buttons should read as a **darkened cobalt/navy action surface with readable white text**, not a cyan/light-azure slab. Prefer restrained focused borders, no decorative shine, and a subtle pressed state. Final accessible HEX must be measured; no unverified WCAG claim is made here.

Blue saturation/visual exposure should be **very low overall**. The informal near-black 90% / cool-navy 7% / blue 2% / emergency-semantic 1% heuristic describes *visual dominance*, not measurable pixel quotas or a rule that makes the SOS control too small.

Semantic amber for warning, green for verified healthy/success/availability, and red for SOS/critical danger are used sparingly with legible text/icons. Don't brand whole pages in green/teal. Avoid purple category cards unless a real taxonomy rule specifically justifies it; category icons can vary subtly while surfaces stay neutral.

## 4. Canvas, depth, and background

- Default backdrop is blackened graphite. Surface separation uses small luminance changes and quiet cool-blue edging.
- **Mobile SOS Home:** keep the existing calm, centered **circular SOS**, but remove city skyline/photographic backdrop. Use only the faintest localized, low-opacity cold-navy haze or radial vignette behind the red action. The black field must overpower any blue. **No large blurred cobalt cloud**; no busy background art or duplicate rings.
- The circular SOS should be **flat-to-soft dimensional**, with limited red border/pulse, not an excessively glossy toy, flashy neon orb, or saturated decorative halo. Preserve a generous tap target.
- On the Home screen, do **not** add a marketing headline such as “In an emergency, get help now.” The emergency control is the immediate focal point.
- Keep GPS/network/queue facts legible but subordinate, compact, and not shown twice. Quiet feedback and citywide reference counts remain available in their actual owned places, not promoted into dominant cards.
- Use blur/translucency very selectively for overlays, not every panel.
- No luminous blue outlines on every card; no thick strokes/glassy bevels; no cyberpunk neon.

## 5. Mobile screen application (frozen behavior)

Mobile root tabs **SOS | Progress | Reports** remain unchanged.

| ID | Visual responsibility | Preserve / refine |
|---|---|---|
| M01 SOS Home | Single dominant red circular SOS in calm central composition | Near-black with minute navy atmosphere; remove skyline, repetitive readiness hero and slogan; show compact accurate GPS/network/queue and approved controls. Do not hide critical availability warnings. |
| M02 Emergency Category | Fast scan-and-select | Real eight categories from `apps/mobile/src/category-options.ts`; balanced 2-column cards, reserved color mainly for icon/selection, not full saturated tile backgrounds. |
| M03 Location & Details | Safe structured input | GPS coordinates and accuracy/update controls; people 1–99; optional max 250-char message; accessible keyboard/scrolling/Continue. **No fake working map preview or photo upload action.** |
| M04 Review SOS | Intentional confirmation | Payload summary + edit + send. Compact, readable, no duplicate progress/timeline. |
| M05 Progress / Transmission | Durable local + transport state | Queued/sent/error/retry with calm rings and clear offline copy; avoid invented % transfer, independent “auto-send” toggle, and any claim of server receipt while queued. |
| M06 Saved Reports | Local index | Quiet rows, compact status, selected navigation, valid retry actions. |
| M07 Report Detail / Status | Detailed server-supported status | Clear Received/Verified vs pending future stages; do not invent real response team/ETA/on-scene updates. |

**Do not mistake the generated five-screen composition for frozen product functionality.** The latest concept art contains presentation-only claims that are *not approved*: `Rescue Assist` is not the current eighth category (use `Utility Outage`), citizen photo uploads are not supported, the current message cap is **250** (not 500), and the screenshot's mini-map, fictional address, dated record, press-and-hold instruction, and auto-send toggle must not be copied without implemented contracts. Current SOS behavior is not presumed to be press-and-hold; preserve existing press behavior unless separately approved and tested.

## 6. Command Center application (same aesthetic, different density)

Seven and only seven top-level workspaces:

1. **Live Operations** — map-first, with live SOS queue at left, dark subdued QC map in center, and Selected Report / Linked Incident inspector at right; contextual Operations Drawer.
2. **Overview** — short situation summary, attention, responses, and readiness; no second full map or duplicate register.
3. **Incidents** — searchable incident register + detailed case view and Overview/Timeline/Units/Reports tabs.
4. **Dispatches** — response assignment lifecycle and consequential human-approved actions.
5. **Resources** — category-based Response Teams / Vehicles / Equipment & Supplies + selected asset inspector.
6. **Facilities** — Hospitals / Evacuation Centers, scoped facility map, selected facility details.
7. **History** — Event History / Incident Archive / Dispatch History / selected-record Operator Audit.

**Live Operations** keeps a quiet nav, readable compact queue, map-dominant plane, and an inspector with detail hierarchy; focus red/blue on selected/critical objects only. The map should be dark charcoal with low-noise slate/blue-gray roads, not an electric-blue wireframe. Marker colors are semantic and limited. Geographic association lines are NOT routes/ETA.

No invented Analytics/Settings/AI/Agent/Verification workspace, no fake live responder GPS, routing, road ETA, hospital beds, weather feed, incident SLA or production public-service guarantees. **Report != Incident.** Shared brand, clock, realtime state, and login/operator identity belong in the shell; do not repeat across each workspace.

## 7. Components, interaction, and accessibility

- Typography: restrained modern grotesk, clear size/weight contrast and tabular numeric readouts; secondary copy is legible, not merely faint.
- Buttons: distinguish ordinary primary blue/navy, secondary quiet graphite, and consequential emergency red; do not use red for every action.
- Panels: prefer dividers/spacing and a few useful surfaces over nested card-on-card-on-card layouts.
- Category/state: icon **and** text; color alone must not convey state.
- Touch: retain at least 48 dp mobile targets and accessible focus/press states; verify the native keyboard-open Details Continue path (known Q4 issue).
- Motion: low-amplitude SOS pulse, status changes, selected marker focus; honor reduced motion. No perpetual page-scale glow.
- Screenshot QA: compare matching live surfaces at representative viewports and both dark/low-brightness reading conditions. Verify text contrast, primary button contrast, navigation, scroll, and semantic states.
- Don't solve a visual diff by weakening test thresholds or modifying API/Oracle lifecycle behavior.

## 8. Ownership and nonredundancy

The frozen screen MD/CSV own this completely. Summary data may appear outside its deep-owner workspace **only as a concise projection**. No copy/pasted full status timelines, incident registers, dispatch tables, full resource/facility indexes, or audits on multiple routes. Design each operator workspace for its own task rather than repeating a generic dashboard template.

## 9. Approval gates and implementation phase

This document records **owner approval of the Blackened Navy direction** only.

**Not yet done:** selecting/archiving exact binary reference images in repo; generating/approving the six derived Mobile + six derived Command Center screen references; implementing token/component refactor; running visual/accessibility/product regression; resolving M6–M8 final CP8; releasing or merging application code.

Work order when resumed:

1. Check current Git branch and latest approved reference imagery.
2. Bring frozen MD/CSV and this visual contract into the implementation branch (documentation sync).
3. Archive the exact approved image artifacts in `docs/design/references/` with truthful origin labels.
4. Generate derived screen references **one owned screen at a time** using structure map and this visual contract.
5. Extract shared cross-platform design roles/tokens; use platform-appropriate implementations, not forced identical layouts.
6. Implement mobile, then Command Center, with side-by-side native/browser visual reviews; track deviations and state variants.
7. Run visual/unit/typecheck/lint/build/E2E/native accessibility and functionality checks. Leave owner acceptance open until actually reviewed.
8. Finish M6–M8 functional/CP8 reconciliation; **M9 n8n remains separate**.

**No source-code color migration is implied by this documentation change.** The existing `apps/mobile/src/theme/resqcity-theme.ts` and Command Center `globals.css` still use an older blue-first palette, and `page.module.css` contains many hard-coded older values. Those are implementation deltas for UXP-02.1, not evidence that the new direction is implemented.
