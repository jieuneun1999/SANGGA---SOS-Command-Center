# SANGGA

**Oracle-powered emergency response and resource management information system**

*Kasangga sa oras ng saklolo — your ally in times of need.*

SANGGA connects citizens in Quezon City with authorized emergency response personnel through a mobile SOS application and a real-time, map-first Command Center. It brings emergency reports, geographic context, response teams, vehicles, supplies and evidence-assisted assessment into one database-driven operational workflow.

Built as an Information Management academic project (CC105), SANGGA demonstrates how a relational database can support transactional operations, spatial intelligence and semantic knowledge retrieval alongside human-supervised AI.

> **AI advises. People decide. Oracle records.** SANGGA is an academic prototype, not an official emergency service.

## Project overview

| Citizen | Dispatcher | Administrator |
| --- | --- | --- |
| Submit an SOS without creating an account; select a location, category and affected-person count; track response progress. | Review incoming reports, assess evidence, link reports to incidents, select eligible resources and authorize dispatch. | Maintain staff, responders, capabilities, teams, vehicles, supply catalogues, inventory holdings and audit records. |

[Citizen interface gallery](docs/design/MOBILE_UI_REFERENCE.md) · [Final demonstration guide](docs/presentation/FINAL-DEMO-GUIDE.md) · [Design system](docs/design/README.md)

![Administration resource catalog — presentation evidence](docs/evidence/sangga-final-polish/screenshots/admin-catalog.png)

## System design

```mermaid
flowchart TD
    M["Citizen · React Native / Expo"] -->|REST| A["NestJS · TypeScript API"]
    C["Command Center · Next.js / MapLibre"] <-->|REST + Socket.IO| A
    A <-->|SQL / PL/SQL| O[("Oracle AI Database 26ai")]
    A <-->|Authorized workflow endpoints| N["n8n · workflow orchestration"]
    A --> E["External hazard APIs"]
    A --> D["Deterministic verification"]
    A <-->|Embedding requests| V["NVIDIA Nemotron"]
    A <-->|Advisory assessment| L["DeepSeek via OpenRouter"]
    O --- S["Spatial queries · Vector Search · Transactions"]
```

| Layer | Technology and responsibility |
| --- | --- |
| Presentation | React Native / Expo citizen application; Next.js, React and MapLibre Command Center |
| Application | NestJS and TypeScript; authentication, validation, business rules, REST and Socket.IO |
| Data | Oracle AI Database 26ai Free, SQL, PL/SQL and official node-oracledb driver |
| Intelligence | Oracle Spatial and Vector Search, NVIDIA Nemotron embeddings, DeepSeek V4.1 Flash |
| Orchestration | Self-hosted n8n coordinates durable assessment jobs through authorized API endpoints |
| Infrastructure | Docker hosts Oracle and n8n; application services run on the local host; pnpm workspaces organize the monorepo |

## How it works

1. **Receive:** The citizen submits an SOS. Local queuing supports retries, and Oracle persists accepted reports before intelligence processing. Socket.IO delivers post-commit notifications to the Command Center.
2. **Assess:** n8n coordinates evidence collection and calls the NestJS deterministic engine. Category, affected-person count, life-safety cues, geographic context and relevant external signals produce explainable urgency, credibility, abuse-risk and evidence-quality indicators.
3. **Enrich:** Open-Meteo Weather, GloFAS modeled river discharge, GDACS and USGS provide supporting context. Oracle Spatial retrieves nearby reports and resources. Oracle Vector Search retrieves relevant emergency guidance using NVIDIA embeddings.
4. **Recommend:** DeepSeek synthesizes the collected information and retrieved knowledge into an advisory assessment, including uncertainty and suggested priority. Rule-based urgency, AI suggestion and committed incident priority remain distinct.
5. **Authorize:** A dispatcher reviews the report, creates or links an incident and approves an eligible team and resource allocation. The AI cannot independently authorize a response.
6. **Track:** Oracle transaction rules maintain dispatch progression, reservations and status history. Citizens track Received → Verified → Dispatched → En route → On scene → Resolved using report-specific credentials.

## Database engineering

Oracle is the authoritative operational store, not simply a persistence layer for an AI application.

| Capability | Implementation |
| --- | --- |
| Relational design | Reports, incidents, personnel, capabilities, assets, inventory, dispatches and audit records with explicit relationships and constraints |
| Transaction processing | PL/SQL packages enforce lifecycle transitions, resource reservations, concurrency and rollback |
| Resource management | Catalogues, inventory holdings and audited receive, issue and transfer operations; referenced records protected from unsafe deletion |
| Spatial intelligence | Geographic proximity queries for reports, qualified teams, hospitals and evacuation centers |
| Semantic retrieval | Native Oracle VECTOR and cosine distance; documented corpus of 12 reference documents and 24 passages with 4,096-dimensional embeddings |
| Security | JWT authentication, Administrator/Dispatcher authorization, report-scoped tracking, parameterized queries and audit trails |
| Recovery | Oracle Data Pump schema export and documented controlled recovery procedure |

The December 9, 2026 [CC105 readiness report](docs/evidence/sangga-final-polish/CC105-READINESS.md) recorded **65 tables, 57 primary keys, 107 foreign keys, 34 unique constraints and 435 check constraints**. These are historical schema measurements, not current live record counts.

[ERD](docs/erd/m2-operational-erd.md) · [Operational ERD extension](docs/erd/m6-m8-operational-core-erd.md) · [SQL demonstrations](docs/evidence/sangga-final-polish/demo-queries.sql) · [Execution plans](docs/evidence/sangga-final-polish/explain-plans.txt)

## Running locally

The documented presentation setup uses Oracle 26ai Free and n8n in Docker, with Node.js application processes on Windows. Configure local credentials and compatible runtime versions before starting; do not commit environment files or database dumps.

| Service | Local endpoint |
| --- | --- |
| NestJS API | http://127.0.0.1:4400 |
| Command Center | http://127.0.0.1:4401 |
| Citizen web application | http://127.0.0.1:4402 |
| Oracle listener | 127.0.0.1:1521 (FREEPDB1) |
| n8n editor | http://127.0.0.1:15679 |

Follow the [startup and recovery runbook](docs/evidence/sangga-final-integration/STARTUP-AND-RECOVERY-RUNBOOK.md), [database migration instructions](database/migrations/README.md) and [n8n setup](docker/README.md) for prerequisites and safe initialization. For an already configured environment:

```powershell
pnpm install
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pwsh -File scripts/start-sangga-demo.ps1 -CheckOnly
```

## Repository structure

```text
apps/mobile/          Citizen SOS application
apps/command-center/  Operational dashboard and administration
apps/api/             NestJS API and domain services
packages/             Shared types, configuration and utilities
database/             Schema, migrations, PL/SQL, queries and datasets
n8n/workflows/        Workflow definitions
docker/               Local container configuration
implementation/       Original architecture and milestone plans
docs/                 Design references, verification and documentation
```

## Scope and verification

SANGGA supports **SDG 11 — Sustainable Cities and Communities (Target 11.5)** and **SDG 3 — Good Health and Well-being (Target 3.d)** through its intended emergency coordination and preparedness use case. No real-world casualty reduction is claimed.

The repository records live Oracle transaction, spatial, vector retrieval and intelligence checks, alongside application test suites. The latest documented polish pass leaves signed-in master-data CRUD acceptance, isolated restore testing, larger-dataset benchmarks and final physical Android acceptance open. Operational fixtures are academic/synthetic; regional weather and flood models do not prove household-level conditions. Barangay polygon coverage remains limited.

[Acceptance matrix](docs/evidence/sangga-final-integration/ACCEPTANCE-MATRIX.md) · [Academic completion scope](docs/evidence/sangga-final-integration/ACADEMIC-COMPLETION-SCOPE.md) · [CC105 readiness](docs/evidence/sangga-final-polish/CC105-READINESS.md)

## Engineering documentation

- [Documentation index](docs/README.md)
- [Original frozen architecture (ResQCity)](implementation/ResQCity_Project_Concept_Frozen_Implementation.md)
- [Public reference data provenance](docs/data/m2-public-data-manifest.md)
- [Frozen screen structure](docs/design/ResQCity_Frozen_Screen_Structure_v1.md)
- [Blackened Navy visual direction](docs/design/ResQCity_Blackened_Navy_Visual_Direction_v1.md)
- [Historical milestones and continuation state](state.md)

ResQCity is the original engineering name retained in historical documents and internal identifiers.
