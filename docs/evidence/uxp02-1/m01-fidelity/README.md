# M01 approved-image fidelity follow-up

Owner requested direct assessment of the approved PNG, a noticeable blended background and removal of Citywide services. This follow-up continues the existing dirty branch/worktree without committing, pushing, merging, or changing another screen. Android/Expo Go validation remains deferred.

## What the actual image shows

The [approved first-phone crop](../../../design/references/citizen-mobile-blackened-m01-crop.png) has a near-black field with blue-black cloud-like tonal variation above-left of SOS and below it. Its strongest visible atmosphere occupies empty space. The earlier implementation concentrated its very faint single gradient at Home 50%/40%, behind the opaque SOS button. That explains the almost-flat visible background. The reference has only the compact Location/Network pair in the lower information band; Citywide services is not present.

The owner explicitly approved removing the optional Citywide presentation. Its disclosure, local expansion state, unused count calculations, ContextMetric component/count helper and related styles are removed. The existing App data owner and operations-fetch lifecycle are preserved to avoid changing API behavior in a visual task. Home still receives the existing data props through its original interface; it no longer renders them. No new architecture or route was introduced.

## Implemented comparison

| Element | Before | Current source/render |
|---|---|---|
| Background | One almost-hidden centered gradient | Three editable, soft radial layers above-left, below-left and lower-right. Graphite base is unchanged; the visible color falls smoothly into it. No bitmap wallpaper, photo, white blur or new dependency. |
| Citywide services | Visible bottom row with expandable content | Removed from Home and verified absent in the actual DOM/accessibility tree. |
| SOS placement | Lower rows competed for space | Button center is 44.56% of the 891 px viewport height, close to approximately 44.8% in the reference crop. Diameter remains 243.6 px, 59.27% of viewport width. |
| Supporting information | Status panels followed by extra service row | Location/Network sit lower with more negative space; queue and quiet controls remain compact and functional. |
| Color/material | The owner liked the prior near-black/matte red palette | Preserved. No pale highlight or outer SOS glow was restored. |

At three normalized background positions, actual saved image samples are:

| Position | Approved reference RGB | Before RGB | After RGB |
|---|---|---|---|
| 22%, 18% | 3,15,26 | 7,10,15 | 5,17,29 |
| 15%, 28% | 7,17,31 | 7,10,15 | 5,17,29 |
| 17%, 67% | 4,16,28 | 10,13,20 | 5,17,29 |

These are sampled background pixels from the cropped PNG and actual JPEG captures at normalized positions. They demonstrate the visible blue-black tonal change, not exact image equivalence or a complete perceptual score. [Raw samples](background-samples.json) preserve the measurement. Different aspect ratios, operating-system chrome, real GPS state, fonts and tap-to-report copy remain deliberate/unverified differences.

## Fresh actual captures

- [Before, 411 by 891](before-411x891.jpg).
- [After, 411 by 891](after-411x891.jpg).
- [After, 360 by 740](after-360x740.jpg).
- [Offline, 411 by 891](after-offline-411x891.jpg).

All four were opened/inspected. Browser network emulation was restored online, with the [phone preview](http://localhost:8082/) left on Home at 411 by 891. The current owned Metro session is 37272; stop only that session when review ends. It runs in CI mode, requiring restart after source edits. Native gradient rendering is not verified by these web screenshots.

## Validation and boundary proof

Existing installed local binaries ran the package-script equivalents. Typecheck and lint exited 0. Vitest passed 61 tests across 9 files at 15:45:34 Asia/Manila. Android export exited 0 with 727 modules and 20 assets, final bundle `index-87aaaf853ab2bee251152a4b85e14031.hbc`. The existing action contrast check passed 4.614:1 in normal/pressed states. Home SOS text remains 5.168:1. `git diff --check` passed.

The source-boundary checker passed with 36 unaffected functions, 223 unchanged non-Home styles, unchanged App state/effects/requests/navigation and unchanged shared theme. The count is two lower than the earlier 38 because the owner-authorized removal deleted the Home-only ContextMetric and countResponderTypes helpers. Those names are explicitly identified in the checker, and new assertions require them and the Citywide view to remain absent. No screenshot threshold or contrast requirement was weakened.

Actual web interaction proved SOS opens the existing eight-category flow and Back returns Home. Offline presentation updates truthfully and returns Online. The 360 by 740 view has no horizontal overflow, and all measured controls are at least 48 by 48 CSS px and fully within the viewport. No report was sent, retried, fabricated or deleted. [Browser observations](browser-checks.json) and [source receipt](source-receipt.json) bind the result to the actual source.

## Method and result

The actual full PNG, isolated first-phone crop, real current browser capture, computed styles, sample colors and relative geometry were inspected under the canonical Craft Guide's approved-image route. Editable React Native components/gradients implement the result. Pstack Refactoring, Model the Domain, Laziness Protocol and Prove It Works plus Impeccable native/Operate guidance from this conversation remain the execution method. No generated substitute reference, additional design router, agent, model panel or extra worktree was used.

One material implementation/render correction reached the visible target in this follow-up. The final compact/offline inspection found no further material change to make. Specification review passes the requested M01 web scope; engineering-quality self-review confirms no architectural drift or unrelated redesign. This is self-review, not independent review. Exact visual acceptance belongs to the owner; native Expo Go remains pending.

M02-M07, Command Center, API, Oracle, n8n, dispatch and M9 remain unchanged. Existing Q4 limitations and original dirty work remain preserved. Stop at M01.
