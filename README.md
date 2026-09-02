# ResQCity

ResQCity is an Oracle-powered disaster-response and citizen SOS information
system. The frozen V1 architecture keeps Oracle as the authoritative
operational and intelligence layer, n8n as the orchestration layer, AI as a
context interpretation and recommendation layer, and authorized humans as the
final decision-makers for consequential response actions.

## Current verified status

Milestone 2 is complete and verified against the ResQCity Oracle AI Database
26ai Free development container. Oracle migration version 1 and version 2 are
present, the M1/M2 schema, seed, and business-logic contracts pass, all ten
canonical M2 query scripts execute, and the repository/application checks are
green. The exact immutable M2 implementation snapshot is commit
`3c0dbc4bae4613c62e441dcfa36798209b2979a8`, pushed to the private GitHub
`origin/main` and remotely matched by `git ls-remote`. The state/documentation
successor carries the M2 continuation record and intentionally does not
self-record its own hash. M3 has not begun, and no production deployment,
publication, or activation is claimed.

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
n8n/workflows/             Inactive local feasibility workflow artifacts
docs/                     Project documentation, data manifest, and reports
docker/                   Local n8n Compose definition
```

The application shells remain bounded milestone scaffolds: the mobile shell
does not submit SOS requests, and the command center does not claim live SOS or
Oracle data integration. M3 application/domain integration has not begun.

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
- [`docs/erd/m2-operational-erd.md`](docs/erd/m2-operational-erd.md) — additive M2 operational relational ERD.
- [`docs/data/m2-public-data-manifest.md`](docs/data/m2-public-data-manifest.md) — source provenance, hashes, row counts, and normalization notes.
- [`ResQCity_Milestone_2_Full_Implementation_Plan.md`](ResQCity_Milestone_2_Full_Implementation_Plan.md) — M2 implementation authority.
- [`ResQCity_Project_Concept_Frozen_Implementation.md`](ResQCity_Project_Concept_Frozen_Implementation.md) — frozen system concept and boundaries.
- [`state.md`](state.md) — canonical continuation state; it must not contain secrets.
