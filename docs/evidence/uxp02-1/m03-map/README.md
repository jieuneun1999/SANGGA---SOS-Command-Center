# M03 location-map visual integration

**Historical map implementation record.** Current owner acceptance and physical findings are in the [2026-10-26 checkpoint](../checkpoint-2026-10-26/README.md). The map implementation and truthful limitations are accepted; physical in-coverage rendering remains unestablished. The raw historical source/validation receipts stay local. Map hashes and current checks are published separately. The status descriptions below retain their original task scope/date.

Baseline: `6f03d25031c5ce7ce8384f3db9b274cacbe20e07` on `codex/uxp02-1-mobile-blackened-revamp`. This is an owner-requested, uncommitted M03-only addition after the Phase 2 checkpoint. The owner explicitly selected the master five-phone reference's dark map composition. No new identity, dependency or screen redesign.

## What is implemented

- `LocationMapPreview.tsx` adds a clipped dark geographic preview, centered blue position marker and restrained two-layer halo to the existing location panel. It is read-only, with no fake map adjustment or address.
- `location-map.ts` projects the actual location state in Web Mercator against a bundled 1024 × 1024 map centered at the existing public demo coordinate, 14.676 / 121.0437. The map image shifts for nearby coordinates while the marker stays centered. Coordinates outside complete snapshot coverage show an unavailable state; an unrelated map is never substituted.
- The demo badge and original GPS/demo warning, coordinate values, Update callback and accuracy text stay truthful. The halo is explicitly a position highlight, not GPS uncertainty measurement. An image-error state preserves the form.
- The asset uses actual OpenFreeMap/OpenMapTiles/OpenStreetMap streets/buildings, not generated or invented roads. Runtime has no tile request, geocoder, device-location disclosure, browser dependency or map SDK. It works offline for its limited cached area.
- M03 keeps the current fixed Continue footer. Compact spacing and a three-line input make room for the 88 dp map; taller screens use 136 dp. The 250-character limit and scrolling fallback remain. **The new no-scroll fit is not yet visually verified.**

## Geographic asset provenance

The map renderer applies the reference's navy palette to real geographic geometry. Nine tiles were fetched sequentially from the public demo area using the existing installed vector-tile decoder. This is deterministic geographic rasterization, not AI-generated artwork or a captured product screenshot. The [provider's guide](https://openfreemap.org/quick_start/) and [attribution instructions](https://github.com/hyperknot/openfreemap) were consulted. The app displays OpenMapTiles/OpenStreetMap attribution.

Sources and hashes: [map-provenance.json](map-provenance.json). Reproducible helpers: `fetch-map.mjs` and `render-map.py`, run from the repo root with existing Node dependencies and the bundled Pillow runtime. Raw working geometry remains in ignored `tmp/m03-map/`; no large tile collection or package install was added. The final indexed PNG is approximately 684 KB.

![Bundled geographic basemap only, not an application screenshot](../../../../apps/mobile/src/theme/assets/quezon-city-location-preview.png)

## Checks and current limits

| Check | Result |
|---|---|
| Mobile TypeScript | PASS |
| Mobile ESLint | PASS |
| Vitest | PASS, 69 tests in 10 files; eight new map projection/coverage cases |
| M03-only AST scope comparison | PASS: 42 existing functions and 269 styles unchanged; App and all other screen functions unchanged |
| Existing action contrast | PASS, 4.614:1 normal/pressed |
| Web export | PASS, 413 modules, 21 assets, bundle `index-674d2884244c9a343f029c243f456386.js` |
| Android export | PASS, 732 modules, 21 assets, bundle `index-d8d31b6a76a1d032eb046c13ea913c3c.hbc` |
| Whitespace | PASS for tracked diff; final source receipt includes new files |
| Asset visual inspection | Actual PNG opened and assessed; real roads/buildings/labels visible in a subdued navy palette |
| Fresh M03 browser render, compact fit, offline interaction | **BLOCKED**, not claimed |
| Android/native acceptance | **PENDING**, not claimed |

Browser control repeatedly reported `Local browser use is disabled in Work settings`, including after the owner changed website approvals to Always allow and after a tool-session reconnect. The owner authorized enabling access, but no supported settings toggle or native computer control is exposed. No hidden app database, trust, authentication or policy settings were changed. This is tool availability, not an automatic approval-review rejection. The app-panel open request for `http://localhost:8082/` returned queued, not observed-open success. The current Expo server runs at port 8082; see the latest source receipt for its owned session. The previous Phase 2 screenshots are historical and do not show this map addition.

Review path when browser control is available: SOS → Medical Emergency → Location & Details. Verify at 411 × 891 and 360 × 740, actual image visibility, centered marker, all location truth labels, fit without ordinary page scrolling, fixed Continue, 250-character long text, and offline availability. Exercise unavailable/image-error branches in isolated local tests before native acceptance. Do not submit a real SOS.

M01/shared background, M02, M04–M07, Command Center, API/Oracle, queue and transport remain unchanged. No commit, push, merge, deployment, real report, or global settings mutation was performed in this map pass. Outcome: implementation/static validation ready; rendered visual acceptance blocked by browser availability.
