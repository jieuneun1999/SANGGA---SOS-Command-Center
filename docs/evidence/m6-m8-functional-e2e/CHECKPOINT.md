# SANGGA M6–M8 conditional functional checkpoint

Date: 2026-10-29, Asia/Manila. Repository: `jieuneun1999/ResQCity`. Branch: `codex/m6-m8-functional-e2e`.

The owner authorizes preservation and publication of this tested development checkpoint. This is **M6–M8 CONDITIONAL**, with lifecycle `M6_M8_ACTIVE_WIP_VALIDATION`. **M9 is NOT STARTED and NOT READY FOR IMPLEMENTATION.** Independent review, final milestone acceptance and CP8 closure remain open.

## Source and publication identity

- Parent visual checkpoint: [e21701b301ab06bf83ad49fec5e34fc6459fa738](https://github.com/jieuneun1999/ResQCity/commit/e21701b301ab06bf83ad49fec5e34fc6459fa738), preserved on `codex/uxp02-2-command-center-blackened`.
- Tested functional source: [b59f84f27592c03bdaa34e488c8aea8c52d5c86a](https://github.com/jieuneun1999/ResQCity/commit/b59f84f27592c03bdaa34e488c8aea8c52d5c86a), `fix(m6-m8): stabilize SANGGA functional E2E integration`.
- Evidence commit: the [commit that adds this checkpoint](https://github.com/jieuneun1999/ResQCity/commits/codex/m6-m8-functional-e2e/docs/evidence/m6-m8-functional-e2e/CHECKPOINT.md). Git records that commit's own SHA; this file does not embed a circular self-hash.
- [Published branch](https://github.com/jieuneun1999/ResQCity/tree/codex/m6-m8-functional-e2e). The final owner-facing receipt supplies the actual post-push remote SHA. A local commit alone is not proof of remote acceptance.

The 22 application and regression-test files are byte-identical to the validated inputs. All 114 original manifest entries matched before curation. Publication changes are documentation, path-redacted receipt copies and the reusable checkpoint verifier. The tests below retain their original execution times; they were not rerun for publication. No new Oracle write or cleanup was performed.

## Six fixed defects

| ID | Correction | Regression and evidence |
| --- | --- | --- |
| F01 | Use the existing Oracle audit correlation to identify the actual SOS creator after concurrent replay | [Repository regression](../../../apps/api/src/sos/oracle.repository.spec.ts), [before](receipts/sos-race-before.txt), [after](receipts/sos-race-after.txt), [real flow](live-flow-receipt.json) |
| F02 | Preserve VERIFIED when a delayed RECEIVED notification arrives | [Reducer regression](../../../apps/command-center/lib/operations-state.test.ts), [before](receipts/realtime-replay-before.txt), [after](receipts/realtime-replay-after.txt) |
| F03 | Keep ambiguous successful HTTP receipts retryable with the original report identity | [Transport regression](../../../apps/mobile/src/sos/transport.test.ts), [web recovery](../../../apps/mobile/src/sos/web-recovery.test.ts), [before](receipts/ambiguous-receipt-before.txt), [real replay](live-flow-receipt.json) |
| F04 | Resolve incident relationships through stored report IDs | [API regression](../../../apps/api/src/incidents/incident.repository.spec.ts), [client regression](../../../apps/command-center/lib/operational-links.test.ts), [Oracle relationships](receipts/relationship-readback.txt) |
| F05 | Keep deployed and assigned assets in shared registers while retaining command eligibility filters | [Client regression](../../../apps/command-center/lib/operations-client.test.ts), [browser regression](../../../apps/command-center/e2e/functional-read-model.spec.ts), [before](receipts/asset-readback-before.txt), [after](receipts/asset-readback-after.txt) |
| F06 | Retain the matching report's confirmed readback when reopening it | [Before](receipts/mobile-browser-before-readback.txt), [compiled web proof](receipts/mobile-browser-final.txt), [reproducible driver](verify-mobile-export.cjs) |

## Verified operational flow

Actual Expo web assets called the real local Nest API and Oracle. Socket.IO and the Command Center used that same API. The 15-check scenario `SYN-E2E-8fc39cd3` passed outage and restart persistence, lost-after-commit receipt replay, concurrent SOS identity handling, C01 report and marker consistency, acknowledgement and Mobile VERIFIED, incident links, Spatial candidates, atomic dispatch approval and replay, resource readback and terminal history.

Browser clicks covered normal operator login, Mobile composition, C01 acknowledgement, C04 En Route/Arrived/Complete and C03 terminal incident controls. Incident creation/link/priority/recommendation/approval used authenticated API commands followed by browser readback. C06 was read-only inspection. This does not claim every deep-controls form or error/focus path was clicked.

[Full results](RESULTS.md), [actual live receipt](live-flow-receipt.json), [real-flow log](receipts/real-flow-confirmed.txt), [source manifest](source-manifest.json) and [current checkpoint audit](checkpoint-audit.json) retain the evidence boundaries.

## Validation recorded at the tested source

| Check | Result |
| --- | --- |
| Mobile unit | 84 passed |
| API unit | 163 passed |
| API HTTP contracts | 50 passed |
| Command Center unit | 132 passed |
| Selected Command Center browser checks | 9 passed |
| Oracle live gate | 10 passed |
| Database source contracts | 20 passed |
| All affected typechecks and lint | Passed |
| Nest and Next builds | Passed |
| Android and web exports | Passed |
| Real integration scenario | 15 checks passed |
| Source, sensitive-text and evidence review | Original implementation audit passed; publication checks are recorded separately |

Earlier failures retain their original outcomes. Curated text receipts explicitly label local-path redactions. [Receipt provenance](receipts/provenance.json) records original and published hashes. Raw originals stay local. Six [rendered captures](RESULTS.md#rendered-evidence-and-reproducibility) are unchanged synthetic web captures, not physical-phone evidence.

## Oracle cleanup and limits

The completed scenario removed report 685, concurrent report 689, incident 718, dispatch 317 and the exact associated owned fixture graph. All 18 tracked table counts returned to baseline. Existing records, schema and credentials were not targets. Identity sequences naturally advanced. This is not a byte-identical database restoration.

No new database tests, migrations, fixtures or cleanup run during this publication task.

## Remaining acceptance and next work

1. Resolve the P1 citizen report-to-incident/dispatch projection and access contract. The public inbox excludes LINKED reports. Dispatched, En Route, On Scene and Resolved remain awaiting; citizen clients cannot use operator-only APIs. Dispatch completion does not establish incident resolution.
2. Complete broader real-API, two-size operator UI acceptance, including deep-controls forms and error/focus paths.
3. Complete deferred physical Android acceptance. Web localStorage is not native SQLite, GPS, physical restart, offline Retry All or TalkBack proof.
4. Decide durable event-work identity and outbox requirements before M9 triggers. The current notifications do not prove durable or exactly-once delivery. Preserve REST reconciliation.
5. Complete independent review, final owner acceptance and CP8 reconciliation.
6. Only then authorize a separate deterministic n8n implementation packet. [M9-HANDOFF.md](M9-HANDOFF.md) records the current contracts and unresolved decisions. It does not start M9.

No merge to main, deployment, release, new backend contract or visual redesign is part of this checkpoint. The next authorized work starts from the verified published functional branch.
