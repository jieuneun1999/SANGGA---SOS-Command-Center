# Mobile UI reference, M01 to M07

Latest available screenshots of the implemented Blackened Navy mobile UI, collected here on 2026-11-01. All seven screens are shown below.

The phone captures are from the owner-approved 2026-10-26 checkpoint. M03, M05 and M07 use the newer 2026-10-29 web integration captures. These dates describe existing captures, not a new render or device test. All images are already committed, and none were changed for this gallery.

## SOS reporting flow

| M01 · SOS Home | M02 · Emergency Category | M03 · Location and Details |
| --- | --- | --- |
| <img src="../evidence/uxp02-1/physical-integration/published/m01-home-redacted.png" width="260" alt="M01 SOS Home with the red SOS action and bottom navigation"> | <img src="../evidence/uxp02-1/physical-integration/published/m02-category-redacted.png" width="260" alt="M02 with all eight emergency categories"> | <img src="../evidence/m6-m8-functional-e2e/rendered/m03-real-flow.png" width="260" alt="M03 with the geographic demo map, people counter and description"> |
| Android · 2026-10-26 · Redacted copy | Android · 2026-10-26 · Redacted copy | Web · 2026-10-29 · Synthetic demo location |

| M04 · Review SOS | M05 · Progress and Transmission | M06 · Saved Reports |
| --- | --- | --- |
| <img src="../evidence/uxp02-1/physical-integration/published/m04-review-redacted.png" width="260" alt="M04 payload review with Edit report and Send SOS actions"> | <img src="../evidence/m6-m8-functional-e2e/rendered/m05-real-api-outage.png" width="260" alt="M05 queued report with cloud indicator and retry action"> | <img src="../evidence/uxp02-1/physical-integration/published/m06-sent-redacted.png" width="260" alt="M06 saved report history with a sent report"> |
| Android · 2026-10-26 · Redacted copy | Web · 2026-10-29 · Actual local API outage | Android · 2026-10-26 · Redacted copy |

| M07 · Report Detail and Status |
| --- |
| <img src="../evidence/m6-m8-functional-e2e/rendered/m07-real-verified.png" width="260" alt="M07 confirmed Received and Verified, with later stages awaiting"> |
| Web · 2026-10-29 · Oracle-backed synthetic report |

## Additional states

| Screen | Existing captures |
| --- | --- |
| M03 keyboard open | [Android keyboard and Continue](../evidence/uxp02-1/physical-integration/published/m03-keyboard-redacted.png) |
| M05 transmission | [Queued](../evidence/uxp02-1/physical-integration/published/m05-queued-redacted.png), [offline](../evidence/uxp02-1/physical-integration/published/m05-offline-redacted.png), [sent](../evidence/uxp02-1/physical-integration/published/m05-sent-redacted.png) |
| M06 history | [Empty](../evidence/uxp02-1/physical-integration/published/m06-empty-redacted.png), [pending](../evidence/uxp02-1/physical-integration/published/m06-pending-redacted.png) |
| M07 phone status | [Verified on Android](../evidence/uxp02-1/physical-integration/published/m07-verified-redacted.png) |

Phone images retain their disclosed privacy masks. The web images use synthetic data and demo geography. Different viewport sizes and selected categories reflect the original test captures. Mobile still displays the ResQCity branding shown here.

[Phone capture provenance](../evidence/uxp02-1/physical-integration/published/redaction-manifest.json), [approved mobile checkpoint](../evidence/uxp02-1/checkpoint-2026-10-26/README.md) and [newer functional results](../evidence/m6-m8-functional-e2e/RESULTS.md) describe the original evidence. Later citizen stages remain awaiting. This gallery adds no functional or native acceptance claim.
