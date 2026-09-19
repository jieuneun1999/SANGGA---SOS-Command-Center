# ResQCity command center

Map-first Quezon City operations surface for the M3–M8 local development
slice. The map remains the dominant workspace; the queue and inspector expose
stored SOS reports, while authenticated operator controls call the NestJS API
and reconcile committed Oracle state for incident and dispatch actions.

The public read surface is available without a session. Consequential
incident, dispatch, and resource actions require an `OPERATOR` or `ADMIN`
session from `POST /api/auth/login`. No browser code connects directly to
Oracle, and the local weather/rain-radar layer remains explicitly deferred to
the later provider milestone.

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

For the local API-backed workflow, set `NEXT_PUBLIC_API_URL` to the running
NestJS API (normally `http://localhost:3000`). The command center can then be
opened at `http://localhost:8081` while the API is running.
