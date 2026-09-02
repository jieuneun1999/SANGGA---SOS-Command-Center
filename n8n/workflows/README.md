# ResQCity n8n workflows

## Verify ResQCity Oracle via NestJS

`verify-resqcity-oracle.json` is an inactive, manual-only Milestone 0 feasibility
workflow:

`Run Milestone 0 verification` → `Call NestJS Oracle probe`

The HTTP Request node sends an unauthenticated `POST` with no body to the fixed
URL `http://host.docker.internal:3000/oracle/feasibility/read-write`. It uses a
30-second timeout and retries a failed request up to three times with a
5-second wait. The workflow contains no credentials, secrets, environment
expressions, arbitrary SQL, Code node, Set/Edit Fields node, Webhook, or
production behavior. The node type versions are Manual Trigger `1` and HTTP
Request `4.2`, compatible with the pinned n8n `2.36.9` image.

## Import and manual execution

From the repository root, validate and start the pinned local Compose service:

```powershell
docker compose -f docker/n8n.compose.yml config --quiet
docker compose -f docker/n8n.compose.yml up -d
docker compose -f docker/n8n.compose.yml ps
```

Open <http://127.0.0.1:15679/> and import
`n8n/workflows/verify-resqcity-oracle.json` with **Workflows → Import from
File**. The mounted copy is also available inside the container at
`/workflows/verify-resqcity-oracle.json`; if using the n8n CLI, the equivalent
user/Sol command is:

```powershell
docker compose -f docker/n8n.compose.yml exec n8n n8n import:workflow --input=/workflows/verify-resqcity-oracle.json
```

After import, open **Verify ResQCity Oracle via NestJS**, keep it inactive, and
use **Execute Workflow** in the editor for the manual run. This run is pending
the user’s local Oracle password/API setup and Sol’s live NestJS → Oracle
validation. This artifact setup did not connect to NestJS or Oracle and does
not claim a live execution result.

Stop the service without deleting persisted n8n data:

```powershell
docker compose -f docker/n8n.compose.yml stop
docker volume inspect resqcity-n8n-data
```

The named volume `resqcity-n8n-data` is the persistence boundary. Do not use
`down -v` unless deliberately deleting this local n8n data.
