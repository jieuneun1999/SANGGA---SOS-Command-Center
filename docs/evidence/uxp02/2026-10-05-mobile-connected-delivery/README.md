# Phase L connected-delivery evidence

This packet contains native captures from the existing ResQCity API 36 AVD and the existing Sep 28 synthetic report. The serial Luna writer copied exactly 29 files under the parent's allowlist. The parent independently verified every source and destination SHA-256 pair. The files were not changed during copying. The five full-resolution PNG frame samples are pre-existing extractions from the video. The per-file audit is in [sha256.tsv](sha256.tsv).

## Baseline and device recovery

The first headless AVD boot stalled while ADB reported the device offline. The parent cancelled the hung normal emulator-kill attempt and a redundant diagnostic launch. After verifying the exact owned launcher and VM processes, the parent stopped only those processes and restarted the same AVD with host GPU mode and snapshot loading and saving disabled. It retained the existing userdata and reached boot completion at 1080×2424, density 420, and font scale 1. Wi-Fi and mobile data were initially off. Home showed one saved report and one queued item. Reports showed the sole Sep 28 Medical Emergency report saved for retry. Progress showed Saved locally, Offline, Automatic on reconnection, and Previous retries 4.

The emulator used its default location, 39.23725, -123.15003 ±77 m. The preserved report payload retained 14.676, 121.0437. The parent did not spoof or edit GPS coordinates. SystemUI briefly stopped responding during boot; the parent chose Wait and the launcher recovered. This does not establish a GPU, WSL, or memory-pressure root cause. The SDK used a 2560 MiB runtime allocation, not the requested 1024 MiB.

The early capture named connected-progress was taken before Wi-Fi had connected. It still shows the offline baseline and is not proof of delivery. The later delivery-progress and received-progress captures show the settled connection and the existing report as RECEIVED and Online.

## One preserved report

The parent used the existing operator account. Login and /me confirmed the operator account had the ADMIN role twice. The temporary random 32-byte JWT key stayed in the existing API process environment and was not printed, saved, or committed.

The native Reports hierarchy showed the one sent report with server reference SOS-5D0E34213C491A38E063020013ACE3BF. A scoped API snapshot selected only report 605, client ID resqcity-mukqxa6y-rxwm4ssjtz, status RECEIVED, type MEDICAL, one person, and reportedAt 2026-09-28T04:27:06.586Z. The parent acknowledged only report 605. The acknowledgement response and a separate API readback both returned VERIFIED for the same identifiers. The API record retained the original coordinates and reportedAt value.

The Result screen showed Received and Verified, followed by future dispatch steps that were still awaiting. It showed no responder or ETA. No additional native report was created or submitted; the existing saved report auto-delivered. The parent did not tap Retry or query the audit table. The acknowledgement and API readback were observed, but no independent database assertion about duplicate count or audit-row count is claimed.

Native Back from the verified Result returned Home with one saved report and an empty queue. The parent restored Wi-Fi and mobile data to 0/0. Offline Progress then showed Sent to Operations, Offline, Not needed, and Previous retries 4. It did not show cached VERIFIED, so offline persistence of the remote status is not established. Final Reports retained the same SOS, final Home showed one saved report and queue count zero, and a separate API readback still returned VERIFIED. This is the Sep 28 report sent on Oct 5, not a new backend report created on Oct 5.

## Bounded motion and layout checks

The original Received Progress clip is H.264, 1080×2424, 94 decoded frames, and 5.238178 seconds, captured with a six-second command limit. The five numbered PNGs are unedited full-resolution frames extracted at 1 fps. Across the annulus centered at (540, 662), radii 145–195 with stride 3 and 5,920 samples, mean blue values were 31.5380, 27.2480, 30.7861, 30.7039, and 27.3022. This shows bounded halo variation only. It is not a whole-screen stability, performance, background, or accessibility result.

The first Received Progress fit check was chained with an unrelated rg call using the wrong path; that compound command exited 1 even though the checker printed PASS. The parent later ran Received and Verified checks separately, and both exited 0. Received measured New report at 52.19 dp with an 84.95 dp gap, and Return home at 48 dp with an 89.14 dp gap. Verified measured New report at 52.19 dp with a 103.24 dp gap, and Return home at 48 dp with a 107.43 dp gap. These hierarchy bounds are not a global accessibility pass.

The Progress capture still shows a ghost Return home action beside outlined New report. The Result title and card-heavy timeline also need closer reference alignment. Owner visual acceptance remains open. Full physical-phone, TalkBack, reduced-motion, notification-shade, submission-guard, and final reference checks remain open.

## Capture index

| Stage | Original capture files | Classification |
| --- | --- | --- |
| Before connection | [before](uxp02-phase-l-before.png), [Home hierarchy](uxp02-phase-l-home-ui.xml), [queued Progress hierarchy](uxp02-phase-l-progress-ui.xml), [queued Progress image](uxp02-phase-l-progress.png), [fully loaded restored Home hierarchy](uxp02-phase-l-restored-loaded-ui.xml), [restored Home](uxp02-phase-l-restored-home.png), [baseline Reports hierarchy](uxp02-phase-l-reports-baseline-ui.xml), [restored Progress hierarchy](uxp02-phase-l-restored-progress-ui.xml), [offline baseline](uxp02-phase-l-offline-baseline.png) | Pre-connect baseline and app readiness only. The initial loading artifact is not Home readiness. |
| Early connected-named capture | [Progress hierarchy](uxp02-phase-l-connected-progress-ui.xml), [Progress image](uxp02-phase-l-connected-progress.png) | Captured before the Wi-Fi link settled; still offline and not delivery proof. |
| Received | [delivery hierarchy](uxp02-phase-l-delivery-progress-ui.xml), [Received Progress](uxp02-phase-l-received-progress.png) | Actual native RECEIVED and Online state for the preserved report. |
| Motion | [original video](uxp02-phase-l-received-pulse.mp4), [frame 1](uxp02-phase-l-online-frame01.png), [frame 2](uxp02-phase-l-online-frame02.png), [frame 3](uxp02-phase-l-online-frame03.png), [frame 4](uxp02-phase-l-online-frame04.png), [frame 5](uxp02-phase-l-online-frame05.png) | Bounded pulse samples; no whole-screen or performance claim. |
| Sent and verified | [sent Reports hierarchy](uxp02-phase-l-sent-reports-ui.xml), [verified Progress hierarchy](uxp02-phase-l-verified-progress-ui.xml), [verified Progress](uxp02-phase-l-verified-progress.png), [verified Result hierarchy](uxp02-phase-l-verified-result-ui.xml), [verified Result](uxp02-phase-l-verified-result.png) | One existing report; API readback confirms report 605 VERIFIED. |
| Back and offline recovery | [Back to Home hierarchy](uxp02-phase-l-sent-back-home-ui.xml), [offline reopened Progress hierarchy](uxp02-phase-l-offline-reopened-progress-ui.xml), [offline reopened Progress](uxp02-phase-l-offline-reopened-progress.png), [final offline Reports hierarchy](uxp02-phase-l-offline-final-reports-ui.xml), [final offline Home hierarchy](uxp02-phase-l-offline-final-home-ui.xml) | Local navigation and offline restoration. Progress does not show cached VERIFIED. |

The separate browser check used a 499×902 viewport and ended at Home after checking empty Progress and Reports. Its web queue count 0 is separate from the native queue; it is not online-delivery evidence.
