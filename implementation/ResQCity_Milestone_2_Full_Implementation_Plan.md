# ResQCity — Milestone 2 Full Implementation Plan

**Document type:** Additive Milestone 2 execution specification
**Repository:** `jieuneun1999/ResQCity`
**Baseline:** `main` after verified Milestones 0 and 1
**Prepared:** 2026-09-02 (Asia/Manila)
**Status:** Ready for owner authorization and Codex implementation

> This document does **not** replace or modify `ResQCity_Project_Concept_Frozen_Implementation.md`. The frozen implementation document remains the governing project plan. This document only expands the already-frozen Milestone 2 so it can be implemented completely and deterministically against the repository's verified Milestone 1 state.

---

## 1. Governing Milestone 2 Scope

The original frozen Milestone 2 remains unchanged:

> **Milestone 2 — Database Logic, PL/SQL, Transactions, and Seed Data**
>
> Implement the most important DBMS behavior before AI or external APIs.
>
> Tasks:
> - write core SQL queries;
> - create views for common operational retrieval;
> - create initial PL/SQL procedures/packages;
> - implement controlled state transitions;
> - implement transaction-safe dispatch/resource updates;
> - establish audit/history writing behavior;
> - seed a realistic academic Quezon City dataset.
>
> Seed data should include a controlled set of:
> - barangays/geographic areas;
> - responder teams;
> - responders/capabilities;
> - vehicles;
> - evacuation centers;
> - hospitals where needed for the map;
> - resources/inventory;
> - sample incidents and reports.
>
> **Exit criterion:** Oracle alone can represent and safely change the main operational state of the prototype.

Everything below exists only to make those requirements precise enough to implement without Codex inventing architecture or silently pulling later milestones forward.

---

# 2. Starting State That Must Be Preserved

Milestone 2 starts from the verified Milestone 1 release. Do not rebuild Milestone 1 from scratch.

The current Oracle foundation already contains the following 18 core tables:

```text
USERS
CITIZENS
DEVICES
SOS_REPORTS
INCIDENTS
INCIDENT_REPORT_LINKS
INCIDENT_STATUS_HISTORY
RESPONDER_TEAMS
RESPONDERS
RESPONDER_CAPABILITIES
VEHICLES
EVACUATION_CENTERS
RESOURCES
RESOURCE_INVENTORY
RESOURCE_MOVEMENTS
DISPATCHES
VERIFICATION_EVIDENCE
AUDIT_LOG
```

The existing reference/ledger layer includes:

```text
RESQCITY_SCHEMA_MIGRATIONS
APP_ROLES
USER_STATUSES
DEVICE_STATUSES
SOS_STATUSES
INCIDENT_TYPES
INCIDENT_STATUSES
PRIORITY_LEVELS
RESPONDER_STATUSES
TEAM_STATUSES
VEHICLE_STATUSES
EVACUATION_CENTER_STATUSES
RESOURCE_CATEGORIES
RESOURCE_MOVEMENT_TYPES
DISPATCH_STATUSES
EVIDENCE_SOURCE_TYPES
RELIABILITY_CLASSES
RESPONDER_CAPABILITY_TYPES
```

The existing M1 operational views are:

```text
V_ACTIVE_INCIDENTS
V_AVAILABLE_RESPONDERS
V_EVACUATION_CAPACITY
V_RESOURCE_STOCK
```

The M1 schema, M1 migration, M1 schema contract, Oracle container, NestJS feasibility probe, n8n feasibility workflow, MapLibre shell, and Expo shell must remain valid after Milestone 2.

## 2.1 Existing reference codes are canonical

Do not invent replacements for the current reference values unless a new M2 reference domain is genuinely required.

### SOS statuses

```text
RECEIVED
VERIFIED
LINKED
CANCELLED
```

### Incident types

```text
RESCUE
FLOOD
FIRE
MEDICAL
EARTHQUAKE
OTHER
```

### Incident statuses

```text
OPEN
ACKNOWLEDGED
IN_PROGRESS
RESOLVED
CLOSED
```

### Priorities

```text
LOW
MEDIUM
HIGH
CRITICAL
```

### Responder statuses

```text
AVAILABLE
ASSIGNED
EN_ROUTE
ON_SCENE
OFF_DUTY
```

### Team statuses

```text
ACTIVE
DEPLOYED
UNAVAILABLE
```

### Vehicle statuses

```text
AVAILABLE
ASSIGNED
EN_ROUTE
MAINTENANCE
OUT_OF_SERVICE
```

### Evacuation-center statuses

```text
OPEN
FULL
CLOSED
```

### Resource categories

```text
MEDICAL
FOOD
WATER
SHELTER
EQUIPMENT
OTHER
```

### Resource movement types

```text
RECEIPT
ISSUE
TRANSFER_IN
TRANSFER_OUT
ADJUSTMENT
```

### Dispatch statuses

```text
RECOMMENDED
APPROVED
EN_ROUTE
ARRIVED
COMPLETED
CANCELLED
```

### Evidence source types

```text
CITIZEN_REPORT
OFFICIAL_ADVISORY
WEATHER_API
NEWS
PUBLIC_SOCIAL
SENSOR
OTHER
```

### Reliability classes

```text
HIGH
MEDIUM
LOW
UNVERIFIED
```

### Responder capability types

```text
MEDICAL
SEARCH_RESCUE
FIRE_SUPPRESSION
WATER_RESCUE
LOGISTICS
SECURITY
COMMUNICATIONS
```

---

# 3. Milestone 2 Completion Model

Milestone 2 should be executed as eight internal packets while still remaining one official project milestone.

```text
M2A  Read-only baseline and source preflight
 ↓
M2B  Public-data and data-contract freeze
 ↓
M2C  Additive schema delta
 ↓
M2D  Deterministic public + synthetic seed dataset
 ↓
M2E  Core SQL and operational views
 ↓
M2F  PL/SQL business packages + transactions + audit/history
 ↓
M2G  Database contracts and regression validation
 ↓
M2H  Documentation, state update, release boundary
```

No packet is allowed to begin Milestone 3 functionality.

---

# 4. M2A — Read-Only Baseline and Source Preflight

Before any DDL or seed work, Codex must inspect and report the following without changing anything:

1. Read `state.md`.
2. Read the original frozen implementation MD.
3. Read `docs/erd/m1-core-erd.md`.
4. Read the M1 migration, all M1 schema fragments, M1 views, and M1 contract test.
5. Confirm migration version `1` is present and version `2` is absent.
6. Confirm all currently expected M1 objects are valid.
7. Confirm the repository is clean or identify local changes before proceeding.
8. Confirm Oracle `FREEPDB1` and the existing `RESQCITY_APP` schema are reachable through the already-approved local setup.
9. Confirm no M2 target objects already exist from a partial attempt.
10. Re-fetch the official public sources listed in this document and compare them to the validation gates below.

### Stop conditions

Stop and report rather than guessing if any of the following occurs:

- M1 migration version is missing or inconsistent.
- An M1 object is invalid or unexpectedly changed.
- A proposed M2 target object already exists in an unexplained partial state.
- The official PSGC Quezon City barangay row count no longer matches the expected 142-row snapshot assumed by this plan.
- The public source cannot be interpreted reliably.
- A facility coordinate cannot be verified.
- A source name cannot be reconciled to a PSGC barangay without ambiguity.

---

# 5. M2B — Final Public-Data and Contract Freeze

Milestone 2 must distinguish three kinds of data.

## 5.1 Public reference data

These are real, source-backed records published by PSA or Quezon City Government.

```text
Quezon City districts
All Quezon City barangays
PSGC and correspondence codes
2024 POPCEN barangay populations
Barangay district membership
Optional barangay hall address
Government-owned hospitals in Quezon City
Official QC flood/fire evacuation-site catalog
Official QC earthquake evacuation locations
```

## 5.2 Synthetic operational data

These are realistic academic records created specifically for ResQCity and must never be represented as current QCDRRMO operational truth.

```text
Citizen demo accounts
Device installations
Responder teams
Responders
Capabilities/certification dates
Vehicles
Operational evacuation capacities and occupancies
Resource stock levels
Resource movements
Sample incidents
SOS reports
Dispatches
Dispatch resource reservations
Incident status history
Minimal synthetic verification evidence
Audit events
```

Every synthetic business identifier should use a deterministic prefix such as `SIM-` or `SYN-`.

## 5.3 Later runtime external evidence

Do **not** activate this in M2:

```text
Open-Meteo runtime calls
USGS runtime calls
GDACS runtime calls
PHIVOLCS runtime retrieval
PAGASA runtime retrieval
iRISE-UP runtime integration
live n8n evidence ingestion
```

Those belong to later milestones. Public web access in M2 is only for creating a static, versioned reference-data snapshot.

---

# 6. Final Quezon City Public Data Freeze

## 6.1 Primary official sources

### PSA — Quezon City PSGC barangays

Source:

`https://psa.gov.ph/classification/psgc/barangays/1381300000`

Expected current validation values at planning time:

```text
Quezon City 10-digit PSGC: 1381300000
Correspondence code:       137404000
Barangay rows:              142
Urban/Rural:                all Urban
Population basis:           2024 POPCEN
QC population checksum:     3,084,270
```

The source table provides for every barangay:

```text
PSGC name
10-digit PSGC code
correspondence code
urban/rural classification
2024 POPCEN population
```

The database must seed all 142 rows, not a subset.

### Quezon City Government Directory

Source:

`https://quezoncity.gov.ph/quezon-city-government-directory/`

Use this for:

```text
QC district membership
QC-preferred/display spelling
barangay hall address where useful
```

Do not ingest barangay emails, social links, or staff information just because they are available. They are unnecessary for the ResQCity operational model and change more frequently than the geographic reference data.

Expected district validation counts:

```text
District 1: 37 barangays
District 2:  5 barangays
District 3: 37 barangays
District 4: 38 barangays
District 5: 14 barangays
District 6: 11 barangays
--------------------------
Total:      142 barangays
```

### QC flood/fire evacuation centers

Source:

`https://quezoncity.gov.ph/qcitizen-guides/quezon-city-evacuation-centers/`

The page currently publishes district → barangay → facility rows and is the authoritative source snapshot for the academic public catalog.

Requirements:

- capture **every published row** into the source snapshot;
- preserve duplicate source rows in the raw snapshot;
- preserve original source spelling in a raw/source-name field;
- normalize only in the database/catalog layer;
- record the observed raw row count and content hash in the manifest;
- do not fabricate capacities or coordinates from this page because the page does not provide them.

### QC earthquake evacuation locations

Source:

`https://quezoncity.gov.ph/qcitizen-guides/qc-earthquake-evacuation-centers/`

Expected seven official rows:

| District | Official location | Official address/context |
| --- | --- | --- |
| 1 | Veterans Memorial Medical Center | North Avenue, Barangay Project 6 |
| 2 | Commonwealth Avenue (from Sandiganbayan to Litex) | Barangay Batasan Hills / Barangay Commonwealth |
| 3 | University of the Philippines Diliman Grounds | Barangay U.P. Campus |
| 4 | N. S. Amoranto Stadium | Roces Avenue, Barangay Paligsahan |
| 4 | Quezon Memorial Circle | Elliptical Road, Barangay Central, Diliman |
| 5 | Neopolitan Business District | Barangay Fairview |
| 6 | Manila Seedling Bank | EDSA corner Quezon Avenue |

These should exist in the public evacuation-site catalog even if a row is not suitable to become a point-based `EVACUATION_CENTERS` operational row. For example, the Commonwealth Avenue corridor is an evacuation location but is not naturally a single point facility.

### Government-owned hospitals in Quezon City

Source:

`https://quezoncity.gov.ph/qcitizen-guides/government-owned-hospitals-in-quezon-city/`

Seed all eleven current rows from the official guide.

#### LGU hospitals

| Facility | Official address |
| --- | --- |
| Novaliches District Hospital | 683 Quirino Highway, Barangay San Bartolome, Novaliches |
| Quezon City General Hospital | Seminary Road, Barangay Bahay Toro, Project 8 |
| Rosario Maclang Bautista General Hospital | IBP Road, Batasan Hills |

#### National-government hospitals located in QC

| Facility | Official address |
| --- | --- |
| National Children’s Hospital | 264 E. Rodriguez Sr. Avenue, Quezon City |
| Philippine Orthopedic Center | Maria Clara cor. Banawe Street |
| Quirino Memorial Medical Center | JP Rizal cor. P. Tuazon Streets, Project 4 |
| Lung Center of the Philippines | Quezon Avenue, Barangay Central, Diliman |
| Philippine Children’s Medical Center | Quezon Avenue cor. Sen. Miriam Defensor-Santiago Avenue, Bagong Pag-asa |
| National Kidney and Transplant Institute | East Avenue, Diliman |
| Philippine Heart Center | East Avenue, Diliman |
| East Avenue Medical Center | East Avenue, Diliman |

Institutional contact details may be retained if useful, but they are not a mandatory acceptance field. Names and official addresses are mandatory.

---

# 7. Barangay Name Reconciliation Rules

PSGC code is the canonical identity. Never join public datasets by fuzzy text alone.

The QC directory uses several display-name variants relative to PSA. M2 must create a deterministic alias/reconciliation layer.

Examples that must be handled explicitly include:

```text
PSA: Aurora                 ↔ QC display: Doña Aurora
PSA: Claro                  ↔ QC display: Quirino 3-B (Claro)
PSA: Sienna                 ↔ QC display: Siena
PSA: Balong Bato            ↔ QC display: Balon Bato
PSA: Saint Peter            ↔ QC display: St. Peter
PSA: Saint Ignatius         ↔ QC display: St. Ignatius
PSA: San Isidro             ↔ QC display: San Isidro Galas
PSA: Santa Cruz             ↔ QC display: Sta. Cruz
PSA: Santa Lucia            ↔ QC display: Sta. Lucia
PSA: Santa Monica           ↔ QC display: Sta. Monica
PSA: Santa Teresita         ↔ QC display: Sta. Teresita
PSA: Santo Cristo           ↔ QC display: Sto. Cristo
PSA: Santo Domingo          ↔ QC display: Sto. Domingo
PSA: Santo Niño             ↔ QC display: Sto. Niño
PSA: U.P. Campus            ↔ QC display: UP Campus
PSA: U.P. Village           ↔ QC display: UP Village
PSA: Duyan-duyan            ↔ QC display: Duyan-Duyan
PSA: Phil-Am                ↔ QC display: Phil-am
```

Important: source rendering/encoding errors must not be silently normalized by guess. If the PSA web rendering truncates or corrupts a name, verify against another official PSA/QC source before committing the canonical display value.

---

# 8. Public Source Snapshot Files

During M2 implementation, official web data must be converted into deterministic source snapshots committed to the repository.

Recommended files:

```text
database/seeds/source/
├── psa_qc_barangays_2026.csv
├── qc_barangay_districts_2026.csv
├── qc_government_hospitals_2025.csv
├── qc_evacuation_sites_flood_fire_2026.csv
└── qc_evacuation_sites_earthquake_2026.csv
```

Each file needs a source-manifest entry containing:

```text
dataset code
publisher
source title
source URL
source-as-of / page last-updated date when available
retrieved-at timestamp
raw row count
normalized row count
SHA-256 of committed snapshot
normalization notes
whether any field is synthetic
```

Runtime code must not scrape these pages during normal application operation.

---

# 9. M2C — Additive Schema Delta

Milestone 1 must not be dropped or recreated. M2 should be migration version `2` and should use additive `CREATE` / `ALTER TABLE ADD` / named constraints / indexes / `CREATE OR REPLACE VIEW` only where needed.

## 9.1 `DATASET_SOURCES`

Purpose: provenance for static public reference datasets and generated synthetic datasets. Do not overload `VERIFICATION_EVIDENCE`, which is incident evidence.

Suggested contract:

```text
DATASET_SOURCE_ID       NUMBER identity PK
DATASET_CODE            VARCHAR2 unique not null
PUBLISHER               VARCHAR2 not null
DATASET_TITLE           VARCHAR2 not null
SOURCE_URL              VARCHAR2
SOURCE_AS_OF_DATE       DATE
RETRIEVED_AT            TIMESTAMP WITH TIME ZONE not null
CONTENT_SHA256          VARCHAR2(64)
RAW_ROW_COUNT           NUMBER
NORMALIZED_ROW_COUNT    NUMBER
IS_SYNTHETIC            CHAR(1) Y/N not null
NOTES                   CLOB
CREATED_AT              TIMESTAMP WITH TIME ZONE
```

Create at least these records:

```text
PSA_QC_BARANGAYS_2026
QC_BARANGAY_DIRECTORY_2026
QC_EVAC_FLOOD_FIRE_2026
QC_EVAC_EARTHQUAKE_2026
QC_GOV_HOSPITALS_2025
RESQCITY_SYNTHETIC_M2_2026
```

## 9.2 `QC_DISTRICTS`

Purpose: normalized six-district reference data.

```text
DISTRICT_NO             NUMBER PK CHECK 1..6
DISTRICT_NAME           VARCHAR2 unique not null
ACTION_OFFICE_ADDRESS   VARCHAR2
DATASET_SOURCE_ID       FK -> DATASET_SOURCES
CREATED_AT
UPDATED_AT
```

Seed exactly six rows.

## 9.3 `BARANGAYS`

Purpose: complete canonical QC barangay master.

Suggested contract:

```text
BARANGAY_ID             NUMBER identity PK
PSGC_10_CODE            VARCHAR2(10) unique not null
CORRESPONDENCE_CODE     VARCHAR2(9) unique not null
PSGC_NAME               VARCHAR2 not null
DISPLAY_NAME            VARCHAR2 not null
DISTRICT_NO             FK -> QC_DISTRICTS not null
URBAN_RURAL_CODE        VARCHAR2 not null
POPULATION_2024         NUMBER not null CHECK >= 0
BARANGAY_HALL_ADDRESS   VARCHAR2 nullable
DATASET_SOURCE_ID       FK -> DATASET_SOURCES not null
CREATED_AT
UPDATED_AT
CREATED_BY_USER_ID      nullable FK -> USERS
UPDATED_BY_USER_ID      nullable FK -> USERS
```

M2 public seed gates:

```text
COUNT(*) = 142
COUNT(DISTINCT PSGC_10_CODE) = 142
SUM(POPULATION_2024) = 3,084,270
all URBAN_RURAL_CODE = 'URBAN'
district counts = 37 / 5 / 37 / 38 / 14 / 11
```

Do not add production polygon geometry or a spatial index here. Barangay-boundary geometry belongs to Milestone 7.

## 9.4 `BARANGAY_ALIASES`

Purpose: deterministic cross-source name reconciliation.

```text
BARANGAY_ALIAS_ID       NUMBER identity PK
BARANGAY_ID             FK -> BARANGAYS not null
ALIAS_NAME              VARCHAR2 not null
SOURCE_CODE             VARCHAR2 not null
NORMALIZED_ALIAS        VARCHAR2 not null
IS_PREFERRED_DISPLAY    CHAR(1) Y/N
unique (SOURCE_CODE, NORMALIZED_ALIAS)
```

Include aliases needed for PSA ↔ QC directory reconciliation and evacuation-source spellings.

## 9.5 `HOSPITALS`

Purpose: public map/reference directory for the 11 government-owned hospitals listed by QC.

```text
HOSPITAL_ID             NUMBER identity PK
HOSPITAL_CODE           VARCHAR2 unique not null
HOSPITAL_NAME           VARCHAR2 unique not null
OWNERSHIP_CODE          VARCHAR2 not null
ADDRESS_TEXT            VARCHAR2 not null
BARANGAY_ID             nullable FK -> BARANGAYS
LATITUDE                NUMBER nullable
LONGITUDE               NUMBER nullable
LOCATION                 MDSYS.SDO_GEOMETRY nullable
CONTACT_TEXT            VARCHAR2/CLOB nullable
DATASET_SOURCE_ID       FK -> DATASET_SOURCES not null
IS_ACTIVE               CHAR(1) default 'Y'
CREATED_AT
UPDATED_AT
```

`OWNERSHIP_CODE` may be constrained to:

```text
QC_LGU
NATIONAL_GOVT
```

Coordinates may only be populated if independently verified. Do not guess. Production spatial metadata/indexing belongs to M7.

## 9.6 `PUBLIC_EVACUATION_SITES`

Purpose: preserve the full official QC evacuation source catalog without inventing operational capacity or point geometry.

```text
PUBLIC_SITE_ID          NUMBER identity PK
SOURCE_ROW_KEY          VARCHAR2 unique not null
DISTRICT_NO             FK -> QC_DISTRICTS not null
BARANGAY_ID             nullable FK -> BARANGAYS
SOURCE_BARANGAY_NAME    VARCHAR2
SITE_NAME               VARCHAR2 not null
ADDRESS_TEXT            VARCHAR2 nullable
SOURCE_CATEGORY_CODE    VARCHAR2 not null
SITE_TYPE_CODE          VARCHAR2 nullable
LATITUDE                NUMBER nullable
LONGITUDE               NUMBER nullable
LOCATION                 MDSYS.SDO_GEOMETRY nullable
DUPLICATE_GROUP_KEY     VARCHAR2 nullable
DATASET_SOURCE_ID       FK -> DATASET_SOURCES not null
CREATED_AT
UPDATED_AT
```

Required `SOURCE_CATEGORY_CODE` values:

```text
FLOOD_FIRE
EARTHQUAKE
```

The raw source snapshot preserves duplicate source rows. The normalized catalog may identify duplicates using `DUPLICATE_GROUP_KEY`, but it must not silently discard them without traceability.

## 9.7 Extend `EVACUATION_CENTERS`

The existing M1 operational table requires coordinates and capacity. This is appropriate for operational rows but not for the entire public source list.

Add:

```text
PUBLIC_SITE_ID                 nullable FK -> PUBLIC_EVACUATION_SITES
BARANGAY_ID                    nullable FK -> BARANGAYS
OPERATIONAL_VALUES_SYNTHETIC   CHAR(1) default 'N' CHECK Y/N
```

For M2 seeded operational centers, `OPERATIONAL_VALUES_SYNTHETIC='Y'` because capacity and current occupancy are academic simulation values unless a genuine official operational source provides those values.

## 9.8 `EVACUATION_CENTER_HAZARDS`

Purpose: identify which operational centers are appropriate for which hazard classes.

```text
EVACUATION_CENTER_ID    FK -> EVACUATION_CENTERS
INCIDENT_TYPE_CODE      FK -> INCIDENT_TYPES
PRIMARY KEY (EVACUATION_CENTER_ID, INCIDENT_TYPE_CODE)
```

Allowed seeded hazard mappings should normally be `FLOOD`, `FIRE`, and/or `EARTHQUAKE` as supported by the official source category.

## 9.9 Finalize the SOS database contract for M3 without building M3

The mobile/API integration itself remains Milestone 3, but M2 should freeze the Oracle persistence contract now.

### New reference table: `SOS_EMERGENCY_TYPES`

Seed:

```text
MEDICAL
FLOOD
FIRE
TRAPPED
SUPPLIES
OTHER
```

Add a foreign key from existing `SOS_REPORTS.EMERGENCY_TYPE` to this table. Keep the existing column name to minimize churn.

### New reference table: `CONNECTIVITY_STATES`

Seed:

```text
ONLINE
OFFLINE
DEGRADED
UNKNOWN
```

### New reference table: `TRANSPORT_METHODS`

Seed:

```text
HTTPS
SMS
RELAY
```

### Extend `SOS_REPORTS`

Add:

```text
CLIENT_REPORT_ID        VARCHAR2(64) unique not null
GPS_ACCURACY_METERS     NUMBER nullable CHECK >= 0
CONNECTIVITY_CODE       FK -> CONNECTIVITY_STATES default 'UNKNOWN'
TRANSPORT_CODE          FK -> TRANSPORT_METHODS default 'HTTPS'
BARANGAY_ID             nullable FK -> BARANGAYS
```

Semantics:

```text
CLIENT_REPORT_ID     = mobile-created idempotency identity
SOS_REFERENCE        = server/Oracle-facing operational reference
REPORTED_AT          = client-observed event/submission time
RECEIVED_AT          = server/database receipt time
GPS accuracy         = observation metadata, not location truth
BARANGAY_ID          = optional/manual/seed classification in M2; M7 later derives it spatially
```

Do **not** put local SQLite retry counters or mobile queue internals in Oracle.

## 9.10 `SOS_TO_INCIDENT_TYPE_MAP`

Purpose: data-driven mapping when later creating an operational incident from a citizen report.

Seed:

```text
MEDICAL   -> MEDICAL
FLOOD     -> FLOOD
FIRE      -> FIRE
TRAPPED   -> RESCUE
SUPPLIES  -> OTHER
OTHER     -> OTHER
```

This avoids hard-coding the mapping in multiple PL/SQL/application locations.

## 9.11 Extend `INCIDENTS`

Add:

```text
BARANGAY_ID nullable FK -> BARANGAYS
```

This is a reference classification only in M2. Spatial containment remains M7.

## 9.12 `RESOURCE_ALLOCATION_STATUSES`

Seed:

```text
RESERVED
ISSUED
RELEASED
CANCELLED
```

## 9.13 `DISPATCH_RESOURCE_ALLOCATIONS`

Purpose: close the current gap between `DISPATCHES` and `RESOURCE_INVENTORY`, allowing M2 to fulfill transaction-safe resource updates.

Suggested contract:

```text
ALLOCATION_ID          NUMBER identity PK
DISPATCH_ID            FK -> DISPATCHES not null
INVENTORY_ID           FK -> RESOURCE_INVENTORY not null
QUANTITY_RESERVED      NUMBER not null CHECK > 0
QUANTITY_ISSUED        NUMBER default 0 CHECK >= 0 and <= QUANTITY_RESERVED
STATUS_CODE            FK -> RESOURCE_ALLOCATION_STATUSES not null
RESERVED_AT            TIMESTAMP WITH TIME ZONE not null
ISSUED_AT              TIMESTAMP WITH TIME ZONE nullable
RELEASED_AT            TIMESTAMP WITH TIME ZONE nullable
CREATED_AT
UPDATED_AT
CREATED_BY_USER_ID     nullable FK -> USERS
UPDATED_BY_USER_ID     nullable FK -> USERS
unique (DISPATCH_ID, INVENTORY_ID)
```

This is the minimal relational bridge necessary for M2 resource reservation. M8 will later harden conflicting assignment/concurrency behavior across the full dispatch workflow.

---

# 10. M2D — Final Seed Dataset

## 10.1 Seed philosophy

The seed must be large enough to make queries and transactions meaningful, but small enough to understand manually during grading.

All public master data must be real/source-backed. All operational activity must be explicitly synthetic.

### Identifier convention

```text
Public/master codes: stable semantic prefixes such as QC-BRGY, QC-HOSP, QC-EVAC
Synthetic users:      SIM-USR-...
Synthetic citizens:   SIM-CIT-...
Synthetic devices:    SIM-DEV-...
Synthetic teams:      SIM-TEAM-D1-...
Synthetic responders: SIM-RSP-...
Synthetic vehicles:   SIM-VEH-...
Synthetic incidents:  SIM-INC-...
Synthetic SOS:        SIM-SOS-...
Synthetic dispatches: SIM-DSP-...
Synthetic movements:  SIM-RMOV-...
```

Never use names that imply a real person is a current QCDRRMO responder.

## 10.2 Public seed targets

| Dataset | Required M2 seed |
| --- | ---: |
| QC districts | 6 |
| QC barangays | 142 |
| Government-owned hospitals | 11 |
| Official earthquake evacuation source rows | 7 |
| Flood/fire evacuation source rows | every row currently published by QC; observed count recorded in manifest |
| Operational evacuation centers | minimum 24 point/facility rows, at least 4 per district, selected only where location can be verified |

The 24 operational centers are not intended to replace the complete public catalog. They are a coordinate-verified subset suitable for the existing `EVACUATION_CENTERS` operational table.

## 10.3 Synthetic users, citizens, and devices

Target:

```text
1  ADMIN
3  OPERATOR
2  RESOURCE_MANAGER
20 CITIZEN demo users
--------------------
26 USERS total minimum
20 CITIZENS
24 DEVICES
```

Use generic demo identities, not real residents.

Examples:

```text
SIM-OP-01 / Command Operator 01
SIM-RM-01 / Resource Manager 01
SIM-CIT-001 / Demo Citizen 001
SIM-DEV-001 / Android
```

Do not store real phone numbers. If the schema requires a contact field for demonstration, use clearly synthetic reserved-style strings such as `SIM-CONTACT-001` rather than a number that could belong to a person.

## 10.4 Synthetic responder teams

Target exactly 12 teams: two per district.

Recommended capability-oriented composition:

| District | Team A | Team B |
| --- | --- | --- |
| 1 | Search & Rescue | Medical / Logistics |
| 2 | Water Rescue | Search & Rescue / Logistics |
| 3 | Search & Rescue | Medical |
| 4 | Fire Suppression | Search & Rescue / Medical |
| 5 | Medical | Search & Rescue / Logistics |
| 6 | Search & Rescue | Fire / Logistics |

Codes:

```text
SIM-TEAM-D1-A
SIM-TEAM-D1-B
...
SIM-TEAM-D6-A
SIM-TEAM-D6-B
```

Use realistic base locations in the corresponding district, but do not claim they are real QCDRRMO team bases. Store an explicit synthetic marker in the source/seed documentation.

## 10.5 Synthetic responders

Target 48 responders: four per team.

Each responder should have:

```text
synthetic responder code
synthetic display name
team
status
2-4 capabilities where plausible
proficiency 1-5
synthetic certification/expiry dates for some capabilities
```

Distribution should allow all major incident types to have at least one relevant available responder in the seed state.

## 10.6 Synthetic vehicles

Target 18 vehicles: three per district.

Suggested mix across the city:

```text
6 rescue utility vehicles
4 ambulances / medical-response vehicles
3 high-clearance/flood rescue vehicles
2 fire-rescue support vehicles
3 logistics/evacuation transport vehicles
```

Use synthetic plate-like identifiers that cannot be confused with real registered plates, for example:

```text
SIM-QC-D1-RV01
SIM-QC-D2-AMB01
```

The `PLATE_NUMBER` field is unique in the existing schema, so use explicitly synthetic values there as well.

Seed a realistic mix of statuses:

```text
AVAILABLE majority
ASSIGNED a small number tied to current sample dispatches
MAINTENANCE at least one
OUT_OF_SERVICE at least one historical/static example
```

## 10.7 Operational evacuation-center subset

Seed at least four operational point facilities per district from the official public catalog, for a minimum of 24.

Rules:

1. The public site name must come from the official QC source.
2. `PUBLIC_SITE_ID` must trace to the catalog.
3. Latitude/longitude must be independently verified; never guessed.
4. Capacity and occupied capacity are synthetic academic values and must set `OPERATIONAL_VALUES_SYNTHETIC='Y'`.
5. Capacity should vary realistically by facility type; do not assign the same round number to every site.
6. Seed at least one `FULL` center, several `OPEN`, and one `CLOSED`/unavailable example where useful for query testing.
7. Do not convert a road corridor/open area into a point operational center unless a defensible point representation is explicitly documented.

## 10.8 Hospitals

Seed all 11 official government-owned hospitals.

Do not create fake bed counts because the chosen public source does not provide them. M2 only needs the directory/location reference needed for later map use.

Coordinates are optional until reliably verified.

## 10.9 Resource master

Seed approximately 13 master resource types covering every existing category.

Recommended catalog:

| Resource | Category | Unit |
| --- | --- | --- |
| Potable Water | WATER | LITER |
| Family Food Pack | FOOD | PACK |
| Ready-to-Eat Meal | FOOD | PACK |
| First Aid Kit | MEDICAL | KIT |
| Trauma Kit | MEDICAL | KIT |
| Blanket | SHELTER | PIECE |
| Sleeping Mat | SHELTER | PIECE |
| Hygiene Kit | SHELTER | KIT |
| Life Vest | EQUIPMENT | PIECE |
| Rescue Rope | EQUIPMENT | SET |
| Portable Work Light | EQUIPMENT | UNIT |
| Handheld Radio | EQUIPMENT | UNIT |
| Responder PPE Set | EQUIPMENT | SET |

Set sensible `MINIMUM_STOCK` thresholds by unit; do not use identical values for every item.

## 10.10 Resource inventory and movement history

Target:

```text
>= 100 RESOURCE_INVENTORY rows
50-80 RESOURCE_MOVEMENTS
```

Distribute inventory between evacuation centers and responder teams, honoring the existing holder XOR constraint.

Include examples of:

```text
normal stock
low stock
partially reserved stock
receipt
issue
transfer in/out
adjustment
```

Every synthetic movement must balance against the resulting inventory state according to the M2 package rules.

## 10.11 Incidents and SOS reports

Target:

```text
24 incidents
66 SOS reports
```

Recommended state distribution:

```text
~8 active/current incidents
~16 resolved/closed historical incidents
~60 reports linked to incidents
6 unlinked RECEIVED/VERIFIED inbox reports
```

The data must intentionally demonstrate that:

```text
SOS_REPORT != INCIDENT
```

Several incidents must have multiple independent reports.

Cover every district and every major incident type.

### Required scenario families

#### Scenario A — Flood + trapped cluster, District 2

Use a real barangay such as Batasan Hills or Bagong Silangan.

```text
multiple SOS reports
one flood/rescue operational incident
high/critical priority
people count varies per report
one report can be marked related/duplicate without being called fake
resource/responder demand exists
```

#### Scenario B — Flood / evacuation pressure, District 2

Use Payatas or Commonwealth.

```text
multiple reports
nearby evacuation-center use
water/food/blanket resource reservations
```

#### Scenario C — Fire cluster, District 4

Use a real barangay such as Tatalon.

```text
2-3 reports
one FIRE incident
fire-suppression capable responder/vehicle assignment
```

#### Scenario D — Medical emergency, District 5

Use Fairview/Novaliches-area data.

```text
single or small-number reports
MEDICAL incident
medical responder/vehicle dispatch
hospital reference available
```

#### Scenario E — Earthquake academic scenario, District 3/4

Use UP Campus and/or Central context.

```text
several related reports
EARTHQUAKE incident
no claim that a real earthquake occurred
one of the official earthquake evacuation locations can be referenced in seed notes
```

#### Scenario F — Supplies/logistics request

```text
SUPPLIES SOS
mapped operationally to OTHER incident type where an incident is created
resource reservation/issue flow
```

#### Scenario G — Repeated/duplicate submission

```text
different SOS_REPORT rows can be linked as RELATED or DUPLICATE
no automatic REAL/FAKE judgment
verification/scoring remains a later milestone
```

#### Scenario H — Historical distribution

Create resolved/closed incidents across all six districts so later analytics are meaningful.

### Time strategy

Use fixed deterministic timestamps in seed scripts rather than `SYSDATE`-relative data for core acceptance fixtures. This makes tests reproducible.

Use Asia/Manila offsets, e.g. `+08:00`.

## 10.12 Dispatches

Seed 12-18 dispatches across statuses:

```text
RECOMMENDED
APPROVED
EN_ROUTE
ARRIVED
COMPLETED
CANCELLED
```

Current active dispatches must be compatible with the seeded team/responder/vehicle statuses.

Historical completed dispatches must have lifecycle timestamps in valid chronological order.

## 10.13 Incident status history

Every sample incident should have internally consistent history.

Examples:

```text
OPEN
OPEN -> ACKNOWLEDGED
OPEN -> ACKNOWLEDGED -> IN_PROGRESS
OPEN -> ACKNOWLEDGED -> IN_PROGRESS -> RESOLVED -> CLOSED
```

Do not seed an incident as `CLOSED` without a matching history path.

## 10.14 Verification evidence in M2

Only seed enough evidence to exercise the current table and provenance model.

Allowed M2 examples:

```text
CITIZEN_REPORT synthetic corroboration
SENSOR explicitly synthetic academic fixture
OFFICIAL_ADVISORY only if based on a static historical/public source that is clearly labeled
```

Do not pretend live Open-Meteo, PHIVOLCS, USGS, GDACS, PAGASA, or iRISE-UP ingestion already exists. Runtime external evidence is Milestone 11.

---

# 11. M2E — Core SQL Queries and Views

Keep the four M1 views valid. Add M2 read models that make Oracle independently demonstrable.

## 11.1 `V_SOS_INBOX`

Purpose: incoming reports not yet fully linked/handled.

Suggested fields:

```text
SOS_REPORT_ID
SOS_REFERENCE
CLIENT_REPORT_ID
EMERGENCY_TYPE
PEOPLE_COUNT
DESCRIPTION
STATUS_CODE
REPORTED_AT
RECEIVED_AT
GPS_ACCURACY_METERS
CONNECTIVITY_CODE
TRANSPORT_CODE
LATITUDE
LONGITUDE
BARANGAY_ID
BARANGAY_DISPLAY_NAME
DISTRICT_NO
DEVICE_ID
```

Focus on `RECEIVED` / `VERIFIED` reports with no incident link.

## 11.2 `V_INCIDENT_OVERVIEW`

Include:

```text
incident identity/type/status/priority
title/summary
barangay/district
location
opened/acknowledged/resolved timestamps
linked report count
active dispatch count
latest status-change time
```

## 11.3 `V_ACTIVE_DISPATCHES`

Join:

```text
DISPATCH
INCIDENT
TEAM
RESPONDER
VEHICLE
STATUS
```

Expose enough data to verify asset state from SQL alone.

## 11.4 `V_AVAILABLE_RESPONSE_ASSETS`

Expose teams/responders/vehicles in a form suitable for later selection logic, but do not implement M7 nearest-neighbor spatial ranking yet.

## 11.5 `V_HOSPITAL_DIRECTORY`

Expose:

```text
hospital code/name
ownership
address
barangay/district
coordinates if verified
```

## 11.6 Enhance `V_EVACUATION_CAPACITY`

If necessary, `CREATE OR REPLACE` the M1 view to add:

```text
barangay
QC district
public source link/id
operational-values-synthetic marker
```

Preserve all existing M1 fields so downstream compatibility is not unnecessarily broken.

## 11.7 `V_INCIDENT_TIMELINE`

Provide an inspectable chronological operational history based primarily on `INCIDENT_STATUS_HISTORY`, optionally with dispatch milestones represented consistently.

Do not turn this into an event-sourcing rewrite.

## 11.8 Canonical query scripts

Create explicit SQL scripts under:

```text
database/queries/m2/
```

Suggested files:

```text
001_sos_inbox.sql
002_active_incidents.sql
003_incident_report_links.sql
004_available_assets.sql
005_evacuation_capacity.sql
006_resource_stock.sql
007_dispatch_board.sql
008_barangay_incident_summary.sql
009_incident_timeline.sql
010_hospital_directory.sql
```

These are useful both academically and for debugging later application milestones.

---

# 12. M2F — PL/SQL Business Logic

Use explicit packages as the primary business logic boundary. Do not hide all important rules in triggers.

Low-level packages should not perform an unconditional `COMMIT`; the caller controls transaction boundaries so operations can compose and tests can use `SAVEPOINT` + `ROLLBACK`.

## 12.1 `PKG_AUDIT`

Responsibilities:

```text
LOG_EVENT(
  entity_type,
  entity_id,
  action_type,
  actor_user_id,
  correlation_id,
  old_values_json,
  new_values_json,
  metadata_json
)
```

Rules:

- JSON payloads must satisfy existing `IS JSON` constraints.
- A correlation ID should follow one multi-step operation when supplied.
- No autonomous transaction for normal audit events; audit should roll back with a failed business transaction.

## 12.2 `PKG_SOS`

Minimum procedures/functions:

```text
CREATE_REPORT(...)
MARK_VERIFIED(...)
CANCEL_REPORT(...)
```

`CREATE_REPORT` must:

1. validate `SOS_EMERGENCY_TYPES` through FK/reference contract;
2. accept a unique `CLIENT_REPORT_ID`;
3. preserve idempotency—retrying the same client ID must not create a second report;
4. validate people count and GPS metadata through existing/new constraints;
5. create `SDO_GEOMETRY` point when coordinates are present;
6. create/store a server SOS reference;
7. initialize status as `RECEIVED`;
8. write an audit event;
9. return the created/existing report identity in a deterministic way.

M2 does not expose this through the mobile API yet.

## 12.3 `PKG_INCIDENT`

Minimum procedures:

```text
CREATE_FROM_REPORT(...)
LINK_REPORT(...)
TRANSITION_STATUS(...)
SET_PRIORITY(...)
```

### `CREATE_FROM_REPORT`

- report must exist;
- derive default incident type through `SOS_TO_INCIDENT_TYPE_MAP`;
- copy reported coordinates only as the initial operational location, not as “verified physical truth”;
- link the report to the new incident as `PRIMARY`;
- update the report to `LINKED`;
- insert initial incident status history;
- write audit.

### `LINK_REPORT`

- valid link types remain `PRIMARY`, `RELATED`, `DUPLICATE`;
- do not create duplicate composite links;
- link to an existing incident;
- update report status appropriately;
- audit the operation.

### Controlled incident state transitions

Freeze the basic M2 path:

```text
OPEN -> ACKNOWLEDGED -> IN_PROGRESS -> RESOLVED -> CLOSED
```

Do not permit arbitrary backward transitions.

If a direct exceptional closure path is needed, it must be deliberately documented and tested rather than silently allowed.

Every successful transition must:

```text
update INCIDENTS status/timestamp fields
append INCIDENT_STATUS_HISTORY
write AUDIT_LOG
```

## 12.4 `PKG_RESOURCE`

Minimum procedures:

```text
RECEIVE_STOCK(...)
ISSUE_STOCK(...)
TRANSFER_STOCK(...)
RESERVE_FOR_DISPATCH(...)
RELEASE_RESERVATION(...)
ISSUE_RESERVED(...)
```

Rules:

- quantity cannot become negative;
- reserved quantity cannot exceed on-hand quantity;
- transfer must conserve quantity across source/destination holders;
- `RESOURCE_MOVEMENTS` must represent all stock-changing actions;
- reservation must lock/check the relevant inventory row sufficiently to prevent a single transaction from oversubscribing it;
- audit every consequential operation.

M8 later performs stronger concurrency/conflicting-operations hardening. M2 still must have correct atomic transaction semantics.

## 12.5 `PKG_DISPATCH`

Minimum procedures:

```text
CREATE_RECOMMENDATION(...)
APPROVE_DISPATCH(...)
MARK_EN_ROUTE(...)
MARK_ARRIVED(...)
COMPLETE_DISPATCH(...)
CANCEL_DISPATCH(...)
```

### Dispatch state machine

```text
RECOMMENDED -> APPROVED -> EN_ROUTE -> ARRIVED -> COMPLETED
                 \
                  -> CANCELLED where policy permits before completion
```

A `COMPLETED` dispatch is terminal for M2.

### Approval transaction

Within one caller-controlled transaction:

```text
validate incident exists and is active
validate team is ACTIVE
validate selected responder is AVAILABLE
validate responder belongs to selected team when both supplied
validate selected vehicle is AVAILABLE
validate vehicle/team consistency where applicable
validate any resource allocations are reserved and valid
update dispatch -> APPROVED
update team -> DEPLOYED
update responder -> ASSIGNED
update vehicle -> ASSIGNED
move incident -> IN_PROGRESS where appropriate
append status history if incident state changed
write audit events
```

If any required step fails, the caller can roll back the entire operation.

### En route

```text
dispatch -> EN_ROUTE
responder -> EN_ROUTE
vehicle -> EN_ROUTE
```

### Arrived

```text
dispatch -> ARRIVED
responder -> ON_SCENE
vehicle remains allocated under the documented M2 policy
```

### Complete

```text
dispatch -> COMPLETED
team -> ACTIVE if no other active assignment prevents release
responder -> AVAILABLE if no other active assignment prevents release
vehicle -> AVAILABLE if no other active assignment prevents release
release unused reservations
```

Do **not** automatically resolve the incident simply because one dispatch completes. Incident resolution remains an explicit operational action.

### Cancel

Cancellation before completion must:

```text
set dispatch -> CANCELLED
release applicable assets
release unissued resource reservations
write audit
```

Require a reason in PL/SQL for cancellation.

---

# 13. Transaction and Error Policy

## 13.1 Transaction ownership

Package procedures do not issue unconditional `COMMIT` in normal business operations.

Migration and seed entrypoints may commit only at deliberate boundaries.

Application code in later milestones will own request-level commits/rollbacks.

## 13.2 Error behavior

Use meaningful `RAISE_APPLICATION_ERROR` ranges for M2 packages and document them.

Suggested grouping:

```text
-202xx SOS
-203xx Incident lifecycle
-204xx Resource/inventory
-205xx Dispatch
-206xx Public/seed integrity
```

Do not swallow Oracle errors and return generic success.

## 13.3 Audit rollback

Audit events describing a failed transaction should not survive as if the state change succeeded. Keep normal audit writes in the same transaction.

If failed-attempt logging is later desired, design it separately rather than using autonomous transactions casually.

---

# 14. Migration and File Plan

Create a new additive M2 migration entrypoint:

```text
database/migrations/002_m2_operational_logic_and_seed.sql
```

Recommended dependency layout:

```text
database/
├── migrations/
│   └── 002_m2_operational_logic_and_seed.sql
├── schema/
│   ├── 004_m2_public_reference_tables.sql
│   ├── 005_m2_operational_extensions.sql
│   ├── 006_m2_dispatch_resource_allocations.sql
│   └── 007_m2_indexes.sql
├── procedures/
│   ├── 001_pkg_audit.sql
│   ├── 002_pkg_sos.sql
│   ├── 003_pkg_incident.sql
│   ├── 004_pkg_resource.sql
│   └── 005_pkg_dispatch.sql
├── views/
│   └── 002_m2_operational_views.sql
├── queries/
│   └── m2/
│       ├── 001_sos_inbox.sql
│       ├── 002_active_incidents.sql
│       ├── 003_incident_report_links.sql
│       ├── 004_available_assets.sql
│       ├── 005_evacuation_capacity.sql
│       ├── 006_resource_stock.sql
│       ├── 007_dispatch_board.sql
│       ├── 008_barangay_incident_summary.sql
│       ├── 009_incident_timeline.sql
│       └── 010_hospital_directory.sql
├── seeds/
│   ├── source/
│   │   ├── psa_qc_barangays_2026.csv
│   │   ├── qc_barangay_districts_2026.csv
│   │   ├── qc_government_hospitals_2025.csv
│   │   ├── qc_evacuation_sites_flood_fire_2026.csv
│   │   └── qc_evacuation_sites_earthquake_2026.csv
│   ├── public/
│   │   ├── 001_dataset_sources_and_districts.sql
│   │   ├── 002_qc_barangays.sql
│   │   ├── 003_qc_hospitals.sql
│   │   ├── 004_qc_evacuation_catalog.sql
│   │   └── 005_operational_evacuation_subset.sql
│   └── synthetic/
│       ├── 010_demo_users_devices.sql
│       ├── 011_response_assets.sql
│       ├── 012_resources_inventory.sql
│       ├── 013_incidents_reports.sql
│       ├── 014_dispatches_allocations.sql
│       └── 015_history_evidence_audit.sql
└── tests/
    ├── 002_m2_schema_contract.sql
    ├── 003_m2_business_logic_contract.sql
    └── 004_m2_seed_contract.sql
```

Exact filenames may be adjusted to repo conventions, but the separation of source snapshots, public seed, synthetic seed, business logic, and tests must remain clear.

---

# 15. M2 Migration Preflight

`002_m2_operational_logic_and_seed.sql` must fail fast before partial DDL if:

```text
RESQCITY_APP does not exist
M1 migration version 1 is missing
M2 migration version 2 already exists
required M1 objects are absent/invalid
an unexplained M2 target object already exists
required quota/storage preconditions are not met
```

The migration must not attempt to “repair” an unknown partial state by dropping objects.

Only insert `RESQCITY_SCHEMA_MIGRATIONS.VERSION = 2` after all required M2 schema/procedure/view/seed stages succeed.

---

# 16. Seed Implementation Rules

1. Seed scripts must resolve foreign keys by stable business code, not assume identity values such as `BARANGAY_ID=1`.
2. Public data uses source-backed business keys such as PSGC codes.
3. Synthetic data uses deterministic `SIM-`/`SYN-` business references.
4. Public rows and synthetic rows must be distinguishable from metadata/provenance.
5. Do not use `MERGE` in a way that silently mutates a verified prior source snapshot without detection.
6. The versioned migration is authoritative; a repeated M2 migration should fail because version 2 is already applied rather than re-seeding unpredictably.
7. If a developer-only reset script is created, it must delete **only synthetic M2 data** in FK-safe order and must never be called automatically by the migration.

Suggested optional manual utility:

```text
database/seeds/dev/reset_m2_synthetic.sql
```

It should key off deterministic synthetic prefixes/source metadata, not broad `DELETE FROM` statements that could remove public reference data.

---

# 17. Geocoding and Spatial Boundary for M2

M2 may prepare point coordinates required by existing operational tables, but must not consume Milestone 7.

Allowed in M2:

```text
store verified lat/lon for selected hospitals/evacuation centers
construct SDO_GEOMETRY point values for those rows
sanity-check that coordinates fall in plausible QC bounds
store barangay/district foreign keys
```

Not allowed in M2:

```text
production USER_SDO_GEOM_METADATA setup for all layers
production spatial indexes
barangay polygon ingestion as an M2 requirement
point-in-polygon barangay derivation
nearest responder/hospital queries
radius clustering
```

Those remain Milestone 7.

If official facility coordinates are not directly published, geocoding may be used only as an offline seed-preparation aid. Record the geocoding/verification source and do not invent a coordinate.

---

# 18. M2G — Database Contract Tests

All mutation tests should use controlled fixtures and rollback unless the test is specifically verifying the versioned seed itself.

## 18.1 M2 schema contract

`002_m2_schema_contract.sql` should assert:

- M1 migration version 1 exists;
- M2 migration version 2 exists after successful install;
- all new M2 tables/reference tables exist;
- required columns/FKs/checks/unique constraints exist;
- new packages are `VALID`;
- new/updated views are `VALID`;
- no unexpected invalid `RESQCITY_APP` objects;
- original M1 objects still exist;
- original M1 schema contract still passes.

## 18.2 Public seed contract

Assert:

```text
QC_DISTRICTS count = 6
BARANGAYS count = 142
unique PSGC codes = 142
population sum = 3,084,270
all barangays urban
District 1 count = 37
District 2 count = 5
District 3 count = 37
District 4 count = 38
District 5 count = 14
District 6 count = 11
HOSPITALS count = 11
Earthquake public evacuation source rows = 7
Flood/fire raw catalog normalization covers every row in committed source snapshot
operational evacuation subset >= 24 and >= 4 per district
no operational public facility coordinate is a placeholder such as 0,0
```

## 18.3 SOS contract tests

Test:

- valid `CREATE_REPORT` succeeds;
- duplicate `CLIENT_REPORT_ID` does not create a duplicate report;
- invalid emergency type is rejected;
- people count <1 rejected by existing constraint;
- invalid lat/lon rejected;
- negative GPS accuracy rejected;
- successful create writes audit;
- transaction rollback removes both report and audit fixture.

## 18.4 Incident lifecycle tests

Test:

```text
OPEN -> ACKNOWLEDGED valid
ACKNOWLEDGED -> IN_PROGRESS valid
IN_PROGRESS -> RESOLVED valid
RESOLVED -> CLOSED valid
OPEN -> CLOSED rejected unless explicitly approved by documented policy
CLOSED -> OPEN rejected
```

Every successful transition must append history and audit.

Test report-to-incident creation/linking and ensure duplicate composite links are rejected.

## 18.5 Resource tests

Test:

- receipt increases stock and writes movement/audit;
- issue decreases stock;
- issue beyond available stock fails;
- reservation beyond available stock fails;
- transfer conserves quantity across holders;
- negative stock is never possible;
- rollback restores inventory/movements/audit.

## 18.6 Dispatch tests

Test:

- recommendation creation;
- approval with valid active incident/team/responder/vehicle;
- approval fails for unavailable team;
- approval fails for unavailable responder;
- approval fails for unavailable vehicle;
- responder/team mismatch fails;
- invalid dispatch status transition fails;
- approval updates dispatch/assets/incident/history/audit atomically;
- `MARK_EN_ROUTE` updates relevant states;
- `MARK_ARRIVED` updates relevant states;
- completion releases assets according to M2 policy;
- cancellation releases unissued reservations;
- rollback after a forced failure restores every modified table.

Full high-contention concurrency testing remains M8, but M2 must prove ordinary transaction atomicity.

## 18.7 Synthetic seed consistency tests

Assert at minimum:

```text
12 responder teams
48 responders
18 vehicles
all six districts represented
all major incident types represented
24 incidents
66 SOS reports
at least one multi-report incident
at least six unlinked inbox reports
12-18 dispatches
>=100 resource inventory rows
50-80 resource movements
all active dispatch asset states are consistent
all closed/resolved incident timelines are chronologically valid
all synthetic references use approved prefixes
```

If implementation needs a minor count adjustment for relational integrity, document the final observed count in the M2 report rather than silently deviating. The core public-data counts are not flexible.

---

# 19. Repository Regression Gate

After database validation, rerun the existing repository checks.

At minimum:

```text
pnpm lint
pnpm test
pnpm typecheck
pnpm build
API e2e suite
existing M0/M1 database checks
M1 schema contract
M2 schema contract
M2 business-logic contract
M2 seed contract
```

Do not claim M2 complete with invalid Oracle objects, failing M1 tests, or a broken application scaffold.

---

# 20. M2H — Documentation and State Update

Update documentation only after implementation and tests pass.

## Required documentation changes

### Root `README.md`

Bring it up to current repository reality. The existing root README still describes the repository as if application/database/n8n scaffolding were not verified; that statement is stale after M0/M1.

Do not rewrite the project concept. Update only status/setup/navigation information needed to accurately describe the current repo.

### `docs/README.md`

Add M2 navigation.

### `database/schema/README.md`

Document M2 schema additions and why they are additive.

### `database/migrations/README.md`

Document migration 002, preconditions, execution order, and rollback/testing policy.

### New public data manifest

Create:

```text
docs/data/m2-public-data-manifest.md
```

Include every official source, snapshot file, retrieval timestamp, hash, row count, normalization rule, alias reconciliation, and synthetic-field warning.

### New M2 implementation report

Create:

```text
docs/milestones/m2-implementation-report.md
```

Include:

```text
M2 objectives
files added/changed
schema delta
package contracts
public dataset observed counts
synthetic dataset observed counts
test commands/results
known deferred items
explicit statement that M3 has not begun
```

### `state.md`

Only after all acceptance criteria pass, transition to something equivalent to:

```text
STATUS: MILESTONE_2_COMPLETE
READINESS: ORACLE_OPERATIONAL_LOGIC_AND_SEED_VERIFIED
NEXT_ACTION: wait for explicit Milestone 3 authorization
```

Record observed object/test/seed counts, not planned counts.

Never record passwords, tokens, or secrets.

---

# 21. Explicit Milestone 2 Exclusions

To prevent scope drift, M2 must **not** implement:

```text
React Native SOS form                     -> M3
SQLite mobile offline queue               -> M3
NestJS production SOS endpoint            -> M3
mobile/server domain integration          -> M3
WebSocket realtime alerts                 -> M4
SOS marker realtime vertical slice        -> M4
full map-first command-center UX          -> M5
operator application lifecycle UI         -> M6
production Spatial metadata/indexes       -> M7
point-in-polygon barangay derivation      -> M7
nearest responder/hospital/evac queries   -> M7
advanced dispatch concurrency hardening   -> M8
new production n8n orchestration flows    -> M9
urgency/credibility/abuse scoring         -> M10
runtime weather/disaster API ingestion    -> M11
Oracle Vector/RAG                         -> M12
LLM/agentic assessment                    -> M13
Graph implementation                      -> later stretch milestone
authentication implementation             -> later application milestone
deployment                                -> later milestone
```

Do not modify `ResQCity_Project_Concept_Frozen_Implementation.md` during M2.

---

# 22. Milestone 2 Exit Criteria — Final Acceptance Checklist

Milestone 2 is complete only when every item below is true.

## Public/reference data

- [ ] Six QC districts seeded.
- [ ] All 142 PSA Quezon City barangays seeded with PSGC code, correspondence code, urban classification, and 2024 POPCEN population.
- [ ] District mapping reconciled to the QC Government Directory.
- [ ] Population checksum equals 3,084,270.
- [ ] Alias table resolves known PSA/QC naming differences.
- [ ] All 11 government-owned hospitals from the QC guide are represented.
- [ ] Every current QC flood/fire evacuation source row is captured in a committed source snapshot/catalog.
- [ ] All seven official earthquake evacuation locations are represented.
- [ ] At least 24 coordinate-verified operational evacuation-center rows exist, at least four per district.
- [ ] Synthetic capacities/occupancies are explicitly marked synthetic.
- [ ] Public-data manifest includes URLs, retrieval timestamps, row counts, hashes, and normalization notes.

## DBMS behavior

- [ ] M2 migration version 2 installed cleanly on top of verified M1.
- [ ] M1 schema is preserved; no destructive rebuild.
- [ ] Core M2 SQL query scripts exist.
- [ ] Common M2 operational views exist and are valid.
- [ ] `PKG_AUDIT` exists and works.
- [ ] `PKG_SOS` exists and enforces idempotent report creation.
- [ ] `PKG_INCIDENT` enforces report linking and controlled status transitions.
- [ ] `PKG_RESOURCE` performs safe receipt/issue/transfer/reservation logic.
- [ ] `PKG_DISPATCH` enforces the initial dispatch state machine and asset updates.
- [ ] Resource allocation links dispatches to inventory.
- [ ] Audit and incident status history are written consistently.
- [ ] Failed operations can roll back without partial state.

## Synthetic operational dataset

- [ ] 12 teams / 48 responders / 18 vehicles, or documented equivalent meeting the same coverage.
- [ ] At least 100 inventory rows and 50-80 movement rows.
- [ ] 24 incidents / 66 SOS reports, or documented equivalent meeting the scenario coverage.
- [ ] Multiple reports map to the same incident in several scenarios.
- [ ] All six districts and major incident categories are represented.
- [ ] 12-18 dispatches cover multiple lifecycle statuses.
- [ ] No synthetic identity or operational value is presented as a real QC government current record.

## Validation/release

- [ ] M1 schema contract still passes.
- [ ] M2 schema contract passes.
- [ ] M2 business logic contract passes.
- [ ] M2 seed contract passes.
- [ ] No invalid Oracle objects.
- [ ] Existing pnpm lint/test/typecheck/build gates remain green.
- [ ] `state.md` updated only after validation.
- [ ] M3 has not begun.

**Official M2 exit criterion remains:**

> **Oracle alone can represent and safely change the main operational state of the prototype.**

---

# 23. Codex Implementation Prompt

Copy the following as the implementation instruction after this plan is available in the repository/workspace.

```text
Implement ResQCity Milestone 2 only.

Repository: jieuneun1999/ResQCity
Baseline: current main with Milestones 0 and 1 verified complete.

AUTHORITATIVE DOCUMENT ORDER
1. state.md for current verified repository state.
2. ResQCity_Project_Concept_Frozen_Implementation.md for the frozen project architecture and original milestone boundaries.
3. ResQCity_Milestone_2_Full_Implementation_Plan.md for the detailed expansion and acceptance contract of Milestone 2 only.
4. Existing M1 ERD, migrations, schema, views, and contract tests for the physical baseline.

Do not modify the original frozen implementation MD. Do not begin Milestone 3 or any later milestone.

FIRST: perform a read-only preflight. Inspect state.md, the frozen implementation document, docs/erd/m1-core-erd.md, the complete M1 migration/schema/view/test files, current git status, and the live local Oracle M1 migration state. Report any discrepancy that would make this M2 plan unsafe. If the baseline is consistent, proceed with M2.

M2 MUST REMAIN THE ORIGINAL FROZEN SCOPE:
- core SQL queries;
- common operational views;
- initial PL/SQL packages/procedures;
- controlled state transitions;
- transaction-safe dispatch/resource updates;
- audit/history writing;
- realistic academic Quezon City seed data.

Use the detailed M2 plan as the implementation/acceptance contract, not as permission to pull later milestones forward.

PUBLIC DATA REQUIREMENTS
Build deterministic offline source snapshots from official sources and commit the normalized snapshots/manifest. Runtime application code must not scrape these pages.

Official sources:
- PSA Quezon City PSGC barangays:
  https://psa.gov.ph/classification/psgc/barangays/1381300000
- Quezon City Government Directory:
  https://quezoncity.gov.ph/quezon-city-government-directory/
- QC flood/fire evacuation centers:
  https://quezoncity.gov.ph/qcitizen-guides/quezon-city-evacuation-centers/
- QC earthquake evacuation centers:
  https://quezoncity.gov.ph/qcitizen-guides/qc-earthquake-evacuation-centers/
- Government-owned hospitals in QC:
  https://quezoncity.gov.ph/qcitizen-guides/government-owned-hospitals-in-quezon-city/

Planning-time public-data validation gates:
- 142 Quezon City barangays.
- QC population checksum from 2024 POPCEN: 3,084,270.
- all 142 classified Urban.
- district counts: D1=37, D2=5, D3=37, D4=38, D5=14, D6=11.
- 11 government-owned hospitals in the selected QC guide.
- 7 official earthquake evacuation-location rows.
- every currently published flood/fire evacuation row must be captured; do not cherry-pick the source snapshot. Record observed raw count and hash instead of guessing a count.

If current official data conflicts with these gates, STOP and report the source change. Do not silently alter the plan or fabricate values.

DATA INTEGRITY PRINCIPLE
PSGC 10-digit code is the canonical barangay identity. Reconcile QC display-name variants through BARANGAY_ALIASES. Do not fuzzy-join silently. Handle known variants such as Aurora/Doña Aurora, Claro/Quirino 3-B (Claro), Sienna/Siena, Balong Bato/Balon Bato, Saint/St., Santa/Sta., Santo/Sto., U.P./UP, and San Isidro/San Isidro Galas explicitly.

SCHEMA
Implement M2 as additive migration version 2 on top of M1. Never drop/recreate the M1 foundation.

Required M2 data/schema additions from the plan include:
- DATASET_SOURCES
- QC_DISTRICTS
- BARANGAYS
- BARANGAY_ALIASES
- HOSPITALS
- PUBLIC_EVACUATION_SITES
- EVACUATION_CENTER_HAZARDS
- SOS_EMERGENCY_TYPES
- CONNECTIVITY_STATES
- TRANSPORT_METHODS
- SOS_TO_INCIDENT_TYPE_MAP
- RESOURCE_ALLOCATION_STATUSES
- DISPATCH_RESOURCE_ALLOCATIONS
- additive FK/metadata extensions to SOS_REPORTS, INCIDENTS, and EVACUATION_CENTERS as specified by the plan.

Preserve existing M1 reference values and table semantics. Keep the distinction SOS_REPORT != INCIDENT.

SOS DB CONTRACT
Freeze, but do not yet expose through M3 application integration:
- CLIENT_REPORT_ID unique idempotency key
- EMERGENCY_TYPE FK: MEDICAL/FLOOD/FIRE/TRAPPED/SUPPLIES/OTHER
- GPS_ACCURACY_METERS
- CONNECTIVITY_CODE
- TRANSPORT_CODE
- optional BARANGAY_ID
- REPORTED_AT = client event time
- RECEIVED_AT = server/DB receipt time
Do not put mobile SQLite retry counters in Oracle.

PUBLIC VS SYNTHETIC
All official barangay/hospital/evacuation master records must be source-backed. Never invent public facility names, public populations, public district membership, or coordinates.

Synthetic operational data must use SIM-/SYN- business references and must never be represented as current QCDRRMO operational truth. Capacities, occupancies, responder identities, vehicles, inventory quantities, incidents, reports, dispatches, and operational history are synthetic academic fixtures unless the source manifest explicitly says otherwise.

Seed targets and scenario coverage are defined in the M2 plan. Use realistic distributions across all six districts. Ensure multiple SOS reports map to the same incident in multiple scenarios. Include flood/trapped, evacuation/logistics, fire, medical, earthquake academic scenario, supplies, duplicate/repeated reports, and historical resolved incidents.

PL/SQL
Implement explicit packages as specified:
- PKG_AUDIT
- PKG_SOS
- PKG_INCIDENT
- PKG_RESOURCE
- PKG_DISPATCH

Do not use hidden triggers as a substitute for the core business behavior. Packages should not issue unconditional COMMIT for normal business operations; caller transaction boundaries must permit rollback tests.

State machines must use existing canonical codes:
Incident: OPEN -> ACKNOWLEDGED -> IN_PROGRESS -> RESOLVED -> CLOSED.
Dispatch: RECOMMENDED -> APPROVED -> EN_ROUTE -> ARRIVED -> COMPLETED, with controlled cancellation before completion.

Resource operations must never produce negative or over-reserved stock. Dispatch approval must validate selected incident/team/responder/vehicle/resource state and update related state atomically. M8 will later harden high-contention concurrency, so do not expand into the full M8 scope; M2 still must prove correct ordinary transaction atomicity.

SPATIAL BOUNDARY
M2 may store verified point coordinates and SDO_GEOMETRY where required by existing tables. Do not implement production spatial indexes, barangay polygons, point-in-polygon lookup, nearest-asset search, or clustering; those remain M7. Never invent coordinates.

M2 MUST NOT IMPLEMENT
- mobile SOS workflow or SQLite queue;
- NestJS production SOS integration;
- WebSockets/realtime map alerts;
- command-center feature expansion;
- production Oracle Spatial indexing/nearest queries;
- advanced M8 concurrency work;
- new production n8n workflows;
- live external hazard APIs;
- deterministic scoring;
- Vector/RAG;
- LLM/AI;
- graph work;
- auth implementation;
- deployment.

TESTING
Create deterministic M2 schema, business-logic, and seed contracts. Mutation tests should use SAVEPOINT/ROLLBACK. Re-run the M1 schema contract and all existing repository gates. Do not mark M2 complete with invalid Oracle objects or a failing M1 contract.

DOCUMENTATION
After all validation passes:
- update the stale root README status/setup text;
- update docs/database READMEs;
- create docs/data/m2-public-data-manifest.md;
- create docs/milestones/m2-implementation-report.md;
- update state.md to MILESTONE_2_COMPLETE / ORACLE_OPERATIONAL_LOGIC_AND_SEED_VERIFIED with actual observed counts and test results;
- keep secrets out of repo/state;
- explicitly state that Milestone 3 has not begun.

Git/release behavior:
- preserve the verified M1 history;
- do not force-push or rewrite history;
- make the M2 implementation a clean additive release boundary only after validation;
- do not begin M3 after committing M2.

If a schema/source inconsistency threatens M1 integrity or requires a design decision not resolved by the frozen documents and this M2 plan, stop and report it rather than improvising architecture.
```

---

# 24. Source Notes for the M2 Data Manifest

These are planning-time source notes. Codex must still capture the exact retrieval timestamp and content hash during implementation.

## PSA PSGC

- Current Quezon City page reports 142 barangays.
- Table fields include 10-digit PSGC code, correspondence code, urban/rural classification, and 2024 POPCEN population.
- QC total population checksum is 3,084,270.
- PSA site content is published under CC BY 4.0 unless otherwise stated.

## QC Government Directory

- Provides the six district sections and barangay directory entries.
- Use it to enrich PSA rows with district membership and QC display/address fields.
- Do not ingest unnecessary personal/contact details.

## QC evacuation guides

- Flood/fire source contains many facility rows and visible duplicate entries; preserve source provenance.
- Earthquake guide provides seven location rows across the six districts, with District 4 containing two listed locations.

## QC hospitals guide

- The selected official guide lists 3 QC LGU hospitals and 8 national-government hospitals located in QC, for 11 total rows.

---

# 25. Final Implementation Principle

Milestone 2 should leave ResQCity in this state:

```text
PUBLIC QC REFERENCE DATA
        +
REALISTIC SYNTHETIC OPERATIONS
        |
        v
      ORACLE
        |
        +--> validated relational relationships
        +--> inspectable SQL views/queries
        +--> controlled incident state transitions
        +--> safe inventory/resource movement
        +--> dispatch state and resource reservation
        +--> append-only status history
        +--> auditable operations
        +--> deterministic seed scenarios
```

No mobile submission or AI is required to prove M2.

If Oracle can independently answer the operational questions and safely perform the core state changes above, with public QC reference data and realistic synthetic activity, then Milestone 2 has fulfilled the frozen project roadmap and ResQCity is ready for explicit Milestone 3 authorization.
