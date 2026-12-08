export type OperatorSession = {
  accessToken: string;
  expiresIn: number;
  tokenType: "Bearer";
  user: {
    userId: number;
    username: string;
    email?: string | null;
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
  plateNumber?: string | null;
  teamId: number | null;
  teamCode?: string | null;
  teamName?: string | null;
  statusCode: string;
  capacity?: number | null;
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

export type StaffRoleCode = "ADMIN" | "OPERATOR";
export type StaffStatusCode = "ACTIVE" | "DISABLED";

export type AdminStaffUser = {
  userId: number;
  username: string;
  email: string | null;
  displayName: string | null;
  roleCode: StaffRoleCode;
  statusCode: StaffStatusCode;
  tokenVersion: number;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CreateAdminStaffInput = {
  username: string;
  password: string;
  roleCode: StaffRoleCode;
  displayName?: string | null;
  email?: string | null;
  statusCode?: StaffStatusCode;
};

export type UpdateAdminStaffInput = {
  displayName?: string | null;
  email?: string | null;
  roleCode?: StaffRoleCode;
  statusCode?: StaffStatusCode;
};

export type UpdateAdminStaffResult = {
  staff: AdminStaffUser;
  sessionRevoked: boolean;
};

export type ResetAdminStaffPasswordResponse = {
  userId: number;
  resetAt: string;
  status: string;
};

export type AdminAuditEntry = {
  auditId: number;
  entityType: string;
  entityId: number | string;
  actionType: string;
  actorUserId: number | null;
  actorUsername: string | null;
  actorDisplayName: string | null;
  occurredAt: string;
  correlationId: string | null;
  oldValues: unknown;
  newValues: unknown;
  metadata: unknown;
};

export type AdminTeamStatusCode = "ACTIVE" | "UNAVAILABLE";

export type AdminTeamRecord = {
  teamId: number;
  teamCode: string;
  teamName: string;
  statusCode: AdminTeamStatusCode | string;
  baseLatitude: number | null;
  baseLongitude: number | null;
  updatedAt?: string | null;
};

export type CreateAdminTeamInput = {
  teamCode: string;
  teamName: string;
  statusCode?: AdminTeamStatusCode;
  baseLatitude?: number | null;
  baseLongitude?: number | null;
};

export type UpdateAdminTeamInput = Partial<CreateAdminTeamInput>;

export type AdminVehicleStatusCode = "AVAILABLE" | "MAINTENANCE" | "OUT_OF_SERVICE";

export type AdminVehicleRecord = {
  vehicleId: number;
  vehicleCode: string;
  vehicleType: string;
  plateNumber: string;
  teamId: number | null;
  statusCode: AdminVehicleStatusCode | string;
  capacity: number | null;
  currentLatitude: number | null;
  currentLongitude: number | null;
  updatedAt?: string | null;
};

export type CreateAdminVehicleInput = {
  vehicleCode: string;
  vehicleType: string;
  plateNumber: string;
  teamId?: number | null;
  statusCode?: AdminVehicleStatusCode;
  capacity?: number | null;
  currentLatitude?: number | null;
  currentLongitude?: number | null;
};

export type UpdateAdminVehicleInput = Partial<CreateAdminVehicleInput>;

export type AdminResourceCategoryCode =
  | "MEDICAL"
  | "FOOD"
  | "WATER"
  | "SHELTER"
  | "EQUIPMENT"
  | "OTHER";

export type AdminResourceRecord = {
  resourceId: number;
  resourceCode: string;
  resourceName: string;
  categoryCode: AdminResourceCategoryCode | string;
  unitOfMeasure: string;
  minimumStock: number;
  isActive: boolean;
  updatedAt?: string | null;
};

export type CreateAdminResourceInput = {
  resourceCode: string;
  resourceName: string;
  categoryCode: AdminResourceCategoryCode;
  unitOfMeasure: string;
  minimumStock?: number;
  isActive?: boolean;
};

export type UpdateAdminResourceInput = Partial<CreateAdminResourceInput>;

export type ResourceReceiveIssueInput = {
  inventoryId: number;
  quantity: number;
  movementReference?: string;
};

export type ResourceTransferInput = {
  sourceInventoryId: number;
  destinationInventoryId: number;
  quantity: number;
  transferReference?: string;
};

export type IntelligenceLifecycleStatus =
  | "AVAILABLE"
  | "PARTIAL_EVIDENCE"
  | "UNAVAILABLE"
  | "FAILED"
  | "PENDING"
  | "PROCESSING"
  | "RETRYABLE"
  | "NOT_QUEUED";

export type IntelligenceWorkItem = {
  workItemId?: number;
  sosReportId?: number;
  status?: string;
  attemptCount?: number;
  maxAttempts?: number;
  executionMode?: string | null;
  lastError?: string | null;
  queuedAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  updatedAt?: string | null;
};

export type IntelligenceRuleResult = {
  ruleCode: string;
  outcome: string;
  weight?: number;
  explanation: string;
};

export type IntelligenceVerification = {
  verificationState: string;
  priorityIndicator: string;
  urgencyLevel: string;
  credibilityLevel: string;
  abuseRiskLevel: string;
  ruleResults: IntelligenceRuleResult[];
  supportingReasons: string[];
  missingEvidence: string[];
  limitations: string[];
  autoVerified: false;
};

export type IntelligenceExternalEvidence = {
  status: string;
  weather: Record<string, unknown> | null;
  seismic: Record<string, unknown> | null;
  limitations: string[];
};

export type IntelligenceSpatialContext = {
  queryMode: string | null;
  barangayResolution: Record<string, unknown> | null;
  nearbyReportCount: number;
  suitableTeams: Array<{
    teamId: number;
    teamCode?: string;
    teamName: string;
    distanceMeters?: number | null;
    availableResponderCount?: number | null;
    statusCode?: string | null;
  }>;
  nearbyHospitals: Array<{
    hospitalId: number;
    hospitalName: string;
    distanceMeters?: number | null;
  }>;
  suitableEvacuationCenters: Array<{
    evacuationCenterId: number;
    centerName: string;
    availableCapacity?: number | null;
    distanceMeters?: number | null;
  }>;
  limitations: string[];
};

export type IntelligenceRagCitation = {
  chunkId?: string | number;
  documentTitle?: string;
  sectionTitle?: string | null;
  excerpt: string;
  score?: number | null;
  sourceRef?: string | null;
};

export type IntelligenceEligibleResourceCandidate = {
  candidateType: "TEAM" | "INVENTORY" | string;
  id: number;
  name: string;
  statusCode?: string | null;
  rationale?: string | null;
  distanceMeters?: number | null;
  availableQuantity?: number | null;
};

export type IntelligenceStructuredAiAssessment = {
  incidentSummary: string;
  suggestedPriority: string;
  supportingReasons: string[];
  relevantEvidence: string[];
  uncertainty: string[];
  recommendedConsiderations: string[];
  eligibleResourceCandidates: IntelligenceEligibleResourceCandidate[];
  knowledgeCitations: string[];
  limitations: string[];
};

export type IntelligenceAiAssessmentEnvelope = {
  status: string;
  advisoryOnly: true;
  modelProvider: string | null;
  modelName: string | null;
  assessedAt: string | null;
  assessment: IntelligenceStructuredAiAssessment | null;
  limitations: string[];
  reason?: string | null;
};

export type IntelligenceAssessmentRecord = {
  assessmentStatus: string;
  ruleVersion: string;
  verification: IntelligenceVerification | null;
  externalEvidence: IntelligenceExternalEvidence | null;
  spatialContext: IntelligenceSpatialContext | null;
  ragCitations: IntelligenceRagCitation[];
  aiAssessment: IntelligenceAiAssessmentEnvelope | null;
  limitations: string[];
  modelProvider: string | null;
  modelName: string | null;
  assessedAt: string | null;
};

export type ReportIntelligenceResponse = {
  sosReportId: number;
  sosReference: string;
  sosStatus: string;
  status: IntelligenceLifecycleStatus;
  workItem: IntelligenceWorkItem | null;
  assessment: IntelligenceAssessmentRecord | null;
};

export type RunDirectIntelligenceResponse = {
  executionMode: "DIRECT_FALLBACK" | string;
  deduplicated: boolean;
  workItem: IntelligenceWorkItem | null;
  assessment: IntelligenceAssessmentRecord | null;
};
