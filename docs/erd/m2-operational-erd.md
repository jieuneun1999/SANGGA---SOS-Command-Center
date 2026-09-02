# ResQCity Milestone 2 operational/delta ERD

**Status:** finalized additive M2 relational delta (documentation-only)

**Date:** 2026-09-02 (Asia/Manila)

This document describes the Milestone 2 operational and public-reference delta.
[`docs/erd/m1-core-erd.md`](m1-core-erd.md) remains the immutable M1 relational
foundation. M2 adds the entities and relationships below without recreating or
removing an M1 table. M3 has not begun.

The graph contains every foreign key created by the M2 schema fragments. The
listed M1 context entities show the fields that anchor the delta and retain
their existing foreign-key columns. Three inherited M1 edges are repeated only
to make the M2 bridge intelligible; other M1-only target entities and edges
remain authoritative in the base ERD and are not redrawn here.

## Authoritative sources

- [`004_m2_public_reference_tables.sql`](../../database/schema/004_m2_public_reference_tables.sql)
- [`005_m2_operational_extensions.sql`](../../database/schema/005_m2_operational_extensions.sql)
- [`006_m2_dispatch_resource_allocations.sql`](../../database/schema/006_m2_dispatch_resource_allocations.sql)
- [`002_m2_schema_contract.sql`](../../database/tests/002_m2_schema_contract.sql)
- [`M2 implementation plan`](../../ResQCity_Milestone_2_Full_Implementation_Plan.md)

## M2 additive relational graph

```mermaid
erDiagram
    DATASET_SOURCES o|--o{ QC_DISTRICTS : "source: district"
    DATASET_SOURCES ||--o{ BARANGAYS : "source: barangay"
    DATASET_SOURCES ||--o{ HOSPITALS : "source: hospital"
    DATASET_SOURCES ||--o{ PUBLIC_EVACUATION_SITES : "source: public site"
    QC_DISTRICTS ||--o{ BARANGAYS : "district membership"
    USERS o|--o{ BARANGAYS : "audit ownership: created by"
    USERS o|--o{ BARANGAYS : "audit ownership: updated by"
    BARANGAYS ||--o{ BARANGAY_ALIASES : "barangay aliases"
    BARANGAYS o|--o{ HOSPITALS : "barangay: hospital"
    QC_DISTRICTS ||--o{ PUBLIC_EVACUATION_SITES : "district: public site"
    BARANGAYS o|--o{ PUBLIC_EVACUATION_SITES : "barangay: public site"
    EVACUATION_CENTERS ||--o{ EVACUATION_CENTER_HAZARDS : "hazard: center"
    INCIDENT_TYPES ||--o{ EVACUATION_CENTER_HAZARDS : "hazard: incident type"
    PUBLIC_EVACUATION_SITES o|--o{ EVACUATION_CENTERS : "public-site operational link"
    BARANGAYS o|--o{ EVACUATION_CENTERS : "barangay: operational center"
    SOS_EMERGENCY_TYPES ||--o{ SOS_TO_INCIDENT_TYPE_MAP : "SOS mapping: source"
    INCIDENT_TYPES ||--o{ SOS_TO_INCIDENT_TYPE_MAP : "SOS mapping: target"
    SOS_EMERGENCY_TYPES ||--o{ SOS_REPORTS : "SOS context: emergency type"
    CONNECTIVITY_STATES o|--o{ SOS_REPORTS : "SOS context: connectivity"
    TRANSPORT_METHODS o|--o{ SOS_REPORTS : "SOS context: transport"
    BARANGAYS o|--o{ SOS_REPORTS : "SOS context: barangay"
    BARANGAYS o|--o{ INCIDENTS : "incident: barangay"
    DISPATCHES ||--o{ DISPATCH_RESOURCE_ALLOCATIONS : "dispatch inventory reservation"
    RESOURCE_INVENTORY ||--o{ DISPATCH_RESOURCE_ALLOCATIONS : "reservation inventory"
    RESOURCE_ALLOCATION_STATUSES ||--o{ DISPATCH_RESOURCE_ALLOCATIONS : "reservation status"
    USERS o|--o{ DISPATCH_RESOURCE_ALLOCATIONS : "audit ownership: created by"
    USERS o|--o{ DISPATCH_RESOURCE_ALLOCATIONS : "audit ownership: updated by"

    %% Existing M1 edges retained as context for the M2 delta.
    INCIDENT_TYPES ||--o{ INCIDENTS : "M1 incident type"
    INCIDENTS ||--o{ DISPATCHES : "M1 dispatch"
    EVACUATION_CENTERS ||--o{ RESOURCE_INVENTORY : "M1 center inventory"

    DATASET_SOURCES {
        number DATASET_SOURCE_ID PK
        varchar DATASET_CODE UK
        varchar PUBLISHER
        varchar DATASET_TITLE
        varchar SOURCE_URL
        date SOURCE_AS_OF_DATE
        timestamptz RETRIEVED_AT
        varchar CONTENT_SHA256
        number RAW_ROW_COUNT
        number NORMALIZED_ROW_COUNT
        char IS_SYNTHETIC
        clob NOTES
    }
    QC_DISTRICTS {
        number DISTRICT_NO PK
        varchar DISTRICT_NAME UK
        varchar ACTION_OFFICE_ADDRESS
        number DATASET_SOURCE_ID FK
        timestamptz CREATED_AT
        timestamptz UPDATED_AT
    }
    BARANGAYS {
        number BARANGAY_ID PK
        varchar PSGC_10_CODE UK
        varchar CORRESPONDENCE_CODE UK
        varchar PSGC_NAME
        varchar DISPLAY_NAME
        number DISTRICT_NO FK
        varchar URBAN_RURAL_CODE
        number POPULATION_2024
        varchar BARANGAY_HALL_ADDRESS
        number DATASET_SOURCE_ID FK
        timestamptz CREATED_AT
        timestamptz UPDATED_AT
        number CREATED_BY_USER_ID FK
        number UPDATED_BY_USER_ID FK
    }
    BARANGAY_ALIASES {
        number BARANGAY_ALIAS_ID PK
        number BARANGAY_ID FK
        varchar ALIAS_NAME
        varchar SOURCE_CODE
        varchar NORMALIZED_ALIAS
        char IS_PREFERRED_DISPLAY
    }
    HOSPITALS {
        number HOSPITAL_ID PK
        varchar HOSPITAL_CODE UK
        varchar HOSPITAL_NAME UK
        varchar OWNERSHIP_CODE
        varchar ADDRESS_TEXT
        number BARANGAY_ID FK
        number LATITUDE
        number LONGITUDE
        geometry LOCATION
        varchar CONTACT_TEXT
        number DATASET_SOURCE_ID FK
        char IS_ACTIVE
        timestamptz CREATED_AT
        timestamptz UPDATED_AT
    }
    PUBLIC_EVACUATION_SITES {
        number PUBLIC_SITE_ID PK
        varchar SOURCE_ROW_KEY UK
        number DISTRICT_NO FK
        number BARANGAY_ID FK
        varchar SOURCE_BARANGAY_NAME
        varchar SITE_NAME
        varchar ADDRESS_TEXT
        varchar SOURCE_CATEGORY_CODE
        varchar SITE_TYPE_CODE
        number LATITUDE
        number LONGITUDE
        geometry LOCATION
        varchar DUPLICATE_GROUP_KEY
        number DATASET_SOURCE_ID FK
        timestamptz CREATED_AT
        timestamptz UPDATED_AT
    }
    EVACUATION_CENTER_HAZARDS {
        number EVACUATION_CENTER_ID PK, FK
        varchar INCIDENT_TYPE_CODE PK, FK
    }
    SOS_EMERGENCY_TYPES {
        varchar CODE PK
        varchar LABEL
        varchar DESCRIPTION
        number SORT_ORDER
        char IS_ACTIVE
        timestamptz CREATED_AT
        timestamptz UPDATED_AT
    }
    CONNECTIVITY_STATES {
        varchar CODE PK
        varchar LABEL
        varchar DESCRIPTION
        number SORT_ORDER
        char IS_ACTIVE
        timestamptz CREATED_AT
        timestamptz UPDATED_AT
    }
    TRANSPORT_METHODS {
        varchar CODE PK
        varchar LABEL
        varchar DESCRIPTION
        number SORT_ORDER
        char IS_ACTIVE
        timestamptz CREATED_AT
        timestamptz UPDATED_AT
    }
    SOS_TO_INCIDENT_TYPE_MAP {
        varchar SOS_EMERGENCY_TYPE_CODE PK, FK
        varchar INCIDENT_TYPE_CODE PK, FK
    }
    RESOURCE_ALLOCATION_STATUSES {
        varchar CODE PK
        varchar LABEL
        varchar DESCRIPTION
        number SORT_ORDER
        char IS_ACTIVE
        timestamptz CREATED_AT
        timestamptz UPDATED_AT
    }
    DISPATCH_RESOURCE_ALLOCATIONS {
        number ALLOCATION_ID PK
        number DISPATCH_ID FK
        number INVENTORY_ID FK
        number QUANTITY_RESERVED
        number QUANTITY_ISSUED
        varchar STATUS_CODE FK
        timestamptz RESERVED_AT
        timestamptz ISSUED_AT
        timestamptz RELEASED_AT
        timestamptz CREATED_AT
        timestamptz UPDATED_AT
        number CREATED_BY_USER_ID FK
        number UPDATED_BY_USER_ID FK
    }

    USERS {
        number USER_ID PK
        varchar USERNAME UK
        varchar EMAIL UK
        varchar ROLE_CODE FK
        varchar STATUS_CODE FK
        number CREATED_BY_USER_ID FK
        number UPDATED_BY_USER_ID FK
    }
    INCIDENT_TYPES {
        varchar CODE PK
        varchar LABEL
        varchar DESCRIPTION
    }
    EVACUATION_CENTERS {
        number EVACUATION_CENTER_ID PK
        varchar CENTER_CODE UK
        varchar CENTER_NAME
        varchar ADDRESS_TEXT
        varchar STATUS_CODE FK
        number CAPACITY
        number OCCUPIED_CAPACITY
        number LATITUDE
        number LONGITUDE
        geometry LOCATION
        varchar CONTACT_NUMBER
        number CREATED_BY_USER_ID FK
        number UPDATED_BY_USER_ID FK
        number PUBLIC_SITE_ID FK
        number BARANGAY_ID FK
        char OPERATIONAL_VALUES_SYNTHETIC
    }
    SOS_REPORTS {
        number SOS_REPORT_ID PK
        number DEVICE_ID FK
        varchar SOS_REFERENCE UK
        varchar EMERGENCY_TYPE FK
        number PEOPLE_COUNT
        clob DESCRIPTION
        timestamptz REPORTED_AT
        timestamptz RECEIVED_AT
        varchar STATUS_CODE FK
        number LATITUDE
        number LONGITUDE
        geometry LOCATION
        number CREATED_BY_USER_ID FK
        number UPDATED_BY_USER_ID FK
        varchar CLIENT_REPORT_ID UK
        number GPS_ACCURACY_METERS
        varchar CONNECTIVITY_CODE FK
        varchar TRANSPORT_CODE FK
        number BARANGAY_ID FK
    }
    INCIDENTS {
        number INCIDENT_ID PK
        varchar INCIDENT_REFERENCE UK
        varchar INCIDENT_TYPE_CODE FK
        varchar TITLE
        clob SUMMARY
        varchar STATUS_CODE FK
        varchar PRIORITY_CODE FK
        number LATITUDE
        number LONGITUDE
        geometry LOCATION
        timestamptz OPENED_AT
        timestamptz ACKNOWLEDGED_AT
        timestamptz RESOLVED_AT
        timestamptz CLOSED_AT
        number CREATED_BY_USER_ID FK
        number UPDATED_BY_USER_ID FK
        number BARANGAY_ID FK
    }
    DISPATCHES {
        number DISPATCH_ID PK
        varchar DISPATCH_REFERENCE UK
        number INCIDENT_ID FK
        number TEAM_ID FK
        number RESPONDER_ID FK
        number VEHICLE_ID FK
        varchar STATUS_CODE FK
        timestamptz REQUESTED_AT
        number RECOMMENDED_BY_USER_ID FK
        number APPROVED_BY_USER_ID FK
        number CREATED_BY_USER_ID FK
        number UPDATED_BY_USER_ID FK
    }
    RESOURCE_INVENTORY {
        number INVENTORY_ID PK
        number RESOURCE_ID FK
        number EVACUATION_CENTER_ID FK
        number TEAM_ID FK
        number QUANTITY_ON_HAND
        number QUANTITY_RESERVED
        number CREATED_BY_USER_ID FK
        number UPDATED_BY_USER_ID FK
    }
```

`o|` on the parent side denotes an optional nullable child foreign key; `||`
denotes a non-null child foreign key. The graph does not use one-to-one
cardinality for composite unique keys: `BARANGAY_ALIASES` is unique on
`(SOURCE_CODE, NORMALIZED_ALIAS)`, and `DISPATCH_RESOURCE_ALLOCATIONS` is
unique on `(DISPATCH_ID, INVENTORY_ID)`, while either parent may have many
child rows.

## New M2 entities

| Entity | Purpose | Primary/business key | FK anchors |
| --- | --- | --- | --- |
| `DATASET_SOURCES` | Provenance for public snapshots and synthetic fixtures | `DATASET_SOURCE_ID`; `DATASET_CODE` | — |
| `QC_DISTRICTS` | Normalized six-district QC reference | `DISTRICT_NO`; `DISTRICT_NAME` | dataset source |
| `BARANGAYS` | Canonical QC barangay master | `BARANGAY_ID`; `PSGC_10_CODE` | district, source, audit users |
| `BARANGAY_ALIASES` | Deterministic cross-source name reconciliation | `BARANGAY_ALIAS_ID`; `(SOURCE_CODE, NORMALIZED_ALIAS)` | barangay |
| `HOSPITALS` | Government hospital directory/location reference | `HOSPITAL_ID`; `HOSPITAL_CODE` | barangay, source |
| `PUBLIC_EVACUATION_SITES` | Complete official evacuation-site catalog | `PUBLIC_SITE_ID`; `SOURCE_ROW_KEY` | district, barangay, source |
| `EVACUATION_CENTER_HAZARDS` | Operational center-to-hazard suitability junction | `(EVACUATION_CENTER_ID, INCIDENT_TYPE_CODE)` | center, incident type |
| `SOS_EMERGENCY_TYPES` | SOS emergency-type reference catalog | `CODE` | — |
| `CONNECTIVITY_STATES` | SOS connectivity-state reference catalog | `CODE` | — |
| `TRANSPORT_METHODS` | SOS transport-method reference catalog | `CODE` | — |
| `SOS_TO_INCIDENT_TYPE_MAP` | Data-driven SOS-to-incident classification | `(SOS_EMERGENCY_TYPE_CODE, INCIDENT_TYPE_CODE)` | SOS type, incident type |
| `RESOURCE_ALLOCATION_STATUSES` | Resource-reservation lifecycle reference | `CODE` | — |
| `DISPATCH_RESOURCE_ALLOCATIONS` | Dispatch-to-inventory reservation bridge | `ALLOCATION_ID`; `(DISPATCH_ID, INVENTORY_ID)` | dispatch, inventory, status, audit users |

## M2-added columns on M1 entities

| M1 entity | Added column | Definition and M2 relationship |
| --- | --- | --- |
| `EVACUATION_CENTERS` | `PUBLIC_SITE_ID` | Nullable `NUMBER`; FK to `PUBLIC_EVACUATION_SITES.PUBLIC_SITE_ID`. |
| `EVACUATION_CENTERS` | `BARANGAY_ID` | Nullable `NUMBER`; FK to `BARANGAYS.BARANGAY_ID`. |
| `EVACUATION_CENTERS` | `OPERATIONAL_VALUES_SYNTHETIC` | `CHAR(1 CHAR)` default `N`, not null, constrained to `Y`/`N`; marks academic capacity/occupancy values. |
| `SOS_REPORTS` | `CLIENT_REPORT_ID` | `VARCHAR2(64 CHAR)` default `SYS_GUID()`, not null and unique; mobile idempotency identity. |
| `SOS_REPORTS` | `GPS_ACCURACY_METERS` | Nullable `NUMBER(9,2)` with a non-negative check; observation metadata, not location truth. |
| `SOS_REPORTS` | `CONNECTIVITY_CODE` | Nullable `VARCHAR2(64 CHAR)` default `UNKNOWN`; FK to `CONNECTIVITY_STATES.CODE`. |
| `SOS_REPORTS` | `TRANSPORT_CODE` | Nullable `VARCHAR2(64 CHAR)` default `HTTPS`; FK to `TRANSPORT_METHODS.CODE`. |
| `SOS_REPORTS` | `BARANGAY_ID` | Nullable `NUMBER`; FK to `BARANGAYS.BARANGAY_ID`; M2 classification may be manual or seeded. |
| `INCIDENTS` | `BARANGAY_ID` | Nullable `NUMBER`; FK to `BARANGAYS.BARANGAY_ID`; reference classification only in M2. |

M2 also adds a foreign key, without adding a column, from the existing
`SOS_REPORTS.EMERGENCY_TYPE` column to `SOS_EMERGENCY_TYPES.CODE`.

## M2 foreign-key inventory

The following inventory mirrors the named constraints in schema fragments
004–006, including the four nullable audit-ownership relationships that are
not domain joins.

| Fragment | Constraint | Child column(s) -> parent column |
| --- | --- | --- |
| 004 | `RQC_M2_DISTRICTS_SOURCE_FK` | `QC_DISTRICTS.DATASET_SOURCE_ID` -> `DATASET_SOURCES.DATASET_SOURCE_ID` |
| 004 | `RQC_M2_BARANGAYS_DISTRICT_FK` | `BARANGAYS.DISTRICT_NO` -> `QC_DISTRICTS.DISTRICT_NO` |
| 004 | `RQC_M2_BARANGAYS_SOURCE_FK` | `BARANGAYS.DATASET_SOURCE_ID` -> `DATASET_SOURCES.DATASET_SOURCE_ID` |
| 004 | `RQC_M2_BARANGAYS_CBY_FK` | `BARANGAYS.CREATED_BY_USER_ID` -> `USERS.USER_ID` |
| 004 | `RQC_M2_BARANGAYS_UBY_FK` | `BARANGAYS.UPDATED_BY_USER_ID` -> `USERS.USER_ID` |
| 004 | `RQC_M2_ALIASES_BARANGAY_FK` | `BARANGAY_ALIASES.BARANGAY_ID` -> `BARANGAYS.BARANGAY_ID` |
| 004 | `RQC_M2_HOSPITALS_BARANGAY_FK` | `HOSPITALS.BARANGAY_ID` -> `BARANGAYS.BARANGAY_ID` |
| 004 | `RQC_M2_HOSPITALS_SOURCE_FK` | `HOSPITALS.DATASET_SOURCE_ID` -> `DATASET_SOURCES.DATASET_SOURCE_ID` |
| 004 | `RQC_M2_PUBSITE_DIST_FK` | `PUBLIC_EVACUATION_SITES.DISTRICT_NO` -> `QC_DISTRICTS.DISTRICT_NO` |
| 004 | `RQC_M2_PUBSITE_BAR_FK` | `PUBLIC_EVACUATION_SITES.BARANGAY_ID` -> `BARANGAYS.BARANGAY_ID` |
| 004 | `RQC_M2_PUBLIC_SITES_SOURCE_FK` | `PUBLIC_EVACUATION_SITES.DATASET_SOURCE_ID` -> `DATASET_SOURCES.DATASET_SOURCE_ID` |
| 004 | `RQC_M2_EVC_HAZARDS_CENTER_FK` | `EVACUATION_CENTER_HAZARDS.EVACUATION_CENTER_ID` -> `EVACUATION_CENTERS.EVACUATION_CENTER_ID` |
| 004 | `RQC_M2_EVC_HAZARDS_TYPE_FK` | `EVACUATION_CENTER_HAZARDS.INCIDENT_TYPE_CODE` -> `INCIDENT_TYPES.CODE` |
| 005 | `RQC_M2_EVC_PUBLIC_SITE_FK` | `EVACUATION_CENTERS.PUBLIC_SITE_ID` -> `PUBLIC_EVACUATION_SITES.PUBLIC_SITE_ID` |
| 005 | `RQC_M2_EVC_BARANGAY_FK` | `EVACUATION_CENTERS.BARANGAY_ID` -> `BARANGAYS.BARANGAY_ID` |
| 005 | `RQC_M2_SOS_MAP_SOS_FK` | `SOS_TO_INCIDENT_TYPE_MAP.SOS_EMERGENCY_TYPE_CODE` -> `SOS_EMERGENCY_TYPES.CODE` |
| 005 | `RQC_M2_SOS_MAP_INCIDENT_FK` | `SOS_TO_INCIDENT_TYPE_MAP.INCIDENT_TYPE_CODE` -> `INCIDENT_TYPES.CODE` |
| 005 | `RQC_M2_SOS_TYPE_FK` | `SOS_REPORTS.EMERGENCY_TYPE` -> `SOS_EMERGENCY_TYPES.CODE` |
| 005 | `RQC_M2_SOS_CONNECTIVITY_FK` | `SOS_REPORTS.CONNECTIVITY_CODE` -> `CONNECTIVITY_STATES.CODE` |
| 005 | `RQC_M2_SOS_TRANSPORT_FK` | `SOS_REPORTS.TRANSPORT_CODE` -> `TRANSPORT_METHODS.CODE` |
| 005 | `RQC_M2_SOS_BARANGAY_FK` | `SOS_REPORTS.BARANGAY_ID` -> `BARANGAYS.BARANGAY_ID` |
| 005 | `RQC_M2_INCIDENT_BARANGAY_FK` | `INCIDENTS.BARANGAY_ID` -> `BARANGAYS.BARANGAY_ID` |
| 006 | `RQC_M2_ALLOCATIONS_DISPATCH_FK` | `DISPATCH_RESOURCE_ALLOCATIONS.DISPATCH_ID` -> `DISPATCHES.DISPATCH_ID` |
| 006 | `RQC_M2_ALLOC_INV_FK` | `DISPATCH_RESOURCE_ALLOCATIONS.INVENTORY_ID` -> `RESOURCE_INVENTORY.INVENTORY_ID` |
| 006 | `RQC_M2_ALLOCATIONS_STATUS_FK` | `DISPATCH_RESOURCE_ALLOCATIONS.STATUS_CODE` -> `RESOURCE_ALLOCATION_STATUSES.CODE` |
| 006 | `RQC_M2_ALLOCATIONS_CBY_FK` | `DISPATCH_RESOURCE_ALLOCATIONS.CREATED_BY_USER_ID` -> `USERS.USER_ID` |
| 006 | `RQC_M2_ALLOCATIONS_UBY_FK` | `DISPATCH_RESOURCE_ALLOCATIONS.UPDATED_BY_USER_ID` -> `USERS.USER_ID` |

## Boundary and normalization decisions

| Decision | M2 treatment |
| --- | --- |
| Additive foundation | M1 remains the base. M2 uses new tables and nullable additions to preserve existing M1 rows and semantics. |
| Canonical barangay identity | `BARANGAYS.PSGC_10_CODE` is the canonical public identity; source/display variants are reconciled explicitly in `BARANGAY_ALIASES`, never by fuzzy text joins. |
| Public source versus operational subset | `PUBLIC_EVACUATION_SITES` preserves the full source catalog and duplicate traceability; `EVACUATION_CENTERS` is the smaller operational subset whose capacity/occupancy may be synthetic and must be marked. |
| SOS identity and context | `CLIENT_REPORT_ID` is the unique mobile idempotency identity; `SOS_REFERENCE` remains the server-facing reference. Connectivity, transport, and barangay are optional context fields. |
| Data-driven SOS mapping | `SOS_TO_INCIDENT_TYPE_MAP` keeps emergency-to-incident mapping in a keyed junction instead of duplicating policy in callers. |
| Reservation bridge | `DISPATCH_RESOURCE_ALLOCATIONS` links a dispatch to inventory with positive quantities and unique `(DISPATCH_ID, INVENTORY_ID)` pairs. Strong high-contention concurrency hardening remains M8. |
| Spatial boundary | M2 stores verified point latitude/longitude and `MDSYS.SDO_GEOMETRY` where the schema requires it. It creates no spatial indexes or polygons and performs no point-in-polygon, nearest-neighbor, radius, or clustering behavior; those remain M7. |

The ERD and source links were validated statically; Mermaid rendering is not
claimed as visually observed.
