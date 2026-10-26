> **Current UI/UX design authority (2026-10-26):** [Design index](docs/design/README.md) · [Frozen screens](docs/design/ResQCity_Frozen_Screen_Structure_v1.md) · [Blackened Navy direction](docs/design/ResQCity_Blackened_Navy_Visual_Direction_v1.md). These govern future visual work; they do not mean the new palette has shipped or M6–M8 is released.

---

# ResQCity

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
chrome. This is first-slice readiness only; M6+ features, external providers,
production deployment, publication, and activation are not claimed.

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
n8n/workflows/             Inactive local feasibility workflow artifacts
docs/                     Project documentation, data manifest, and reports
docker/                   Local n8n Compose definition
```

The first slice remains local and synthetic. It submits SOS reports through the
API/Oracle path and renders the resulting operational map state, while keeping
future dispatch, weather, media, authentication, and production-service
claims outside this boundary.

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
- [`DESIGN.md`](DESIGN.md) — implemented first-slice visual system and interaction contract.
- [`docs/erd/m2-operational-erd.md`](docs/erd/m2-operational-erd.md) — additive M2 operational relational ERD.
- [`docs/data/m2-public-data-manifest.md`](docs/data/m2-public-data-manifest.md) — source provenance, hashes, row counts, and normalization notes.
- [`ResQCity_Milestone_2_Full_Implementation_Plan.md`](ResQCity_Milestone_2_Full_Implementation_Plan.md) — M2 implementation authority.
- [`ResQCity_Project_Concept_Frozen_Implementation.md`](ResQCity_Project_Concept_Frozen_Implementation.md) — frozen system concept and boundaries.
- [`state.md`](state.md) — canonical continuation state; it must not contain secrets.
