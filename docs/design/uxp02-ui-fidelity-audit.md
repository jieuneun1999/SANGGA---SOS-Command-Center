> **HISTORICAL UXP-02 fidelity audit — 2026-10-26 notice.** Its earlier mobile reference, candidate artwork, screenshots and routing advice are research/validation history. They are **not approval of the current Blackened Navy design**, nor evidence that the new direction is coded. For the next UI phase follow [current design index](./README.md), [Blackened Navy direction](./ResQCity_Blackened_Navy_Visual_Direction_v1.md), and [frozen screen structure](./ResQCity_Frozen_Screen_Structure_v1.md). Preserve this audit's historical findings unchanged.

---

# UXP-02 UI fidelity capability audit

**Date:** 2026-10-04

**Scope:** Existing Codex skills and project tools relevant to continuing the mobile SOS reference pass.

**Reference:** `C:\Users\Papa\Downloads\ChatGPT Image Sep 21, 2026, 09_20_24 PM.png` (first phone, SOS treatment only).

**Decision:** Keep the current tools, add no skills, and make the reference comparison report an explicit step in the active continuation contract.

The owner asked for capability coverage rather than a larger skill count. The current mobile UI already has a bounded React Native architecture, design tokens, browser and native capture options, and a project continuation packet. This audit records the existing overlaps and routes them without changing installed skills or global configuration.

## EXISTING RELEVANT SKILLS AND CAPABILITIES

- **Impeccable 4.5** — installed; use for the final native visual polish pass after reference geometry and hierarchy are established. Its craft floor was read for this task.
- **`ui-skills-root`** — installed; routes UI work to the smallest relevant set of design skills.
- **`design-taste-frontend` (Taste)** — installed for general visual direction, but its stated scope excludes dashboards and multi-step interfaces. Keep it installed globally and skip it for this multi-screen mobile flow.
- **Imagegen** — installed; the built-in generator supports isolated transparent artwork. It was used only for the SOS button candidate, not to reconstruct the app screen.
- **`playwright`, `vercel:agent-browser`, `vercel:agent-browser-verify`, and `browser:control-in-app-browser`** — already available for actual rendered browser inspection and capture. They overlap in browser-driving and visual-check responsibilities.
- **Native Android tooling** — the Android SDK/AVD and a project-local idle-safe UIAutomator hierarchy helper already exist. These are the relevant native capture path, not a missing skill.
- **Existing app architecture and guidance** — reusable React Native screens/components and theme tokens already bound implementation. Architecture and maintainability guidance is present; there is no reason to add a modularization skill for this pass.
- **UI UX Pro Max** — not found in the current visible skill catalog or inspected skill roots. This audit makes no claim about availability outside those locations.

## OVERLAPS FOUND

- **Taste, Impeccable, and UI UX Pro Max** address broad design quality, hierarchy, polish, and usability. For this bounded mobile reference continuation, use Impeccable for the final polish pass; skip Taste because of its stated scope and do not install a substitute for UI UX Pro Max.
- **Playwright, agent-browser, agent-browser-verify, and Browser control** can all support rendered browser checks. Keep them available and select one supported path per run. Installing another browser skill would duplicate capture and interaction capability.
- **Screenshot reconstruction candidates** overlap with the existing project architecture and current reference-driven workflow. The official OpenAI `product-design/skills/image-to-code` material inspected upstream refers to sibling `index`, `user-context`, `design-qa`, and plugin resources, and assumes a new prototype/runtime. Installing that skill by itself would not provide a clean, self-contained addition; installing the companion stack would exceed this task's demonstrated need.
- **Krowli visual-parity** uses a standalone Vite/bash/headless-Chrome component harness. That duplicates the available render/capture routes and does not provide a stronger automated pixel metric for this native app and authored iOS poster comparison.
- **Ixe1 ui-from-image** was not verified as available: the main-tree lookup returned 404. Do not install an unverified candidate.
- **screenshot-to-modular-code** overlaps with existing bounded components, theme tokens, and architecture guidance. Retain its modularity concept in the workflow without adding another skill.
- **ui-image-to-code-studio** is optional and has no demonstrated benefit for the current bounded asset/reference work.
- The existing Poteto visual-parity playbook is designed for a migration where both implementations should produce the same visual result. The current authored iOS poster and truthful Android app have legitimate platform and data differences, so a zero-diff claim would be invalid here.

## MISSING CAPABILITIES

- The missing capability is execution discipline, not capture software: each fresh reference pass needs a **matched-view comparison report** naming the screen and viewport, the largest visible deltas, and whether each is a fix or a truthful/platform-specific difference. This packet now requires that report; fresh evidence still needs to be recorded by the parent.
- Screenshot and runtime capture are not absent capabilities. A fresh verification attempt is currently blocked: parent reported `No browser is available`, a timeout while recovering the supported browser list, and a tool-policy rejection of the combined AVD/local-server command. No policy bypass was attempted; a fresh native render and HTTP check are pending.
- No automated pixel-difference tool is approved or needed for a poster-to-native comparison with legitimate content, platform chrome, and navigation differences. Visual comparison remains a documented human review step, not an invented percentage score.

## KEEP

- **Impeccable 4.5** for final native visual refinement.
- **`ui-skills-root`** for routing.
- **`design-taste-frontend` (Taste)** installed for appropriate general-design work, but not routed to this multi-step mobile task.
- **Imagegen built-in mode** for isolated bitmap assets when needed; preserve its alpha and keep generated artwork separate from live UI text and behavior.
- **`playwright`, `vercel:agent-browser`, `vercel:agent-browser-verify`, `browser:control-in-app-browser`, Android SDK/AVD, and idle-safe UIAutomator helper** for their respective rendered-browser and native-evidence roles.
- **Existing component, token, and project continuation guidance** for maintainable implementation and truthful product behavior.

## ADD

- **None.** No new skill, plugin, or Codex configuration change is justified by the current capability audit.

## SKIP

- **UI UX Pro Max:** not found in the visible catalog/inspected roots; do not install without a verified source and a concrete gap.
- **OpenAI image-to-code and its companion prototype/design stack:** not a self-contained fit for the existing mobile app; it assumes a new prototype/runtime and companion resources.
- **Krowli visual-parity:** duplicates current capture paths and does not add a stronger comparison metric for this platform/reference pairing.
- **Ixe1 ui-from-image:** availability was not verified because the main-tree lookup returned 404.
- **screenshot-to-modular-code:** overlaps with existing components, tokens, and architecture guidance.
- **ui-image-to-code-studio:** optional, with no demonstrated benefit.
- **Taste for this task:** the installed skill explicitly excludes multi-step interfaces.

## FINAL ROUTING

- **Existing native UI with an approved reference:** read the active continuation packet and current app structure; extract visual invariants and truthful deviations; implement only the assigned mobile slice; compare a fresh capture of the same view/viewport; write the largest deltas and their dispositions into the receipt; use Impeccable only for final polish after the geometry and hierarchy pass.
- **Browser verification:** parent selects an already available supported browser path when it is usable. Preserve a policy denial and report unavailable access; do not route around it.
- **Native verification:** parent uses the existing AVD and idle-safe hierarchy helper when supported. Native screenshots and hierarchy readbacks remain distinct evidence from browser captures and old baseline images.
- **New interface without a supplied reference:** route through the existing design skills according to task scope; do not invoke screenshot reconstruction tools unnecessarily.
- **Reference comparison:** compare the SOS circle, dark field, red rim/gloss, and ring treatment. Separately record valid differences: the app's three destinations (SOS, Progress, Reports), Queue rather than unsupported battery telemetry, truthful GPS/network/location warnings, Android system chrome, and the current neutral Progress pulse. Do not introduce iOS-only navigation, battery/4G/GPS claims, or unsupported dispatch/ETA states.

## CHANGES MADE

- Added this audit and documented a matched-reference comparison report in the active continuation packet.
- Generated one SOS artwork candidate and used the one allowed focused edit. The exact edited PNG was copied to `apps/mobile/src/theme/assets/sos-home-fidelity-candidate.png`; it is not wired into app code and remains unapproved because its broad textured halo is still stronger than requested.
- No skill/plugin installation, global configuration edit, app source change, test change, or state-file change was made.

## TEST

- No automated tests or application runtime were run for this asset-and-documentation slice.
- Visual inspection found the final candidate is square and centered, with no text or phone shell. Read-only PNG inspection reported `1254×1254`, corner alpha `0`, center alpha `253`. Source and copied asset SHA-256 values match: `84FAF11A6CA6F4D41133C8FE5038240765DE92A1554DD63429FDFE221EA7DB16`.
- The candidate still has a broad textured red halo and lacks three clearly separated faint rings. It must not be treated as accepted art or evidence of reference parity.
- Parent-reported runtime evidence for this update: browser lookup said `No browser is available`; supported browser-list recovery timed out; the combined AVD/local-server command was blocked by tool policy with no bypass; the AVD was stopped; Metro startup and fresh native render remain pending. Prior native captures are baseline only.
- Canonical `STATUS` remains `M6_M8_ACTIVE_WIP_VALIDATION`; owner visual acceptance remains `FAILED_ACCEPTANCE`/open. No mobile pass, parity, `DEMO_READY`, or release is claimed.
