# Current Review Evidence — 2026-10-05

This curated set contains six unedited PNG copies prepared for the UXP-02 WIP review and included in the owner-authorized checkpoint for external repository/GPT review only. [sha256.tsv](sha256.tsv) records each original source path and matching source and copied-file SHA-256 values. These captures document appearance and limitations; they do not establish final visual acceptance or a new submission test.

| File | Role and provenance | Limits |
|---|---|---|
| `mobile-home.png` | Native Home capture reused from the preceding local audit; default AVD location, offline. | Home is unaffected by the excluded Q4 keyboard expression. Expo Go gear overlay is visible. |
| `mobile-category.png` | Fresh native Category screen capture; no report was sent. | Presentation evidence only. |
| `mobile-details.png` | Fresh native Details capture with keyboard closed, an existing synthetic 250-character draft, and default AVD coordinates; no submit. | Does not establish keyboard or Continue acceptance. |
| `mobile-progress.png` | Reused Phase P native Progress capture; screen is unchanged by Q1–Q4. | Offline view of the previously sent synthetic report; not a fresh send or status test. |
| `mobile-reports.png` | Reused Phase P native Reports capture; screen is unchanged by Q1–Q4. | Shows existing synthetic report 605; not a fresh submission. |
| `q4-keyboard-limitation.png` | Failed Q4 native keyboard capture from the excluded local experiment. | With the Android keyboard open, Continue remained partially obscured after scrolling. This is not visual proof of the checkpoint source. |

Category and Details were freshly captured into the task's temporary checkpoint folder. Home and Q4 were copied from that folder but reused from the preceding local audit; they are not fresh captures from this validation. Progress and Reports were copied from `2026-10-05-mobile-report-and-home-polish/`. No image was edited or recompressed.

No unmasked Command Center presentation captures were collected; the Live Operations baseline failed at 1680×945 with 16,149 differing pixels after the Overview and five other workspace baselines passed. Twenty-four tests were not run. Masked failure artifacts remain in temporary validation folders and are not copied into this presentation set. The 448 historical evidence paths remain local context. Use this curated index and the [current review handoff](../../../presentation/current-review-handoff.md); older receipt links may point to local-only captures.
