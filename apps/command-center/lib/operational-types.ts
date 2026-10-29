export type OperatorSession = {
  accessToken: string;
  expiresIn: number;
  tokenType: "Bearer";
  user: {
    userId: number;
    username: string;
    displayName: string | null;
    role: string;
  };
};

export type OperationalIncident = {
  incidentId: number;
  incidentReference: string;
  incidentTypeCode: string;
  title: string;
  summary: string | null;
  statusCode: string;
  priorityCode: string;
  coordinates: { latitude: number | null; longitude: number | null };
  linkedReportCount: number;
  linkedReportIds?: number[];
  activeDispatchCount: number;
  latestStatusChangeAt: string | null;
};

export type OperationalLinkedReport = {
  sosReportId: number;
  sosReference: string;
  emergencyType: string;
  statusCode: string;
  peopleCount: number | null;
  description: string | null;
  reportedAt: string | null;
  receivedAt: string | null;
  coordinates: { latitude: number | null; longitude: number | null };
  linkType: string;
};

export type OperationalIncidentDetail = OperationalIncident & {
  linkedReports: OperationalLinkedReport[];
  timeline: Array<{
    eventId: number;
    eventType: "STATUS" | "AUDIT";
    actionType: string;
    statusCode: string | null;
    priorStatusCode: string | null;
    occurredAt: string | null;
    actorUserId: number | null;
    actorUsername: string | null;
    reason: string | null;
    correlationId: string | null;
  }>;
};

export type OperationalTeam = {
  teamId: number;
  teamCode: string;
  teamName: string;
  statusCode: string;
  availableResponderCount: number;
  activeDispatchCount: number;
  baseLocation: { latitude: number | null; longitude: number | null };
};

export type OperationalResponder = {
  responderId: number;
  responderCode: string;
  displayName: string;
  teamId: number | null;
  teamCode: string | null;
  statusCode: string;
};

export type OperationalVehicle = {
  vehicleId: number;
  vehicleCode: string;
  vehicleType: string;
  teamId: number | null;
  statusCode: string;
};

export type OperationalInventory = {
  inventoryId: number;
  resourceCode: string;
  resourceName: string;
  categoryCode?: string | null;
  categoryLabel?: string | null;
  unitOfMeasure?: string | null;
  holderType?: string | null;
  holderCode?: string | null;
  holderName: string;
  quantityOnHand: number;
  quantityReserved: number;
  availableQuantity: number;
  updatedAt?: string | null;
};

export type OperationalDispatch = {
  dispatchId: number;
  dispatchReference: string;
  incidentId: number;
  incidentReference: string;
  teamId: number | null;
  teamCode: string | null;
  responderId: number | null;
  responderCode: string | null;
  vehicleId: number | null;
  vehicleCode: string | null;
  statusCode: string;
  requestedAt: string | null;
  updatedAt: string | null;
};

export type OperationalAllocation = {
  allocationId: number;
  dispatchId: number;
  inventoryId: number;
  quantityReserved: number;
  quantityIssued: number;
  statusCode: string;
};

export type OperationalDispatchDetail = OperationalDispatch & {
  resourceAllocations: OperationalAllocation[];
  timeline: Array<{
    eventId: number;
    eventType: "AUDIT" | "HISTORY";
    actionType: string;
    statusCode: string | null;
    priorStatusCode: string | null;
    occurredAt: string | null;
    actorUserId: number | null;
    actorUsername: string | null;
    reason: string | null;
    correlationId: string | null;
  }>;
};

export type OperationalBarangayResolution = {
  matchStatus: "MATCH" | "NO_MATCH" | "NO_BOUNDARY_DATA";
  barangayId: number | null;
  barangayDisplayName: string | null;
  districtNo: number | null;
};

export type OperationalNearbyIncident = {
  incidentId: number;
  incidentReference: string;
  statusCode: string;
  priorityCode: string;
  linkedReportCount: number;
  distanceMeters: number;
};

export type OperationalSuitableTeam = {
  teamId: number;
  teamCode: string;
  teamName: string;
  statusCode: string;
  distanceMeters: number;
  availableResponderCount: number;
  capabilityCode: string | null;
};

export type OperationalNearbyHospital = {
  hospitalId: number;
  hospitalCode: string;
  hospitalName: string;
  ownershipCode: string;
  addressText: string;
  barangayDisplayName: string | null;
  distanceMeters: number;
};

export type OperationalSuitableEvacuationCenter = {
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
};

export type OperationalSpatialContext = {
  barangay: OperationalBarangayResolution | null;
  nearbyIncidents: OperationalNearbyIncident[];
  suitableTeams: OperationalSuitableTeam[];
  hospitals: OperationalNearbyHospital[];
  evacuationCenters: OperationalSuitableEvacuationCenter[];
};

export type OperationalSnapshot = {
  incidents: OperationalIncident[];
  dispatches: OperationalDispatch[];
  teams: OperationalTeam[];
  responders: OperationalResponder[];
  vehicles: OperationalVehicle[];
  inventory: OperationalInventory[];
};
