# SANGGA Command authentication review

2026-10-27. Local, uncommitted implementation on `codex/uxp02-2-command-center-blackened`, based on `ac1a3f829616b6c6f802ba054214f4766c1c7900`. Existing C01/C02 and Mobile work is preserved. Canonical lifecycle remains `M6_M8_ACTIVE_WIP_VALIDATION`.

The functional login, responsive composition and introduction are implemented for review. **Exact brand fidelity remains open:** no standalone approved V3 logo existed in this worktree. The owner was asked for its local path. The current SVG is an explicitly documented local reconstruction, not the original artwork or an exact 1:1 claim. Final visual/brand acceptance is pending.

## Actual browser evidence

All listed images are captures of real Next.js/React rendering in installed Edge using isolated synthetic API fixtures. None is a generated product mockup or a physical-device capture. Fields are empty in curated visuals. The owner reference is not pasted behind the UI.

| Evidence | File |
|---|---|
| Previous actual compact login | [Before, 1920 × 1080](./before-1920x1080.png) |
| Settled composition | [1920 × 1080](./settled-1920x1080.png), [1680 × 945](./settled-1680x945.png), [1440 × 900](./settled-1440x900.png) |
| Narrow arrangement | [390 × 844](./settled-390x844.png), [scrolled form/action](./narrow-form.png) |
| Centered identity | [Intro centered](./intro-centered.png) |
| Identity moving into position | [Mid-transition](./intro-moving.png) |
| Settled animation endpoint | [Intro final](./intro-final.png) |
| Recorded normal playback | [Local WebM recording](./intro-recording.webm) |
| Layout, contrast audit and browser errors | [Layout/accessibility receipt](./layout-accessibility.json) |
| Measured logo bounds and lifecycle | [Motion receipt](./motion.json) |
| Authentication test scope | [Authentication receipt](./authentication.json) |
| Background/source isolation | [Dashboard isolation](./dashboard-isolation.json) |
| Screenshot comparisons | [Regression receipt](./screenshot-regression.json) |
| Source hashes and exact check outcomes | [Verification manifest](./verification.json) |

Centered/midway images sample the actual browser Web Animations timeline at controlled times. The WebM records ordinary playback without frame sampling or synthesized motion; it includes entering from the public Overview. It is not an FPS benchmark. Early static inspection captures that did not wait for image decode remain in ignored `tmp/uxp22/login-static-inspection`, outside this curated set.

## Reference comparison and implementation

The final supplied login screenshot controls the two-column proportions, large left identity, English operational statement, divider, right form panel, fields, action and access note. The final owner refinements intentionally replace the reference's feature-icon row with exactly **Kasangga sa oras ng saklolo.** (`lang="fil"`). No feature badges/icons, social login, recovery links, registration, extra marketing copy or new authentication capabilities are introduced.

The compact incumbent modal becomes a full-viewport presentation of the same `OperatorLoginDialog` in the existing shared shell. It opens through existing Operator access / protected-workspace actions, closes with the existing close behavior or Escape, and returns to public read-only workspaces. No `/login` route or forced authentication is added. Close remains explicitly available even during the intro.

The login-specific module owns its near-black foundation, three static navy atmospheric layers, panel, borders, inputs and blue button. Global tokens, authenticated workspace CSS, MapLibre styling and C01-C07 backgrounds were not changed for this task. The 26-file prior C02 source receipt matches 25 files exactly; the sole expected exception is the E2E fixture's optional initial-session setting. All product files in that receipt match. The prior C02 1920 screenshot is byte-identical to the current capture. Smaller captures are not byte-identical and are not claimed pixel-regression passes; their geometry, behavior and actual renders were inspected. Historical older C01 golden-image failure remains open and was not rebased or relabeled passed.

The brand uses one local SVG image element throughout. A single bounding-rectangle read derives translation from the current viewport center to the actual final logo bounds. Web Animations reveal it for 400 ms, hold for 200 ms and move for 600 ms, with copy/panel reveals overlapping; the complete sequence ends at approximately 1430 ms. Only transform/opacity animate. No new animation dependency, runtime blur, frame-by-frame layout reads, particles, glow loop or persistent movement is added. Animations are cancelled after settling, leaving the same static layout. The final-frame and independently captured settled PNGs are byte-identical.

The first unauthenticated desktop sign-in may play the intro. A shell-owned ref prevents repeats within the mounted session; a noncredential sessionStorage receipt also survives reload where storage is available. Reopening, route navigation and shell rerenders do not intentionally restart it. Authenticated users skip it. Storage failure does not block login or same-shell replay prevention. Enter/Tab skip to the form, pointer interaction bypasses, Escape closes, and resize/preference changes settle immediately. Reduced motion and widths at or below 900 px bypass spatial choreography entirely.

The form is inert during the introduction and receives focus only when ready; surrounding shell siblings are inert while open. Tab wraps, Escape and focus restoration are retained, body scrolling is restored on close, labels/autocomplete/required fields remain real HTML controls, and errors remain announced. The show/hide control resets when the dialog closes. Existing provider/client submission, sanitized errors, session storage and sign-out remain unchanged.

## Verification and provenance

Supported application checks and actual results are recorded in `verification.json` with logs. Baseline and current units pass 111 tests across 19 files. A combined pre-correction browser run passed 20 checks with five configured-project skips; final focused verification covers the corrected login, all four C02 checks and strict C01 geometry. Skips are not passes. The final login accessibility scan has zero Axe violations and no exclusions inside the dialog; this is not full manual accessibility certification.

Authentication tests exercise empty fields, masked/revealed password, 401, 403, held submission, Enter submission, success, protected navigation, session reload, sign-out and reopen. Requests go to intercepted local fixture routes. No real credentials were read or used, no live operator login was newly claimed, and no SOS/Oracle/operational writes occurred. `operations-provider.tsx`, `operations-client.ts`, API/database, dependency manifests and lockfile are unchanged by this task.

The initial auth assertion matched both the form alert and Next's route announcer; narrowing to the dialog fixes that harness defect. React lint subsequently required the mutable prop ref to use a `Ref` suffix; the implementation follows that rule without disabling lint. The first video attempt timed out waiting for the complete page load; the retry waits for DOM readiness and actual UI/animation state instead, with no timeout inflation. Source changes after the first visual pass are one focused correction batch plus this concrete lint repair, not repeated aesthetic exploration.

Pstack Feature was adapted under the canonical Manual/Craft one-owner and no-Git boundaries. Impeccable Animate, Operate, Craft Floor and Polish informed extraction, motion and rendered review. Review is owner-run self-review, not an independent reviewer panel. Model the Domain shaped the intro/settled presentation lifecycle; Prove It Works shaped browser state checks and source/screenshot readback. The existing ExecPlan records complete instruction loading and adaptations.

## Changed files for this task

- `apps/command-center/components/operator-login-dialog.tsx`: scoped composition, functional form, focus/keyboard and interruptible intro.
- `apps/command-center/components/operator-login.module.css`: login-only atmosphere, responsive layout and interaction states.
- `apps/command-center/public/brand/sangga-command.svg` and `SOURCE.md`: local reconstructed lockup and explicit provenance limitation.
- `apps/command-center/e2e/sangga-login.spec.ts`: real-browser layout/motion/accessibility/authentication checks.
- `apps/command-center/e2e/fixtures.ts`: optional null initial session for exercising actual session persistence; previous callers retain their default fixture session and write protections.
- Existing `state.md`, `implementation/UXP-02 implementation.md` and this evidence directory: bounded progress, receipts and owner-review limitations.

Other dirty C01/C02 files predate this task and are not presented as new login changes. Nothing is staged, committed, pushed, merged or deployed.

## Owner review and remaining limitations

- [ ] Supply/confirm the original approved SANGGA V3 horizontal Command artwork. Replace the disclosed reconstruction before claiming exact brand fidelity.
- [ ] Approve final logo/typography/background fidelity and normal motion playback in the live browser.
- [ ] Approve desktop and narrow composition, including deliberate vertical scrolling on small screens.
- [ ] Confirm the final functional login with an authorized real operator when desired; current UI tests use isolated fixtures.

System Segoe UI typography and a hand-authored logo differ from the reference's original artwork/finish. The dark gradients reproduce its broad atmosphere, not its exact raster texture. Narrow screens prioritize form access and vertical scrolling over fitting a desktop brand composition into one phone-height viewport. No FPS guarantee, broader manual screen-reader/zoom certification, production release, authenticated-workspace redesign or Citizen login work is claimed. Dashboard acceptance, M6-M8 reconciliation and other previously documented operational limitations are unchanged.

Preview remains at `http://127.0.0.1:3100/overview`. Reload, then select **Operator access**. In an already authenticated context, sign out first if you want to enter login. A fresh private tab/session plays the desktop intro once; reopening in the same session settles immediately. Do not clear all browser storage merely to replay it.
