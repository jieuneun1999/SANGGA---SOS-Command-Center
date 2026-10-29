> **Current UI/UX docs (updated 2026-10-26):** Start with the [design authority index](design/README.md), [frozen screen structure](design/ResQCity_Frozen_Screen_Structure_v1.md) / [CSV](design/ResQCity_Frozen_Screen_Map_v1.csv), and [Blackened Navy visual direction](design/ResQCity_Blackened_Navy_Visual_Direction_v1.md). Older milestone statements below are dated historical documentation, not a new acceptance or release claim.

> **Current functional checkpoint (2026-10-29):** The [controlled checkpoint](evidence/m6-m8-functional-e2e/CHECKPOINT.md), [M6–M8 results](evidence/m6-m8-functional-e2e/RESULTS.md) and [gate matrix](evidence/m6-m8-functional-e2e/README.md) record the real Expo-web/Nest/Oracle/Socket.IO/C01–C07 run, six corrected defects, recorded validation and exact fixture cleanup. Verdict: CONDITIONAL; `M6_M8_ACTIVE_WIP_VALIDATION` remains canonical. The owner authorizes this separate-branch checkpoint publication only. Native testing, citizen lifecycle contract and final review gates remain open; M9 is not started.

---

# ResQCity documentation

Milestone 2 remains the verified Oracle baseline. The bounded M3–M5 first
slice is locally ready and verified in the development Oracle environment:
citizen SOS queue → NestJS validation → Oracle `PKG_SOS` persistence →
post-commit realtime map alert → persisted operator acknowledgement. This is
not a claim of global M3/M4/M5 completion, production readiness, or live
emergency-service behavior. The exact immutable M2 implementation snapshot is
commit
`3c0dbc4bae4613c62e441dcfa36798209b2979a8`, pushed to the private GitHub
`origin/main` and remotely matched by `git ls-remote`; the M3–M5 state and
documentation successor intentionally does not self-record its own hash. No
password, token, or other secret belongs in this repository.

M6–M8 is active and unreleased. Migration 003 is already installed in the healthy
local demonstration database; current SQL/live gates and a bounded real
operational browser scenario pass. Older recovery/restore notes are historical;
no restore/reseed was performed for this checkpoint. Remaining acceptance and
citizen projection boundaries are listed in the current results. M9+
orchestration and production effects remain deferred.

## Milestone navigation

- **M0 — environment and feasibility shells:** the [mobile shell](../apps/mobile/README.md), [command center](../apps/command-center/README.md), [API probe](../apps/api/README.md), and [local n8n workflow](../n8n/workflows/README.md).
- **M1 — Oracle relational foundation:** the [core ERD](erd/m1-core-erd.md), [M1 migration](../database/migrations/001_m1_oracle_foundation.sql), and [M1 schema contract](../database/tests/001_m1_schema_contract.sql).
- **M2 — operational logic and deterministic data:** the [implementation report](milestones/m2-implementation-report.md), [M2 operational ERD](erd/m2-operational-erd.md), [public-data manifest](data/m2-public-data-manifest.md), [M2 migration runbook](../database/migrations/README.md), [M2 business-logic contract](../database/tests/003_m2_business_logic_contract.sql), and [M2 seed contract](../database/tests/004_m2_seed_contract.sql).
- **M3–M5 first slice:** the [finish report](milestones/m3-m5-first-slice-report.md) records the verified local citizen SOS, Oracle, realtime map, acknowledgement, and map-first command-center path. The [implemented design](../DESIGN.md) records the built visual/interaction world.
- **M6–M8 operational response core (active/unreleased):** the [static/additive operational core ERD](erd/m6-m8-operational-core-erd.md), [active implementation plan](../implementation/ResQCity_M6-M8_Operational_Response_Core_Implementation_Plan.md), and [active guarded ExecPlan](../implementation/ResQCity_M6-M8_Operational_Response_Core_ExecPlan.md) document the local implementation and remaining release gates.
- **M6–M8 checkpoint report (active/unreleased):** the [operational response core checkpoint report](milestones/m6-m8-operational-response-core-report.md) records local evidence and remaining gates; it is not a finish report.
- **M3–M5 remaining scope:** the first-slice report and canonical state continue to govern media, richer lifecycle behavior, external provider feeds, and other explicitly deferred M3–M5 work; M6–M8 authentication and dispatch are active but unreleased below.

## Database navigation

- [Schema fragments](../database/schema/README.md) — dependency order and additive M2 delta.
- [Migrations](../database/migrations/README.md) — first-run entrypoints, preconditions, fail-fast behavior, and exact recovery boundary.
- [PL/SQL packages](../database/procedures/README.md) — caller-transactional business boundaries.
- [Seed data](../database/seeds/README.md) — public provenance data and synthetic operational fixtures.
- [Operational views and queries](../database/views/README.md) — ten valid read models and canonical operator queries.
- [M2 schema contract](../database/tests/002_m2_schema_contract.sql) — live metadata assertions.

## Governing references

- [M2 implementation plan](../implementation/ResQCity_Milestone_2_Full_Implementation_Plan.md)
- [M3–M5 first-slice ExecPlan](../implementation/ResQCity_M3_M5_First_Slice_ExecPlan.md)
- [Frozen project concept](../implementation/ResQCity_Project_Concept_Frozen_Implementation.md)
- [M6–M8 active implementation plan](../implementation/ResQCity_M6-M8_Operational_Response_Core_Implementation_Plan.md) — unreleased.
- [M6–M8 active guarded ExecPlan](../implementation/ResQCity_M6-M8_Operational_Response_Core_ExecPlan.md) — unreleased.
- [Canonical project state](../state.md)
