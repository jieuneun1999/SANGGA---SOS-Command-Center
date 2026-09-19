# ResQCity Milestone 6–8 operational core ERD

**Status:** additive M6–M8 relational/spatial delta; live Oracle contracts
verified locally; no authoritative barangay polygons are seeded

**Date:** 2026-09-20 (Asia/Manila)

The M1 and M2 ERDs remain the authoritative relational base. This document is
the additive M6–M8 delta: it records only the persistent entities, columns, and
foreign-key relationships introduced by schema fragments 008 and 009. Existing
M1/M2 entities and relationships remain authoritative in their base ERDs and
are not recreated here.

## Authoritative sources

- [`m1-core-erd.md`](m1-core-erd.md)
- [`m2-operational-erd.md`](m2-operational-erd.md)
- [`008_m6_m8_auth_and_idempotency.sql`](../../database/schema/008_m6_m8_auth_and_idempotency.sql)
- [`009_m7_spatial.sql`](../../database/schema/009_m7_spatial.sql)
- [`003_m6_m8_operational_core.sql`](../../database/migrations/003_m6_m8_operational_core.sql)
- [`M6–M8 operational response core implementation plan`](../../implementation/ResQCity_M6-M8_Operational_Response_Core_Implementation_Plan.md)
- [`Frozen implementation concept`](../../implementation/ResQCity_Project_Concept_Frozen_Implementation.md)
- [`Canonical project state`](../../state.md)

## Additive persistent relationship delta

The graph draws only persistent relationship changes from 008/009. Spatial
metadata registrations and domain indexes are deployment structures, not ER
relationships, so they are documented separately below.

```mermaid
erDiagram
    USERS ||--o{ IDEMPOTENCY_COMMANDS : "actor command"
    BARANGAYS ||--o| BARANGAY_BOUNDARIES : "one boundary"
    DATASET_SOURCES ||--o{ BARANGAY_BOUNDARIES : "boundary provenance"

    USERS {
        number USER_ID PK
        varchar PASSWORD_HASH
    }
    IDEMPOTENCY_COMMANDS {
        varchar IDEMPOTENCY_KEY PK
        varchar COMMAND_TYPE
        number ACTOR_USER_ID FK
        varchar REQUEST_FINGERPRINT
        varchar CORRELATION_ID
        varchar STATUS_CODE
        varchar RESULT_ENTITY_TYPE
        number RESULT_ENTITY_ID
        varchar RESULT_STATUS_CODE
        number RESULT_HTTP_STATUS
        clob RESPONSE_JSON
        timestamptz CREATED_AT
        timestamptz COMPLETED_AT
    }
    BARANGAYS {
        number BARANGAY_ID PK
    }
    BARANGAY_BOUNDARIES {
        number BARANGAY_BOUNDARY_ID PK
        number BARANGAY_ID FK, UK
        geometry GEOMETRY
        number DATASET_SOURCE_ID FK
        varchar SOURCE_FEATURE_ID
        timestamptz SOURCE_UPDATED_AT
        timestamptz CREATED_AT
        timestamptz UPDATED_AT
    }
    DATASET_SOURCES {
        number DATASET_SOURCE_ID PK
    }
    RESPONDER_TEAMS {
        number TEAM_ID PK
        geometry LOCATION
    }
```

`USERS ||--o{ IDEMPOTENCY_COMMANDS` means one user may own zero or many
commands through the mandatory `ACTOR_USER_ID` foreign key. The unique
`BARANGAY_BOUNDARIES.BARANGAY_ID` makes `BARANGAYS ||--o| BARANGAY_BOUNDARIES`
one barangay to zero or one boundary. The mandatory
`BARANGAY_BOUNDARIES.DATASET_SOURCE_ID` foreign key permits one dataset source
to provenance zero or many boundaries. `RESPONDER_TEAMS.LOCATION` has no
foreign key and no ER relationship; it is a spatial attribute only.

## New M8 entity: `IDEMPOTENCY_COMMANDS`

This table is the globally unique command identity and completed-result record
for consequential dispatch commands. Its exact columns are:

| Column | Definition and constraint |
| --- | --- |
| `IDEMPOTENCY_KEY` | `VARCHAR2(36 CHAR)`; primary key `RQC_M8_IDEMPOTENCY_PK`; `RQC_M8_IDEMPOTENCY_KEY_UUID_CK` requires the UUID shape, version nibble `[1-8]`, and variant nibble `[89ABab]`. |
| `COMMAND_TYPE` | `VARCHAR2(64 CHAR)`; `RQC_M8_IDEMPOTENCY_COMMAND_NN` and `RQC_M8_IDEMPOTENCY_COMMAND_CK`; allowed values are `DISPATCH_CREATE_RECOMMENDATION`, `DISPATCH_APPROVE`, `DISPATCH_EN_ROUTE`, `DISPATCH_ARRIVED`, `DISPATCH_COMPLETE`, and `DISPATCH_CANCEL`. |
| `ACTOR_USER_ID` | `NUMBER`; `RQC_M8_IDEMPOTENCY_ACTOR_NN`; `RQC_M8_IDEMPOTENCY_ACTOR_FK` to `USERS.USER_ID`. The actor is resolved from authenticated request context. |
| `REQUEST_FINGERPRINT` | `VARCHAR2(64 CHAR)`; `RQC_M8_IDEMPOTENCY_FINGERPRINT_NN` and `RQC_M8_IDEMPOTENCY_FINGERPRINT_CK` require exactly 64 hexadecimal characters. |
| `CORRELATION_ID` | `VARCHAR2(128 CHAR)`; `RQC_M8_IDEMPOTENCY_CORRELATION_NN`. |
| `STATUS_CODE` | `VARCHAR2(16 CHAR)`; default `STARTED`; `RQC_M8_IDEMPOTENCY_STATUS_NN` and `RQC_M8_IDEMPOTENCY_STATUS_CK` allow only `STARTED` or `COMPLETED`. |
| `RESULT_ENTITY_TYPE` | Nullable `VARCHAR2(64 CHAR)`; when completed, `RQC_M8_IDEMPOTENCY_RESULT_CK` requires `DISPATCH`. |
| `RESULT_ENTITY_ID` | Nullable `NUMBER`; when completed, `RQC_M8_IDEMPOTENCY_RESULT_CK` requires a non-null value greater than zero. |
| `RESULT_STATUS_CODE` | Nullable `VARCHAR2(64 CHAR)`; required when completed by `RQC_M8_IDEMPOTENCY_RESULT_CK`. |
| `RESULT_HTTP_STATUS` | Nullable `NUMBER(3)`; when completed, `RQC_M8_IDEMPOTENCY_RESULT_CK` requires a value from 200 through 299. |
| `RESPONSE_JSON` | Nullable `CLOB`; `RQC_M8_IDEMPOTENCY_RESPONSE_JSON_CK` requires JSON, and `RQC_M8_IDEMPOTENCY_RESULT_CK` requires it when completed. |
| `CREATED_AT` | `TIMESTAMP(6) WITH TIME ZONE`; default `SYSTIMESTAMP`; `RQC_M8_IDEMPOTENCY_CREATED_NN`. |
| `COMPLETED_AT` | Nullable `TIMESTAMP(6) WITH TIME ZONE`; required when completed by `RQC_M8_IDEMPOTENCY_RESULT_CK`. |

The result check is state-shaped: a `STARTED` row has every result field and
`COMPLETED_AT` null; a `COMPLETED` row has the dispatch result, successful HTTP
status, JSON response, and completion timestamp. The caller inserts and
completes the row in one transaction, so a committed `STARTED` row is invalid
under the migration contract. The supporting index
`RQC_M8_IDEMPOTENCY_ACTOR_IX` covers `(ACTOR_USER_ID, CREATED_AT)`.

The actor, request fingerprint, correlation ID, and stored response establish
command provenance at the application/database boundary. The table does not
replace the operational `DISPATCHES` entity; it records command identity and
the result needed to make retries safe.

## New M7 entity: `BARANGAY_BOUNDARIES`

`BARANGAYS` remains the stable canonical identity. `BARANGAY_BOUNDARIES` is a
separate, boundary-ready geometry/provenance table so an authoritative public
polygon source can be imported or replaced without changing barangay identity.

| Column | Definition and constraint |
| --- | --- |
| `BARANGAY_BOUNDARY_ID` | `NUMBER GENERATED BY DEFAULT ON NULL AS IDENTITY`; primary key `RQC_M7_BOUNDARIES_PK`. |
| `BARANGAY_ID` | `NUMBER`; `RQC_M7_BOUNDARIES_BARANGAY_NN`; unique constraint `RQC_M7_BOUNDARIES_BARANGAY_UK`; foreign key `RQC_M7_BOUNDARIES_BARANGAY_FK` to `BARANGAYS.BARANGAY_ID`. |
| `GEOMETRY` | `MDSYS.SDO_GEOMETRY`; `RQC_M7_BOUNDARIES_GEOMETRY_NN`; `RQC_M7_BOUNDARIES_SRID_CK` requires non-null `SDO_SRID = 4326`. The Spatial layer is indexed as `MULTIPOLYGON`; the table check itself is the SRID check. |
| `DATASET_SOURCE_ID` | `NUMBER`; `RQC_M7_BOUNDARIES_SOURCE_NN`; foreign key `RQC_M7_BOUNDARIES_SOURCE_FK` to `DATASET_SOURCES.DATASET_SOURCE_ID`. |
| `SOURCE_FEATURE_ID` | `VARCHAR2(256 CHAR)`; `RQC_M7_BOUNDARIES_FEATURE_NN`; source feature identifier for traceability. |
| `SOURCE_UPDATED_AT` | Nullable `TIMESTAMP(6) WITH TIME ZONE`; source-provided update time. |
| `CREATED_AT` | `TIMESTAMP(6) WITH TIME ZONE`; default `SYSTIMESTAMP`; `RQC_M7_BOUNDARIES_CREATED_NN`. |
| `UPDATED_AT` | `TIMESTAMP(6) WITH TIME ZONE`; default `SYSTIMESTAMP`; `RQC_M7_BOUNDARIES_UPDATED_NN`. |

The unique barangay key permits at most one persisted boundary per barangay;
the non-null source and feature fields make provenance part of the row rather
than an inferred text join. No authoritative barangay polygon rows are seeded
by 009. No fabricated polygon is claimed: `BARANGAY_BOUNDARIES` remains empty
until authoritative sourced polygons are imported.

## Added columns on existing M1/M2 entities

| Entity | Added column | Exact definition and behavior |
| --- | --- | --- |
| `USERS` | `PASSWORD_HASH` | Nullable `VARCHAR2(255 CHAR)`, added by 008. The migration postflight requires `VARCHAR2`, character length 255, character semantics, and nullable `Y`; no literal credential value is part of this ERD. |
| `RESPONDER_TEAMS` | `LOCATION` | Nullable `MDSYS.SDO_GEOMETRY`, added by 009. When both legacy `BASE_LONGITUDE` and `BASE_LATITUDE` are non-null, migration DML derives a point with `SDO_GTYPE = 2001` and `SDO_SRID = 4326`, using longitude then latitude. `RQC_M7_TEAMS_LOCATION_CK` permits null or requires that point type and SRID. It has no foreign key or relationship. |

## Spatial metadata and index layers

009 registers each listed geometry through
`MDSYS.SDO_UTIL.INSERT_SDO_GEOM_METADATA` with longitude dimensions `-180` to
`180`, latitude dimensions `-90` to `90`, tolerance `0.000001`, and SRID
`4326`. Each corresponding index is `MDSYS.SPATIAL_INDEX_V2`:

| Metadata target | Index | `layer_gtype` | SRID |
| --- | --- | --- | --- |
| `SOS_REPORTS.LOCATION` | `RQC_M7_SOS_LOCATION_SX` | `POINT` | `4326` |
| `INCIDENTS.LOCATION` | `RQC_M7_INCIDENTS_LOCATION_SX` | `POINT` | `4326` |
| `EVACUATION_CENTERS.LOCATION` | `RQC_M7_EVC_LOCATION_SX` | `POINT` | `4326` |
| `VERIFICATION_EVIDENCE.LOCATION` | `RQC_M7_EVIDENCE_LOCATION_SX` | `POINT` | `4326` |
| `HOSPITALS.LOCATION` | `RQC_M7_HOSPITALS_LOCATION_SX` | `POINT` | `4326` |
| `PUBLIC_EVACUATION_SITES.LOCATION` | `RQC_M7_PUBS_LOCATION_SX` | `POINT` | `4326` |
| `RESPONDER_TEAMS.LOCATION` | `RQC_M7_TEAMS_LOCATION_SX` | `POINT` | `4326` |
| `BARANGAY_BOUNDARIES.GEOMETRY` | `RQC_M7_BOUNDARY_GEOMETRY_SX` | `MULTIPOLYGON` | `4326` |

These eight metadata/index layers support Spatial operations but are not
persistent entity relationships and must not be read as additional ERD edges.

## Migration-only helper and verification boundary

`RQC_M7_REGISTER_METADATA_TMP` is a temporary owner-owned procedure created,
executed, and dropped inside migration 003 to register the eight metadata rows.
It is migration-only and is not a persistent ERD entity.

The guarded migration has now been applied once to the active local
`FREEPDB1` environment and the read-only contracts `005`, `006`, and `007`
pass. Postflight readback confirms migration version 3 exactly once, eight
Spatial metadata rows, eight valid `SPATIAL_INDEX_V2` indexes, zero invalid
owner objects, zero temporary helper objects, and zero temporary owner
privileges. `BARANGAY_BOUNDARIES` remains intentionally empty and the
contract reports `NO_BOUNDARY_DATA`; no fabricated polygon is claimed.
This ERD still does not claim production deployment or release. No credential,
token, or secret value is recorded here.
