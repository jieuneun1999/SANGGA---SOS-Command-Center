# Oracle PL/SQL packages

Milestone 2 adds five caller-transactional package boundaries under
`RESQCITY_APP`. The packages do not commit or roll back internally; the caller
owns the unit of work and can roll back a failed operation atomically.

- [`001_pkg_audit.sql`](001_pkg_audit.sql) — `PKG_AUDIT.LOG_EVENT` validates and records structured audit events.
- [`002_pkg_sos.sql`](002_pkg_sos.sql) — `PKG_SOS.CREATE_REPORT`, `MARK_VERIFIED`, and `CANCEL_REPORT` own SOS validation, idempotent client-report creation, and report lifecycle changes.
- [`003_pkg_incident.sql`](003_pkg_incident.sql) — `PKG_INCIDENT.CREATE_FROM_REPORT`, `LINK_REPORT`, `SET_PRIORITY`, and `TRANSITION_STATUS` own incident/report linkage and controlled incident lifecycle changes.
- [`004_pkg_resource.sql`](004_pkg_resource.sql) — `PKG_RESOURCE.RECEIVE_STOCK`, `ISSUE_STOCK`, `TRANSFER_STOCK`, `RESERVE_FOR_DISPATCH`, `ISSUE_RESERVED`, and `RELEASE_RESERVATION` own inventory and allocation transitions with stable locking and audit events.
- [`005_pkg_dispatch.sql`](005_pkg_dispatch.sql) — `PKG_DISPATCH.CREATE_RECOMMENDATION`, `APPROVE_DISPATCH`, `MARK_EN_ROUTE`, `MARK_ARRIVED`, `COMPLETE_DISPATCH`, and `CANCEL_DISPATCH` own the initial dispatch state machine and related asset/audit updates.

The normal M2 migration includes each specification/body after the additive
schema fragments and before the view and seed stages. The live package
contract is [`003_m2_business_logic_contract.sql`](../tests/003_m2_business_logic_contract.sql).
Authentication, production endpoints, external providers, and deployment are
outside this milestone.
