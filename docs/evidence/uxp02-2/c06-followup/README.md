# C06 follow-up — hospital map references and SANGGA Command Center

2026-10-28 Asia/Manila. Branch `codex/uxp02-2-command-center-blackened`, starting/current Git HEAD `ac1a3f829616b6c6f802ba054214f4766c1c7900`. All work remains local/uncommitted; earlier C01–C06 work is preserved. Canonical lifecycle remains `M6_M8_ACTIVE_WIP_VALIDATION`. Owner review is separate from engineering verification.

## Changes

The missing hospital pins were a reference-data gap: the original official guide/seed intentionally supplied no coordinates, and fresh API/Oracle reads confirmed 11 null points. `lib/hospital-map-references.json` now records eleven individually reviewed published campus points. Eight are direct Wikidata P625 values (entity revisions pinned); three are explicitly labeled OpenStreetMap via Mapcarta. The official city hospital directory verifies identity/address. This is published map-reference geography, not surveyed entrances, ambulance routing, bed availability or medical advice.

The existing snapshot normalizer supplies a reference only when code and normalized hospital name match and valid recorded geometry is absent. Valid Oracle coordinates take priority; exact synchronized points retain their source link. C01 and C06 share the same normalized data. Hospital pins, register, inspector and camera selection remain synchronized; evacuation centers retain their independent category and existing data. No runtime geocoding request, guessed point, new dependency or second map implementation is introduced.

The owner explicitly selected app references first and then asked to update Oracle. After the source-labeled application render passed its checks, `apply-hospital-locations.sql` updated the eleven previously null local hospital coordinates, WGS84 point geometry and update timestamps only. Code/name/null guards prevent unrelated replacement, one transaction rolls back on any mismatch, and reruns preserve matching values. No insert/reseed, schema, authentication, status, SOS, incident or dispatch change. `oracle-before.txt`, `oracle-after.txt` and `oracle-api-readback.json` record actual public reference readback. All 11 API values exactly match the same six-decimal app reference. `rollback-hospital-locations-NOT-RUN.sql` preserves an exact guarded recovery path including prior timestamps; it was not executed.

The visible identity is now **SANGGA / COMMAND / CENTER** in the login, header and browser title/copy. One shared vector presenter and one shared WAAPI sequence implement: icon-only center entrance → move icon to the left of the centered lockup → fade in wordmark → settle whole identity into existing login/header bounds. Introduction completes in roughly three seconds, replays on document reload, and retains existing skip, interruption, focus, narrow-screen and reduced-motion behavior. Workspace transitions and the frozen background remain unchanged. Original vector reconstruction provenance is retained in `public/brand/SOURCE.md`.

## Verification receipts

- `unit-tests.txt`: 124 tests pass across 21 files; focused reference/state/copy checks also passed 14/14 before full regression.
- `build-final.txt`: successful final production build, complete program TypeScript check; build ID `To7Vqqf7fZqazHOqkBZHy`.
- `lint.txt`: affected TS/TSX lint receipt when complete.
- `browser-results.json`: initial 9 pass / 1 failure. Failure was an incorrect driver expectation that React's boolean data attribute would be an empty string; corrected to the actual `true` value. No runtime auth defect or weakened threshold.
- `browser-final.json`: final rendered/reduced-motion/map/navigation confirmation, status recorded on completion below.
- `rendered/`: initial actual browser captures, including public facility-only snapshot with synthetic authentication and controlled animation frames.
- `rendered-final/`: final captures after source-link contrast polish and matching Oracle enrichment. Fixture cases are synthetic; hospital follow-up capture uses the actual read-only public facility fields and an isolated synthetic operator session. These are actual Edge renders, not native device evidence or generated mockups.
- `baseline-source.json`, `exercised-source.json`, `source-delta.json`: source identity and bounded change inventory; 104 preceding inputs unchanged, 23 modified/new source/test/artwork/provenance inputs, no deleted source files.
- `design-qa.md`: single-context critique/polish, explicitly DEGRADED rather than independent review.

Optional additional Oracle `SDO_GEOM.VALIDATE_GEOMETRY_WITH_CONTEXT` diagnostic was blocked by existing `ORA-06598` privilege inheritance under OS-authenticated SYS. No privilege changes were made. Required scalar/SRID/point-X/Y checks in the guarded update and independent committed readback passed; do not describe the optional helper as passed.

## Remaining limits and boundaries

Published campus points can differ from entrance/building centroids. Direct OSM/Overpass was unavailable (406/429/timeout); the three secondary-publication values are labeled honestly. Two upstream hospital names still have replacement characters, deliberately preserved. Broader operational availability and human accessibility acceptance remain open. Current logo remains a disclosed reconstruction, not original production artwork. No Citizen Mobile, API code/contracts, dependency/lockfile, C07, M9, commit, push, merge, release or deployment work. Only the explicitly authorized local public-hospital coordinate DML occurred.

## Final observed result

**DEMO_READY for owner review.** `verification.json` reconciles actual receipts: 124/124 unit tests, affected lint, final production build/TypeScript and 22/22 final Edge browser checks pass. All failed initial cases were corrected and specifically reverified. The final run covers C01 map pan/loading/anchoring and shared overlays, both C06 categories at four widths, selection/search/refresh/capacity/loading/error/failure states, the public hospital reference overlay after Oracle synchronization, settled login, icon-first assembly, skip/interruption, auth/session/sign-out, document reload, workspace transitions, reduced motion and the existing atmosphere pause controls. Historical baseline and duplicate historical snapshot helpers were explicitly excluded; new public-reference verification replaces that duplicate path.

Actual final icon-only, assembled, moving, settled-login and mapped-hospital renders are indexed with hashes in `screenshots.json`. Eight C06 category/size Axe scans, two public-hospital size scans and the existing narrow login scan report zero violations; this is bounded automated evidence, not universal accessibility certification. Source hashes are unchanged since the final build/test run. `git diff --check` passes; no staged paths, commit or push. Preview remains available at http://127.0.0.1:3100/facilities.
