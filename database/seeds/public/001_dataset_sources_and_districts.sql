-- ResQCity Milestone 2 public/reference seed: provenance, districts, and fixed code maps.
-- Source identity is frozen by database/seeds/source/manifest.json.
-- This fragment is one-time migration DML; transaction ownership remains with the migration runner.
-- Public sources: PSA/QC official snapshots retrieved at 2026-09-02T11:08:53.8612359+08:00.

INSERT INTO RESQCITY_APP.DATASET_SOURCES (
  DATASET_CODE, PUBLISHER, DATASET_TITLE, SOURCE_URL, SOURCE_AS_OF_DATE,
  RETRIEVED_AT, CONTENT_SHA256, RAW_ROW_COUNT, NORMALIZED_ROW_COUNT, IS_SYNTHETIC, NOTES
) VALUES (
  'PSA_QC_BARANGAYS_2026',
  'Philippine Statistics Authority',
  'Quezon City Philippine Standard Geographic Code barangays',
  'https://psa.gov.ph/classification/psgc/barangays/1381300000',
  DATE '2025-07-31',
  TO_TIMESTAMP_TZ('2026-09-02T11:08:53.8612359+08:00', 'YYYY-MM-DD"T"HH24:MI:SS.FF9TZH:TZM'),
  '6cd5d9f4089cdd97f06720fa5ca264a51d50a928200e08255a69685809bd88e0',
  142,
  142,
  'N',
  'Official PSA 2024 POPCEN snapshot. PSGC name, 10-digit code, correspondence code, urban/rural classification, and population are retained; only CSV-safe quoting is applied.'
);

INSERT INTO RESQCITY_APP.DATASET_SOURCES (
  DATASET_CODE, PUBLISHER, DATASET_TITLE, SOURCE_URL, SOURCE_AS_OF_DATE,
  RETRIEVED_AT, CONTENT_SHA256, RAW_ROW_COUNT, NORMALIZED_ROW_COUNT, IS_SYNTHETIC, NOTES
) VALUES (
  'QC_BARANGAY_DIRECTORY_2026',
  'Quezon City Government',
  'Quezon City Government Directory barangay district mapping',
  'https://quezoncity.gov.ph/quezon-city-government-directory/',
  DATE '2026-09-02',
  TO_TIMESTAMP_TZ('2026-09-02T11:08:53.8612359+08:00', 'YYYY-MM-DD"T"HH24:MI:SS.FF9TZH:TZM'),
  'e15a5e67c220a683c41cda233b86e644225b9fd443c117d889da23f6fff6089d',
  142,
  142,
  'N',
  'Official QC directory district sections. Directory display spelling is preserved and explicitly reconciled to PSA PSGC codes for known variants such as Doña Aurora/Aurora, Siena/Sienna, Saint/St., Santa/Sta., Santo/Sto., U.P./UP, and San Isidro Galas/San Isidro.'
);

INSERT INTO RESQCITY_APP.DATASET_SOURCES (
  DATASET_CODE, PUBLISHER, DATASET_TITLE, SOURCE_URL, SOURCE_AS_OF_DATE,
  RETRIEVED_AT, CONTENT_SHA256, RAW_ROW_COUNT, NORMALIZED_ROW_COUNT, IS_SYNTHETIC, NOTES
) VALUES (
  'QC_EVAC_FLOOD_FIRE_2026',
  'Quezon City Government',
  'QC Evacuation Centers for Flood and Fire',
  'https://quezoncity.gov.ph/qcitizen-guides/quezon-city-evacuation-centers/',
  DATE '2026-09-02',
  TO_TIMESTAMP_TZ('2026-09-02T11:08:53.8612359+08:00', 'YYYY-MM-DD"T"HH24:MI:SS.FF9TZH:TZM'),
  '8b888fc1f1b01a8d2bf068775ae68307bea711ba3079d2a40cc773e5afef0574',
  415,
  415,
  'N',
  'Every 415 district/barangay/facility rows published by the QC guide is retained, including duplicate source rows. HTML entities and presentation-only whitespace/zero-width characters are decoded or removed; the source page publishes no address or coordinate field.'
);

INSERT INTO RESQCITY_APP.DATASET_SOURCES (
  DATASET_CODE, PUBLISHER, DATASET_TITLE, SOURCE_URL, SOURCE_AS_OF_DATE,
  RETRIEVED_AT, CONTENT_SHA256, RAW_ROW_COUNT, NORMALIZED_ROW_COUNT, IS_SYNTHETIC, NOTES
) VALUES (
  'QC_EVAC_EARTHQUAKE_2026',
  'Quezon City Government',
  'QC Earthquake Evacuation Centers',
  'https://quezoncity.gov.ph/qcitizen-guides/qc-earthquake-evacuation-centers/',
  DATE '2026-09-02',
  TO_TIMESTAMP_TZ('2026-09-02T11:08:53.8612359+08:00', 'YYYY-MM-DD"T"HH24:MI:SS.FF9TZH:TZM'),
  '8fd5bdca70598778c5a31709244a1424147712d7165196908367b63a8eb3a645',
  7,
  7,
  'N',
  'All seven official district/location/address rows are retained, including the source spelling Commonwealth Avenue (From Sandigan Bayan to Litex). No point coordinate is inferred for corridor or open-area locations.'
);

INSERT INTO RESQCITY_APP.DATASET_SOURCES (
  DATASET_CODE, PUBLISHER, DATASET_TITLE, SOURCE_URL, SOURCE_AS_OF_DATE,
  RETRIEVED_AT, CONTENT_SHA256, RAW_ROW_COUNT, NORMALIZED_ROW_COUNT, IS_SYNTHETIC, NOTES
) VALUES (
  'QC_GOV_HOSPITALS_2025',
  'Quezon City Government',
  'Government-Owned Hospitals in Quezon City',
  'https://quezoncity.gov.ph/qcitizen-guides/government-owned-hospitals-in-quezon-city/',
  DATE '2026-09-02',
  TO_TIMESTAMP_TZ('2026-09-02T11:08:53.8612359+08:00', 'YYYY-MM-DD"T"HH24:MI:SS.FF9TZH:TZM'),
  '098dc7c8b89d8ee8a06fd7f98473200f5db196b453a9b1c2a13c5c2bf70b1383',
  11,
  11,
  'N',
  'All eleven facilities listed by the official QC guide are retained with the guide''s names, ownership grouping, and official address. Hospital codes are stable source-row identifiers; no coordinates or capacity claims are added.'
);

INSERT INTO RESQCITY_APP.DATASET_SOURCES (
  DATASET_CODE, PUBLISHER, DATASET_TITLE, SOURCE_URL, SOURCE_AS_OF_DATE,
  RETRIEVED_AT, CONTENT_SHA256, RAW_ROW_COUNT, NORMALIZED_ROW_COUNT, IS_SYNTHETIC, NOTES
) VALUES (
  'RESQCITY_SYNTHETIC_M2_2026',
  'ResQCity',
  'ResQCity Milestone 2 synthetic operational seed',
  NULL,
  DATE '2026-09-02',
  TO_TIMESTAMP_TZ('2026-09-02T11:08:53.8612359+08:00', 'YYYY-MM-DD"T"HH24:MI:SS.FF9TZH:TZM'),
  'fa4e2e59d8c1d2d36e1dc328decfd9d3b384b83a4cf6217cecb84e5920f79075',
  1,
  1,
  'Y',
  'Academic-only operational users, assets, resources, incidents, dispatches, and explicitly synthetic evacuation capacity/status values; no public facts are represented as synthetic.'
);

-- Exactly the six Quezon City district records from the QC directory snapshot.
INSERT INTO RESQCITY_APP.QC_DISTRICTS (DISTRICT_NO, DISTRICT_NAME, ACTION_OFFICE_ADDRESS, DATASET_SOURCE_ID)
VALUES (1, 'District 1', NULL,
  (SELECT DATASET_SOURCE_ID FROM RESQCITY_APP.DATASET_SOURCES WHERE DATASET_CODE = 'QC_BARANGAY_DIRECTORY_2026'));

INSERT INTO RESQCITY_APP.QC_DISTRICTS (DISTRICT_NO, DISTRICT_NAME, ACTION_OFFICE_ADDRESS, DATASET_SOURCE_ID)
VALUES (2, 'District 2', NULL,
  (SELECT DATASET_SOURCE_ID FROM RESQCITY_APP.DATASET_SOURCES WHERE DATASET_CODE = 'QC_BARANGAY_DIRECTORY_2026'));

INSERT INTO RESQCITY_APP.QC_DISTRICTS (DISTRICT_NO, DISTRICT_NAME, ACTION_OFFICE_ADDRESS, DATASET_SOURCE_ID)
VALUES (3, 'District 3', NULL,
  (SELECT DATASET_SOURCE_ID FROM RESQCITY_APP.DATASET_SOURCES WHERE DATASET_CODE = 'QC_BARANGAY_DIRECTORY_2026'));

INSERT INTO RESQCITY_APP.QC_DISTRICTS (DISTRICT_NO, DISTRICT_NAME, ACTION_OFFICE_ADDRESS, DATASET_SOURCE_ID)
VALUES (4, 'District 4', NULL,
  (SELECT DATASET_SOURCE_ID FROM RESQCITY_APP.DATASET_SOURCES WHERE DATASET_CODE = 'QC_BARANGAY_DIRECTORY_2026'));

INSERT INTO RESQCITY_APP.QC_DISTRICTS (DISTRICT_NO, DISTRICT_NAME, ACTION_OFFICE_ADDRESS, DATASET_SOURCE_ID)
VALUES (5, 'District 5', NULL,
  (SELECT DATASET_SOURCE_ID FROM RESQCITY_APP.DATASET_SOURCES WHERE DATASET_CODE = 'QC_BARANGAY_DIRECTORY_2026'));

INSERT INTO RESQCITY_APP.QC_DISTRICTS (DISTRICT_NO, DISTRICT_NAME, ACTION_OFFICE_ADDRESS, DATASET_SOURCE_ID)
VALUES (6, 'District 6', NULL,
  (SELECT DATASET_SOURCE_ID FROM RESQCITY_APP.DATASET_SOURCES WHERE DATASET_CODE = 'QC_BARANGAY_DIRECTORY_2026'));

-- M2 reference code sets used by SOS, transport, and dispatch allocation contracts.
INSERT INTO RESQCITY_APP.SOS_EMERGENCY_TYPES (CODE, LABEL, DESCRIPTION, SORT_ORDER, IS_ACTIVE)
VALUES ('MEDICAL', 'Medical', 'Medical emergency report.', 10, 'Y');
INSERT INTO RESQCITY_APP.SOS_EMERGENCY_TYPES (CODE, LABEL, DESCRIPTION, SORT_ORDER, IS_ACTIVE)
VALUES ('FLOOD', 'Flood', 'Flood-related emergency report.', 20, 'Y');
INSERT INTO RESQCITY_APP.SOS_EMERGENCY_TYPES (CODE, LABEL, DESCRIPTION, SORT_ORDER, IS_ACTIVE)
VALUES ('FIRE', 'Fire', 'Fire-related emergency report.', 30, 'Y');
INSERT INTO RESQCITY_APP.SOS_EMERGENCY_TYPES (CODE, LABEL, DESCRIPTION, SORT_ORDER, IS_ACTIVE)
VALUES ('TRAPPED', 'Trapped', 'Person or group reports being trapped.', 40, 'Y');
INSERT INTO RESQCITY_APP.SOS_EMERGENCY_TYPES (CODE, LABEL, DESCRIPTION, SORT_ORDER, IS_ACTIVE)
VALUES ('SUPPLIES', 'Supplies', 'Emergency supplies request.', 50, 'Y');
INSERT INTO RESQCITY_APP.SOS_EMERGENCY_TYPES (CODE, LABEL, DESCRIPTION, SORT_ORDER, IS_ACTIVE)
VALUES ('OTHER', 'Other', 'Other emergency report.', 60, 'Y');

INSERT INTO RESQCITY_APP.CONNECTIVITY_STATES (CODE, LABEL, DESCRIPTION, SORT_ORDER, IS_ACTIVE)
VALUES ('ONLINE', 'Online', 'Client had a usable network connection.', 10, 'Y');
INSERT INTO RESQCITY_APP.CONNECTIVITY_STATES (CODE, LABEL, DESCRIPTION, SORT_ORDER, IS_ACTIVE)
VALUES ('OFFLINE', 'Offline', 'Client queued the report without network access.', 20, 'Y');
INSERT INTO RESQCITY_APP.CONNECTIVITY_STATES (CODE, LABEL, DESCRIPTION, SORT_ORDER, IS_ACTIVE)
VALUES ('DEGRADED', 'Degraded', 'Client had intermittent or constrained network access.', 30, 'Y');
INSERT INTO RESQCITY_APP.CONNECTIVITY_STATES (CODE, LABEL, DESCRIPTION, SORT_ORDER, IS_ACTIVE)
VALUES ('UNKNOWN', 'Unknown', 'Connectivity was not observed.', 40, 'Y');

INSERT INTO RESQCITY_APP.TRANSPORT_METHODS (CODE, LABEL, DESCRIPTION, SORT_ORDER, IS_ACTIVE)
VALUES ('HTTPS', 'HTTPS', 'Report transported through HTTPS.', 10, 'Y');
INSERT INTO RESQCITY_APP.TRANSPORT_METHODS (CODE, LABEL, DESCRIPTION, SORT_ORDER, IS_ACTIVE)
VALUES ('SMS', 'SMS', 'Report transported through an SMS relay.', 20, 'Y');
INSERT INTO RESQCITY_APP.TRANSPORT_METHODS (CODE, LABEL, DESCRIPTION, SORT_ORDER, IS_ACTIVE)
VALUES ('RELAY', 'Relay', 'Report transported through a trusted relay.', 30, 'Y');

INSERT INTO RESQCITY_APP.RESOURCE_ALLOCATION_STATUSES (CODE, LABEL, DESCRIPTION, SORT_ORDER, IS_ACTIVE)
VALUES ('RESERVED', 'Reserved', 'Inventory quantity reserved for a dispatch.', 10, 'Y');
INSERT INTO RESQCITY_APP.RESOURCE_ALLOCATION_STATUSES (CODE, LABEL, DESCRIPTION, SORT_ORDER, IS_ACTIVE)
VALUES ('ISSUED', 'Issued', 'Reserved inventory quantity issued to a dispatch.', 20, 'Y');
INSERT INTO RESQCITY_APP.RESOURCE_ALLOCATION_STATUSES (CODE, LABEL, DESCRIPTION, SORT_ORDER, IS_ACTIVE)
VALUES ('RELEASED', 'Released', 'Reservation released back to available stock.', 30, 'Y');
INSERT INTO RESQCITY_APP.RESOURCE_ALLOCATION_STATUSES (CODE, LABEL, DESCRIPTION, SORT_ORDER, IS_ACTIVE)
VALUES ('CANCELLED', 'Cancelled', 'Reservation cancelled without issue.', 40, 'Y');

-- Data-driven SOS to incident mapping; incident type codes are the frozen M1 reference codes.
INSERT INTO RESQCITY_APP.SOS_TO_INCIDENT_TYPE_MAP (SOS_EMERGENCY_TYPE_CODE, INCIDENT_TYPE_CODE)
VALUES ('MEDICAL', 'MEDICAL');
INSERT INTO RESQCITY_APP.SOS_TO_INCIDENT_TYPE_MAP (SOS_EMERGENCY_TYPE_CODE, INCIDENT_TYPE_CODE)
VALUES ('FLOOD', 'FLOOD');
INSERT INTO RESQCITY_APP.SOS_TO_INCIDENT_TYPE_MAP (SOS_EMERGENCY_TYPE_CODE, INCIDENT_TYPE_CODE)
VALUES ('FIRE', 'FIRE');
INSERT INTO RESQCITY_APP.SOS_TO_INCIDENT_TYPE_MAP (SOS_EMERGENCY_TYPE_CODE, INCIDENT_TYPE_CODE)
VALUES ('TRAPPED', 'RESCUE');
INSERT INTO RESQCITY_APP.SOS_TO_INCIDENT_TYPE_MAP (SOS_EMERGENCY_TYPE_CODE, INCIDENT_TYPE_CODE)
VALUES ('SUPPLIES', 'OTHER');
INSERT INTO RESQCITY_APP.SOS_TO_INCIDENT_TYPE_MAP (SOS_EMERGENCY_TYPE_CODE, INCIDENT_TYPE_CODE)
VALUES ('OTHER', 'OTHER');

PROMPT M2_PUBLIC_DATASET_REFERENCE_SEED|PASS
