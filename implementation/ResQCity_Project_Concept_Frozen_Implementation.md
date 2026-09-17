# ResQCity — Oracle-Powered Agentic Disaster Response & Citizen SOS Network

> **Project Status:** Concept / Deferred for future implementation  
> **Expected revisit window:** ~1–2 months from August 2026  
> **Primary academic context:** Information Management / Oracle Database integration project  
> **Core principle:** The graded/core system must remain buildable with free or self-hosted components. Paid services may only be optional enhancements.

---

## 1. Project Summary

**ResQCity** is an offline-resilient disaster response and resource coordination platform designed around Quezon City.

The system combines:

- a simple citizen SOS application;
- multiple emergency transmission paths;
- an Oracle-powered operational database;
- geospatial incident intelligence;
- graph-based relationship analysis;
- RAG over disaster-response knowledge;
- deterministic n8n automation;
- an agentic assessment layer;
- a human-supervised command center;
- responder, evacuation-center, and resource coordination.

The goal is not to build "a chatbot connected to Oracle."

The goal is to build a **real information-management system in which Oracle is the authoritative source of truth and intelligence layer, n8n orchestrates workflows, AI interprets context and recommends actions, and humans retain final authority over consequential dispatch decisions.**

---

# 2. Core Problem

During disasters, emergency information can be fragmented, delayed, duplicated, inaccurate, or difficult to prioritize.

Potential problems include:

- citizens losing internet access;
- emergency reports arriving from multiple communication channels;
- duplicate reports describing the same incident;
- fake or malicious SOS submissions;
- difficulty determining which incidents are most urgent;
- limited responders, vehicles, medical assets, shelter capacity, food, and water;
- emergency teams needing location-aware recommendations;
- disconnected government advisories, weather information, reports, and operational data;
- lack of traceable reasoning for why an incident was prioritized or why resources were dispatched.

ResQCity attempts to unify this information into one operational system.

---

# 3. Desired Outcome

Build a working prototype where:

1. A citizen can create an SOS in seconds.
2. The app can attempt multiple transmission methods when internet connectivity is unavailable.
3. Every valid incoming SOS is preserved in Oracle before long-running enrichment or AI processing occurs.
4. Oracle becomes the authoritative operational information store.
5. n8n performs deterministic workflow orchestration.
6. Oracle Spatial analyzes location and proximity.
7. Oracle graph capabilities analyze relationships between incidents, reports, responders, resources, devices, and disaster events.
8. Oracle Vector Search stores and retrieves embedded emergency-response knowledge for RAG.
9. External evidence can be collected and normalized for corroboration.
10. Deterministic credibility, abuse-risk, and urgency indicators are calculated.
11. An LLM interprets the retrieved context and produces an assessment and response recommendation.
12. A human command-center operator reviews and approves consequential actions.
13. Approved dispatch/resource actions are executed transactionally and audited.

---

# 4. Product Components

## 4.1 Citizen SOS Application

The citizen-facing application should remain intentionally simple.

Possible emergency categories:

- Medical
- Flood
- Fire
- Trapped
- Supplies
- Other

Minimal information:

- emergency type;
- number of people needing help;
- current GPS coordinates;
- timestamp;
- optional short message;
- optional media if connectivity permits;
- device/app identity metadata;
- connectivity state.

Example:

```text
SOS ID: QC-008391
Emergency: TRAPPED
People: 4
GPS: 14.7219, 121.0526
Timestamp: 2026-08-13 14:32
Network: Offline
Status: Pending Transmission
```

The basic emergency function should not require a complicated form.

---

# 5. Offline and Low-Connectivity Strategy

A phone with **no internet** may still have other communication paths.

ResQCity should therefore be designed as a **multi-path, store-and-forward emergency communication system**.

## 5.1 Preferred Transport Order

```text
SOS CREATED
    |
    v
CONNECTION MANAGER
    |
    +-------------------+-------------------+
    |                   |                   |
    v                   v                   v
INTERNET             CELLULAR            NEARBY
AVAILABLE            SMS ONLY            DEVICE
    |                   |                   |
    v                   v                   v
HTTPS/API          SMS FALLBACK       PEER RELAY
    |                   |                   |
    +-------------------+-------------------+
                        |
                        v
                  RESQCITY INGESTION
```

## 5.2 Normal Internet Path

```text
Citizen App
    |
    v
HTTPS/API
    |
    v
n8n Ingestion
    |
    v
Oracle
```

## 5.3 SMS Fallback

If mobile data/Wi-Fi is unavailable but cellular SMS works, the app may send a compact payload.

Example conceptual message:

```text
RQ1|A81F2|14.7219|121.0526|TRAP|4|1732
```

The receiving gateway parses the SMS and creates the same standardized SOS payload used by the internet channel.

Possible academic implementation options:

- ordinary SIM;
- GSM modem;
- trial SMS gateway;
- controlled SMS receiver;
- simulated SMS gateway for classroom demonstration.

Actual carrier SMS is not assumed to be free.

## 5.4 Store-and-Forward

If no usable transport exists:

```text
SOS
 |
 v
Encrypted Local Queue
 |
 v
Wait for connectivity
 |
 v
Automatic Sync
 |
 v
Oracle
```

The report must not disappear simply because the device was offline at submission time.

## 5.5 Nearby Device Relay — Advanced Feature

Potential advanced prototype:

```text
Phone A
No internet/cell
    |
    v
Nearby ResQCity Device B
    |
    v
B stores/relays A's SOS
    |
    v
B eventually gains connectivity
    |
    v
ResQCity Server
```

This can be explored through device-to-device networking such as Wi-Fi Direct / nearby networking.

A one-hop relay is a realistic advanced prototype.

A fully robust multi-hop mobile mesh should **not** be required for the first version.

## 5.6 Future Communication Paths

Possible future extensions:

- LoRa / LoRaWAN municipal gateways;
- dedicated emergency kiosks;
- responder radio gateways;
- satellite messaging.

These should be considered **future architecture only**, not required class deliverables.

---

# 6. High-Level Architecture

```text
                         CITIZEN SIDE
                              |
                   Internet / SMS / Relay
                              |
                              v
                    +-------------------+
                    |  INGESTION / n8n  |
                    +---------+---------+
                              |
                    Basic deterministic
                       normalization
                              |
                              v
              +--------------------------------+
              |            ORACLE              |
              |                                |
              | Relational operational data    |
              | Spatial / geospatial data      |
              | Property graph                 |
              | Vector knowledge / RAG         |
              | JSON                           |
              | PL/SQL                         |
              | Constraints / transactions     |
              | Audit / evidence provenance    |
              +---------------+----------------+
                              |
                              v
                    +-------------------+
                    |       n8n         |
                    |   ORCHESTRATION   |
                    +---------+---------+
                              |
               +--------------+--------------+
               |              |              |
               v              v              v
        Deterministic      External        Oracle
           Rules         Verification     Retrieval
               |              |              |
               +--------------+--------------+
                              |
                              v
                       AGENTIC LAYER
                              |
               Structured + retrieved context
                              |
                              v
                     Incident Assessment
                              |
                              v
                     HUMAN COMMAND CENTER
                              |
                     Approve / Modify / Reject
                              |
                              v
                 n8n Executes Approved Action
                              |
                              v
                     Oracle Transaction
```

---

# 7. Clear Separation of Responsibilities

## 7.1 Citizen App

Owns:

- SOS capture;
- GPS acquisition;
- basic device/app identity;
- offline local queue;
- transport selection;
- retry/synchronization;
- SMS fallback;
- optional nearby relay.

Does **not** own authoritative emergency state.

---

## 7.2 n8n — Orchestration and Automation Layer

n8n should be the central workflow orchestrator.

Responsibilities:

- receive inbound SOS payloads;
- validate schema;
- normalize payloads;
- generate/check idempotency keys;
- call Oracle;
- trigger verification workflows;
- call weather/government/news/public-source integrations;
- execute deterministic branching;
- orchestrate retries;
- invoke embeddings;
- invoke the LLM;
- construct the agent context;
- request human approval;
- trigger approved downstream actions;
- send notifications;
- coordinate workflow state.

### Important

n8n is **not** the source of truth.

The original emergency report should be written to Oracle **before** long-running enrichment or agent execution whenever possible.

If an external API or LLM fails, the original emergency report must still exist.

---

## 7.3 Oracle — Authoritative Information and Intelligence Layer

Oracle owns persistent operational truth.

Primary responsibilities:

- incidents;
- SOS reports;
- responders;
- teams;
- vehicles;
- evacuation centers;
- resource inventories;
- dispatches;
- incident status;
- device/report history;
- spatial location;
- graph relationships;
- vectorized knowledge;
- external verification evidence;
- deterministic operational facts;
- PL/SQL procedures;
- constraints;
- transactions;
- auditing;
- historical records.

### Architectural rule

> **n8n coordinates the process. Oracle knows the state of the world. The LLM interprets context. The human authorizes consequential actions.**

---

# 8. Oracle Capabilities to Use

The project should be designed around **Oracle AI Database 26ai Free** where practical.

Core features of interest:

- relational SQL;
- PL/SQL;
- transactions;
- constraints;
- indexes;
- views;
- JSON;
- Oracle Spatial;
- SQL Property Graphs;
- Vector Search;
- auditing;
- SQLcl / MCP possibilities;
- ORDS if REST exposure is useful.

The project must not depend on paid Autonomous Database features for its graded/core functionality.

---

# 9. Relational Layer

Relational SQL answers:

> **What are the exact operational facts?**

Examples:

```text
Incident #8391
Emergency type: TRAPPED
People affected: 4
Status: OPEN
Created: 2 minutes ago

Responder R07
Status: AVAILABLE

Evacuation Center EC12
Current capacity remaining: 83
```

Relational data should remain authoritative for structured operational values.

---

# 10. Oracle Spatial / Geospatial Layer

Spatial answers:

> **Where is everything and what is near what?**

Potential uses:

- determine which barangay contains an SOS;
- find incidents within a radius;
- detect local incident clusters;
- locate nearest responders;
- locate nearest hospital;
- locate nearest evacuation center;
- calculate proximity between SOS and resources;
- calculate affected geographic areas;
- aggregate incidents by barangay/zone.

Example questions:

```text
Find all unresolved SOS reports within 700 meters.

Find the nearest available rescue unit.

Find the nearest evacuation center with capacity >= 4.

Count flood reports within 1 kilometer during the last 30 minutes.
```

Coordinates should be treated as spatial data, not merely two unrelated numeric columns.

---

# 11. Graph Layer

Graph answers:

> **How are entities connected?**

Example:

```text
DEVICE
  |
submitted
  |
REPORT
  |
linked to
  |
INCIDENT
  |
part of
  |
DISASTER CLUSTER
  |
affects
  |
BARANGAY
```

Another example:

```text
INCIDENT
  |
requires
  |
RESCUE CAPABILITY
  ^
  |
RESPONDER TEAM
  |
operates
  |
VEHICLE
```

Potential graph use cases:

- relationship-heavy incident investigations;
- report-to-incident clustering;
- shared-device analysis;
- responder capability mapping;
- event-to-barangay relationships;
- disaster cluster analysis;
- resource dependency relationships.

Graph should complement—not replace—normal SQL.

---

# 12. Vector Search and RAG

## 12.1 What Should Be Embedded

RAG is intended for **unstructured knowledge**, not live structured facts.

Potential knowledge sources:

- disaster-response SOPs;
- evacuation procedures;
- flood-response procedures;
- fire-response procedures;
- medical triage guidance;
- local government disaster manuals;
- emergency classifications;
- QCDRRMO-related documents;
- PAGASA guidance;
- historical after-action reports;
- responder training material;
- resource-allocation procedures;
- official policy documents.

Pipeline:

```text
Document
   |
   v
Chunking
   |
   v
NVIDIA Embedding Model
   |
   v
Embedding Vector
   |
   v
Oracle VECTOR storage
   |
   v
Semantic Retrieval
```

## 12.2 Embedding Choice

**No local embedding model is planned.**

Current intended approach:

- use available **NVIDIA embedding models/API access**;
- generate embeddings through n8n;
- store vectors in Oracle;
- retrieve relevant knowledge from Oracle during agent processing.

## 12.3 What Should NOT Be Embedded

Do not use vector search to answer values that SQL can retrieve exactly.

Examples:

```text
incident_status = OPEN
vehicle_available = TRUE
capacity_remaining = 83
latitude = ...
longitude = ...
```

These should come from SQL / Spatial / Graph retrieval.

---

# 13. Hybrid Context Retrieval

The agent should not rely on vector RAG alone.

ResQCity should build a **multi-source context package**.

```text
                   INCIDENT
                      |
                      v
                CONTEXT BUILDER
                      |
       +--------------+--------------+
       |              |              |
       v              v              v
  RELATIONAL       SPATIAL         GRAPH
     SQL          RETRIEVAL      RETRIEVAL
       |              |              |
       +--------------+--------------+
                      |
                      v
               VECTOR RETRIEVAL
                 SOP / Policy
                      |
                      v
              EXTERNAL EVIDENCE
                      |
                      v
                CONTEXT PACKAGE
                      |
                      v
                    LLM
```

This is more advanced than basic RAG.

The system combines:

- exact structured data;
- geographic context;
- entity relationships;
- semantic knowledge retrieval;
- external corroborating evidence.

---

# 14. Runtime LLM Strategy

**No local LLM is planned.**

Possible runtime models:

- **Luna**
- **DeepSeek V4 Flash**

The specific model can remain interchangeable.

The LLM is used for:

- semantic interpretation;
- summarizing evidence;
- comparing multiple reports;
- identifying contradictions;
- interpreting retrieved SOP sections;
- generating incident assessments;
- proposing response recommendations;
- explaining why an incident may need escalation.

The LLM must **not** become the system of record.

---

# 15. Deterministic vs Agentic Logic

This separation is essential.

## 15.1 Deterministic — Oracle + n8n

Examples:

- coordinates inside Quezon City?
- report schema valid?
- duplicate idempotency key?
- number of reports within 500 m?
- fresh GPS?
- mock-location flag?
- device reporting frequency?
- impossible device movement?
- evacuation center capacity?
- nearest responder?
- responder currently assigned?
- resource inventory available?
- number of independent corroborating devices?
- whether a report violates spam thresholds?
- deterministic credibility score inputs?
- deterministic urgency score inputs?

These should not be guessed by an LLM.

## 15.2 Agentic / Semantic — LLM

Examples:

- do several differently worded reports appear to describe the same event?
- does a news article support the citizen's report?
- which SOP section is most relevant?
- what contradictions exist between sources?
- summarize the current incident situation;
- explain an escalation;
- generate a proposed response plan.

---

# 16. SOS Verification and Anti-Abuse System

Citizen emergency reporting can be abused.

The system should **never reduce verification to a single "real/fake" decision**.

Maintain separate dimensions:

```text
URGENCY SCORE
CREDIBILITY SCORE
ABUSE RISK
```

A report may be highly urgent but poorly corroborated.

That report should still be surfaced to a human.

---

# 17. Verification Layers

## 17.1 Device / Application Authenticity

Possible signals:

- installation identity;
- device/app identity;
- request signatures;
- application integrity;
- device history.

Goal:

Prove that a message came from a legitimate ResQCity installation—not prove that the human is telling the truth.

---

## 17.2 Location Integrity

Possible signals:

- fresh GPS timestamp;
- GPS accuracy;
- location within expected service area;
- mock-location indicator;
- impossible movement from recent reports;
- spatial consistency with other signals.

---

## 17.3 Behavioral Abuse Detection

Possible abuse indicators:

- many SOS messages in a short period;
- impossible geographic jumps;
- contradictory emergency categories;
- repeated false/cancelled reports;
- abnormal device creation/reporting behavior;
- duplicate messages;
- coordinated suspicious device patterns.

---

## 17.4 Nearby Citizen Corroboration

Independent nearby reports are one of the strongest possible signals.

Example:

```text
6 independent devices
8 reports
430-meter radius
11-minute window
6 mention flooding
3 mention trapped residents
```

Oracle Spatial can support this analysis.

---

## 17.5 Official Sources

Potential higher-trust evidence:

- PAGASA;
- QC government / DRRMO advisories;
- official emergency bulletins;
- public government feeds;
- known hazard data.

These should be prioritized over arbitrary social posts.

---

## 17.6 News / Public Web / Social Evidence

n8n may call tools/workflows such as:

```text
check_pagasa_conditions()
check_official_qc_advisories()
search_recent_news()
check_public_social_sources()
```

Social media should be **supporting evidence only**.

Do not make the system dependent on arbitrary Facebook scraping or private posts.

Platform/API limitations may change.

---

# 18. Evidence Provenance

The LLM should never simply state:

> "Social media confirms flooding."

without preserving what it actually used.

Possible table:

```text
VERIFICATION_EVIDENCE

evidence_id
incident_id
source_type
source_name
source_reference
published_at
retrieved_at
location
distance_from_incident
evidence_summary
reliability_class
```

Every important external claim used during assessment should be auditable.

---

# 19. Credibility Scoring

A deterministic credibility score may combine weighted signals.

Example concept only:

```text
+ genuine application/device
+ fresh GPS
+ independent nearby reports
+ official hazard advisory
+ existing incident cluster
+ consistent historical behavior

- mock location
- impossible movement
- spam behavior
- repeated abuse
- contradictory device signals
```

Example:

```text
Deterministic Credibility: 76/100
Abuse Risk: 12/100
```

Then the LLM receives these facts and evidence and generates a semantic interpretation.

The LLM should **not** be the sole judge of whether a citizen is lying.

---

# 20. Incident vs Report Separation

This is an important Information Management concept.

Multiple citizen reports may describe the same physical emergency.

Therefore:

```text
INCIDENT
    |
    +-- REPORT
    +-- REPORT
    +-- REPORT
```

Example:

```text
Report A: "Flood, 3 trapped"
Report B: "Family trapped second floor"
Report C: "Need rescue ASAP"
```

If all originate from approximately the same location and time, they may correspond to **one incident with three reports**, not three independent incidents.

This separation supports:

- deduplication;
- corroboration;
- credibility scoring;
- incident clustering;
- better resource allocation.

---

# 21. Disaster Cluster Detection

If many reports appear within a small geographic/time window, create or recommend a disaster cluster.

Example:

```text
DISASTER CLUSTER DC-027

Type: Possible Flash Flood
Radius: 780 m
Reports: 14
Affected persons: 32+
Medical requests: 3
Trapped persons: 11
First report: 13:51
Latest report: 14:07
Growth: +8 reports / 10 minutes
```

This allows the command center to identify developing events rather than treating every report independently.

---

# 22. Resource Coordination

The system should manage limited emergency resources.

Examples:

- rescue teams;
- ambulances;
- rescue vehicles;
- medical supplies;
- food packs;
- drinking water;
- evacuation shelters;
- shelter capacity;
- specialist equipment.

The database must preserve real availability and assignment state.

---

# 23. Dynamic Resource Recommendation

A major showpiece feature.

Potential inputs:

```text
severity
people affected
waiting time
distance
resource requirement
responder capability
current responder status
vehicle availability
evacuation capacity
incident cluster severity
resource stock
```

The system may produce:

```text
Recommended Rescue Team: R07
Distance: 2.4 km
Recommended Ambulance: A03
Evacuation Center: EC12
Available Capacity: 83
```

The recommendation is not automatically executed.

---

# 24. Human-in-the-Loop Safety

The AI should **not autonomously dispatch emergency resources**.

Recommended pattern:

```text
Agent Recommendation
      |
      v
Human Command Operator
      |
 +----+-----+
 |          |
Approve    Modify/Reject
 |
 v
n8n
 |
 v
Approved Oracle Procedure/Transaction
 |
 v
Audit Record
```

Human operators retain authority over consequential actions.

---

# 25. Command Center UI

Primary interface:

- Quezon City map;
- active incident markers;
- incoming SOS queue;
- incident clusters;
- responder locations;
- hospitals;
- evacuation centers;
- shelter capacity;
- resource availability;
- credibility/urgency indicators;
- agent recommendations;
- dispatch status;
- evidence panel;
- audit history.

Example conceptual panel:

```text
SOS #QC-008391

TRAPPED — 4 PEOPLE

Urgency:      94/100  CRITICAL
Credibility:  87/100  HIGH
Abuse Risk:   12/100  LOW

Evidence:
✓ Fresh GPS
✓ Legitimate app/device
✓ 8 nearby SOS reports
✓ 6 report flooding
✓ Official hazard information consistent
○ 2 relevant public reports

Recommended:
Rescue Team R07
Evacuation Center EC12

[VERIFY BY CALL]
[APPROVE DISPATCH]
[INVESTIGATE]
```

---

# 25.1 Live Quezon City Map — Required SOS UX

This is a **core end-product requirement**, not merely presentation polish.

The command center must use a real interactive map of **Quezon City** as one of its primary operational interfaces.

When a valid SOS reaches the backend and is persisted in Oracle:

1. The SOS GPS coordinates are associated with the report/incident.
2. The command-center dashboard receives the new incident/report event.
3. A marker appears at the **actual reported geographic location** on the Quezon City map.
4. A newly received SOS marker should **pulse/blink visibly** so operators immediately notice it.
5. The pulsing/blinking behavior should continue until an authorized operator acknowledges or opens the alert.
6. After acknowledgement, the marker remains on the map but transitions to its normal incident-status visualization.
7. The marker should update as the incident status changes.
8. Clicking the marker should open the report/incident details, verification evidence, agent assessment, nearby resources, and available operator actions.

Conceptual behavior:

```text
Citizen presses SOS
        |
        v
GPS coordinates captured
        |
        v
Internet / SMS / Relay
        |
        v
n8n ingestion
        |
        v
Oracle stores raw SOS
        |
        v
Dashboard receives new-event update
        |
        v
MAP MARKER APPEARS AT REPORTED LOCATION
        |
        v
NEW SOS MARKER PULSES / BLINKS
        |
        v
Operator acknowledges / opens incident
        |
        v
Pulsing stops
        |
        v
Marker remains and reflects live incident status
```

Possible map-state convention:

```text
PULSING RED   = newly received / unacknowledged critical SOS
RED           = active critical incident
ORANGE        = high-priority incident
YELLOW        = moderate / under verification
BLUE          = responder or rescue unit
GREEN         = evacuation center
HOSPITAL ICON = hospital / medical facility
```

The exact color/style implementation may change later, but the required UX concept is:

> **A new citizen SOS should visibly light up its real reported position on the Quezon City command-center map and continue drawing operator attention until acknowledged.**

The map should eventually support operational overlays such as:

- citizen SOS reports;
- confirmed incidents;
- disaster clusters;
- responder/team locations;
- rescue vehicles;
- evacuation centers and remaining capacity;
- hospitals;
- affected barangays/zones;
- search or radius areas;
- incident density;
- dispatch routes/status where practical.

Oracle Spatial should provide the geospatial intelligence behind the map.

The frontend map is a visualization layer; it should not independently determine operational geographic facts.

Example:

```text
SOS Coordinates
      |
      v
Oracle Spatial
      |
      +-- Which barangay?
      +-- Nearby SOS reports?
      +-- Nearby incidents?
      +-- Nearest available responder?
      +-- Nearest hospital?
      +-- Nearest evacuation center with capacity?
      +-- Possible incident cluster?
      |
      v
Command-Center Map Layers
```

This feature should be demonstrated during the final presentation if technically feasible.

# 26. Potential Database Entities

Initial conceptual entities:

```text
CITIZENS
DEVICES

SOS_REPORTS
INCIDENTS
INCIDENT_REPORT_LINKS

INCIDENT_TYPES
PRIORITY_LEVELS
INCIDENT_STATUS_HISTORY

BARANGAYS
DISASTER_ZONES
DISASTER_EVENTS
DISASTER_CLUSTERS

EVACUATION_CENTERS
EVACUATION_CAPACITY_HISTORY

HOSPITALS

RESPONDERS
RESPONDER_TEAMS
RESPONDER_CAPABILITIES

VEHICLES
VEHICLE_LOCATIONS
DISPATCHES

RESOURCES
RESOURCE_INVENTORY
RESOURCE_MOVEMENTS

VERIFICATION_EVIDENCE

AGENT_ASSESSMENTS
AGENT_RECOMMENDATIONS
AGENT_ACTIONS

AUDIT_LOG
```

This is not yet the final normalized schema.

---

# 27. Event Model

Potential lifecycle events:

```text
SOS_CREATED
SOS_RECEIVED
SOS_VERIFIED
SOS_LINKED_TO_INCIDENT

INCIDENT_CREATED
INCIDENT_CLUSTERED
PRIORITY_CHANGED

RESPONDER_ASSIGNED
DISPATCH_RECOMMENDED
DISPATCH_APPROVED
TEAM_EN_ROUTE
TEAM_ARRIVED

VICTIM_RESCUED
INCIDENT_RESOLVED
```

Oracle event/queue capabilities may be investigated later, but are not mandatory for V1.

---

# 28. MCP Role

Oracle's MCP capabilities may be used as an **agent interface**, but the project should not depend on a paid Oracle cloud deployment.

Potential conceptual flow:

```text
n8n Agent
   |
   v
Controlled Oracle Tools / MCP
   |
   +-- SQL retrieval
   +-- spatial query
   +-- graph query
   +-- vector/RAG retrieval
   +-- approved stored procedure
```

MCP is an interface mechanism, not the database itself.

The first implementation may simply use n8n's Oracle connectivity and controlled SQL/PLSQL tools.

If SQLcl MCP works cleanly in the chosen local Oracle setup, it can become an advanced integration layer.

---

# 29. Proposed Free / Low-Cost Stack

## Core

### Database

**Oracle AI Database 26ai Free**

Use for:

- relational data;
- PL/SQL;
- transactions;
- Spatial;
- Property Graph;
- Vector Search;
- JSON;
- auditing.

### Automation

**n8n Community — self-hosted**

Use for:

- orchestration;
- deterministic workflows;
- external integrations;
- RAG ingestion;
- embedding calls;
- agent workflows;
- approvals;
- notifications.

### Embeddings

**NVIDIA embeddings**

No local embedding model is planned.

### LLM

Possible external runtime models:

- **Luna**
- **DeepSeek V4 Flash**

No local LLM is planned.

### Frontend

Possible:

- React;
- Next.js;
- Flutter;
- native Android;
- React Native.

Final choice deferred.

### API

Possible options:

- custom Node/Python backend;
- ORDS;
- n8n webhooks for selected endpoints.

Do not expose Oracle directly to citizen devices.

### External Hazard / Disaster Intelligence APIs — Finalized V1 Plan

The graded/core system must **not depend on iRISE-UP, a paid API, or approval-gated government access** in order to function.

External hazard information is treated as **corroborating evidence**, while Oracle remains the authoritative source of ResQCity operational state.

#### Core Public / Free Integrations

| Source | Primary ResQCity Use | V1 Status |
|---|---|---|
| **Open-Meteo** | Current/forecast precipitation, rainfall, temperature, wind, and general weather context for an SOS location | **Core** — public/free source; no dependency on QC access |
| **USGS Earthquake feeds/API** | Machine-readable earthquake event time, magnitude, depth, latitude, and longitude | **Core** — used for automated earthquake-event correlation |
| **GDACS feeds/API** | Secondary machine-readable alerts for major floods, tropical cyclones, earthquakes, and other large disaster events | **Core secondary source** |
| **PHIVOLCS public earthquake/hazard information** | Philippine authoritative earthquake corroboration and available public hazard/GIS information | **Core authoritative PH source** |
| **QC public datasets/pages** | Seed/reference information such as evacuation facilities and other publicly available QC geographic or emergency-related data | **Core reference data** |
| **ResQCity citizen SOS reports** | Primary citizen-level observations, nearby-report corroboration, incident creation, and local emergency evidence | **Core system-owned source** |
| **Simulated local QC sensor feed** | Prototype flood-water/rain sensor observations when real local sensor API access is unavailable | **Core academic fallback** |

#### Requested / Optional Official Integrations

##### QCDRRMO / iRISE-UP — Primary Access Request

Request **read-only academic/API access** where possible for:

- flood water-level sensor observations;
- rain-gauge observations;
- Automated Weather Station observations;
- sensor/station identifiers and metadata;
- sensor latitude/longitude;
- observation timestamps;
- limited historical observations;
- relevant QC weather/flood warning information;
- API response/schema documentation;
- an academic/developer API key if available;
- optional evacuation-center operational status/capacity if publicly releasable.

**Architectural rule:** iRISE-UP is an enhancement only. ResQCity must continue operating if QC does not grant access.

If access is granted, the simulated local sensor connector can be replaced by the real QC connector without changing the Oracle evidence model.

##### PAGASA — Secondary Official Integration

Use publicly accessible PAGASA advisories and warning products as official Philippine weather corroboration.

A structured PAGASA API may be integrated if stable access is available, but it must **not be required for V1**, because access/authentication conditions may vary by product.

#### Optional Future Sources

- **NASA FIRMS** — optional satellite thermal/fire hotspot evidence for large detectable fires; not treated as proof of a specific structure fire.
- **GeoRiskPH / HazardHunterPH advanced APIs** — optional future integration only; do not make the graded prototype dependent on approval/MOA-gated access.
- Additional government, sensor, or disaster feeds may be added later through the same evidence-provider interface.

#### Source Use by Hazard Type

```text
FLOOD / HEAVY RAIN
    Citizen SOS
    + Open-Meteo
    + GDACS when applicable
    + PAGASA public advisories
    + iRISE-UP/QCDRRMO sensors if access is granted
    + nearby independent SOS reports

EARTHQUAKE
    Citizen SOS
    + USGS earthquake event data
    + PHIVOLCS public information
    + nearby independent SOS reports

TROPICAL CYCLONE / MAJOR WEATHER EVENT
    Open-Meteo
    + GDACS
    + PAGASA public information
    + iRISE-UP/QCDRRMO if available

FIRE
    Citizen SOS
    + nearby independent SOS reports
    + operator/responder confirmation
    + optional NASA FIRMS for large thermal events

TRAPPED / MEDICAL / INDIVIDUAL RESCUE
    Citizen SOS
    + GPS/time consistency
    + nearby reports
    + optional media
    + operator/responder verification
```

#### Integration Pattern

External sources should **not be queried directly by the LLM**.

```text
External APIs / Public Sources
            |
            v
           n8n
            |
    fetch + normalize + validate
            |
            v
       Oracle Evidence Store
            |
            +-- source
            +-- source class
            +-- observation/event time
            +-- retrieval time
            +-- coordinates/affected area
            +-- reliability classification
            +-- normalized values
            +-- raw/reference payload where appropriate
            |
            v
     Incident Corroboration
            |
            v
    Deterministic Indicators
            |
            v
      Agent Context Package
```

The LLM receives the already retrieved and normalized context. It interprets evidence but does not become the authority for whether an external hazard event exists.

#### Evidence Source Classification

Use explicit source classes in Oracle so that evidence is not treated equally:

```text
OFFICIAL_PH          -> PHIVOLCS / PAGASA / QCDRRMO
OFFICIAL_LOCAL_QC    -> iRISE-UP / QCDRRMO when authorized
INTERNATIONAL_AUTH   -> USGS / GDACS
WEATHER_MODEL        -> Open-Meteo
LOCAL_SENSOR         -> real QC sensor or clearly marked simulated prototype sensor
CITIZEN_REPORT       -> ResQCity SOS
PUBLIC_SUPPORTING    -> approved public/news evidence if later implemented
```

This keeps the project free-first while leaving a clean upgrade path for official QC sensor integration.

---

# 30. Development vs Runtime AI

The user's Codex subscription may assist with development, implementation, architecture, debugging, and code generation.

This is separate from the runtime ResQCity LLM.

```text
DEVELOPMENT

Developer
   |
   v
Codex
   |
   v
Build ResQCity
```

```text
RUNTIME

SOS
 |
 v
n8n
 |
 v
Oracle Context
 |
 v
Luna / DeepSeek V4 Flash
 |
 v
Assessment
```

The runtime system should not depend on ChatGPT/Codex subscription access.

---

# 31. Free-First Project Rule

Freeze this requirement:

> **The complete graded/core ResQCity functionality must operate using free or self-hosted components. Paid APIs and cloud services may only be optional enhancements and must never be required for the class demonstration.**

Potential non-free/variable items:

- real SMS carrier costs;
- commercial SMS gateways;
- paid social/network APIs;
- public production hosting;
- premium LLM endpoints;
- premium news/search APIs.

The project must remain functional without these.

---

# 32. Why This Is Still an Information Management Project

Despite the AI/agentic features, the project fundamentally depends on database design.

Topics demonstrated may include:

- ER modeling;
- normalization;
- PK/FK design;
- constraints;
- SQL joins;
- indexes;
- spatial indexes;
- transactions;
- concurrency;
- views;
- materialized views;
- stored procedures;
- PL/SQL;
- triggers;
- auditability;
- security/roles;
- historical state;
- data provenance;
- event modeling;
- graph relationships;
- vector retrieval;
- geospatial queries.

The AI layer exists **because the information architecture is strong**, not as a replacement for database engineering.

---

# 33. Intended Presentation Scenario

A strong final demo could proceed like this:

1. Citizen opens the ResQCity mobile application.
2. Wi-Fi/mobile data is disabled.
3. Citizen submits:

```text
TRAPPED
4 PEOPLE
```

4. The app determines available transport.
5. It either:
   - sends through SMS; or
   - queues locally; or
   - relays through another device.
6. The report reaches the system.
7. Oracle records the raw SOS immediately.
8. A new marker appears on the command center map.
9. Oracle Spatial checks nearby incidents and resources.
10. Oracle relational queries retrieve responder/resource state.
11. Graph queries retrieve relevant relationships.
12. Oracle Vector Search retrieves the relevant disaster SOP/guidance.
13. n8n retrieves available external corroborating evidence.
14. Deterministic credibility, abuse-risk, and urgency indicators are calculated.
15. The LLM receives the assembled context.
16. The agent generates a response recommendation.
17. A human operator reviews it.
18. Operator approves.
19. n8n executes the approved operation.
20. Oracle transactionally records the dispatch.
21. The dashboard reflects the responder movement/state.
22. Every important decision/evidence/action is auditable.

---

# 34. Major Design Principles

1. **Oracle is the source of truth.**
2. **n8n orchestrates; it does not replace Oracle.**
3. **Store emergency data before long-running enrichment.**
4. **Use deterministic computation whenever deterministic computation is possible.**
5. **Use the LLM for semantic interpretation, not exact operational facts.**
6. **RAG is one retrieval channel, not the whole intelligence system.**
7. **SQL, Spatial, Graph, Vector, and external evidence work together.**
8. **Never classify an SOS simply as REAL or FAKE.**
9. **Separate urgency, credibility, and abuse risk.**
10. **Do not automatically discard weakly corroborated high-urgency reports.**
11. **Human operators approve consequential dispatch actions.**
12. **Preserve provenance and auditability.**
13. **Do not depend on arbitrary social-media scraping.**
14. **Keep core functionality free/self-hosted.**
15. **Avoid turning the project into a telecom/hardware project.**
16. **Make the database sophistication visible during the presentation.**

---

# 35. Scope Guidance

## Strong Core Scope

- Oracle relational model;
- citizen SOS;
- Quezon City map;
- Oracle Spatial;
- incident/report separation;
- nearby SOS corroboration;
- responder/resource management;
- deterministic n8n workflow;
- NVIDIA embedding pipeline;
- Oracle Vector Search / RAG;
- Luna or DeepSeek V4 Flash agent;
- credibility / urgency / abuse indicators;
- human-approved dispatch;
- audit trail.

## Advanced Stretch Scope

- Property graph queries;
- automatic incident clustering;
- SMS fallback;
- one-hop nearby device relay;
- live PAGASA / government corroboration;
- news/public-web corroboration;
- more sophisticated resource optimization;
- MCP-based Oracle tools.

## Future / Do Not Require for First Version

- full multi-hop mesh network;
- LoRa deployment;
- satellite communications;
- full government integration;
- production-scale public deployment;
- unrestricted social-media ingestion;
- autonomous emergency dispatch;
- advanced telecom infrastructure.

---

# 36. Key Risks / Unknowns to Revisit

Before implementation, verify:

- exact Oracle version required by professor;
- whether Oracle 26ai Free is allowed;
- group size;
- expected semester deliverables;
- whether mobile development is expected or optional;
- availability/limits of chosen NVIDIA embedding API;
- availability/limits of Luna / DeepSeek V4 Flash runtime;
- n8n Oracle node/version capabilities at implementation time;
- Oracle Spatial syntax/features needed;
- Property Graph requirements;
- Vector Search workflow;
- SQLcl MCP maturity/compatibility;
- Android SMS permissions;
- device relay implementation feasibility;
- available public government/weather APIs;
- social/news API limitations;
- privacy requirements;
- ethical handling of simulated emergency data;
- realistic synthetic QC dataset;
- whether actual QC geographic boundary data can be used.

Because this project is intentionally deferred, **all fast-changing tooling/API details should be re-verified before implementation.**

---

# 37. Immediate Next Task When Project Is Reopened

Do **not** immediately start coding.

Recommended next task:

> **Run a formal feasibility + architecture research pass based on the professor's actual Oracle requirements and the current free tooling available at that time.**

Research should specifically confirm:

1. exact Oracle edition/version available;
2. Oracle 26ai Free feature availability;
3. Oracle Spatial implementation;
4. SQL Property Graph implementation;
5. Oracle Vector Search + NVIDIA embeddings;
6. n8n ↔ Oracle integration;
7. n8n agent tooling;
8. Luna / DeepSeek V4 Flash runtime integration;
9. SMS fallback feasibility;
10. one-hop offline device relay feasibility;
11. official Philippine/QC disaster information sources;
12. anti-abuse architecture;
13. normalized Oracle schema;
14. command-center map architecture;
15. realistic project scope for the class timeline.

Only after that should the project move into detailed architecture and implementation planning.

---

# 38. Current Frozen Concept

**Working Name**

> **ResQCity — Oracle-Powered Agentic Disaster Response & Citizen SOS Network**

**Core Flow**

```text
Citizen SOS
    |
Internet / SMS / Relay
    |
    v
n8n Ingestion
    |
    v
Oracle Raw Persistence
    |
    v
Oracle SQL + Spatial + Graph + Vector
    |
    +-- Operational context
    +-- Geographic context
    +-- Relationship context
    +-- RAG knowledge
    |
    v
n8n Deterministic Verification
    |
    +-- Device signals
    +-- Abuse signals
    +-- Nearby SOS
    +-- Official evidence
    +-- News/public-web evidence
    |
    v
Context Builder
    |
    v
Luna / DeepSeek V4 Flash
    |
    v
Agent Assessment
    |
    +-- Urgency
    +-- Credibility interpretation
    +-- Contradictions
    +-- Recommended response
    |
    v
Human Command Operator
    |
Approve / Modify / Reject
    |
    v
n8n
    |
    v
Approved Oracle Transaction
    |
    v
Dispatch / Resource Update / Audit
```

---

## Final Project Philosophy

ResQCity should not be presented as:

> "We connected an LLM to Oracle."

It should be presented as:

> **A resilient emergency-information and resource-coordination system where Oracle maintains operational truth, geospatial intelligence, graph relationships, and RAG knowledge; n8n deterministically orchestrates the response workflow; external models interpret the assembled evidence; and authorized humans make final emergency-response decisions.**

That distinction is the core of the project.

---

# 39. Finalized V1 Technology Stack — Frozen for Implementation

> **Status:** Approved / frozen for the first implementation cycle.
>
> This section **does not delete or rewrite earlier concept notes**. Where earlier sections say that a frontend/backend choice was deferred, this section now records the final V1 decision and should be treated as the implementation authority unless a blocking technical issue is proven during Milestone 0.

## 39.1 Citizen Mobile Application

**Final choice:** **React Native + Expo Development Build + TypeScript**

**Primary V1 target:** **Android**

Responsibilities:

- citizen SOS submission;
- emergency category selection;
- affected-person count;
- GPS acquisition;
- optional short message/media where feasible;
- device/application identity metadata;
- connectivity-state awareness;
- local offline SOS persistence;
- retry/synchronization after connectivity returns;
- future SMS fallback and nearby-device relay experimentation.

### Local Mobile Persistence

Use **SQLite** on the mobile device for the local SOS queue.

Conceptual local queue:

```text
LOCAL_SOS_QUEUE

local_id
payload_json
created_at
transmission_status
retry_count
last_attempt_at
server_sos_id
```

Required behavior:

```text
Citizen presses SOS
        |
        v
Persist SOS locally first
        |
        v
Attempt normal API transmission
        |
        +---- success ---> mark SYNCED
        |
        +---- failure ---> keep PENDING
                              |
                              v
                         retry later
```

**Expo Go is not the long-term runtime target.** Use an Expo Development Build so custom native Android functionality can be introduced later if required for SMS/network/device-relay features.

---

## 39.2 Command-Center Web Application

**Final choice:** **Next.js + React + TypeScript**

**Map engine:** **MapLibre GL JS**

**Initial map tile/style source:** **OpenFreeMap / OpenStreetMap-derived map data**, subject to re-verification of usage terms before final deployment.

**UI approach:** map-first command-center interface using reusable React components, Tailwind CSS, and purposeful motion/animation.

The command center is **not** a traditional card-first dashboard. The Quezon City map is the primary operational canvas.

Core UI behavior:

```text
FULLSCREEN QUEZON CITY MAP

+ live SOS / incident markers
+ pulsing unacknowledged critical alerts
+ smooth fly-to / ease-to navigation
+ floating SOS alert queue
+ contextual incident inspector
+ responder overlays
+ vehicle overlays where practical
+ evacuation-center overlays
+ hospital overlays
+ compact operational-status widgets
+ layer/filter controls
```

When an operator clicks an alert:

```text
Alert selected
     |
     v
Map smoothly moves to incident
     |
     v
Incident panel opens
     |
     v
Operator acknowledges / investigates / acts
```

---

## 39.3 Backend Application

**Final choice:** **NestJS + TypeScript**

The backend is the controlled application/API layer between clients and Oracle.

Responsibilities:

- REST API for citizen and command-center operations;
- authentication and authorization;
- schema/request validation;
- business/domain services;
- controlled Oracle access;
- transactional application operations;
- real-time event publication;
- n8n integration triggers/callbacks;
- system error handling and observability.

Suggested domain modules:

```text
AuthModule
SOSModule
IncidentModule
ResponderModule
VehicleModule
ResourceModule
EvacuationModule
DispatchModule
EvidenceModule
SpatialModule
RealtimeModule
AuditModule
```

### API Style

Use:

- **REST** for normal commands/queries;
- **Socket.IO WebSockets** for command-center real-time events.

Example:

```text
Mobile App
    |
    | REST
    v
NestJS API
    |
    v
Oracle COMMIT
    |
    +---- WebSocket event ---> Command Center
    |
    +---- async workflow ----> n8n
```

The command-center alert **must not wait for AI, RAG, weather APIs, or long-running verification** before a valid SOS becomes visible.

---

## 39.4 Oracle Database Layer

**Final choice:** **Oracle AI Database 26ai Free** where compatible with the course requirements.

Oracle remains the **authoritative source of operational truth**.

Core Oracle capabilities:

- normalized relational schema;
- SQL;
- PL/SQL;
- PK/FK constraints;
- check/unique constraints;
- indexes;
- views;
- transactions;
- JSON where appropriate;
- Oracle Spatial;
- Vector Search/RAG storage and retrieval;
- audit/history tables;
- controlled security/roles.

### Database Driver

Use the official **`node-oracledb`** driver from NestJS.

### ORM Rule

Do **not** make a general-purpose ORM the primary Oracle abstraction.

Prefer:

```text
NestJS Service
      |
Repository / Data Access Layer
      |
node-oracledb
      |
SQL / PL/SQL
      |
Oracle
```

Reason:

The project intentionally needs visible Oracle features such as Spatial SQL, PL/SQL, transactions, Vector Search, advanced queries, and database constraints. These should remain explicit and demonstrable.

### Property Graph

Oracle Property Graph remains an **advanced/stretch feature** and is not a V1 blocking dependency.

---

## 39.5 n8n Automation Layer

**Final choice:** **n8n Community Edition — self-hosted**

n8n is the workflow orchestrator, **not the application backend and not the source of truth**.

Use n8n for:

- external hazard/weather API calls;
- evidence normalization;
- scheduled ingestion;
- retries/backoff;
- verification workflows;
- deterministic orchestration;
- embedding generation;
- RAG ingestion workflows;
- LLM invocation;
- notifications;
- asynchronous enrichment;
- optional iRISE-UP/QCDRRMO integration if access is granted.

Do not use this as the primary architecture:

```text
Citizen App
   |
   v
n8n webhook
   |
   v
Oracle
```

Preferred core path:

```text
Citizen App
   |
   v
NestJS API
   |
   v
Oracle persistence / COMMIT
   |
   +--------> immediate realtime alert
   |
   +--------> n8n enrichment
```

---

## 39.6 Authentication and Roles

Use backend-controlled authentication with **JWT + RBAC** for the academic prototype.

Initial roles:

```text
CITIZEN
OPERATOR
RESOURCE_MANAGER
ADMIN
```

Responder-specific application access may be introduced later if it materially improves the V1 workflow.

Citizen identity may initially use controlled application/device identity rather than attempting to reproduce a national identity-verification system.

---

## 39.7 Finalized External Intelligence Dependency Rule

The API/data-source strategy defined earlier in this document remains authoritative.

Core implementation must be able to operate with:

- ResQCity citizen SOS data;
- free/public weather and disaster intelligence sources already finalized in the API section;
- public Philippine hazard information where technically accessible;
- synthetic/local academic sensor observations when no unrestricted hyperlocal QC feed exists.

**QCDRRMO/iRISE-UP access is a high-value optional integration, not a requirement for the graded core.**

If granted, it should enter the same evidence pipeline through n8n and Oracle rather than creating a separate architecture.

---

## 39.8 Final V1 Runtime Architecture

```text
                 +----------------------+
                 |  REACT NATIVE APP    |
                 |  Citizen / Android   |
                 +----------+-----------+
                            |
                            | REST
                            v
                 +----------------------+
                 |       NESTJS         |
                 |   Controlled API     |
                 +----------+-----------+
                            |
                            v
                 +----------------------+
                 | ORACLE AI DB 26ai    |
                 |  SOURCE OF TRUTH     |
                 +----------+-----------+
                            |
                    after successful
                       persistence
                    +-------+-------+
                    |               |
                    v               v
              WebSocket event      n8n
                    |               |
                    |        external evidence
                    |        deterministic flows
                    |        embeddings / RAG
                    |        agent processing
                    |               |
                    |               v
                    |             Oracle
                    |               |
                    +-------+-------+
                            v
                 +----------------------+
                 | NEXT.JS COMMAND      |
                 | CENTER + MAPLIBRE    |
                 +----------------------+
```

---

## 39.9 Repository Structure

Use a TypeScript-focused monorepo with **pnpm workspaces**.

Recommended structure:

```text
resqcity/
|
+-- apps/
|   +-- mobile/             # React Native + Expo
|   +-- command-center/     # Next.js + MapLibre
|   +-- api/                # NestJS
|
+-- packages/
|   +-- types/
|   +-- config/
|   +-- shared/
|
+-- database/
|   +-- schema/
|   +-- migrations/
|   +-- procedures/
|   +-- views/
|   +-- spatial/
|   +-- vector/
|   +-- seeds/
|
+-- n8n/
|   +-- workflows/
|
+-- docs/
|
+-- docker/
|
+-- README.md
```

Do not introduce another operational database such as PostgreSQL, Supabase, Firebase, Pinecone, or Neo4j into the V1 unless a later requirement cannot reasonably be satisfied by Oracle.

---

# 40. Canonical Implementation Roadmap — Frozen Milestones

> **Implementation rule:** Each milestone must end with a working, demonstrable state. Do not build large disconnected subsystems for weeks and hope they integrate at the end.

---

## Milestone 0 — V1 Freeze and Technical Feasibility Spike

Before feature implementation, verify the frozen stack in the actual development environment.

Tasks:

1. create repository/monorepo;
2. install and start Oracle AI Database 26ai Free;
3. start n8n Community locally;
4. scaffold NestJS API;
5. scaffold Next.js command center;
6. scaffold React Native/Expo mobile app;
7. confirm NestJS can connect to Oracle using `node-oracledb`;
8. execute a basic Oracle read/write test;
9. confirm a basic Oracle Spatial operation works;
10. confirm Oracle VECTOR capability is available for later milestones;
11. confirm n8n can execute a controlled Oracle operation or call the NestJS API;
12. render a Quezon City map through MapLibre in the command center;
13. run the mobile application on the target Android device/emulator.

**Exit criterion:** all critical technologies have individually passed a minimal feasibility test. Any blocking incompatibility must be resolved here before the architecture is expanded.

---

## Milestone 1 — Oracle DBMS Foundation

Build the database before building advanced product behavior.

Tasks:

- finalize ERD;
- normalize the core schema;
- create primary/foreign keys;
- define status/reference tables;
- add integrity constraints;
- create required indexes;
- establish audit fields;
- create initial views;
- establish schema/migration scripts in version control.

Initial core entities should include, as appropriate:

```text
USERS
CITIZENS
DEVICES
SOS_REPORTS
INCIDENTS
INCIDENT_REPORT_LINKS
INCIDENT_STATUS_HISTORY
RESPONDERS
RESPONDER_TEAMS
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

**Exit criterion:** the core emergency-information model exists in Oracle with valid relationships and can be inspected/query-tested independently of the UI.

---

## Milestone 2 — Database Logic, PL/SQL, Transactions, and Seed Data

Implement the most important DBMS behavior before AI or external APIs.

Tasks:

- write core SQL queries;
- create views for common operational retrieval;
- create initial PL/SQL procedures/packages;
- implement controlled state transitions;
- implement transaction-safe dispatch/resource updates;
- establish audit/history writing behavior;
- seed a realistic academic Quezon City dataset.

Seed data should include a controlled set of:

- barangays/geographic areas;
- responder teams;
- responders/capabilities;
- vehicles;
- evacuation centers;
- hospitals where needed for the map;
- resources/inventory;
- sample incidents and reports.

**Exit criterion:** Oracle alone can represent and safely change the main operational state of the prototype.

---

## Milestone 3 — Citizen SOS Submission

Build the first user-facing mobile workflow.

Tasks:

- emergency category selection;
- people-affected input;
- GPS capture;
- timestamp;
- optional message;
- local SQLite queue;
- normal REST submission to NestJS;
- server validation;
- Oracle persistence;
- success/pending/error states.

The mobile application should persist a locally created SOS before transmission so failed connectivity does not immediately destroy the report.

**Exit criterion:** a citizen can create an SOS on the mobile application and the validated report is persisted in Oracle.

---

## Milestone 4 — First Complete Vertical Slice: SOS -> Oracle -> Map

This is the first major product milestone.

Implement:

```text
Citizen submits:
TRAPPED
4 PEOPLE
GPS coordinates
        |
        v
NestJS
        |
        v
Oracle COMMIT
        |
        v
Realtime event
        |
        v
Command-center map
        |
        v
New SOS marker appears at correct location
```

Tasks:

- NestJS WebSocket gateway;
- command-center WebSocket client;
- map marker placement from stored coordinates;
- new-alert state;
- basic incident/report detail display.

**Exit criterion:** submission from one device/browser visibly creates a new map alert in the command center without manual refresh.

---

## Milestone 5 — Map-First Command Center

Turn the vertical slice into the intended ResQCity operational interface.

Implement:

- full-screen QC map;
- pulsing/rippling new-alert markers;
- floating alert queue;
- smooth `flyTo`/camera navigation;
- selected-incident drawer/panel;
- acknowledge action;
- incident status visualization;
- responder overlay;
- evacuation-center overlay;
- hospital overlay where useful;
- compact operational-status UI around the map.

Required interaction:

```text
NEW SOS
   |
   v
Pulsing marker + alert item
   |
   v
Operator selects alert
   |
   v
Map smoothly navigates to location
   |
   v
Incident/report details open
   |
   v
Operator acknowledges
   |
   v
Oracle status changes
   |
   v
Pulsing stops but marker remains
```

**Exit criterion:** ResQCity is already recognizably usable as a map-centered emergency command interface.

---

## Milestone 6 — Incident, Responder, Resource, and Dispatch Lifecycle

Make the system operationally meaningful beyond displaying reports.

Implement:

- report-to-incident linking;
- creation of new incidents when necessary;
- incident status lifecycle;
- responder/team availability;
- responder capabilities;
- vehicle state;
- evacuation-center capacity;
- resource inventory;
- dispatch records;
- status/history records;
- operator actions.

Maintain the conceptual distinction:

```text
REPORT = what a citizen submitted
INCIDENT = the operational emergency event
```

**Exit criterion:** an operator can manage one emergency from incoming report through incident creation/linking, resource selection, dispatch state, and resolution.

---

## Milestone 7 — Oracle Spatial Intelligence

Move geographic reasoning into Oracle rather than implementing it only in frontend JavaScript.

Implement and test:

- point storage using Oracle Spatial-compatible data;
- spatial indexes;
- identify the barangay/area containing an SOS;
- nearby SOS/incidents within a radius;
- nearest available responder/team;
- nearest hospital where relevant;
- nearest evacuation center with sufficient capacity;
- geographic clustering primitives required by later verification logic.

**Exit criterion:** the command center can ask Oracle location-aware operational questions and visualize the returned answers.

---

## Milestone 8 — Transactional Dispatch and Audit Integrity

Implement the strongest DBMS transaction workflow.

Example approved dispatch operation:

```text
Validate incident is active
Validate team is available
Validate vehicle/resource availability
        |
        v
CREATE DISPATCH
UPDATE TEAM -> ASSIGNED
UPDATE VEHICLE -> DEPLOYED
UPDATE INCIDENT -> RESPONDING
WRITE STATUS HISTORY
WRITE AUDIT RECORD
        |
        v
COMMIT
```

If a required step fails, the operation should not leave partially committed operational state.

Also test conflicting assignments/concurrency scenarios at prototype level.

**Exit criterion:** critical dispatch/resource state changes are transactionally consistent and auditable.

---

## Milestone 9 — n8n Orchestration Layer

Introduce n8n only after the core application/database path works.

Tasks:

- create versioned n8n workflows;
- receive controlled incident/SOS enrichment triggers;
- call external data sources;
- normalize responses;
- implement retry/failure branches;
- store evidence/results through controlled API/Oracle operations;
- keep original SOS persistence independent of enrichment success.

**Exit criterion:** external workflows can fail or retry without losing/corrupting the authoritative SOS/incident state.

---

## Milestone 10 — Deterministic Verification and Scoring

Implement non-LLM verification first.

Potential deterministic inputs:

- coordinates inside Quezon City;
- GPS freshness/accuracy indicators;
- duplicate/idempotency checks;
- device reporting rate;
- impossible movement patterns where practical;
- nearby independent reports;
- spatial/time-window corroboration;
- current official hazard evidence;
- current resource availability;
- spam/abuse thresholds.

Maintain separate outputs:

```text
URGENCY
CREDIBILITY
ABUSE RISK
```

The system must not reduce emergency validity to a single `REAL`/`FAKE` flag.

**Exit criterion:** ResQCity can produce an evidence-backed deterministic assessment without requiring an LLM.

---

## Milestone 11 — External Hazard/Evidence Integration

Activate the finalized public/free API and disaster-intelligence sources from the earlier API strategy section.

Use n8n to:

```text
fetch
  |
normalize
  |
classify source/reliability
  |
store provenance
  |
associate with incident
```

Every stored external evidence item should preserve enough metadata to reconstruct where it came from and when it was retrieved.

QCDRRMO/iRISE-UP integration may be enabled here if access is granted; otherwise use the established public/synthetic fallback without blocking the milestone.

**Exit criterion:** active incidents can display traceable external corroborating evidence in the command center.

---

## Milestone 12 — Oracle Vector Search / RAG

Add unstructured emergency-response knowledge only after operational data is stable.

Initial corpus may include selected:

- flood-response procedures;
- fire-response procedures;
- evacuation procedures;
- medical/triage guidance appropriate for the project;
- disaster-response policies/SOPs;
- resource-allocation procedures.

Pipeline:

```text
Document
   |
   v
Chunking
   |
   v
Embedding generation
   |
   v
Oracle VECTOR storage
   |
   v
Similarity retrieval
```

Prove retrieval quality before involving the runtime LLM.

**Exit criterion:** given an incident, Oracle can retrieve relevant procedural knowledge deterministically enough to be inspected in the UI/logs.

---

## Milestone 13 — Agentic Incident Assessment

Only now add the LLM semantic layer.

Build the model context from controlled sources:

```text
Relational SQL   -> exact operational facts
Oracle Spatial  -> geographic/resource context
Evidence        -> corroborating sources
Scores          -> deterministic indicators
Vector Search   -> relevant SOP/procedure
```

Use the LLM for:

- situation summarization;
- contradiction identification;
- evidence interpretation;
- procedure interpretation;
- response recommendation;
- explanation of recommendation.

Do not let the model become the system of record or automatically commit consequential dispatch actions.

**Exit criterion:** the AI improves an already-functional ResQCity system and can be removed without destroying the core DBMS workflow.

---

## Milestone 14 — Human-Supervised Recommendation and Approval Flow

Integrate the agent recommendation with the command-center workflow.

Operator options:

```text
[APPROVE]
[MODIFY]
[REJECT]
[INVESTIGATE]
```

Approved changes must use controlled backend/database procedures and produce audit records.

**Exit criterion:** an AI recommendation can be reviewed and converted into a human-authorized, transactionally recorded operational action.

---

## Milestone 15 — Historical, Readiness, and Post-Incident Information Layer

Make the database useful before, during, and after disasters.

Add useful views/analytics for:

- incident history;
- response/acknowledgement times;
- frequently affected areas;
- responder deployment history;
- vehicle utilization;
- evacuation-center utilization;
- resource consumption/movements;
- inventory replenishment needs;
- after-action review;
- audit reconstruction.

The project should visibly support this lifecycle:

```text
PREPAREDNESS
     |
     v
RESPONSE
     |
     v
RECOVERY / RESOLUTION
     |
     v
HISTORICAL ANALYSIS
     |
     v
IMPROVED PREPAREDNESS
```

**Exit criterion:** closed incidents remain useful as historical and analytical information rather than becoming dead records.

---

## Milestone 16 — Reliability, Realtime Polish, UX Polish, and Demonstration Hardening

After the functional system exists, harden it.

Tasks may include:

- reconnection handling;
- WebSocket recovery;
- loading/error/empty states;
- smoother map transitions;
- alert animation polish;
- map-layer performance;
- mobile offline retry behavior;
- operator workflow usability;
- test data reset/reseed tooling;
- deterministic demo scenario;
- backup/restore scripts where useful;
- presentation-visible DBMS evidence.

**Exit criterion:** the complete core can be demonstrated repeatedly without fragile manual intervention.

---

## Milestone 17 — Stretch Features Only After Core Completion

Do not begin these while core milestone requirements are failing.

Possible stretch features:

- Oracle Property Graph queries;
- automatic disaster-cluster generation;
- live QCDRRMO/iRISE-UP sensor integration;
- SMS fallback;
- one-hop nearby-device relay;
- additional official Philippine data integrations;
- advanced resource optimization;
- animated responder routing/location updates;
- map heatmaps/density layers;
- MCP-based controlled Oracle tools.

Future-only items remain out of the required first version:

- full multi-hop mesh networking;
- LoRa municipal infrastructure;
- satellite communication;
- production-scale public deployment;
- unrestricted social-media ingestion;
- autonomous emergency dispatch.

---

# 41. Implementation Guardrails — Do Not Break These Rules

1. **Oracle remains the source of operational truth.**
2. **Citizen/mobile clients never connect directly to Oracle.**
3. **Persist a valid SOS before long-running enrichment whenever possible.**
4. **A new SOS becomes visible to operators before AI/RAG processing finishes.**
5. **n8n orchestrates asynchronous work; it does not replace the backend or Oracle.**
6. **Use deterministic computation for deterministic facts.**
7. **The LLM performs semantic interpretation, not exact operational-state retrieval.**
8. **Urgency, credibility, and abuse risk remain separate concepts.**
9. **Weak corroboration must not automatically suppress a potentially life-threatening report.**
10. **Consequential resource/dispatch actions require human authorization.**
11. **Important external evidence must preserve provenance.**
12. **Core functionality must not depend on paid APIs or restricted government access.**
13. **iRISE-UP/QCDRRMO data is an optional evidence connector, never a V1 blocker.**
14. **Do not introduce a second operational database unless a proven requirement demands it.**
15. **Oracle Spatial owns geographic reasoning; the frontend primarily visualizes results.**
16. **Vector Search stores/retrieves unstructured knowledge; exact live facts remain relational/spatial.**
17. **Property Graph remains optional until relational + Spatial + Vector core is stable.**
18. **Every milestone must produce a demonstrably working system state.**
19. **Do not sacrifice database correctness for frontend polish.**
20. **Do not sacrifice usable operator UX for unnecessary technical complexity.**

---

# 42. First Implementation Target

When development begins, do not attempt to build the complete ResQCity vision immediately.

The first major target is:

> **A citizen submits an SOS from the React Native application; the NestJS backend validates and persists it in Oracle; within seconds a pulsing marker appears at the correct reported location on the Next.js Quezon City command-center map; selecting the alert smoothly navigates to the marker and opens the stored report information.**

This target proves the critical application chain:

```text
React Native
     |
     v
NestJS
     |
     v
Oracle
     |
     v
Realtime Event
     |
     v
Next.js + MapLibre
```

Once this vertical slice works reliably, expand through the frozen milestones in order.

---

# 43. Current Implementation Status

**Architecture:** Frozen for V1 implementation.

**Frontend choices:** Finalized.

**Backend choice:** Finalized.

**Oracle role:** Finalized.

**n8n role:** Finalized.

**External API strategy:** Finalized in the earlier API section.

**Milestone roadmap:** Finalized in Section 40.

**Next action:** Begin **Milestone 0 — V1 Freeze and Technical Feasibility Spike**, then proceed to the Oracle DBMS foundation only after the critical stack components have passed their minimal tests.
