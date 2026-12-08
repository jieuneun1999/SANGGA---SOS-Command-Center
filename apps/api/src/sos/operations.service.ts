import { Inject, Injectable } from '@nestjs/common';

import {
  safeJsonValue,
  toSafeNumber,
  toSafeString,
  toSafeTimestamp,
} from './oracle-normalization.js';
import { OPERATIONS_REPOSITORY } from './sos.tokens.js';
import type {
  Coordinates,
  EvacuationCenterItem,
  HospitalItem,
  OperationsRepository,
  OperationsSnapshot,
  PublicFacilitiesSnapshot,
  ResponderOverlay,
  SosInboxItem,
} from './sos.types.js';

type OracleRow = Record<string, unknown>;

function coordinates(latitude: unknown, longitude: unknown): Coordinates {
  return {
    latitude: toSafeNumber(latitude),
    longitude: toSafeNumber(longitude),
  };
}

function mapSosRow(row: OracleRow): SosInboxItem {
  const latitude = toSafeNumber(row.LATITUDE);
  const longitude = toSafeNumber(row.LONGITUDE);
  return {
    id: toSafeNumber(row.SOS_REPORT_ID) ?? 0,
    reference: toSafeString(row.SOS_REFERENCE) ?? '',
    clientReportId: toSafeString(row.CLIENT_REPORT_ID),
    emergencyType: toSafeString(row.EMERGENCY_TYPE),
    peopleCount: toSafeNumber(row.PEOPLE_COUNT),
    description: toSafeString(row.DESCRIPTION),
    status: toSafeString(row.STATUS_CODE)?.toUpperCase() ?? 'UNKNOWN',
    reportedAt: toSafeTimestamp(row.REPORTED_AT),
    receivedAt: toSafeTimestamp(row.RECEIVED_AT),
    gpsAccuracyMeters: toSafeNumber(row.GPS_ACCURACY_METERS),
    connectivityCode: toSafeString(row.CONNECTIVITY_CODE),
    transportCode: toSafeString(row.TRANSPORT_CODE),
    coordinates: coordinates(latitude, longitude),
    barangayId: toSafeNumber(row.BARANGAY_ID),
    barangayDisplayName: toSafeString(row.BARANGAY_DISPLAY_NAME),
    districtNo: toSafeNumber(row.DISTRICT_NO),
    deviceId: toSafeNumber(row.DEVICE_ID),
  };
}

function mapResponderRow(row: OracleRow): ResponderOverlay {
  const latitude =
    toSafeNumber(row.LATITUDE) ??
    toSafeNumber(row.CURRENT_LATITUDE) ??
    toSafeNumber(row.BASE_LATITUDE);
  const longitude =
    toSafeNumber(row.LONGITUDE) ??
    toSafeNumber(row.CURRENT_LONGITUDE) ??
    toSafeNumber(row.BASE_LONGITUDE);
  const status =
    toSafeString(row.STATUS_CODE) ??
    toSafeString(row.VEHICLE_STATUS_CODE) ??
    toSafeString(row.TEAM_STATUS_CODE) ??
    'UNKNOWN';

  return {
    id: toSafeNumber(row.VEHICLE_ID) ?? toSafeNumber(row.RESPONDER_ID) ?? 0,
    teamId: toSafeNumber(row.TEAM_ID),
    vehicleCode: toSafeString(row.VEHICLE_CODE),
    vehicleType: toSafeString(row.VEHICLE_TYPE),
    teamCode: toSafeString(row.TEAM_CODE),
    teamName: toSafeString(row.TEAM_NAME),
    status: status.toUpperCase(),
    coordinates: { latitude, longitude },
  };
}

function mapEvacuationRow(row: OracleRow): EvacuationCenterItem {
  return {
    id: toSafeNumber(row.EVACUATION_CENTER_ID) ?? 0,
    code: toSafeString(row.CENTER_CODE),
    name: toSafeString(row.CENTER_NAME),
    status: toSafeString(row.STATUS_CODE),
    statusLabel: toSafeString(row.STATUS_LABEL),
    capacity: toSafeNumber(row.CAPACITY),
    occupied:
      toSafeNumber(row.OCCUPIED_CAPACITY) ?? toSafeNumber(row.OCCUPIED_COUNT),
    available:
      toSafeNumber(row.AVAILABLE_CAPACITY) ?? toSafeNumber(row.AVAILABLE_COUNT),
    coordinates: coordinates(row.LATITUDE, row.LONGITUDE),
    address: toSafeString(row.ADDRESS_TEXT),
    contactNumber: toSafeString(row.CONTACT_NUMBER),
    barangayId: toSafeNumber(row.BARANGAY_ID),
    barangayDisplayName: toSafeString(row.BARANGAY_DISPLAY_NAME),
    districtNo: toSafeNumber(row.DISTRICT_NO),
    publicSiteId: toSafeNumber(row.PUBLIC_SITE_ID),
    operationalValuesSynthetic: toSafeString(row.OPERATIONAL_VALUES_SYNTHETIC),
  };
}

function mapHospitalRow(row: OracleRow): HospitalItem {
  return {
    id: toSafeNumber(row.HOSPITAL_ID) ?? 0,
    code: toSafeString(row.HOSPITAL_CODE),
    name: toSafeString(row.HOSPITAL_NAME),
    ownershipCode: toSafeString(row.OWNERSHIP_CODE),
    status: toSafeString(row.STATUS_CODE),
    address: toSafeString(row.ADDRESS_TEXT),
    contactText: toSafeString(row.CONTACT_TEXT),
    barangayId: toSafeNumber(row.BARANGAY_ID),
    barangayDisplayName: toSafeString(row.BARANGAY_DISPLAY_NAME),
    districtNo: toSafeNumber(row.DISTRICT_NO),
    isActive: toSafeString(row.IS_ACTIVE),
    coordinates: coordinates(row.LATITUDE, row.LONGITUDE),
  };
}

@Injectable()
export class OperationsService {
  constructor(
    @Inject(OPERATIONS_REPOSITORY)
    private readonly repository: OperationsRepository,
  ) {}

  async getSnapshot(): Promise<OperationsSnapshot> {
    const [sosRows, responderRows, evacuationRows, hospitalRows] =
      await Promise.all([
        this.repository.listSosInbox(),
        this.repository.listResponderOverlays(),
        this.repository.listEvacuationCenters(),
        this.repository.listHospitals(),
      ]);

    const sosInbox = sosRows.map(mapSosRow);
    const statusCounts: Record<string, number> = {};
    for (const report of sosInbox) {
      statusCounts[report.status] = (statusCounts[report.status] ?? 0) + 1;
    }

    // Mapping above intentionally selects a fixed, browser-safe shape.  The
    // final pass also protects against a future driver value being a BigInt or
    // another non-JSON scalar without exposing Oracle metadata.
    return safeJsonValue({
      sosInbox,
      responders: responderRows.map(mapResponderRow),
      evacuationCenters: evacuationRows.map(mapEvacuationRow),
      hospitals: hospitalRows.map(mapHospitalRow),
      statusCounts,
    }) as OperationsSnapshot;
  }

  async getPublicFacilities(): Promise<PublicFacilitiesSnapshot> {
    const [evacuationRows, hospitalRows] = await Promise.all([
      this.repository.listEvacuationCenters(),
      this.repository.listHospitals(),
    ]);

    return safeJsonValue({
      evacuationCenters: evacuationRows.map(mapEvacuationRow),
      hospitals: hospitalRows.map(mapHospitalRow),
    }) as PublicFacilitiesSnapshot;
  }
}
