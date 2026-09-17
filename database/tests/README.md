# M6–M8 database gates

`007_m8_atomic_dispatch_contract.sql` verifies the installed Oracle package,
lock-order, and idempotency schema contract. It is a database-side contract
check; it does not replace the credential-gated live HTTP/concurrency gate.

After version 3 is applied, run the real API gate described in
[`apps/api/test/live/README.md`](../../apps/api/test/live/README.md) with
`pnpm.cmd --dir apps/api test:oracle:m8`. That suite owns its exact synthetic
fixture lifecycle and must not be added to the ordinary unit/e2e commands.
