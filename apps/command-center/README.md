# ResQCity command center

Milestone 0 feasibility shell for an interactive MapLibre map centered on
Quezon City. This view does not connect to live SOS or Oracle data.

## Local commands

From the repository root:

```bash
pnpm --filter @resqcity/command-center dev
pnpm --filter @resqcity/command-center lint
pnpm --filter @resqcity/command-center test
pnpm --filter @resqcity/command-center typecheck
pnpm --filter @resqcity/command-center build
```

Copy `.env.example` to `.env.local` only when testing a public MapLibre style
URL override. The default style is public and does not require an API key.
