# ResQCity documentation

The M2 implementation is locally validated, but its changes remain
uncommitted and unreleased. The owner must update [`../state.md`](../state.md)
only after the complete acceptance record is reconciled. No password, token, or
other secret belongs in this repository.

## Milestone navigation

- **M0 — environment and feasibility shells:** the [mobile shell](../apps/mobile/README.md), [command center](../apps/command-center/README.md), [API probe](../apps/api/README.md), and [local n8n workflow](../n8n/workflows/README.md).
- **M1 — Oracle relational foundation:** the [core ERD](erd/m1-core-erd.md), [M1 migration](../database/migrations/001_m1_oracle_foundation.sql), and [M1 schema contract](../database/tests/001_m1_schema_contract.sql).
- **M2 — operational logic and deterministic data:** the [implementation report](milestones/m2-implementation-report.md), [M2 operational ERD](erd/m2-operational-erd.md), [public-data manifest](data/m2-public-data-manifest.md), [M2 migration runbook](../database/migrations/README.md), [M2 business-logic contract](../database/tests/003_m2_business_logic_contract.sql), and [M2 seed contract](../database/tests/004_m2_seed_contract.sql).
- **M3:** not begun. M2 deliberately stops before mobile/server domain integration and production application behavior.

## Database navigation

- [Schema fragments](../database/schema/README.md) — dependency order and additive M2 delta.
- [Migrations](../database/migrations/README.md) — first-run entrypoints, preconditions, fail-fast behavior, and exact recovery boundary.
- [PL/SQL packages](../database/procedures/README.md) — caller-transactional business boundaries.
- [Seed data](../database/seeds/README.md) — public provenance data and synthetic operational fixtures.
- [Operational views and queries](../database/views/README.md) — ten valid read models and canonical operator queries.
- [M2 schema contract](../database/tests/002_m2_schema_contract.sql) — live metadata assertions.

## Governing references

- [M2 implementation plan](../ResQCity_Milestone_2_Full_Implementation_Plan.md)
- [Frozen project concept](../ResQCity_Project_Concept_Frozen_Implementation.md)
- [Canonical project state](../state.md)
