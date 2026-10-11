# Frozen master plan coverage

Authority: `implementation/ResQCity_Project_Concept_Frozen_Implementation.md`, SHA-256 `889441469B917CD557E7F3FD5E4AEDFFA123D6061881C67778A45B397F08F476`. Reviewed in full on Oct 7. Later finalized sections 39–43 resolve earlier conceptual choices. The master plan's historical status text does not replace current state.

| Master-plan sections | Required presentation coverage | Evidence/status distinction |
|---|---|---|
| 1–4 | Quezon City emergency information, citizen reporting, coordination, minimal capture | Explain purpose; current six-category mobile taxonomy wins over target mockup categories |
| 5, 39.1 | SQLite save before REST send, pending/retry/sync; SMS and one-hop relay | SQLite/API current; SMS/relay stretch; encrypted queue is a concept, not a verified current encryption claim |
| 6–8, 29, 38–39 | Frozen full architecture and ownership | Section 39 core is React Native/Expo, NestJS, node-oracledb, Oracle, Socket.IO, Next.js/MapLibre; n8n asynchronous after persistence |
| 9–11 | Relational truth, Oracle Spatial, complementary graph relationships | Relational and bounded Spatial implemented; Property Graph stretch, not V1 blocker |
| 12–15 | NVIDIA embedding API through n8n, Oracle VECTOR, hybrid context, interchangeable external Luna/DeepSeek model | Planned M12/M13; no local embedding model or LLM; exact operational facts use SQL/Spatial |
| 16–19 | Separate urgency, credibility, abuse risk; source provenance and reliability | Planned verification/evidence; weak corroboration never automatically suppresses urgent reports |
| 20–21 | Multiple reports linked to one incident; disaster clusters | Current report/incident relations; automatic clustering stretch |
| 22–24 | Limited teams, vehicles, facilities, inventory; recommendations and human approval | Current controlled lifecycle; agent recommendations future; human authority is an invariant |
| 25–25.1 | Map-first QC operations, stored-location markers, alert selection, acknowledgement, persistent marker | Current workspace wireframes; no fake live GPS, routing, ETA, weather, telemetry, or media controls |
| 26–27 | Relational model, links, status/history, dispatch, resources, evidence, audit and lifecycle events | Actual schema/ERDs and read-only Oracle proof; future entities labelled planned |
| 28 | Controlled Oracle tooling/MCP | Optional integration, not another database or a current operational dependency |
| 29, 39.7 | Free/public evidence and optional government access | Planned Open-Meteo, USGS, GDACS, PHIVOLCS, QC reference data, synthetic sensor fallback; iRISE-UP/PAGASA access optional; FIRMS/GeoRiskPH future |
| 30–31 | Development AI separate from runtime; free/self-hosted graded core | No Codex subscription runtime dependency; no paid-provider necessity claim |
| 32–33 | DBMS visible: ER model, constraints, joins, SQL/PLSQL, transactions, provenance | Real Oracle GUI required. Frozen complete scenario is future end-state, not a current full demo |
| 34–37 | Principles, core/stretch boundaries, risks, feasibility | Appendix includes source-truth, human approval, free-first and ordered roadmap |
| 39.2–39.6 | Next.js/MapLibre, NestJS controlled boundary, explicit SQL/PLSQL, JWT/RBAC roles | Current code confirms boundaries; no direct client Oracle access or ORM substitution |
| 39.8–39.9 | Complete V1 architecture and pnpm TypeScript monorepo | Native editable architecture graphic plus current implemented path overlay |
| 40 M0–M8 | Feasibility, schema, PL/SQL, citizen SOS, vertical slice/map, lifecycle, Spatial, transactional dispatch | Current foundation and active unreleased M6–M8 checkpoint, no milestone promotion |
| 40 M9–M14 | n8n, deterministic scoring, external evidence, Vector/RAG, agent, human recommendation review | All planned/deferred, visibly separate from current path |
| 40 M15–M17 | Historical readiness/post-incident analysis, reliability/demo hardening, stretch features | Complete roadmap in appendix and notes; existing History is not full M15 analytics |
| 41–43 | Frozen invariants, first vertical slice, finalized choices | Persist before enrichment, alert before AI, atomic operations, traceability, human control |

## Artifact rules

The current mobile and Command Center boards depict real navigation and supported interactions. A separate future architecture view includes the entire frozen system. No unsupported mockup feature becomes a current app control. Main slide 6 explains the current path; the technical appendix explains the full frozen architecture, data model, evidence pipeline, and M0–M17 roadmap. The video includes an explicitly planned future area rather than dropping the master vision or blending it into current behavior.
