# Oracle Spatial — M7 foundation

Migration-owned Spatial definitions live in
[`../schema/009_m7_spatial.sql`](../schema/009_m7_spatial.sql), included by
[`../migrations/003_m6_m8_operational_core.sql`](../migrations/003_m6_m8_operational_core.sql).
The fragment registers SRID 4326 metadata in longitude/X then latitude/Y order
with world bounds (`-180..180`, `-90..90`) and `0.000001` tolerance, and creates
eight `MDSYS.SPATIAL_INDEX_V2` domain indexes. Existing nullable `LOCATION`
columns are constrained to point layers by `layer_gtype=POINT`, including the
new `RESPONDER_TEAMS.LOCATION` point derived from
`BASE_LONGITUDE`/`BASE_LATITUDE`; the empty boundary-ready `GEOMETRY` layer
uses `layer_gtype=MULTIPOLYGON` (Oracle treats `POLYGON` as part of that
hierarchy).

## Boundary data status

The committed public source snapshots are identity/directory and facility
sources, not polygon sources:

- [PSA Quezon City PSGC barangays](https://psa.gov.ph/classification/psgc/barangays/1381300000)
  supplies the 142 barangay identities and codes.
- [Quezon City Government Directory](https://quezoncity.gov.ph/quezon-city-government-directory/)
  supplies district/display-name reconciliation.
- [Quezon City Government hospitals](https://quezoncity.gov.ph/qcitizen-guides/government-owned-hospitals-in-quezon-city/)
  and [QC evacuation centers](https://quezoncity.gov.ph/qcitizen-guides/quezon-city-evacuation-centers/)
  supply facility/reference records used by the existing point layers.
- [QC earthquake evacuation centers](https://quezoncity.gov.ph/qcitizen-guides/qc-earthquake-evacuation-centers/)
  is retained as a separate official catalog source.
- [Philippine Geoportal](https://geoportal.gov.ph/) and its published
  [GeoServer WFS capabilities endpoint](https://geoserver.geoportal.gov.ph/geoserver/ows?service=WFS&version=2.0.0&request=GetCapabilities)
  present a national layer catalog. Anonymous WFS access was observed to return
  HTTP 401 during this run, so no authoritative QC barangay polygon feature
  collection was available to import.

`BARANGAY_BOUNDARIES` is therefore intentionally created with zero rows. No
polygon is fabricated, traced, approximated, or derived from the existing
frontend overlay. Point-in-polygon callers must return the controlled
`NO_BOUNDARY_DATA`/no-match status until an authoritative feature collection is
provided with `DATASET_SOURCE_ID` and `SOURCE_FEATURE_ID` provenance. Team
ranking can use the indexed persisted `RESPONDER_TEAMS.LOCATION` point, while
its legacy base-coordinate columns remain available for interoperability.

The guarded migration remains a not-yet-applied, incomplete release artifact:
CP5 must extend and validate migration 003's atomic approval, concurrency, and
idempotency portion before live application. Run the read-only contract at
[`../tests/006_m7_spatial_contract.sql`](../tests/006_m7_spatial_contract.sql)
after that complete migration and before any live Spatial API verification.
