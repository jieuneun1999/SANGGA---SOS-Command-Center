> **Current UI/UX design authority (2026-10-26):** [Design index](docs/design/README.md) · [Frozen screens](docs/design/ResQCity_Frozen_Screen_Structure_v1.md) · [Blackened Navy direction](docs/design/ResQCity_Blackened_Navy_Visual_Direction_v1.md). These govern visual work and are integrated across SANGGA Citizen V4 & Command V4.
>
> **Current SANGGA Final Presentation Status (2026-12-09, `final-presentation` & `main`):** Consolidated M6–M16 academic prototype (two-role `ADMIN`/`OPERATOR` RBAC with `sangga.admin`/`sangga.dispatcher`, account-free SOS Mobile with report-scoped 6-stage tracking, durable leased intelligence ledger, Open-Meteo Weather + GloFAS Flood + GDACS + USGS + synthetic flood sensor fallback, `sangga-verify-v2.0.0`, live NVIDIA Nemotron `4096`-d Oracle Vector RAG corpus `v1.1.0` with `24` embedded chunks, live DeepSeek V4.1 Flash via OpenRouter `AVAILABLE`, active `resqcity-n8n` workflow on port `4400`, gitignored `.env` auto-loading, live Oracle Migration `004` + Contract `008` PASS, live Oracle M8 `10/10` PASS, and Command Center `/admin` & `IntelligencePanel`) is live-verified end-to-end; only Physical Android hardware verification (`adb devices` empty) remains owner-deferred. See [Acceptance Matrix](docs/evidence/sangga-final-integration/ACCEPTANCE-MATRIX.md), [Academic Scope](docs/evidence/sangga-final-integration/ACADEMIC-COMPLETION-SCOPE.md), and [Startup Runbook](docs/evidence/sangga-final-integration/STARTUP-AND-RECOVERY-RUNBOOK.md).

---

# ResQCity

[Mobile UI screenshots, M01 to M07](docs/design/MOBILE_UI_REFERENCE.md) show the latest available implemented SOS flow and additional queue, offline and history states in one gallery.

ResQCity is an Oracle-powered disaster-response and citizen SOS information
system. The frozen V1 architecture keeps Oracle as the authoritative
operational and intelligence layer, n8n as the orchestration layer, AI as a
context interpretation and recommendation layer, and authorized humans as the
final decision-makers for consequential response actions.

## Current verified status

Milestone 2 remains the verified Oracle operational-logic and deterministic-data
baseline. The bounded M3–M5 first slice is now locally ready: a React
Native/Expo citizen SOS flow writes a durable queue record before transmission,
NestJS validates and persists through the existing Oracle `PKG_SOS` boundary,
the post-commit Socket.IO event reaches the map, and an operator acknowledgement
is persisted and read back as `VERIFIED`. The command center is map-first and
responsive at representative desktop dimensions, with real Quezon City
boundary/overlay geometry, smooth report focus, and screen-fixed operational
chrome. This is first-slice readiness only. M6–M8 is active and unreleased:
local CP1–CP5 and CP7 code/evidence exists, but the guarded clean Oracle
restore, corrected migration `003`, SQL/live gates, command-center CP6/
reconciliation, and final CP8 remain. No M6–M8 completion or live Oracle
success is claimed. M9+ orchestration, external weather/AI providers, and
production deployment, publication, and activation remain deferred.

The exact immutable M2 implementation snapshot is commit
`3c0dbc4bae4613c62e441dcfa36798209b2979a8`, pushed to the private GitHub
`origin/main` and remotely matched by `git ls-remote`. The M3–M5 state and
documentation successor intentionally does not self-record its own hash.

The repository is organized as follows:

```text
apps/mobile/              Managed Expo + TypeScript citizen shell (M0)
apps/command-center/      Next.js + MapLibre command-center shell (M0)
apps/api/                 NestJS API and Oracle feasibility surface (M0)
packages/types/           Shared domain types
packages/config/          Shared TypeScript and application configuration
packages/shared/          Shared application utilities
database/                 Oracle schema, migrations, packages, views,
                          queries, public data, and synthetic fixtures
implementation/           Active M6–M8 execution plan/ExecPlan and frozen
                          planning authorities
n8n/workflows/             Inactive local feasibility workflow artifacts
docs/                     Project documentation, data manifest, and reports
docker/                   Local n8n Compose definition
```

The first slice remains local and synthetic. It submits SOS reports through the
API/Oracle path and renders the resulting operational map state. M6–M8
implementation is active but unreleased and documented below; M9+ orchestration,
external weather/AI providers, and production deployment, publication, and
activation remain deferred.

## Local checks

From the repository root:

```powershell
pnpm install
pnpm lint
pnpm test
pnpm typecheck
pnpm build
```

The normal first-run Oracle M2 entrypoint, preconditions, include order, and
recovery policy are documented in
[`database/migrations/README.md`](database/migrations/README.md). Never place
Oracle passwords, tokens, or other credentials in this repository.

## Documentation map

- [`docs/README.md`](docs/README.md) — documentation index and milestone navigation.
- [`docs/milestones/m2-implementation-report.md`](docs/milestones/m2-implementation-report.md) — observed M2 implementation and validation evidence.
- [`docs/milestones/m3-m5-first-slice-report.md`](docs/milestones/m3-m5-first-slice-report.md) — finish review, live first-slice evidence, and deferred boundaries.
- [`docs/milestones/m6-m8-operational-response-core-report.md`](docs/milestones/m6-m8-operational-response-core-report.md) — active/unreleased M6–M8 checkpoint report with remaining gates; not a finish report.
- [`DESIGN.md`](DESIGN.md) — implemented first-slice visual system and interaction contract.
- [`docs/erd/m2-operational-erd.md`](docs/erd/m2-operational-erd.md) — additive M2 operational relational ERD.
- [`docs/erd/m6-m8-operational-core-erd.md`](docs/erd/m6-m8-operational-core-erd.md) — static/additive M6–M8 ERD delta (active/unreleased).
- [`docs/data/m2-public-data-manifest.md`](docs/data/m2-public-data-manifest.md) — source provenance, hashes, row counts, and normalization notes.
- [`implementation/ResQCity_Milestone_2_Full_Implementation_Plan.md`](implementation/ResQCity_Milestone_2_Full_Implementation_Plan.md) — M2 implementation authority.
- [`implementation/ResQCity_M3_M5_First_Slice_ExecPlan.md`](implementation/ResQCity_M3_M5_First_Slice_ExecPlan.md) — preserved M3–M5 execution authority.
- [`implementation/ResQCity_Project_Concept_Frozen_Implementation.md`](implementation/ResQCity_Project_Concept_Frozen_Implementation.md) — frozen system concept and boundaries.
- [`implementation/ResQCity_M6-M8_Operational_Response_Core_Implementation_Plan.md`](implementation/ResQCity_M6-M8_Operational_Response_Core_Implementation_Plan.md) — active M6–M8 implementation plan; unreleased.
- [`implementation/ResQCity_M6-M8_Operational_Response_Core_ExecPlan.md`](implementation/ResQCity_M6-M8_Operational_Response_Core_ExecPlan.md) — active guarded M6–M8 execution plan; unreleased.
- [`state.md`](state.md) — canonical continuation state; it must not contain secrets.
