# ResQCity local n8n

`n8n.compose.yml` is the Milestone 0 local n8n Community definition. It has one
service (`resqcity-n8n`), binds the editor only to `127.0.0.1:15679`, joins the
existing external `resqcity-dev` network, and persists n8n data in the named
volume `resqcity-n8n-data`. The workflow fixtures are mounted read-only at
`/workflows`.

The image is pinned to
`docker.n8n.io/n8nio/n8n:2.36.9@sha256:a9e2e3c8006ed453238266669ea1274be7136f515abe290a2f75a0ab9044c93d`.
The Compose healthcheck uses the `node` executable already provided by the
official n8n image and requests `http://127.0.0.1:5678/healthz`; it does not
assume that `curl` or `wget` is installed. Confirm the rendered healthcheck with
the config command below before starting the service.

## Local lifecycle

Run these commands from the repository root in PowerShell:

```powershell
# Read-only Compose syntax/render check.
docker compose -f docker/n8n.compose.yml config --quiet

# Start the local service after the external resqcity-dev network exists.
docker compose -f docker/n8n.compose.yml up -d

# Confirm the service and healthcheck status.
docker compose -f docker/n8n.compose.yml ps
docker inspect --format '{{.State.Health.Status}}' resqcity-n8n
```

The editor is then available at <http://127.0.0.1:15679/>. Import
`n8n/workflows/verify-resqcity-oracle.json` from the n8n UI (or follow the
workflow-specific import instructions in `n8n/workflows/README.md`). Leave the
workflow inactive and start it manually from the editor only after Sol has
validated the live NestJS API and the user has configured the local Oracle
password for that API. This repository does not contain an n8n encryption key,
owner password, API key, Oracle credential, or other secret.

To stop n8n while preserving its named-volume data:

```powershell
docker compose -f docker/n8n.compose.yml stop
```

Do not use `down -v` for this local instance: removing the named volume would
delete the persisted n8n data. The data volume can be inspected without
starting n8n:

```powershell
docker volume inspect resqcity-n8n-data
```

The endpoint workflow is a controlled feasibility proof that n8n can call the
fixed NestJS operation which performs an Oracle read/write. It is not a
production workflow, remains inactive in the repository artifact, and has not
been executed against the live API by this setup.
