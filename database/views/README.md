# ResQCity operational views and queries

The view fragments are read-only SQL projections. They do not accept operator
commands or perform DML.

## View surface

[`001_m1_operational_views.sql`](001_m1_operational_views.sql) established the
four M1 read models:

- `V_ACTIVE_INCIDENTS`
- `V_AVAILABLE_RESPONDERS`
- `V_EVACUATION_CAPACITY`
- `V_RESOURCE_STOCK`

[`002_m2_operational_views.sql`](002_m2_operational_views.sql) preserves the
M1 definitions of `V_ACTIVE_INCIDENTS` and `V_RESOURCE_STOCK`, recompiles them
after the additive M2 columns exist, and replaces `V_EVACUATION_CAPACITY` with
its backward-compatible enhanced projection. It adds:

- `V_SOS_INBOX`
- `V_INCIDENT_OVERVIEW`
- `V_ACTIVE_DISPATCHES`
- `V_AVAILABLE_RESPONSE_ASSETS`
- `V_HOSPITAL_DIRECTORY`
- `V_INCIDENT_TIMELINE`

The observed M2 surface is ten valid views in total. The normal M2 migration
creates the views after the packages and before seed DML, then validates the
complete program/view surface.

## Canonical M2 queries

The stable SELECT-only operator/developer scripts correspond to the M2 view
surface and are kept under [`../queries/m2/`](../queries/m2/):

[`001_sos_inbox.sql`](../queries/m2/001_sos_inbox.sql),
[`002_active_incidents.sql`](../queries/m2/002_active_incidents.sql),
[`003_incident_report_links.sql`](../queries/m2/003_incident_report_links.sql),
[`004_available_assets.sql`](../queries/m2/004_available_assets.sql),
[`005_evacuation_capacity.sql`](../queries/m2/005_evacuation_capacity.sql),
[`006_resource_stock.sql`](../queries/m2/006_resource_stock.sql),
[`007_dispatch_board.sql`](../queries/m2/007_dispatch_board.sql),
[`008_barangay_incident_summary.sql`](../queries/m2/008_barangay_incident_summary.sql),
[`009_incident_timeline.sql`](../queries/m2/009_incident_timeline.sql), and
[`010_hospital_directory.sql`](../queries/m2/010_hospital_directory.sql).

Business procedures, state transitions, spatial indexes, vector search, and AI
behavior remain outside the view/query boundary for this milestone.
