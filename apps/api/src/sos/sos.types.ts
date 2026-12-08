import type { CitizenReportStatusResponse } from './citizen-status.projection.js';
import type { SosPayload } from './sos.contract.js';

export interface SosReport {
  sosReportId: number;
  sosReference: string;
  clientReportId: string;
  status: string;
  trackingToken?: string;
  emergencyType?: string;
  peopleCount?: number;
  description?: string | null;
  reportedAt?: string | null;
  receivedAt?: string | null;
  gpsAccuracyMeters?: number | null;
  connectivityCode?: string | null;
  transportCode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  barangayId?: number | null;
  barangayDisplayName?: string | null;
  districtNo?: number | null;
  deviceId?: number | null;
}

export interface SosCreateResult {
  report: SosReport;
  created: boolean;
}

export interface SosRepository {
  createReport: {
    bivarianceHack(input: SosPayload): Promise<SosCreateResult>;
  }['bivarianceHack'];
  markVerified(sosReportId: number, actorUserId: number): Promise<SosReport>;
  getCitizenStatus?(
    sosReportId: number,
    trackingToken: string,
  ): Promise<CitizenReportStatusResponse>;
}

export type SosEventName = 'sos.created' | 'sos.updated';

export interface RealtimePublisher {
  publish(eventName: SosEventName, payload: SosReport): Promise<void> | void;
}

export interface OperationsRepository {
  listSosInbox(): Promise<ReadonlyArray<Record<string, unknown>>>;
  listResponderOverlays(): Promise<ReadonlyArray<Record<string, unknown>>>;
  listEvacuationCenters(): Promise<ReadonlyArray<Record<string, unknown>>>;
  listHospitals(): Promise<ReadonlyArray<Record<string, unknown>>>;
}

export interface Coordinates {
  latitude: number | null;
  longitude: number | null;
}

export interface SosInboxItem {
  id: number;
  reference: string;
  clientReportId?: string | null;
  emergencyType?: string | null;
  peopleCount?: number | null;
  description?: string | null;
  status: string;
  reportedAt?: string | null;
  receivedAt?: string | null;
  gpsAccuracyMeters?: number | null;
  connectivityCode?: string | null;
  transportCode?: string | null;
  coordinates: Coordinates;
  barangayId?: number | null;
  barangayDisplayName?: string | null;
  districtNo?: number | null;
  deviceId?: number | null;
}

export interface ResponderOverlay {
  id: number;
  teamId?: number | null;
  vehicleCode?: string | null;
  vehicleType?: string | null;
  teamCode?: string | null;
  teamName?: string | null;
  status: string;
  coordinates: Coordinates;
}

export interface EvacuationCenterItem {
  id: number;
  code?: string | null;
  name?: string | null;
  status?: string | null;
  statusLabel?: string | null;
  capacity?: number | null;
  occupied?: number | null;
  available?: number | null;
  coordinates: Coordinates;
  address?: string | null;
  contactNumber?: string | null;
  barangayId?: number | null;
  barangayDisplayName?: string | null;
  districtNo?: number | null;
  publicSiteId?: number | null;
  operationalValuesSynthetic?: string | null;
}

export interface HospitalItem {
  id: number;
  code?: string | null;
  name?: string | null;
  ownershipCode?: string | null;
  status?: string | null;
  address?: string | null;
  contactText?: string | null;
  barangayId?: number | null;
  barangayDisplayName?: string | null;
  districtNo?: number | null;
  isActive?: string | null;
  coordinates: Coordinates;
}

export interface PublicFacilitiesSnapshot {
  evacuationCenters: EvacuationCenterItem[];
  hospitals: HospitalItem[];
}

export interface OperationsSnapshot {
  sosInbox: SosInboxItem[];
  responders: ResponderOverlay[];
  evacuationCenters: EvacuationCenterItem[];
  hospitals: HospitalItem[];
  statusCounts: Record<string, number>;
}
