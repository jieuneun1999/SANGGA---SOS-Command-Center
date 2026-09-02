# ResQCity mobile shell

Milestone 0 is a small managed Expo + TypeScript shell for checking the local
mobile environment. It displays a readiness status and its current scope.

This shell does not submit SOS requests, connect to dispatch, read Oracle data,
or connect any emergency workflow. It requests no runtime permissions and has
no backend URL, remote asset, credential, or secret.

## Local commands

Run these from the repository root:

```bash
pnpm install
pnpm --filter @resqcity/mobile start
pnpm --filter @resqcity/mobile android
pnpm --filter @resqcity/mobile lint
pnpm --filter @resqcity/mobile test
pnpm --filter @resqcity/mobile typecheck
pnpm --filter @resqcity/mobile export:android
pnpm --filter @resqcity/mobile exec expo config --json
```

`export:android` performs a noninteractive Android JavaScript bundle/export
check and writes generated output to the ignored `apps/mobile/dist/` path. The
managed workflow intentionally does not include generated `android/` or `ios/`
directories. Running on an Android emulator or device is a later validation
step.
