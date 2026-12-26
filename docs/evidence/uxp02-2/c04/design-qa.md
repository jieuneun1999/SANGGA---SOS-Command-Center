# C04 reference comparison and scoped design QA

Final result: passed for scoped review handoff. Owner visual acceptance remains pending.
Review mode: DEGRADED single-context, not independent review or pixel-equivalence certification.

## Compared artifacts

- Source: `reference-owner-supplied.png`, exact copy of the owner's 1672 x 941 master, SHA-256 `43cac74de17283a479d28931c60340afb341f52753e2cc318f36fda8c93b3f50`.
- Implementation: `final/c04-approved-1920x1080.png`, actual production-build browser capture at 1920 x 1080 CSS pixels and density 1, selected Approved dispatch with isolated synthetic records.
- Combined full view: `final/comparison.png`. The reference is normalized to 1920 x 1080 for composition comparison; this tiny aspect adjustment is not a pixel-diff gate.
- Focus view: `final/comparison-assignment.png`, labeled crops comparing assignment typography, labels, icon placement, dividers and materials. Both source and implementation were opened together, not judged from filenames.
- Responsive confirmation: actual 1680 x 945, 1440 x 900 and 1024 x 768 captures in `final/`.

The review is saved in the existing evidence directory rather than creating a competing root design-authority file. Existing fonts, approved brand assets and the actual Mobile category glyphs are reused; no replacement identity or generated UI raster is introduced.

## Findings and correction

- Initial P2: broad panels hid too much atmospheric depth. Corrected at the shell/material owners by reducing standard panel opacity and adjusting broad diffusion. Confirmation remains near-black, with perceptible upper-left/central navy and crisp foregrounds, without glass blur or saturated blue wallpaper.
- Initial P2: allocation entries did not fill the available row when fewer than four existed. Corrected with a count-responsive allocation grid.
- P2: compact desktop allocation content extended below the viewport. Measured 938.125px bottom at a 900px viewport, then used an isolated footprint probe rather than another blind spacing adjustment. Redundant section explanations/type repetition are omitted at compact desktop widths; actual type remains in header/facts. Final 1920/1680/1440 allocation bounds pass the same strict viewport assertion; no tolerance increase or hidden actual payload.
- Functional presentation correction: missing snapshot data previously showed zero total. The final indeterminate count is verified during true pending/error fixture responses and recovery.
- Verification-path correction: C02's background assertion moved to the shared shell, retaining the exact three-gradient requirement and adding an explicit no-competing-page-background assertion.

## Required fidelity surfaces

**Typography.** Existing product sans family, tabular times, restrained heading scale and metadata hierarchy are coherent with C01-C03. Dynamic references/titles retain full values through wrapping or row-title hints. The image's exact font rasterization is not claimed. Inputs, primary action and register hierarchy remain legible at all exercised widths.

**Spacing and layout.** The roughly 35.5% grouped register and dominant selected pane match the master relationship. Assignment/context, lifecycle/action and full-width allocations preserve reference ownership. Fixed badge tracks prevent row wobble. Desktop confirmation shows full allocation panels; the 1024 layout prioritizes the action and safely scrolls supporting detail. C03's existing fit/alignment assertions pass, with no composition changes.

**Colors and tokens.** The intentionally rejected blue intensity is reduced. One shell canvas and standard/raised/selected materials replace per-page atmospheric ownership. Semantic category/status colors remain accompanied by text. C04 and C02 Axe report zero violations in their exercised captures. This is not full manual accessibility certification.

**Images and icons.** Supplied approved SANGGA assets remain unchanged. Category masks use the existing Mobile glyph assets, including Fire, Medical, Traffic and Natural Disaster. Ordinary interface icons use the installed Phosphor family. No fabricated map, routing, decorative scene, new raster logo or placeholder image is introduced. C01 MapLibre source/camera/marker files remain unchanged.

**Copy and content.** Actual snapshot/detail fields replace illustrative records. Resource names require an inventory lookup; unresolved records show an inventory ID. Dispatch Activity uses real returned events rather than invented notes. Requested is labeled truthfully, stage timestamps require HISTORY evidence, future stages await, and the action does not promise responder notifications.

## Accepted implementation constraints and remaining review

- Existing Search/Status are functional. Type/Date controls are intentionally absent rather than decorative additions.
- Existing Incidents register navigation remains the linked-incident destination; no new selected-record URL contract is invented.
- Resource quantities/statuses and assignment names vary with actual data. Three synthetic allocations and nine fixture dispatches are not claimed to be the image's four resources/eighteen records or live Oracle values.
- Dark-cobalt action styling follows the frozen Blackened Navy ordinary-action direction rather than the reference's bright azure fill.
- C05-C07 preserve their existing content, so their future individual redesigns remain outside this review.
- The fixture's Realtime issue is an honest isolated Socket.IO limitation. The application retains its real provider; live dispatch mutations are not executed.
- Broader text scaling, manual assistive technology and arbitrary production-content extremes remain open.

No remaining observed P0/P1/P2 issue blocks this scoped handoff. Atmosphere strength and final visual acceptance belong to the owner. No new design phase starts automatically.
