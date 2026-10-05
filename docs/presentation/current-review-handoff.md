# ResQCity Current Review Handoff

## Current branch / checkpoint

The owner authorized a curated WIP checkpoint on `codex/uxp02-visual-unification` from baseline `61ab5f59e37ad80db12fd4759ae4a3359b87d33b`, solely for external repository/GPT review despite the known Live Operations visual failure. Git history and remote readback identify the actual commit and publication result; this handoff records the source baseline, not an anticipated commit hash. The 47 selected files total approximately 3.3 MiB.

## Current project state

Canonical status remains `M6_M8_ACTIVE_WIP_VALIDATION`: M6–M8 is active, incomplete, and unreleased. UXP-02 is paused. OWNER VISUAL ACCEPTANCE HAS NOT PASSED. The owner exception covers WIP publication for external review only; it does not accept the failed Live Operations baseline. Overview and five secondary workspace baselines passed after test-only Socket.IO and clock fixture corrections; Live Operations failed with 16,149 differing pixels and 24 tests not run. Fresh Oct 6 nonvisual checks passed for the Q4-excluded mobile snapshot and Command Center candidate; the validation-harness failures and successful corrections are recorded in the [current receipt and historical visual validation](../evidence/uxp02/validation.md#current-owner-authorized-wip-receipt-2026-10-06). No fresh screenshot, console, emulator, Oracle, or E2E check was run. No UXP-03, M9 promotion, main merge, or release is claimed.

## Mobile — implemented now

- SOS Home, Category, Location & Details, and Review/submission flow.
- The native queue persists a report before transport; native persistence uses SQLite. Browser preview uses a separate `localStorage` store, so its queue state is independent.
- Progress and Saved Reports present local/send state. Received and Verified are shown when supported by server-backed status data.

## Command Center — implemented now

The current workspace registry defines Live Operations, Overview, Incidents, Dispatches, Resources, Facilities, and History.

## Backend / DB

- NestJS API and Oracle database with PL/SQL operational packages.
- Socket.IO publishes SOS and operational events; role guards enforce RBAC on protected endpoints.
- The Oracle transaction service commits on success and rolls back on failure; event publication follows a successful commit for the relevant flows.
- Migration source files `000`, `001`, `002`, and `003` are present. This checkpoint did not reapply migrations or establish a new database connection.

## Current visual status

TARGET VISUAL REFERENCE != CURRENT FULLY ACCEPTED UI

The finalized ResQCity mockups remain the intended visual authority for the upcoming presentation. Current runtime captures show the working application, not an accepted match to those mockups.

## Best current runtime screenshots

Six unchanged curated mobile captures included in the owner-authorized WIP checkpoint for external review only:

- [SOS Home](../evidence/uxp02/2026-10-05-current-review/mobile-home.png)
- [Category](../evidence/uxp02/2026-10-05-current-review/mobile-category.png)
- [Location & Details, keyboard closed](../evidence/uxp02/2026-10-05-current-review/mobile-details.png)
- [Progress](../evidence/uxp02/2026-10-05-current-review/mobile-progress.png)
- [Saved Reports](../evidence/uxp02/2026-10-05-current-review/mobile-reports.png)
- [Q4 keyboard limitation](../evidence/uxp02/2026-10-05-current-review/q4-keyboard-limitation.png)

Progress and Reports reuse Phase P captures of an existing synthetic report; they are not new submission tests. The six source PNGs are unchanged and their source/copy hashes are recorded in `sha256.tsv`. Eleven existing baseline PNGs are included unchanged as regression evidence, not owner acceptance. No unmasked Command Center presentation captures were collected. Masked failure artifacts remain in temporary validation folders and are not presentation captures. The 448 historical evidence paths and unused `sos-home-fidelity-candidate.png` remain local.

## Presentation strategy

- LOW-FIDELITY WIREFRAME = derive from real current product architecture.
- TARGET VISUAL DIRECTION = use finalized polished ResQCity mockups.
- CURRENT WORKING PROTOTYPE = use real runtime screenshots.
- ACTUAL DBMS IMPLEMENTATION = use real Oracle SQL Developer screenshots.

## Oracle demo state

Recorded non-secret setup values, not newly tested during this checkpoint:

- Container: `resqcity-oracle-26ai`
- Host: `127.0.0.1`
- Port: `1521`
- Service: `FREEPDB1`
- Schema: `RESQCITY_APP`

## Oracle evidence targets

- Schema and migration ledger.
- Synthetic rows in `SOS_REPORTS`.
- Report-to-incident join.
- `PKG_DISPATCH` / PL/SQL.
- Optional Oracle Spatial proof.

## Known limitations

- Q4 Android keyboard avoidance failed native validation: with the keyboard open, Continue remained partially obscured after scrolling. The expression remains preserved in local `App.tsx` and was excluded only from the temporary validation candidate. No Q3 keyboard fix is claimed or promised.
- The Q4 screenshot documents the failed local experiment, not the temporary candidate's source appearance. The candidate restores the pre-Q4 source expression; no keyboard fix is claimed.
- Native Details evidence was captured with the keyboard closed and does not establish keyboard acceptance.
- Physical-phone use, TalkBack, OS reduced-motion behavior, the fresh submission-guard path, and reference parity remain unverified.
- The initial Overview mismatch came from a live Socket.IO connection leaked by its REST-only test fixture. Test-only socket handling and a fixed test clock brought the unchanged strict Overview baseline to pass; Incidents, Dispatches, Resources, Facilities, and History also passed. The remaining Live Operations baseline failed with 16,149 differing pixels and 24 tests not run. Its realtime header matches; visible typography, spacing, and surface differences remain in the inbox, inspector, and layer bar. The cause is not established; no specific CSS defect or test flake is claimed.
- No clean-console claim is made; color and slow-filesystem warnings appeared. `maxDiffPixels: 30` is excluded only in the temporary candidate and remains in the real file.
- Fresh Oct 6 nonvisual checks passed: Q4-excluded mobile 61/61 tests in 9 files, typecheck, source lint with explicit generated-output exclusions, contrast at 4.614:1 normal and pressed, and Android/web exports (727/407 modules); Command Center 106 tests in 18 files, typecheck, lint, and canonical-checkout production build (10 static pages). The initial default `eslint .` included preexisting Git-ignored generated `web-build` JavaScript and failed with 2,502 errors/1,590 warnings; source lint passed with explicit ignores. The candidate Next/Turbopack build failed on an external `node_modules` junction; the canonical-checkout build passed. No source, configuration, or dependency changes were needed for those corrections. See the [current validation receipt](../evidence/uxp02/validation.md#current-owner-authorized-wip-receipt-2026-10-06). No fresh screenshot, console, emulator, Oracle, or E2E check was run. Current owner visual acceptance remains open. Any UXP-02 polish remains paused pending owner direction on the Live Operations failure.

## Next action

Next is external repository/GPT assessment of the curated WIP checkpoint. UXP-02 polish and presentation remain paused pending owner direction. The following presentation work remains deferred:

1. Generate Week 9 low-fidelity wireframes.
2. Capture Oracle SQL Developer evidence.
3. Identify the exact BragSkill tool.
4. Generate the presentation.
5. Consider optional motion after content approval.
