# 2026-10-26 — Mobile Visual Acceptance + Physical E2E Integration Checkpoint

The owner approves the current M01–M07 Blackened Navy presentation and shared mobile system for this development checkpoint. The M03 implementation and truthful map coverage limits are accepted. The observed native reporting, offline recovery, Oracle delivery and Command Center acknowledgement are accepted within their recorded scope.

Canonical lifecycle remains **`M6_M8_ACTIVE_WIP_VALIDATION`**. This checkpoint does not close M6–M8, CP8, accessibility acceptance, citizen dispatch tracking or release reconciliation.

## Source and publication boundary

Repository `jieuneun1999/ResQCity`, branch `codex/uxp02-1-mobile-blackened-revamp`, starting HEAD `6f03d25031c5ce7ce8384f3db9b274cacbe20e07`. Approved M01 checkpoint `3c5c1865a8e4d0e1975ced9af1deb9af6ce865fd` stays in ancestry. The original worktree and its historical unaccepted Q4 experiment remain untouched.

Remote preflight found the mobile branch absent, predecessor branch at `0e84eddf3e633979b59c5c37e7196ad00b408044`, and `main` at `336d6791476dcc67bb61956b4b9bccd2d1020dee`. The frozen structure, screen CSV, visual direction, index and resume handoff matched the fetched canonical documentation at baseline. No application code was merged from main. Current acceptance updates are local successors to the historical documentation.

The owner explicitly authorizes exact-path commits and a normal push of this development branch only. UI consolidation, map integration, native instance types, SDK dependencies and the transport correction form one atomic source commit. Separating the native types from their matching runtime would produce an unsuitable intermediate checkpoint. Evidence and state form the second commit. No accepted history is rewritten.

Source commit: **`39c84d686641fa52a234243b0b0b2e1c2957fd01`**, `feat(mobile): consolidate blackened navy flow and Expo 58 runtime`, 18 reviewed source/test/asset paths. The evidence/state commit contains this record. Its own SHA is identified by Git history rather than anticipated here.

The [publication manifest](publication-manifest.json) records all 77 reviewed source and documentation paths, including 12 labeled redacted physical/browser captures. Raw evidence, original SDK 57 backups, dependency junctions and generated output remain local/ignored. Final remote branch readback is a separate publication result.

## Included implementation

- M01 accepted circular SOS, geometry and red material retained. Exact accepted background/material tokens are reused throughout M01–M07.
- M02 retains all eight category keys and API mappings. M03 retains GPS updates, coordinate-driven read-only map, people control and 250-character input. M04 retains real payload review and Edit/Send ownership.
- M05 has truthful cloud/transmission, queue, connection and retry states. M06 has concise saved history and valid retry affordances. M07 uses matching server identity for Received/Verified and keeps future stages awaiting.
- Shared `MobilePrimitives.tsx`, `ResQCityScreenBackground.tsx` and existing theme owners consolidate buttons, surfaces, status tags and materials. SOS, Progress and Reports remain the three root tabs. The cloud is transmission content; the Progress tab remains a clock.
- Expo **58.0.19**, React Native **0.88.0**, React **19.3.0** align with the tested Expo Go **58.0.5**. Only the mobile lockfile importer changes. API and Command Center importers remain byte-equivalent after normalized section extraction.
- A **15-second** deadline bounds SOS fetch and response consumption, preserves retryable `NETWORK` handling and clears timers. Payload, client identity, queue and backend contracts are unchanged.

## Fresh non-destructive checks

[Initial validation](validation-results.json), [final targeted follow-up](followup-results.json) and [source audit](source-audit.json) record commands, timestamps and results. These checks do not submit SOS reports or write to Oracle.

| Gate | Observed result |
|---|---|
| Mobile TypeScript | PASS |
| Complete mobile ESLint | PASS, initially two import-order warnings in the new transport test |
| Final changed-test ESLint with `--max-warnings 0` | PASS after import-order correction |
| Mobile Vitest, including navigation, form, queue, history, motion, map and presentation | PASS, **81 tests in 12 files**, rerun after the test import correction |
| Android export | PASS, SDK 58 bundle; export is not a new device test |
| Web export | PASS; export is not fresh interactive browser acceptance |
| Existing contrast checker | PASS, unchanged 4.5:1 floor; lowest checked emergency pressed state 4.795:1 |
| Accepted M01–M04/material/atmosphere preservation | PASS with unchanged approved hashes |
| M03 source/test/geographic asset hashes | PASS, all four unchanged |
| SDK type alignment / emitted App JavaScript | PASS against preserved pre-upgrade App hash |
| Lockfile importer scope | PASS, mobile only; API and Command Center importers unchanged |
| API, Oracle, Command Center, n8n and frozen master source scope | PASS, no changes against starting HEAD |
| Whitespace and publication/privacy audit | Recorded in source/publication audit receipts |

The old preservation checker first failed on SDK 58's `ScrollViewInstance` and `ViewInstance` type names. Its correction normalizes only those two `useRef` type arguments, preserving the original function hashes. Independently, emitted App JavaScript matches the pre-upgrade App. No screenshot baseline, visual tolerance or contrast threshold was weakened.

Reproduce with the installed dependencies: `node docs/evidence/uxp02-1/checkpoint-2026-10-26/validate.cjs`, then `node docs/evidence/uxp02-1/checkpoint-2026-10-26/audit-source.cjs`. Exports use one worker, a process-only memory bound and a localhost build-check endpoint. No temporary LAN address is committed. [Consolidation preservation check](../consolidation/check-preservation.cjs) also remains directly runnable. Node compile cache was disabled for these processes after local startup stalls; no global setting changed.

## Historical physical evidence and remaining limits

[Physical integration and redacted captures](../physical-integration/README.md) distinguish actual phone screenshots, selected raw-receipt derivatives and synthetic SSR references. No new native test, operator action, SOS or database write was performed for publication.

Report **644** survived native outage/restart, automatically delivered on reconnect, remained one Oracle row under repeated replay, appeared as one Command Center item/marker, was acknowledged by an authenticated test operator, and read back VERIFIED on the phone. The original detailed private evidence stays local. Published derivatives disclose masks and preserve provenance hashes.

Open gates remain explicit:

- Dispatched, En Route, On Scene and Resolved await authoritative committed operational information.
- Two `sos.created` notifications for the same identity require investigation. Exactly-once emission is not established despite one stored/displayed record. Independent `sos.updated` event capture was not completed.
- Broader TalkBack, large text, devices/keyboards and accessibility acceptance remain open. Q4 passed on the tested Vivo/keyboard only.
- Physical in-coverage map imagery was not established. The tested location correctly showed unavailable coverage.
- Multi-report Retry All has automated rather than physical multi-report evidence. Fresh-session offline persistence of VERIFIED remains unestablished.
- Historical report 641's origin is unproven. M6–M8 final validation and release reconciliation remain outstanding.

## Next planned phase, not started

**UXP-02.2 — Blackened Navy Command Center Visual Convergence**, proposed future branch `codex/uxp02-2-command-center-blackened`, starts from this verified published checkpoint after a separate owner instruction. No future branch is created here.

Planned scope is the current desktop baseline, C01–C07 ownership audit, real MapLibre preservation, professional reference generation/approval, global shell, Live Operations, Overview and remaining workspaces. Preserve verified operational behavior and human-authorized actions, then resume M6–M8 stabilization. No M9 expansion or rebranding. SANGGA and TANGLAW remain postponed exploratory options.
