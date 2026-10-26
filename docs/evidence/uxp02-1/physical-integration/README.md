# Physical Android integration — accepted development checkpoint

**2026-10-26 — Mobile Visual Acceptance + Physical E2E Integration Checkpoint**

The owner accepts M01–M07's current Blackened Navy presentation, the shared mobile system, truthful M03 map limitations, and the observed native reporting-to-acknowledgement flow for this development checkpoint. Canonical state remains `M6_M8_ACTIVE_WIP_VALIDATION`. This is not production approval, accessibility certification or acceptance of the future dispatch lifecycle.

## Provenance and privacy

These are historical observations from the physical test on 2026-10-26, **not tests rerun during publication**. [Fresh checkpoint validation](../checkpoint-2026-10-26/README.md) is separate. Raw screenshots, UI dumps, GPS payloads, sessions and the original detailed README remain local and excluded from Git.

Published PNGs are labeled redacted copies of actual captures. Original pixels and scale are preserved except opaque masks and an appended disclosure. No screenshot was regenerated. Personal geography is masked throughout the Command Center map, as well as coordinate text and operator identity. [Redaction manifest](published/redaction-manifest.json) records original/published hashes, dimensions and masks; [mechanical script](published/redact-captures.ps1) records the transformation. Public demo-area coordinates in map source are unrelated to the phone's personal location.

The [curated runtime receipt](published/historical-runtime.json) selects verified fields and hashes raw originals. Precise GPS, network identifiers, raw client identity, operator identity and runtime handles are omitted. Client identity is represented by SHA-256. Curated derivatives are explicitly distinguished from untouched originals.

## Observed flow

- Vivo V2109, Expo Go **58.0.5**; project Expo **58.0.19**, React Native **0.88.0**, React **19.3.0**. The owner scanned the LAN QR. No phone uninstall or storage clear occurred.
- One explicitly authorized synthetic OTHER report, one person, contained: `LOCAL TEST SYNTHETIC. Physical Android integration validation only. Do not dispatch.`
- With API stopped and Metro available, the native queued report survived a cold Expo Go restart and normal reload. Oracle showed zero matching rows during the outage. This is actual native store/restart evidence, not web localStorage or mocks. Expo Go was not debuggable with `run-as`; no private SQLite file was extracted.
- True phone offline state disabled manual retry and retained history. Restoring API and Wi-Fi automatically delivered the same client identity.
- Oracle report **644**, reference **SOS-5EBEF1C7FE86201FE063020013ACD3C0**, was returned again by two concurrent identical replays. Snapshot count stayed 35, with one matching client row.
- The actual Command Center showed one matching queue item and geographic marker. An existing authorized test operator signed in and acknowledged only 644. The phone independently read back **VERIFIED** for the same identity.
- Oracle confirmed one client row, one CREATE_REPORT audit, one MARK_VERIFIED audit and zero incident links. No Incident, Dispatch, allocation or external emergency action was created.
- A real API restart closed the browser socket; reconnect fetched a fresh snapshot HTTP 200 without reload and retained one marker. Offline emulation alone did not close the existing socket and is not counted as proof. See [historical reconnect](published/historical-browser-reconnect.json).

The outage exposed unbounded HTTP waiting. Transport now aborts stalled fetch/response consumption at **15 seconds**, clears the timer and preserves retryable `NETWORK` classification. Two regressions failed before correction; three focused tests and the historical complete 81-test suite passed afterward. Actual native retry returned to an actionable queued state and advanced its count before successful reconnect.

## Actual physical captures — redacted copies

| Surface/state | Capture |
|---|---|
| M01 Home | [Home](published/m01-home-redacted.png) |
| M02 eight categories | [Category](published/m02-category-redacted.png) |
| M03 250 characters, open keyboard, Continue | [Details](published/m03-keyboard-redacted.png) |
| M04 actual synthetic payload | [Review](published/m04-review-redacted.png) |
| M05 restart-persisted queue / offline / sent | [Queued](published/m05-queued-redacted.png), [Offline](published/m05-offline-redacted.png), [Sent](published/m05-sent-redacted.png) |
| M06 empty / pending / persisted sent | [Empty](published/m06-empty-redacted.png), [Pending](published/m06-pending-redacted.png), [Sent](published/m06-sent-redacted.png) |
| M07 confirmed status | [Verified](published/m07-verified-redacted.png) |
| Command Center acknowledgement | [Verified; personal map masked](published/command-center-verified-redacted.png) |

[Historical acceptance matrix](published/historical-acceptance-matrix.json) separates PASS and NOT RUN. [Historical validation](published/historical-validation.json) preserves its dated results.

## Open limitations

- Dispatched, En Route, On Scene and Resolved remain **awaiting** until authoritative committed operational data supports them. No complete citizen dispatch lifecycle is accepted.
- Two `sos.created` notifications were observed for 644 during concurrent replay/reconnection. Storage and actual display stayed deduplicated. **Exactly-once realtime emission is not established**; investigate in operational reliability work. Independent `sos.updated` capture is NOT RUN because the finite observer ended before acknowledgement.
- Broader TalkBack, large text, additional Android devices/keyboards and accessibility acceptance remain open. Q4 passed only on the exercised Vivo/keyboard, including 250 characters.
- Physical GPS was outside bundled demo-map coverage. Truthful unavailable presentation passed; physical in-coverage imagery remains unestablished. All four map source/asset hashes are preserved.
- Multi-report Retry All has automated, not physical multi-report, evidence. Deliberate nonretryable native server errors were not generated.
- Offline persistence of server VERIFIED after a fresh session is not established; durable local payload/receipt persistence is a separate observed fact.
- Historical report **641** predates the controlled test; origin remains unproven. It was excluded and not acknowledged or edited.
- M6–M8 final validation/release reconciliation and CP8 remain outstanding. M9 has not started. Command Center visual convergence is a separate future phase.

No new SOS, Oracle write, acknowledgement or phone operation was performed for this Git checkpoint. Existing services remain preserved. Mobile runtime corrections changed no API, Oracle, Command Center, authentication or schema implementation.
