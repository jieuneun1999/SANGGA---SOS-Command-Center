# Implementation Plan for Milestones 3–5 (UI/UX & Backend)

Below we outline how ResQCity’s planned UI/UX flows and backend components will be fully implemented in Milestones 3–5. We **retain the original project scope** and ensure the design supports the Oracle-driven architecture. Key steps include surveying dark-mode dashboard patterns, mapping each screen to NestJS/Oracle services, defining deliverables/tasks per milestone, and planning deployment, testing, and rollback processes. 

## Inventory of Existing Components  
- **Frontend:** The repo already contains a React Native mobile app (for citizen SOS submission) and a Next.js web dashboard (for operators). Screens include an SOS form, login, and a map-based dashboard (currently blue-themed mockups).  
- **Backend:** A NestJS project provides REST and WebSocket APIs. The schema from Milestone 2 covers tables like `CITIZENS`, `DEVICES`, `SOS_REPORTS`, `INCIDENTS`, `RESPONDERS`, `VEHICLES`, `RESOURCES`, `DISPATCHES`, `VERIFICATION_EVIDENCE`, `AUDIT_LOG`, etc. An ERD Markdown document exists in `docs/erd`, showing these entities and relationships. n8n workflows are also included for orchestration.  
- **Design assets:** The “UI UX ResQCity.md” file and attached mockup images describe the interface flow (SOS form, map with incidents, report detail panel, etc.). Currently they use a blue accent theme. We will convert these into a **dark-mode UI** (per below) while keeping the same layout and functionality.

## UI/UX Design Patterns (Dark Mode)  
Modern emergency-response dashboards benefit from high-contrast, dark-themed interfaces. In dark mode, use very dark backgrounds (navy or charcoal), light text/icons, and accent colors to highlight key information. A dark background makes alerts, maps, and controls “pop” by contrast, reducing eye strain during long monitoring sessions. For example, a dark dashboard should still follow a clear visual hierarchy: top priority metrics (like active incidents or critical alerts) are highlighted, while secondary details are visibly present but deemphasized. As a design exercise for emergency systems noted, effective dashboards are built with a **clear urgency hierarchy**, fast incident-reporting flow, geolocation fields, evidence upload capability, and **high-contrast emergency call-to-action (CTA) buttons**. 

 *Figure: Example of a modern dark-mode disaster-response dashboard. Notice the dark background with light-colored text/graphics, and bright accent colors for alerts and CTAs, which follow best practices for high-visibility emergency UIs.*

For mobile SOS apps, usability and speed are paramount. Users should submit emergencies with minimal steps (the “don’t make users think” principle). Key features include a simple incident form, large buttons, and instant feedback (e.g. toast notifications) when an SOS is sent. We will implement a **dark variant** of the existing mobile UI (keeping text legible and controls distinct). For inspiration, the open-source *Crisis Call* React Native app (an emergency response project) uses a dark gray background (`#1C2526`) with white text and light-gray input fields for maximum readability. We will mirror that approach: dark base colors with bright, color-blind–friendly accents (e.g. bright yellow or red for alerts) and white/gray text. This supports low-light operation and aligns with UX guidelines that *“dark mode creates a focused space…important metrics contrast against the dull background”*. 

## Mapping UI Screens to Backend Architecture  
We map each screen/component to NestJS services and Oracle database tables as follows: 

- **Citizen SOS Form (Mobile App):** Submitting the form triggers a REST `POST /api/sos` request with JSON (fields: emergency type, number of people, GPS coords, timestamp, message). NestJS handles this by writing a new row to `SOS_REPORTS` (linking the `DEVICE_ID`/`CITIZEN_ID`) and possibly creating a new `INCIDENT` if needed. After saving, NestJS can emit a WebSocket event or return a response with the new SOS ID. In parallel, n8n workflows can be triggered (e.g. to fetch weather) but **the Oracle DB remains the source-of-truth**. This aligns with best practices of using RESTful APIs to handle alerts and user data. The UI also stores data locally (e.g. SQLite or Realm) for offline resilience and retries. 

- **Dashboard Home / Map View (Web):** The Next.js dashboard calls `GET /api/incidents` and `GET /api/sos?status=unverified` to fetch current data. These endpoints query Oracle: e.g. `INCIDENTS` (with joined counts of associated `SOS_REPORTS`), `RESPONDERS` (with `LOCATION`), `RESOURCES` (with availability), plus `HOSPITALS` and `EVAC_CENTERS` from reference tables. Map layers (incidents, responders, centers) come from spatial queries on the location columns. The result populates the UI’s map and lists. UI filters (by status, date, type) are passed as query params, implemented server-side with SQL+ORM filtering.  

- **Report / Incident Detail View:** Selecting a map marker or list row fetches detailed info via `GET /api/incidents/:id` or `GET /api/sos/:id`. The controller retrieves data from `INCIDENTS`, `SOS_REPORTS`, `CITIZENS`, and any linked `VERIFICATION_EVIDENCE`. The UI displays the report text, photo evidence (fetched from BLOB columns or CDN), and verification fields. Operators can upload new evidence or notes; submitting those calls `POST /api/evidence` or `PUT /api/incidents/:id` to update records. Audit triggers record the action to `AUDIT_LOG` (e.g. who verified what). This mirrors patterns in similar systems, where a backend provides CRUD endpoints and stores evidence and metadata in the DB. 

- **Dispatch & Resource Management (Web):** The operator can dispatch a team to an incident via a UI dialog. This invokes a NestJS service that creates a new row in `DISPATCHES` (and updates `RESPONDER_TEAM_STATUS`, `INCIDENTS.STATUS`, etc.) within a single transaction. It also can decrement available `RESOURCE_INVENTORY` or mark resources “reserved”. These actions are heavy DB writes (triggers, constraint checks) ensuring consistency. On success, the UI will reflect the dispatched status and send notifications. Thus, UI controls call endpoints like `POST /api/dispatches` which encapsulate the complex Oracle transaction. This separation (UI→API→DB) follows standard layered architecture: the mobile/web frontends never write directly to the DB but go through NestJS services.

- **Authentication and Roles:** Login screens (both apps) call `POST /api/auth/login`. NestJS verifies credentials against an `OPERATORS` or `ADMINS` table (using bcrypt), issues a JWT, and enforces route guards on subsequent requests. This keeps all state in Oracle (user accounts, roles) and uses stateless tokens for session. n8n or other systems can use the same Auth API to secure automated calls.

In summary, each user interaction in the UI corresponds to a RESTful API call (or websocket event) implemented in NestJS. The APIs perform SQL operations on the Oracle schema. This clean separation allows independent scaling of UI and backend, as recommended in modern full-stack projects. 

## Milestones 3–5: Deliverables & Tasks  

### Milestone 3 (Weeks 1–6): Core UI & Backend APIs  
- **Set up projects:** Initialize separate Git repos/pipelines for React Native (Expo) and Next.js with a common CI/CD config. Configure NestJS project structure with TypeORM or node-oracledb for Oracle connectivity.  
- **UI implementation:** Build the basic screens in dark mode: 
  - *Mobile:* SOS form (with location picker and form validation), login screen. 
  - *Web:* Login page, dashboard layout with sidebar and map placeholder, incidents list.  
- **Backend implementation:** 
  - Controllers and services for user auth (`/api/auth`), SOS submission (`/api/sos`), and incident retrieval (`/api/incidents`). 
  - Basic database seed scripts for reference data (barangays, hospitals, evacuation sites).  
  - API unit tests (using Jest/Mocha) and simple E2E tests (Supertest) for auth and SOS endpoints.  
- **Data flow test:** End-to-end verify: citizen app can submit an SOS, backend stores it in `SOS_REPORTS`, and the operator dashboard displays it on the map. This uses React Native, NestJS, and Oracle together.  
- **Estimate:** ~4–6 weeks including testing and iterations.

### Milestone 4 (Weeks 7–12): Advanced Workflows & polish  
- **Enhanced UI features:** 
  - Add screens for *Verification* (list of unverified SOS, each with photo evidence and “validate” buttons), and *Dispatch Management* (form to dispatch teams to an incident). 
  - Implement feedback UI (toasts or modals) for success/failure. 
  - Improve map with clustering for multiple SOS in one area, filters (by incident type, date range).  
  - Migrate the design to a cohesive dark theme (update color variables, test contrast). 
- **Extended backend features:** 
  - APIs for `INCIDENTS`, `VERIFICATION_EVIDENCE`, `DISPATCHES` (CRUD). Write NestJS transaction logic for linking multiple SOS to an incident and handling dispatches. 
  - Integrate n8n workflows (e.g. on new SOS, trigger external API calls or send SMS) and ensure they update the Oracle DB as needed. 
  - Implement offline behavior: mobile app caches the last known location map and queues SOS if offline (using SQLite/AsyncStorage), then syncs when online.  
  - APIs for resource/team management (to populate dropdowns or lists).  
- **Testing & QA:** 
  - Write comprehensive integration tests for new endpoints. 
  - UI testing with Cypress (login flow, SOS form, incident list). 
  - Performance testing of map (e.g. with many points). 
- **Estimate:** ~6 weeks.

### Milestone 5 (Weeks 13–16): AI Integration & Finalization  
- **RAG & Knowledge Base:** 
  - Build the Oracle Vector Search pipeline: create tables for `KNOWLEDGE_DOCUMENTS`, `KNOWLEDGE_CHUNKS`, store vector embeddings. 
  - Endpoint `/api/ai-assess` that takes an incident ID, retrieves relevant document embeddings, calls the LLM (via secured API), and saves a provisional recommendation in `AGENT_RECOMMENDATIONS`. 
  - UI component on the incident page to display the AI’s suggested action and evidence.  
  - Add UI for operators to provide feedback (approve/reject AI suggestion) – results saved to `HUMAN_DECISIONS`. 
- **Final UI polishing:** Ensure all screens are consistent (fonts, spacing, iconography). Double-check accessibility (color contrast, label clarity). Possibly add a “dark/light” toggle if time permits.  
- **Deployment & CI/CD:** 
  - Containerize the services: Docker for NestJS and for the React Native build (or use Expo cloud build). Use Oracle’s free cloud DB for production. 
  - Set up continuous integration: on each PR, run linting, unit tests (Jest), and e2e tests. On merge to main, deploy backend to a cloud host (e.g. Oracle Cloud Compute or Kubernetes) and frontend to Vercel or similar, automatically. 
- **Documentation:** Finalize system documentation and API docs (Swagger). Prepare a short user guide for operators (describing the dashboard).  
- **Estimate:** ~4 weeks.

## Testing, Deployment, and Rollback Strategies

To ensure a reliable release, we will implement a robust CI/CD pipeline and rollback plan:

- **Automated Testing:** Every change will trigger CI jobs that run **unit tests and integration tests** for NestJS (e.g. using Jest/Mocha, Supertest) and **UI tests** for React/ReactNative (Jest for component tests; Cypress/Playwright for critical user flows). Testing covers both frontend and backend: for example, simulate form submissions to verify end-to-end SOS reporting works correctly.

- **CI/CD Pipeline:** We adopt a multi-stage pipeline with separate workflows for frontend and backend. Build steps will include dependency caching and parallel test execution to speed up feedback. The pipeline will include linting (ESLint/TS checks), builds, and tests. We will enforce that the staging environment mirrors production (same Oracle DB version, same Node.js Docker images) to catch environment-specific issues early.

- **API Contract Stability:** To prevent mismatches between UI and API, we will use API versioning or contract tests (e.g. Pact.js) so that updates to the backend do not break the frontend interface. For coordinated releases, we can bundle backend and frontend updates in a single release cycle or use feature flags for gradual rollouts.

- **Deployment:** We plan to deploy the Next.js web app to a managed service (like Vercel or Oracle Cloud Web Hosting) and the NestJS API to a scalable environment (Docker on Kubernetes or OCI Compute). The Oracle AI Database will be the persistent layer. Before any database schema change, we’ll apply migrations with tools (like Flyway) and back up the DB.

- **Rollback Strategy:** Following best practices, we will **plan and test rollback procedures** in staging. Database migrations will be written to be reversible: for instance, adding non-nullable columns with defaults rather than dropping data. We will use **database snapshots/backups** so that on rollback we can restore the previous state. Application components will be versioned (Docker image tags) so we can revert to a prior release. We will also consider using feature toggles: if a deployment introduces a faulty feature, we can disable it immediately without a full redeploy.

- **Monitoring & Alerting:** In production, the system will include health checks and logging. Errors or performance issues will trigger alerts so we can roll back if needed. For example, if the API error rate spikes after deployment, we can use the pipeline’s rollback mechanism to revert to the last stable build.

By following these steps and referencing proven design principles, ResQCity’s Milestones 3–5 will deliver a polished dark-mode UI and a robust backend aligned with the Oracle-centric architecture.

**Sources:** Established UI/UX guidelines for emergency apps and dark-mode dashboards; examples of RESTful design and notification workflows in emergency systems; best practices for CI/CD and rollback strategies.