# SANGGA identity and connected arrival — 2026-10-28

Ready for owner visual review; local and uncommitted. Canonical lifecycle remains `M6_M8_ACTIVE_WIP_VALIDATION`. This bounded owner-requested polish follows C06; it does not begin C07 or replace the frozen design authority.

## Current result

- Preserve the existing icon and SANGGA vector glyphs; expand the name viewport to restore the clipped first S.
- Replace the stretched two-row subtitle with one compact, optically centered COMMAND CENTER descriptor in the existing UI font. SANGGA appears first, followed by the descriptor.
- Draw a line beneath the full SANGGA word and retain it after settlement, interruption and reduced motion. Remove the obsolete separate short stroke beneath the lockup.
- Center the heading, description and Filipino tagline as one readable block; center the capped logo in the tablet layout as well.
- Reuse the exact existing three-radial navy palette and 16-second drift in one shared atmosphere module. A finite opacity arrival connects it to the identity reveal. The operational dashboard background is unchanged.
- Fade the middle divider during 2400–2900 ms alongside the content and form arrivals. Existing skip, resize, focus, pause, hidden-page and reduced-motion behavior remains supported. No new blur, loop, dependency or font.

The actual rendered output was inspected. Impeccable typeset, polish and animate guidance informed the correction; the assessment is **DEGRADED single-context**, not an independent review or owner acceptance. The original vector reconstruction provenance remains in `public/brand/SOURCE.md`; this is not a claim to possess an exact original brand asset.

## Fresh verification

| Check | Observed result | Receipt |
| --- | --- | --- |
| Production build and embedded TypeScript | PASS; build `_IgmuZ028TqXG5WFBA4-J` | `build-complete.txt` |
| Final standalone TypeScript | PASS, exit 0 | `typecheck-complete.txt` |
| Affected TypeScript/TSX lint | PASS, exit 0 | `lint-complete.txt` |
| Browser behavior and motion | 8 PASS; one geometry-driver failure investigated | `browser-complete.json` |
| Final geometry/accessibility confirmation | 1 PASS, no failures | `browser-confirmation.json` |
| Current unique browser coverage | **9 PASS**, no unresolved failure | `verification.json` |
| Whitespace/source preservation/runtime | PASS as recorded | `verification.json` |

The full browser run exercised the final production source. Its sole failed case used a conservative SVG group bounding box, whose transformed empty corners extend beyond visible lettering. The final driver samples 2049 points per glyph path and transforms them into SVG units: visible ink is x=195.7394–758.7005; the conservative box is x=195.7050–769. The strict sub-1px alignment and underline-width thresholds are unchanged. Only this measurement driver changed after the full run; its final confirmation passes all five viewport sizes. No visual golden or acceptance threshold was regenerated or weakened.

Browser checks use isolated synthetic authentication/SOS fixtures, not live credentials or operational writes. They cover name-before-descriptor sequencing, full persistent underline, atmosphere progression, divider fade, settled focus, interruption, reduced motion, hidden/pause behavior, authentication/session flows, workspace transitions and actual loading presentation. The final layout check covers 1920×1080, 1680×945, 1440×900, 768×1024 and 390×844, no horizontal overflow and zero Axe findings in its tested narrow state. This is not full accessibility certification or a measured FPS claim. The preceding 124-unit-test result belongs to C06 follow-up; it was not rerun or relabeled as fresh here.

## Actual rendered evidence

- [Final desktop login](rendered-confirmation/settled-1920x1080.png)
- [Final tablet login](rendered-confirmation/settled-768x1024.png)
- [Final mobile login](rendered-confirmation/settled-390x844.png)
- [Final lockup](rendered-confirmation/brand-lockup.png)
- [SANGGA before descriptor](rendered-complete/intro-sangga-before-descriptor.png)
- [Full underline](rendered-complete/intro-underline-full.png)
- [Divider fading with content](rendered-complete/intro-divider-fading.png)
- [Settled introduction](rendered-complete/intro-final.png)

These are actual Edge application captures. Intro frames are explicitly controlled animation samples, not native-device evidence or a real-time performance measurement. `rendered-confirmation/glyph-bounds.json` and `layout-accessibility.json` record geometry/accessibility measurements. `evidence-manifest.json` binds selected captures and receipts by SHA-256. Earlier `rendered*` folders and browser/build receipts remain historical intermediate iterations; final sources are those linked above.

## Source and boundaries

`baseline-source.json` preserves the preceding C06 follow-up inputs. `exercised-source-complete.json` binds the final 128 component/lib/app/brand/E2E inputs: 13 changed/new, 115 preserved, none deleted. Product inputs are unchanged from the successful final build and motion run; the final test measurement is included. Prior dirty C01–C06 work is preserved.

No Mobile, API, Oracle, hospital reference, dependency, authentication-contract or operational data change in this branding pass. No commit, push, merge, deployment or C07 implementation. Preview remains available at `http://127.0.0.1:3100/facilities`. Remaining gate: owner visual review of typography and the connected introduction; broader assistive-technology and cross-browser acceptance remain separate.


Latest owner-selected refinement, 2026-10-28: the centered-copy layout above is superseded by [A+1 aligned-column evidence](aligned-column/README.md). COMMAND CENTER and all supporting copy share SANGGA’s visible left edge. The intro adds a 320ms lead-in and a single brighter underline draw/sweep before the permanent thin line. Nine fresh browser checks and the supported build/typecheck/lint pass. Original captures/receipts remain dated historical context; owner review remains pending.
