# ResQCity Milestone 1 core ERD

Status: finalized relational foundation for Milestone 1.

The model separates citizen-submitted reports from operator-managed incidents, then relates response resources, dispatches, evidence, and audit records through explicit foreign keys. All identifiers are uppercase Oracle identifiers; the physical schema is owned by `RESQCITY_APP`.

## Core entity relationship diagram

```mermaid
erDiagram
    USERS ||--o| CITIZENS : "owns profile"
    CITIZENS ||--o{ DEVICES : "registers"
    DEVICES ||--o{ SOS_REPORTS : "submits"
    INCIDENTS ||--o{ INCIDENT_REPORT_LINKS : "links"
    SOS_REPORTS ||--o{ INCIDENT_REPORT_LINKS : "supports"
    INCIDENTS ||--o{ INCIDENT_STATUS_HISTORY : "records status"
    USERS ||--o{ INCIDENT_STATUS_HISTORY : "changes"
    RESPONDER_TEAMS ||--o{ RESPONDERS : "organizes"
    USERS ||--o| RESPONDERS : "may identify"
    RESPONDERS ||--o{ RESPONDER_CAPABILITIES : "has"
    VEHICLE_STATUSES ||--o{ VEHICLES : "classifies"
    RESPONDER_TEAMS ||--o{ VEHICLES : "operates"
    RESPONDER_CAPABILITY_TYPES ||--o{ RESPONDER_CAPABILITIES : "defines"
    INCIDENTS ||--o{ DISPATCHES : "needs"
    RESPONDER_TEAMS ||--o{ DISPATCHES : "receives"
    RESPONDERS ||--o{ DISPATCHES : "performs"
    VEHICLES ||--o{ DISPATCHES : "supports"
    EVACUATION_CENTERS ||--o{ RESOURCE_INVENTORY : "holds"
    RESPONDER_TEAMS ||--o{ RESOURCE_INVENTORY : "holds"
    RESOURCES ||--o{ RESOURCE_INVENTORY : "stocked as"
    RESOURCE_INVENTORY ||--o{ RESOURCE_MOVEMENTS : "records"
    RESOURCES ||--o{ RESOURCE_MOVEMENTS : "moves"
    INCIDENTS ||--o{ VERIFICATION_EVIDENCE : "is verified by"
    SOS_REPORTS ||--o{ VERIFICATION_EVIDENCE : "may source"
    USERS ||--o{ AUDIT_LOG : "acts"

    USERS {
        number USER_ID PK
        varchar USERNAME UK
        varchar EMAIL UK
        varchar ROLE_CODE FK
        varchar STATUS_CODE FK
        timestamptz CREATED_AT
        timestamptz UPDATED_AT
    }
    CITIZENS {
        number CITIZEN_ID PK
        number USER_ID FK_UK
        varchar CITIZEN_CODE UK
        varchar DISPLAY_NAME
    }
    DEVICES {
        number DEVICE_ID PK
        number CITIZEN_ID FK
        varchar INSTALLATION_ID UK
        varchar PLATFORM
        varchar STATUS_CODE FK
    }
    SOS_REPORTS {
        number SOS_REPORT_ID PK
        number DEVICE_ID FK
        varchar SOS_REFERENCE UK
        varchar EMERGENCY_TYPE
        number PEOPLE_COUNT
        geometry LOCATION
        timestamptz REPORTED_AT
        varchar STATUS_CODE FK
    }
    INCIDENTS {
        number INCIDENT_ID PK
        varchar INCIDENT_REFERENCE UK
        varchar INCIDENT_TYPE_CODE FK
        varchar TITLE
        varchar STATUS_CODE FK
        varchar PRIORITY_CODE FK
        geometry LOCATION
        timestamptz OPENED_AT
    }
    INCIDENT_REPORT_LINKS {
        number INCIDENT_ID PK_FK
        number SOS_REPORT_ID PK_FK
        varchar LINK_TYPE
        timestamptz LINKED_AT
    }
    INCIDENT_STATUS_HISTORY {
        number STATUS_HISTORY_ID PK
        number INCIDENT_ID FK
        varchar STATUS_CODE FK
        varchar PRIOR_STATUS_CODE FK
        timestamptz CHANGED_AT
    }
    RESPONDER_TEAMS {
        number TEAM_ID PK
        varchar TEAM_CODE UK
        varchar TEAM_NAME
        varchar STATUS_CODE FK
    }
    RESPONDERS {
        number RESPONDER_ID PK
        number USER_ID FK_UK
        varchar RESPONDER_CODE UK
        varchar DISPLAY_NAME
        number TEAM_ID FK
        varchar STATUS_CODE FK
    }
    RESPONDER_CAPABILITIES {
        number RESPONDER_ID PK_FK
        varchar CAPABILITY_TYPE_CODE PK_FK
        number PROFICIENCY_LEVEL
    }
    VEHICLES {
        number VEHICLE_ID PK
        varchar VEHICLE_CODE UK
        varchar VEHICLE_TYPE
        varchar PLATE_NUMBER UK
        number TEAM_ID FK
        varchar STATUS_CODE FK
    }
    EVACUATION_CENTERS {
        number EVACUATION_CENTER_ID PK
        varchar CENTER_CODE UK
        varchar CENTER_NAME
        varchar ADDRESS_TEXT
        varchar STATUS_CODE FK
        number CAPACITY
        number OCCUPIED_CAPACITY
        geometry LOCATION
    }
    RESOURCES {
        number RESOURCE_ID PK
        varchar RESOURCE_CODE UK
        varchar RESOURCE_NAME
        varchar CATEGORY_CODE FK
        varchar UNIT_OF_MEASURE
        number MINIMUM_STOCK
    }
    RESOURCE_INVENTORY {
        number INVENTORY_ID PK
        number RESOURCE_ID FK
        number EVACUATION_CENTER_ID FK
        number TEAM_ID FK
        number QUANTITY_ON_HAND
        number QUANTITY_RESERVED
    }
    RESOURCE_MOVEMENTS {
        number RESOURCE_MOVEMENT_ID PK
        varchar MOVEMENT_REFERENCE UK
        number RESOURCE_ID FK
        number INVENTORY_ID FK
        varchar MOVEMENT_TYPE_CODE FK
        number QUANTITY
        timestamptz MOVED_AT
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
    }
    VERIFICATION_EVIDENCE {
        number EVIDENCE_ID PK
        number INCIDENT_ID FK
        number SOS_REPORT_ID FK
        varchar SOURCE_TYPE_CODE FK
        varchar SOURCE_REFERENCE
        geometry LOCATION
        number DISTANCE_FROM_INCIDENT
        varchar RELIABILITY_CLASS_CODE FK
    }
    AUDIT_LOG {
        number AUDIT_ID PK
        varchar ENTITY_TYPE
        number ENTITY_ID
        varchar ACTION_TYPE
        number ACTOR_USER_ID FK
        timestamptz OCCURRED_AT
        clob OLD_VALUES_JSON
        clob NEW_VALUES_JSON
    }
```

The diagram’s status relationships are implemented through reference tables rather than repeating status text in every domain row. The reference tables are `APP_ROLES`, `USER_STATUSES`, `DEVICE_STATUSES`, `SOS_STATUSES`, `INCIDENT_TYPES`, `INCIDENT_STATUSES`, `PRIORITY_LEVELS`, `RESPONDER_STATUSES`, `TEAM_STATUSES`, `VEHICLE_STATUSES`, `EVACUATION_CENTER_STATUSES`, `RESOURCE_CATEGORIES`, `RESOURCE_MOVEMENT_TYPES`, `DISPATCH_STATUSES`, `EVIDENCE_SOURCE_TYPES`, `RELIABILITY_CLASSES`, and `RESPONDER_CAPABILITY_TYPES`. `RESQCITY_SCHEMA_MIGRATIONS` records applied versioned migrations.

## Entity and purpose summary

| Entity | Purpose | Key and relationship anchor |
| --- | --- | --- |
| `USERS` | Application identities and roles | `USER_ID`; self-referencing audit users |
| `CITIZENS` | Citizen profile attached to a user | `CITIZEN_ID`; unique `USER_ID` |
| `DEVICES` | Registered reporting installations | `DEVICE_ID`; `CITIZEN_ID` |
| `SOS_REPORTS` | Raw emergency reports from devices | `SOS_REPORT_ID`; `DEVICE_ID` |
| `INCIDENTS` | Operator-managed operational cases | `INCIDENT_ID`; incident type/status/priority |
| `INCIDENT_REPORT_LINKS` | Many-to-many report-to-incident links | composite `INCIDENT_ID` + `SOS_REPORT_ID` |
| `INCIDENT_STATUS_HISTORY` | Append-only incident status changes | `STATUS_HISTORY_ID`; `INCIDENT_ID` |
| `RESPONDER_TEAMS` | Operational responder groups | `TEAM_ID`; `TEAM_CODE` |
| `RESPONDERS` | People who can receive assignments | `RESPONDER_ID`; optional `USER_ID`, `TEAM_ID` |
| `RESPONDER_CAPABILITIES` | Responder capability junction | composite responder/capability key |
| `VEHICLES` | Dispatchable response vehicles | `VEHICLE_ID`; optional `TEAM_ID` |
| `EVACUATION_CENTERS` | Evacuation facilities and capacity | `EVACUATION_CENTER_ID`; `CENTER_CODE` |
| `RESOURCES` | Resource master data | `RESOURCE_ID`; category and unit |
| `RESOURCE_INVENTORY` | Resource quantities by center or team | `INVENTORY_ID`; XOR holder relationship |
| `RESOURCE_MOVEMENTS` | Inventory movement ledger | `RESOURCE_MOVEMENT_ID`; inventory/resource |
| `DISPATCHES` | Assignments linking incidents to response assets | `DISPATCH_ID`; incident/team/responder/vehicle |
| `VERIFICATION_EVIDENCE` | Provenance attached to incidents | `EVIDENCE_ID`; source and reliability |
| `AUDIT_LOG` | Immutable change/audit payload record | `AUDIT_ID`; entity/action/actor |

## Normalization and integrity decisions

- The model is in 3NF: each table represents one domain fact, status/category labels live in keyed reference tables, and many-to-many relationships use junction tables rather than repeated columns.
- Citizen identity, reporting device, SOS report, and operational incident remain separate so raw reports can be linked to one or more incidents without copying report data.
- Resource master data is separated from holder-specific inventory and movement history. `RESOURCE_INVENTORY` enforces exactly one evacuation-center or responder-team holder with an XOR check and a function-based uniqueness index.
- Coordinates are stored as validated latitude/longitude values plus `MDSYS.SDO_GEOMETRY` where location is part of the domain record. M1 deliberately creates no spatial domain indexes or `USER_SDO_GEOM_METADATA`; later spatial work owns that deployment decision.
- Business keys (`USERNAME`, codes, and references) have named unique constraints. Numeric surrogate IDs are generated by default as Oracle identities.
- Required mutable domain tables expose `CREATED_AT`, `UPDATED_AT`, `CREATED_BY_USER_ID`, and `UPDATED_BY_USER_ID`; timestamp columns default to `SYSTIMESTAMP`, and audit-user columns reference `USERS` where applicable.
- JSON audit payloads use separate enabled and validated `IS JSON` checks for old, new, and optional metadata values.

## Index and audit policy

`003_m1_indexes.sql` ensures every single-column foreign key is led by a valid B-tree index and creates the initial retrieval paths: SOS status/reported time, incident status/priority/opened time, status history incident/time, responder team/status, vehicle team/status, dispatch incident/status/requested time, evidence incident/retrieved time, inventory holder/resource, movement inventory/time, and audit entity/time. Primary-key and unique indexes provide the FK support when they already lead with the referenced column (including the one-to-one `CITIZENS.USER_ID` and `RESPONDERS.USER_ID` keys); explicit support indexes are retained where a query or FK needs a different leading column.

M1 audit fields capture row ownership and update provenance, while `AUDIT_LOG` stores entity/action events and JSON snapshots. No triggers or PL/SQL business packages are introduced yet, so writing audit events is an application/business-logic responsibility in later milestones.

## Migration order and boundaries

[`database/migrations/001_m1_oracle_foundation.sql`](../../database/migrations/001_m1_oracle_foundation.sql) is the only M1 entrypoint. Its fail-fast preflight confirms `RESQCITY_APP` exists and rejects any partial or overlapping target state. It then includes, in order:

1. `database/schema/001_m1_reference_tables.sql` — ledger, reference structures, deterministic codes;
2. `database/schema/002_m1_core_tables.sql` — 18 core tables and relationships;
3. `database/schema/003_m1_indexes.sql` — FK-supporting and operational retrieval indexes;
4. `database/views/001_m1_operational_views.sql` — four valid read models.

The ledger receives version `1` only after all four stages finish. The live contract is [`database/tests/001_m1_schema_contract.sql`](../../database/tests/001_m1_schema_contract.sql), which uses a savepoint-scoped fixture and rolls its writes back.

Milestone 1 intentionally does not include PL/SQL business procedures/packages, scenario seed data, API or UI integration, graph/vector/RAG/AI behavior, authentication implementation, deployment, or production spatial indexing. Those are later milestones and must not be inferred from this foundation.
