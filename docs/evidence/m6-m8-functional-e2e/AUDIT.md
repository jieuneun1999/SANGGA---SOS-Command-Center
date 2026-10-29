# Functional audit: source trace, defects and remaining boundaries

2026-10-29. Visual baseline `e21701b301ab06bf83ad49fec5e34fc6459fa738`; tested functional commit `b59f84f27592c03bdaa34e488c8aea8c52d5c86a`; branch `codex/m6-m8-functional-e2e`. [CHECKPOINT.md](CHECKPOINT.md) records the newly authorized publication. This record separates isolated behavior, read-only Oracle observations and performed real integration. The accepted visual checkpoint remains the design authority. The completed test run used approved isolated writes and exact cleanup. Publication performs no new Oracle write.

The final real driver uses actual Expo assets, Nest/Oracle, Socket.IO and the Command Center, with failure injection explicitly separated from server responses. README.md and RESULTS.md bind the current evidence to its scope.

## Actual execution path

| Boundary | Current owner and behavior | Evidence layer |
| --- | --- | --- |
| Mobile M01–M04 | `apps/mobile/App.tsx`, category mapping and form validation produce the current SOS payload | Source, unit tests, compiled web browser fixture |
| Durable submission | `src/sos/queue.ts` awaits `savePending` before transport. Web uses `store.web.ts` localStorage; native uses SQLite | Unit/isolated and real-API browser checks; native deferred |
| HTTP | `src/sos/transport.ts` bounds fetch and body parsing by 15 seconds, retains the client ID and classifies retryable failures | Real transport fixtures plus actual outage/lost-after-commit/replay |
| Intake | `SosController` validates an allowlisted payload; `OracleSosRepository` calls `PKG_SOS.CREATE_REPORT`, reads back and commits | HTTP contracts and actual browser/API/Oracle persistence |
| Identity | Oracle uniquely constrains the client report ID. Creation audit correlation identifies the transaction that actually inserted it | Failing-before/fixed regression and six concurrent actual requests with one row/publication |
| Realtime | SOS publication follows commit. Operational services use `OracleTransactionService`, then `CommittedEventPublisher` and Socket.IO | Isolated commit/failure tests and live socket/reconnect observation |
| C01/C02 | Public inbox and authenticated operational snapshot are separate; accepted events trigger authoritative REST readback | Unit/browser fixtures and actual queue/marker/active-response readback |
| Incidents | Authenticated OPERATOR/ADMIN commands call existing packages; stored `INCIDENT_REPORT_LINKS` identifies reports | Real create/link/priority/closure and recorded archive/timeline; negative/role tests |
| Dispatch/resources | Recommendation and approval are separate; UUID command ledger, deterministic locks and Oracle transactions own mutations | Real live ten-test transaction/concurrency gate plus browser/API reservation/replay/progression/release |
| C04/C05 | Shared authenticated snapshot retains all asset states; command selectors still use AVAILABLE responders/vehicles and Oracle Spatial team eligibility | Source and failing-before/fixed client/model regressions |
| Facilities/history | Read-only facility endpoints/views and authenticated incident/dispatch/audit timelines remain unchanged | Actual ordered Spatial candidates, C06 route and C07 terminal archives/timeline |
| Mobile M07 | Matching server ID/reference permits RECEIVED/VERIFIED; later stages remain awaiting | Actual Oracle-backed VERIFIED before linking; truthful unavailable/awaiting after LINKED; later contract remains open |

## Reproduced corrections

### F01: duplicate creation publication after concurrent replay

Both callers could miss the first SELECT, then Oracle's package would return the same report to both. The repository unconditionally returned `created: true` after the procedure. The isolated concurrency scenario observed one simulated insertion and two publications.

The repository now assigns one request correlation, passes it through the unchanged package contract, and checks the same-transaction CREATE_REPORT audit for that report and correlation before commit. Only the actual creator returns `created: true`. Commit failure still rolls back and publishes nothing. No schema, package, process lock or deduplication cache is introduced.

Evidence: `receipts/sos-race-before.txt`, `receipts/sos-race-after.txt`, current complete API suite and the real-flow receipt. Six simultaneous real POSTs return one Oracle identity/row and one observed creation publication. The mobile report also commits before its response is deliberately lost; repeated delivery does not emit another creation. This is not proof of exactly-once transport delivery or a durable event outbox. Process failure after commit but before emit still requires authoritative REST reconciliation.

### F02: delayed SOS events regress a confirmed acknowledgement

The reducer accepted a delayed RECEIVED event over VERIFIED and could restart NEW motion. Two failing regressions cover delayed `sos.created` and `sos.updated`. The reducer now preserves the confirmed settled state for that identity, without changing selection or marker geometry.

Evidence: `receipts/realtime-replay-before.txt`, `receipts/realtime-replay-after.txt` and complete Command Center unit suite. The real socket run observes CREATED/UPDATED and reconnect reconciliation. Artificially reordered/delayed events are verified by the deterministic reducer/HTTP tests, not claimed as naturally observed network reordering.

### F03: an ambiguous HTTP success becomes permanently non-retryable

A successful HTTP response with unreadable JSON or a missing receipt field was classified BAD_RESPONSE/non-retryable. Oracle may already have committed; treating this as a citizen validation error prevents normal queue recovery.

BAD_RESPONSE is now retryable. The existing client ID and 15-second deadline are preserved. Actual 4xx payload validation remains non-retryable. Tests use the real coordinator, transport and web store with isolated HTTP/storage fixtures, reconstruct the coordinator/store, and confirm one original identity reaches SENT after a valid replay receipt.

Evidence: `receipts/ambiguous-receipt-before.txt`, `receipts/mobile-unit-complete.txt`, `web-recovery.test.ts` and real-flow receipt. Malformed success receipts are deterministic fixtures. Lost-after-commit response/reload/replay additionally runs against actual Oracle. Browser persistence is not native SQLite.

### F04: report/incident association relies on editable text

The client matched SOS references in incident title/summary/reference suffixes. A read-only comparison with the actual link table found **61 stored relationships; 60 were missed by that text rule**. This count describes the demonstration database, not 60 failed test submissions.

The existing authenticated incident list now includes numeric `linkedReportIds` from one additional pooled read of `INCIDENT_REPORT_LINKS`; incident detail derives the same IDs from its existing linked reports. C01/C02/map relationship consumers use those IDs. Missing link information remains unassociated. Copied title text is no longer sufficient. Multiple related reports are supported. If several incidents contain a report, the first in the existing authoritative priority/ordering is selected; this is a single inspector context, not a citizen lifecycle aggregation rule.

Existing fixture data was updated with its actual synthetic linked IDs. No visual baseline or threshold changed. The query itself executes against current Oracle in a read-only transaction and returns 61 relationships. No record, title or schema was rewritten.

Evidence: `receipts/relationship-readback.txt`, `receipts/incident-identities-query.txt`, `incident-links-*-before.txt`, `incident-links-*-after.txt`. `relationship-preflight.txt` retains an initial diagnostic query failure caused by comparing a CLOB directly; the corrected query uses DBMS_LOB.SUBSTR, as the application already does.

### F05: assigned assets disappear from the shared register

The shared client fetched teams/responders/vehicles with `availableOnly=true`. Oracle changes their states to DEPLOYED/ASSIGNED/EN_ROUTE during the existing dispatch lifecycle, so those records vanished from C05 and became unavailable for C04 assignment-name joins.

The shared snapshot now calls the existing authenticated unfiltered endpoints. Readiness metrics still filter the actual states. Recommendation controls still filter AVAILABLE responders/vehicles and use the existing Oracle Spatial team candidates. This expands register completeness without broadening dispatch eligibility or bypassing server validation.

Evidence: `receipts/asset-readback-before.txt`, `receipts/asset-readback-after.txt`, complete client/model suite and final assigned-asset browser regression. The real lifecycle shows the owned DEPLOYED team, zero available responders and one active dispatch in C05; its assigned vehicle remains in the authenticated register. Spatial eligibility correctly excludes that team. The inspector's stale available-only note was updated to describe recorded current responder states; geometry and styling are unchanged.

### F06: reopening the same report clears its confirmed readback

The actual compiled web app, under isolated Edge interception, announced VERIFIED and then displayed SUBMITTED after the owner opened the same saved report. Navigation cleared the observation but retained the same record object, so the status effect waited for its next eight-second poll instead of immediately restoring the confirmation.

Three redundant navigation clears were removed. New report/submission/retry resets remain. `observedStatusForRecord` still requires matching server identity before displaying any cached observation. The browser regression waits for a confirmed VERIFIED observation before navigation and requires the selected status to stay visible using the original five-second assertion window; the timeout is not increased.

Evidence: `receipts/mobile-browser-before-readback.txt` and the isolated browser driver's final receipt. Initial browser-driver HEAD reachability handling was corrected separately; the controlled failing-before run has zero unexpected requests and zero page errors.

## Important unresolved status contract

The public `V_SOS_INBOX` intentionally contains only RECEIVED/VERIFIED reports. `PKG_INCIDENT.CREATE_FROM_REPORT` and LINK_REPORT change a report to LINKED. Mobile currently reads this inbox, so a linked report can leave the public status source. The authenticated operational model contains incident/dispatch information, but it is not a citizen status API and must not be exposed by reusing an operator token or bypassing RBAC.

No new public endpoint, authentication convention or guessed progress system is introduced in this correction batch. Per the owner's packet, missing authoritative information remains awaiting/unavailable. A complete citizen projection needs an approved report-identity/access contract, committed verification/link evidence and a deterministic rule for multiple incidents/dispatches. ARRIVED may establish arrival only for its actual association; COMPLETED never establishes RESOLVED by itself. This gap must be considered in Gate H and final M6–M8 closure, even if earlier inbox-only readback passes.

## Gate and M9 handoff boundary

M6–M8 remains `M6_M8_ACTIVE_WIP_VALIDATION`. The current live tests now establish the recorded transaction, realtime, cross-workspace and web-recovery slice; they do not substitute for independent/owner acceptance, the missing citizen status contract or deferred native validation. Synthetic fixtures were created only after exact approval and removed by exact owned identity, with all 18 tracked table counts restored. Every failed harness attempt also records cleanup. Existing data and credentials were not reset.

M9 is **not ready for implementation** on this evidence. Existing operational envelopes carry UUID eventId, eventName, occurredAt, correlationId, entityId, payload, and exactly one of entityVersion/updatedAt. IDs are generated per publication, not durably replayed outbox identities. SOS events use the existing report payload rather than this full envelope. Neither shape proves durable delivery. Future workflow design must address those distinctions rather than assume an exactly-once stream.

Oracle retains persistence ownership; Nest retains operational transactions and authenticated actions. Future n8n work must isolate failures, deduplicate stable work identities, keep secrets server-side, normalize provenance and avoid automatic dispatch. No workflow callback authentication contract has been implemented or accepted here. A deterministic non-consequential enrichment workflow is only a future candidate after the actual closure gates and owner approval. The existing inactive M0 feasibility workflow remains untouched.
