# Mobile Reports and Home polish evidence

This packet contains the 22 allowlisted native PNG, UIAutomator XML, and MP4 files copied byte-for-byte from `C:\Users\Papa\AppData\Local\Temp\resqcity-uxp02-20261005-phase-n`. Each copied file keeps its source basename. Its relative destination is `docs/evidence/uxp02/2026-10-05-mobile-report-and-home-polish/<basename>`. [`capture-hashes.tsv`](capture-hashes.tsv) records each original path, source and destination hashes, rendered `App.tsx` hash, and role. The source and copied SHA-256 values matched for all 22 files. The folder contains 22 captures and these two documentation files, with no extra captures.

The first 14 captures were rendered from `App.tsx` SHA-256 `6A6B1E3D194BC44630CCB0F0701CD5B7DCC74BC7E1A8DB38CA13A30416378697` (Phase N and O). The last 8 were rendered from `68CF90BCC01BA6C5B5092607FB6EDAF83F08FDFB6A5AEEAD869D7D5B6B53B248` (Phase P). The final source hash remains `68CF90BCC01BA6C5B5092607FB6EDAF83F08FDFB6A5AEEAD869D7D5B6B53B248`.

## Capture roles and limits

All native captures came from the existing API 36 Pixel 9 Expo Go AVD at 1080×2424, density 420, and font scale 1.0. They are not standalone APK or physical-phone captures. The corrected Sep 21 reference remained read-only. Reports does not appear in that reference, so this packet makes no Reports pixel-match claim.

| File | Rendered `App.tsx` | Role and limit |
| --- | --- | --- |
| `uxp02-phase-o-final-home.png` | N and O | Phase O Home. The wordmark bounds were `[42,166][446,287]`; SOS lettering was `[366,738][714,933]` inside the `[252,589][830,1167]` action. No clipping was observed. This is a native capture, not a full Home reference-acceptance result. |
| `uxp02-phase-o-final-home-ui.xml` | N and O | Home UI hierarchy for the Phase O capture. It records native bounds, not a physical-device or TalkBack audit. |
| `uxp02-phase-n-final-reports.png` | N and O | Pre-Phase-P defect reproduction. One existing SENT Medical report is present while Retry all remains visible with zero retryable reports. The button was not tapped. |
| `uxp02-phase-n-final-reports-ui.xml` | N and O | Hierarchy for the pre-Phase-P Reports defect reproduction. It does not prove Retry-all behavior for two or more pending records. |
| `uxp02-phase-n-final-status-settled.png` | N and O | Offline saved-report status after the status read timed out. It says that status could not be checked and the report remains saved, not cached `VERIFIED`. |
| `uxp02-phase-n-final-status-settled-ui.xml` | N and O | Hierarchy for that offline status state. It does not show a fresh post-submission Result path. |
| `uxp02-phase-n-final-status-lower.png` | N and O | Lower saved-status details and actions. New report and Return home each measured 136 px (51.81 dp); Sol separately measured 34.29 dp to the root navigation, while the fit checker reported 40.76 dp to the Reports navigation item. No Retry or submission action occurred. |
| `uxp02-phase-n-final-status-lower-ui.xml` | N and O | Hierarchy for the lower saved-status details and actions and their measured bounds. |
| `uxp02-phase-n-final-return-home-ui.xml` | N and O | Home hierarchy after Return home. Parent readback showed one saved report and queue count zero. |
| `uxp02-phase-n-final-progress.png` | N and O | Offline Progress for the existing report: Sent to Operations, Offline, Not needed, and Previous retries 4. Remote `VERIFIED` is not cached in this view. |
| `uxp02-phase-n-final-progress-ui.xml` | N and O | Progress hierarchy for the offline saved report. The named actions measured 137 px (52.19 dp) each. Sol separately measured 78.48 dp to the root navigation; the fit checker reported 84.95 dp to the Reports navigation item. |
| `uxp02-phase-n-final-progress.mp4` | N and O | Original H.264 1080×2424 clip captured with a six-second command limit. Actual duration was 4.148589 seconds with 25 decoded frames. Four unedited full-resolution frames sampled at 1 fps were measured in an annulus centered at `(540,662)` with radii 145–195 and stride 3 (5,920 samples). Mean blue values were `29.70591216216216`, `29.179222972972973`, `31.346452702702702`, and `28.037668918918918`. These show bounded halo variation only, not whole-screen stability, performance, reduced-motion behavior, or accessibility. |
| `uxp02-phase-n-final-back-home.png` | N and O | Native Home after the saved-report navigation sequence. It is not a separate queue or API readback. |
| `uxp02-phase-n-final-back-home-ui.xml` | N and O | Home hierarchy after the saved-report navigation sequence. Parent readback showed one saved report and queue count zero. |
| `uxp02-phase-p-final-reports.png` | P | Post-Phase-P Reports. Retry all is absent with zero retryable records; the same SENT Medical report and full reference `SOS-5D0E34213C491A38E063020013ACE3BF` remain. The reference bounds were `[182,665][915,707]`. The bulk action for two or more retryable records was not exercised. |
| `uxp02-phase-p-final-reports-ui.xml` | P | Hierarchy for the post-Phase-P Reports capture. No retry was tapped. |
| `uxp02-phase-p-reopened-status-ui.xml` | P | Reopened saved-status view at the initial identity/checking state. It is not proof of a fresh `VERIFIED` result. |
| `uxp02-phase-p-back-from-status-ui.xml` | P | Home hierarchy after Back from the saved-status route. The fresh post-submission Result root path was not exercised. |
| `uxp02-phase-p-final-progress.png` | P | Final offline Progress for the same SENT report. It retains Sent to Operations, Offline, Not needed, and Previous retries 4, without cached remote `VERIFIED`. |
| `uxp02-phase-p-final-progress-ui.xml` | P | Progress hierarchy. New report and Return home each measured 137 px (52.19 dp); Sol separately measured 78.48 dp to the root navigation, while the fit checker reported 84.95 dp to the Reports navigation item. The isolated fit check exited 0. |
| `uxp02-phase-p-final-back-home.png` | P | Final Home after Android Back from Progress. Parent readback showed one saved report, queue count zero, and Wi-Fi and mobile data at 0/0. |
| `uxp02-phase-p-final-back-home-ui.xml` | P | Final Home hierarchy after Back from Progress. |

The table labels identify the rendered source version. Full hashes appear in the TSV. The parent independently audited the Phase N, O, and P source changes: N shared the outlined Return home style, O changed four Home/SOS typography values, and P changed only the retry-count predicate and web breakpoint. The parent validated both final O and final P with typecheck, full mobile lint, 61 tests across 9 files, contrast at 4.614:1 in normal and pressed states, `git diff --check`, and Android and web exports of 727 and 407 modules. All exited 0. App assets, the frozen implementation, and the corrected reference remained unchanged.

The final Reports screenshot shows the same saved item `SOS-5D0E34213C491A38E063020013ACE3BF`; no new SOS, acknowledgement, retry, deletion, or authentication occurred in Phases N, O, or P. A read-only API snapshot for existing report 605 returned one matching report in `VERIFIED` with its original Sep 28 timestamp (`2026-09-28T04:27:06.586Z`) and coordinates `14.676, 121.0437`. Native offline Progress did not cache that remote state. No database write was made.

The parent reviewed the actual browser at 499×902. The app used the existing 390×844 phone frame at `[54.5,29]–[444.5,873]`, with no horizontal overflow. Empty web Reports showed queue count zero and a 52 px Return home action at `[75.5,742]–[423.5,794]`; the bottom navigation began at y=818.5. This browser state is separate from the native saved report; browser screenshots were not persisted in this packet. Widths below 480 px remain unchecked. Existing Expo manifest-asset and web-development warnings remain; no clean-console claim is made.

Owner visual acceptance remains `FAILED_ACCEPTANCE`/open. Category, Details, smaller browser widths, the fresh submission-guard path, physical-phone use, TalkBack, reduced motion, notification-shade behavior, and final owner reference review remain open. Do not claim full native/web acceptance, reference parity, `DEMO_READY`, or release readiness. Keep Command Center deferred until mobile acceptance passes and SQL Developer deferred until UXP-02 is finished.
