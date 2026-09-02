# ResQCity M2 public-data manifest

This document mirrors every entry in
[`database/seeds/source/manifest.json`](../../database/seeds/source/manifest.json).
The manifest is the source-of-truth for the committed public snapshots: six
official source files, their retrieval metadata, hashes, row counts, and the
normalization/provenance notes below. All six entries have `is_synthetic: false`.

## Retrieval record

The six snapshots were retrieved at `2026-09-02T11:08:53.8612359+08:00`. Each
source file is linked below from the committed
[`database/seeds/source/`](../../database/seeds/source/) directory.

## Official snapshots

### `psa_qc_barangays_2026.csv`

- Dataset code: `PSA_QC_BARANGAYS_2026`
- Publisher: Philippine Statistics Authority
- Title: Quezon City Philippine Standard Geographic Code barangays
- Source: [PSA PSGC barangays](https://psa.gov.ph/classification/psgc/barangays/1381300000)
- As-of date: `2025-07-31`
- Retrieved at: `2026-09-02T11:08:53.8612359+08:00`
- Raw rows: `142`
- Normalized rows: `142`
- SHA-256: `6cd5d9f4089cdd97f06720fa5ca264a51d50a928200e08255a69685809bd88e0`
- Synthetic: `false`
- Snapshot file: [`psa_qc_barangays_2026.csv`](../../database/seeds/source/psa_qc_barangays_2026.csv)
- Normalization/provenance: Official PSA 2024 POPCEN snapshot. PSGC name,
  10-digit code, correspondence code, urban/rural classification, and
  population are retained; only CSV-safe quoting is applied.

### `qc_barangay_districts_2026.csv`

- Dataset code: `QC_BARANGAY_DIRECTORY_2026`
- Publisher: Quezon City Government
- Title: Quezon City Government Directory barangay district mapping
- Source: [Quezon City Government Directory](https://quezoncity.gov.ph/quezon-city-government-directory/)
- As-of date: `2026-09-02`
- Retrieved at: `2026-09-02T11:08:53.8612359+08:00`
- Raw rows: `142`
- Normalized rows: `142`
- SHA-256: `e15a5e67c220a683c41cda233b86e644225b9fd443c117d889da23f6fff6089d`
- Synthetic: `false`
- Snapshot file: [`qc_barangay_districts_2026.csv`](../../database/seeds/source/qc_barangay_districts_2026.csv)
- Normalization/provenance: Official QC directory district sections.
  Directory display spelling is preserved and explicitly reconciled to PSA
  PSGC codes for known variants such as Doña Aurora/Aurora, Siena/Sienna,
  Saint/St., Santa/Sta., Santo/Sto., U.P./UP, and San Isidro Galas/San Isidro.

### `qc_government_hospitals_2025.csv`

- Dataset code: `QC_GOV_HOSPITALS_2025`
- Publisher: Quezon City Government
- Title: Government-Owned Hospitals in Quezon City
- Source: [QC government-owned hospitals guide](https://quezoncity.gov.ph/qcitizen-guides/government-owned-hospitals-in-quezon-city/)
- As-of date: `2026-09-02`
- Retrieved at: `2026-09-02T11:08:53.8612359+08:00`
- Raw rows: `11`
- Normalized rows: `11`
- SHA-256: `098dc7c8b89d8ee8a06fd7f98473200f5db196b453a9b1c2a13c5c2bf70b1383`
- Synthetic: `false`
- Snapshot file: [`qc_government_hospitals_2025.csv`](../../database/seeds/source/qc_government_hospitals_2025.csv)
- Normalization/provenance: All eleven facilities listed by the official QC
  guide are retained with the guide's names, ownership grouping, and official
  address. Hospital codes are stable source-row identifiers; no coordinates or
  capacity claims are added.

### `qc_evacuation_sites_flood_fire_2026.csv`

- Dataset code: `QC_EVAC_FLOOD_FIRE_2026`
- Publisher: Quezon City Government
- Title: QC Evacuation Centers for Flood and Fire
- Source: [QC evacuation centers guide](https://quezoncity.gov.ph/qcitizen-guides/quezon-city-evacuation-centers/)
- As-of date: `2026-09-02`
- Retrieved at: `2026-09-02T11:08:53.8612359+08:00`
- Raw rows: `415`
- Normalized rows: `415`
- SHA-256: `8b888fc1f1b01a8d2bf068775ae68307bea711ba3079d2a40cc773e5afef0574`
- Synthetic: `false`
- Snapshot file: [`qc_evacuation_sites_flood_fire_2026.csv`](../../database/seeds/source/qc_evacuation_sites_flood_fire_2026.csv)
- Normalization/provenance: Every 415 district/barangay/facility rows
  published by the QC guide is retained, including duplicate source rows. HTML
  entities and presentation-only whitespace/zero-width characters are decoded
  or removed; the source page publishes no address or coordinate field.

### `qc_evacuation_sites_earthquake_2026.csv`

- Dataset code: `QC_EVAC_EARTHQUAKE_2026`
- Publisher: Quezon City Government
- Title: QC Earthquake Evacuation Centers
- Source: [QC earthquake evacuation centers guide](https://quezoncity.gov.ph/qcitizen-guides/qc-earthquake-evacuation-centers/)
- As-of date: `2026-09-02`
- Retrieved at: `2026-09-02T11:08:53.8612359+08:00`
- Raw rows: `7`
- Normalized rows: `7`
- SHA-256: `8fd5bdca70598778c5a31709244a1424147712d7165196908367b63a8eb3a645`
- Synthetic: `false`
- Snapshot file: [`qc_evacuation_sites_earthquake_2026.csv`](../../database/seeds/source/qc_evacuation_sites_earthquake_2026.csv)
- Normalization/provenance: All seven official district/location/address rows
  are retained, including the source spelling Commonwealth Avenue (From
  Sandigan Bayan to Litex). No point coordinate is inferred for corridor or
  open-area locations.

### `qc_operational_evacuation_subset_2026.csv`

- Dataset code: `QC_OPERATIONAL_EVAC_SUBSET_2026`
- Publisher: Quezon City Government
- Title: Coordinate-verified operational evacuation subset selected from QC flood/fire catalog
- Source: [QC evacuation centers guide](https://quezoncity.gov.ph/qcitizen-guides/quezon-city-evacuation-centers/)
- As-of date: `2026-09-02`
- Retrieved at: `2026-09-02T11:08:53.8612359+08:00`
- Raw rows: `24`
- Normalized rows: `24`
- SHA-256: `17ce5f4a445122e7f710312cfda49d002df4715bbda694efff98731ad6d19e7f`
- Synthetic: `false`
- Snapshot file: [`qc_operational_evacuation_subset_2026.csv`](../../database/seeds/source/qc_operational_evacuation_subset_2026.csv)
- Normalization/provenance: Exactly 24 rows selected from the official
  flood/fire catalog, four per QC district. Latitude/longitude values were
  independently checked against the per-row Google Maps verification search
  URL; no capacity, occupancy, or other operational value is included or
  fabricated.

## Alias reconciliation

The QC directory snapshot preserves its display spelling while explicitly
reconciling source names to PSA PSGC codes. The recorded known variants are:

`Doña Aurora/Aurora`, `Siena/Sienna`, `Saint/St.`, `Santa/Sta.`,
`Santo/Sto.`, `U.P./UP`, and `San Isidro Galas/San Isidro`.

The public seed materializes these reconciliations in
[`public/002_qc_barangays.sql`](../../database/seeds/public/002_qc_barangays.sql)
without changing the official snapshot files.

## Synthetic-field warning

The six manifest entries above are official, non-synthetic snapshots. The
public operational subset intentionally contains no capacity, occupancy, or
other operational value. The M2 operational center seed adds capacity,
occupancy, status, and center-code values only as academic simulation values
and marks them with `OPERATIONAL_VALUES_SYNTHETIC = 'Y'`. The separate
synthetic provenance record describes academic-only users, assets, resources,
incidents, dispatches, and evacuation capacity/status values; no public facts
are represented as synthetic.
