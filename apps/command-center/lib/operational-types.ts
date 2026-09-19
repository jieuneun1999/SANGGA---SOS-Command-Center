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
    actionType: string;
    statusCode: string | null;
    priorStatusCode: string | null;
    occurredAt: string | null;
    actorUsername: string | null;
    reason: string | null;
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
  holderName: string;
  quantityOnHand: number;
  quantityReserved: number;
  availableQuantity: number;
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
};

export type OperationalSnapshot = {
  incidents: OperationalIncident[];
  dispatches: OperationalDispatch[];
  teams: OperationalTeam[];
  responders: OperationalResponder[];
  vehicles: OperationalVehicle[];
  inventory: OperationalInventory[];
};
