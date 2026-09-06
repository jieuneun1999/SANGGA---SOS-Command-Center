# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

ResQCity is one product with two deliberately different operating surfaces:
a native Android/Expo citizen app and a desktop web command center. The Android
surface follows Android affordances; the expanded web surface is map-first and
operator-dense rather than a stretched mobile layout.

## Stack

The existing repository is a pnpm monorepo with an Expo/React Native mobile
shell, a Next.js + MapLibre command-center shell, and a NestJS API. Oracle AI
Database 26ai Free is the authoritative operational store. Milestone 2 has
verified the Oracle schema, packages, views, deterministic public data, and
synthetic fixtures. No dependency, provider, or runtime change is authorized
by this product record; future implementation packets must name and test any
new dependency before adding it.

## Users

Primary users are:

- **Citizens in an emergency:** a person under stress, possibly in low light or
  with unreliable connectivity, who needs to send a concise SOS with enough
  context for responders.
- **Command-center operators:** trained users watching Quezon City operations
  on a desktop display who need to notice, locate, understand, acknowledge,
  and later coordinate incoming reports without losing map context.

Developers and evaluators are secondary users of the local synthetic
demonstration. They need a repeatable, observable flow, not a claim of a
production emergency service.

## Jobs to Be Done

- A citizen needs to report an emergency quickly, preserve the report when the
  network is unavailable, and understand whether it is sent, pending, or in
  error.
- A command-center operator needs to see a new report at its stored location,
  read enough context to orient a response, acknowledge it, and trust that the
  visible status matches the Oracle record.
- A developer or evaluator needs to reproduce the first slice with labeled
  synthetic data and inspect each boundary without credentials, direct UI SQL,
  or an implied production service.

## Product Purpose

ResQCity is an Oracle-centered disaster-response and citizen-SOS information
system. The first product slice makes a citizen report durable before
transmission, validates and persists it through NestJS and the Oracle M2
business boundary, and makes the new report visible to an operator on a
Quezon City map without a manual refresh.

Success means the citizen can understand whether an SOS is sent, pending, or
failed, while the operator can see the same report's location and details,
acknowledge it, and observe the persisted status change. A local demonstration
must remain explicitly synthetic and must not imply production coverage,
response guarantees, or live emergency dispatch.

## Positioning

The planned differentiator is a single, inspectable path from a durable,
offline-tolerant citizen action to an Oracle-backed operational map. The
citizen's local queue protects the report at the edge; NestJS owns validation
and transaction boundaries; Oracle remains the source of truth; the command
center receives a post-commit realtime state change. This is a product
mechanism, not a claim that later spatial, AI, dispatch, or production
capabilities already exist.

## Operating Context

- The citizen workflow is used quickly, under stress, on an Android phone and
  potentially without a working network. A location and connectivity status
  should be legible before and after the send action.
- The operator workflow is used for sustained monitoring on a desktop web
  display. The map is the working canvas, with a readable alert queue, compact
  operational status, and a detail surface that does not erase geographic
  context.
- The first vertical slice runs against the local development API, Expo web
  or Android build, command center, and verified Oracle development container.
  No production endpoint, external provider, n8n production workflow, or
  credential is part of this product record.
- M2 synthetic records are safe demonstration material only. Public reference
  data and synthetic operational values remain distinguishable in copy and
  documentation.

## Capabilities and Constraints

The M3–M5 first slice is bounded to:

- emergency category, people count, GPS coordinates and accuracy, timestamp,
  and an optional short message;
- a local durable queue written before any network transmission, with explicit
  sent, pending, and error states and retry behavior;
- REST validation and Oracle persistence through the existing `PKG_SOS`
  package, followed by a NestJS WebSocket event;
- a command-center subscriber, correctly placed new-report marker, report
  details, acknowledgement through `PKG_SOS.MARK_VERIFIED`, and a visible
  status transition without page refresh;
- a full-screen Quezon City map with alert queue, selected-report panel,
  marker motion, and responder, evacuation-center, and hospital overlays
  sourced from existing M2 views.

The first slice does not include authentication implementation, media evidence,
hardware SOS gestures, AI/RAG, external providers, production n8n workflows,
M6+ lifecycle or advanced dispatch behavior, or production deployment. It does
not add spatial indexes, point-in-polygon, nearest-neighbor, or other M7
behavior. UI code never connects directly to Oracle or issues SQL.

## Tone

Calm, direct, and confidence-building without promises. Copy should reduce
decision load, state what happened, and say what happens next: “SOS queued,”
“SOS sent,” or “Unable to send; retrying.” It should never use hype,
gamification, blame, false reassurance, or implied official response claims.

## Visual Direction

The supplied mockups are the pinned A/C visual direction: a trust-first dark
emergency-response world split across a calm citizen flow and a dense-but-
legible command-center map. Use deep navy/charcoal surfaces, strong light text,
and restrained semantic accents: red/orange for active danger, amber for
warning or pending state, green for handled/safe state, and cool blue/teal for
location, network, and operational utility. These are interface roles, not a
final brand palette.

The citizen first view should feel quiet and fast: one dominant SOS action,
clear category and location context, and an always-readable transmission or
queue state. The operator first view should feel like a working instrument:
full-screen QC geography, a low-density set of high-signal SOS markers, a
floating alert queue, and compact detail/status surfaces. Motion is restrained
and purposeful—new alerts may ripple, while acknowledged markers settle.

## Brand Direction

The confirmed product name is **ResQCity**. No unsupported logo, slogan, or
brand claim is authorized by this record. The shield/wordmark, slogans, and
feature claims visible in the supplied mockups are visual references only;
they are not evidence of an approved logo, organization, certification,
privacy promise, encryption guarantee, response guarantee, or customer
relationship. Do not invent a brand system, agency affiliation, testimonial,
or service-level claim. Any final logo or additional brand asset must be
owner-confirmed before it becomes a durable design decision.

## Information Density

Density follows the user's job rather than one universal card layout:

- **Citizen:** low SOS density and low cognitive load. Keep one primary action,
  short labels, large touch targets, location/connectivity status, and only the
  context needed to submit or understand the queue.
- **Operator:** high information density with strong hierarchy. Keep the map
  dominant, let the alert queue and compact status metrics scan quickly, and
  expose report details on selection without hiding the geographic canvas.
- Use semantic color plus icon shape and text; never make density or urgency
  depend on color alone.

## Accessibility & Inclusion

Target WCAG AA-level contrast and keyboard-operable web controls. All icon-only
controls require accessible names; focus must remain visible; status changes
must be announced without stealing focus; and the UI must remain usable with
larger text and screen readers. On Android, use Material 3 structure, at least
48×48 dp touch targets, system Back behavior, safe-area/IME insets, TalkBack
labels, and system font scaling. Do not rely on red/green alone to convey
urgency or success. Honor `prefers-reduced-motion` and Android Remove
Animations by replacing ripples/fly-to motion with a clear static marker,
crossfade, or immediate state update.

## Performance

The SOS path is latency-sensitive but must not trade durability for speed:
write the queue locally first, keep UI feedback immediate, and perform network
work asynchronously. The command center should bound animated markers and
re-render only changed alerts/overlays; do not block the map or detail panel on
nonessential data. Map assets and overlay queries must be measurable in the
local performance pass, and the final build must include Lighthouse or an
equivalent desktop/mobile performance record. No unverified performance
benchmark is a product claim.

## Responsiveness

The citizen surface is portrait-first and must work on compact Android widths,
keyboard/IME open states, and offline transitions. The command center is
desktop-first with a full-screen map, floating queue, details panel, and
compact status strip; at narrower web widths it must preserve the map/report
task with a deliberate rail, drawer, or stacked panel. Do not copy the
desktop density onto the phone or the phone's bottom navigation unchanged
onto expanded web.

## Product Principles

1. **Protect the report before the network.** A connectivity failure must not
   erase a citizen's local action.
2. **Make state observable.** Every send, retry, acknowledgement, and error has
   a visible, truthful state.
3. **Keep Oracle authoritative.** The API owns validation and transactions;
   clients consume API/read-model results and never write SQL directly.
4. **Put attention where decisions happen.** Citizens get one calm primary
   action; operators get a dense map with high-signal alerts and context.
5. **Respect platform habits and human limits.** Android affordances, keyboard
   access, reduced motion, readable type, and clear error recovery are part of
   the product, not polish after the fact.

## Evidence on Hand

- [Frozen project concept](ResQCity_Project_Concept_Frozen_Implementation.md),
  especially its M3 Citizen SOS, M4 SOS-to-Oracle-to-Map, and M5 Map-First
  Command Center milestones.
- [M2 implementation plan](ResQCity_Milestone_2_Full_Implementation_Plan.md)
  and [canonical state](state.md), which record the verified Oracle/packages/
  views baseline and that M3 has not begun.
- [UI/UX report](UI%20UX%20ResQCity.md) and [M3–M5 implementation notes](m3%20to%20m5%20implementation.md)
  supplied as planning references; these contain useful flows but are not
  authority for unsupported branding or completed runtime behavior.
- Supplied visual references `image-1.png` (citizen flow) and `image-2.png`
  (command-center map) are pinned composition and atmosphere references.
- Existing M0 app shells, verified M2 Oracle packages/views, public-data
  manifest, synthetic fixture seeds, and M2 ERD/report provide the evidence
  that future implementation must reconcile.

## Source-of-Truth and Change Boundaries

The frozen concept governs product scope; `state.md` governs the current
verified lifecycle; the M2 schema, packages, views, tests, and data manifest
govern persistence and evidence. `PRODUCT.md` records durable product truth.
The supplied UX notes and mockups guide direction but cannot create factual
claims. A future `DESIGN.md` must describe the implemented world after the
finish review; it is intentionally not created by this planning packet.

Any persistence or relationship change must first pass the M1/M2 ERD closure
check. If no DDL/schema relationship changes, record that evidence and do not
fabricate an ERD update. If a real schema delta is required, stop the current
slice, update the relevant ERD and contracts, and obtain a bounded follow-up
packet.
