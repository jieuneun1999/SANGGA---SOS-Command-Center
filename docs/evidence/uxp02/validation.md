# UXP-02 validation evidence

Validation date: 2026-09-24

## Scope and visual review

UXP-02 changes presentation only. Near-black surfaces dominate, with faint navy structure, restrained blue utility accents, and semantic status colors. The interface uses existing API snapshots and locally persisted queue records. It adds no API, database, authentication, or queue-domain behavior. It adds no ETA or arrival claim.

- Sol reviewed the unmasked Command Center at 1920×1080 on `http://localhost:3001`. The map spans the central panel against the dark background.
- Sol reviewed Resources at 1680×945 after the table correction. Its three-column team table shows team identity, state and activity counts, and base coordinates. The [1680px Resources baseline](../../../apps/command-center/e2e/__screenshots__/live-operations-1680/secondary-workspaces.spec.ts/resources.png) records the reviewed layout.
- Sol refreshed the mobile web preview at `http://localhost:8081`.
- Sol exercised the native app in Expo Go on an Android API 36 emulator. A synthetic report remained queued when the app returned to Progress after navigating away. The API and Oracle were stopped during submission. The synthetic queue fixture was removed after the check.

Native captures:

- [Home](resqcity-native-current.png)
- [Queued report after submission](resqcity-native-progress-submit.png)
- [Queued report after returning to Progress](resqcity-native-progress-return.png)

## Validation results

- Mobile: `pnpm --filter @resqcity/mobile test` passed 30 tests. Typecheck, lint, Android export, and web export passed.
- Command Center: `pnpm --filter @resqcity/command-center test` passed 106 tests. Typecheck, lint, and build passed. `test:visual` passed 11 tests with 24 viewport-scoped skips. `test:e2e` passed 60 tests with 80 viewport-scoped skips.
- API: `pnpm --filter @resqcity/api test:e2e` passed 50 tests.
- Serialized unit suites passed with 159 API tests, 106 Command Center tests, and 30 mobile tests. Root typecheck, lint, and build passed.
- The initial parallel root `pnpm test` run had two API timeout failures. The isolated API run and serialized rerun passed.
- Read-only Oracle health, Spatial, and Vector GET checks returned `ok`.

## Limits

The final UXP-02 pass did not rerun the M8 live write harness or SQL contracts. Earlier UXP-01 evidence recorded 10/10 live harness checks and passing contracts 005, 006, and 007. Those results are historical, not UXP-02 rerun results.

No physical phone, TalkBack, large-text, or native device-offline acceptance is claimed. The emulator check used a synthetic local queue record while the API and Oracle were stopped. No real dispatch arrival or ETA was tested or shown.
