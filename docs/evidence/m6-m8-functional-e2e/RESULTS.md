# M6–M8 functional checkpoint — CONDITIONAL

2026-10-29, Asia/Manila. Branch `codex/m6-m8-functional-e2e`, tested functional source `b59f84f27592c03bdaa34e488c8aea8c52d5c86a`, visual parent `e21701b301ab06bf83ad49fec5e34fc6459fa738`. [CHECKPOINT.md](CHECKPOINT.md) records the newly authorized commit/push scope and publication identity. Canonical lifecycle remains `M6_M8_ACTIVE_WIP_VALIDATION`. No merge, release, deployment or M9 implementation is authorized.

## What actually ran

The final run `SYN-E2E-8fc39cd3` ran from **07:32:15 to 07:33:06 PHT**. Actual current Expo web assets in an isolated Edge context called the current built Nest application on loopback port 3000. The existing Command Center production preview on 3100 used the same API and actual Socket.IO connection. Oracle was the existing healthy persistent demonstration database, with migrations 1–3 already installed. There were no mocked API responses in this driver. Browser routing served exported Mobile assets and injected specified network failures only.

The owner explicitly authorized isolated persistent writes and exact fixture cleanup. The API required a temporary test header for writes in addition to normal auth/RBAC, preventing unrelated queued clients from submitting during the test window. A new synthetic citizen/device and normal synthetic operator login were used. Existing accounts, device LAST_SEEN, credentials, schema, seed data and packages were not targets of fixture setup/cleanup.

The 15 recorded checks pass in [live-flow-receipt.json](live-flow-receipt.json) and [real-flow-confirmed.txt](receipts/real-flow-confirmed.txt):

1. Provision unique owned fixtures; authenticate through normal API and actual Command Center form. Anonymous access, citizen-role access and an invalid password are rejected.
2. Compose Other Emergency, two people and a clearly synthetic note through M01–M04. Store the browser queue row before each actual HTTP attempt.
3. Stop only the owned API, submit, reopen the browser page and inspect real M05 PENDING. The original client ID persists.
4. Restart the API. Commit the report, deliberately drop its successful HTTP response and temporarily hold replay to observe PENDING. Release that injected network outage and reload; replay reaches SENT with the original identity and one Oracle row.
5. Observe one C01 queue item and matching accessible map marker/reference/inspector coordinates. No manual refresh is needed for the observed arrival/reconciliation.
6. Use the actual C01 acknowledgement button. Oracle becomes VERIFIED and Mobile's public readback displays VERIFIED for the matching report. Four later stages remain AWAITING.
7. Submit a separate owned logical report with six simultaneous actual HTTP requests. They all return the same ID. Oracle retains one row and the socket observer receives one creation publication for that identity. The original report also has one creation notification despite replay.
8. Create an incident and link the second report through authenticated real API commands. The list/detail linkedReportIds match stored relationships. Change priority and acknowledge the incident.
9. Query actual Oracle Spatial candidates: the eligible owned team is present before assignment and absent afterward. Ten hospital and ten evacuation candidates return finite, nonnegative, distance-ordered results.
10. Create a recommendation, then explicitly approve/replay it through authenticated API commands. Recommendation reserves zero; approval and same-key replay reserve exactly three once.
11. Inspect real C03/C04 rows, C05's DEPLOYED team/zero available responders/one active dispatch, and C02's matching active response.
12. Click actual C04 Mark En Route, Mark Arrived and Mark Complete controls; read back each committed Oracle status. Reserved inventory is released. The incident remains IN_PROGRESS.
13. Reject the duplicate IN_PROGRESS command, then use actual C03 controls to resolve and close the incident separately.
14. Open real C06/Overview/History; inspect C07's terminal incident, linked reports, completed dispatch and recorded timeline.
15. Reload Mobile after linking. The public inbox no longer supplies that report; later stages remain awaiting rather than deriving dispatch/incident state from an operator token.

**Layer distinction:** incident creation/link/priority/recommendation/approval were authenticated API commands, followed by real browser readback. This run does not claim those deep-controls form submissions were all clicked. Acknowledgement, forward dispatch actions and terminal incident actions were clicked in the real UI. C06 is a read-only route/data inspection, not a facility mutation. The known demo coordinates 14.676/121.0437 are synthetic; this is not actual device GPS.

## Verified database identities and cleanup

Final report **685**, concurrent report **689**, incident **718**, dispatch **317**, owned inventory **656**, operator **418**, citizen user **419**, citizen **108**, device **488**, team **321**, responder **742**, vehicle **321**, resource **256**. The report reference is `SOS-5EEFF9F6D5051B6AE063020013AC1E9F`. These records were deliberately removed after observation; they will not appear in the current preview.

The owned API and browser/observer were closed before exact foreign-key-safe teardown. Before/after counts match for all 18 tracked tables, including 96 SOS reports, 25 incidents, 15 dispatches, 108 inventory rows and 90 audit entries. Earlier failed harness runs also record successful exact cleanup. No wildcard/prefix deletion, truncation, sequence reset, reseed or restore ran. Identity sequences naturally advance when test rows are inserted; count equality does not imply sequence rollback or constitute a full byte-for-byte database comparison.

## Current automated checks

| Check | Result | Receipt |
| --- | --- | --- |
| API unit | PASS, 163 tests / 34 files | receipts/api-unit-complete.txt |
| API HTTP contracts | PASS, 50 tests / 9 files | receipts/api-http-complete.txt |
| Mobile unit | PASS, 84 tests / 13 files | receipts/mobile-unit-complete.txt |
| Command Center unit | PASS, 132 tests / 21 files | receipts/command-center-unit-final.txt |
| Command Center selected Edge checks | PASS, 9/9, no skips/retries | receipts/command-center-browser-final.txt |
| Database source contracts | PASS, 20/20 | receipts/database-source-contracts.txt |
| Real Oracle opt-in gate | PASS, 10/10 | receipts/oracle-live-gate.txt; receipts/oracle-before-live.txt; receipts/oracle-after-live.txt |
| Oracle auth/Spatial/atomic metadata contracts | PASS | receipts/005_m6_m8_auth_contract.txt; receipts/006_m7_spatial_contract.txt; receipts/007_m8_atomic_dispatch_contract.txt |
| All three typechecks | PASS | [API](receipts/api-typecheck-final.txt), [Mobile](receipts/mobile-typecheck-final.txt), [Command Center](receipts/command-center-typecheck-final.txt) |
| All three lint checks | PASS | [API](receipts/api-lint-final.txt), [Mobile](receipts/mobile-lint-final.txt), [Command Center](receipts/command-center-lint-final.txt) |
| Nest and Next production builds | PASS | receipts/api-build-final.txt; receipts/command-center-build-final.txt |
| Android and web exports | PASS | receipts/mobile-android-export-final.txt; receipts/mobile-web-export-final.txt |
| Actual Mobile web, isolated API fixtures | PASS, zero page errors/unexpected requests | receipts/mobile-browser-final.txt |
| Actual Mobile web + real API/Oracle/C01–C07 | PASS, 15 recorded checks; zero page errors | live-flow-receipt.json; receipts/real-flow-confirmed.txt |
| Git whitespace/source boundaries/privacy | PASS; selected sensitive-text scan including exact credential, unchanged evidence copies and valid links | checkpoint-audit.json; source-manifest.json |

The Mobile bundle SHA-256 is `21c4893dc8c25c5b75758197a074ec74c66abf7154640a0cca33e8a457d46631`. All browser runs used actual exports, not generated screenshot mockups. Android export is compilation evidence, not physical execution.

Earlier API first-test/scaffold setup timeouts, an aborted low-memory run, the initial browser-context teardown timeout and every failed live-driver attempt remain local. Curated path-redacted copies of representative failures and final passes are published under receipts/. [Provenance](receipts/provenance.json) records original/published hashes and exact transformations. Driver failures included a browser loopback permission boundary, missing fixture Spatial geometry, an invalid duplicate transition, an ambiguous heading selector and automatic recovery completing before an intermediate-state assertion. The final driver controls that network window instead of weakening a timeout or suppressing recovery. No earlier failure is counted as a pass, and no application/Oracle test is rerun for publication.

## Defects, scope and review

| ID | Severity | Corrected root cause | Current proof |
| --- | --- | --- | --- |
| F01 | P1 | Concurrent idempotent SOS callers both claimed new creation; use existing same-transaction audit correlation ownership | Failing-before unit; commit-failure suppression; real six-request replay/one observed publication |
| F02 | P1 | Delayed RECEIVED event replaced VERIFIED | Failing-before/fixed reducer tests; full CC regression |
| F03 | P1 | Ambiguous successful receipt permanently blocked retry | Real transport/coordinator/store regressions; actual lost-after-commit replay |
| F04 | P1 | Report/incident association guessed editable text | Stored IDs in API/client; Oracle readback; real two-report link; browser renamed-title test |
| F05 | P2 | Shared snapshot excluded assigned/deployed assets | Unfiltered authenticated register; eligibility remains restricted; real deployed readback; browser assigned responder/vehicle regression |
| F06 | P2 | Reopening the same report cleared its confirmed readback | Actual failing-before/fixed compiled web test; different-report identity guard |

Production scope: API SOS repository and incident list/detail types/readback; Command Center client/reducer/link helpers and responder note; Mobile transport classification and three navigation resets. Related regression tests/fixtures and existing state/ExecPlan/report indexes are updated. No dependency/lockfile, SQL/schema/package, map asset, authentication implementation, approved layout or frozen master change. source-manifest.json separately binds the 22 original tested source hashes and the reviewed publication files. Documentation changes do not represent a new product test run.

Specification review: **CONDITIONAL**. The authorized bounded functional corrections and web scenario pass; full packet/milestone closure cannot be asserted. Engineering-quality review: **PASS WITH LIMITATIONS, single execution context**. Changes reuse existing owners/contracts, preserve commit-before-publication and validate observable behavior. No independent reviewer or model-panel verdict is claimed.

## Remaining acceptance boundaries

- **Citizen lifecycle contract (P1 integration gap beyond the existing public read model):** V_SOS_INBOX excludes LINKED reports. No approved citizen access/identity or multiple-incident/dispatch projection contract exposes later operational stages. Four future stages stay awaiting/unavailable. Do not expose operator endpoints or invent completion from dispatch status. This specific contract decision blocks full lifecycle acceptance.
- **Physical/native: DEFERRED BY OWNER.** Native SQLite durability, Android keyboard Q4, safe areas, GPS, process restart/offline, TalkBack/large text and additional devices were not newly tested. Web localStorage results do not close them.
- **Complete operator acceptance: NOT RUN.** The real operational browser scenario uses 1672×941; selected fixture checks use 1920×1080. The frozen real-API two-size acceptance and every deep-controls form/focus/error path are not fully re-exercised. Broader stress/slow-query injection, physical Retry All and device map coverage remain open.
- **Delivery limitation:** no durable event outbox or exactly-once network delivery guarantee. Committed REST reconciliation remains required after missed notifications. EventId is generated per publication; future n8n cannot assume durable work identity.
- **Review/Git:** independent/owner final milestone acceptance and CP8 closure remain open. The owner now authorizes only this development-branch checkpoint publication. Historical report 641's origin remains unproven and was not investigated/modified here.

M9 is **NOT READY FOR IMPLEMENTATION**. [M9-HANDOFF.md](M9-HANDOFF.md) inventories actual event/idempotency/transaction contracts and the future callback/durable-work decisions, without implementing or activating n8n.

## Rendered evidence and reproducibility

The six files under rendered/ are byte-identical copies from ignored raw run `tmp/m6-m8-functional-e2e/SYN-E2E-8fc39cd3/`. They were visually inspected, use synthetic demo geography and a new synthetic operator, and contain no physical-phone capture. They were not regenerated or retouched. The live receipt also matches its raw SHA-256. Raw logs, other captures, the original manifest/audit and temporary runtime files remain local. Published text receipts are explicitly labeled path-redacted copies. The publication manifest excludes those raw originals.

- [M03 actual web/map/details](rendered/m03-real-flow.png)
- [M05 actual API-outage queue](rendered/m05-real-api-outage.png)
- [M07 actual Oracle-backed VERIFIED](rendered/m07-real-verified.png)
- [C01 matching report/map/acknowledgement](rendered/c01-real-verified.png)
- [C05 assigned team/register](rendered/c05-real-assigned-assets.png)
- [C07 terminal incident and linked records](rendered/c07-terminal-incident-timeline.png)

The current loopback preview is http://127.0.0.1:3100. Oracle and the preview remain running. The temporary fixture API is stopped because its test device/accounts were removed. Metro was not started: automatic approval rejected its startup with “blocked by policy.” The accepted web-export browser path was used without launching an alternate Expo server. This does not prevent the recorded web integration but leaves a normal Metro/phone session for a later owner-supported run.

For reproducibility after verifying the exact target and authorization, see [run-live-flow.ps1](run-live-flow.ps1) and [verify-live-flow.cjs](verify-live-flow.cjs). They require the current Nest build, the 3100 preview and `tmp/m6-m8-functional-e2e/web-final` export. The helper prompts securely, creates temporary process credentials and restores the environment. No secret value belongs in a command argument, receipt or .env added to Git.

The publication-only command `node docs/evidence/m6-m8-functional-e2e/verify-publication.cjs --staged` verifies the index, source hashes, curated evidence, relative links and sensitive-text patterns without running the app or connecting to Oracle. The earlier pre-commit snapshot verifier stays local because its original empty-index/baseline-HEAD assumptions no longer describe a published checkpoint.
