> **ARCHIVED UXP-02 execution/visual-reference packet — 2026-10-26 navigation notice.** This file preserves historical narrow edit instructions, hashes, experiments and evidence. **Do not execute its old task prompts, apply its old palette, or infer current owner visual acceptance from them.** The now-approved successor direction is [Blackened Navy v1](./ResQCity_Blackened_Navy_Visual_Direction_v1.md); navigation/content follow [Frozen Screens](./ResQCity_Frozen_Screen_Structure_v1.md) and [CSV](./ResQCity_Frozen_Screen_Map_v1.csv). New implementation planning is [UXP-02.1 handoff](./ResQCity_UXP02_1_Resume_Handoff.md). Existing M6–M8 state and known Q4 keyboard failure remain open.

---

## Current checkpoint pause (2026-10-05)

UXP-02 is paused for external WIP review. This notice supersedes the continuation and execution instructions preserved below; the older packets and receipts remain historical context, not current work authorization. The Q4 Android keyboard experiment failed because Continue remained partially obscured with the keyboard open after scrolling; its source change remains local and outside the checkpoint candidate. OWNER VISUAL ACCEPTANCE HAS NOT PASSED. No UXP-03, M9 promotion, main merge, or release is authorized. Current work is limited to completing the checkpoint review and incorporating Sol's fresh validation results.

# UXP-02 mobile reference continuation

## Current Oct 4 continuation contract

The owner answered the pending Android Back question on Oct 4: "just do what you need to do ... follow my implementation setup and continue." Sol treats this contextual reply as authorization for a narrow Android Back adapter that reuses the existing AppHeader Back destinations. It does not authorize new navigation destinations, a screen-state framework, SOS behavior, or broader product changes. This contract supersedes the Oct 3 unanswered-owner decision and the completed checkpoint-only scope below. Prior receipts remain historical and unchanged.

Canonical `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION`; owner visual acceptance remains `FAILED_ACCEPTANCE`/open. This is the existing STANDARD, mobile-only UXP-02 continuation. Current routing for this checkpoint is owner-selected Sol GPT-6.1 as orchestrator and validator plus one serial GPT-6 Luna max writer; the repair budget remains six attempts. The initial Phase I Home writer used the built-in `luna_implementation` role, fixed to GPT-5.6 Luna max, by parent mistake before the saved goal's exact GPT-6 Luna max setting was found. Sol independently inspected and validated the actual implementation. This corrects routing for future packets and is not model-vote acceptance. Earlier Sol receipts remain historical observations, not routing policy.

### Phase Q: Category cards and Details controls (2026-10-05)

This is a bounded STANDARD, mobile-only presentation slice at attempt 1/6, with a six-attempt repair ceiling. The baseline `apps/mobile/App.tsx` SHA-256 is `68CF90BCC01BA6C5B5092607FB6EDAF83F08FDFB6A5AEEAD869D7D5B6B53B248`. Preserve the dirty checkout, canonical `STATUS` `M6_M8_ACTIVE_WIP_VALIDATION`, and owner visual acceptance `FAILED_ACCEPTANCE`/open. Sol owns design, integration, source-diff review, native/browser checks, and final acceptance; this phase has one serial writer.

Only this Phase Q section and `apps/mobile/App.tsx` are writable. Parent previews show the first native category tiles at 318 by 477 px and the others at 310 by 477 px; the corresponding web-frame cards measure 121 by 170 px and 118 by 170 px. The Sep 21 reference has taller, even cards and larger icons relative to each card. In Details, the people counter currently lacks a surrounding panel and the character count appears above the message field instead of at its lower right.

Make only these presentation changes:

1. In `CategoryScreen`, change the category icon size from 44 to 52. Set `categoryCard.minHeight` to 136, `categoryCardTop.minHeight` to 52, and `categoryGrid.gap` to 10. Keep the minimum-height behavior, scrolling, text scaling, labels, selected indicators, taxonomy, keys, API mappings, and functions unchanged.
2. Restyle `counterRow` with `minHeight: RC_TOUCH.min`, `alignSelf: 'flex-start'`, row direction, `width: '50%'`, `minWidth: 160`, `paddingHorizontal` and `paddingVertical` of `RC_SPACING.xxs`, `justifyContent: 'space-between'`, `gap: 0`, `borderRadius: RC_RADII.small`, `borderWidth: 1`, `borderColor: COLORS.line`, and `backgroundColor: COLORS.surface`. Change only `detailsCounterButton.borderColor` from `COLORS.border` to `COLORS.line`. Preserve both 48 dp counter controls, their disabled states, values, callbacks, and accessibility semantics.
3. Move the existing `{message.length}/250` text from `labelLine` into a `messageCount` view after the existing `TextInput`. Wrap the input and count view in `messageField`; set `messageCount` to `pointerEvents="none"` and position it absolutely at `right: RC_SPACING.sm` and `bottom: RC_SPACING.xs`. Give `messageField` relative positioning and add only `paddingBottom: 28` to `messageInput`. Preserve the count text and every input prop, value, callback, label, hint, maximum length, multiline setting, line count, style, and vertical alignment.

Do not change copy or logic; any other screen, icon, style, component, theme token, asset, test, dependency, API, auth, Oracle or data behavior; or Git state. Do not run a server, browser, emulator, export, network action, or submit, retry, acknowledge, or delete a report. Do not access credentials or fetch or install anything.

Run these checks serially with task-local `NODE_OPTIONS=--max-old-space-size=768`, stopping at the first failure: `pnpm --filter @resqcity/mobile typecheck`; `pnpm --filter @resqcity/mobile lint`; `pnpm --filter @resqcity/mobile exec vitest run --maxWorkers=1`; `node docs/evidence/uxp02/check-mobile-action-contrast.cjs`; `git diff --check`. Record only source and deterministic-check results here. Sol owns the visual confirmation and final judgment. This phase does not establish native or browser appearance, reference parity, or acceptance.

#### Attempt 2 extension (2026-10-05)

Parent browser review at 499×902 in the existing 390×844 frame found that the absolute character-count label overlaps the last visible line of a 250-character message. Padding below the input text does not contain the label. Preserve the Attempt 1 category and counter changes. Change only the three message-panel styles in `App.tsx`:

- Keep `messageField.position: 'relative'` and add the small radius, 1 dp line border, and surface fill.
- Replace the absolute `messageCount` positioning with `alignItems: 'flex-end'`, `paddingHorizontal: RC_SPACING.sm`, and `paddingBottom: RC_SPACING.xs`. Keep the existing noninteractive wrapper and count text. The count now follows the input instead of overlaying it.
- Remove `messageInput.paddingBottom: 28`. Set its `borderWidth` to `0`, remove its border color, and set its background to transparent. Keep its existing padding, minimum height, type, and all other values.

Do not change JSX, input props, count text, copy, logic, or any other source value. Keep the six-attempt ceiling and the Phase Q exclusions. Run the same five deterministic checks in the contract above, serially with the specified 768 MiB Node heap, and stop at the first failure. This extension does not authorize runtime, browser, emulator, or export actions; Sol owns the follow-up long-text, native, and browser review.

#### Source and deterministic-check receipt (attempt 1/6; 2026-10-05)

`App.tsx` now uses 52 dp category icons, 136 dp minimum-height category cards with 52 dp icon rows and a 10 dp grid gap. The Details people counter now has the specified bordered surface. The existing character count sits at the message field's lower right with input space reserved beneath the text. Input behavior, count text, category mappings, other screens, and product logic were not changed. The current `apps/mobile/App.tsx` SHA-256 is `F76918722AB68DA58EC700602EC4595539F2A1C8000133315428180E70846C72`.

- `pnpm --filter @resqcity/mobile typecheck` exited `0`.
- `pnpm --filter @resqcity/mobile lint` exited `0`.
- `pnpm --filter @resqcity/mobile exec vitest run --maxWorkers=1` exited `0`: 9 files and 61 tests passed.
- `node docs/evidence/uxp02/check-mobile-action-contrast.cjs` exited `0`: normal and pressed emergency-primary contrast measured `4.614:1`.
- `git diff --check` exited `0`.

Each command used task-local `NODE_OPTIONS=--max-old-space-size=768`. The writer did not run a runtime, browser, emulator, or export. Sol owns native and browser confirmation. Owner visual acceptance remains `FAILED_ACCEPTANCE`/open; this receipt does not establish reference parity or final acceptance.

#### Source and deterministic-check receipt (attempt 2/6; 2026-10-05)

Starting from the Attempt 1 `App.tsx` SHA-256 `F76918722AB68DA58EC700602EC4595539F2A1C8000133315428180E70846C72`, this attempt changed only the three authorized message styles. `messageField` now owns the border and surface fill; `messageCount` uses a normal footer layout below the input; `messageInput` is borderless and transparent without the extra bottom padding. The count wrapper, count text, input JSX and behavior, Category cards, and people counter remain unchanged. The current `apps/mobile/App.tsx` SHA-256 is `D3CF0757EE8826755AC0ABDF06CE90293F408709629612B8FB0296E4D6F15AA7`.

- `pnpm --filter @resqcity/mobile typecheck` exited `0`.
- `pnpm --filter @resqcity/mobile lint` exited `0`.
- `pnpm --filter @resqcity/mobile exec vitest run --maxWorkers=1` exited `0`: 9 files and 61 tests passed.
- `node docs/evidence/uxp02/check-mobile-action-contrast.cjs` exited `0`: normal and pressed emergency-primary contrast measured `4.614:1`.
- `git diff --check` exited `0`.

Each command used task-local `NODE_OPTIONS=--max-old-space-size=768`. The writer did not run a runtime, browser, emulator, or export. Sol owns the long-text, native, and browser review. Owner visual acceptance remains `FAILED_ACCEPTANCE`/open; this receipt does not establish reference parity or final acceptance.

#### Attempt 3 extension (2026-10-05)

The Attempt 2 baseline `apps/mobile/App.tsx` SHA-256 is `D3CF0757EE8826755AC0ABDF06CE90293F408709629612B8FB0296E4D6F15AA7`. Parent Q2 checks showed that native input retained the 250-character limit, the count stayed below the field, Review and Back retained the text, and navigation returned to Home with one saved report and queue zero while offline. The browser also placed the count below the field, but its textarea still used the light platform scrollbar.

This attempt changes only the web scrollbar presentation. Add `type TextStyle` to the existing `react-native` import and define `webMessageInputStyle: TextStyle & React.CSSProperties` after `COLORS`, with `colorScheme: 'dark'`, `scrollbarColor: `${COLORS.line} ${COLORS.surface}``, and `scrollbarWidth: 'thin'`. Change only the Details `TextInput` style binding to `[styles.messageInput, Platform.OS === 'web' && webMessageInputStyle]`. Keep the platform guard so native uses only `styles.messageInput`.

Do not add casts, `any`, DOM or injected CSS, dependencies, global styles, or scrollbar hiding. Preserve focus behavior, all input props and behavior, the count, and every other screen and style. Run the same five deterministic checks in the contract above, serially with task-local `NODE_OPTIONS=--max-old-space-size=768`, and stop at the first failure. Do not run runtime, browser, emulator, export, network, API, or Oracle actions. Sol owns rendered confirmation; the repair does not establish visual acceptance. Canonical `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION`, and owner acceptance remains `FAILED_ACCEPTANCE`/open.

#### Source and deterministic-check receipt (attempt 3/6; 2026-10-05)

Starting from the Attempt 2 `App.tsx` SHA-256 `D3CF0757EE8826755AC0ABDF06CE90293F408709629612B8FB0296E4D6F15AA7`, this attempt added the `TextStyle` type import, the typed `webMessageInputStyle` constant, and the web-only `TextInput` style binding. `Platform.OS === 'web'` guards the CSS properties; native continues to receive `styles.messageInput` without the web style. The current `apps/mobile/App.tsx` SHA-256 is `7CEE9BB22F33D7C7A5C6C77E016171C813CA22DD8BA683D49A2D082FC6C4B196`.

- `pnpm --filter @resqcity/mobile typecheck` exited `0`.
- `pnpm --filter @resqcity/mobile lint` exited `0`.
- `pnpm --filter @resqcity/mobile exec vitest run --maxWorkers=1` exited `0`: 9 files and 61 tests passed.
- `node docs/evidence/uxp02/check-mobile-action-contrast.cjs` exited `0`: normal and pressed emergency-primary contrast measured `4.614:1`.
- `git diff --check` exited `0`.

Each command used task-local `NODE_OPTIONS=--max-old-space-size=768`. The writer did not run a runtime, browser, emulator, or export. Sol owns rendered confirmation. Owner visual acceptance remains `FAILED_ACCEPTANCE`/open; no native, browser, or reference pass is claimed.

#### Attempt 4 extension (2026-10-05)

The Attempt 3 `apps/mobile/App.tsx` SHA-256 is `7CEE9BB22F33D7C7A5C6C77E016171C813CA22DD8BA683D49A2D082FC6C4B196`. Parent native evidence shows that the keyboard partly covers the character count and hides Continue. The UI hierarchy reports full bounds, but the parent excluded the unsuccessful initial Continue tap from navigation proof. After Android Back dismissed the keyboard, Continue opened Review and Back returned through Details and Category to Home.

Change only the existing `DetailsScreen` `KeyboardAvoidingView` `behavior` expression to `Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined`. Keep the component style, all props, offsets, scroll behavior, input and button properties, callbacks, navigation, copy, logic, and every other platform value unchanged. Preserve the Attempt 1–3 source changes.

Do not edit another source or documentation section, test, asset, theme value, dependency, state or evidence file. Do not run a runtime, browser, emulator, export, network, API, or Oracle action. Run the same five deterministic checks above, serially with task-local `NODE_OPTIONS=--max-old-space-size=768`, and stop at the first failure. Sol owns Android keyboard, scrolling, Continue and Back confirmation. This attempt does not establish visual acceptance; canonical `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION` and owner acceptance remains `FAILED_ACCEPTANCE`/open.

### Phase P: Retry control count and compact web frame (2026-10-05)

This is a bounded STANDARD mobile UI bug and preview-fidelity correction at attempt 1/6. The baseline `apps/mobile/App.tsx` SHA-256 is `6A6B1E3D194BC44630CCB0F0701CD5B7DCC74BC7E1A8DB38CA13A30416378697`. Preserve the dirty checkout, canonical `STATUS` `M6_M8_ACTIVE_WIP_VALIDATION`, and owner visual acceptance `FAILED_ACCEPTANCE`/open.

Only this Phase P section and `apps/mobile/App.tsx` are writable. Make exactly two expression changes. In `ReportsScreen`, hide Retry all when `retryableCount <= 1` instead of only when the count equals 1. Preserve the existing count derivation, individual Retry controls, callbacks, and submission or transport behavior. Change the existing web `desktopSurface` width threshold from 720 to 480. Keep its `Platform.OS === 'web'` guard and all existing `desktopFrame` and `desktopSurface` styles unchanged. Do not change any other number, JSX, function, style, copy, test, helper, asset, font, token, dependency, or state.

The parent has already reproduced the two defects in native and browser captures. Do not create or submit an SOS, tap Retry, acknowledge, or delete a report. Do not run a runtime, browser, emulator, export, network, authentication, credential, API, Oracle, or Git publication action. Run serially and stop at the first failure, with task-local `NODE_OPTIONS=--max-old-space-size=768`: `pnpm --filter @resqcity/mobile typecheck`; `pnpm --filter @resqcity/mobile lint`; `pnpm --filter @resqcity/mobile exec vitest run --maxWorkers=1`; `node docs/evidence/uxp02/check-mobile-action-contrast.cjs`; then `git diff --check`. The parent owns the exact two-expression audit, independent checks and exports, native confirmation that Retry all is absent with one SENT report, saved-count and Back readback, Progress fit, and web frame and empty Reports checks. This source work cannot establish final reference acceptance. Keep `STATUS` and `FAILED_ACCEPTANCE`/open unchanged, defer Command Center until mobile acceptance, and defer SQL Developer until UXP-02 is finished.

#### Source and deterministic receipt (attempt 1/6; 2026-10-05)

The Reports bulk Retry condition now hides Retry all for zero or one retryable record. The web `desktopSurface` breakpoint is now 480 px, still guarded by `Platform.OS === 'web'`. `apps/mobile/App.tsx` SHA-256 is `68CF90BCC01BA6C5B5092607FB6EDAF83F08FDFB6A5AEEAD869D7D5B6B53B248`.

Typecheck and full mobile lint exited `0`. Vitest passed 61 tests across 9 files. Normal and pressed emergency-primary contrast measured 4.614:1, and `git diff --check` exited `0`. No runtime or export was run. Parent-owned native and web checks remain pending. Owner visual acceptance remains `FAILED_ACCEPTANCE`/open.

#### Documentation and capture checkpoint contract (2026-10-05)

This documentation-only checkpoint keeps `apps/mobile/App.tsx` at SHA-256 `68CF90BCC01BA6C5B5092607FB6EDAF83F08FDFB6A5AEEAD869D7D5B6B53B248`. Only the Phase P documentation here, the current `state.md` `NEXT_ACTION` and new N–P checkpoint, a new latest section in `docs/evidence/uxp02/validation.md`, and `docs/evidence/uxp02/2026-10-05-mobile-report-and-home-polish/README.md`, `capture-hashes.tsv`, and the 22 named captures are writable. Preserve all historical phase receipts.

Copy the allowlisted PNG, XML, and MP4 files byte-for-byte from `C:\Users\Papa\AppData\Local\Temp\resqcity-uxp02-20261005-phase-n`. Stop if the destination directory exists or any source file is missing. Include no exports, reference images, raw analysis, menus, or initial/transition race captures. Record each source and copied SHA-256 in the TSV. The first 14 files show app SHA `6A6B1E3D194BC44630CCB0F0701CD5B7DCC74BC7E1A8DB38CA13A30416378697`; the last 8 show Phase P app SHA `68CF90BCC01BA6C5B5092607FB6EDAF83F08FDFB6A5AEEAD869D7D5B6B53B248`. This checkpoint records evidence and current parent observations only. Do not run implementation checks, exports, runtime, browser, emulator, network, API, Oracle, or credential actions. Finish with `git diff --check`, confirm the App hash and all 22 source/copy hash pairs, and make no acceptance promotion.

The allowlist is exact:

```text
uxp02-phase-o-final-home.png
uxp02-phase-o-final-home-ui.xml
uxp02-phase-n-final-reports.png
uxp02-phase-n-final-reports-ui.xml
uxp02-phase-n-final-status-settled.png
uxp02-phase-n-final-status-settled-ui.xml
uxp02-phase-n-final-status-lower.png
uxp02-phase-n-final-status-lower-ui.xml
uxp02-phase-n-final-return-home-ui.xml
uxp02-phase-n-final-progress.png
uxp02-phase-n-final-progress-ui.xml
uxp02-phase-n-final-progress.mp4
uxp02-phase-n-final-back-home.png
uxp02-phase-n-final-back-home-ui.xml
uxp02-phase-p-final-reports.png
uxp02-phase-p-final-reports-ui.xml
uxp02-phase-p-reopened-status-ui.xml
uxp02-phase-p-back-from-status-ui.xml
uxp02-phase-p-final-progress.png
uxp02-phase-p-final-progress-ui.xml
uxp02-phase-p-final-back-home.png
uxp02-phase-p-final-back-home-ui.xml
```

#### Parent validation and capture receipt (2026-10-05)

The parent audited the Phase N, O, and P source changes and validated final O and P. Typecheck, full mobile lint, 61 tests across 9 files, normal and pressed contrast at 4.614:1, `git diff --check`, and Android/web exports of 727/407 modules all exited `0`. Current `apps/mobile/App.tsx` SHA-256 remains `68CF90BCC01BA6C5B5092607FB6EDAF83F08FDFB6A5AEEAD869D7D5B6B53B248`.

The 22 allowlisted originals were copied byte-for-byte to the [Phase N–P capture packet](../evidence/uxp02/2026-10-05-mobile-report-and-home-polish/README.md). The source and copied SHA-256 values matched 22/22. The destination contains exactly 22 captures plus its README and hash TSV. The first 14 captures use source `App.tsx` SHA-256 `6A6B1E3D194BC44630CCB0F0701CD5B7DCC74BC7E1A8DB38CA13A30416378697`; the last 8 use the current Phase P hash above.

Native captures confirm that Phase O Home text is visible without clipping and that the final Reports screen no longer shows Retry all for the one SENT record with zero retryable reports. The two-or-more retryable case and individual retry were not exercised. Offline Progress shows Sent to Operations and does not cache remote `VERIFIED`. A read-only API snapshot for report 605 remains `VERIFIED` with its original Sep 28 timestamp and coordinates. The AVD returned to Home with one saved report and queue count zero; Wi-Fi and mobile data ended at 0/0. The parent also reviewed the existing web frame at 499×902 and empty Reports in the separate web store. Browser captures were not retained here. These observations do not close owner visual acceptance.

See [the Phase N–P validation section](../evidence/uxp02/validation.md) for results and open gates. Canonical `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION`; owner visual acceptance remains `FAILED_ACCEPTANCE`/open. Command Center and SQL Developer remain deferred.

### Phase O: Home wordmark and SOS text scale (2026-10-05)

This is a bounded STANDARD, mobile-only presentation slice at attempt 1/6. The baseline `apps/mobile/App.tsx` SHA-256 is `2B2E3F3D44CB5568149F43EE45F998EAC7B250054318CA955DDA55507CDF4A84`. Preserve the dirty checkout, canonical `STATUS` `M6_M8_ACTIVE_WIP_VALIDATION`, and owner visual acceptance `FAILED_ACCEPTANCE`/open.

Only this Phase O section and `apps/mobile/App.tsx` are writable. Change only these four values: `homeHeaderTitle.fontSize` 29 to 38 and `lineHeight` 35 to 46; `sosActionText.fontSize` 50 to 68 and `lineHeight` 58 to 74. Keep weights, letter spacing, other styles, artwork, palette, tokens, copy, JSX, actions, navigation, queue, SQLite, network, transport, API, Oracle, authentication, and functions unchanged. Do not edit assets, fonts, dependencies, tests, helpers, global buttons, or other screens.

Run serially and stop at the first failure, with task-local `NODE_OPTIONS=--max-old-space-size=768`: `pnpm --filter @resqcity/mobile typecheck`; `pnpm --filter @resqcity/mobile lint`; `pnpm --filter @resqcity/mobile exec vitest run --maxWorkers=1`; `node docs/evidence/uxp02/check-mobile-action-contrast.cjs`; then `git diff --check`. Do not run a runtime, browser, emulator, network, export, credential, or Git publication action. Sol owns the four-value source audit, final exports, and fresh Android and web fit checks, including small viewports. This slice does not establish visual acceptance or reference parity. Keep Command Center deferred until mobile acceptance passes and SQL Developer deferred until UXP-02 is finished.

#### Source and deterministic receipt (attempt 1/6; 2026-10-05)

`homeHeaderTitle` now uses 38/46 instead of 29/35, and `sosActionText` uses 68/74 instead of 50/58. `apps/mobile/App.tsx` SHA-256 is `6A6B1E3D194BC44630CCB0F0701CD5B7DCC74BC7E1A8DB38CA13A30416378697`.

Typecheck, full mobile lint, and the full suite passed. Vitest reported 61 tests across 9 files. Normal and pressed emergency-primary contrast measured 4.614:1. `git diff --check` exited `0`. No runtime or export was run. Sol owns the source delta audit and fresh Android and web fit checks. Owner visual acceptance remains `FAILED_ACCEPTANCE`/open.

### Phase N: Saved Reports and lower status metadata polish (2026-10-05)

This is a bounded STANDARD, mobile-only presentation slice at attempt 1/6. The baseline `apps/mobile/App.tsx` SHA-256 is `BE734E240D51BD51ECE09102EFFBB897E0EF980747E57471AC01C7103D04A1EC`. Preserve the dirty checkout, canonical `STATUS` `M6_M8_ACTIVE_WIP_VALIDATION`, and owner visual acceptance `FAILED_ACCEPTANCE`/open. The corrected Sep 21 reference remains read-only; Reports is not shown in it, so do not claim pixel match for Reports. Preserve the existing near-black canvas and faint-blue borders. Use quiet, left-aligned metadata and compact report details without adding a palette, font, token, component, helper, or asset.

Only `apps/mobile/App.tsx` and this Phase N packet section are writable. Keep the change to these exact presentation edits:

- Left-align the Reports intro, title, and support. Keep the title at 20/26, weight 500, and support at 13/18. Remove only the support's 260 px maximum width. Leave the brand header and navigation unchanged.
- In `QueueRow`, show the timestamp first in the existing metadata style. Under the existing SENT-and-reference condition, render the full unmodified server reference in a separate `queueRowReference` text style with subtle color, 12/16 type, weight 400, and `flexShrink: 1`. Preserve support copy, conditions, accessibility text, actions, callbacks, and retry semantics. Set `queueRow` radius to 8, `queueRowSupport` type to 12/16, and `queueRowStatus` minimum height to 20 with 6 px horizontal and 2 px vertical padding. Change no other QueueRow dimensions or handlers.
- Adjust only Result lower metadata styles. Set the reference panel padding to 12, left alignment, and 8 px radius while retaining its existing surface and border. Left-align the reference label, selectable reference, and timestamp. Set the reference to 14/20 at weight 500. Set the result summary padding to 12, gap to 8, and radius to 8. Put its existing heading texts on one row with centered alignment and space between. Set the Report details label to weight 500 without uppercase transformation. Set the category metadata to muted color and weight 500, retaining caption typography. Set read-only `ResultDetail` rows to minimum height 32 and their values to weight 500.

Do not change ResultScreen JSX, text, state, reference derivation, payload, AppHeader, StatusStep, timeline, other screens, navigation, queue, network, SQLite, API, Oracle, credentials, or global button styles. Keep all interactive targets at 48 dp or larger. Do not add tests or helpers. Run serially and stop at the first failed command: with task-local `NODE_OPTIONS=--max-old-space-size=768`, `pnpm --filter @resqcity/mobile typecheck`; `pnpm --filter @resqcity/mobile lint`; `pnpm --filter @resqcity/mobile exec vitest run --maxWorkers=1`; `node docs/evidence/uxp02/check-mobile-action-contrast.cjs`; then `git diff --check`. Do not run runtime, browser, emulator, network, API, auth, export, dependency, Git publication, state, or evidence actions. The parent owns source-diff audit and fresh native review of Reports, saved status, empty web Reports, Back, count, and queue. This slice cannot close owner visual acceptance or claim reference parity or `DEMO_READY`. Keep Command Center deferred until mobile visual acceptance passes and SQL Developer deferred until UXP-02 is finished.

#### Attempt 2 extension: match the Result Return home action

Fresh native inspection showed the outlined New report action at 136 px (52 dp) and the unboxed Return home action at 126 px (48 dp). This extension authorizes only sharing the existing outlined style with the SENT Result Return home action. Rename the existing `transmissionReturnHomeButton` style key to `outlinedReturnHomeButton`, update its `TransmissionScreen` binding, and add the renamed style to the existing SENT `ResultScreen` Return home style array after `styles.textButton` and before the pressed style. Keep every style value, callback, label, accessibility property, and behavior unchanged. This is the only exception to the prior exclusion on Result JSX. Do not make any other source change.

#### Source and deterministic receipt (attempt 1/6; 2026-10-05)

The Reports intro now aligns its title and support at the left. SENT QueueRow metadata shows the timestamp first, then the full server reference in its own text. Queue rows, status labels, and support text use the authorized compact spacing and type. Result lower metadata now uses left alignment, smaller radii and padding, a horizontal summary heading, and lighter metadata weights. No ResultScreen JSX, copy, record data, action, or navigation behavior changed. `apps/mobile/App.tsx` SHA-256 is `CC9746B385831CDB17E41FE60539AB6B9DBB91FD7BC9A3453E9BA9EC3554DDC9`.

Typecheck, full mobile lint, 61 tests across 9 files, contrast at 4.614:1 in normal and pressed states, and `git diff --check` all exited `0`. The worker did not run a runtime, browser, emulator, or export. The parent owns the source audit and fresh native review. This receipt makes no Reports pixel-match, reference-parity, full accessibility, `DEMO_READY`, or final visual-acceptance claim.

#### Attempt 2 source and check receipt (2026-10-05)

The existing outlined style is now named `outlinedReturnHomeButton` and remains unchanged. `TransmissionScreen` still uses the style, and the SENT `ResultScreen` Return home control now reuses it. The only ResultScreen change is that style binding. `apps/mobile/App.tsx` SHA-256 is `2B2E3F3D44CB5568149F43EE45F998EAC7B250054318CA955DDA55507CDF4A84`.

Typecheck, full mobile lint, 61 tests across 9 files, action contrast at 4.614:1 in normal and pressed states, and `git diff --check` exited `0`. The parent owns the fresh native lower-action, Progress fit, Back, count, and queue checks. This source receipt makes no native visual pass or final reference-acceptance claim.

### Phase M: Sent report identity and compact status presentation (2026-10-05)

#### Stage 1 contract — RED only

This is a bounded STANDARD, mobile-only presentation slice with a six-attempt ceiling. The baseline `apps/mobile/App.tsx` SHA-256 is `16B1D4C617B77921E1663F7CEC3B75A99A86240B3D952083CE00C51C0BE14669`. Preserve the dirty checkout and canonical `STATUS` `M6_M8_ACTIVE_WIP_VALIDATION`; owner visual acceptance remains `FAILED_ACCEPTANCE`/open.

Stage 1 may edit only this packet and `apps/mobile/src/status-announcements.test.ts`. Extend the real `getAppHeaderTitle` table to cover `status`, expecting the existing SENT identity `SOS report #587` on both Result and Status; verify server ID precedence, record-reference suffix fallback, observed-reference suffix fallback, and the neutral `SOS report status` when no reference exists. Preserve Progress behavior and existing saving, pending, error, Details, and foreign-readback cases. Do not add rendering snapshots, source-text assertions, or test-only production behavior. Run only the targeted test file to establish RED, then stop. Do not change `apps/mobile/App.tsx` in this stage.

#### Stage 2 scope reserved for explicit parent Green follow-up

Only after an explicit parent Green follow-up may the writer implement the accepted presentation slice in `apps/mobile/App.tsx`: put the existing SENT report identity in AppHeader for both Result and Status, preserving derivation order (server ID, then record `serverReference`, then `observedReport.reference`, with the existing `SOS-` removal and six-character suffix; missing reference displays `SOS report status`). Consolidate the existing semantic status icon/value and unchanged summary into a compact dark row banner; remove the duplicate REPORT STATUS kicker/body heading and the timeline section label. Unbox the timeline with isolated transparent/no-border styles without changing `StatusStep` geometry, labels, readback, or state. Add an isolated outlined, 8 dp radius Return home style in `TransmissionScreen` to match New report, preserving its callback, accessibility, minimum 48 dp target, and non-submission behavior.

No assets, palette, global types, other screens, transport, queue, navigation, API, credentials, or function behavior changes are in scope. After Green, parent-owned validation is: targeted and full mobile tests, typecheck, lint, contrast, Android and web exports; then clear only the owned Metro cache and capture fresh native offline SENT Result/header plus Progress fit, Android Back and saved-count/queue readback, and—only after queue zero and API health—a read-only status refresh for existing report 605. Do not authenticate, acknowledge, or create/send another SOS for that refresh. Restore Wi-Fi and mobile data to 0/0. This packet records no Phase M pass or visual acceptance; retain all open gates and defer Command Center frontend work until mobile visual acceptance passes.

#### Stage 2 source receipt (attempt 1/6)

The parent independently observed the Stage 1 RED run: 6 expected header-identity failures and 22 passing tests. Stage 2 relocates the existing SENT identity derivation to AppHeader for Result and Status, consolidates the existing status icon/value and unchanged summary in a compact row, removes only the duplicate status labels, unboxes the timeline without changing its steps, and gives only the TransmissionScreen Return home control an outlined 8 dp style with a 48 dp minimum. No readback, queue, callback, navigation, or submission behavior was changed. This is a source-only receipt; fresh native review and owner visual acceptance remain with the parent and are not claimed here.

#### Stage 2 fit correction (attempt 2/6)

Fresh native evidence showed New report at 137 px (52.19 dp) and Return home at 126 px (48 dp), an 11 px visual mismatch. The parent authorized changing only `transmissionReturnHomeButton.minHeight` from 48 to 52 dp to align the native control height. The control remains above the 48 dp minimum; labels, callbacks, disabled state, navigation, and other styles are unchanged. Parent-owned native fit recheck remains pending; this is not a visual-acceptance claim.

#### Parent validation and native receipt (attempt 2/6; 2026-10-05)

The parent verified both controls at 137 px (52.19 dp), with 84.95 dp clearance above bottom navigation. The isolated fit checker exited 0. The final targeted run passed 28/28 tests; parent validation passed 61 tests across 9 files, typecheck, full lint, contrast at 4.614:1 in normal and pressed states, Android and web exports (727 and 407 modules), and `git diff --check`. The existing API 36 AVD showed the compact status layout and saved report 605's `VERIFIED` online state; the offline capture preceded a read timeout and is not proof of an immediate error state. Read-only API readback remained scoped to report 605. No new SOS, acknowledgement, retry, or delete occurred. See the [Phase M validation receipt](../evidence/uxp02/validation.md#latest-phase-m-mobile-status-identity-checkpoint-2026-10-05) and [capture packet](../evidence/uxp02/2026-10-05-mobile-status-identity/README.md). Owner visual acceptance remains open; Saved Reports reference review and the listed accessibility gates remain pending.

### Phase L: Guarded connected native delivery verification (2026-10-05)

#### Authority and baseline

This is GUARDED local runtime validation because it uses an operator test account and may update one existing synthetic report. Sol owns all service and device actions, readback, evidence review, and acceptance. No application or backend implementation is authorized. The owner authorized only the operations in this packet. Do not extend them to production, other reports, or public services.

The execution baseline is the canonical checkout `C:\Users\Papa\Desktop\Knowledgebase\Projects\ResQCity`, branch `codex/uxp02-visual-unification`, HEAD `61ab5f59e37ad80db12fd4759ae4a3359b87d33b`, with `apps/mobile/App.tsx` SHA-256 `16B1D4C617B77921E1663F7CEC3B75A99A86240B3D952083CE00C51C0BE14669`. Preserve all dirty work. Canonical `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION`; owner visual acceptance remains `FAILED_ACCEPTANCE`/open.

This Phase L authorization is separate from the historical Phase K receipt. It does not change that receipt. The initial WSL update and service startup attempts are recorded below. At that checkpoint, Sol had not launched the API, logged in to the operator app, acknowledged or reconnected the emulator, sent an SOS, or run a connected-status test. The later connected-delivery receipt below records those subsequent actions. No credential values were printed, persisted, or committed.

#### Exact allowed actions

1. The owner authorized `C:\Windows\System32\wsl.exe --update`. Sol ran that exact command. It exited `0` and reported that the most recent version was already installed.
2. Start Docker Desktop and only the existing local ResQCity Oracle container and API services. Check their existing health and configuration. Do not change service configuration except for the exact process-only key permission below.
3. Sol may generate a random secret of at least 32 bytes as `RESQCITY_JWT_SECRET` only in the environment of the existing local API validation process. Start that existing API and verify readiness before restoring and reconnecting the emulator.
4. Restore the existing emulator `emulator-5554` and read the baseline for the preserved Sep 28 synthetic PENDING SOS record. Keep its queue item and audit record. Do this after API readiness and before reconnecting.
5. Reconnect that existing emulator and allow only this preserved record to send. Use the existing operator test account. Capture native `SENT`, `RECEIVED`, and `VERIFIED` states, and read back only this report through the relevant existing API. Preserve the save-before-send and navigation behavior. Do not create or submit another report.
6. Review the native reference flow and scoped checks. Restore Wi-Fi and mobile data to their prior offline state afterward. Read back the same report and local queue to confirm the record and audit trail remain present.
7. Retain the synthetic test and audit records and the evidence needed for Sol's acceptance judgment.

Use credentials only in process, from existing local configuration or an owner-provided account. Never print, persist, or commit credentials. The exact `wsl.exe --update` command above is the only exception to the global package-update exclusion. It does not authorize other global package updates, WSL or Docker setting changes, configuration or trust edits, or a Windows reboot. Do not reset, reinstall, unregister, delete, or otherwise alter existing WSL distributions. Keep existing distributions and Oracle data. This phase allows no app reset, seed, migration, deletion, schema, account, password, or role change. The sole exception to the authentication and service-configuration exclusion is the owner's explicit authorization for a random 32+ byte `RESQCITY_JWT_SECRET` in the environment of the existing local API validation process. It enables only the existing operator login and the one preserved synthetic SOS test already authorized. Never print, write to disk, or commit the key; discard it when the owned API process stops. No other authentication or service-configuration change is allowed. All architecture or source changes, dependency changes, new containers or databases, other report writes, Git publication, and public/external communication remain prohibited. Do not force-stop the app or broadly terminate processes. Do not start or polish the Command Center frontend. The existing backend and operator API may serve only the mobile status verification above.

#### Initial recovery checkpoint (historical)

`wsl.exe --update` exited `0` and reported that the most recent version was already installed. `wsl --version` exited `0` and reported WSL `3.0.1.0` with kernel `6.18.40.1-1`. Docker Desktop initially failed a WSL-version probe even though the standalone version check passed. The cause is not established. Sol restarted only Docker Desktop with `docker desktop restart --detach`; that command exited `0`. No reset, shutdown, reinstall, Windows reboot, or settings edit occurred. The engine later answered `docker ps -a` with exit `0`.

The existing `resqcity-oracle-26ai` container was `Exited (137)` with `OOMKilled=false`. Sol started only that existing container; `docker start` exited `0`. It retains its existing `/opt/oracle/oradata` volume and localhost listener on port `1521`. A TCP listener check passed. A read-only local SQL*Plus query returned `FREE OPEN ACTIVE`, exit `0`. The first Docker health read was `running/unhealthy`, and a read-only query at that time returned `FREEPDB1 MOUNTED`, exit `0`. Those results are historical. The existing container later completed startup on its own and the current Docker health read is `running/healthy`. A fresh read-only SQL*Plus query returned `FREEPDB1 READ WRITE`, exit `0`. Sol did not execute `ALTER PLUGGABLE DATABASE`, `OPEN`, or `SAVE STATE`, and did not change the PDB's saved state.

The host memory snapshot showed 967 MiB free of 16,322 MiB, `vmmem` at 4,218 MiB, and the existing Oracle container at 1.994 GiB of 4 GiB. Memory pressure may have contributed to instability, but the cause is unknown. Two Docker Desktop start or restart attempts occurred. The six-attempt runtime repair limit is not exhausted; read-only checks do not count as repairs.

The existing emulator `emulator-5554` is no longer visible to `adb`; the reason is unknown and is not evidence of a crash or OOM. Wi-Fi and mobile data were offline before the disconnect. Queue count `1` and retry count `4` are earlier readbacks, not post-disconnect confirmation. Before the device disappeared, the native Progress hierarchy check passed with New report at `52.19 dp`, Return home at `48 dp`, and respective navigation clearances of `84.95 dp` and `89.14 dp`. These are fit results only. The captures remain in `C:\Users\Papa\AppData\Local\Temp\resqcity-uxp02-20261005-connected-test\uxp02-phase-l-progress.png` and `C:\Users\Papa\AppData\Local\Temp\resqcity-uxp02-20261005-connected-test\uxp02-phase-l-progress-ui.xml`; they were not copied or promoted into repository evidence.

Sol started the owned offline Metro session on port `8081` with a 512 MiB heap. Session `1176` reported that it was waiting on `http://localhost:8081`, but the HTTP check timed out. Browser availability is unverified. No preview or Node backend readiness is claimed. `RESQCITY_JWT_SECRET` was absent from Process, User, and Machine environments. `apps/api/src/auth/jwt-token.service.ts` requires at least 32 bytes and returns `503` when the secret is absent. No API process has been launched.

One read-only `RESQCITY_APP` connection test used the existing container `ORACLE_PWD` only in process. It returned `connected=false`, `ORA-01017` (`errorNum` `1017`), and exit `1`. A masked comparison returned `OWNER_PASSWORD_MATCHES_EXISTING_CONTAINER_CREDENTIAL=false`, so that historical failure tested only the container-admin credential, not the owner's Oracle password. No credential values were printed or persisted.

Before the PDB became ready, the owner's authorized connection attempt with their existing Oracle password returned `connected=false` and `timedOut=true` after the explicit 15-second Node client timer. The outer shell exited `0` during cleanup. That timeout is a pre-readiness diagnostic, not an authentication verdict. After the PDB read changed to `READ WRITE`, the parent repeated the exact read-only `RESQCITY_APP` connection test using masked PowerShell input. It returned `connected=true`, `schema=RESQCITY_APP`, and `READ_ONLY_SCHEMA_CONNECTION_EXIT=0`. This confirms that connection at that time, not API or native application readiness. The parent printed or persisted no password value.

Two Node REPL bootstrap attempts failed before any child process started. One reported `process` undefined, and the other did not support the `node:process` import. These are historical bootstrap diagnostics and do not change the later successful read-only connection result.

#### Protected-action decisions at the initial checkpoint (historical)

The owner authorized use of their existing Oracle password for the read-only connection test above. The earlier proposal to run `ALTER PLUGGABLE DATABASE FREEPDB1 OPEN;` was not executed and is no longer needed because the existing PDB now reads `READ WRITE`. Do not run that statement or `SAVE STATE`. No close or rollback is needed for an `OPEN` action that did not occur.

The owner explicitly authorized the request, "Authorize the session-only API key." At this checkpoint, the key had not been generated and the API had not started. The later connected-delivery receipt records the authorized process-only key use. Do not print, write, or commit the key; do not change an account, password, role, or source. Discard the key and its session tokens when the API process owned by this validation stops.

At this checkpoint, the PDB read `READ WRITE`, and the owner-password `RESQCITY_APP` connection succeeded. API readiness remained unverified because the API had not started and the authorized key had not been generated. The connected-delivery receipt below records later API readiness and emulator recovery. Do not reconnect based only on the listener, instance, PDB, or schema connection checks above.

Use up to six ordinary runtime repair attempts. After a repeated failure, gather new evidence and change the hypothesis before another attempt. Do not widen the scope or repeat the same guess.

#### Acceptance and remaining gates

Acceptance requires saved native evidence of the connected pending-to-sent flow and observed statuses, scoped readback of the one existing synthetic report, and confirmation that the queue, save-before-send behavior, navigation, offline restoration, and synthetic audit records remain intact. This does not close final visual reference acceptance. Physical-phone use, full TalkBack, OS reduced-motion, and notification-shade checks remain open unless separately evidenced. Keep Command Center frontend work deferred until mobile visual acceptance passes. Defer SQL Developer until UXP-02 is finished. Do not claim startup success, test success, `DEMO_READY`, or release readiness before observing the relevant evidence.

#### Connected-delivery receipt (2026-10-05)

The parent generated a random 32-byte `RESQCITY_JWT_SECRET` only in the existing API process environment, under the owner's authorization. The key was not printed, saved, or committed. The existing already-compiled API ran as child PID 22176 in owned session 92625. Oracle health was `ok`, and `FREEPDB1` was already open. The existing operator login and `/me` each succeeded twice for username `operator`, role `ADMIN`. No account, password, role, schema, or source changed.

The parent recovered the existing ResQCity API 36 AVD without wiping or resetting its userdata. It reached `boot_completed=1` at 1080×2424, density 420, and font scale 1. Wi-Fi and mobile data were initially both off. Home showed one saved report and one queued item. Reports showed only the Sep 28 Medical Emergency report saved for retry. Progress showed Saved locally, Offline, Automatic on reconnection, and Previous retries 4. The record payload retained coordinates 14.676, 121.0437. The emulator's default location was 39.23725, -123.15003 ±77 m; no location was spoofed or edited.

After the parent enabled Wi-Fi, mobile data stayed off. The first captures named `connected-progress` were made before the link settled and still show the offline baseline; they do not prove delivery. Later native evidence showed the existing report as `RECEIVED` and Online. The Reports hierarchy then showed the same report as sent with server reference `SOS-5D0E34213C491A38E063020013ACE3BF`. A scoped API snapshot selected only report 605, client ID `resqcity-mukqxa6y-rxwm4ssjtz`, status `RECEIVED`, type `MEDICAL`, one person, and original reported time `2026-09-28T04:27:06.586Z`. The acknowledgement used `VERIFYTHISONLY`; the acknowledgement response and a separate API readback both returned `VERIFIED` for the same identifiers. No additional native report was created or submitted; the existing saved report auto-delivered. No independent database assertion about duplicate count or audit-row count is claimed.

Native Back from the verified Result returned Home with one saved report and an empty local queue. The parent restored Wi-Fi and mobile data to 0/0. Reopened Progress showed Sent to Operations, Offline, Not needed, and Previous retries 4. It did not show cached `VERIFIED`; offline verification persistence is not established. Final Reports retained the same SOS, final Home showed one saved report and queue count zero, and a separate API readback still returned `VERIFIED` with the original coordinates and reported time. The existing container record therefore remains the Sep 28 synthetic report; the Oct 5 send time is not a new backend report creation time.

The original Received Progress clip is H.264 at 1080×2424, 94 decoded frames, and 5.238178 seconds, captured with a six-second command limit. Five unedited full-resolution frames were sampled at 1 fps. The measured annulus was centered at (540, 662), radii 145–195 with stride 3, over 5,920 points; mean blue values were 31.5380, 27.2480, 30.7861, 30.7039, and 27.3022. This is bounded halo variation only. It does not establish whole-screen stability, performance, TalkBack, reduced-motion behavior, or notification-shade recovery.

The first Received Progress fit check was chained with an unrelated `rg` call that used the wrong path; the compound command exited 1. The checker itself printed `PASS`. The parent later ran Received and Verified checks separately, and both commands exited 0. Received measured New report at 52.19 dp with an 84.95 dp gap, and Return home at 48 dp with an 89.14 dp gap. Verified measured New report at 52.19 dp with a 103.24 dp gap, and Return home at 48 dp with a 107.43 dp gap. These hierarchy bounds are not a global accessibility pass.

The exact 29 allowlisted original captures were copied byte-for-byte into [the Phase L evidence packet](../evidence/uxp02/2026-10-05-mobile-connected-delivery/README.md). Source and destination SHA-256 values matched 29/29, with no missing, extra, or mismatched files. The packet classifies the early offline captures and limits each result.

Connected send, receipt, verification, scoped API readback, and offline restoration were observed for the single preserved synthetic report. This does not close owner visual acceptance. The submission guard, full physical-phone and TalkBack checks, OS reduced motion, notification-shade behavior, and final reference review remain open. Progress did not retain remote `VERIFIED` while offline. Canonical `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION`; owner visual acceptance remains `FAILED_ACCEPTANCE`/open. Keep the Command Center frontend deferred until mobile visual acceptance passes, and defer SQL Developer until UXP-02 is finished. No full-native, pixel-parity, `DEMO_READY`, or release claim is made.

### Phase K: Native Progress fit probe (2026-10-05)

This is a bounded STANDARD, mobile-only phase with a six-attempt ceiling. Sol owns interpretation, native runtime checks, and acceptance. The serial writer completed checker-only stage 1 and is authorized by the parent's follow-up to make the single stage-2 source change below. The checker reads a real UIAutomator XML file and a pixels-per-dp scale. It matches clickable nodes by exact `content-desc` or `text`, ignores nonclickable duplicate text nodes, and fails on missing or ambiguous matches. It reports pixel and dp bounds for the `New report`, `Return home`, and bottom-navigation `Reports` buttons. It requires at least 51.5 dp visible height for `New report`, at least 47.5 dp for `Return home`, and both actions to sit at least 8 dp above the Reports navigation top. It checks native hierarchy bounds, not source constants or image pixels.

The parent supplied fresh bounds of `[42,2071][530,2198]` for `New report`, `[551,2071][1038,2197]` for `Return home`, and `[717,2221][1070,2347]` for bottom-navigation `Reports`, at 2.625 pixels per dp. The actions measured 48.38 dp and 48 dp high, with both above-navigation gaps meeting 8 dp. The parent ran the checker against fresh `before-ui.xml`; it exited `1` with `New report` below the 51.50 dp minimum. `Return home` met its 47.50 dp minimum. This is a bounded native fit failure, not an owner acceptance result.

Stage 1 added only the checker and this contract. `node --check docs/evidence/uxp02/check-native-progress-fit.cjs` and `git diff --check` exited `0`. The writer did not run the checker on native XML or launch a runtime during stage 1.

#### Stage 2 source receipt (attempt 1/6; 2026-10-05)

After the parent observed the checker failure, the parent authorized changing only the `TransmissionRings` maximum from 340 dp to 260 dp. The source now uses `Math.min(260, availableWidth)`. Its safe-area width clamp, 98 dp core geometry, artwork and fallback, pulse code, styles, labels, copy, `QueueRecord`, `getTransmissionPresentation`, callbacks, lifecycle, accessibility geometry, transport, navigation, and data behavior remain unchanged.

This receipt records only the source edit. The parent owns source checks, exports, and a fresh native Progress capture. No passing runtime result, visual acceptance, reference parity, or global acceptance is claimed.

#### Parent Phase K confirmation (2026-10-05)

The parent reversed only the 260 dp cap in memory and reproduced the pre-K `App.tsx` SHA-256 `F2C11698A362F06D4D88FDC589F66CDAF483EDAF75E7C4D88D7C8219A1B873E5`. The current source SHA-256 is `16B1D4C617B77921E1663F7CEC3B75A99A86240B3D952083CE00C51C0BE14669`. The Home and transmission asset hashes remain unchanged. This was attempt 1/6.

The parent’s fresh pre-K hierarchy check exited 1: New report measured 48.38 dp, below 51.50 dp. Return home measured 48 dp and both actions cleared the Reports navigation by at least 8 dp. The first Reload capture still showed old 340 dp geometry and failed. Metro file watching was disabled, so the parent treated it as a stale-bundle diagnostic and made no second source repair. The parent stopped only owned Metro session 86367 and restarted installed Expo offline on port 8081 with cache clear, CI mode, and a 768 MiB heap. The restarted Metro session 32427 remains on port 8081. A browser Runtime.evaluate call timed out during bundling and later rendered; the 4,413-byte loaded-home hierarchy is a spinner diagnostic, not Home or readiness.

Fresh current-source Progress and existing queued Result checks both exited 0. Progress measured New report at 52.19 dp with 84.95 dp clearance, and Return home at 48 dp with 89.14 dp clearance. The Reports navigation bounds were unchanged. The parent reviewed the native images and confirmed both action borders were visible at rest. Fresh Metro logs reported 854 Android modules in 39,613 ms and 440 web modules in 38,915 ms. Separate installed-Expo exports contained 727 Android and 407 web modules and both exited 0. Parent typecheck, full lint, Vitest (56 tests across 9 files), contrast (4.614:1 normal and pressed), checker syntax, and `git diff --check` also exited 0. Export logs contained `NO_COLOR`/`FORCE_COLOR` warnings; manifest-asset, shadow, and pointer-event warnings were seen in session/runtime logs. See the [Phase K evidence index](../evidence/uxp02/2026-10-05-mobile-progress-fit/README.md).

On the API 36 Pixel 9 Expo Go AVD at 1080x2424, density 420, and font scale 1.0, the parent reviewed Home, Category, Details, Reports, Progress, and the existing Sep 28 PENDING cloud Result. Android Back returned Details to Category to Home and PENDING Result to Home. Queue count 1 and retry count 4 remained unchanged. Wi-Fi and data readback stayed 0/0. No SOS was sent, Retry was not tapped, and no live API or Oracle write was observed. Network logs were not captured; normal background fetch effects remain possible. The parent left the app at Home. The files named fresh-category show Home after a too-early second tap; category-native and category-ui show the actual Category screen.

The parent tapped New report at (285,1930). The existing `resetReport` callback clears only volatile draft/readback/lastRecord state and returns Home. It does not navigate to Category. The file named new-report-category-ui is Home; expecting Category was a verifier mistake. The parent reopened Progress and confirmed Saved locally, Offline, and Previous retries 4 for the same record. Queue count 1 and retry count 4 remained unchanged. Tapping Return home at (795,1924) confirmed Home, Saved reports 1, and the SOS button. No queue item was deleted; no SOS, Retry, or deliberate networking action occurred, and no live API or Oracle write was observed. Network logs were not captured, and normal background fetch effects remain possible. See the [Phase K evidence index](../evidence/uxp02/2026-10-05-mobile-progress-fit/README.md).

The current packet forbids network/device-setting and queue/API/Oracle mutations. Reconnecting the emulator could auto-deliver the existing Sep 28 synthetic PENDING record and change local queue/backend records; Sol has not done so. Connected native SENT/status verification requires separate exact owner authorization.

The existing browser tab at localhost:8081 was used for scoped 360x800 and 390x844 checks. At 360x800, Home, Category, Details, and Review were exercised without Send. The 250-character note remained readable; Send measured 56 px high, Edit 52 px, and Details Continue 56 px. At 390x844, Send and Edit remained 56 and 52 px high. Checked document widths matched viewport widths. After the restart, current-source Home, empty Progress, and empty Reports were captured at 390x844. Web queue count 0 is separate from the preserved native queue count 1. The long Review captures predate the cap edit and do not serve as new Progress evidence.

The original Progress clip was captured with a 6-second command limit. It is H.264 at 1080x2424 with 84 decoded frames and 5.105578 seconds actual duration. Five full-resolution unedited frames were extracted at 1 fps; the parent viewed frames 1 and 3. The annulus sample used center (540,662), radii 145–195, stride 3, and 5,920 points. Mean blue values were 29.610135135135135, 27.72381756756757, 32.51706081081081, 28.159966216216215, and 28.127195945945946. Bounded frame comparisons found small differences in cloud, header, and status regions. Encoding noise is only a possible explanation, not a proven cause. The analysis does not establish whole-screen stability, performance, accessibility, background behavior, or online delivery. The first pixel-analysis command failed because PIL was unavailable; the parent installed nothing and used FFmpeg raw RGB decoding with Node.

The corrected Sep 21 reference was read-only. Phase K changes only the ring-size cap; the app keeps truthful GPS, offline, and queue data, its existing categories, three native tabs, and the existing Review path. No map, responder, ETA, mock GPS, or battery state was added. Reports is not shown in the reference, so this is not a pixel-match claim. Canonical `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION`; owner acceptance remains `FAILED_ACCEPTANCE`/open. Native delivery states, the submission guard, SENT and status Result Back behavior, OS reduced-motion and shade behavior, full TalkBack, physical-phone use, and final owner reference acceptance remain open.

### Phase J: Details and Review presentation convergence (2026-10-05)

This is a bounded STANDARD, mobile-only presentation slice. Sol owns interpretation, runtime, and final acceptance. The serial writer may edit only `apps/mobile/App.tsx` and this continuation packet. The Sep 21 reference is read-only. Parent-provided Android Details and Review captures are the baseline; no keyboard defect fix is included.

The source changes are limited to Review heading/support overrides and compact review rows, shared rectangular action shape and primary-label type, and the listed Details labels, surfaces, and location glyph. Preserve all copy, values, callbacks, loading and disabled behavior, touch targets, factual states, coordinates, and native behavior. Do not change other screen styles, product logic, assets, tests, tokens, runtime/device settings, exports, external systems, or Git state.

Run the prescribed mobile typecheck, App.tsx lint, serial Vitest suite, action-contrast check, and `git diff --check` in order, stopping on failure. This source receipt does not establish native rendering, visual acceptance, reference parity, or `DEMO_READY`; Sol owns fresh native confirmation.

#### Source and deterministic check receipt (attempt 1/6; 2026-10-05)

`ReviewScreen` now uses 20/26, weight 500 title type and 13/18 metadata support text capped at 260 dp. Review rows use 18 dp icons, 8 dp vertical padding and label/value gap, a 96 dp label, and a 160 dp value basis. The value retains 14/20 type, wraps naturally, and uses weight 500. The 48 dp row minimum and 12 dp horizontal padding remain. Shared primary and secondary actions use an 8 dp radius; the primary label uses 14/20 type at weight 600. Details field labels use 14/20 at weight 500. The four listed Details surfaces use an 8 dp radius. The location glyph remains 28 by 28 dp without a box. Copy, values, callbacks, loading, disabled behavior, warnings, and coordinates remain unchanged.

- `pnpm --filter @resqcity/mobile typecheck` exited `0` with `tsc --noEmit`.
- `pnpm --filter @resqcity/mobile exec eslint App.tsx` exited `0`.
- `pnpm --filter @resqcity/mobile exec vitest run --maxWorkers=1` exited `0`: 9 files and 56 tests passed.
- `node docs/evidence/uxp02/check-mobile-action-contrast.cjs` exited `0`: normal and pressed emergency-primary states each measured `4.614:1` against a `4.5:1` minimum.
- `git diff --check` exited `0`.

Each command used task-local `NODE_OPTIONS=--max-old-space-size=768`. No runtime or native capture was run by the writer. Sol owns fresh native review and visual acceptance; no reference-parity or `DEMO_READY` claim is made.

#### Parent Phase J confirmation (2026-10-05)

The parent independently reversed the Phase J source transformations in memory. The first audit omitted the former `reviewRowText` gap of 2 and failed to reproduce the pre-Phase-J file hash. After correcting that verifier, the reconstructed file matched `1933EB85B55D40111D6AA645A608F37C89FA5EE8A755199D27BB4065BD2DEC03` exactly. The current `App.tsx` hash is `F2C11698A362F06D4D88FDC589F66CDAF483EDAF75E7C4D88D7C8219A1B873E5`. No source repair was made for the verifier failure.

Parent typecheck, full lint, Vitest, contrast, and `git diff --check` exited `0`. Vitest passed 56 tests in 9 files. Parent Android and web exports also exited `0` with 727 and 407 modules. Export output and warnings are recorded in the [Phase J evidence index](../evidence/uxp02/2026-10-05-mobile-review-controls/README.md). These checks do not establish native or owner acceptance.

On the API 36 Pixel 9 Expo Go AVD at 1080x2424, the initial native keyboard hid Continue. Android Back and the valid scroll-and-dismiss sequence exposed it. The text-selection frame does not show a scroll failure, so no `KeyboardAvoidingView` or input repair was made. The parent reached Review with a 27-character draft. Current-source Details and Review captures show the requested lighter styling, and the long Review capture shows the full 250-character value with both actions visible. No report was sent.

The file named `reports-native.png` shows Category after a too-fast Back sequence. The immediate Home-key frame is not background evidence; a separate diagnostic confirms NexusLauncher in the foreground. Warm return to Expo Go showed the real offline Progress screen. The resumed Progress clip predates Phase J and supports only bounded halo variation. Per-file classifications, five frame measurements, and limits are recorded in the evidence index and [decisions.tsv](../evidence/uxp02/2026-10-05-mobile-review-controls/decisions.tsv).

The parent loaded current source with the ordinary Reload action in the already-running Expo Go Tools UI after restarting the owned Metro process. The combined force-stop, reverse, and intent command was rejected by tool policy and was not retried. The existing AVD and Metro session remain running. The HTTP 200 check predates the restart, and the queued `open_in_codex` result did not prove a visible browser tab. Fresh web review remains open. Wi-Fi and data remained disabled, and no API, Oracle, database, queue, credential, or device-setting change occurred.

Overall owner visual acceptance remains `FAILED_ACCEPTANCE`/open. Online delivery, the submission guard, SENT and status Result Back behavior, reduced-motion, notification-shade blur, full TalkBack, physical-phone use, current-source small-viewport web review, and final reference acceptance remain open. Keep Command Center and Docker deferred until the mobile pass. Defer SQL Developer until UXP-02 is finished. No `DEMO_READY` or release result is claimed.

### Phase I: Home material and spacing polish (2026-10-05)

#### Focused material repair receipt (attempt 1/6; 2026-10-05)

Parent's fresh native `loaded-native.png` capture matched the Phase I Home header, spacing, status-card, and typography direction, but found the deeper SOS face too matte and the three red rings too faint against the Sep 21 reference. This repair changes only `renderArtwork`: ring alpha is raised to `[0.30, 0.16, 0.08]` with narrow glow `[0.03, 0.015, 0.006]`; the face keeps its `220` core and `240/266/286` rings while adding a warm continuous rim, a thin normalized-direction upper-left/top specular glint, and a restrained lower red inner-bevel crescent. `App.tsx`, `renderTransmissionArtwork`, the encoder, output paths, and the unreferenced candidate remain untouched. The material repair is not yet native-confirmed.

- `node docs/evidence/uxp02/generate-mobile-reference-artwork.mjs` — exit `0`.
- Home asset SHA-256: `03A81E3B6151283E43DF89CBA9C1F4782CFC258AC4770934CB63F3097AC9C12C`.
- Transmission asset SHA-256 remains `04B98ABB0982CEB6219E958190F7D8AC9035ED9F98FCEA030F2A0DB2418494A2`.
- `git diff --check` — exit `0`.
- No runtime, browser, emulator, export, API/Oracle/queue, dependency, or Git publication action was performed. Parent owns the next native capture and visual decision; no visual-pass or reference-parity claim is made.

This is a bounded STANDARD, presentation-only Home correction. Parent Sol 6.1 remains the orchestrator and independent validator; Luna is the sole serial writer for this packet, with at most six repair attempts. The canonical checkout is `C:\Users\Papa\Desktop\Knowledgebase\Projects\ResQCity` on `codex/uxp02-visual-unification`, baseline `61ab5f59e37ad80db12fd4759ae4a3359b87d33b`. Existing dirty work is preserved. `context.mjs` was not rerun.

Writable paths for this phase are limited to `apps/mobile/App.tsx`, `docs/evidence/uxp02/generate-mobile-reference-artwork.mjs`, the generated `apps/mobile/src/theme/assets/sos-home-hero.png`, and this packet. No reference image was edited or copied. The unapproved `sos-home-fidelity-candidate.png` remains unreferenced. Command Center, API/Oracle/queue behavior, credentials, dependencies, tests, global docs/settings, runtime/device/browser/emulator/export actions, image generation, and Git publication remain outside scope. The existing Home data shape, live location/network/queue values, callbacks, category and queue semantics, save-before-send flow, navigation, status/Progress pulse, 292 dp composition, 220 dp accessible action, static rings, and pressed response remain unchanged.

Exact source changes:

- `apps/mobile/App.tsx`: bind a Home-only header style that suppresses the bottom divider while retaining the 64 dp header, 29 dp wordmark, and touch sizes; change Home content top padding from 4 dp to 12 dp; add a 16 dp top margin to `myStatusSection`; remove the Home status-card inset wash and use existing `COLORS.canvasElevated` with the existing quiet border; retain the 88 dp minimum and 24 dp icon; change SOS typography from 56/62 to 50/58 and the hint from 14/18 to 12/16 while retaining weight 600.
- `generate-mobile-reference-artwork.mjs`: change only `renderArtwork`; use the richer upper/lower red material, reduced red-ring/halo intensity, soft upper-face sheen, and restrained warm narrow rim. Core radius `220` and ring radii `[240, 266, 286]` in the `584×584` canvas are unchanged. `renderTransmissionArtwork`, its encoder, and output paths are unchanged.
- Generated assets: `sos-home-hero.png` was regenerated; `transmission-rings.png` was regenerated by the existing script and retained its required SHA-256.

Matched-view comparison: the corrected Sep 21 reference's first phone remains the style/composition reference; the native baseline is `docs/evidence/uxp02/2026-10-04-mobile-progress-motion/pulse-home.png`. This phase addresses the visible Home divider, tight top rhythm, bright inset status-card wash, oversized SOS type, and flatter/cooler SOS material. The native app continues to retain truthful Android chrome, live GPS/network/queue values, the three native destinations, and the neutral Progress presentation; those are intentional product/platform differences, not parity claims.

Deterministic receipt:

- `node docs/evidence/uxp02/generate-mobile-reference-artwork.mjs` — exit `0`.
- `$env:NODE_OPTIONS='--max-old-space-size=768'; pnpm --filter @resqcity/mobile typecheck` — exit `0`.
- `git diff --check` — exit `0`.
- New Home asset SHA-256: `8919FAB5E322796DFC293445F982F6E199935F3C1CA155C2B98D8804EC463210`.
- Transmission asset SHA-256: `04B98ABB0982CEB6219E958190F7D8AC9035ED9F98FCEA030F2A0DB2418494A2` (unchanged from the required value).
- Decoded Home asset is `584×584` RGBA with corner alpha `0` and center alpha `255`; the analytic source retains the exact `220`/`240`/`266`/`286` geometry constants. Rounded centerline samples at the outer ring radii read low-opacity red alpha values (`46`, `23`, `11`), while the face remains opaque.

This source receipt does not establish a native, browser, runtime, visual, reference-parity, `DEMO_READY`, or release result. Sol owns fresh rendering, visual acceptance, and any parent-level validation; no runtime or external side effect was performed in this phase.

#### Final native Home confirmation (2026-10-05)

Parent captured and reviewed the final-art Home in native Expo Go at 1080x2424. `final-app-native.png` is the actual Home render. It shows the near-black navy canvas, the final red SOS rim, glint, and rings, darker GPS/Network/Queue cards, GPS unavailable, Network Offline, and Queue 1. The asset hash is `03A81E3B6151283E43DF89CBA9C1F4782CFC258AC4770934CB63F3097AC9C12C`.

The successful native UI hierarchy dump and pull is `final-app-ui.xml` (28,756 bytes). It confirms named actionable Home controls at 126 px, or 48 dp, and the SOS action at 578 px, about 220 dp. Device density is 420 and font scale is 1.0.

The initial `loaded-native.png` remains the only pre-repair Home capture; its ring and face concern led to the focused repair. `initial-native.png` is the System UI ANR diagnostic, `reopened-native.png` is the splash diagnostic, `home-final-native.png` is the launcher diagnostic, and `home-confirmed-native.png` is the splash diagnostic after the fresh-art launch. The new final Home capture supersedes those diagnostics for final-art Home rendering. All 31 raw files were copied byte-for-byte and their source and destination SHA-256 values matched. See the [capture decisions](../evidence/uxp02/2026-10-05-mobile-home-material/decisions.tsv).

Parent viewed the Category, Medical Details, Review, Progress, Reports, and PENDING Result screen captures. Home → Category → Medical Details → Review completed without sending. Android Back returned to Details, Category, and Home, with hierarchy readbacks. Home → Progress → Reports → the existing Sep 28 PENDING row → the same cloud Result → Return Home → Progress again also succeeded. Queue count 1 and retry count 4 remained unchanged. No report was sent or retried; no API, database, queue, permission, device setting, or network state changed.

`progress-motion.mp4` is H.264 at 1080x2424 with 90 decoded frames and 5.091189 seconds actual duration from a six-second command limit. FFmpeg extracted five full-resolution PNG frames at 1 fps, without resize, crop, or mask. The parent sampled a bounded annulus centered at (540, 767), radii 190–240 px, and 3 px spacing, for 7,460 samples per frame. Mean blue values were 30.9918, 29.1070, 27.3598, 29.6105, and 29.5576. This shows bounded halo variation. It does not establish whole-screen invariance, performance, accessibility, or online native behavior.

The current font-scale readback is 1.0. Wi-Fi and data remained disabled; no API, database, or queue write occurred. The parent verified typecheck, lint, 56 tests across 9 files, normal and pressed contrast at 4.614:1, Android export with 727 modules, web export with 407 modules in 7,169 ms, and `git diff --check`, all exit `0`. The test command was `pnpm --filter @resqcity/mobile test -- --maxWorkers=1`; the 56 passing tests do not prove Vitest applied that worker limit. Color environment, web shadow, pointer-event, and manifest asset warnings remain, so no clean-console claim is made.

The final capture confirms this bounded native Home render. Overall owner visual acceptance remains `FAILED_ACCEPTANCE`/open. Native online delivery, SENT/readback/fallback, full TalkBack, physical-phone use, and full reference acceptance remain open. Do not claim overall native acceptance, full reference parity, `DEMO_READY`, or release readiness.

### Latest owner extension: mobile reference polish and fidelity audit (2026-10-04)

The owner authorized continuing UXP-02 mobile reference polish and auditing the installed UI-fidelity capabilities against `C:\Users\Papa\Downloads\codex_ui_fidelity_skill_setup.md`. Keep the existing routing: the configured primary session orchestrates and validates; one serial Luna writer handles each bounded implementation phase; the STANDARD repair budget is six. Work mobile first. Command Center work remains deferred until the mobile pass is accepted.

This assigned asset/audit slice may write only `apps/mobile/src/theme/assets/sos-home-fidelity-candidate.png` (a new, unreferenced candidate), `docs/design/uxp02-ui-fidelity-audit.md`, and this continuation packet. It does not authorize application source, tests, theme tokens, artwork generators, `state.md`, Command Center, API, database, queue, runtime/device settings, credentials, skill installation, or Codex configuration changes. The parent owns later application implementation and fresh runtime verification. Historical receipts remain unchanged.

The sole visual reference remains `C:\Users\Papa\Downloads\ChatGPT Image Sep 21, 2026, 09_20_24 PM.png`; use its first phone only for SOS-button style and composition. Do not reproduce its screen claims or treat its iOS layout as the native Android contract. Compare reference invariants separately from supported product differences:

- Keep the dark navy field, branded hierarchy, centered circular red SOS action, restrained warm rim/gloss, and quiet red rings as the visual direction.
- Retain the app's three native destinations (SOS, Progress, Reports), Queue instead of unsupported battery telemetry, actual GPS/network/location warnings, Android system chrome, and the current neutral Progress pulse. Do not add fake GPS/4G/battery values, addresses, dispatch, arrival, responder, or ETA claims.
- Each reference-polish slice must include a short matched-view comparison: identify the captured screen and viewport, list the largest visible deltas, and mark each as a fix or a truthful/platform-specific difference. Do not claim pixel parity or use a zero-diff threshold between the authored iOS poster and the truthful native Android app.

For later mobile verification, the parent may use the normal existing local browser flow when its supported browser tools permit it. Preserve browser policy denials; do not retry a denied URL through another route or otherwise bypass policy. The parent owns browser/native launches and their evidence. This asset/audit slice does not launch a runtime, browser, or emulator and does not mutate API, Oracle, queue, or device state.

#### Bounded asset/audit receipt (2026-10-04)

- The built-in image generator produced one transparent SOS-button candidate and one focused edit. The first render had an undersized core and broad glow; the edit enlarged the core, but the final render still has a broad textured red halo and does not resolve into three clearly separated faint rings. The exact edited output was copied without pixel changes to `apps/mobile/src/theme/assets/sos-home-fidelity-candidate.png`; it measures `1254×1254`, has corner alpha `0` and center alpha `253`, and source/copy SHA-256 `84FAF11A6CA6F4D41133C8FE5038240765DE92A1554DD63429FDFE221EA7DB16`. Keep it as an unapproved candidate; parent review is required before app use.
- The audit recommends no skill/plugin installation or Codex configuration change. It records overlapping capture/reconstruction tools and the remaining written comparison-report gap in [`uxp02-ui-fidelity-audit.md`](uxp02-ui-fidelity-audit.md).
- Parent runtime status for this update: browser `getForUrl` returned `No browser is available`; supported browser-list recovery timed out. The API 36 AVD reached `boot_completed=1`, but the combined local `8081` check / `adb reverse` / Expo launch command was rejected by tool policy and no bypass was attempted. Parent stopped the AVD to free memory. Metro startup is pending; there is no HTTP pass or fresh native render in this update. Treat prior native captures as baseline only.
- Canonical `STATUS` and current owner acceptance are unchanged: `M6_M8_ACTIVE_WIP_VALIDATION` and `FAILED_ACCEPTANCE`/open. This asset/audit does not establish a mobile pass, reference parity, `DEMO_READY`, or release.

### Latest Phase G/H native progress-motion checkpoint (2026-10-04)

The owner override is limited to Transmission/Progress: the gentle halo may pulse online or offline while factual connection/save/retry information stays distinct. Home SOS remains static. Canonical `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION`; owner visual acceptance remains `FAILED_ACCEPTANCE`/open. This is not complete native acceptance, reference parity, `DEMO_READY`, or release.

- Phase G parent native geometry measured the ring frame at 892 px (`339.81 dp`) with center `(540, 767)` and an approximately `129 dp` core aligned inside it. Phase G checks passed `48/48` tests across 8 files, typecheck, lint, contrast (`4.614:1` normal and pressed), and diff check. At 360x800, a 94 px (`~35.8 dp`) scroll revealed full utility actions; at rest, New report's lower edge was clipped by about 10 px although its visible touch target remained at least 48 dp. Do not claim all utility controls fit fully without scrolling. Phase G exports were not separate; later H exports cover the same mobile source.
- Parent independently reproduced H-A RED at `10:13:15` Asia/Manila (`6` failures, `23` passes; `29` total, exit `1`). H-B deterministic checks passed: targeted `29/29`, full `56/56` across 9 files, typecheck, lint, contrast `4.614:1` normal/pressed, and diff check. That parent chain began `10:21:19`; targeted tests began `10:21:23`, full tests `10:21:32`. Serialized exports began `10:22:47`: Android `727` modules / `34,358 ms`, web `407` / `16,715 ms`, both exit `0`.
- On the existing Expo Go API 36 Pixel 9 AVD at 1080x2424, density 420, font scale 1.0, parent cold-reopened to Home then Progress. The existing offline PENDING record showed neutral `Report progress` title, factual support/rows, `Saved locally`, `Offline`, `Automatic on reconnection`, and `Previous retries 4`. The Sep 28 synthetic record (queue 1, retryCount 4) was preserved; Wi-Fi/data readback was `0/0`. Reports opened the existing queued Result; Return Home and reopening Progress worked. These are offline native observations; passing online/checking unit cases do not prove native online delivery.
- Six original native animation frames showed sampled annulus mean blue values `30.7415`, `34.9684`, `32.7515`, `32.3204`, `33.8882`, `31.1825` (`16,224` sampled points in the parent report). In bounded frame 2–6 comparisons against frame 1, sampled cloud (`1,716` px), header (`2,242` px), and status/support/rows (`40,098` px) each had zero differing pixels per frame. This is bounded region sampling only, not an all-pixel or performance guarantee. The raw H.264 MP4 is 1080x2424, 38 decoded frames, actual duration `5.760789 s`; the capture command's 8-second limit is not the media duration. No images/video were normalized, cropped, or masked; Expo Tools gear chrome remains visible and excluded from app controls.
- Each of `pulse-progress-native`, `pulse-progress-resumed`, `pulse-progress-reopened`, and `pulse-saved-result` had seven visible named enabled controls measured at least 48 dp, excluding Expo Tools. This is not TalkBack or a general accessibility pass. `pulse-startup` is a splash diagnostic, not app readiness; `pulse-background` is the Android launcher after intentional KEYCODE_HOME, not an app screen.
- Parent resolved the H-C hierarchy dumper's idle-tool failure without slowing/disabling the UI pulse. The existing legacy helper compiled with JDK 25 `javac --release 8`, API 36 platform JARs, D8 36.0.0, and a classes.dex-only test JAR (exit `0`, legacy/deprecated warnings retained). Initial runtest failed to load `android.test.RepetitiveTest`; its misleading `OK(1 test)`/exit `0` is not a pass. A later run with the test-base runtime JAR reported OK but no file because `ANDROID_DATA` redirection made the dumper resolve `/data/local/tmp/local/tmp/<basename>`. After the parent confirmed that scratch directory was absent and created only `/data/local/tmp/local/tmp`, the exact helper JAR `/data/local/tmp/uxp02-ui-dump-20261004.jar` returned an actual, verified XML readback. `pulse-progress-native`, resumed, and reopened hierarchies were each 26,510 bytes; saved Result was 26,511 bytes and read back with the expected labels/bounds. Runner result text alone is insufficient; require the exact file and inspect its contents. No APK install occurred.
- This later parent follow-up supersedes only the H-C receipt's then-current “not yet built or exercised” helper status. The first stock idle-state failure, missing runtime class, and wrong-path output remain preserved as failed attempts with changed hypotheses, not accepted evidence. Existing raw PNG/XML/MP4 files were copied unchanged to [`2026-10-04-mobile-progress-motion/`](../evidence/uxp02/2026-10-04-mobile-progress-motion/); all `36/36` allowlisted source/copy SHA-256 pairs match, zero missing or mismatched.

Remaining: native online delivery, SENT/RECEIVED/VERIFIED/error/fallback and fresh save-before-send; submission-guard and SENT/status Result Back; OS reduced-motion and Android blur/resume behavior; full TalkBack, physical phone, and owner reference acceptance. Command Center/Docker remain deferred until mobile acceptance; browser/API/operator, root/Oracle, release, and SQL Developer gates remain open/deferred. No full native, parity, cross-app, `DEMO_READY`, or release claim is made.

### Phase H-A: transmission progress and motion policy (test-first; RED only)

The owner superseded the earlier static-only Transmission/Progress presentation direction and the PENDING `QUEUED OFFLINE` hero treatment: the current direction calls for a gentle Transmission pulse whether online or offline, while network and save facts remain separate and truthful. Home SOS remains static. Domain/status/queue/transport semantics, API behavior, and architecture remain unchanged.

Writable paths for this test-first slice are `apps/mobile/src/status-announcements.test.ts`, new `apps/mobile/src/transmission-motion.ts`, new `apps/mobile/src/transmission-motion.test.ts`, and this packet. `apps/mobile/App.tsx` is read-only. Change only existing PENDING presentation/header expectations to the literal neutral contract: title `Report progress`; state label `SOS REPORT PROGRESS`; saved value `Saved locally`; retry value `Manual` online and `Automatic on reconnection` offline or while checking. Preserve every existing factual `stateSupport` string. Add online and checking PENDING header/presentation cases where missing. Add the pure `shouldPulseTransmission(reduceMotion: boolean | null, appIsActive: boolean): boolean` export as a `false` stub and independent policy cases: only active with `reduceMotion === false` expects a pulse; null/true reduced-motion or inactive always expects no pulse. The policy intentionally has no network input.

This phase must stop at RED. Do not edit `App.tsx`, repair the stub, change a header predicate, wire motion into the app, run full checks/exports, or launch a runtime/browser/emulator. Run only `pnpm --filter @resqcity/mobile exec vitest run src/status-announcements.test.ts src/transmission-motion.test.ts --maxWorkers=1`; report the observed expected failures and pass counts. Sol independently inspects and reproduces RED before assigning H-B, and owns subsequent native motion/reference review. No native/visual pass is claimed.

#### Phase H-A targeted RED result (2026-10-04)

- `pnpm --filter @resqcity/mobile exec vitest run src/status-announcements.test.ts src/transmission-motion.test.ts --maxWorkers=1` — expected RED, exit `1`: `2` files; `6` failed, `23` passed, `29` total.
- Five PENDING presentation/header cases expose the old `Emergency report saved` / `Report queued` titles and `QUEUED OFFLINE` / `QUEUED FOR RETRY` state labels instead of the neutral contract. The normal-active motion case expected `true` and received `false` from the required stub. The other motion-policy cases passed.
- App implementation remains untouched; the motion predicate is not wired into the app. Sol must independently inspect and reproduce RED before H-B is assigned. No UI/runtime/native result or acceptance claim is made.

### Phase H-B: Transmission motion and neutral progress hierarchy

Sol independently reproduced the H-A RED at `10:13:15` Asia/Manila: the targeted run reported `6` failures and `23` passes, exit `1`. H-B supersedes the H-A test-only stop and permits implementation only in `apps/mobile/App.tsx` and `apps/mobile/src/transmission-motion.ts`, plus this packet; H-A tests remain unchanged. The owner override applies to Transmission/Progress presentation only. Home SOS stays static; all domain, queue, status-selector, transport, API, auth, persistence, and navigation behavior remains unchanged.

The PENDING presentation uses only the neutral `Report progress` title and `SOS REPORT PROGRESS` state label for online/offline/unknown connection states. Keep factual save and retry values and all support copy. Implement the pure motion policy as `reduceMotion === false && appIsActive`, with no network input. In `TransmissionRings`, keep one lazy `Animated.Value(0)`, initially fail-safe reduced-motion `null`, active state from `AppState.currentState`, and mount-scoped listeners for reduce-motion and app activity. Guard the initial async preference query against unmount and a newer preference event; treat query failure as reduced motion. On Android only, pause on `blur` and resume on `focus` only if AppState is active. Remove subscriptions on unmount.

When policy permits, run a looping sequence of 1400 ms `Animated.timing` legs using `Easing.inOut(Easing.sin)`, `isInteraction: false`, and `useNativeDriver: Platform.OS !== 'web'`; stop/reset on pause or cleanup. Add a single pointer-inert, inaccessible decorative halo after the artwork and before the unchanged cloud core. Size it at `126 * fallbackRingScale`, center it explicitly, keep only a 1 dp accent border and transparent fill, and animate opacity `0.12→0.45` and scale `1→1.14`. A paused/reduced-motion halo remains faintly visible at value zero. Do not animate the Home SOS, text, or cloud icon; no flash, whole-page blink, broad color/glow, or unsupported service claim.

Run serially and stop on failure: targeted H-A tests, mobile typecheck, full mobile Vitest with `--maxWorkers=1`, mobile lint, the existing contrast script, then `git diff --check`. A task-local Node heap cap of 768 MiB is allowed. Do not launch runtime, browser, emulator, or exports; do not mutate device settings or queue/storage/API/Oracle state. Parent owns native animation, fallback, and visual review. This phase cannot establish reference or visual acceptance.

#### Phase H-B implementation and deterministic checks (2026-10-04)

- The PENDING presentation now uses `Report progress` / `SOS REPORT PROGRESS` independent of connectivity; factual save/retry values and all existing support text remain unchanged. The H-A header expectations pass through the existing presentation helper without changing the header predicate.
- `shouldPulseTransmission` now allows motion only when reduced motion is explicitly false and the app is active. `TransmissionRings` owns a lazy animated value, fail-safe reduced-motion query/subscription, AppState lifecycle subscriptions (including Android-only blur/focus), a stopped/resettable timing sequence, and one small decorative halo. The halo does not gate on connectivity and does not animate text, cloud icon, or Home SOS. The timing legs request the native driver off web; JS still sequences the loop, so this is not described as a wholly native loop.
- H-A tests were not edited. `pnpm --filter @resqcity/mobile exec vitest run src/status-announcements.test.ts src/transmission-motion.test.ts --maxWorkers=1` — `2` files and `29` tests passed; exit `0`.
- `pnpm --filter @resqcity/mobile typecheck` — exit `0`.
- `pnpm --filter @resqcity/mobile exec vitest run --maxWorkers=1` — `9` files and `56` tests passed; exit `0`.
- `pnpm --filter @resqcity/mobile lint` — exit `0`.
- `node docs/evidence/uxp02/check-mobile-action-contrast.cjs` — normal and pressed emergency-primary states each measured `4.614:1`, above the `4.5:1` minimum; exit `0`.
- `git diff --check` — exit `0` after the H-B receipt update; parent independently confirmed exit `0` during H-C.
- Native timing, reduced-motion setting/event behavior, Android notification-shade pause/resume, unmount cleanup, fallback rendering, and owner reference acceptance remain unverified and parent-owned. Canonical `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION`, owner visual acceptance remains `FAILED_ACCEPTANCE`/open. No native/visual/parity, `DEMO_READY`, or release claim is made.

### Phase H-C: animation-compatible native hierarchy capture helper

Parent independently accepted H-B deterministic checks: targeted tests `29/29`, full suite `56/56` across `9` files, typecheck, lint, contrast (`4.614:1` normal and pressed), and `git diff --check`, all exit `0`. The parent's check chain began `10:21:19` Asia/Manila; targeted tests began `10:21:23`, and the full suite began `10:21:32`. Fresh Android and web exports began `10:22:47`: Android `727` modules in `34,358 ms`, web `407` modules in `16,715 ms`; both exited `0`.

On the parent's fresh native cold reopen, Home then Progress displayed the neutral title/support/rows. Parent reports a raw live screencap and native MP4, while stock `uiautomator dump` failed with `ERROR: could not get idle state.` during the pulse. This is a verifier idle-wait failure, not a UI correctness finding. Do not slow, disable, or pause app motion to accommodate stock dumping.

This bounded infrastructure slice adds only `docs/evidence/uxp02/native-ui-dump/ResQCityUiDump.java`, its `README.md`, and this packet. The helper sets the legacy UIAutomator idle timeout to zero, accepts only a whitelisted XML basename, asserts foreground package `host.exp.exponent`, and dumps the hierarchy without interacting with the app. The README records the installed JDK/API/D8 inputs and the parent-owned build/capture sequence. The helper has not yet been built or exercised; parent must verify the resulting file exists and inspect its readback. No APK install or unrelated device mutation is authorized. Luna ran only read-only tooling/file inspection and `git diff --check`.

Native animation/fallback verification, reduced-motion and app-focus behavior, hierarchy readback, other pending native gates, and owner reference acceptance remain open until independently observed. Canonical `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION`; owner visual acceptance remains `FAILED_ACCEPTANCE`/open. No native/visual/parity, `DEMO_READY`, or release claim is made by this helper addition.

### Phase G: Transmission geometry convergence (completed)

This serial source pass is limited to the specified `TransmissionRings` presentation geometry in `apps/mobile/App.tsx` and this packet's contract/receipt. Preserve existing dirty work. Raise only the ring-size cap from 260 to 340 while retaining the available-width/safe-area clamp and `Math.max`; keep `fallbackRingScale = ringsSize / 260` and the fallback ring calculations, asset, and `onError` behavior unchanged. Apply that existing scale to the live core's 98 dp width/height, 49 dp radius, and the 42 dp upload-cloud glyph so those elements scale together. Do not add wrappers, helpers, abstractions, or assets, and do not change styles, colors, artwork, status/data logic, callbacks, navigation, or touch behavior.

No runtime, browser, emulator, export, SOS/send/retry, queue, API/Oracle, Command Center/Docker, dependency, credential, or Git operation is authorized for this phase. Run checks serially and stop on failure: mobile typecheck; the full mobile Vitest suite with `--maxWorkers=1`; mobile lint; the existing mobile action contrast check; then `git diff --check`. A task-local Node heap cap of 768 MiB may be used if necessary. The primary orchestrator owns fresh native image/core alignment, fallback, scrolling, and control checks. This source pass does not establish native/visual acceptance or reference parity.

#### Phase G implementation and deterministic checks (2026-10-04)

- In `TransmissionRings`, the maximum wrapper size is now 340 dp while the available-width/safe-area clamp and `Math.max(0, …)` remain. The existing `fallbackRingScale = ringsSize / 260` now sizes the live core's width/height/radius and upload-cloud glyph along with the existing fallback rings; artwork and error handling are unchanged.
- `pnpm --filter @resqcity/mobile typecheck` — exit `0`.
- `pnpm --filter @resqcity/mobile exec vitest run --maxWorkers=1` — `8` files and `48` tests passed; exit `0` (started 09:58:35 Asia/Manila).
- `pnpm --filter @resqcity/mobile lint` — exit `0`.
- `node docs/evidence/uxp02/check-mobile-action-contrast.cjs` — normal and pressed emergency-primary states each measured `4.614:1`, above the `4.5:1` minimum; exit `0`.
- `git diff --check` — exit `0`.
- Luna did not launch a runtime, browser, emulator, or export. Fresh native geometry/image alignment, fallback behavior, scrolling, control verification, and owner reference acceptance remain parent-owned and open; this source receipt makes no native/visual pass or reference-parity claim.

Command Center, Docker, APIs, Oracle, credentials, dependencies, lockfiles, Git publication, and protected operations remain out of scope. Luna must not launch a runtime. For native verification, the primary orchestrating session may start or restart only the existing mobile Metro process on port `8081` and the existing `ResQCity_API_36` AVD. Use its bounded `2048 MiB`, two-core, SwiftShader configuration. Do not wipe app data or load or save emulator snapshots. The orchestrator may record or byte-copy original native PNG/XML evidence with hashes, but must not edit or crop captures or the corrected Sep 21 reference. Keep builds and runtime steps serial because the latest host sample showed about `0.72 GiB` free RAM. Keep backend and device state frozen: no API or Oracle calls or writes, SOS sends, retries, queue edits, permission changes, or clock changes. Do not start a browser.

### Current native Back checkpoint (2026-10-04)

The owner authorized the narrow Android Back adapter to reuse the existing in-app destinations. The parent independently verified real Expo Go behavior on the existing API 36 Pixel 9 AVD: with Gboard visible, the first Back hides the IME and leaves Details open; subsequent Back goes Details → Category → Home. Other observed paths are Review → Details → Category → Home, Progress → Home, Reports → Home, the existing queued `PENDING` Result → Home, and Home → Android launcher. A warm Expo link returned Home. The old Sep 28 `PENDING` item (queue count 1, `retryCount` 4) remained intact; no send, retry, or queue clear occurred. Submission-guard and `SENT`/status Result Back behavior are not verified.

These are path-level native observations, not full acceptance. Owner visual acceptance remains `FAILED_ACCEPTANCE`/open. Evidence was captured on the existing Expo Go AVD at physical 1080x2424, density 420, font scale 1.0; it is not a physical phone or standalone APK. The two startup/SystemUI ANR captures and launcher-diagnostic capture are not successful app states. See the [latest native Back capture index](../evidence/uxp02/validation.md#latest-native-android-back-checkpoint-2026-10-04) and [byte-copy index](../evidence/uxp02/2026-10-04-mobile-back-polish/README.md). Full native submission/readback/fallback, TalkBack, physical-phone, reduced-motion where untested, and owner reference acceptance remain open. Command Center stays deferred until mobile acceptance.

### Phase A: prove the existing Back destinations

Writable paths are this Run Packet, `apps/mobile/src/screen-transitions.ts`, and `apps/mobile/src/screen-transitions.test.ts`. Add the exported `AppScreen` union for exactly `home`, `category`, `details`, `review`, `result`, `progress`, `reports`, and `status`. Add `screenAfterBack(screen: AppScreen): AppScreen` as an identity stub. Keep the existing `screenAfterDetailsContinue` function unchanged.

Write table-driven behavior tests with independent literal destinations that match the current AppHeader callback:

| Current screen | Back destination |
| --- | --- |
| `category` | `home` |
| `details` | `category` |
| `review` | `details` |
| `result` | `home` |
| `progress` | `home` |
| `reports` | `home` |
| `status` | `home` |
| `home` | `home` |

The tests must fail on an incorrect destination and must use the returned screen value. Do not grep source, assert handler mocks, or change any other test. Run only `pnpm --filter @resqcity/mobile exec vitest run src/screen-transitions.test.ts`. Sol must inspect RED before assigning Phase B.

### Phase B: reuse AppHeader Back for Android

Sol assigns this phase separately after reviewing Phase A. Its writable paths are `apps/mobile/App.tsx` and `apps/mobile/src/screen-transitions.ts`. Import the screen type and transition helper, use the helper for the existing shared Back action, and add an Android Back listener that invokes that same action and is removed during effect cleanup. Add only imports required for that adapter. Do not change destinations, screen state, SOS transitions, queue/status behavior, callbacks, labels, or presentation. Verify the targeted mapping test, then run the checks Sol assigns. Do not add an App test in Phase A.

### Phase C: source-grounded reference polish (assigned)

Its only source path is `apps/mobile/App.tsx`, limited to presentation JSX and styles. Keep the Home signal heading neutral while preserving its warning override and location facts. Use `map-marker-outline` for the non-demo Home GPS card and retain the demo alert icon. Change the queue icon to `cloud-upload-outline`, mute the quiet-feedback icon when off, and remove the non-demo location icon's circle border and fill while retaining the 30 dp geometry and demo warning outline. Set category support to a `260` dp maximum.

Order the Transmission rows as Saved locally, Connection, and Retry. Preserve each existing label, value, and selector. Use the check-circle icon and the existing accent blue for the saved row when a record exists. Remove the row dividers, set the row minimum height to `40` dp, use regular-weight values, and cap supporting text at `260` dp. Keep retry history and every state, navigation, and action unchanged. Make factual secondary, text, and retry labels neutral at weight `500`; retain their icons, touch targets, and disabled styling. Uppercase only the centered label style used by Details Continue. Do not change navigation, source/SOS behavior, screen data, callbacks, the shared semantic theme, dependencies, or artwork.

### Phase status (2026-10-04)

- Sol independently confirmed Phase A RED before assigning Phase B: 7 incorrect destinations failed, 2 tests passed, and the targeted test command exited `1`. The identity stub and table-driven tests remained unchanged for Phase B.
- Phase B now maps all eight screens to the literal destinations above. `AppHeader` and the Android listener share one callback. Android Back returns `false` on Home, consumes the event during submission, and uses subscription cleanup. Targeted tests pass 9/9; mobile typecheck and `git diff --check` exit `0`.
- After rejecting a stale-HMR attempt, Sol reopened Expo without clearing app data. Native Back then traversed Details → Category → Home and Progress → Home; the existing queue count remained `1`. No SOS was sent and no retry or queue clear occurred. This verifies those navigation paths only.
- Phase C made only the listed presentation edits in `apps/mobile/App.tsx`. Typecheck, targeted ESLint, and final packet `git diff --check` exit `0`. Luna did not run the full suite or exports, or launch a runtime. Sol owns native capture and full validation. Owner visual acceptance remains open.
- Phase C review found that the saved-row check icon could appear while its value said `Saving` or `Not saved`. The row now uses `check-circle` with accent blue when a record exists. With no record, it uses `progress-clock` while submitting and `cloud-upload-outline` otherwise; both use muted text color. The label, value, selectors, and all other JSX and styles remain unchanged. Mobile typecheck and targeted ESLint passed with exit `0`; `git diff --check` follows this packet update. Luna ran no full tests, exports, or runtime. Sol owns native capture, and this repair does not establish visual acceptance.

### Phase D: source-grounded mobile reference polish (assigned)

The only writable source path is `apps/mobile/App.tsx`, limited to the presentation render expressions, JSX, and styles explicitly listed here. This Run Packet may record the contract and results. Preserve every existing Phase A/B/C edit and all other dirty work. Do not change navigation, SOS behavior, queue/status selectors, callbacks, exported helpers, copy data, category mappings, shared palette/theme, assets, tests, dependencies, or lockfiles. Luna must not launch a runtime; Sol owns native validation and evidence capture.

- Move the existing Details title and the existing Transmission presentation title into the centered unused area of `AppHeader`, using an optional title prop and an accessible header text style at 18/24, weight `500`, neutral text, centered and naturally wrapping. Details uses `sosScreenCopy.detailsTitle`. Show a Transmission title only when Result renders Transmission for a `PENDING`/`ERROR` record or in-progress save, or Progress renders Transmission for a `PENDING`/`ERROR` record. For Progress, derive the candidate record using the same expression passed to `ProgressScreen`: `queueReadState === 'ready' ? selectProgressRecord(queueRecords, lastRecord) : lastRecord`. For Result use `lastRecord`. Derive the title through the unchanged `getTransmissionPresentation(status, isOnline, isSubmitting, observedReport?.status)`. Do not show it for `SENT`, empty/error/loading Result, empty Progress, Category, Review, Status, Reports, or Home. Preserve brand, controls, support text, scroll structure, accessibility labels, and all callbacks.
- Adjust presentation weights only: `fieldLabel` 700→500, `categoryLabel` 500→400, `categoryReassuranceText` 500→400, and `bottomNavLabel` 600→500. Cap `detailScreenSupport` at 260 dp and center it. Set `reportsTitle` to 20/26, weight `500`, centered; cap `reportsSupport` at 260 dp and center it. Keep all text, colors, sizes not explicitly listed, report rows, state, tags, actions, and layout unchanged.
- Keep the existing Transmission fallback ring geometry present behind the artwork as a non-accessible, pointer-ignoring layer. Render the existing image only while it has not failed and preserve `onError`; keep the cloud core on top. Use ring border colors `rgba(21,155,255,0.46)`, `.32`, `.24`, and `.20` from outer to near ring, preserving ring sizes/centering. Set the core fill to `rgba(5,31,55,0.72)` and its inset highlight to `inset 0px 0px 14px rgba(21,155,255,0.16)`. Preserve the cloud, frame, labels, and static geometry; add no animation or percentage sizing.
- Add only the specified inset lower glow `inset 0px -8px 16px rgba(255,59,66,0.3)` to the existing circular SOS Pressable style. Preserve its art, geometry, bounds, callback, copy, and pressed behavior.

Run serially: mobile typecheck, targeted ESLint for `App.tsx`, full mobile tests with `maxWorkers=1`, `node docs/evidence/uxp02/check-mobile-action-contrast.cjs`, then `git diff --check`. Do not export or start a runtime. Sol independently inspects the source and fresh native rendering; no visual/native pass is implied by these instructions or source checks.

### Phase D implementation and deterministic checks (2026-10-04)

- `AppHeader` now accepts an optional, centered accessible title for Details and only the in-scope Transmission states. The title candidate uses the existing Progress record selector or `lastRecord` for Result and the unchanged `getTransmissionPresentation` helper. The corresponding content title text was removed while Details support text remains. No transmission title is shown for `SENT`, empty/loading/error Result, empty Progress, or other screens.
- Presentation-only refinements set the requested field/category/reassurance/bottom-nav weights, centered 260 dp Details support, and Saved Reports heading/support typography. The always-present native fallback rings sit behind the existing optional image and cloud core, with the assigned ring/core colors. The SOS Pressable receives only the assigned inset lower glow. Data, status conditions, report rows, actions, callbacks, assets, and navigation were not changed.
- `pnpm --filter @resqcity/mobile typecheck` — exit `0`.
- `pnpm --filter @resqcity/mobile exec eslint App.tsx` — exit `0`.
- `pnpm --filter @resqcity/mobile exec vitest run --maxWorkers=1` — `8` files and `38` tests passed; exit `0`.
- `node docs/evidence/uxp02/check-mobile-action-contrast.cjs` — normal and pressed emergency primary each measured `4.614:1` and passed the `4.5:1` threshold; exit `0`.
- `git diff --check` — exit `0` after this receipt update.
- Sol owns fresh native rendering and visual acceptance. This source/check receipt does not establish a visual/native pass; owner acceptance remains `FAILED_ACCEPTANCE`/open.

### Phase E-A: Progress SENT header-title regression (test-first; RED only)

Correction to the Phase D precondition: `ProgressScreen` renders `TransmissionScreen` for every non-null record, including `SENT`; only `ResultScreen` switches `SENT` records to the separate status surface. Excluding `SENT` from the header title therefore removes the only title from Progress. This correction supersedes Phase D's instruction to suppress a `SENT` Progress title; the Phase D receipt above remains a historical report of what was implemented and checked.

For this test-first phase, writable paths are `apps/mobile/App.tsx`, `apps/mobile/src/status-announcements.test.ts`, and this Run Packet. Extract the current title predicate and derivation into exported pure presentation function `getAppHeaderTitle(screen, record, isOnline, isSubmitting, observedReport)` without changing its behavior. Keep the root's Progress record selector unchanged and pass its result to the helper. Add literal behavior cases using the existing `queueRecord` fixture and test mocks: Progress `SENT` without readback → `Report sent`; matching readback `RECEIVED` → `Report received`; matching `VERIFIED` → `Report verified`; foreign `VERIFIED` id/reference → `Report sent`; Progress offline `PENDING` → `Emergency report saved`; Progress `ERROR` → `Retry available`; Progress with no record → `undefined`; Result `SENT` → `undefined`; Result with no record while submitting → `Saving your report`; Details → `Location & Details`. These tests exercise helper output, not source text, handler mocks, or real storage/network calls.

Run only `pnpm --filter @resqcity/mobile exec vitest run src/status-announcements.test.ts --maxWorkers=1`. The `SENT` Progress expectations are expected to fail against the extracted current predicate. Do not repair the predicate or run any other check in Phase E-A; Sol must independently inspect and reproduce RED before assigning Phase E-B. No status selector, callback, screen transition, queue behavior, or UI change is authorized in E-A.

Phase E-A RED receipt: the targeted command exited `1` with `4` failures and `17` passes (`21` tests total). The four failures are the Progress `SENT` no-readback, matching `RECEIVED`, matching `VERIFIED`, and foreign `VERIFIED` cases; the current extracted predicate returns `undefined` where the independent literal expects `Report sent`, `Report received`, or `Report verified`. No predicate repair or other verification command was run. Sol must inspect and independently reproduce this RED before assigning E-B.

### Phase E-B: restore Progress SENT heading (2026-10-04)

`getAppHeaderTitle` now shows the existing Transmission title for every non-null Progress record. On Progress it passes only `observedStatusForRecord(record, observedReport)` to the existing presentation helper, so unrelated readbacks leave the title at `Report sent`. Result retains its prior `PENDING`/`ERROR` and empty in-progress save predicate; its `SENT` status surface receives no Transmission title or readback. Details remains unchanged. The Progress record selector, tests, UI, callbacks, screen transitions, and domain/queue state were not changed in E-B.

- Luna's `pnpm --filter @resqcity/mobile exec vitest run src/status-announcements.test.ts --maxWorkers=1` — `1` file and `21` tests passed; exit `0`.
- `pnpm --filter @resqcity/mobile exec vitest run --maxWorkers=1` — `8` files and `48` tests passed; exit `0`.
- `pnpm --filter @resqcity/mobile typecheck` — exit `0`.
- `pnpm --filter @resqcity/mobile lint` — exit `0`.
- `node docs/evidence/uxp02/check-mobile-action-contrast.cjs` — normal and pressed emergency primary each measured `4.614:1` and passed the `4.5:1` threshold; exit `0`.
- `git diff --check` — exit `0` after this receipt update.
- No runtime/native check was run in E-B. Sol retains ownership of visual/native review and owner acceptance remains open; no visual pass is claimed.

The parent independently verified the full `48`-test suite, which included the `21` status-announcement cases; no separate parent targeted-test rerun is claimed.

### Phase F: reference metadata polish (assigned)

Writable source scope is limited to the specified presentation props and style declarations in `apps/mobile/App.tsx`; this packet may record the contract and results. Preserve all existing dirty work. Do not alter logic, copy, helpers, tests, selectors, callbacks, navigation, theme, artwork/assets, SOS/API/Oracle, dependencies/lockfiles, Command Center/Docker, credentials, device settings, queue data, or Git state. No nested delegation or runtime/browser/export launch is authorized in this phase.

- Transmission display values become neutral where specified: connection value is muted while status is unknown and otherwise `COLORS.text`; saved value is `COLORS.text` when a record exists and `COLORS.textMuted` without one; Retry is `COLORS.warning` for error and otherwise `COLORS.text`. Preserve `signalColor`, icon semantics, labels, values, and selectors. Set row labels to `COLORS.text`; set retry history to `COLORS.subtle` at 12/16 while preserving its copy.
- Change only these existing type weights: `locationCoordinateLabel` 600→400; `locationCoordinates` 600→500; `updateLocationLabel` 600→500; `selectedCategoryLabel` 600→400; `selectedCategoryValue` 600→500; `mediaPlaceholderTitle` 600→500; `queueRowTitle` 600→500; and `queueRowStatusText` 600→500. Set only `counterValue` to 18/24/500, preserving its geometry, touch targets, and behavior.
- Run the following serial checks, stopping on failure: `pnpm --filter @resqcity/mobile typecheck`; `pnpm --filter @resqcity/mobile exec vitest run --maxWorkers=1`; `pnpm --filter @resqcity/mobile lint`; `node docs/evidence/uxp02/check-mobile-action-contrast.cjs`; then `git diff --check`. A task-local Node heap limit of 768 MiB may be used if required. Parent owns fresh native visual verification and owner acceptance; this source pass must not claim a native/visual pass.

### Phase F implementation and deterministic checks (2026-10-04)

- The only implementation changes in this phase are the enumerated display colors and typography in `apps/mobile/App.tsx`; status selectors, labels/copy, callbacks, queue behavior, control geometry, and screen flow remain unchanged.
- `pnpm --filter @resqcity/mobile typecheck` — exit `0`.
- `pnpm --filter @resqcity/mobile exec vitest run --maxWorkers=1` — `8` files and `48` tests passed; exit `0`.
- `pnpm --filter @resqcity/mobile lint` — exit `0`.
- `node docs/evidence/uxp02/check-mobile-action-contrast.cjs` — normal and pressed emergency-primary states each measured `4.614:1`, above the `4.5:1` minimum; exit `0`.
- `git diff --check` — exit `0` after this receipt update.
- Luna did not launch a runtime, browser, or emulator and did not run exports. Parent owns native visual verification and owner acceptance; this phase makes no native/visual pass claim.

### Phase F parent validation and native evidence (2026-10-04)

- Parent's independent check chain began at `2026-10-04T09:32:31+08:00` (tests started `09:32:38+08:00`): mobile typecheck, the full `48`-test / `8`-file suite, full lint, the contrast script (`4.614:1` normal and pressed), and `git diff --check` all exited `0`.
- Parent's serialized Android/web export chain began at `09:40:06+08:00`: Android exported `726` modules in `37,292 ms`; web exported `333` modules in `18,042 ms`; both exited `0`.
- Fresh native evidence is from the existing Expo Go app on the API 36 Pixel 9 AVD at physical 1080x2424, density 420, font scale 1.0. Progress Saved and Offline values read as neutral `#F7FBFF`; the Offline warning icon retained its semantic warning color. The sampled text regions were Saved `(800,1288,203,48)`: 1,010 `#F7FBFF` and 0 green/amber pixels; Offline `(902,1393,101,48)`: 608 `#F7FBFF` and 0 green/amber pixels.
- Parent exercised Details count `1→2→1`, Continue → Review without Send, Android Back Review → Details → Category → Home, and an existing Saved Reports row → queued cloud Result → Back Home. The Sep 28 synthetic `PENDING` report (queue 1, `retryCount` 4) was preserved. Wi-Fi/data readback was `0/0`; there was no SOS, Retry, queue clear, API/Oracle write, permission change, or clock change. The app was left at Home.
- Across Home, Category, Details, Progress, Reports, and Review, 38 visible app controls (7/9/6/7/6/3) were measured at least 48 dp; Expo Tools chrome was excluded. This is not a full accessibility review. `refined-startup` is a splash diagnostic, not proof of app readiness.
- The 15 allowlisted PNG/XML capture pairs were copied unchanged under `docs/evidence/uxp02/2026-10-04-mobile-metadata-polish/`; all 30 source/copy SHA-256 comparisons matched. See the [Phase F validation index](../evidence/uxp02/validation.md#latest-phase-f-mobile-metadata-checkpoint-2026-10-04) and [capture hashes](../evidence/uxp02/2026-10-04-mobile-metadata-polish/README.md).
- Full native SENT/RECEIVED/VERIFIED/error/fallback, fresh offline save-before-send and online delivery, submission-guard and SENT/status Result Back, TalkBack, physical-phone, unverified reduced-motion, and owner reference acceptance remain open. No full native, visual/parity, `DEMO_READY`, or release claim is made.

The canonical repository is `C:\Users\Papa\Desktop\Knowledgebase\Projects\ResQCity`, branch `codex/uxp02-visual-unification`, baseline `61ab5f59e37ad80db12fd4759ae4a3359b87d33b`. Preserve all existing dirty work. No phase authorizes nested delegation, credential access, queue/API/Oracle writes, Command Center or Docker work, commit, push, release, or deployment. The primary orchestrator's limited Metro/AVD and evidence allowance above is the only current runtime exception. No mobile visual pass, overall parity, `DEMO_READY`, or release claim is made by these phases.

Status: RESUMED by the owner on 2026-10-03. The latest mobile-only contrast and native input/navigation evidence are recorded below. Full native acceptance and current owner visual acceptance remain open (`FAILED_ACCEPTANCE`). No overall reference-parity or `DEMO_READY` claim is made.

## 2026-10-04 mobile contrast and native input checkpoint

This parent-verified mobile checkpoint crossed midnight in Asia/Manila. Canonical `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION`; owner visual acceptance remains `FAILED_ACCEPTANCE`/open. This adds no milestone and makes no mobile, overall parity, cross-app, `DEMO_READY`, or release claim.

- Sol independently ran the contrast check before and after the one-property source fix. Before the fix, normal contrast was `4.614:1` and pressed contrast was `3.391:1` (exit `1`). After the fix, both measured `4.614:1` (exit `0`). The only source change binds `primaryButtonPressed.backgroundColor` to existing `COLORS.red`; shadows, ordinary overrides, shared semantic colors, callbacks, labels, and navigation remain unchanged.
- Parent-verified mobile typecheck, full lint, 30 tests across 8 files (test run began at 23:31:13 Oct 3, Asia/Manila), Android export (726 modules in 49,549 ms), web export (332 modules in 16,376 ms), and `git diff --check` all exited `0`. The parent's later in-scope evidence copy verification and final documentation `git diff --check` are recorded separately.
- On the existing API 36 Pixel 9 AVD at physical 1080x2424, density 420, font scale 1.0, native people-count decrement was disabled at `1`, and increment was disabled at `99`; an extra increment remained at `99`. The actual Details input retained 250 characters (`10` `A` characters followed by `240` `B` characters), and a 251st `C` was rejected. The keyboard showed a floating handwriting toolbar; this is not an unobstructed or general keyboard-layout pass.
- The first held-button capture still showed the stale bright red and was rejected. After restarting Expo Go without clearing app data, the parent sampled normal and held button surfaces as `#D92D35`. Releasing held Continue reached Review without sending. An initial startup hierarchy was still on the splash screen and was rejected; later evidence confirmed the actual Home screen and preserved queue.
- The existing Sep 28 synthetic `PENDING` report (`retryCount` 4, queue count 1) survived app restarts and Home → Progress → Reports. No new SOS, retry, queue clear, live API submission, or Oracle write occurred. Wi-Fi/data remained disabled. Metro on port 8081 was the only listener; HTTP 8081 returned the ResQCity page without directory listing. The AVD was restored to physical size, density, font scale 1.0, and Home. No permission, database, or global configuration changed.
- Android Back from Details while the input method was visible returned to the Android launcher; the app has no hardware Back handler. The existing in-app Back controls separately traversed Details → Category → Home. The owner has not answered whether Android Back should follow that existing action. No navigation fix was made, and native Android Back is not accepted.
- Exactly 24 named files (12 PNGs and 12 XML files) were copied byte-for-byte to `docs/evidence/uxp02/2026-10-04-mobile-contrast/`; every source existed and each source/target SHA-256 pair matched. The `contrast-details`, `continue-held`, and `post-ime-diagnostic` captures are stale/failure diagnostics, not acceptance evidence.

Remaining mobile gates: owner reference acceptance; the Android Back decision; native SENT/RECEIVED/VERIFIED/error/fallback and fresh offline save-before-send/online delivery; full TalkBack and physical-phone checks; reduced-motion checks where not independently tested. Command Center and Docker remain deferred until the mobile pass. After that pass, continue Command Center 1920px/browser/API/operator validation, then root/Oracle reconciliation and release review. SQL Developer remains deferred. No full native acceptance, overall parity, cross-app pass, `DEMO_READY`, or release claim is made.

## Earlier 2026-10-03 refined mobile-only checkpoint

The owner narrowed current execution to MOBILE ONLY, followed by Command Center only after the mobile pass, to reduce PC pressure. Canonical `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION`; owner visual acceptance remains `FAILED_ACCEPTANCE`/open. This checkpoint adds no milestone and makes no overall visual, cross-app, or release claim.

The contrast and input-boundary results below describe Oct 3 before the Oct 4 follow-up. The current contrast fix and native count/message results are recorded in the Oct 4 checkpoint above. The Android Back issue remains open pending the owner's decision.

- Parent-verified mobile typecheck, full lint, 30 tests across 8 files (test run began at 21:19:46 Asia/Manila), Android export (726 modules in 42,642 ms), web export, and `git diff --check` all exited `0`. Parent inspected the actual changed source, outputs, and native captures.
- The presentation-only serial slices use Feather `upload-cloud` for the large Transmission illustration, remove the redundant decorative status glyph while retaining state text, set Transmission title/state to 20/26 and supporting/row text to 13/18, update specified category icon/accent display values, lighten category labels to weight 500, add faint inset navy shading to category/Home readiness cards, and place only Details Continue's chevron trailing with a centered wrapping label. The emergency primary button has a restrained inset white highlight in normal/pressed states; ordinary variant `none` shadow remains. Queue/status helpers, callbacks, data/API mappings, and navigation semantics were not changed.
- Native proof is from the existing API 36 Pixel 9 AVD running Expo Go, with app data preserved. At 1080x2424/density 420 the SOS composition measured 578x578px (0% axis difference; 220dp), category margins 53px/52px, all eight mappings intact. On native 360x800 (945x2100/density 420), the current centered Continue/right-chevron control was captured at font scales 1.0 and 1.3; after a small scroll its bounds are `(53, 1837, 893, 1984)` (147px / 56dp). The 360 normal-text grid fits all categories; large-text labels wrap, and Progress utility actions require a small scroll. No horizontal clipping was seen; no no-scroll or DOM-width claim is made.
- The existing Sep 28 synthetic PENDING record (`retryCount` 4, queue count 1) survived navigation/restart. Details 1→2→1→Continue→Review was exercised without sending. No new SOS, retry, queue clear, API submission, or Oracle write occurred. No fresh offline save-before-send, online delivery, SENT/readback, or fallback path was tested.
- Exactly 46 files (22 PNG captures and 24 UIAutomator XML files) were copied byte-for-byte from the allowlisted Temp directory and SHA-256 matched. The immutable Sep 21 reference remains unchanged at SHA-256 `91C2D26F23032A56427455C06DAD80CDE9E079698333A9BA77EC77D21BED12F0`. See the [refined native capture index](../evidence/uxp02/validation.md#refined-mobile-captures-2026-10-03).
- TalkBack was not accepted: first-run Android Accessibility Suite notification/permission UI interrupted traversal. `talkback-live` documents that interruption only; no permission or service preference change was retained. Full speech/focus traversal and physical-phone checks remain open.
- Parent separately measured emergency-primary pressed-state label contrast at `3.391:1` (`#F7FBFF` on `#FF3B42`, 16dp bold), below the `4.5:1` target; normal red `#D92D35` is `4.614:1`. This remains a source-fix gate, and the normal-state captures do not verify the pressed state.
- The task-started Next session and Docker Desktop were stopped; no container or database changes occurred. Mobile Metro on port 8081 and the existing AVD remain. HTTP 8081 returned the ResQCity page without directory listing; ports 3001, 3000, and 1521 had no listener. The in-app browser URL-policy restriction remains and the owner's normal fresh-link attempt did not load; no bypass was used.

At this checkpoint, remaining mobile gates included the pressed-state contrast fix and count-99/message-250 checks. The Oct 4 checkpoint above records those results. The owner reference decision, Android Back decision, native SENT/RECEIVED/VERIFIED/error/fallback and true offline/online delivery, full TalkBack, physical-phone, and reduced-motion checks remain open.

## Earlier 2026-10-03 resumed/native checkpoint

The serial mobile and bounded Command Center presentation slices remain WIP on `codex/uxp02-visual-unification`; canonical `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION`. Sol directly inspected changed files, diffs, check output, native captures, and served CSS.

- Mobile typecheck, full lint, 30 tests across 8 files, Android export, and web export all exited `0`; the test run began at 19:02:33 Asia/Manila. The corrected Sep 21 reference remains unchanged.
- Native review used the existing API 36 Pixel 9 AVD/Expo Go with app data preserved. A changed-hypothesis cold boot used 2048 MiB, two cores, and SwiftShader. At physical 1080x2424 / density 420 (about 411dp), the numeric SOS wrapper rendered 575x575px (0% axis mismatch versus the existing 3% geometry check); the earlier render was 575x747px / 23.025%. Category outer margins were 53px left / 52px right, with all eight category mappings preserved.
- At font scale 1.0, Details Continue is fully visible at pixel bounds `(53, 1957, 1028, 2104)`; the plus/minus controls are 48dp targets and were exercised 1→2→1→Continue→Review without sending. Progress reopened the pre-existing Sep 28 synthetic PENDING record (`retryCount` 4, queue 1); the actual old pending row was reviewed in Saved Reports. No new report, retry, SOS send, queue clear, live API submission, or Oracle write occurred.
- At font scale 1.3, Home, Progress, Details, and Reports wrap readably, and Details scroll reveals the full Continue action. Actual native 360x800 review used a temporary 945x2100 AVD window at density 420. All eight category buttons fit. Details Continue is initially partial; after a small scroll its pixel bounds are `(53, 1837, 893, 1984)` (147px / 56dp high). Progress utility actions also need a small scroll; observed Retry/New report/Home heights are 52/52/48dp. No horizontal clipping was seen. No DOM-width or no-scroll claim is made. Display size was restored to 1080x2424 and font scale 1.0, read back, and the emulator was left at Home.
- The Android was offline for the preserved-queue review (Wi-Fi/data disabled); Metro was tunneled with `adb reverse` on 8081, and Expo `--offline` is tooling-only. HMR retained stale geometry, so Expo was force-stopped/reopened without clearing data before the reviewed render. This was not a fresh offline submission or online-delivery/SENT test.
- Command Center typecheck, full lint, 106 tests across 18 files, and `git diff --check` all exited `0`; the test run began at 19:16:34 Asia/Manila. Six structural tokens match mobile: elevated canvas `#03111E`; surfaces `#06131F`, `#091A28`, `#0C2231`; interactive `#102B3F`; border `#153448`. Canvas, strong border, action/status/text/focus/motion/layout roles were unchanged in that palette slice. Served CSS confirmed the values; ports 8081 and 3001 returned HTTP 200, while API port 3000 had no listener.
- Existing 11 screenshot-baseline changes and the `maxDiffPixels: 30` threshold predate this turn and were not changed or accepted anew. The in-app browser still shows old error data pages; only metadata was read after reconnect due the URL-policy restriction. No alternate browser route was used, and normal owner opening of the HTTP links was requested. No live operator or current 1920px Command Center/browser review is claimed.
- Impeccable informed mobile geometry, spacing, and hierarchy; Taste was excluded from product apps. The skills update was separate maintenance, not the UXP-02 deliverable. Thirty-nine named PNG/XML evidence copies are unaltered and hash-matched; see the [native capture index](../evidence/uxp02/validation.md#native-captures-2026-10-03).
- Full native acceptance, a fresh native SENT/readback/fallback state, actual device-offline/online delivery, physical-phone/TalkBack checks, final owner reference acceptance, current live browser/1920px Command Center/API/operator review, root/Oracle reconciliation, and release review remain open. No cross-app pass, release, full native acceptance, overall parity, or `DEMO_READY` claim is made; SQL Developer setup remains deferred until UXP-02 is complete.

## Earlier 2026-10-03 continuation Run Packet (completed)

The Phase A contrast regression check and Phase B source fix described here are complete. The Oct 4 checkpoint above records current verification and remaining gates.

- Current owner sequencing decision: MOBILE ONLY to reduce PC pressure; continue to Command Center only after the mobile pass. The existing-account login and Docker Desktop authorizations are deferred until that stage. No account recreation, password reset or authorization changes are permitted. Keep secrets out of evidence and output.
- Completed Oct 3 mobile presentation slices: Transmission's large upload-cloud illustration/state emphasis and typography; category display icon/accent updates; lighter category labels and restrained inset navy Home/category surfaces; Details Continue with a centered wrapping label and right-side chevron plus a restrained primary-button highlight. Frozen screen copy, category API mappings, queue/status logic, callbacks, navigation, and touch semantics remain intact. Parent independently checked the mobile source, full affected checks, and native evidence; owner visual acceptance is still open.
- The evidence/checkpoint slice is complete. Sol independently read back 22 PNGs and 24 XMLs and verified all 46 source/target SHA-256 pairs, with zero mismatches. Its captures remain unaltered.
- Phase A packet at that time: emergency-primary pressed-text contrast regression check, mobile only. Its writable path was the new `docs/evidence/uxp02/check-mobile-action-contrast.cjs`. It evaluates the actual theme and primary-button declarations without loading the app, stores, transport, or native runtime. It checks normal and pressed foreground/background contrast against `4.5:1` without asserting exact source text or token equality.
- Phase B permits only changing `primaryButtonPressed.backgroundColor` in `apps/mobile/App.tsx` from `COLORS.dangerBright` to the existing accessible `COLORS.red`. Keep the inset highlight, pressed shadow, ordinary override, shared palette, all callbacks, accessibility labels, navigation and status semantics unchanged. Only one serial Luna writer is allowed; no nested agents or worker polling. Sol reruns the contrast check, mobile typecheck/full tests/lint and Android/web exports, then captures an actual native held press on Details Continue without sending a report. No live API/Oracle write, queue mutation, runtime reset, browser-policy bypass or Command Center action is allowed.
- Phases A and B are now complete: Sol independently verified the expected RED result (`3.391:1`, exit `1`), the unchanged regression check's GREEN result (normal/pressed `4.614:1`, exit `0`), mobile typecheck/30 tests/full lint, and Android/web exports. The first native held capture still showed the old bright red and was rejected as a stale-render diagnostic. After restarting Expo Go without clearing app data, fresh normal/held native surface samples were both `#D92D35`, and release reached Review without sending. Native counter 1/99 and message 250 boundaries were also exercised on the fresh render. Full native and owner acceptance are still open.
- The Oct 4 checkpoint packet allowed writes only to `state.md`, this Run Packet, `docs/evidence/uxp02/validation.md`, and the new evidence directory. It named 24 PNG/XML originals in `C:\Users\Papa\AppData\Local\Temp\resqcity-uxp02-20261003-contrast`. All were copied unchanged with source/target SHA-256 checks. Stale held-press and Android Back/Launcher captures are failure diagnostics, not passes. No source, test, script, asset, runtime, database, dependency, baseline, or tolerance changed in that packet.
- Android Back from Details with the native input method visible returned to the Android launcher; the in-app Back controls separately traversed Details→Category→Home. An owner question is outstanding about wiring Android Back to the same existing action because the current packet freezes navigation behavior. Do not implement that change before the owner's decision. Canonical lifecycle stays `M6_M8_ACTIVE_WIP_VALIDATION`; visual acceptance stays `FAILED_ACCEPTANCE`/open. No mobile pass or Command Center restart is authorized by these partial checks.
- Goal: finish the existing UXP-02 reference convergence, mobile first with a real Android emulator, then Command Center. This is not a new UX milestone.
- Authority: current owner request, canonical state, global operating contract, and `implementation/UXP-02 implementation.md`; the corrected Sep 21 reference below is unchanged. This receipt supersedes the pause and the old Command Center exclusion only. Docker/database mutation and SQL Developer setup remain excluded/deferred.
- Baseline: canonical checkout and `codex/uxp02-visual-unification` confirmed at `61ab5f59e37ad80db12fd4759ae4a3359b87d33b`; preserve every existing dirty change. PRODUCT.md and DESIGN.md contain historical M3-M5 context, not current UXP-02 acceptance authority.
- Classification: STANDARD presentation refinement. Sol owns grounding, worker packets, integration, tests and final visual judgment. One serial `gpt-6-luna` max writer, no Terra, no nested delegation, no worker polling, no parallel writer. Each implementation packet must narrow its exact writable paths and exclusions.
- Completed contrast source/check paths were `apps/mobile/App.tsx` (the single pressed-background binding only) and new `docs/evidence/uxp02/check-mobile-action-contrast.cjs`. Current checkpoint write paths are only `state.md`, this Run Packet, `docs/evidence/uxp02/validation.md`, and byte-preserving named native proof in new `docs/evidence/uxp02/2026-10-04-mobile-contrast/`. No queue/domain, API, Oracle, auth, realtime, dependency/lockfile, test-baseline, screenshot-tolerance, shared theme, image asset or other documentation changes.
- Verification already observed by the parent for the latest mobile implementation: typecheck, full lint, 30 tests across 8 files, Android export, web export, and `git diff --check`, all exit `0`. This evidence update independently verifies every allowed source file exists and every copied source/target SHA-256 matches; the only new command after copying is `git diff --check`. Native renders are evidence of specific layouts/actions, not full native or owner acceptance. Do not send reports to the live API or mutate Oracle.
- Native recovery: previous quick/cold boot failures are preserved. Current host has approximately 6 GiB available RAM (versus approximately 1 GiB at the prior failure). One changed-hypothesis cold boot uses the existing AVD with 2048 MiB, two cores and SwiftShader, without wiping data or loading/saving snapshots. Inspect actual readiness/errors before additional attempts.
- Budget and stop conditions: up to six ordinary repair attempts per bounded slice; change hypothesis with new evidence after repeated failure. Stop at a material/protected boundary or exhausted budget, not at a fabricated visual pass. No commit, push, release, deployment, credential storage or database write is authorized by this packet.
- Current runtime: the task-started Next session and Docker Desktop were stopped; no container/database change occurred. Mobile Metro on 8081 and the existing AVD remain. HTTP 8081 returned the ResQCity page without directory listing; ports 3001, 3000 and 1521 have no listener. Existing in-app browser error pages remain blocked by URL policy, and the owner's normal fresh-link attempt did not load. Do not bypass policy or start Command Center/runtime work before the mobile pass.
- Separately authorized tooling maintenance: the owner approved updating Impeccable and other in-use frontend skills when a supported update exists. Keep hook manifests/manuals/project source unchanged by tooling maintenance; new skill version applies to the next session.

## Historical checkpoint at the pause (2026-10-02)

Five screen/state presentation slices and a sixth static Home-artwork refinement were implemented. Sol reviewed the refined Home at 390x844 and 360x800; fresh typecheck and 30 tests across 8 files passed. Full lint stalled and was cancelled; the subsequent targeted-lint/export chain was stopped for the pause without an accepted exit result.

## Historical pause receipt and pending work (2026-10-02; superseded 2026-10-03)

- At the time, the instruction was not to resume implementation or validation until the owner gave the go signal; that signal arrived on 2026-10-03, and the resumed work is recorded above. No worker remained assigned at the pause. Only the owned validation process tree was stopped; the app preview, user queue, and existing data were left alone.
- Latest Home captures are `docs/evidence/uxp02/2026-10-02-mobile-reference/home-gloss-390.jpg` and `home-gloss-360.jpg`. The asset loaded at 584px, widths matched 390/390 and 360/360, and the live SOS action remained about 220dp. The owner browser queue remained 0; its normal viewport was restored.
- The fresh one-worker mobile suite started at 17:31:00 Asia/Manila and passed 30 tests across 8 files, exit 0. Fresh parent typecheck passed before the guarded chain reached lint. The worker's earlier typecheck session 47109 could not be resumed by Sol and is not accepted as evidence.
- Pending: diagnose and rerun mobile lint, then complete fresh Android/web exports for the newest Home artwork. Earlier successful exports predate this artwork refinement.
- Pending: final reference comparison and owner acceptance for Home, categories, Details, Review, cloud Progress, status readback, and Saved Reports. Preserve factual GPS/network/queue information, actual category mappings, and supported navigation; do not invent battery, map, dispatch, arrival, unit, or ETA data.
- Pending: current native/physical-device rendering, TalkBack, large-text, and true device-offline verification. Two emulator boot failures remain documented; do not reset app data or blindly repeat the failed boot path.
- Command Center and Docker remain excluded until the owner reopens that scope. Full cross-app/root/Oracle acceptance and CP8 release reconciliation remain open. SQL Developer read-only connection setup remains deferred until UXP-02 is finished.
- Progress is local on `codex/uxp02-visual-unification`, HEAD `61ab5f59e37ad80db12fd4759ae4a3359b87d33b`. No commit, push, release, or database write was performed. Any later Git publication requires reconciliation with the owner's current authorization.

The Oct 3 resumed/native checkpoint above supersedes the Oct 2 pause and its pending-state claims for current status/checks only. Individual Oct 2 failures and interrupted results remain preserved as historical facts for traceability.

## Authority and baseline

- Project: `C:\Users\Papa\Desktop\Knowledgebase\Projects\ResQCity`.
- Branch: `codex/uxp02-visual-unification`.
- Starting source baseline: `61ab5f5` (`uxp02-visual-unification`); the worktree already contained unrelated dirty changes, which remain untouched.
- Corrected, immutable visual reference: `C:\Users\Papa\Downloads\ChatGPT Image Sep 21, 2026, 09_20_24 PM.png`. The Sep 23 image is not authoritative for this pass. The supplied reference is viewed in place and is not edited, copied, or used as an application background.
- Canonical state keeps UXP-02 as a historical sandbox checkpoint with current owner visual acceptance still open. This continuation does not change lifecycle state, release status, or DESIGN.md. `context.mjs` had already run in this session and was not rerun.
- Implementation authority remains `implementation/UXP-02 implementation.md`; its Home guidance prohibits unsupported battery/GPS/network claims, requires static restrained SOS rings, and preserves real data and navigation.

## Execution contract

- Classification: STANDARD, presentation-only, serial mobile reference convergence.
- Topology: one serial writer; Sol performs read-only rendered review and integration validation. No nested delegation or parallel writer.
- The completed Home pass is retained. This follow-up changes presentation JSX/styles in `apps/mobile/App.tsx`, category display vocabulary/icons/accents in `apps/mobile/src/category-options.ts`, and only the stale display-label expectation in `apps/mobile/src/category-options.test.ts`. The test's supported API-mapping assertions are unchanged. The deterministic generator now emits both `sos-home-hero.png` and `transmission-rings.png`; this packet records scope and evidence. The shared semantic theme is unchanged by this continuation.
- A factual snapshot with all zero counts remains available because Home now relies on the existing `operationsCountsAvailable` signal rather than requiring a positive count. No submission, queue, status-mapping, or `getTransmissionPresentation` logic was changed.
- Other domain logic, APIs, database, auth, Docker, Command Center, tests beyond the one display expectation, baselines, dependencies, lockfiles, global manuals, and Git history are excluded.
- The Luna writer did not launch a server, browser, or emulator. Sol separately reviewed the mobile app in an isolated anonymous Playwright session and made two bounded native boot attempts. The owner's in-app browser stayed on Home with Queue `0`. Sol closed the disposable Playwright session after capturing evidence. The mobile pass did not touch Command Center or Docker. It made no real API or database write. No commit, push, release, or deployment was authorized or performed.

## Home intent and invariants

- Match the reference's near-black navy canvas, wordmark-only Home header, 48 dp saved-reports bell, calm factual status panel, glossy red SOS focal control, quiet-mode pill, centered three-column status group, compact location row, and real primary navigation.
- SOS art is deterministic transparent geometry, not a screenshot: 292 dp maximum composition, with a 220 dp live accessible Pressable at its center. At narrower widths the composition follows the available Home content width. The button text, labels, accessible action, category transition, and save-before-send behavior stay live and unchanged.
- The visible “Readiness” heading is removed; its group name remains available to assistive technology. GPS, Network, and Queue remain the only status fields, with truthful current values and detail text retained in each card's accessibility name.
- “Citywide services” is a collapsed, 48 dp native disclosure by default; expanding it reveals only the existing Quezon City snapshot values or existing loading/unavailable message.
- Existing location truth, demo-location warning, silent-mode behavior, report badge, and SOS / Progress / Reports destinations remain intact. No fake address, GPS-active claim, 4G claim, battery percentage, ETA, marketing slogan, new destination, or fake progress is added.
- Scroll and native text scaling remain available; no fixed-height Home composition or continuous animation is introduced.

## Remaining-screen presentation pass

- Non-Home back headers use the near-black canvas, compact spacing, quiet unfilled 48 dp controls, and preserve their current navigation callbacks.
- Category tiles keep all eight keys and API mappings, with reference-oriented display labels and semantic icon accents. Utility Outage remains available; no API type is added.
- Details uses dark coordinate and message surfaces, a clear but explicitly non-map coordinate display, and preserves demo/unknown GPS truth, accuracy text, people bounds, character limit, field errors, media-unavailable copy, and review flow.
- Transmission uses a deterministic transparent 260 dp ring/crosshair geometry PNG with a live accessible cloud core. The existing factual state presentation, persistence, retry behavior, and persistent Progress destination remain unchanged; no dispatch, help, or ETA claim was added.
- Report readback is labeled “Report status,” not “Incident status.” The centered title/support/reference and connected timeline retain the current confirmed/readback stages and mark dispatch, travel, arrival, and resolution as awaiting. Reports retain their actual records and retry/open actions with calmer surfaces and unboxed status icons.
- The emergency primary action remains red. Ordinary actions, location/details panels, report metadata, and status rows use dark surfaces and restrained blue accents. Live labels, copy, status behavior, and touch actions remain in React Native nodes; geometry PNGs contain no UI screenshot or user-reference pixels.

## Third render-driven refinement

- SOS core geometry now uses the requested deep red vertical gradient, a narrow bright rim and a restrained gloss/halo; outer red rings use lower-alpha strokes. The live core remains a 220 dp Pressable inside the 292 dp composition.
- Transmission geometry now includes a dark radial navy-blue core glow, thin bright cyan ring at the 98 dp radius, quieter outer radii, and faint full horizontal/vertical crosshairs. The live cloud stays white and the React Native core fill is transparent so the generated geometry remains visible.
- Medical and Fire category labels wrap into the reference's two-line form at 16/22 typography. The explicit button accessibility labels, category keys, and API mappings do not change.
- Progress now has a quiet 48 dp Home control using the existing back callback; Reports keeps its brand header. Confirmed timeline markers are filled blue with white checks; future markers remain hollow and muted under the existing status selectors.
- Ordinary utility buttons explicitly suppress inherited red shadow/elevation so pending retries remain flat and dark outlined.

## Fourth render-driven Transmission repair

- The PNG's inner cyan ring is at a 98 px source radius (49 dp at the 2× asset scale), aligned to the edge of the live 98 dp cloud core. A low-opacity navy fill fades inward from that ring; the 132/178 px rings are subdued and the 216/248 px outer rings are faint. The crosshair remains static and full-width/height, with no separate outer halo.
- `TransmissionRings` uses a local presentation-only boolean set by `Image.onError`. Only then does it replace the failed image with nested, restrained native View rings around the same live white cloud. A successful image renders no fallback geometry, and no prefetch or retry/network effect is added.
- The wrapper's existing accessibility image label and all status/transport selectors remain unchanged.

## Fifth render-driven queued-density repair

- The queued report panel now uses three factual status rows with a 36 dp minimum; the 14 dp row typography remains intact and rows grow when values wrap. The persisted retry history remains visible as a compact `Previous retries` caption using the existing `QueueRecord.retryCount` field.
- The standalone Retry action remains unchanged at its existing touch size. `New report` and `Return home` now share a wrapping two-column utility group; both retain their labels, accessibility names, and callbacks, with a single-column fallback when width or text scaling requires it. The screen remains scrollable and no fixed height was introduced.
- The asset-error fallback's nested ring view indentation was corrected. No ring artwork, state selector, queue behavior, or other screen was changed in this follow-up.
- `pnpm --filter @resqcity/mobile typecheck` — passed.
- `pnpm --filter @resqcity/mobile lint` — passed (the process exceeded its initial 30-second wait and exited successfully on the one bounded poll).
- `pnpm --filter @resqcity/mobile test` — 8 files, 30 tests passed.
- `git diff --check` — passed after the packet update.
- At the time this fifth-slice packet was drafted, Sol's fresh layout review and native proof remained pending. The later mobile-only evidence below supersedes that pending web-review status. Native proof remains open.

## Sol's mobile-only verification on 2026-10-02

Sol's fresh mobile typecheck, lint, tests, Android export, web export, and `git diff --check` all exited `0` at 14:20:20 Asia/Manila. The test run passed `30` tests across `8` files. These results supersede the earlier 12:24 mobile check.

### Rendered layout and reference measurements

Sol reviewed the final Home, Category, Details, and Review screens at `390x844` and `360x800`. Measured document widths matched both viewports. No horizontal overflow appeared. All tested actions fit at `390x844`. At `360x800`, utility actions need a small vertical scroll; the existing scroll view remains available.

The rendered wordmark measures `29px`. The live SOS action measures `220dp`, and tested actions are at least `48dp`. Category icons measure `44px`; category labels use two lines at `16px`. The Details input accepts `250` characters, and the people count ranges from `1` to `99` in the actual UI/source.

The sole reference for this continuation is `C:\Users\Papa\Downloads\ChatGPT Image Sep 21, 2026, 09_20_24 PM.png`. The Sep 23 image is not authoritative. The user reference remains in Downloads and was not copied into the repository. Captured app states are linked in [UXP-02 validation evidence](../evidence/uxp02/validation.md).

### Mocked flow and asset fallback

The disposable anonymous Playwright session `uxp02-mobile-isolated-20261002` intercepted or blocked all `/api/**` requests. It saved an offline synthetic SOS as `PENDING`, then Home to Progress retained the queued view. A prior online reload check retained its synthetic record. A mocked status sequence showed `RECEIVED`, then `VERIFIED`, while four future timeline stages remained `Awaiting`. After the final density repair, the third synthetic record reopened through Home to Progress. Populated Reports showed three synthetic records, one pending and two mock-sent. No real API or database write occurred.

The owner's actual in-app browser stayed on Home with Queue `0`; no owner submission was made. Sol closed the disposable session after captures. No user profile reset or queue clearing occurred. The prior Sep 28 synthetic native queue remains preserved.

Sol rendered the normal Transmission artwork, a forced `404` with local View-ring fallback, and the natural offline first-visit asset failure captured before the fallback repair. The repair adds no transport or prefetch behavior. Expected mock `503`, offline asset, forced `404`, and intermediate HMR errors occurred, so the console is not reported as clean.

### Native attempts and remaining gates

Quick boot returned `DEAD_OBJECT`. Cold boot reached `bootcompleted`, then Android System UI stopped responding before the app opened. Sol stopped the emulator without resetting app data. The [System UI failure capture](../evidence/uxp02/2026-10-02-mobile-reference/native-system-ui-anr.png) documents the failed attempt, not native app acceptance.

Physical-phone, TalkBack, large-text, true device-offline, and current native checks remain open. The mobile pass did not touch Command Center or Docker. Complete Command Center, root, Oracle, and release gates remain open. `apps/api`, `database`, `apps/mobile/src/sos`, and `pnpm-lock.yaml` are unchanged. Current owner visual acceptance is `FAILED_ACCEPTANCE`/open. No reference parity or `DEMO_READY` claim is made.

## Throughput and measurement checklist

- [x] Reconciled canonical checkout, branch, baseline commit, and existing dirty-worktree boundary.
- [x] Viewed the corrected Sep 21 reference and read the relevant Home, Details, Review, and Transmission implementation guidance.
- [x] Implemented Home and remaining mobile presentation refinements, including the all-zero snapshot availability correction.
- [x] Reran the deterministic artwork generator; Home PNG decoded as 584×584 RGBA with transparent corner pixels, an opaque core, and the new narrow bevel/gloss samples. `transmission-rings.png` retained SHA-256 `04B98ABB0982CEB6219E958190F7D8AC9035ED9F98FCEA030F2A0DB2418494A2`; no user-reference pixels are embedded.
- [x] Mobile typecheck, lint, and tests (`8` files / `30` tests) passed in the 14:20 checkpoint before the sixth artwork refinement. The test run started at 14:20:20; the other checks and exports exited successfully afterward.
- [ ] Post-refinement `pnpm --filter @resqcity/mobile typecheck` has no exit result: session `47109` was still active after one bounded 30-second wait. Lint, tests, and exports have not been rerun after this asset change.
- [x] Read-only `git diff --check` — passed after all in-scope text updates.
- [x] Sol reviewed Home, Category, Details, and Review at 390x844 and 360x800 and checked rendered widths and touch targets before the current SOS artwork refinement.
- [x] Sol checked normal Transmission artwork, a forced-404 fallback, and the natural offline first-visit failure in the isolated browser.
- [x] Sol saved the selected pre-refinement captures and recorded `FAILED_ACCEPTANCE`/open without inferring reference parity from mocked browser behavior.
- [ ] Native proof remains open after two bounded boot attempts stopped before the app opened. Do not treat source checks or mocked browser behavior as native acceptance.
- [ ] Sol's independent render of the current SOS artwork, owner visual acceptance, and reference parity remain open.

The sole Sep 21 reference path is recorded above. Sol measured a 29px wordmark, a 220dp live SOS action, actions at least 48dp, and 44px category icons with two-line 16px labels. The 360x800 layout needs a small vertical scroll for utility actions but has no horizontal overflow. The 19 copied evidence images were hash-matched to their originals by Sol; copies are not new reference input, and the Home captures predate this artwork refinement.
