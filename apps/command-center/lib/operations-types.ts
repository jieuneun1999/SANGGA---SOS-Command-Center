export type OperationsCoordinates = {
  latitude: number | null;
  longitude: number | null;
};

export type OperationsAlert = {
  id: string;
  reference: string;
  status: "RECEIVED" | "VERIFIED";
  emergencyType: string;
  peopleCount: number;
  // Invalid or missing coordinates are represented as NaN at this internal
  // boundary and are rejected before a marker is created.
  latitude: number;
  longitude: number;
  clientReportId?: string | null;
  description?: string | null;
  reportedAt?: string | null;
  receivedAt?: string | null;
  gpsAccuracyMeters?: number | null;
  connectivityCode?: string | null;
  transportCode?: string | null;
  barangayId?: number | null;
  barangayDisplayName?: string | null;
  districtNo?: number | null;
  deviceId?: number | null;
  coordinates?: OperationsCoordinates;
};

export type OperationsResponder = {
  id: string;
  teamId?: string | null;
  vehicleCode?: string | null;
  vehicleType?: string | null;
  teamCode?: string | null;
  teamName?: string | null;
  status: string;
  coordinates: OperationsCoordinates;
};

export type OperationsEvacuationCenter = {
  id: string;
  code?: string | null;
  name?: string | null;
  status?: string | null;
  statusLabel?: string | null;
  capacity?: number | null;
  occupied?: number | null;
  available?: number | null;
  coordinates: OperationsCoordinates;
  address?: string | null;
  contactNumber?: string | null;
  barangayId?: number | null;
  barangayDisplayName?: string | null;
  districtNo?: number | null;
  publicSiteId?: number | null;
  operationalValuesSynthetic?: string | null;
};

export type HospitalMapLocationSource = { label: string; url: string; fallback: boolean };

export type OperationsHospital = {
  mapLocationSource?: HospitalMapLocationSource;
  id: string;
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
  coordinates: OperationsCoordinates;
};

export type OperationsSnapshot = {
  sosInbox?: unknown;
  responders?: unknown;
  evacuationCenters?: unknown;
  hospitals?: unknown;
  statusCounts?: Record<string, number>;
};
