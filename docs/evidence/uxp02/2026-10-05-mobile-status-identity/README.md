# Phase M mobile status identity evidence

This packet contains 16 unchanged native PNG and UIAutomator XML captures copied from `C:\Users\Papa\AppData\Local\Temp\resqcity-uxp02-20261005-phase-m`. Each source SHA-256 matches its copied file. The [hash table](sha256.tsv) records both values and each file's role.

## Capture conditions and observations

The captures came from the existing API 36 Pixel 9 Expo Go AVD at 1080×2424, density 420, and font scale 1.0. The parent preserved AVD userdata. Wi-Fi and mobile data ended at 0/0.

The final Progress hierarchy showed New report and Return home at 137 px, or 52.19 dp, with 84.95 dp clearance above bottom navigation. The isolated fit checker exited 0. Offline Progress showed Sent to Operations, Offline, Not needed, and Previous retries 4. It did not show cached VERIFIED.

The online status view showed report 605 as VERIFIED, with Received and Verified complete and later steps still awaiting. A scoped read-only API snapshot remained VERIFIED with the original Sep 28 report time and coordinates. The Reports capture shows the existing SOS reference `SOS-5D0E34213C491A38E063020013ACE3BF`.

Android Back from saved status returned Home with one saved report and queue count zero. The offline status image was captured before a read timeout. It does not prove the screen immediately showed an offline error. The fresh post-submission Result root path was not exercised. The browser later loaded Home at 499×902, but browser queue count zero is separate from native state.

## Capture limits

These files document bounded native observations, not a full visual or accessibility pass. They do not establish fresh post-submission Result navigation, offline caching of remote VERIFIED, physical-phone behavior, full TalkBack, reduced-motion behavior, notification-shade recovery, or final owner reference acceptance. Saved Reports still needs closer reference alignment. No new SOS, acknowledgement, retry, or report deletion occurred in Phase M.

The packet excludes Metro exports, Expo Tools menus, loading diagnostics, and misnamed final-Reports captures. It contains only the 16 files listed in `sha256.tsv`, plus this README and the hash table.
