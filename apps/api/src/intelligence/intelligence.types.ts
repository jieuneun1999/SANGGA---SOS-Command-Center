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

export interface DeterministicRuleCheck {
  ruleId: string;
  label: string;
  outcome: 'PASS' | 'WARN' | 'FAIL' | 'INDETERMINATE';
  detail: string;
}

export interface DeterministicVerificationResult {
  ruleVersion: 'sangga-verify-v1.0.0';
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
  windSpeedKmh: number | null;
}

export interface ExternalWeatherEvidence {
  status: 'AVAILABLE' | 'UNAVAILABLE';
  provider: 'Open-Meteo';
  sourceUrl: string;
  observationTime: string | null;
  retrievalTime: string;
  geographicScope: {
    latitude: number;
    longitude: number;
    timezone: string;
  } | null;
  normalizedFacts: ExternalWeatherFacts | null;
  freshness: 'CURRENT' | 'UNKNOWN';
  limitations: string[];
}

export interface SeismicEventSummary {
  eventId: string;
  magnitude: number;
  place: string;
  time: string;
  distanceKm: number | null;
  depthKm: number | null;
}

export interface ExternalSeismicFacts {
  eventCount: number;
  maxMagnitude: number | null;
  events: SeismicEventSummary[];
}

export interface ExternalSeismicEvidence {
  status: 'AVAILABLE' | 'UNAVAILABLE';
  provider: 'USGS Earthquake Hazards Program';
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

export interface ExternalEvidenceBundle {
  status: 'AVAILABLE' | 'PARTIAL_EVIDENCE' | 'UNAVAILABLE';
  sosReportId: number;
  retrievalTime: string;
  weather: ExternalWeatherEvidence;
  seismic: ExternalSeismicEvidence;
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
}

export interface RagSearchResult {
  status: 'AVAILABLE' | 'UNAVAILABLE';
  retrievalMethod: 'ORACLE_VECTOR_COSINE';
  queryEmbeddingModel: string | null;
  queryDimensions: number | null;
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
  assessedAt: string;
  assessment: AiAssessmentPayload | null;
  limitations: string[];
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

export interface ClaimWorkItemInput {
  leaseOwner: string;
  leaseSeconds: number;
}

export interface FailWorkItemInput {
  errorMessage: string;
  retryable: boolean;
}

export interface RagQueryInput {
  queryVector?: number[];
  embeddingModel?: string;
  categoryCode?: KnowledgeCategoryCode;
  topK: number;
  queryText?: string;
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
    categoryCode: KnowledgeCategoryCode | null,
    topK: number,
  ): Promise<{
    citations: RagCitation[];
    embeddedChunkCount: number;
    storedDimensions: number | null;
  }>;
  completeAssessment(
    workItemId: number,
    input: CompleteAssessmentInput,
  ): Promise<CompleteAssessmentResult>;
  failWorkItem(
    workItemId: number,
    errorMessage: string,
    retryable: boolean,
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
