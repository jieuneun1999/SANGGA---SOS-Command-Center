# Phase J mobile Details and Review evidence

This folder contains 36 exact evidence files copied byte-for-byte from `C:\Users\Papa\AppData\Local\Temp\resqcity-uxp02-20261005-native-input-lifecycle`. The files were not edited, cropped, or normalized. [decisions.tsv](decisions.tsv) records each file's role, limitation, and matching source and destination SHA-256 values.

The captures come from the existing API 36 Pixel 9 Expo Go AVD. Its physical screen size is 1080x2424, density is 420, and font scale is 1.0. Wi-Fi and mobile data remained disabled. No physical phone was used. No database, API, queue, permission, or device setting changed.

## Source and deterministic checks

The parent independently reversed the Phase J source transformations in memory. The first inverse audit missed the former `reviewRowText` gap of 2 and did not reproduce the pre-Phase-J hash. After correcting the verifier, the reconstructed file matched `1933EB85B55D40111D6AA645A608F37C89FA5EE8A755199D27BB4065BD2DEC03` exactly. No `App.tsx` repair was needed. Current `App.tsx` SHA-256 is `F2C11698A362F06D4D88FDC589F66CDAF483EDAF75E7C4D88D7C8219A1B873E5`.

The parent's serial typecheck, full lint, Vitest run, contrast check, and `git diff --check` all exited `0`. Vitest passed 56 tests in 9 files and took 4.07 seconds, starting at 03:08:46 Asia/Manila. Normal and pressed emergency-primary contrast measured 4.614:1. The Android export bundled 727 modules in 18,688 ms. The web export bundled 407 modules in 9,490 ms. Both exports exited `0`. They do not establish native or owner visual acceptance. `NO_COLOR`/`FORCE_COLOR`, manifest asset, and existing shadow/pointer warnings remain. The console is not reported as clean.

## Current-source screen review

The parent used the already-running Expo Go Tools screen to select the ordinary Reload action and load the current source. The app returned Home after the reload. That reload cleared the volatile 250-character draft. The new Home capture still shows Queue 1. No app data reset or URL navigation occurred.

The Details capture shows the 14/20 field labels, an unboxed location glyph, 8 dp corners, and the 56 dp Continue action. Demo coordinates and the unavailable-media copy remain truthful. The Review capture shows the 20/26 title, compact label/value rows, a 56 dp Send action, and an approximately 52 dp Edit action. Review remains a real workflow screen. The reference does not show a matching Review screen, and the existing Send and Edit actions remain in place.

The long-input hierarchy shows the 250/250 character limit after a 276-character input attempt. Continue occupies `[53,1881][1028,2028]`. The long Review capture shows the full 250-character value without a line clamp. Its bounds are `[440,1114][995,1591]`; Send is `[53,1659][1028,1806]`; Edit is `[53,1848][1028,1985]`. The parent viewed the current-source Details, Review, and long Review captures. No report was sent.

The final Reports capture shows the existing Sep 28 PENDING item; Retry and Return home are fully visible. Named controls have visible bounds of at least 48 dp, a bounded observation rather than a global accessibility result. The final Progress capture shows `Saved locally`, `Offline`, and `Previous retries 4`; the lower edge of New report is clipped at rest and needs a small scroll to show its full border. The final Home hierarchy confirms Queue 1 after draft cleanup and before opening Reports and Progress. Home and Category were unchanged by Phase J.

The Sep 21 reference's third phone supports the compact Details fields, quiet location glyph, and straighter corners. The fourth phone supports the dark palette and cloud artwork direction. The app keeps truthful online/offline and saved-state copy instead of hardcoding `QUEUED OFFLINE`. Reports do not appear in the reference, so this evidence records visual consistency rather than a pixel match. Android system chrome and Expo Go Tools are platform and developer UI, not product UI.

## Capture limits and remaining checks

The initial Details capture shows Continue behind the native keyboard. Android Back and the valid scroll-and-dismiss sequence expose Continue. `keyboard-scroll-native.png` is a text-selection diagnostic, not evidence that the ScrollView cannot recover. No `KeyboardAvoidingView` or input fix was made. The 27-character draft reached Review in `review-draft-native.png`.

`reports-native.png` is misnamed. It shows Category after a too-fast Back sequence and is diagnostic only. `background-diagnostic.png` was captured immediately after the Home key and does not prove the app backgrounded. `background-confirmed-diagnostic.png` shows the NexusLauncher confirmed in the foreground. The `progress-resumed` captures show the actual offline Progress screen after returning to warm Expo Go.

`progress-resumed.mp4` predates the Phase J source. It is H.264 at 1080x2424 with 90 decoded frames and an actual duration of 4.916533 seconds from a six-second command limit. Five full-resolution frames were extracted at 1 fps without crop, resize, or mask. Parent viewed frames 1, 3, and 5. The bounded annulus sample used center `(540,767)`, radii 190 to 240 px, a 3 px stride, and 7,460 sample points. Mean blue values for frames 1 to 5 were 27.49597855227882, 30.131099195710455, 29.26367292225201, 27.390214477211796, and 29.704691689008044. These values show bounded halo variation only. They do not prove pause under background, whole-screen stability, performance, online delivery, or accessibility.

The parent stopped only the old Metro process it owned with Ctrl+C, then started offline direct-Node Metro on port 8081 with `CI=1` and a 768 MiB heap. The current native bundle completed with 854 modules in 14,829 ms. A combined HTTP, cold-force-stop, reverse, and intent command was rejected by tool policy. The parent did not retry it. The parent used the already-running Expo Go Tools Reload action instead, without stopping the process, resetting data, or navigating to a new URL. Metro session 86367 and the existing AVD remain running.

The HTTP 200 and ResQCity HTML check happened before the Metro restart. It is not fresh web-render evidence. `open_in_codex` returned `queued`, which is not proof that a visible browser tab opened. A fresh web refresh and review at the current source remain unverified. Back behavior from SENT and status Result, the submission guard, reduced-motion behavior, notification-shade blur, full TalkBack, physical-phone use, and final reference acceptance also remain open. Overall owner visual acceptance remains `FAILED_ACCEPTANCE`/open. Keep Command Center and Docker deferred until the mobile pass, and defer SQL Developer until UXP-02 is finished. No `DEMO_READY` or release claim is made.
