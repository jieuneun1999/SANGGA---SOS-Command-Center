# SANGGA Additive Academic-Scope Completion Record

This document records the consolidated **M6–M16 academic prototype completion scope** alongside the original architectural authority in [ResQCity_Project_Concept_Frozen_Implementation.md](../../../implementation/ResQCity_Project_Concept_Frozen_Implementation.md) without altering historical milestone documents or claiming unimplemented production-scale capabilities.

## Delivered Academic Prototype Capabilities (M6–M16 Consolidated)
1. **Two-Role Operational RBAC & Session Revocation**:
   - Strictly `ADMIN` (`Administrator`) and `OPERATOR` (`Dispatcher`), atomic `FOR UPDATE` last-active-admin protection, `TOKEN_VERSION` revocation on logout/disable/demotion/password-reset, Socket.IO JWT validation, Admin workspace (`/admin`), and `AUDIT_LOG` tracking.
   - Citizen Mobile remains account-free and uses cryptographically random per-report `trackingProof` / `trackingToken` (`SOS_REPORT_TRACKING`, `X-SOS-Tracking-Token`) projecting the authoritative 6-stage lifecycle (`RECEIVED -> VERIFIED -> DISPATCHED -> EN_ROUTE -> ON_SCENE -> RESOLVED`).
2. **Oracle Integrity & Concurrency Fencing**:
   - Additive schemas `010` and `011` + fail-closed `004_sangga_final_integration.sql`.
   - Durable `INTELLIGENCE_WORK_ITEMS` ledger with `FOR UPDATE SKIP LOCKED` claim, cryptographically random `LEASE_TOKEN` ownership + expiry checks, `renew-lease`, safe `DIRECT_FALLBACK` concurrency fencing (`alreadyProcessing: true`), and authoritative DB context reload on callbacks.
   - Oracle Spatial (`SDO_NN`) nearest-candidate queries with explicit fallback warnings (`BARANGAY_BOUNDARIES` empty envelope disclaimer, `teamFilterFallbackUsed`).
3. **Genuine External Hazard Intelligence & Deterministic Verification v2**:
   - Four live public hazard connectors: **Open-Meteo Weather** (UTC hourly past/forecast accumulation windows + WMO codes + cache/retry), **Open-Meteo Flood / GloFAS** (`m³/s` river discharge trend with explicit regional limitation), **GDACS Disaster Alerts** (geo/time-filtered PH hazard events), and **USGS Earthquake API** (`STRONG_CORRELATION` vs `POTENTIALLY_RELEVANT` vs `BACKGROUND_HISTORY` tiers).
   - Explicitly gated, synthetic-flagged academic QC flood sensor feed (`SYN-QC-TULLAHAN-01`, `SYN-QC-DARIO-01`, `SYN-QC-SANJUAN-01`) excluded from credibility/priority scoring.
   - `DeterministicVerificationService` (`sangga-verify-v2.0.0`) with English/Taglish life-safety rules, category-filtered spatial corroboration, advisory hazard subtype inference, and zero auto-verification (`autoVerified: false`).
4. **NVIDIA Nemotron Oracle Vector RAG & DeepSeek V4.1 Flash Assessment**:
   - Curated 12-document / 24-chunk Quezon City SOP corpus (`sangga-qc-corpus-v1.1.0`), `nvidia/nemotron-3.5-embed-8b` `passage`/`query` vectors stored in Oracle 26ai `VECTOR(*, FLOAT32)`, model-consistent `VECTOR_DISTANCE(..., COSINE)` retrieval with weak-match cutoff.
   - Primary n8n orchestration (`SANGGA — Emergency Assessment`) + knowledge ingestion (`SANGGA — Knowledge Ingestion (NVIDIA Nemotron)`) unified on port `4400` with `leaseToken` propagation and non-fatal external/RAG fallbacks.
   - OpenRouter `deepseek/deepseek-v4.1-flash` (`SANGGA_PROMPT_VERSION = 'sangga-prompt-v2.0.0'`) with strict JSON Schema output, PII redaction, concurrency/retry/token bounds, candidate/citation grounding, and Command Center C01 `IntelligencePanel` integration.

## Explicitly Deferred / Excluded From Academic Scope
- Direct authenticated integrations with **PAGASA**, **PHIVOLCS**, and Quezon City **iRISE-UP** live station APIs (approval-gated external integrations; documented with academic fallback disclosures).
- Live hospital bed occupancy telemetry, live moving GPS vehicle feeds, and road-network routing/ETA APIs.
- Public internet/ngrok/TLS deployment, multi-tenant federation, and M17 stretch items.
- Automated SMS gateway / P2P BLE relay hardware bridges outside the preserved Mobile `TRANSPORT` enum contract.
