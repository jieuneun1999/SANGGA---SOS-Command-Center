# M9 handoff preparation — transition not authorized

2026-10-29, Asia/Manila. Source baseline e21701b plus the local functional corrections listed in AUDIT.md. Canonical state: `M6_M8_ACTIVE_WIP_VALIDATION`. This is a contract inventory and next-packet outline, not an implementation-ready or accepted M9 milestone. No n8n configuration/workflow was changed or activated.

## Actual contracts

Oracle remains authoritative for reports, links, incidents, dispatches, inventory, command idempotency and audit. Nest services validate/authenticate commands, run the existing Oracle transaction and publish only after its commit. A publisher failure cannot replace a committed API result. The code does not provide a transactional event outbox; process failure between commit and notification can lose a notification. Reconnection must read REST state.

SOS `sos.created`/`sos.updated` carry the existing allowlisted report payload, including server/client identity and status. They do not carry the full operational event envelope. Creation ownership now comes from the package's existing CREATE_REPORT audit correlation, avoiding a second creator claim after concurrent replay. This is not an exactly-once delivery guarantee.

Operational events are `incident.created`, `incident.updated`, `incident.report-linked`, `dispatch.created`, `dispatch.updated`, `asset.team.updated`, `asset.vehicle.updated`, `resource.inventory.updated` and `resource.allocation.updated`. The envelope includes UUID eventId, eventName, occurredAt, correlationId, entityId, payload and one authoritative version/update-time field. A publication's random eventId is not a durable identity across reconstruction or republishing. A future consumer must not infer a replay ledger from it.

Protected API commands retain normal server-derived actors and OPERATOR/ADMIN RBAC. Dispatch command retries require the same UUID Idempotency-Key and matching fingerprint. The existing Oracle command ledger owns replay/result behavior. SOS retries retain clientReportId. Resource mutations and incident status changes retain their existing package legality checks. COMPLETED dispatch does not establish a RESOLVED incident.

## Outstanding integration decisions

- Required M6–M8 exit/owner review and the explicitly deferred physical device acceptance must be reconciled before declaring `M9_READY_FOR_IMPLEMENTATION`.
- A citizen status projection needs an approved access/identity contract. The public inbox omits LINKED reports; authenticated operator incident/dispatch endpoints cannot be reused as a public mobile status API. Future stages remain awaiting/unavailable. A deterministic multiple-incident/multiple-dispatch rule has not been approved.
- Define durable work identity and recovery for lost notifications. Do not treat a transient Socket.IO subscription as a durable queue. No outbox/schema addition is authorized in this packet.
- Define authenticated, least-privilege workflow callbacks through Nest. No callback route, service identity, signing scheme or RBAC exception has been implemented or approved. Never embed an operator token or database credential into mobile/public configuration.
- External evidence needs a bounded schema: source URL/provider, acquisition time, geographic/time scope, normalized facts, confidence/limitations, content hash and correlation to the original record. Reject malformed input at the boundary. Untrusted external text cannot authorize operational actions.

## Proposed first bounded packet after approval

Build one deterministic, non-consequential enrichment workflow using explicitly authorized synthetic inputs. Ingest a server-authorized work item, deduplicate its stable logical identity, read current typed facts through an approved Nest integration boundary, normalize a bounded external/reference result and return it through an authenticated callback with provenance. Nest validates and persists through Oracle's approved transaction boundary. A workflow failure must leave the original SOS unchanged.

Before implementation, freeze the work-item/callback schemas, recovery identity, maximum retries/backoff, dead-letter/inspection behavior, evidence size/retention and owner-visible failure handling. Require an idempotent replay test and an external-provider outage test. No automatic incident creation, dispatch approval, resource reservation, AI authorization or direct Oracle writes from n8n.

Local self-hosting should reuse the project's existing versioned Compose/runbooks only after configuration review. The current inactive M0 feasibility workflow is historical; it must not subscribe to live SOS traffic. Keep management/listener ports on loopback unless a separately authorized network need exists. Keep the current Oracle volume and credentials intact.

Required configuration categories, with values supplied only at runtime: n8n persistent encryption secret, its own storage/management authentication, approved server-to-server callback credential, provider credentials when selected, Nest integration base URL and request/response limits. Exact environment variable names and credential roles remain a future approved contract. This inventory does not create secrets, change global settings or install services.

## Verification before transition

Review the gate matrix in README.md and the fresh live receipts. Resolve or explicitly accept each remaining boundary under the frozen milestone rules; complete the independent engineering/owner review where required. Only then may the owner authorize the separate M9 implementation packet. No production, release, merge or public endpoint readiness is implied.
