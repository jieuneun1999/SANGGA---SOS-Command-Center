# Hospital map-location reference review — 2026-10-28

The owner authorized a source-labeled application reference first, followed by the matching local Oracle coordinate enrichment. Original hospital seeds explicitly leave coordinates absent. The API freshly returned 11 records with null coordinates on this date. Existing codes, names, addresses, contacts, ownership, status and official dataset references remain unchanged.

Identity/address authority: https://quezoncity.gov.ph/qcitizen-guides/government-owned-hospitals-in-quezon-city/ (official city directory, last updated May 5, 2025).

Coordinate provenance is recorded per row in `apps/command-center/lib/hospital-map-references.json`: eight direct Wikidata P625 entity exports (revision pinned); three OpenStreetMap relation/way references as published by Mapcarta. Direct OSM/Overpass reads failed with 406/429/timeout; the three secondary-publication values are explicitly labeled **OpenStreetMap via Mapcarta**, not falsely claimed to be freshly verified OSM API values. Novaliches **District** Hospital is distinguished from Novaliches General Hospital. Hospital campus records are distinguished from nearby bus stops.

Points were checked against each named facility's district/street and published campus geography; they are map reference points, not field-surveyed coordinates or validated ambulance entrances. Differences of tens of metres between Wikidata/Wikipedia/OSM campus points are not a routing guarantee. Coordinates are rounded to the existing Oracle six-decimal precision. No runtime geocoding or new external calls are added.

Wikidata structured data: CC0, https://creativecommons.org/publicdomain/zero/1.0/. OSM-derived rows: © OpenStreetMap contributors, ODbL, https://www.openstreetmap.org/copyright. This coordinate reference extract retains that attribution; source links appear in the selected-hospital inspector and the basemap retains its existing attribution. The JSON is the shared, auditable value list used for the app and update receipt.

Valid server coordinates always win. Code plus normalized name must both match before fallback. A matching enriched Oracle point retains the same source label. Unknown/unmatched hospitals stay unavailable. No hospital availability, capacity, emergency route, personnel or operational state is inferred.
