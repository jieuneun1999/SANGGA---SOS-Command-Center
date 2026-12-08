# Physical Android Device Acceptance Checklist

- **Automated check result (2026-12-09)**: `adb devices` reported zero connected hardware devices or emulators.
- **Offline export verification**: Inside `apps/mobile`, `npx expo export --platform web --output-dir dist --clear` (`420` modules, `32` assets, `1.2MB`) and `npx expo export --platform android --output-dir dist --clear` (`781` modules, `32` assets, `2.3MB` HBC bytecode) both exited `0`. An offline export verifies bundling, NOT native APK installation or device-sensor execution.

## Owner-Assisted Physical Device Checks Remaining
1. Connect Android device with USB debugging enabled and verify `adb devices` shows `device`.
2. Ensure SANGGA API (`:4400`) is reachable from the phone over local LAN (`EXPO_PUBLIC_API_BASE_URL=http://<YOUR-HOST-LAN-IP>:4400`) without exposing Oracle/n8n/API beyond your local network.
3. Launch development/Expo build on Android (`Welcome` -> `Home` -> `SOS`).
4. Verify GPS runtime permission prompt and real coordinate lock + accuracy telemetry.
5. Submit a synthetic SOS report and verify `trackingProof` + `trackingToken` are returned and stored in native Expo SQLite (`apps/mobile/src/sos/store.ts`).
6. Disable Wi-Fi/mobile data, submit a second synthetic SOS, confirm durable `PENDING` offline queue state.
7. Force-close the app completely and reopen it; confirm the `PENDING` report reloads from native SQLite.
8. Re-enable local LAN connectivity and trigger queue retry/flush; confirm clean `SENT` transition and single authoritative `serverReference` (no duplicate Oracle rows).
9. Open the saved report status card and advance the report through C01 Command Center (`VERIFIED` -> `DISPATCHED` -> `EN_ROUTE` -> `ON_SCENE` -> Incident `RESOLVED`), confirming Mobile reads back every 6-stage transition cleanly without exposing staff/internal notes.
10. Clean up synthetic mobile test reports afterward via `node scripts/sangga-demo-fixtures.mjs --cleanup`.
