# SANGGA M6–M8 functional integration and stabilization

Started 2026-10-29, Asia/Manila. Branch: `codex/m6-m8-functional-e2e`. Baseline: `e21701b301ab06bf83ad49fec5e34fc6459fa738`, verified against the remote visual checkpoint before branching. Approved source: `bb2011e89566f8d6d059656639deaae4beed3737`. Canonical lifecycle remains `M6_M8_ACTIVE_WIP_VALIDATION`.

## Controlled checkpoint publication

The owner now authorizes the scoped development-branch commit and push recorded in [CHECKPOINT.md](CHECKPOINT.md). Functional source commit `b59f84f27592c03bdaa34e488c8aea8c52d5c86a` preserves the 22 tested source/test files without drift. The evidence commit adds reviewed metadata, six unchanged synthetic captures and labeled path-redacted receipts with [provenance](receipts/provenance.json). Raw originals and historical untracked archives remain local. This publication packet supersedes the earlier no-commit/no-push boundary below, while preserving all test and milestone limitations.

The [publication verifier](verify-publication.cjs) replaces the original local-only snapshot check for staged/committed candidates. It verifies the exact index, original tested source bytes, source commit, preserved backend/design boundaries, evidence, sensitive-text patterns and repository-relative links. It never connects to Oracle or starts the application. The original implementation audit is preserved in [receipts/implementation-audit.json](receipts/implementation-audit.json). Original test receipts keep their execution times; rereading them is not a new test run.

Pstack figure-it-out governs this bounded preservation task. Frame and design freeze scope and source identity. The execution sequence commits verified fixes, then evidence. The existing decisions.tsv records curation and publication choices. Final verification compares local trees with a fresh remote readback. The canonical Craft adaptation retains one writer, no PR, no rebase, no merge and no independent-review claim. No additional Oracle tests or writes are permitted by this packet.

## Active guarded execution packet

The owner's current packet authorizes operational integration investigation, reproduced defect fixes, layered validation and an evidence-backed M6–M8 exit assessment. The owner explicitly selects **Expo web first** and defers physical Android testing. Web persistence and keyboard results will not be presented as native SQLite or device acceptance. Preserve the approved Mobile and C01–C07 visual design. M9 remains unimplemented and cannot be declared ready without its actual gates and owner acceptance.

Workspace: the existing ResQCity implementation worktree. A new local functional branch was created from the verified published checkpoint because neither a local nor remote audit branch existed. Existing historical untracked evidence is preserved. No additional worktree, commit, push, merge, release, deployment, database restore/reseed, privilege change or credential disclosure is authorized by this packet.

Allowed actions include non-destructive source/runtime inspection, starting existing local services, isolated unit/fixture testing, justified minimal fixes and approved synthetic scenarios. Before persistent database tests, identify the exact database and inspect migrations, object health and the harness cleanup scope. The existing local demonstration database must not be treated as disposable merely because it is local. Obtain exact authorization for non-disposable database writes; continue independent tests while that boundary is closed. Existing configuration may be consumed by its configured process without printing or copying secret values. Do not inspect unrelated accounts or transcripts.

Source authority: the frozen master, M6–M8 combined implementation plan/ExecPlan, milestone report, frozen screen structure/map and published visual checkpoint. Historical migration-recovery instructions are dated evidence, not a command to restore a healthy database. The current source and fresh metadata decide what runs. The user packet does not authorize automatic schema changes.

## Execution method and phases

Canonical Manual 01, Workflow 02, Routing 05, Craft 06 and parent/canonical-project instructions were loaded in this conversation. Pstack 1.16.0 poteto-mode and figure-it-out are the multi-system method. Its full Bug fix playbook, systematic-debugging, Docker Patterns, Boundary Discipline, Type System Discipline, technical-writing and Prove It Works are loaded supporting instructions. The first attempted Bug fix path was absent; the actual full playbook was then read from poteto-mode/playbooks/bug-fix.md. No new router, library or plugin installation.

One execution owner/writer under the canonical Craft adaptation. No delegated role or independent model review is claimed. Any required independent acceptance gate remains explicit. Existing test drivers and opt-in Oracle harness are the project verification path. Native acceptance is deferred by the owner. Before any code fix, reproduce the defect, trace the failing boundary, write the meaningful regression, implement one minimal correction and reverify at the same boundary. No speculative UI or backend refactor.

Figure-it-out phases are Frame, Design the workflow, Run the loop, Keep the audit trail and Verify and hand back. Applied task phases:

1. A: repository/environment preflight.
2. B: static integration trace and concrete hypotheses.
3. C: current isolated test baseline.
4. D: Oracle/API metadata and transactional verification within the approved environment.
5. E: SOS publication/replay investigation.
6. F: Mobile web reliability and supported status projection.
7. G: authenticated C01–C07 integration.
8. H: reproduced defect correction.
9. I: complete synthetic lifecycle replay.
10. J: interruption/reconnect/concurrency.
11. K: affected/full regression and security checks.
12. L: reconcile M6–M8 actual acceptance gates.
13. M: prepare an accurate M9 handoff without implementing it.

Throughput checkpoint: the owner explicitly authorized isolated synthetic writes and exact fixture cleanup in this persistent demonstration database. Existing records, schema and credentials remain outside the write scope. Relevant ResQCity chat history lookup was also explicitly authorized; the recovered existing application credential was validated without printing it or writing a configuration file. A temporary process generates its test password/JWT secret. Build/type generation and tests sharing runtime/fixtures remain sequential. Each fixture retains exact ownership and before/after counts for teardown; no wildcard deletion of demonstration data. A finite fix/recheck budget applies per concrete defect. Replan on a frozen-contract or migration boundary instead of adding a frontend workaround.

## Current verification checkpoint

Fresh affected-source results: API 163 unit tests and 50 HTTP contract tests pass; Command Center 132 unit tests pass; Mobile 84 tests pass; database source contracts pass 20/20. All three typechecks/lints pass. Nest and Command Center production builds, and Mobile Android/web exports pass. The **final Command Center browser run passes 9/9** in one run (`receipts/command-center-browser-final.txt`), including all seven routes and the new relationship/assigned-asset regressions. Earlier setup/teardown timeout failures and their reruns remain separate historical receipts; no timeout or baseline was weakened.

The actual compiled Mobile web export passes the isolated browser scenario with no page errors. Its mock API receipts are explicitly separate from real Oracle integration. Automatic approval rejected Expo startup; this test opens the existing export through in-memory browser asset routing, without starting Metro or bypassing the rejected startup action.

The opt-in current-source Oracle gate passes **10/10** (`receipts/oracle-live-gate.txt`), with matching pre/post counts (`receipts/oracle-before-live.txt`, `receipts/oracle-after-live.txt`). These exercise normal authentication, real transactional/idempotent dispatch/resource behavior, competing commands and rollback with exact fixture cleanup. Real combined browser/API/realtime execution is tracked separately below; these ten checks do not substitute for it.

`verify-live-flow.cjs` is a separately opt-in real integration driver. It binds its temporary Nest process only to 127.0.0.1:3000 and requires a random in-memory test header for writes in addition to normal application authentication. This prevents unrelated queued clients from replaying into the test window. It uses a new citizen/device, never the historical shared installation, and stops that owned API before exact cleanup. Browser assets are the actual Expo export and the running Command Center. No API response fixture is substituted in this driver.

The first combined run (`real-flow-initial.txt`) failed recovery to SENT. Diagnostics (`receipts/real-flow-diagnostic.txt`) identified Edge denying loopback address-space access from an in-memory page. The driver now grants local-network permission to that disposable page origin only; application/global security settings are unchanged. Subsequent driver corrections supplied the fixture team's optional M7 geometry, removed an invalid duplicate IN_PROGRESS transition, selected the unique M05 heading and held the injected outage until observation before releasing retry. These are retained harness failures, not concealed product passes. Every attempted run's exact cleanup returned all 18 tracked table counts to baseline.

The completed real scenario (`real-flow-with-spatial.txt`) passes from actual Expo UI through API/Oracle/Socket.IO/C01 acknowledgement/Mobile VERIFIED, incident linking, approved dispatch, C04 progress buttons, C03 terminal status controls, C05 assigned assets, C02 active response and C07 terminal archives/timeline. Its read-only Spatial queries return ten hospital and ten evacuation candidates in distance order. Six concurrent SOS submissions return one server identity and one observed creation notification. Approved dispatch replay reserves exactly three once; recommendation alone reserves zero; completion releases reservations without auto-resolving the incident. Full fixture IDs and event observations are in the receipt. A final exact-source rerun and curated provenance are recorded in RESULTS.md.

## Fresh observations

- Remote visual HEAD matched e21701b before branching. The tracked baseline was clean; current changes are intentional local corrections. Historical untracked visual evidence remains intact.
- Docker/Oracle were initially stopped; the existing container/volume reached healthy state without migration, restore, reseed or settings change. Early daemon initialization errors remain environment observations.
- Oracle preflight passes migrations 1–3, 372 valid objects and eight valid Spatial indexes. SQL contracts 005/006/007 pass; the separate opt-in ten-test live gate supplies transactional/concurrency evidence.
- The owner explicitly approved isolated writes and exact cleanup. New synthetic operators authenticate normally; citizen-role/anonymous access and invalid passwords are rejected. Existing operator credentials are unused.
- Six reproduced source defects and their focused before/after receipts are documented in AUDIT.md. Real concurrency now observes one row and one creation publication per logical new SOS; no exactly-once transport claim.
- Early API setup timeouts, an aborted low-memory unit attempt and an initial browser-context teardown timeout remain recorded. Current complete passing suites are named above.
- Expo startup was automatically rejected with only “blocked by policy.” No alternate Expo launcher was used. Actual compiled web assets were exercised through browser routing, with real API requests in the live driver and explicitly mocked requests only in the separate fixture driver. Metro was not started; native testing remains deferred.
- The Command Center production preview was rebuilt/restarted on its existing loopback port 3100. Each isolated test API is stopped before fixture cleanup. Oracle and the preview are left running; no test operator session or temporary device is promoted into normal configuration.

## Acceptance matrix

These labels describe the exercised scope, not full release certification. Unit/fixture, real Oracle, browser-with-real-API and physical evidence stay separate. See RESULTS.md for source bindings, remaining tests and review verdicts.

| Gate | Scope | Current result |
| --- | --- | --- |
| A | Unit/type/lint/build across affected apps and source contracts | PASS; fresh full affected suites and exports |
| B | Oracle migration/object/spatial health, transactions and concurrency | PASS; SQL contracts, 10 live checks and real Spatial queries |
| C | SOS identity, save-before-send, retry/ambiguous receipt | PASS for web; physical/native DEFERRED |
| D | Committed events, duplicate/replay and reconnect reconciliation | PASS for bounded tests and real replay; no durable-delivery guarantee |
| E | Supported incident/link/priority/lifecycle/history | PASS; real commands/Oracle/archives plus negative/conflict tests |
| F | Human-authorized dispatch and atomic resources | PASS; real reservation/replay/progression/release and live competing-command gate |
| G | Authoritative consistency across C01–C07 | PASS for recorded browser/API scenario; full two-size operator acceptance remains NOT RUN |
| H | Supported truthful Mobile status projection | PASS for RECEIVED/VERIFIED; BLOCKED for later projection by missing citizen contract; awaiting retained |
| I | Auth/RBAC/session and safe errors | PASS at tested unit/HTTP/live layers; no broad security certification |
| J | API/client/network restart and recovery | PASS for recorded outage/restart/response-loss/replay; broader stress NOT RUN |
| K | Source-bound evidence, test teardown and privacy | PASS; exact scope/credential scan, six unchanged captures, source manifest and 18-table cleanup receipt |
| L | Frozen M6–M8 closure review and owner handoff | BLOCKED; independent/owner closure and deferred/contract gates open |

Physical Android/Expo Go, native SQLite durability, native keyboard/safe areas and device-offline acceptance: **DEFERRED BY OWNER**, not passed. Prior physical evidence remains historical. No global M6–M8 completion, production acceptance or M9 readiness is claimed.
