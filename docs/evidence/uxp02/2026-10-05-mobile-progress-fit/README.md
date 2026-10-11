# Phase K mobile Progress fit evidence

This index records the native Progress fit change, its failed and passing hierarchy checks, the current-source Android and web observations, and the limits of each capture. The 44 original PNG, XML, and MP4 files were copied byte-for-byte from the parent’s temporary evidence directory; copy-time source and destination SHA-256 values matched for all 44. The parent’s initial TSV audit stopped at column mapping before hash comparison; after the header correction, Sol’s independent audit matched source, canonical, and TSV hashes 44/44, matched the exact 46-file directory allowlist, and found zero extras or hash mismatches. See [decisions.tsv](decisions.tsv) for each file’s role, limitation, and hash pair.

Canonical `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION`. Owner visual acceptance remains `FAILED_ACCEPTANCE`/open. Phase K attempt 1/6 changed only the `TransmissionRings` maximum from 340 dp to 260 dp. The existing safe-area width clamp, 98 dp core geometry, artwork and fallback, pulse code, accessibility geometry, and data behavior remain unchanged. The corrected Sep 21 reference was read-only and was not copied.

## Native Progress fit

The parent’s pre-K UIAutomator check used 2.625 px per dp. It failed because New report measured 48.38 dp, below the 51.50 dp limit. Return home measured 48 dp, above its 47.50 dp minimum. The Reports navigation began at y=2221 px. Both action bounds were fully above it with at least 8 dp clearance.

| Evidence | New report | Return home | Result and limit |
| --- | --- | --- | --- |
| [before-native.png](before-native.png) and [before-ui.xml](before-ui.xml) | [42,2071][530,2198], 48.38 dp | [551,2071][1038,2197], 48 dp | The pre-K checker exited 1 on New report height. |
| [after-native.png](after-native.png) and [after-ui.xml](after-ui.xml) | Old 340 dp geometry | Old 340 dp geometry | The first Reload still used a stale bundle. Its checker exited 1. These files are diagnostic, not a post-change result. |
| [fresh-progress-native.png](fresh-progress-native.png) and [fresh-progress-ui.xml](fresh-progress-ui.xml) | [42,1861][530,1998], 52.19 dp; 84.95 dp clearance | [551,1861][1038,1987], 48 dp; 89.14 dp clearance | The current-source Progress checker exited 0. The parent reviewed the screenshot and confirmed both action borders were visible at rest. |
| [fresh-result-native.png](fresh-result-native.png) and [fresh-result-ui.xml](fresh-result-ui.xml) | Both named actions passed the checker | Both named actions passed the checker | Existing queued Result only. No Retry was tapped. |

The Reports navigation bounds remained [717,2221][1070,2347]. These checks cover action bounds and clearance only. They do not establish full-screen fit, full accessibility, motion safety, online delivery, or owner acceptance.

The first Reload capture still showed old geometry because Metro file watching was disabled. The parent made no source repair for that stale result. The parent stopped only owned Metro session 86367 with Ctrl+C, then restarted installed Expo offline on port 8081 with cache clear, CI mode, and a 768 MiB heap. Fresh Metro logs reported 854 Android modules in 39,613 ms and 440 web modules in 38,915 ms. Separate installed-Expo exports to temporary directories contained 727 Android modules in 24,155 ms and 407 web modules in 13,173 ms; both exports exited 0. Metro session 32427 remains on port 8081.

The initial browser Runtime.evaluate call timed out while the bundle was building, then later rendered. [loaded-home-ui.xml](loaded-home-ui.xml) is a 4,413-byte loading-spinner diagnostic, not Home or readiness. No app data clear, reset, or force-stop occurred. Wi-Fi and mobile data remained disabled. No URL-security bypass was used.

## Native navigation and record state

On the API 36 Pixel 9 Expo Go AVD at physical 1080x2424, density 420, and font scale 1.0, the parent reviewed Home, Category, Details, Reports, Progress, and the existing Sep 28 PENDING cloud Result. Android Back returned Details to Category to Home and the queued Result to Home. Queue count 1 and retry count 4 remained unchanged. The parent left the app at Home.

The images named [fresh-category-native.png](fresh-category-native.png) and [fresh-category-ui.xml](fresh-category-ui.xml) show Home because the second tap happened too early. They are diagnostics, not Category evidence. [category-native.png](category-native.png) and [category-ui.xml](category-ui.xml) show the actual Category screen. No SOS was sent, Retry was not tapped, and no live API or Oracle write was observed. Network logs were not captured; normal background fetch effects remain possible.

## Control activation and record readback

The parent tapped New report at (285,1930). The existing `resetReport` callback clears only the volatile draft, readback, and `lastRecord`, then returns Home. It does not navigate to Category. The file [new-report-category-ui.xml](new-report-category-ui.xml) is a misnamed Home hierarchy. The earlier expectation of Category was a verifier mistake, not an app defect.

The parent reopened Progress. [reopened-progress-ui.xml](reopened-progress-ui.xml) shows Saved locally, Offline, and Previous retries 4 for the same existing record. Queue count 1 and retry count 4 were unchanged. The parent then tapped Return home at (795,1924). [return-home-ui.xml](return-home-ui.xml) confirms Home with Saved reports 1 and the SOS button. [button-progress-ui.xml](button-progress-ui.xml) records the current Progress controls and the successful fit check. No queue item was deleted; no SOS, Retry, or deliberate networking action occurred, and no live API or Oracle write was observed. Network logs were not captured, and normal background fetch effects remain possible.

## Scoped browser checks

The parent reused the existing in-app browser tab at `http://localhost:8081`; no new tab, `goto`, or URL-security bypass was used. At 360x800, the parent followed Home to Category to Details to Review without Send. The 250-character Review note remained readable. Send bounds were y=617..673, 56 px high. Edit bounds were y=689..741, 52 px high. Details Continue was 56 px high at y=660..716.

At 390x844, the long Review Send and Edit actions were 56 px and 52 px high at y=597..653 and y=669..721. These long Review and 360 px captures predate the Phase K cap edit; Phase K did not change those screens. Across the checked browser states, document width equaled viewport width.

After the restart, current-source 390x844 captures show Home, empty Progress, and empty Reports. Browser queue count 0 is separate from the preserved native queue count 1. The volatile Review note was not stored or submitted. The browser ended at Home and the viewport override was reset. These results close only the listed viewport checks, not all web states, online delivery, or native behavior.

## Progress motion sample

The original H.264 clip is 1080x2424 with 84 decoded frames and 5.105578 seconds actual duration; it was captured with a 6-second command limit. Five full-resolution frames were extracted at 1 fps without crop, resize, or mask. The parent viewed frames 1 and 3.

The annulus sample used center (540,662), radii 145–195 px, stride 3, and 5,920 points. The five mean blue values were 29.610135135135135, 27.72381756756757, 32.51706081081081, 28.159966216216215, and 28.127195945945946.

FFmpeg raw-RGB comparisons used frame 1 against frames 2–5. The cloud box at (482,610) measured 116x111 px: 526 of 12,876 pixels differed, with maximum channel delta 4 and mean absolute delta 0.0331106969. The header box at (300,163) measured 480x90 px: 647 of 43,200 pixels differed, with maximum delta 3 and mean 0.0123533951. The status and rows box at (50,1080) measured 980x590 px: 5,818 of 578,200 pixels differed, with maximum delta 4 and mean 0.00852646143. Frames 2–5 reported the same differences against frame 1. Encoding noise is a possible explanation, not a proven cause.

These bounded samples show halo variation and small pixel differences. They do not prove whole-screen stability, performance, accessibility, background behavior, or online delivery. The first pixel-analysis command failed because PIL was unavailable. The parent installed nothing and used FFmpeg raw-RGB decoding with Node instead.

## Source, checks, and remaining limits

The parent reversed only the cap change in memory and reproduced the pre-K `App.tsx` SHA-256 `F2C11698A362F06D4D88FDC589F66CDAF483EDAF75E7C4D88D7C8219A1B873E5`. The current source SHA-256 is `16B1D4C617B77921E1663F7CEC3B75A99A86240B3D952083CE00C51C0BE14669`. The Home asset SHA-256 remains `03A81E3B6151283E43DF89CBA9C1F4782CFC258AC4770934CB63F3097AC9C12C`; the transmission asset remains `04B98ABB0982CEB6219E958190F7D8AC9035ED9F98FCEA030F2A0DB2418494A2`.

Parent typecheck, full lint, Vitest (56 tests across 9 files, started 05:38:05 Asia/Manila and ran 4.66 seconds), contrast (4.614:1 normal and pressed), checker syntax, and `git diff --check` all exited 0. The separate export logs contained `NO_COLOR`/`FORCE_COLOR` warnings; manifest-asset, shadow, and pointer-event warnings were seen in session/runtime logs. This is not a clean-console result.

The corrected Sep 21 reference remained read-only. The product keeps truthful GPS, offline, and queue states, existing categories, three native tabs, and the existing Review path. The slice adds no mock GPS, battery state, map, responder, or ETA. Reports is not pictured in the reference, so no Reports pixel-match claim is made. Overall acceptance remains `FAILED_ACCEPTANCE`/open.

Still open: native online `SENT`, `RECEIVED`, `VERIFIED`, error, and fallback paths; the submission guard; Back from SENT and status Result; OS reduced-motion and notification-shade behavior; full TalkBack; physical-phone use; and final owner reference acceptance. The current packet forbids network/device-setting and queue/API/Oracle mutations. Reconnecting the emulator could auto-deliver the existing Sep 28 synthetic PENDING record and change local queue/backend records; Sol has not done so. Connected native SENT/status verification requires separate exact owner authorization. Keep Command Center and Docker deferred until the mobile pass. Defer SQL Developer until UXP-02 is finished. No full-native, parity, `DEMO_READY`, or release claim is made.
