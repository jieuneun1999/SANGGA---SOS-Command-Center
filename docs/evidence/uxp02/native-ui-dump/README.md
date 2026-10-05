# UXP-02 native UI hierarchy dump helper

This is a narrow, read-only verification helper for capturing the currently foreground Expo Go accessibility hierarchy while a nonessential Transmission halo is animating. It disables only UIAutomator's idle-wait timeout for this test, so it does not pause, slow, or otherwise alter app motion, reduced-motion preference, OS settings, app state, data, or permissions. The test performs no taps, waits, retries, network operations, or settings changes. Its sole output argument is a basename matching `uxp02-[a-z0-9-]+-ui\.xml`; it also requires foreground package `host.exp.exponent` before dumping.

## Installed toolchain

The host has JDK 25 at `C:\Program Files\Java\jdk-25` and Android SDK at `C:\Users\Papa\AppData\Local\Android\Sdk`. API 36 platform files are under `platforms\android-36`: `android.jar`, `uiautomator.jar`, and `optional\android.test.base.jar`. The optional test-base JAR supplies the legacy JUnit base (`junit.framework.TestCase` is not in `android.jar`). The installed D8 entry point is `build-tools\36.0.0\d8.bat`. The helper uses the installed legacy `com.android.uiautomator` APIs, including `Configurator`, `UiAutomatorTestCase`, and `UiDevice`.

## Parent-owned build and capture

Parent built the helper with JDK 25 `javac --release 8`, API 36 `android.jar`, `uiautomator.jar`, and `optional\android.test.base.jar`, then used D8 36.0.0 and packaged `classes.dex` only. Build commands exited `0`; legacy/deprecated-source warnings were retained. No APK was installed.

Two initial runner attempts were not accepted. The first lacked runtime `android.test.RepetitiveTest`; its runner's `OK(1 test)`/ADB exit `0` was misleading. Adding `/system/framework/android.test.base.jar` to the UIAutomator runtime classpath fixed that dependency. A subsequent runner said `OK` but produced no XML at the assumed path. Inspection established that `/system/bin/uiautomator` redirects `ANDROID_DATA` to `/data/local/tmp`, while legacy `dumpWindowHierarchy` appends `local/tmp`; the actual output path is therefore `/data/local/tmp/local/tmp/<allowlisted-basename>`. The parent confirmed that exact scratch directory was absent, then created only `/data/local/tmp/local/tmp`.

The successful invocation loaded both `/system/framework/android.test.base.jar` and the exact helper JAR `/data/local/tmp/uxp02-ui-dump-20261004.jar` on the runner's runtime classpath, used class `resqcity.verification.ResQCityUiDump`, and passed a whitelisted basename such as `uxp02-pulse-progress-native-ui.xml`. The helper returned successfully and the expected file was then verified, pulled, and inspected. The native capture took about 11 seconds despite the per-test idle timeout of zero; do not characterize the overall runner as zero-duration or free of implicit waits. For future runs, require both the runtime dependency and the observed nested output path; the runner's printed result/exit code alone does not prove an XML was written.

Verified readbacks included `pulse-progress-native-ui.xml`, `pulse-progress-resumed-ui.xml`, and `pulse-progress-reopened-ui.xml` at 26,510 bytes each, plus `pulse-saved-result-ui.xml` at 26,511 bytes. The readbacks contained the expected visible labels and bounds. This is hierarchy evidence for those states only, not a full accessibility or native-motion acceptance result.

The helper does not produce screenshots. Any separately captured native screenshots or video remain original and unmodified; no normalization, cropping, or other image edits are part of this verification path. This helper grants no authority for unrelated device mutations or operations.
