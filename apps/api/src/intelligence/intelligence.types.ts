import type {
  BarangayResolution,
  NearbyHospital,
  NearbyIncident,
  NearbyReport,
  SuitableEvacuationCenter,
  SuitableTeam,
} from '../spatial/spatial.types.js';

export const WORK_ITEM_STATUSES = [
  'PENDING',
  'PROCESSING',
  'COMPLETED',
  'RETRYABLE',
  'FAILED',
] as const;

export type WorkItemStatus = (typeof WORK_ITEM_STATUSES)[number];

export const ASSESSMENT_STATUSES = [
  'AVAILABLE',
  'PARTIAL_EVIDENCE',
  'UNAVAILABLE',
  'FAILED',
] as const;

export type AssessmentStatus = (typeof ASSESSMENT_STATUSES)[number];

export const KNOWLEDGE_CATEGORY_CODES = [
  'MEDICAL',
  'FIRE',
  'FLOOD',
  'TRAPPED',
  'SUPPLIES',
  'OTHER',
  'GENERAL',
] as const;

export type KnowledgeCategoryCode = (typeof KNOWLEDGE_CATEGORY_CODES)[number];

export const PRIORITY_INDICATORS = [
  'LOW',
  'MEDIUM',
  'HIGH',
  'CRITICAL',
] as const;

export type PriorityIndicator = (typeof PRIORITY_INDICATORS)[number];

export interface IntelligenceWorkItem {
  workItemId: number;
  workKey: string;
  sosReportId: number;
  statusCode: WorkItemStatus;
  attemptCount: number;
  maxAttempts: number;
  /** Unique per-claim lease token issued on CLAIM UPDATE and cleared on completion/failure. */
  leaseToken: string | null;
  leaseOwner: string | null;
  leaseExpiresAt: string | null;
  nextRetryAt: string | null;
  lastError: string | null;
  correlationId: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IntelligenceReportFact {
  sosReportId: number;
  sosReference: string;
  emergencyType: string;
  peopleCount: number;
  description: string | null;
  statusCode: string;
  reportedAt: string | null;
  receivedAt: string | null;
  gpsAccuracyMeters: number | null;
  connectivityCode: string | null;
  transportCode: string | null;
  latitude: number | null;
  longitude: number | null;
  barangayId: number | null;
  barangayDisplayName: string | null;
  districtNo: number | null;
}

export interface IntelligenceLinkedIncident {
  incidentId: number;
  incidentReference: string;
  incidentTypeCode: string;
  statusCode: string;
  priorityCode: string;
  title: string;
  linkType: string;
}

export interface IntelligenceSpatialContext {
  queryMode:
    | 'LINKED_INCIDENT_SPATIAL'
    | 'REPORT_COORDINATES_SPATIAL'
    | 'COORDINATES_MISSING';
  barangayResolution: BarangayResolution;
  nearbyReportCount: number;
  nearbyReports: NearbyReport[];
  nearbyIncidents: NearbyIncident[];
  suitableTeams: SuitableTeam[];
  teamCapabilityFilter: string | null;
  teamFilterFallbackUsed: boolean;
  nearbyHospitals: NearbyHospital[];
  suitableEvacuationCenters: SuitableEvacuationCenter[];
  limitations: string[];
}

export interface IntelligenceWorkContext {
  workItem: IntelligenceWorkItem;
  report: IntelligenceReportFact;
  linkedIncident: IntelligenceLinkedIncident | null;
  spatialContext: IntelligenceSpatialContext;
}

export const EVIDENCE_SOURCE_CLASSES = [
  'WEATHER_MODEL',
  'INTERNATIONAL_AUTH',
  'OFFICIAL_PH',
  'OFFICIAL_LOCAL_QC',
  'LOCAL_SENSOR',
  'CITIZEN_REPORT',
  'PUBLIC_SUPPORTING',
] as const;

export type EvidenceSourceClass = (typeof EVIDENCE_SOURCE_CLASSES)[number];

export const HAZARD_SUBTYPES = [
  'FLOOD',
  'HEAVY_RAIN_STORM',
  'EARTHQUAKE',
  'FIRE',
  'TRAPPED_RESCUE',
  'MEDICAL',
  'TRAFFIC',
  'POLICE_CRIME',
  'UTILITY_OUTAGE',
  'OTHER',
  'UNCERTAIN',
] as const;

export type HazardSubtype = (typeof HAZARD_SUBTYPES)[number];

export interface NormalizedEvidenceItem {
  evidenceId: string;
  provider: string;
  sourceClass: EvidenceSourceClass;
  sourceUrl: string;
  hazardType: string;
  observationTime: string | null;
  retrievalTime: string;
  geographicScope: Record<string, unknown> | null;
  normalizedFacts: Record<string, unknown> | null;
  units: Record<string, string>;
  freshness: string;
  relevanceToSos:
    | 'SUPPORTING'
    | 'CONTEXTUAL'
    | 'BACKGROUND'
    | 'NO_MATCH'
    | 'UNAVAILABLE';
  availabilityStatus: 'AVAILABLE' | 'NO_MATCH' | 'UNAVAILABLE';
  limitations: string[];
  synthetic: boolean;
  sosReportId: number;
  workItemId?: number | null;
}

export interface DeterministicRuleCheck {
  ruleId: string;
  label: string;
  outcome: 'PASS' | 'WARN' | 'FAIL' | 'INDETERMINATE';
  detail: string;
}

export interface DeterministicCorroborationDetail {
  compatibleNearbyReports: number;
  ignoredUnrelatedReports: number;
  deduplicatedReports: number;
  independenceNote: string;
}

export interface DeterministicVerificationResult {
  ruleVersion: 'sangga-verify-v2.0.0';
  assessedAt: string;
  verificationState:
    | 'CORROBORATED'
    | 'NEEDS_REVIEW'
    | 'PARTIAL_EVIDENCE'
    | 'LOW_CONFIDENCE';
  priorityIndicator: PriorityIndicator;
  urgencyLevel: PriorityIndicator;
  credibilityLevel: 'HIGH' | 'MEDIUM' | 'LOW' | 'INDETERMINATE';
  abuseRiskLevel: 'LOW' | 'ELEVATED' | 'HIGH';
  evidenceQuality: 'STRONG' | 'MODERATE' | 'LIMITED' | 'INSUFFICIENT';
  inferredHazardSubtype: HazardSubtype;
  subtypeConfidence: 'EXPLICIT' | 'INFERRED' | 'UNCERTAIN';
  corroborationDetail?: DeterministicCorroborationDetail;
  ruleResults: DeterministicRuleCheck[];
  supportingReasons: string[];
  missingEvidence: string[];
  limitations: string[];
  autoVerified: false;
}

export interface ExternalWeatherFacts {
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
}

export interface ExternalWeatherEvidence {
  status: 'AVAILABLE' | 'UNAVAILABLE';
  provider: 'Open-Meteo';
  sourceClass: 'WEATHER_MODEL';
  synthetic: false;
  cached?: boolean;
  sourceUrl: string;
  observationTime: string | null;
  retrievalTime: string;
  geographicScope: {
    latitude: number;
    longitude: number;
    timezone: string;
  } | null;
  normalizedFacts: ExternalWeatherFacts | null;
  freshness: 'CURRENT' | 'CACHED' | 'UNKNOWN';
  limitations: string[];
}

export type FloodDischargeTrend =
  | 'RISING'
  | 'FALLING'
  | 'STABLE'
  | 'INSUFFICIENT_DATA';

export interface ExternalFloodFacts {
  latestDischargeM3s: number | null;
  previousDischargeM3s: number | null;
  forecastPeakDischargeM3s: number | null;
  ensembleMeanM3s: number | null;
  ensembleMaxM3s: number | null;
  ensembleMinM3s: number | null;
  trend: FloodDischargeTrend;
  units: 'm³/s';
  modelResolution: string;
  latestDate: string | null;
  forecastPeakDate: string | null;
}

export interface ExternalFloodEvidence {
  status: 'AVAILABLE' | 'UNAVAILABLE';
  provider: 'Open-Meteo Flood / GloFAS';
  sourceClass: 'WEATHER_MODEL';
  synthetic: false;
  sourceUrl: string;
  observationTime: string | null;
  retrievalTime: string;
  geographicScope: {
    latitude: number;
    longitude: number;
    pastDays: number;
    forecastDays: number;
  } | null;
  normalizedFacts: ExternalFloodFacts | null;
  freshness: 'CURRENT' | 'UNKNOWN';
  limitations: string[];
}

export interface GdacsAlertSummary {
  eventId: string;
  eventType: string;
  eventName: string;
  alertLevel: 'Green' | 'Orange' | 'Red' | string;
  fromDate: string | null;
  toDate: string | null;
  dateModified: string | null;
  country: string | null;
  distanceKm: number | null;
  severityText: string | null;
  reportUrl: string | null;
}

export interface ExternalGdacsFacts {
  alertCount: number;
  alerts: GdacsAlertSummary[];
}

export interface ExternalGdacsEvidence {
  status: 'AVAILABLE' | 'UNAVAILABLE';
  matchStatus:
    | 'MATCH_FOUND'
    | 'NO_MATCHING_ALERT'
    | 'UNAVAILABLE'
    | 'INSUFFICIENT_GEOGRAPHIC_INFO';
  provider: 'GDACS';
  sourceClass: 'INTERNATIONAL_AUTH';
  synthetic: false;
  sourceUrl: string;
  observationTime: string | null;
  retrievalTime: string;
  geographicScope: {
    latitude: number;
    longitude: number;
    country: string;
    eventTypes: string[];
  } | null;
  normalizedFacts: ExternalGdacsFacts | null;
  freshness: 'CURRENT' | 'UNKNOWN';
  limitations: string[];
}

export type SeismicCorrelationTier =
  | 'STRONG_CORRELATION'
  | 'POTENTIALLY_RELEVANT'
  | 'BACKGROUND_HISTORY';

export interface SeismicEventSummary {
  eventId: string;
  magnitude: number;
  place: string;
  time: string;
  distanceKm: number | null;
  depthKm: number | null;
  hoursBeforeReport: number | null;
  correlationTier: SeismicCorrelationTier;
}

export interface ExternalSeismicFacts {
  eventCount: number;
  maxMagnitude: number | null;
  events: SeismicEventSummary[];
}

export interface ExternalSeismicEvidence {
  status: 'AVAILABLE' | 'UNAVAILABLE';
  provider: 'USGS Earthquake Hazards Program';
  sourceClass: 'INTERNATIONAL_AUTH';
  synthetic: false;
  sourceUrl: string;
  observationTime: string | null;
  retrievalTime: string;
  geographicScope: {
    latitude: number;
    longitude: number;
    maxRadiusKm: number;
    minMagnitude: number;
    startTime: string;
  } | null;
  normalizedFacts: ExternalSeismicFacts | null;
  freshness: 'RECENT_7D' | 'UNKNOWN';
  limitations: string[];
}

export interface SyntheticSensorReading {
  sensorId: string;
  locationLabel: string;
  barangayName: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  observationTime: string;
  waterLevelMeters: number;
  rainGaugeMmHr: number | null;
  unit: string;
  sensorStatus: 'ONLINE' | 'ALERT_DEMO';
  illustrativeThresholdMeters: number;
  illustrativeThresholdLabel: string;
  sourceClass: 'LOCAL_SENSOR';
  synthetic: true;
}

export interface ExternalSyntheticSensorFacts {
  readingCount: number;
  readings: SyntheticSensorReading[];
}

export interface ExternalSyntheticSensorEvidence {
  status: 'AVAILABLE' | 'UNAVAILABLE';
  enabled: boolean;
  provider: 'SANGGA Academic Simulated QC Sensor Feed';
  sourceClass: 'LOCAL_SENSOR';
  synthetic: true;
  sourceUrl: string;
  observationTime: string | null;
  retrievalTime: string;
  geographicScope: {
    latitude: number;
    longitude: number;
    mode: 'ACADEMIC_SIMULATION';
  } | null;
  normalizedFacts: ExternalSyntheticSensorFacts | null;
  freshness: 'SYNTHETIC_FIXTURE';
  limitations: string[];
}

export interface ExternalEvidenceBundle {
  status: 'AVAILABLE' | 'PARTIAL_EVIDENCE' | 'UNAVAILABLE';
  sosReportId: number;
  retrievalTime: string;
  weather: ExternalWeatherEvidence;
  flood: ExternalFloodEvidence;
  gdacs: ExternalGdacsEvidence;
  seismic: ExternalSeismicEvidence;
  syntheticSensors: ExternalSyntheticSensorEvidence | null;
  evidenceItems: NormalizedEvidenceItem[];
  limitations: string[];
}

export interface CorpusChunkRecord {
  documentKey: string;
  title: string;
  categoryCode: KnowledgeCategoryCode;
  sourceName: string;
  sourceUrl: string | null;
  versionTag: string;
  documentContentHash: string;
  chunkKey: string;
  chunkIndex: number;
  text: string;
  contentHash: string;
}

export interface CorpusDocumentRecord {
  documentKey: string;
  title: string;
  categoryCode: KnowledgeCategoryCode;
  sourceName: string;
  sourceUrl: string | null;
  versionTag: string;
  documentContentHash: string;
  chunks: Array<{
    chunkKey: string;
    chunkIndex: number;
    text: string;
    contentHash: string;
  }>;
}

export interface CuratedCorpusPayload {
  corpusVersion: string;
  jurisdiction: string;
  documentCount: number;
  chunkCount: number;
  documents: CorpusDocumentRecord[];
  chunks: CorpusChunkRecord[];
}

export interface UpsertKnowledgeChunkInput {
  documentKey: string;
  title: string;
  categoryCode: KnowledgeCategoryCode;
  sourceName: string;
  sourceUrl: string | null;
  versionTag: string;
  documentContentHash?: string;
  chunkKey: string;
  chunkIndex: number;
  text: string;
  contentHash?: string;
  embedding: number[];
  embeddingModel: string;
}

export interface UpsertKnowledgeResult {
  upsertedDocuments: number;
  upsertedChunks: number;
  embeddingModels: string[];
  embeddingDimensions: number[];
}

export interface RagCitation {
  chunkId: number;
  chunkKey: string;
  chunkIndex: number;
  chunkText: string;
  documentId: number;
  documentKey: string;
  title: string;
  categoryCode: KnowledgeCategoryCode;
  sourceName: string;
  sourceUrl: string | null;
  versionTag: string;
  distance: number;
  similarityScore: number;
  embeddingModel: string | null;
  embeddingDimensions: number;
  matchQuality?: 'STRONG' | 'MODERATE' | 'WEAK';
  isAcademicAdaptation?: boolean;
}

export interface RagSearchResult {
  status: 'AVAILABLE' | 'UNAVAILABLE';
  retrievalMethod: 'ORACLE_VECTOR_COSINE';
  queryEmbeddingModel: string | null;
  queryDimensions: number | null;
  storedModels?: string[];
  droppedWeakCount?: number;
  citations: RagCitation[];
  limitations: string[];
  reason?: string;
}

export interface EligibleResourceCandidate {
  resourceKind: 'TEAM' | 'HOSPITAL' | 'EVACUATION_CENTER';
  candidateId: number;
  label: string;
  rationale: string;
}

export interface AiKnowledgeCitationRef {
  chunkKey: string;
  relevanceNote: string;
}

export interface AiAssessmentPayload {
  incidentSummary: string;
  suggestedPriority: PriorityIndicator;
  supportingReasons: string[];
  relevantEvidence: string[];
  uncertainty: string[];
  recommendedConsiderations: string[];
  eligibleResourceCandidates: EligibleResourceCandidate[];
  knowledgeCitations: AiKnowledgeCitationRef[];
  limitations: string[];
}

export interface AiAssessmentResult {
  status: 'AVAILABLE' | 'UNAVAILABLE';
  advisoryOnly: true;
  modelProvider: string;
  modelName: string;
  requestedModel?: string;
  promptVersion?: string;
  assessedAt: string;
  assessment: AiAssessmentPayload | null;
  limitations: string[];
  usage?: {
    promptTokens: number | null;
    completionTokens: number | null;
    totalTokens: number | null;
  } | null;
  reason?: string;
}

export interface IntelligenceAssessmentRecord {
  assessmentId: number;
  workItemId: number;
  sosReportId: number;
  assessmentStatus: AssessmentStatus;
  ruleVersion: string;
  verification: DeterministicVerificationResult | null;
  externalEvidence: ExternalEvidenceBundle | null;
  spatialContext: IntelligenceSpatialContext | null;
  ragCitations: RagCitation[];
  aiAssessment: AiAssessmentResult | null;
  limitations: string[];
  modelProvider: string | null;
  modelName: string | null;
  assessedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface CompleteAssessmentInput {
  assessmentStatus: AssessmentStatus;
  ruleVersion: string;
  verification: DeterministicVerificationResult;
  externalEvidence: ExternalEvidenceBundle;
  spatialContext: IntelligenceSpatialContext;
  ragCitations: RagCitation[];
  aiAssessment: AiAssessmentResult;
  limitations: string[];
  modelProvider: string | null;
  modelName: string | null;
  assessedAt: string;
}

export interface CompleteAssessmentResult {
  assessment: IntelligenceAssessmentRecord;
  workItem: IntelligenceWorkItem;
  deduplicated: boolean;
}

export interface ReportIntelligenceResponse {
  sosReportId: number;
  sosReference: string;
  sosStatus: string;
  status: AssessmentStatus | WorkItemStatus | 'NOT_QUEUED';
  workItem: IntelligenceWorkItem | null;
  assessment: IntelligenceAssessmentRecord | null;
}

export interface EmbeddingResolution {
  status: 'AVAILABLE' | 'UNAVAILABLE';
  vector: number[] | null;
  dimensions: number | null;
  model: string | null;
  provider: 'n8n-precomputed' | 'nvidia-nim' | 'gemini-fallback' | 'none';
  reason?: string;
}

export interface BatchEmbeddingResolution {
  status: 'AVAILABLE' | 'UNAVAILABLE';
  embeddings: number[][];
  dimensions: number | null;
  model: string | null;
  provider: 'nvidia-nim' | 'gemini-fallback' | 'none';
  reason?: string;
}

export interface WorkItemLeaseClaim {
  leaseToken: string;
  attemptCount?: number;
  leaseOwner?: string;
}

export interface ClaimWorkItemInput {
  leaseOwner: string;
  leaseSeconds: number;
}

export interface RenewLeaseInput {
  leaseToken: string;
  leaseSeconds: number;
}

export interface FailWorkItemInput {
  errorMessage: string;
  retryable: boolean;
  leaseToken?: string;
  attemptCount?: number;
}

export interface RagQueryInput {
  queryVector?: number[];
  embeddingModel?: string;
  categoryCode?: KnowledgeCategoryCode;
  topK: number;
  queryText?: string;
  leaseToken?: string;
  attemptCount?: number;
}

export interface DirectFallbackResult {
  executionMode: 'DIRECT_FALLBACK';
  deduplicated: boolean;
  alreadyProcessing?: boolean;
  workItem: IntelligenceWorkItem;
  assessment: CompleteAssessmentResult['assessment'] | null;
}

export interface IntelligenceRepository {
  enqueueWorkItem(
    sosReportId: number,
    correlationId: string | null,
  ): Promise<IntelligenceWorkItem>;
  claimNextWorkItem(
    leaseOwner: string,
    leaseSeconds: number,
  ): Promise<IntelligenceWorkItem | null>;
  renewWorkItemLease(
    workItemId: number,
    leaseToken: string,
    leaseSeconds: number,
  ): Promise<IntelligenceWorkItem>;
  verifyActiveLease(
    workItemId: number,
    leaseToken: string,
    attemptCount?: number,
  ): Promise<IntelligenceWorkItem>;
  getWorkItemContext(workItemId: number): Promise<IntelligenceWorkContext>;
  getReportCoordinates(sosReportId: number): Promise<{
    sosReportId: number;
    latitude: number | null;
    longitude: number | null;
    emergencyType: string;
  } | null>;
  upsertKnowledgeChunks(
    chunks: UpsertKnowledgeChunkInput[],
  ): Promise<UpsertKnowledgeResult>;
  searchKnowledgeVectors(
    queryVector: number[],
    dimensions: number,
    embeddingModel: string | null,
    categoryCode: KnowledgeCategoryCode | null,
    topK: number,
  ): Promise<{
    citations: RagCitation[];
    embeddedChunkCount: number;
    storedDimensions: number | null;
    storedModels: string[];
    droppedWeakCount: number;
  }>;
  completeAssessment(
    workItemId: number,
    input: CompleteAssessmentInput,
    lease?: WorkItemLeaseClaim,
  ): Promise<CompleteAssessmentResult>;
  failWorkItem(
    workItemId: number,
    errorMessage: string,
    retryable: boolean,
    lease?: WorkItemLeaseClaim,
  ): Promise<IntelligenceWorkItem>;
  findAssessmentByReportId(
    sosReportId: number,
  ): Promise<ReportIntelligenceResponse | null>;
  retryByReportId(
    sosReportId: number,
    correlationId: string | null,
  ): Promise<IntelligenceWorkItem>;
  claimSpecificWorkItem(
    workItemId: number,
    leaseOwner: string,
    leaseSeconds: number,
  ): Promise<IntelligenceWorkItem | null>;
}

export const INTELLIGENCE_REPOSITORY = Symbol('INTELLIGENCE_REPOSITORY');
export const INTELLIGENCE_FETCH = Symbol('INTELLIGENCE_FETCH');
