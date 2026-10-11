# UXP-02 Phase G/H native progress-motion evidence

All files indexed below are exact, unmodified copies from `C:\Users\Papa\AppData\Local\Temp\resqcity-uxp02-20261004-back-polish`. No reference image or unrelated file was copied. Independent read-only SHA-256 comparison found all `36/36` source/copy pairs present and matching; zero missing files and zero mismatches. The complete copy hashes are recorded below. No screenshot/video was cropped, resized, normalized, or masked. Expo Go's developer Tools gear remains visible and is not part of the app.

## Environment and limits

Captures are from the existing API 36 Pixel 9 AVD running Expo Go at physical `1080x2424`, density `420`, font scale `1.0`; this is not a physical phone or standalone APK. The old Sep 28 synthetic `PENDING` report (queue count 1, `retryCount` 4) remained throughout; Wi-Fi/data readback was `0/0`. No new SOS, Retry, queue clear, API/Oracle write, permission/clock change, or APK install occurred.

Phase G parent measurement: ring frame `892 px` (`339.81 dp`) square, centered at `(540,767)`, with an approximately `129 dp` core aligned within it. `geometry-progress-scrolled.png` follows a `94 px` (`~35.8 dp`) scroll and reveals the full utility actions. At rest, New report's lower edge is clipped about `10 px`, although its visible touch target remains at least `48 dp`; this is not proof all utility actions are fully visible without scrolling.

On the H-B cold reopen, parent reached Home then Progress. Progress showed `Report progress`, factual support/rows, `Saved locally`, `Offline`, `Automatic on reconnection`, and `Previous retries 4`. Return Home and reopening Progress worked; an existing Reports row opened the saved queued Result. These are native observations for the existing offline record, not online-delivery evidence. `pulse-startup` is only a splash diagnostic; `pulse-background` is the Android launcher after intentional Home-key backgrounding, not an app screen.

Parent's six-frame bounded annulus sample reported mean blue values `30.7415`, `34.9684`, `32.7515`, `32.3204`, `33.8882`, `31.1825` across `16,224` sample points. Comparing frame 2–6 with frame 1, sampled cloud (`1,716 px`), header (`2,242 px`), and status/support/rows (`40,098 px`) regions each had zero differing pixels per frame. This demonstrates change in the sampled halo and stability in those bounded content regions only; it is not all-pixel, performance, or full accessibility proof. The original H.264 video is `1080x2424`, 38 decoded frames, actual duration `5.760789 s`; the capture command's limit was 8 seconds.

The raw stock `uiautomator dump` failed with `ERROR: could not get idle state.` during animation; the app was not slowed or paused. The custom legacy helper was later built and produced inspected hierarchy files. Its first run missed runtime `android.test.RepetitiveTest`; another reported OK but had no file at the assumed location. The parent added `/system/framework/android.test.base.jar` to the runtime classpath and corrected for the actual `/data/local/tmp/local/tmp/<basename>` output path. The parent created only the previously absent `/data/local/tmp/local/tmp` scratch directory. Verified pulled XML sizes: Progress native/resumed/reopened `26,510` bytes each; saved Result `26,511` bytes. Runner `OK`/exit alone is not proof; the exact file and readback were checked. The runner took about 11 seconds despite the per-test idle wait of zero.

Seven visible named enabled controls on each of `pulse-progress-native`, `pulse-progress-resumed`, `pulse-progress-reopened`, and `pulse-saved-result` measured at least `48 dp`, excluding Expo Tools. This is a bounded target-size observation, not a TalkBack/accessibility pass. Native online delivery, SENT/readback/error/fallback, OS reduced-motion preference behavior, Android blur/resume behavior, physical-phone, and final owner reference acceptance remain open. Canonical `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION`, owner visual acceptance remains `FAILED_ACCEPTANCE`/open; no full native, reference parity, `DEMO_READY`, or release claim is made.

## Artifact index and SHA-256 audit

| Original file | Description | SHA-256 (source = copy) |
| --- | --- | --- |
| [geometry-home.png](geometry-home.png) | Phase G Home geometry | `1F035BF36F0DC4459FE751FC7F0ACBAC17448FE34294F020EA9D7FF79B49FB62` |
| [geometry-home-ui.xml](geometry-home-ui.xml) | Phase G Home hierarchy | `35797E9FC54F3EE35C21FADBEB3134FB5C7AC9390DF5F6ED768B47A7879094A5` |
| [geometry-progress.png](geometry-progress.png) | Phase G Progress at rest | `32F79BD203E1EC903155E6E240915463C51E6DE31CC5FB9FC4B7A926178A9A0C` |
| [geometry-progress-ui.xml](geometry-progress-ui.xml) | Phase G Progress hierarchy | `1464D52D7B6B1C45799851A67432E0F4EB0A30657324B4CFCE6B9E540A697A1D` |
| [geometry-progress-scrolled.png](geometry-progress-scrolled.png) | Phase G Progress after small scroll | `77A3CACD7A645664D1392DF824E31216B1288501FB8AADB92FC888E7197C672E` |
| [geometry-progress-scrolled-ui.xml](geometry-progress-scrolled-ui.xml) | Scrolled hierarchy | `5E197D10494BDBB49AF905C4F630068EE4FBA049923A96FF74B986D132D917BF` |
| [geometry-final-home.png](geometry-final-home.png) | Phase G final Home | `9C44624C239FF53D588A85C6F162B19A976B0FF4BB54A28DCE7AC39FC3E323F9` |
| [geometry-final-home-ui.xml](geometry-final-home-ui.xml) | Phase G final Home hierarchy | `35797E9FC54F3EE35C21FADBEB3134FB5C7AC9390DF5F6ED768B47A7879094A5` |
| [pulse-startup.png](pulse-startup.png) | Splash diagnostic; not app readiness | `7F195B114CC4EF9D818DB3BA1D5285662CD1AEDB60D3A5D48ED3D43B922D5F3D` |
| [pulse-startup-ui.xml](pulse-startup-ui.xml) | Splash diagnostic hierarchy | `FC72218F21076C4F2458B3D6A22CD7AAD09A16185A93463AC8B4F5A4541B65E2` |
| [pulse-home.png](pulse-home.png) | Home during Phase H native check | `4560BB9212199086555689147A07670BCD300669A79882FC9CA21B0B03C8993A` |
| [pulse-home-ui.xml](pulse-home-ui.xml) | Home hierarchy | `35797E9FC54F3EE35C21FADBEB3134FB5C7AC9390DF5F6ED768B47A7879094A5` |
| [pulse-progress-native.png](pulse-progress-native.png) | Existing offline PENDING Progress | `747CF48426F7672099A4A786C5E94D6D42D99AB7E023DC4A197AD6CEC8A98A81` |
| [pulse-progress-native-ui.xml](pulse-progress-native-ui.xml) | Progress hierarchy, verified readback | `A2C60DC9E3EB7CEB3F325103481D7E2FCA28D08DFE954B5ACAB1C07E7AC28185` |
| [pulse-background.png](pulse-background.png) | Android launcher after Home key; diagnostic | `F832233B16917518C7BB4714AFEA8C79F8DAE8782E9C5CE390C10B4536DB86BB` |
| [pulse-background-ui.xml](pulse-background-ui.xml) | Launcher diagnostic hierarchy | `02B4330E86F16A11367802707E5A273A169A8DEF170E82196890F9E422F914AD` |
| [pulse-progress-resumed.png](pulse-progress-resumed.png) | Progress after returning from background | `864D863CB8C5A9739A9EBC49DC2911D1E8064A83C5AC67DEFB936D9E49B67FC1` |
| [pulse-progress-resumed-ui.xml](pulse-progress-resumed-ui.xml) | Resumed Progress hierarchy, verified readback | `1F027955BC508EF2207CCDA29214E62C91AC7742C8CB15D4B3F3916600C551A9` |
| [pulse-home-returned.png](pulse-home-returned.png) | Home after Return Home | `08FA6278BE68F300994C20087EF09E3EF68661791F6D86721E4458E14C3713C3` |
| [pulse-home-returned-ui.xml](pulse-home-returned-ui.xml) | Home-after-return hierarchy | `35797E9FC54F3EE35C21FADBEB3134FB5C7AC9390DF5F6ED768B47A7879094A5` |
| [pulse-progress-reopened.png](pulse-progress-reopened.png) | Progress reopened from Home | `3EEB1ECD12BA996D6B7CC1308231BE6FCC06752F0001080C8AD8AD7B61A66DC7` |
| [pulse-progress-reopened-ui.xml](pulse-progress-reopened-ui.xml) | Reopened Progress hierarchy, verified readback | `2FC65F13613627B7EC8C7B7E97369DEAD94C51B3522B6270975DB603B3B0E18B` |
| [pulse-reports.png](pulse-reports.png) | Existing Saved Reports | `F4631D7BCE9C61925FB019BCDC1D01B64676D77D7F02433FC2AEF99D23FBBA88` |
| [pulse-reports-ui.xml](pulse-reports-ui.xml) | Reports hierarchy | `91185BAFF69D3D31DF84A013D2766C51C1B7653B3F3DC03AFB84BD432062FDE8` |
| [pulse-saved-result.png](pulse-saved-result.png) | Existing queued Result; not sent | `DB044CC9984795FF1D52FE7F28C034CF6485C142C466788B531D781ED2F3C47D` |
| [pulse-saved-result-ui.xml](pulse-saved-result-ui.xml) | Queued Result hierarchy, verified readback | `95E5D2938DCED60DAC6292714D290F30BCE821392EB4CE2D511F028C34467C0B` |
| [pulse-final-home.png](pulse-final-home.png) | Final Home | `A69A8A0496E7754F41D8A3CBF9009C3DBA076F8B775984FB83EB327DAB126676` |
| [pulse-final-home-ui.xml](pulse-final-home-ui.xml) | Final Home hierarchy | `35797E9FC54F3EE35C21FADBEB3134FB5C7AC9390DF5F6ED768B47A7879094A5` |
| [pulse-progress-live.png](pulse-progress-live.png) | Raw live Progress screencap | `6481756B48B3AF457A480B992453A8E0B28E7C78688F7250BCEA69282E209A11` |
| [pulse-frame1.png](pulse-frame1.png) | Original motion sample frame 1 | `1B0AD43490E1D789F168CBBF6057A0498C122F46551D7249FAF1CC551AE64D8F` |
| [pulse-frame2.png](pulse-frame2.png) | Original motion sample frame 2 | `0D65294DFFFE5C06DBD786973AC5EABE1A69651F7B55EF77A88F2CA71C6C7138` |
| [pulse-frame3.png](pulse-frame3.png) | Original motion sample frame 3 | `F4276F22B98568BE9DF386576E08EE828AD41AA3151E16B3D314812B7588894D` |
| [pulse-frame4.png](pulse-frame4.png) | Original motion sample frame 4 | `3A542E646482BD73C21E55E9B53355DF9F53A71F2120E04993050DCE8E12838D` |
| [pulse-frame5.png](pulse-frame5.png) | Original motion sample frame 5 | `F3C36B61740F8FAA3B1ADA567624CA5B2CA2C1B6D4808988C002498E65A1A69C` |
| [pulse-frame6.png](pulse-frame6.png) | Original motion sample frame 6 | `EC81A4A84619FFD48EB90CF7578883AEF28F883603876A560A9D7E47F0AF337A` |
| [pulse-progress-motion.mp4](pulse-progress-motion.mp4) | Original native motion video; 5.760789 s actual duration | `929CCE166AD474E30A7CB2BF77FAF39431028051F780C1DDC5BA271AA39927BD` |

## Decision trail

See [`decisions.tsv`](decisions.tsv) for the concise Phase G/H verification decisions and their evidence.
