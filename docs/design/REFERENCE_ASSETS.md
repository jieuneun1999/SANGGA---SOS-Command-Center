# ResQCity — Approved Visual Reference Manifest

**Purpose:** avoid confusing conceptual image generations, historical screenshot baselines, and actual running-app screenshots.

## Current owner-selected reference intentions (2026-10-26)

| Role | Intended archived filename | Source / visual meaning | Truth status |
|---|---|---|---|
| A — blackened-graphite visual language | `docs/design/references/blackened-navy-direction-board.png` | Owner-preferred near-black / graphite ResQCity brand board, shown in the design conversation | **Image not yet committed**. Its extra navigation, city/record examples, and ETA are not product authority. |
| B — Citizen Mobile primary visual anchor | `docs/design/references/citizen-mobile-blackened-v1.png` | Latest five-phone approved near-black board: centered circular red SOS, minimal cool-blue atmosphere (not a saturated blue wash), darker ordinary CTA, cohesive category/details/offline/status screens | **Exact supplied image archived in this branch**. SHA-256 `23a993b34fb2f35eec10fe78cc0c54ada9869ce43c9ad980b8b9da6414cf736b`. Supplied locally by the owner on 2026-10-26 from `C:/Users/Papa/Downloads/ResQCity Emergency Response UI Showcase.png`. Concept only; not runtime proof. |
| C — Command Center composition anchor | `docs/design/references/command-center-map-first-anchor.png` | Approved queue/map/inspector structure and map-first density, refined through the new blackened material language | **Exact matching final image not yet committed.** Old screenshots are structural context only, not proof of Blackened Navy implementation. |

**Next asset action:** use the original image files from the owner's design-generation conversation and commit the exact selected PNGs under `docs/design/references/`. Do not recreate a fake “approved screenshot,” replace it with a runtime screenshot, or claim an absent file exists. After this, update the table with actual paths, source dates, and hashes.

## What is authoritative meanwhile?

1. [Frozen screen contract](./ResQCity_Frozen_Screen_Structure_v1.md) / [CSV](./ResQCity_Frozen_Screen_Map_v1.csv) for layout ownership, screens, content, navigation.
2. [Blackened Navy Visual Direction v1](./ResQCity_Blackened_Navy_Visual_Direction_v1.md) for color character, density, SOS treatment and allowed visual interpretation.
3. The owner's referenced source images for rendered appearance **only** (currently in conversation, not portable Git assets).
4. Source/runtime screenshots and Playwright baselines only for **implemented state and regression history**, not for a newer visual acceptance claim.

## Quick provenance labels

- **APPROVED VISUAL DIRECTION** — aesthetic only.
- **TARGET SCREEN REFERENCE** — planned visual surface, may need feature corrections.
- **CURRENT WORKING PROTOTYPE** — actual app render.
- **HISTORICAL VALIDATION** — past test/capture, no claim of current acceptance.

Keep these labels in prompts, design reports, presentations, and implementation handoffs.

## M01 reference ingestion, 2026-10-26

The archived Citizen Mobile PNG is a byte-identical copy of the owner attachment, 1672 by 941 pixels. Only the first phone is the M01 visual anchor. No image regeneration was used. The remaining missing boards retain their missing status. A crop, when present, is a derived comparison aid and never substitutes for the exact full reference. Fictional content and press-and-hold are excluded by the product contract.

The derived `citizen-mobile-blackened-m01-crop.png` is the exact first-phone rectangle `(12, 59, 343, 785)` from the full board. It is 331 by 726 pixels, with no regeneration or recoloring. The original full-board SHA-256 above remains the provenance authority.

## M03 implementation map asset, 2026-10-26

`apps/mobile/src/theme/assets/quezon-city-location-preview.png` is a deterministic geographic rendering of the public demo area from OpenFreeMap/OpenMapTiles/OpenStreetMap data. It is an implementation asset, not a competing approved reference or an application screenshot. The owner requested the master reference's map appearance while retaining truthful location state. Source tile URLs/hashes, attribution, rendering helpers and coverage limits are in [M03 map evidence](../evidence/uxp02-1/m03-map/README.md). No actual device location was sent to the tile provider. The master five-phone reference remains the visual authority.
