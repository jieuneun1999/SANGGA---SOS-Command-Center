# SANGGA Citizen V4 — Mobile UI/UX revamp (design proposal)

**Status:** owner-preferred visual direction, 2026-11-01 (Asia/Manila). **Design only.** No mobile, API, Oracle or test source was changed. The 2026-10-26 M01–M07 development checkpoint and the canonical `state.md` lifecycle (`M6_M8_ACTIVE_WIP_VALIDATION`) are unchanged. This document doesn't accept implementation, accessibility or release readiness.

**Base inspected:** `codex/m6-m8-functional-e2e` at `67e538ae9dbbc3371dcb4c3e3449e7b449e3a7f9` ("docs(mobile): add complete M01-M07 screenshot gallery"). The branch hadn't advanced when this was committed.

**Design canvas:** the interactive canvas lives in the owner's private Claude Design artifact. Its source files are mirrored in [`canvas/`](canvas/) (see [Canvas source](#canvas-source)).

## What this is

V4 evolves the current Blackened Navy M01–M07 build. It doesn't replace it. It keeps the three roots (SOS · Progress · Reports), the seven frozen surfaces, the offline-first queue, the category-to-API mapping, and the status truth rule. Later stages stay "Awaiting confirmation" until an authorized backend contract exists. It does three things:

- It brings the approved SANGGA V3 Guardian Core identity into Citizen Mobile (SANGGA / CITIZEN, *Kasangga sa oras ng saklolo.*).
- It raises the visual quality: translucent graphite panels over the unchanged `RC_ATMOSPHERE` blurred navy blend, a crafted SOS core, and refined category colours.
- It fixes hierarchy, density and state-language issues found in the audit.

It also proposes two new, optional surfaces: a branded **Welcome** and a **Sign-in concept**. Neither is a tab or a gate. The sign-in frame is explicitly not connected to any authentication service.

## Renders

These are synthetic design renders at 393×852 unless noted. They were produced by a local preview renderer that approximates the canvas runtime. They are **not** app captures and not native or device evidence.

| Welcome | Sign-in (concept) | M01 SOS Home | M02 Category |
|---|---|---|---|
| <img src="renders/a-welcome.webp" width="200" alt="Welcome"> | <img src="renders/b-signin-concept.webp" width="200" alt="Sign-in concept"> | <img src="renders/m01-sos-home.webp" width="200" alt="M01"> | <img src="renders/m02-category.webp" width="200" alt="M02"> |

| M03 Location & details | M04 Review | M05 Sent | M06 Saved reports | M07 Status |
|---|---|---|---|---|
| <img src="renders/m03-location-details.webp" width="170" alt="M03"> | <img src="renders/m04-review.webp" width="170" alt="M04"> | <img src="renders/m05-sent.webp" width="170" alt="M05"> | <img src="renders/m06-saved-reports.webp" width="170" alt="M06"> | <img src="renders/m07-status-verified.webp" width="170" alt="M07"> |

The M05 transport states are saving, offline-queued, sending, retry available, retry error and sent: `renders/m05-*.webp`. Other states:

- M01 offline: `m01-offline`
- M03 keyboard and validation error: `m03-keyboard`, `m03-validation-error`
- M04 offline: `m04-review-offline`
- M06 empty: `m06-empty`
- M07 received only: `m07-status-received`
- M01 at 360×740 and 411×891: `m01-360x740`, `m01-411x891`

The keyboard band in `m03-keyboard` is illustrative.

## Audit summary (current build)

Sources:

- [MOBILE_UI_REFERENCE.md](../MOBILE_UI_REFERENCE.md) captures: m01, m02, m04 and m06 (Android, 2026-10-26, redacted) and m03, m05 and m07 (web, 2026-10-29, synthetic).
- `apps/mobile/App.tsx`
- `theme/resqcity-theme.ts`
- `category-options.ts`
- `screen-copy.ts`
- `sos/types.ts` and `sos/validation.ts`
- The brand SVGs and their `SOURCE.md`

| Screen | Main finding | V4 change | Kept |
|---|---|---|---|
| Cross-screen | ResQCity text and a red medical-cross shield still brand Mobile. Red is used for SOS, the active tab and category selection. Title patterns are inconsistent. | SANGGA CITIZEN lockup. Red only for SOS and Send. One title per screen, with step eyebrows. | Three tabs, offline-first copy |
| M01 | Two large status cards repeat labels. The bell icon opens Saved reports. Nothing says tapping SOS doesn't send immediately. | A crafted SOS core (crimson dome, graphite housing, blue-to-white brand rim). "Need help right now?" One readiness panel (GPS · Network · Queue) with Quiet built in. A reports icon with a waiting dot. | Circular red SOS, size, Quiet mode |
| M02 | Red selected border. Saturated rainbow glyphs. "Hazard / Utility" and "Utility Outage" are ambiguous by label. | Refined category colours on tinted icon discs. Neutral translucent tiles. Blue selection. The source descriptions are shown. | 8 labels, order, apiType mapping, tap-to-advance |
| M03 | Header title plus a two-line H1. The emergency type looks like a disabled input. A card nested inside a card. | One title, an emergency row with Change, a flattened location panel, and a sticky Continue. | Demo-location disclosure, Update, counter, 250-character counter, validation |
| M04 | Seven equal-weight rows. Duplicated crosshair icon. Edit is as large as Send. | Summary panel (emergency + people first). An online/offline implication line. Send SOS 58 dp first, Edit second. | Single review step, all payload fields |
| M05 | "Report progress" appears three times. "Retry: Manual" is jargon. | The **cloud + rings hero is kept**, now tinted by state with a badge and still unless sending. A plain headline. This device / Connection / Operations rows. Only valid actions. | Transport semantics, auto-retry on reconnect, retry count |
| M06 | The full reference dominates each row. The support sentence repeats. A floating Return home link. | Register rows with dot-and-text tags and a truncated reference. Inline Retry. Retry all only when more than one report can be retried. | Local-only scope, open behaviour |
| M07 | Details fall below the fold. Uppercase AWAITING competes with stage names. Speculative "unit" sub-copy. | A status header with the last-check time. Dot timeline: confirmed solid, awaiting dashed with "Awaiting confirmation". | Six stages, status truth, ResultScreen reuse |

## Design tokens (proposal)

| Role | Value |
|---|---|
| Canvas + atmosphere | `#07090D` + existing `RC_ATMOSPHERE`, unchanged |
| Translucent panel | `linear-gradient(rgba(20,29,40,.55), rgba(11,16,23,.55))`, 1 px `rgba(255,255,255,.07)`, inset top highlight, blur 18 (expo-blur) |
| Primary action | `#2367C6 → #1A55A8` gradient, white text, radius 14, 54 dp |
| Emergency action | `#D7303D → #B51B29` gradient, white text, radius 14, 56–58 dp |
| SOS core | 188 dp (168 dp below 380 dp width) crimson radial dome, 220 dp graphite housing, blue→cool-white conic rim |
| Text | `#F5F7FB` / `#B6C1D0` / `#8594A7` |
| State | sent/confirmed `#55B896` · waiting/offline `#D9A34A` · failed `#FF6A72` · in progress `#5AA9FF`. Shown as dot + text. |
| Category accents | Medical `#FF4D5E` · Fire `#FF7A45` · Police `#3DA5FF` · Traffic `#F6B240` · Disaster `#2CCBCD` · Hazard `#9B7BFF` · Outage `#36C2EA` · Other `#A9B8C8`. Each sits on a 10% tint disc with a 32% ring. |
| Type | System stack (Inter used in the mock). Title 28/34 semibold, −0.02em. Body 15/22. Meta 13/18. Eyebrow 11/14, tracked 0.16em. |
| Icons | Single line set (Lucide-style) at 1.7 stroke |
| Touch | 44 dp minimum, 48 dp+ for primary rows and buttons |

## Implementation handoff (if approved)

1. **Theme.** Add the V4 tokens to `resqcity-theme.ts`, alias the old `RC_*` exports, and keep `RC_ATMOSPHERE` unchanged.
2. **Brand components.** Add `SanggaMark` and `SanggaWordmark` (react-native-svg) from `apps/command-center/public/brand`. Replace `BrandShield`. Set `screen-copy` `appName` to SANGGA with the CITIZEN descriptor.
3. **`MobileSurface`.** Make it a translucent panel using expo-blur, with an opaque `#0E151E` fallback for low-end Android.
4. **`SosCore` (M01).** A Pressable with the radial fill, sheen and housing. Keep its accessible label.
5. **M01 header and status.** Turn `HomeStatusPanel` into the readiness panel, with the Quiet switch row inside it. The header icon opens Saved reports and shows an amber waiting dot.
6. **`BottomNav`.** Make it translucent. The active tab is white with a blue dot, and Reports shows an amber waiting dot. Keep it hidden on M02–M04.
7. **Category icons.** Use a line-icon set with the refined accents. API values are unchanged.
8. **M02–M04 headers.** Back button, a "STEP n OF 3" eyebrow and a segmented bar, with one 28/34 title in the body.
9. **M03.** Emergency row with Change, flattened location panel, sticky Continue inside `KeyboardAvoidingView`. Validation is unchanged.
10. **M04.** Summary panel and network line. Send SOS 58 dp first, then Edit report.
11. **M05.** Keep the cloud and rings, add state tint and a badge, and animate only while `isSubmitting` (respect reduced motion). Rows from `getTransmissionPresentation`. Copy changes only.
12. **M06.** Dot-and-text tags, a truncated reference, inline Retry, the existing Retry all rule, and no bottom Return home link.
13. **M07.** Status header, dot timeline and eyebrow details. Remove the speculative sub-copy.
14. **Welcome (if approved).** A pre-M01 surface, not a tab. Motion of 700 ms or less, skipped with reduced motion.
15. **Tests to update:** `mobile-flow-presentation`, `screen-copy`, `status-announcements`.

## Open product decisions

- Whether an optional citizen login should ever be implemented. The concept frame is not connected, and has no OTP, biometrics or recovery.
- Whether Welcome shows on every launch or only the first. The recommendation is first launch and after major updates only.
- Dispatched, En Route, On Scene and Resolved need a new authorized citizen-facing backend contract. Until then they stay "Awaiting confirmation".
- New capabilities and dependencies: the Welcome and sign-in screens, expo-blur, a line-icon set, and SANGGA SVG components.
- The SANGGA vectors are the documented reconstruction (see `apps/command-center/public/brand/SOURCE.md`). Swap them for the owner-supplied V3 artwork before shipping.
- Whether to keep tap-to-advance on M02 (fastest) or add an explicit Continue.

## Canvas source

`canvas/` mirrors the Claude Design canvas files.

- **Index:** `canvas.json` holds the layout and board list.
- **Shared component:** `Phone.dc.html` contains all nine screens and the simulated flow logic.
- **Interactive prototype:** `Main.dc.html` holds the review controls (scenario, network, viewport, failure toggle).
- **State boards:** `Gallery.dc.html`, `TransportStates.dc.html`, `StateCoverage.dc.html` and `Responsive.dc.html`.
- **Comparison:** `BeforeAfter.dc.html` is the before/after board.
- **Documentation boards:** `Audit.dc.html`, `Tokens.dc.html` and `Handoff.dc.html`.

These files use the Design canvas runtime (`support.js`) and canvas-hosted `/_blob/` assets: the two SANGGA SVGs and the seven before captures, which are copies of committed repo images. They render inside that canvas, not as standalone pages. The prototype is a design simulation with synthetic data. It has no live API, Oracle, account or emergency-service connection.
