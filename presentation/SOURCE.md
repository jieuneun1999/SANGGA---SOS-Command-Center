# ResQCity final authoring sources

The final downloads are in [DELIVERY.md](DELIVERY.md). This index identifies the latest editable production inputs, rather than earlier renders. The application remains M6-M8 WIP with visual acceptance open.

## Final film

The canonical editable composition is [index.html](video/brag-fluidity-2026-10-07-232101/composition/index.html), alongside `hyperframes.json`, `index.motion.json` and its referenced assets. It contains the final 98-second motion, five mobile crops, aligned SOS pulse, real Command Center recording, all six approved UI images, Oracle proof and the frozen current/planned architecture.

Serve that composition directory locally and use the installed Hyperframes CLI to preview or render `index.html`. The historical intermediate generators, mutation scripts, draft renders and raw QA frame collections are intentionally excluded. Editing or rendering the canonical HTML does not require rerunning those intermediate scripts.

The composition uses GSAP and locally licensed Windows Segoe UI. Font binaries are excluded from Git. On the original Windows machine, the composition's local `assets/segoeui.ttf` and `assets/segoeuib.ttf` already exist. A separate machine must supply licensed matching fonts to those paths or deliberately choose replacements before claiming identical typography. The score and seven-second Command Center recording are included.

The adjacent final delivery, manual-review, encoded-frame audit, continuity, visual-regression, synthetic-map and playback JSON receipts record the Oct 7 checks. The Oct 11 archive verifies their final media hash and source integrity; it does not repeat the original per-frame review.

## Canva presentation

The actual authoring files are in [the final Canva run](canva/rebuild-2026-10-08-004155/README.md). Its `build/` directory contains `build-deck.mjs`, `finalize-deck.mjs`, `render-final.mjs`, `verify-delivery.mjs` and `authoring-manifest.json`. The exact files are allowlisted despite the general build-directory ignore rule. `outline.json` preserves the narrative and frozen architecture coverage. The final PPTX backup also contains all 21 presenter-note pages.

These builders use the installed Codex presentation runtime, `@oai/artifact-tool`, `sharp` and presentation finalizer utilities. They retain original authoring-machine paths as provenance. [The asset map](../docs/review/2026-10-11-progress/canva-asset-map.json) maps every outline image to its archived repository path and SHA-256. The six images originally read from Downloads are byte-identical to their archived film assets. When moving machines, remap the local root, runtime/skill locations and outline paths using that map. No dependency installation or Canva upload runs automatically from this archive.

The final editable Canva design and directly exported PDF remain the delivery authority. The initial draft, signed upload/thumbnail URLs, connector transaction dumps, generated presentation snapshots and preview batches are excluded. The original Canva README's thumbnail-only limitation is historical; the Oct 8 delivery receipt records review of all 21 pages of the actual exported PDF.

## Wireframes and content evidence

The editable [wireframe HTML](wireframes/source/ResQCity_Wireframes.html), vendor assets and [browser exporter](wireframes/source/render.cjs) produce both grayscale boards. The exporter uses the original local Playwright runtime and installed Edge paths. `render-observations.json` records the original board geometry. Review output paths before regenerating because the script writes board exports and duplicate final copies.

[Frozen-plan coverage](notes/frozen-plan-coverage.md) maps the complete master plan, including planned milestones. Other `notes/` documents record the first Oct 7 artifact pass and are historical. Their older outputs and reference-image names do not replace the final delivery index or latest Canva outline. Native Oracle evidence and read-only SQL are in [the final evidence folder](final/Oracle_SQL_Developer_Evidence/).

For current product status, test results and unresolved defects, use [the repository assessment guide](../docs/review/2026-10-11-progress/README.md).
