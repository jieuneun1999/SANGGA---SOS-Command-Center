# Owner-selected A + 1 refinement, 2026-10-28

Current local review candidate. This follows the owner's rejection of the independently centered text blocks and explicit selection of layout A plus motion 1, with an additional short delay before the icon. It supersedes the centered-copy presentation in the parent checkpoint. Owner visual acceptance remains pending; canonical lifecycle stays `M6_M8_ACTIVE_WIP_VALIDATION`.

## What changed

COMMAND CENTER, the heading, description and Filipino tagline now share the visible left edge of the SANGGA lettering. The icon remains beside the column. Tighter vertical grouping and responsive heading sizes replace the conflicting centerlines. The tablet brand group shares one capped width, preserving the same alignment rule through narrow screens. Factual copy, original icon/name paths, full S, navy palette and form remain intact.

The shared introduction has a **320 ms authored lead-in** before the symbol entrance. Atmosphere starts first. The underline draws with temporary two-pixel emphasis and one finite light sweep, then returns to the permanent one-pixel line before settlement. SANGGA precedes COMMAND CENTER; existing divider/content/form fades move with the same shared delay. Authored sequence length is approximately 3.3 seconds after image decoding; this is not a promise about network, decoding or total page-startup latency. Both login and restored-session introductions use the same sequence. The ordinary header has no sweep or loop. Skip, resize, reduced motion, narrow layouts and focus behavior remain supported.

## Actual before and after

- [Previous centered composition](../rendered-confirmation/settled-1920x1080.png)
- [Current desktop composition](rendered/settled-1920x1080.png)
- [1680 desktop](rendered/settled-1680x945.png)
- [1440 desktop](rendered/settled-1440x900.png)
- [Tablet](rendered/settled-768x1024.png)
- [Narrow](rendered/settled-390x844.png)
- [Shared header](rendered/header-lockup.png)
- [Normal, unpaused browser playback](normal-playback.webm)
- [Full underline during the controlled sweep sample](rendered/intro-underline-full.png)
- [Divider/content arrival](rendered/intro-divider-fading.png)

The actual renders were visually inspected. Compared with the preceding capture, the descriptor and all supporting text now follow one reading edge, rather than centering beneath different parts of the lockup. The name remains complete and the form retains its hierarchy. No further product correction was needed after the batched inspection. This is single-context design judgment, not owner acceptance or independent review.

## Fresh checks on the exercised source

| Check | Result | Receipt |
| --- | --- | --- |
| Production build, webpack, embedded TypeScript | PASS | `build.txt` |
| Standalone TypeScript | PASS, exit 0 | `typecheck.txt` |
| Affected TS/TSX lint | PASS, exit 0 | `lint.txt` |
| Edge login/session/workspace regression | **9/9 PASS** | `browser.json`, `browser.txt` |
| Mechanical Impeccable scan of login owner | Zero findings; not visual acceptance | `detector.json` |
| Five-size layout and narrow Axe scan | PASS; zero Axe findings in the tested narrow state | `rendered/layout-accessibility.json` |
| Normal playback and settled focus | PASS in isolated browser fixture | `normal-playback.json`, `.txt`, `.webm` |
| Source preservation, whitespace and preview | PASS | `verification.json` |

The geometry driver measures actual visible glyph paths and retains strict sub-1px tolerances. It now checks the **left edge**, because that is the owner-selected layout contract; no tolerance was weakened. At all five widths the subtitle and each supporting text element align within that tolerance, with no horizontal overflow. Tests exercise the initial hidden-symbol lead-in, single visible sweep, permanent settled line, name-before-descriptor sequence, divider fade, interruption, sign-in errors/loading/session/sign-out, restored reload, navigation and reduced motion. No visual golden was regenerated. Business-unit tests were not rerun for this presentation-only change; prior unit results remain historical.

## Capture and tooling limits

The in-app browser tool still reports `Local browser use is disabled in Work settings`. The existing installed Edge/Playwright harness provided the actual browser evidence, without changing global settings. All application traffic in these captures uses isolated synthetic fixtures; no live credentials or operational writes.

The first paused `rendered/intro-atmospheric-lead-in.png` readback showed a stale settled compositor frame despite zero computed symbol/name opacity. It is retained as a **capture discrepancy, not reliable lead-in visual evidence**. Normal unpaused playback was therefore recorded separately and its frames inspected; it shows the empty atmosphere, icon, name, descriptor and settlement in order. Extracted `playback-*.png` files are unchanged frames from that actual video at four samples per second, not fabricated renders. Controlled samples and recording are not native-device or measured FPS evidence.

The first build invocation omitted the previously supported `--webpack` flag and encountered the existing Turbopack external-node_modules-junction restriction. `build-turbopack-unavailable.txt` preserves that tooling failure; the supported webpack build passes without source/dependency/configuration changes. The first local recorder used an unsupported locator method; `recorder-api-correction.txt` preserves that driver-only error, corrected before the successful normal recording. Neither is concealed as a passing run.

## Scope and source binding

`baseline-source.json` and `exercised-source.json` bind 128 relevant inputs. Ten source/test/artwork owners changed; 118 preceding inputs are byte-preserved, none deleted. `verification.json` confirms no input drift after execution; build ID is `EfnOhfv68RrL3g0qC-NCH`. `evidence-manifest.json` hashes selected receipts and captures. Broader prior dirty work remains intact.

No new dependency, runtime blur, fake backend loading indicator, Mobile/API/Oracle/data change, operational action, C07, commit, push or deployment. The preceding 11-hospital source/reference work is untouched. Existing custom-vector reconstruction provenance remains in `public/brand/SOURCE.md`. Broader accessibility and cross-browser acceptance remain open. Preview is kept running at `http://127.0.0.1:3100/facilities` for owner review.
