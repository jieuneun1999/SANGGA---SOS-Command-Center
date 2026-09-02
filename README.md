# ResQCity

ResQCity is an Oracle-powered disaster-response and citizen SOS information
system. The frozen V1 architecture keeps Oracle as the authoritative
operational and intelligence layer, n8n as the orchestration layer, AI as a
context interpretation and recommendation layer, and authorized humans as the
final decision-makers for consequential response actions.

## Milestone 0 foundation

This repository currently contains the TypeScript-focused pnpm monorepo
foundation and the directory topology defined by the frozen implementation
document. Application frameworks, database objects, n8n workflows, Docker
definitions, dependencies, credentials, and runtime integrations are
intentionally not scaffolded or verified in the current foundation packet.

The planned workspace is organized as follows:

```text
apps/mobile/              React Native + Expo citizen application
apps/command-center/      Next.js + MapLibre command-center application
apps/api/                 NestJS API
packages/types/           Shared domain types
packages/config/          Shared TypeScript and application configuration
packages/shared/          Shared application utilities
database/                 Oracle schema, migrations, procedures, views,
                          spatial, vector, and seed placeholders
n8n/workflows/             Workflow placeholders for orchestration
docs/                     Project documentation
docker/                   Local infrastructure placeholders
```

Subsequent Milestone 0 packets will scaffold and verify each technology in the
frozen stack independently before feature implementation expands the system.
