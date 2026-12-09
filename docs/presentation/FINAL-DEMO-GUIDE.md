# SANGGA Final Presentation Demo Guide

A walkthrough for presenting SANGGA end to end: what the system is, what to run before you present, the order to demo it in, and what to say at each step. It contains no passwords or secrets. For setup and recovery, see the [Startup & Recovery Runbook](../evidence/sangga-final-integration/STARTUP-AND-RECOVERY-RUNBOOK.md).

---

## 1. What SANGGA is (30-second pitch)

SANGGA ("Kasangga sa oras ng saklolo", *your ally in times of need*) is an emergency response system for Quezon City. Citizens send an SOS from a mobile app without needing an account. Operators in a Command Center check the report, turn it into an incident, send the right team with the right supplies, and track the response until it is closed. Every step is recorded.

**Main design rule: AI advises, people decide.** The system never creates an incident or sends a team by itself. AI gives an assessment and a suggested priority. An operator confirms every action.

## 2. How it fits together

| Part | What it does | Where it runs |
|---|---|---|
| **SOS Mobile app** (Expo / React Native, web build) | Citizen sends an SOS (type, location pin, people count, description) and tracks it through 6 stages: Received → Verified → Dispatched → En route → On scene → Resolved | `http://127.0.0.1:4402` |
| **Command Center** (Next.js) | Operator dashboard: Live Operations, Overview, Incidents, Dispatches, Resources, Facilities, History, Administration | `http://127.0.0.1:4401` |
| **API** (NestJS) | Sign-in (JWT, 4-hour sessions), role checks, real-time updates (Socket.IO), safe error messages | `http://127.0.0.1:4400` |
| **Oracle Database 26ai** (Docker `resqcity-oracle-26ai`) | The source of truth. Status rules live in stored PL/SQL packages (`PKG_INCIDENT`, `PKG_DISPATCH`, `PKG_RESOURCE`). Oracle Spatial finds nearby teams, hospitals and evacuation centers. Oracle AI Vector Search powers the RAG knowledge base. | port `1521` |
| **n8n** (Docker `resqcity-n8n`) | Runs the intelligence workflow: picks up new reports, gathers outside evidence (weather, flood, disaster feeds), runs the AI assessment, writes the result back through the API | `http://127.0.0.1:15679` |
| **AI** | DeepSeek V4.1 Flash via OpenRouter for the assessment; NVIDIA Nemotron embeddings for vector search | external, called by the API/n8n |

**Why the rules live in Oracle:** the incident and dispatch status rules are enforced by stored packages, not by the dashboard. Whatever client calls them (dashboard, n8n or a script), none can skip a step, and every change is written to status history and the audit log in the same transaction. The API's database account can only *run* these packages, not change them (least privilege).

## 3. Roles (RBAC)

There are exactly two staff roles:

| Ability | Dispatcher (`OPERATOR`) | Administrator (`ADMIN`) |
|---|:---:|:---:|
| Live Operations, Overview, Incidents, Dispatches, Resources, Facilities, History | ✅ | ✅ |
| Create incidents, set priority, move status forward | ✅ | ✅ |
| Recommend / approve / progress / cancel dispatches; reserve and release supplies | ✅ | ✅ |
| **Revert an incident status one step** (needs a reason) | ❌ | ✅ |
| Administration: staff accounts, teams, vehicles, responders, resources, stock receive/transfer, administrative audit | ❌ | ✅ |

Demo accounts: **`sangga.admin`** (Administrator) and **`sangga.dispatcher`** (Dispatcher). The passwords are kept outside the repository.

Role checks run at three layers: the dashboard hides what a role can't use, the API rejects the request (HTTP 403), and for incident reverts Oracle itself checks the role.

## 4. Before you present (about 10 minutes)

1. Start Docker Desktop and check that both containers are healthy: `resqcity-oracle-26ai` and `resqcity-n8n`.
2. Start or confirm the services (the runbook has details):
   ```powershell
   pwsh -File scripts/start-sangga-demo.ps1 -CheckOnly
   ```
   You should see the API on 4400, the Command Center on 4401 and Mobile on 4402.
3. Open two browser tabs: **Command Center** `http://127.0.0.1:4401` and **SOS Mobile** `http://127.0.0.1:4402`.
4. Sign in to the Command Center as **`sangga.admin`**. Sessions last 4 hours, so sign in shortly before you present.
5. **Reload the Mobile tab** so the SOS form is empty. The form can keep the previous description otherwise.
6. Check that the header says **"Realtime connected"**.

If anything is down, follow the runbook. Don't reset Docker volumes or the database.

## 5. Demo script (about 12 to 15 minutes)

### Step 1: Citizen sends an SOS (Mobile tab)
1. Pick an emergency type (for example **Fire** or **Medical**).
2. Drop the location pin in Quezon City, set the number of people, and add a short description (for example "Smoke from a 2-storey house, 3 people inside").
3. Send it and show the **tracking screen** at stage **Received**.

> Say: "No account needed. A citizen in distress shouldn't have to sign up first. They get a tracking screen that updates as responders act."

### Step 2: It shows up live (Command Center → Live Operations)
1. Switch tabs. The new report appears at the top of the queue and as a marker on the map **without refreshing** (real-time).
2. Click it to show the details panel on the right: location, people, description.
3. Point out the map layers: response teams, evacuation sites and hospitals (from Oracle Spatial).

### Step 3: AI-assisted assessment (Operations drawer → Assessment tab)
1. Click **Open Operations**.
2. Show the **three separate priority signals**: the rule-based urgency, the AI-suggested priority (marked "advisory, non-binding") and the committed priority, which stays empty until a person sets it.
3. Show the **AI summary** ("Show full summary"), the recommended review steps and the uncertainty notes.
4. Optional: the **Evidence** tab shows outside signals (weather, flood, disaster feeds) and knowledge pulled from Oracle Vector Search.

> Say: "The AI explains what it thinks and how sure it is, but it can't commit anything. A person has to accept it."

### Step 4: Create the incident (Dispatch tab)
1. Click **Use suggested priority**, or choose one yourself, and create the incident.
2. The report becomes **Linked** and leaves the Live Ops queue. The new incident now appears under **Incidents**.

> If asked why the report didn't go straight to Incidents: receiving or verifying a report never creates an incident. An operator decides. That's how duplicates and false alarms are kept out.

### Step 5: Choose and approve a team (Dispatch tab)
1. Show the **qualified teams nearby**, sorted by distance (Oracle Spatial) and filtered by capability for the emergency type.
2. **Recommend** a team, then optionally reserve supplies from the stock picker (the team's own stock is listed first).
3. **Approve**. The team becomes **Deployed** and the incident moves to **In progress** automatically.
4. Back on the Mobile tab, the citizen's tracker has moved forward.

### Step 6: Run the response (Dispatches page)
1. Open **Dispatches** and select the dispatch.
2. Move it forward with **Mark En Route → Mark Arrived → Mark Complete**, either from the **Next Authorized Action** card or by clicking the next step on the **Dispatch Lifecycle** timeline.
3. **Each step opens a confirmation popup.** Point that out: no accidental clicks.
4. The timeline records the time of each step, and the Mobile tracker follows along (En route → On scene).
5. Optional: **Cancel dispatch** (with confirmation) frees the team and returns any reserved supplies to stock. Use it when the wrong team was sent.

### Step 7: Close the incident (Incidents page)
1. Open **Incidents** and select the incident.
2. Under **Incident Controls**, click **Move to Resolved**, add an optional note, and confirm. Then **Move to Closed**.
3. Open the **Timeline** tab: every change shows who made it, when, the old and new status, and the note.

### Step 8: Correcting a mistake (Administrator only)
1. On an incident, click **Revert to [previous stage]**. A popup asks for a **required reason** (for example "Marked resolved by mistake").
2. Confirm. The status goes back one step, and the revert and its reason appear in the timeline and in History.
3. Point out the safeguards: one step at a time, a reason is required, the history is kept, admins only, and it's blocked while a team is still deployed.

> Say: "We don't erase history. A correction is a new, explained entry, so the audit trail shows both the mistake and the fix."

### Step 9: The bigger picture (Overview, Resources, Facilities, History)
- **Overview:** citywide counts (needs attention, responding, available capacity, critical incidents), active responses and operational readiness.
- **Resources:** response teams, vehicles, equipment and supplies, with live availability.
- **Facilities:** hospitals and evacuation centers on the map, with their details.
- **History:** SOS event history, incident archive, dispatch history and the operator audit. Use it to show your demo incident's full trail.

### Step 10: Administration and RBAC
1. Open **Administration**:
   - **Staff Accounts:** register staff, change roles and status, reset passwords (this revokes their sessions).
   - **Resource Master Data:** teams, vehicles, responders, resources, holdings and stock adjustments. Deletion is blocked with a clear reason when a record is still in use.
   - **Administrative Audit:** every admin action, with old and new values.
2. **RBAC demo:** sign out and sign in as **`sangga.dispatcher`**. Show that:
   - the **Administration** button is gone, and going to `/admin` directly is refused;
   - incidents have **Move to…** but **no Revert** button;
   - everything operational still works.
3. Sign back in as `sangga.admin` if you plan to continue.

## 6. Talking points and likely questions

- **Why Oracle?** One database does relational data, spatial queries (nearest qualified team, hospitals, evacuation centers) and vector search (RAG knowledge), and enforces business rules in PL/SQL with a full audit trail.
- **What if the AI is wrong or unavailable?** It is advisory only. The rule-based urgency and manual priority still work, and the panel shows when the AI is unavailable or unsure.
- **What if two operators click at the same time?** Commands carry idempotency keys and Oracle locks the record. The second operator gets "the record changed, refresh and review" instead of a silent overwrite.
- **Security:** JWT sessions with token versions (a password reset signs the user out), role checks in the dashboard, API and database, a least-privilege database account, secrets only in local env files, and error messages that never leak database details.
- **Scope limits (be upfront):** academic prototype with synthetic responders and teams; real Quezon City facility and barangay reference data; tested on web and emulator; physical Android device testing still to do.

## 7. If something goes wrong on stage

| Symptom | Quick fix |
|---|---|
| Sent back to the sign-in screen | Session expired or the API restarted. Sign in again. |
| "Realtime" not connected | Check the API on 4400 is running, then reload the page. |
| AI panel says unavailable | Carry on with manual priority. That's the designed fallback. |
| A team doesn't appear as qualified | It may already be deployed. Cancel or complete its active dispatch, or pick another team. |
| Revert button disabled | A team is still deployed. Complete or cancel the dispatch first. |
| Map is slow to load | Wait a moment for the tiles; the lists work without the map. |

## 8. After the demo

Clean up demo data through the app (cancel or complete dispatches, close incidents). Don't delete records directly in the database.
