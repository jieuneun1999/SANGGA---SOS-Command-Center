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
  approvedAt?: string | null;
  departedAt?: string | null;
  arrivedAt?: string | null;
  completedAt?: string | null;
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

export type UpdateAdminTeamInput = Partial<Omit<CreateAdminTeamInput, "teamCode">>;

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

export type UpdateAdminVehicleInput = Partial<Omit<CreateAdminVehicleInput, "vehicleCode">>;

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

export type UpdateAdminResourceInput = Partial<Omit<CreateAdminResourceInput, "resourceCode">>;

export type AdminReferenceOption = { code: string; label: string };

export type AdminReferenceData = {
  capabilityTypes: AdminReferenceOption[];
  responderStatuses: AdminReferenceOption[];
  vehicleTypes: string[];
  unitsOfMeasure: string[];
  evacuationCenters: { evacuationCenterId: number; centerCode: string; centerName: string }[];
};

export type AdminResponderCapability = {
  capabilityCode: string;
  capabilityLabel: string;
  proficiencyLevel: number | null;
  certifiedAt: string | null;
  expiresAt: string | null;
  expired: boolean;
};

export type AdminResponderStatusCode = "AVAILABLE" | "OFF_DUTY";

export type AdminResponderRecord = {
  responderId: number;
  responderCode: string;
  displayName: string;
  teamId: number | null;
  teamCode: string | null;
  teamName: string | null;
  statusCode: string;
  contactNumber: string | null;
  activeDispatchCount: number;
  dispatchHistoryCount: number;
  capabilities: AdminResponderCapability[];
  updatedAt: string | null;
};

export type CreateAdminResponderInput = {
  responderCode: string;
  displayName: string;
  teamId: number | null;
  statusCode: AdminResponderStatusCode;
  contactNumber: string | null;
};

export type UpdateAdminResponderInput = Partial<Omit<CreateAdminResponderInput, "responderCode">>;

export type AssignAdminCapabilityInput = {
  proficiencyLevel: number | null;
  certifiedAt: string | null;
  expiresAt: string | null;
};

export type AdminHolderType = "TEAM" | "EVACUATION_CENTER";

export type CreateAdminHoldingInput = { resourceId: number; holderType: AdminHolderType; holderId: number };

export type AdminDeleteResult = { entityType: string; entityId: number; label: string; deleted: true };

export type InventoryMovementRecord = {
  movementId: number;
  movementReference: string;
  resourceId: number;
  inventoryId: number;
  movementTypeCode: string;
  movementTypeLabel: string | null;
  quantity: number;
  movedAt: string | null;
  movedByUserId: number | null;
  movedByUsername: string | null;
  notes: string | null;
};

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

export type IntelligenceWorkItemStatus =
  | "PENDING"
  | "PROCESSING"
  | "COMPLETED"
  | "RETRYABLE"
  | "FAILED";

export type IntelligenceAssessmentStatus =
  | "AVAILABLE"
  | "PARTIAL_EVIDENCE"
  | "UNAVAILABLE"
  | "FAILED";

export type IntelligenceLifecycleStatus =
  | IntelligenceAssessmentStatus
  | IntelligenceWorkItemStatus
  | "NOT_QUEUED";

export type IntelligenceWorkItem = {
  workItemId?: number;
  workKey?: string | null;
  sosReportId?: number;
  statusCode: IntelligenceWorkItemStatus | string;
  /** Legacy compatibility alias normalized from statusCode/status. */
  status?: string;
  attemptCount: number;
  maxAttempts: number;
  leaseToken: string | null;
  leaseOwner: string | null;
  leaseExpiresAt: string | null;
  nextRetryAt: string | null;
  lastError: string | null;
  correlationId: string | null;
  completedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  executionMode?: string | null;
};

export type IntelligenceRuleOutcome = "PASS" | "WARN" | "FAIL" | "INDETERMINATE";

export type IntelligenceRuleResult = {
  ruleId: string;
  label: string;
  outcome: IntelligenceRuleOutcome | string;
  detail: string;
};

export type IntelligenceEvidenceQuality =
  | "STRONG"
  | "MODERATE"
  | "LIMITED"
  | "INSUFFICIENT";

export type IntelligenceSubtypeConfidence =
  | "EXPLICIT"
  | "INFERRED"
  | "UNCERTAIN";

export type IntelligenceCorroborationDetail = {
  compatibleNearbyReports: number;
  ignoredUnrelatedReports: number;
  deduplicatedReports: number;
  independenceNote: string;
};

export type IntelligenceVerification = {
  ruleVersion: string;
  assessedAt: string | null;
  verificationState: string;
  priorityIndicator: string;
  urgencyLevel: string;
  credibilityLevel: string;
  abuseRiskLevel: string;
  evidenceQuality: IntelligenceEvidenceQuality | null;
  inferredHazardSubtype: string | null;
  subtypeConfidence: IntelligenceSubtypeConfidence | null;
  corroborationDetail: IntelligenceCorroborationDetail | null;
  ruleResults: IntelligenceRuleResult[];
  supportingReasons: string[];
  missingEvidence: string[];
  limitations: string[];
  autoVerified: false;
};

export type ExternalWeatherFacts = {
  temperatureC: number | null;
  precipitationMm: number | null;
  rainMm: number | null;
  weatherCode: number | null;
  weatherDescription: string | null;
  windSpeedKmh: number | null;
  windGustsKmh: number | null;
  past1hPrecipitationMm: number | null;
  past3hPrecipitationMm: number | null;
  past6hPrecipitationMm: number | null;
  past24hPrecipitationMm: number | null;
  forecast3hPrecipitationMm: number | null;
  forecast6hPrecipitationMm: number | null;
  forecast24hPrecipitationMm: number | null;
  maxForecastWindKmh: number | null;
  maxForecastGustKmh: number | null;
};

export type ExternalWeatherEvidence = {
  status: "AVAILABLE" | "UNAVAILABLE";
  provider: string;
  sourceClass: string;
  synthetic: boolean;
  cached?: boolean;
  sourceUrl: string | null;
  observationTime: string | null;
  retrievalTime: string | null;
  freshness: "CURRENT" | "CACHED" | "UNKNOWN" | string;
  normalizedFacts: ExternalWeatherFacts | null;
  limitations: string[];
};

export type FloodDischargeTrend =
  | "RISING"
  | "FALLING"
  | "STABLE"
  | "INSUFFICIENT_DATA";

export type ExternalFloodFacts = {
  latestDischargeM3s: number | null;
  previousDischargeM3s: number | null;
  forecastPeakDischargeM3s: number | null;
  ensembleMeanM3s: number | null;
  ensembleMaxM3s: number | null;
  ensembleMinM3s: number | null;
  trend: FloodDischargeTrend | string;
  units: string;
  modelResolution: string;
  latestDate: string | null;
  forecastPeakDate: string | null;
};

export type ExternalFloodEvidence = {
  status: "AVAILABLE" | "UNAVAILABLE";
  provider: string;
  sourceClass: string;
  synthetic: boolean;
  sourceUrl: string | null;
  observationTime: string | null;
  retrievalTime: string | null;
  freshness: "CURRENT" | "UNKNOWN" | string;
  normalizedFacts: ExternalFloodFacts | null;
  limitations: string[];
};

export type GdacsAlertSummary = {
  eventId: string;
  eventType: string;
  eventName: string;
  alertLevel: string;
  fromDate: string | null;
  toDate: string | null;
  dateModified: string | null;
  country: string | null;
  distanceKm: number | null;
  severityText: string | null;
  reportUrl: string | null;
};

export type ExternalGdacsFacts = {
  alertCount: number;
  alerts: GdacsAlertSummary[];
};

export type GdacsMatchStatus =
  | "MATCH_FOUND"
  | "NO_MATCHING_ALERT"
  | "UNAVAILABLE"
  | "INSUFFICIENT_GEOGRAPHIC_INFO";

export type ExternalGdacsEvidence = {
  status: "AVAILABLE" | "UNAVAILABLE";
  matchStatus: GdacsMatchStatus | string;
  provider: string;
  sourceClass: string;
  synthetic: boolean;
  sourceUrl: string | null;
  observationTime: string | null;
  retrievalTime: string | null;
  freshness: "CURRENT" | "UNKNOWN" | string;
  normalizedFacts: ExternalGdacsFacts | null;
  limitations: string[];
};

export type SeismicCorrelationTier =
  | "STRONG_CORRELATION"
  | "POTENTIALLY_RELEVANT"
  | "BACKGROUND_HISTORY";

export type SeismicEventSummary = {
  eventId: string;
  magnitude: number;
  place: string;
  time: string;
  distanceKm: number | null;
  depthKm: number | null;
  hoursBeforeReport: number | null;
  correlationTier: SeismicCorrelationTier | string;
};

export type ExternalSeismicFacts = {
  eventCount: number;
  maxMagnitude: number | null;
  events: SeismicEventSummary[];
};

export type ExternalSeismicEvidence = {
  status: "AVAILABLE" | "UNAVAILABLE";
  provider: string;
  sourceClass: string;
  synthetic: boolean;
  sourceUrl: string | null;
  observationTime: string | null;
  retrievalTime: string | null;
  freshness: "RECENT_7D" | "UNKNOWN" | string;
  normalizedFacts: ExternalSeismicFacts | null;
  limitations: string[];
};

export type SyntheticSensorReading = {
  sensorId: string;
  locationLabel: string;
  barangayName: string;
  latitude: number | null;
  longitude: number | null;
  distanceKm: number | null;
  observationTime: string | null;
  waterLevelMeters: number;
  rainGaugeMmHr: number | null;
  unit: string;
  sensorStatus: "ONLINE" | "ALERT_DEMO" | string;
  illustrativeThresholdMeters: number;
  illustrativeThresholdLabel: string;
  sourceClass: string;
  synthetic: true;
};

export type ExternalSyntheticSensorFacts = {
  readingCount: number;
  readings: SyntheticSensorReading[];
};

export type ExternalSyntheticSensorEvidence = {
  status: "AVAILABLE" | "UNAVAILABLE";
  enabled: boolean;
  provider: string;
  sourceClass: string;
  synthetic: true;
  sourceUrl: string | null;
  observationTime: string | null;
  retrievalTime: string | null;
  freshness: "SYNTHETIC_FIXTURE" | string;
  normalizedFacts: ExternalSyntheticSensorFacts | null;
  limitations: string[];
};

export type IntelligenceEvidenceItem = {
  evidenceId: string;
  provider: string;
  sourceClass: string;
  sourceUrl: string | null;
  hazardType: string;
  observationTime: string | null;
  retrievalTime: string | null;
  freshness: string;
  relevanceToSos: string;
  availabilityStatus: string;
  limitations: string[];
  synthetic: boolean;
};

export type IntelligenceExternalEvidence = {
  status: "AVAILABLE" | "PARTIAL_EVIDENCE" | "UNAVAILABLE" | string;
  sosReportId: number | null;
  retrievalTime: string | null;
  weather: ExternalWeatherEvidence | null;
  flood: ExternalFloodEvidence | null;
  gdacs: ExternalGdacsEvidence | null;
  seismic: ExternalSeismicEvidence | null;
  syntheticSensors: ExternalSyntheticSensorEvidence | null;
  evidenceItems: IntelligenceEvidenceItem[];
  limitations: string[];
};

export type OperationalNearbyReport = {
  sosReportId: number;
  sosReference: string;
  emergencyType: string;
  statusCode: string;
  reportedAt: string | null;
  distanceMeters: number;
};

export type IntelligenceSpatialContext = {
  queryMode:
    | "LINKED_INCIDENT_SPATIAL"
    | "REPORT_COORDINATES_SPATIAL"
    | "COORDINATES_MISSING"
    | string
    | null;
  barangayResolution: OperationalBarangayResolution | null;
  nearbyReportCount: number;
  nearbyReports: OperationalNearbyReport[];
  nearbyIncidents: OperationalNearbyIncident[];
  suitableTeams: OperationalSuitableTeam[];
  teamCapabilityFilter: string | null;
  teamFilterFallbackUsed: boolean;
  nearbyHospitals: OperationalNearbyHospital[];
  suitableEvacuationCenters: OperationalSuitableEvacuationCenter[];
  limitations: string[];
};

export type IntelligenceRagCitation = {
  chunkId: number | string;
  chunkKey: string;
  chunkIndex: number;
  chunkText: string;
  documentId: number | null;
  documentKey: string | null;
  title: string;
  categoryCode: string | null;
  sourceName: string;
  sourceUrl: string | null;
  versionTag: string | null;
  distance: number | null;
  similarityScore: number | null;
  embeddingModel: string | null;
  embeddingDimensions: number | null;
  matchQuality: "STRONG" | "MODERATE" | "WEAK" | null;
  isAcademicAdaptation: boolean;
  sectionTitle?: string | null;
};

export type IntelligenceEligibleResourceKind =
  | "TEAM"
  | "HOSPITAL"
  | "EVACUATION_CENTER";

export type IntelligenceEligibleResourceCandidate = {
  resourceKind: IntelligenceEligibleResourceKind | string;
  candidateId: number;
  label: string;
  rationale: string;
};

export type IntelligenceAiKnowledgeCitationRef = {
  chunkKey: string;
  relevanceNote: string;
};

export type IntelligenceStructuredAiAssessment = {
  incidentSummary: string;
  suggestedPriority: string;
  supportingReasons: string[];
  relevantEvidence: string[];
  uncertainty: string[];
  recommendedConsiderations: string[];
  eligibleResourceCandidates: IntelligenceEligibleResourceCandidate[];
  knowledgeCitations: IntelligenceAiKnowledgeCitationRef[];
  limitations: string[];
};

export type IntelligenceAiAssessmentEnvelope = {
  status: "AVAILABLE" | "UNAVAILABLE" | string;
  advisoryOnly: true;
  modelProvider: string | null;
  modelName: string | null;
  requestedModel: string | null;
  promptVersion: string | null;
  assessedAt: string | null;
  assessment: IntelligenceStructuredAiAssessment | null;
  limitations: string[];
  usage: {
    promptTokens: number | null;
    completionTokens: number | null;
    totalTokens: number | null;
  } | null;
  reason?: string | null;
};

export type IntelligenceAssessmentRecord = {
  assessmentId?: number;
  workItemId?: number;
  sosReportId?: number;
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
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type ReportIntelligenceResponse = {
  sosReportId: number;
  sosReference: string;
  sosStatus: string;
  status: IntelligenceLifecycleStatus | string;
  workItem: IntelligenceWorkItem | null;
  assessment: IntelligenceAssessmentRecord | null;
};

export type RunDirectIntelligenceResponse = {
  executionMode: "DIRECT_FALLBACK" | string;
  deduplicated: boolean;
  alreadyProcessing?: boolean;
  workItem: IntelligenceWorkItem | null;
  assessment: IntelligenceAssessmentRecord | null;
};
