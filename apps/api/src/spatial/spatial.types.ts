export interface GeoPointQuery {
  latitude: number;
  longitude: number;
}

export interface NearbyReportsQuery extends GeoPointQuery {
  radiusMeters: number;
  minutes?: number;
  emergencyType?: string;
}

export interface NearbyIncidentsQuery extends GeoPointQuery {
  radiusMeters: number;
}

export interface IncidentCandidateQuery {
  incidentId: number;
  limit: number;
  capabilityCode?: string;
  requiredCapacity?: number;
}

export interface BarangayResolution {
  matchStatus: 'MATCH' | 'NO_MATCH' | 'NO_BOUNDARY_DATA';
  barangayId: number | null;
  barangayDisplayName: string | null;
  districtNo: number | null;
}

export interface NearbyReport {
  sosReportId: number;
  sosReference: string;
  emergencyType: string;
  statusCode: string;
  reportedAt: string | null;
  distanceMeters: number;
}

export interface NearbyIncident {
  incidentId: number;
  incidentReference: string;
  statusCode: string;
  priorityCode: string;
  linkedReportCount: number;
  distanceMeters: number;
}

export interface SuitableTeam {
  teamId: number;
  teamCode: string;
  teamName: string;
  statusCode: string;
  distanceMeters: number;
  availableResponderCount: number;
  capabilityCode: string | null;
}

export interface NearbyHospital {
  hospitalId: number;
  hospitalCode: string;
  hospitalName: string;
  ownershipCode: string;
  addressText: string;
  barangayDisplayName: string | null;
  distanceMeters: number;
}

export interface SuitableEvacuationCenter {
  evacuationCenterId: number;
  centerCode: string;
  centerName: string;
  statusCode: string;
  capacity: number;
  occupiedCapacity: number;
  availableCapacity: number;
  addressText: string;
  barangayDisplayName: string | null;
  operationalValuesSynthetic: boolean;
  distanceMeters: number;
}

export interface SpatialRepository {
  resolveBarangay(query: GeoPointQuery): Promise<BarangayResolution>;
  nearbyReports(query: NearbyReportsQuery): Promise<NearbyReport[]>;
  nearbyIncidents(query: NearbyIncidentsQuery): Promise<NearbyIncident[]>;
  suitableTeams(query: IncidentCandidateQuery): Promise<SuitableTeam[]>;
  nearbyHospitals(query: IncidentCandidateQuery): Promise<NearbyHospital[]>;
  suitableEvacuationCenters(
    query: IncidentCandidateQuery,
  ): Promise<SuitableEvacuationCenter[]>;
}

export const SPATIAL_REPOSITORY = Symbol('SPATIAL_REPOSITORY');
