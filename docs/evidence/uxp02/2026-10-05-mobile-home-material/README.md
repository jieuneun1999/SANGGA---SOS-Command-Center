# Phase I Home material and spacing evidence

This folder contains 31 exact Android evidence files named for the 2026-10-05 UXP-02 Phase I checkpoint. Luna copied each file byte-for-byte from `C:\Users\Papa\AppData\Local\Temp\resqcity-uxp02-20261005-home-material`. Sol independently verified all 31 source, copy, and index hashes. [decisions.tsv](decisions.tsv) records each file's role and limit.

## Checkpoint result

The Home source changes passed parent typecheck, lint, 56 mobile tests across 9 files, Android and web exports, normal and pressed text contrast, and `git diff --check`. Android export completed 727 modules. Web export completed 407 modules in 7,169 ms. Normal and pressed contrast measured 4.614:1.

The parent viewed [final-app-native.png](final-app-native.png), a fresh native Expo Go capture of the final Home artwork at 1080x2424. It shows the near-black navy canvas, the final red SOS rim, glint, and rings, darker GPS, Network, and Queue cards, GPS unavailable, Network Offline, and Queue 1. [final-app-ui.xml](final-app-ui.xml) is the successful native hierarchy dump and pull. It is 28,756 bytes. The hierarchy names actionable Home controls; its 126 px targets are 48 dp, and the SOS control is 578 px, about 220 dp.

The final capture confirms this bounded Home render and the final SOS asset. It does not close overall mobile or owner reference acceptance.

## Matched-view comparison

The comparison uses the first phone in the corrected Sep 21 reference as the Home style and composition reference. It records visible direction and supported product differences. It does not claim pixel parity.

| Aspect | Sep 21 reference | Current native app | Decision |
| --- | --- | --- | --- |
| Header | Quiet Home header | Removed the Home-only bottom divider while retaining the 64 dp header and 29 dp wordmark | Phase I alignment; visible in the pre-repair `loaded-native.png` and final Home |
| Vertical rhythm | More breathing room above the status card and SOS action | Raised Home top padding from 4 dp to 12 dp and added 16 dp above the status section | Phase I alignment; visible in both Home captures |
| Status card | Calm elevated surface | Removed the inset wash and retained the existing elevated canvas and quiet border | Phase I alignment; darker card treatment is visible in final Home |
| SOS label | Smaller centered label and hint | Changed label type from 56/62 to 50/58 and hint from 14/18 to 12/16; weight and accessible action remain | Phase I alignment; visible in final Home |
| SOS material | Warm red face, narrow rim, readable restrained rings | Focused repair added a warm continuous rim, upper-face glint, lower red bevel, and stronger ring alpha | Parent confirmed the final material in `final-app-native.png` |
| Device and status values | Battery, 4G, and address are shown | App shows GPS unavailable, Network Offline, and Queue 1 | Preserve actual app values; do not add unsupported battery, 4G, or address values |
| Navigation | Reference navigation treatment | App keeps its three existing destinations: SOS, Progress, and Reports | Keep the real three destinations |
| System chrome | Reference uses non-Android chrome | Native Android status and navigation chrome remain visible | Platform difference; retain Android chrome |

## Capture classifications

`initial-native.png` records the first software-GPU cold boot, when Android System UI stopped responding before usable Home evidence. The boot took about 281,636 ms.

`reopened-native.png` records the splash after one wait and reopen. `loaded-native.png` is the first actual Home capture and predates the final SOS artwork repair. It showed the spacing and typography direction, a matte face, and faint rings.

`home-final-native.png` records the launcher after the second AVD launch. Its hierarchy did not show the app, so the foreground guard correctly failed. `home-confirmed-native.png` records a later fresh-art launch that remained on splash. Both are diagnostics.

`final-app-native.png` is the fresh final-art Home capture. `final-app-ui.xml` is its successful UI hierarchy dump and pull. These two files supersede the earlier splash and launcher diagnostics for final-art Home rendering.

## Native user-flow evidence

The parent viewed each new screen PNG. Home → Category → Medical Details → Review completed without sending a report. Android Back returned from Review to Details, Details to Category, and Category to Home; the hierarchy readbacks are `back-details-ui.xml`, `back-category-ui.xml`, and `back-home-ui.xml`.

The parent also exercised Home → Progress → Reports → the existing Sep 28 PENDING row → the same cloud Result → Return Home → Progress again. The captures are [Progress](progress-native.png), [Reports](reports-native.png), and [Result](result-native.png). The `return-home-ui.xml`, `left-home-ui.xml`, and `reopened-progress-ui.xml` readbacks record the return path. The existing queue count stayed at 1 with retry count 4. Offline remained visible. No report was sent or retried. No device setting, permission, API, database, or queue state changed.

The API 36 AVD uses physical size 1080x2424, density 420, and font scale 1.0. The earlier stock UIAutomator attempt stalled; the later helper produced and read back the current hierarchy XML. No device wipe or setting change occurred. Wi-Fi and data remained disabled. No API, database, or queue write occurred.
The first cold boot used the ephemeral `-gpu swiftshader` launch argument. The later run used the same existing AVD with the ephemeral `-gpu host` launch argument. The AVD requested 2048 MiB of memory and two cores, used no snapshots, and had no wipe or persistent configuration changes. These launch variants do not establish a root cause or a performance improvement. The visible Expo Go Tools gear is developer chrome, not product UI.

The direct-node Metro process is active on port 8081 with `CI=1` and reloads disabled. The local root/status check returned HTTP 200 and ResQCity HTML. The web page requires a manual refresh. A served HTML response does not establish a fresh rendered web review.

## Progress motion sample

`progress-motion.mp4` was captured with a six-second command limit. Parent readback reported H.264 at 1080x2424, 90 decoded frames, and an actual duration of 5.091189 seconds. FFmpeg extracted five full-resolution PNG frames at 1 frame per second without resizing, cropping, or masking.

For each PNG, the parent sampled a bounded annulus centered at (540, 767), with radii 190–240 px and 3 px sample spacing. Each frame used 7,460 samples. Mean blue values were 30.9918, 29.1070, 27.3598, 29.6105, and 29.5576 for frames 1–5. This measures bounded halo variation. It does not establish whole-screen invariance, performance, accessibility, or online native behavior.

## Acceptance status

Overall owner visual acceptance remains `FAILED_ACCEPTANCE`/open. The Home, Category, Medical Details, Review, Back, and existing PENDING Result flows are confirmed within this bounded native path. Native online delivery, SENT/readback/fallback, full TalkBack, physical-phone use, and full owner reference acceptance remain open. Command Center remains deferred until mobile acceptance. Do not claim full native acceptance, full reference parity, `DEMO_READY`, cross-app acceptance, or release readiness.

The Phase I implementation used one focused material repair, attempt 1 of 6. Current routing is Sol GPT-6.1 as orchestrator and validator plus one serial GPT-6 Luna max writer. The initial Home writer used the built-in `luna_implementation` role fixed to GPT-5.6 Luna max by parent mistake; the saved goal's exact GPT-6 Luna max setting was found later. Sol independently validated the implementation. This routing correction applies to future packets and is not model-vote acceptance.
