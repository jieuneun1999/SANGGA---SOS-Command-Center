> **Historical implementation record — M3–M5 only (2026-10-26 documentation notice).** This file's design tokens, palettes, and component descriptions are evidence of that earlier verified first slice, **not** the current visual specification. For future UI/UX decisions start at [the design authority index](docs/design/README.md), [Blackened Navy direction](docs/design/ResQCity_Blackened_Navy_Visual_Direction_v1.md), and [frozen screen map](docs/design/ResQCity_Frozen_Screen_Structure_v1.md). Keep the historical implementation findings below unchanged.

---

# ResQCity implemented design

**Status:** finish-reviewed implementation record for the bounded M3–M5 first
slice

**Lifecycle:** `M3_M5_FIRST_SLICE_READY`

**Readiness:** `ORACLE_BACKED_SOS_REALTIME_MAP_ACK_VERIFIED`

This document describes the world that is implemented and locally verified. It
is not a future mood board, a production-service claim, or a promise that all
M3, M4, or M5 ambitions are complete. The supplied A/C citizen and command
center references, [`UI UX ResQCity.md`](UI%20UX%20ResQCity.md), and
[`m3 to m5 implementation.md`](m3%20to%20m5%20implementation.md) remain
read-only direction inputs.

## Direction contract

**THESIS:** ResQCity makes a citizen's emergency state durable at the edge and
immediately legible to the operator who must act; it refuses the
category-default dashboard that hides the event behind a decorative hero,
generic cards, or a manual refresh.

**OWN-WORLD:** A trust-first dark emergency-response instrument: deep
navy/charcoal surfaces, strong readable type, semantic red/orange danger,
amber pending, green handled, and cool blue/teal utility; Material 3 Android
affordances for the citizen flow; a full-screen map, floating queue, and
compact operational readouts for the command center. Unsupported logos,
slogans, certifications, and service promises are not part of the implemented
truth.

**STORY:** A citizen chooses an emergency category, records people and
location context, and sees whether the SOS is sent, pending, or failed. The
operator sees the same committed report arrive without refreshing, selects it
to understand the details, follows the map to its coordinates, and
acknowledges it; the persisted status and marker state agree.

**FIRST VIEWPORT:** On Android/Expo, the first viewport puts one calm,
dominant SOS action in reach, with category/context controls and
GPS/connectivity/queue state visible without scrolling. On desktop web, the
first viewport is a full-screen Quezon City map with a compact status strip, a
floating alert queue, high-signal markers, and a report panel beside the map;
no generic landing-page hero precedes the working surface.

**FORM:** Pinned map-first operational form for the command center, paired with
the Option C/3 trust-first citizen flow. The map is the operator's primary
canvas; the queue, inspector, timeline, layer controls, and status readouts
support the report task without displacing it.

**FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md

## Implemented surfaces

### Citizen SOS app

The mobile surface is a real React Native/Expo app, not a desktop layout
shrunk into a phone. The portrait flow uses Android-safe insets and touch-sized
controls and presents the reference sequence as a calm, dark instrument:

- SOS home with a dominant red action, protection/location state, GPS/network/
  battery context, nearby-service counts, and saved-report access;
- emergency category selection with icon-led choices mapped to supported M2
  emergency-type codes;
- location and details with coordinates, accuracy state, people affected,
  optional bounded description, and an explicitly unavailable media affordance;
- review/transmission states that distinguish sent, pending/offline, and error
  outcomes; and
- status/history screens that retain the local record and expose retry or
  read-back state.

The local queue is written before a network attempt. The API is the only layer
that owns validation, Oracle transaction lifecycle, and the `PKG_SOS` calls.
The client never connects directly to Oracle or embeds credentials. The
interface announces important state changes and retains an actionable pending
record across transport failure.

### Command center

The desktop surface is a map-first operations instrument for large screens:

- a full-screen MapLibre Quezon City map is the dominant surface;
- the compact top strip exposes city status, active reports, available assets,
  response timing, weather-provider state, and operator context;
- the left live-operations rail supplies a scannable report queue;
- the map carries low-density SOS markers plus responder, evacuation-center,
  and hospital overlays from existing M2 read models;
- the selected-report inspector preserves map context while exposing report
  facts, timeline, acknowledgement, and explicit unavailable actions; and
- a live timeline and layer HUD support orientation at the bottom edge.

The Quezon City administrative boundary is georeferenced map geometry. It moves
and zooms with the MapLibre camera. The frame, panels, legend, controls, and
other operational chrome remain screen-fixed. Selecting a rail item or marker
uses a smooth `flyTo` to the report's stored coordinates; the existing marker
DOM is updated in place, so selection does not rebuild or pop the marker. The
fixed full-map crosshair/reticle was removed while this motion was retained.
Reduced-motion preferences replace animated movement/pulses with an explicit
static focus state and immediate camera behavior.

The map is verified at `1680x945`, `2560x1440`, and `3840x2160` without
observed viewport overflow. Browser evidence uses real MapLibre data and
Quezon City boundary geometry, not a screenshot substituted for the map.

## Visual system

The implemented web shell uses these role tokens from the command-center
stylesheet:

| Role | Value | Use |
| --- | --- | --- |
| Canvas | `#020912` | page and map surround |
| Surface | `#061522` / `#091b2a` | panels and raised operational chrome |
| Line | `#163449` / `#22516a` | quiet and emphasized boundaries |
| Text | `#edf5f7` | primary readable copy |
| Muted | `#7793a3` | secondary copy and metadata |
| Danger | `#f04e42` | active SOS/fire/error state |
| Amber | `#f5a941` | warning and pending state |
| Green | `#70df83` | handled/healthy state |
| Cyan | `#4ed8ed` | location, network, and utility |

The mobile implementation keeps the same semantic roles on a deeper phone
canvas (`#030D15`) with readable light text, red SOS emphasis, amber queue
state, green handled state, and cyan utility. Color is paired with labels,
icons, and state text rather than carrying meaning alone.

Typography is compact and high-contrast on the operator surface, with larger
touch-oriented labels and a single dominant action on the citizen surface.
Rounded cards, restrained borders, icon-led metadata, and purposeful motion
support the reference atmosphere without adding decorative hero content.

## Working state model

The first slice is an inspectable local path:

```text
React Native/Expo input
  -> durable local queue (before transmission)
  -> NestJS POST /api/sos validation
  -> Oracle PKG_SOS.CREATE_REPORT and commit
  -> post-commit Socket.IO sos.created event
  -> command-center queue, marker, and inspector
  -> NestJS acknowledgement
  -> Oracle PKG_SOS.MARK_VERIFIED
  -> sos.updated and persisted VERIFIED read-back
```

The controlled cross-app record used for the final handshake was
`SOS-5AC69A671E60C47CE063030013ACCB91` with the synthetic description
`Final cross-app Oracle handshake 2026-09-06`. It was stored and read back as
`VERIFIED` with a persisted acknowledgement. No password, token, or other
credential is part of this design record.

## Evidence

The curated finish evidence is kept under
[`docs/evidence/m3-m5/`](docs/evidence/m3-m5/):

- [Native Android SOS home](docs/evidence/m3-m5/mobile-native-home.png)
- [Native Android category flow](docs/evidence/m3-m5/mobile-native-category.png)
- [Command center at 1680x945](docs/evidence/m3-m5/command-center-1680x945.png)

The complete command, runtime, Oracle, browser, Android, and validation record
is in the [M3–M5 first-slice report](docs/milestones/m3-m5-first-slice-report.md).

## Deferred and excluded

Weather/rain radar is intentionally provider-unavailable in this slice and is
deferred to M11 weather/disaster API ingestion. Dispatch, response requests,
reporter contact, notes, media upload, and other unsupported controls remain
disabled or explicitly unavailable; they are not placeholder claims of
working behavior. M6 lifecycle UI, M7 production spatial intelligence, M8–M13
features, authentication, external providers, production n8n, deployment,
publication, activation, and production emergency-service guarantees remain
outside this design.

All local records and M2 operational fixtures are synthetic demonstration data.
They are not live public incidents, production actors, response guarantees, or
evidence of public-service coverage.
