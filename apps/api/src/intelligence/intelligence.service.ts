import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';

import { CorrelationContext } from '../common/correlation-context.js';
import {
  CommittedEventPublisher,
  type OperationalEventTransport,
} from '../realtime/realtime-publisher.js';
import {
  isOperationalEventName,
  type OperationalEventEnvelope,
  type OperationalEventName,
} from '../realtime/realtime.contract.js';
import { sanitizeRealtimePayload } from '../realtime/realtime.sanitizer.js';
import { OPERATIONAL_EVENT_TRANSPORT } from '../realtime/realtime.tokens.js';
import { AiAssessmentService } from './ai-assessment.service.js';
import { DeterministicVerificationService } from './deterministic-verification.service.js';
import { EmbeddingService } from './embedding.service.js';
import { ExternalEvidenceService } from './external-evidence.service.js';
import {
  extractLeaseClaim,
  isPlainObject,
  loadCuratedCorpus,
} from './intelligence.contract.js';
import {
  INTELLIGENCE_REPOSITORY,
  type AiAssessmentResult,
  type AssessmentStatus,
  type ClaimWorkItemInput,
  type CompleteAssessmentResult,
  type CuratedCorpusPayload,
  type DeterministicVerificationResult,
  type DirectFallbackResult,
  type ExternalEvidenceBundle,
  type FailWorkItemInput,
  type IntelligenceRepository,
  type IntelligenceWorkContext,
  type IntelligenceWorkItem,
  type RagCitation,
  type RagQueryInput,
  type RagSearchResult,
  type RenewLeaseInput,
  type ReportIntelligenceResponse,
  type UpsertKnowledgeChunkInput,
  type UpsertKnowledgeResult,
  type WorkItemLeaseClaim,
} from './intelligence.types.js';

const INTELLIGENCE_UPDATED_EVENT =
  'intelligence.updated' as OperationalEventName;

function buildRagQueryText(context: IntelligenceWorkContext): string {
  const { report } = context;
  const parts = [
    `${report.emergencyType} emergency response SOP Quezon City`,
    report.barangayDisplayName
      ? `Barangay ${report.barangayDisplayName}`
      : null,
    report.peopleCount >= 5 ? 'mass casualty multi-person triage' : null,
    report.connectivityCode === 'OFFLINE' ||
    report.connectivityCode === 'DEGRADED'
      ? 'offline degraded communication continuity'
      : null,
    report.description ? report.description.slice(0, 600) : null,
  ].filter((part): part is string => Boolean(part));
  return parts.join('. ');
}

function mergeUniqueStrings(...lists: Array<readonly string[] | undefined>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const list of lists) {
    if (!list) continue;
    for (const item of list) {
      const trimmed = item.trim();
      if (!trimmed || seen.has(trimmed)) continue;
      seen.add(trimmed);
      result.push(trimmed);
    }
  }
  return result;
}

function parseCallbackLeaseClaim(
  record: Record<string, unknown>,
): WorkItemLeaseClaim | undefined {
  if (record.leaseToken !== undefined && record.leaseToken !== null) {
    if (
      typeof record.leaseToken !== 'string' ||
      record.leaseToken.trim().length === 0 ||
      record.leaseToken.trim().length > 64
    ) {
      throw new BadRequestException(
        'leaseToken must be a non-empty string up to 64 characters',
      );
    }
  }
  if (record.attemptCount !== undefined && record.attemptCount !== null) {
    if (
      typeof record.attemptCount !== 'number' ||
      !Number.isSafeInteger(record.attemptCount) ||
      record.attemptCount < 1
    ) {
      throw new BadRequestException(
        'attemptCount must be a positive safe integer',
      );
    }
  }
  return extractLeaseClaim(record);
}

function assertContextCoherence(
  record: Record<string, unknown>,
  context: IntelligenceWorkContext,
): void {
  if (record.context === undefined || record.context === null) return;
  if (!isPlainObject(record.context)) {
    throw new BadRequestException('context must be a JSON object');
  }
  if (isPlainObject(record.context.workItem)) {
    const suppliedWorkId = record.context.workItem.workItemId;
    if (
      typeof suppliedWorkId === 'number' &&
      suppliedWorkId !== context.workItem.workItemId
    ) {
      throw new BadRequestException('context.workItem.workItemId mismatch');
    }
    const suppliedWorkReportId = record.context.workItem.sosReportId;
    if (
      typeof suppliedWorkReportId === 'number' &&
      suppliedWorkReportId !== context.report.sosReportId
    ) {
      throw new BadRequestException('context.workItem.sosReportId mismatch');
    }
  }
  if (isPlainObject(record.context.report)) {
    const suppliedReportId = record.context.report.sosReportId;
    if (
      typeof suppliedReportId === 'number' &&
      suppliedReportId !== context.report.sosReportId
    ) {
      throw new BadRequestException('context.report.sosReportId mismatch');
    }
  }
}

function extractValidatedExternalEvidence(
  record: Record<string, unknown>,
  context: IntelligenceWorkContext,
): ExternalEvidenceBundle | null {
  if (record.externalEvidence === undefined || record.externalEvidence === null) {
    return null;
  }
  if (!isPlainObject(record.externalEvidence)) {
    throw new BadRequestException('externalEvidence must be a JSON object');
  }
  if (record.externalEvidence.sosReportId !== context.report.sosReportId) {
    throw new BadRequestException('externalEvidence.sosReportId mismatch');
  }
  if (Array.isArray(record.externalEvidence.evidenceItems)) {
    for (const item of record.externalEvidence.evidenceItems) {
      if (!isPlainObject(item)) continue;
      if (
        typeof item.sosReportId === 'number' &&
        item.sosReportId !== context.report.sosReportId
      ) {
        throw new BadRequestException(
          'externalEvidence.evidenceItems sosReportId mismatch',
        );
      }
      if (
        typeof item.workItemId === 'number' &&
        item.workItemId !== context.workItem.workItemId
      ) {
        throw new BadRequestException(
          'externalEvidence.evidenceItems workItemId mismatch',
        );
      }
    }
  }
  return record.externalEvidence as unknown as ExternalEvidenceBundle;
}

function extractValidatedVerification(
  record: Record<string, unknown>,
): DeterministicVerificationResult | null {
  if (record.verification === undefined || record.verification === null) {
    return null;
  }
  if (!isPlainObject(record.verification)) {
    throw new BadRequestException('verification must be a JSON object');
  }
  if (record.verification.autoVerified !== false) {
    throw new BadRequestException('verification.autoVerified must be false');
  }
  if (
    typeof record.verification.ruleVersion !== 'string' ||
    !record.verification.ruleVersion.trim() ||
    typeof record.verification.verificationState !== 'string' ||
    typeof record.verification.priorityIndicator !== 'string' ||
    !Array.isArray(record.verification.ruleResults)
  ) {
    throw new BadRequestException('verification payload is incomplete');
  }
  return record.verification as unknown as DeterministicVerificationResult;
}

function extractValidatedRagContext(record: Record<string, unknown>): {
  ragResult: RagSearchResult | null;
  ragCitations: RagCitation[];
} {
  if (
    record.ragResult !== undefined &&
    record.ragResult !== null &&
    !isPlainObject(record.ragResult)
  ) {
    throw new BadRequestException('ragResult must be a JSON object');
  }
  const ragResult = isPlainObject(record.ragResult)
    ? (record.ragResult as unknown as RagSearchResult)
    : null;
  if (
    ragResult &&
    ragResult.citations !== undefined &&
    !Array.isArray(ragResult.citations)
  ) {
    throw new BadRequestException('ragResult.citations must be an array');
  }
  if (
    record.ragCitations !== undefined &&
    record.ragCitations !== null &&
    !Array.isArray(record.ragCitations)
  ) {
    throw new BadRequestException('ragCitations must be an array');
  }
  const rawCitations = Array.isArray(ragResult?.citations)
    ? ragResult.citations
    : Array.isArray(record.ragCitations)
      ? record.ragCitations
      : [];
  for (const entry of rawCitations) {
    if (
      !isPlainObject(entry) ||
      typeof entry.chunkKey !== 'string' ||
      !entry.chunkKey.trim() ||
      typeof entry.title !== 'string' ||
      !entry.title.trim()
    ) {
      throw new BadRequestException('Invalid ragCitations entry');
    }
  }
  return { ragResult, ragCitations: rawCitations as RagCitation[] };
}

function extractValidatedAiAssessment(
  record: Record<string, unknown>,
  context: IntelligenceWorkContext,
  ragCitations: RagCitation[],
): AiAssessmentResult | null {
  const raw =
    record.aiResult !== undefined ? record.aiResult : record.aiAssessment;
  if (raw === undefined || raw === null) {
    return null;
  }
  if (!isPlainObject(raw)) {
    throw new BadRequestException('aiResult must be a JSON object');
  }
  if (raw.advisoryOnly !== true) {
    throw new BadRequestException('aiAssessment.advisoryOnly must be true');
  }
  if (raw.status !== 'AVAILABLE' && raw.status !== 'UNAVAILABLE') {
    throw new BadRequestException(
      'aiAssessment.status must be AVAILABLE or UNAVAILABLE',
    );
  }
  if (raw.assessment !== null && raw.assessment !== undefined) {
    if (!isPlainObject(raw.assessment)) {
      throw new BadRequestException(
        'aiAssessment.assessment must be an object or null',
      );
    }
    if (Array.isArray(raw.assessment.eligibleResourceCandidates)) {
      const teamIds = new Set(
        context.spatialContext.suitableTeams.map((t) => t.teamId),
      );
      const hospitalIds = new Set(
        context.spatialContext.nearbyHospitals.map((h) => h.hospitalId),
      );
      const evacIds = new Set(
        context.spatialContext.suitableEvacuationCenters.map(
          (e) => e.evacuationCenterId,
        ),
      );
      for (const cand of raw.assessment.eligibleResourceCandidates) {
        if (!isPlainObject(cand)) {
          throw new BadRequestException(
            'Invalid eligibleResourceCandidates entry',
          );
        }
        const id = cand.candidateId;
        if (typeof id !== 'number' || !Number.isSafeInteger(id)) {
          throw new BadRequestException(
            'aiAssessment.eligibleResourceCandidates candidateId must be an integer',
          );
        }
        if (cand.resourceKind === 'TEAM' && !teamIds.has(id)) {
          throw new BadRequestException(
            'aiAssessment.eligibleResourceCandidates contains ungrounded TEAM candidateId',
          );
        }
        if (cand.resourceKind === 'HOSPITAL' && !hospitalIds.has(id)) {
          throw new BadRequestException(
            'aiAssessment.eligibleResourceCandidates contains ungrounded HOSPITAL candidateId',
          );
        }
        if (cand.resourceKind === 'EVACUATION_CENTER' && !evacIds.has(id)) {
          throw new BadRequestException(
            'aiAssessment.eligibleResourceCandidates contains ungrounded EVACUATION_CENTER candidateId',
          );
        }
      }
    }
    if (Array.isArray(raw.assessment.knowledgeCitations)) {
      const validChunkKeys = new Set(ragCitations.map((c) => c.chunkKey));
      for (const ref of raw.assessment.knowledgeCitations) {
        if (
          !isPlainObject(ref) ||
          typeof ref.chunkKey !== 'string' ||
          !validChunkKeys.has(ref.chunkKey)
        ) {
          throw new BadRequestException(
            'aiAssessment.knowledgeCitations contains ungrounded chunkKey',
          );
        }
      }
    }
  }
  return raw as unknown as AiAssessmentResult;
}

@Injectable()
export class IntelligenceService {
  private readonly logger = new Logger(IntelligenceService.name);

  constructor(
    @Inject(INTELLIGENCE_REPOSITORY)
    private readonly repository: IntelligenceRepository,
    private readonly deterministic: DeterministicVerificationService,
    private readonly externalEvidence: ExternalEvidenceService,
    private readonly embedding: EmbeddingService,
    private readonly aiAssessment: AiAssessmentService,
    private readonly correlation: CorrelationContext,
    @Optional() private readonly publisher?: CommittedEventPublisher,
    @Optional()
    @Inject(OPERATIONAL_EVENT_TRANSPORT)
    private readonly transport?: OperationalEventTransport,
  ) {}

  async claimWorkItem(input: ClaimWorkItemInput): Promise<{
    claimed: boolean;
    workItem: IntelligenceWorkItem | null;
  }> {
    const workItem = await this.repository.claimNextWorkItem(
      input.leaseOwner,
      input.leaseSeconds,
    );
    return {
      claimed: workItem !== null,
      workItem,
    };
  }

  renewWorkItemLease(
    workItemId: number,
    input: RenewLeaseInput,
  ): Promise<IntelligenceWorkItem> {
    return this.repository.renewWorkItemLease(
      workItemId,
      input.leaseToken,
      input.leaseSeconds,
    );
  }

  getWorkItemContext(workItemId: number): Promise<IntelligenceWorkContext> {
    return this.repository.getWorkItemContext(workItemId);
  }

  async verifyWorkItem(
    workItemId: number,
    body?: unknown,
  ): Promise<DeterministicVerificationResult> {
    const record = isPlainObject(body) ? body : {};
    const lease = parseCallbackLeaseClaim(record);
    if (lease) {
      await this.repository.verifyActiveLease(
        workItemId,
        lease.leaseToken,
        lease.attemptCount,
      );
    }

    const context = await this.repository.getWorkItemContext(workItemId);
    assertContextCoherence(record, context);
    const external = extractValidatedExternalEvidence(record, context);

    return this.deterministic.evaluate(context, external);
  }

  async fetchExternalEvidenceForWorkItem(
    workItemId: number,
    body?: unknown,
  ): Promise<ExternalEvidenceBundle> {
    const record = isPlainObject(body) ? body : {};
    const lease = parseCallbackLeaseClaim(record);
    if (lease) {
      await this.repository.verifyActiveLease(
        workItemId,
        lease.leaseToken,
        lease.attemptCount,
      );
    }

    const context = await this.repository.getWorkItemContext(workItemId);
    if (
      record.sosReportId !== undefined &&
      record.sosReportId !== null &&
      record.sosReportId !== context.report.sosReportId
    ) {
      throw new BadRequestException('sosReportId mismatch for work item');
    }

    return this.externalEvidence.fetchEvidence({
      sosReportId: context.report.sosReportId,
      workItemId,
      latitude: context.report.latitude,
      longitude: context.report.longitude,
      emergencyType: context.report.emergencyType,
      reportedAt: context.report.reportedAt,
    });
  }

  async searchRagForWorkItem(
    workItemId: number,
    input: RagQueryInput,
  ): Promise<RagSearchResult> {
    if (input.leaseToken) {
      await this.repository.verifyActiveLease(
        workItemId,
        input.leaseToken,
        input.attemptCount,
      );
    }

    let queryText = input.queryText?.trim() ?? '';
    if (!queryText && !input.queryVector) {
      const context = await this.repository.getWorkItemContext(workItemId);
      queryText = buildRagQueryText(context);
    }

    const resolved = await this.embedding.resolveQueryEmbedding({
      queryVector: input.queryVector,
      embeddingModel: input.embeddingModel,
      queryText: queryText || 'Quezon City emergency response SOP',
    });

    if (
      resolved.status !== 'AVAILABLE' ||
      !resolved.vector ||
      !resolved.dimensions
    ) {
      const reason =
        resolved.reason ??
        'No query embedding vector available; Oracle Vector Search skipped.';
      return {
        status: 'UNAVAILABLE',
        retrievalMethod: 'ORACLE_VECTOR_COSINE',
        queryEmbeddingModel: resolved.model,
        queryDimensions: null,
        storedModels: [],
        droppedWeakCount: 0,
        citations: [],
        limitations: [reason],
        reason,
      };
    }

    const search = await this.repository.searchKnowledgeVectors(
      resolved.vector,
      resolved.dimensions,
      resolved.model,
      input.categoryCode ?? null,
      input.topK,
    );
    const storedModels = search.storedModels ?? [];
    const droppedWeakCount = search.droppedWeakCount ?? 0;

    if (search.embeddedChunkCount === 0) {
      const reason =
        'Knowledge corpus has no active Oracle VECTOR embeddings yet; run SANGGA — Knowledge Ingestion (NVIDIA Nemotron) workflow.';
      return {
        status: 'UNAVAILABLE',
        retrievalMethod: 'ORACLE_VECTOR_COSINE',
        queryEmbeddingModel: resolved.model,
        queryDimensions: resolved.dimensions,
        storedModels,
        droppedWeakCount: 0,
        citations: [],
        limitations: [reason],
        reason,
      };
    }

    if (
      storedModels.length > 0 &&
      resolved.model !== null &&
      !storedModels.includes(resolved.model)
    ) {
      const reason = `Query embedding model (${resolved.model}) does not match stored Oracle knowledge model(s) (${storedModels.join(', ')}).`;
      return {
        status: 'UNAVAILABLE',
        retrievalMethod: 'ORACLE_VECTOR_COSINE',
        queryEmbeddingModel: resolved.model,
        queryDimensions: resolved.dimensions,
        storedModels,
        droppedWeakCount: 0,
        citations: [],
        limitations: [reason],
        reason,
      };
    }

    if (
      search.storedDimensions !== null &&
      search.storedDimensions !== resolved.dimensions
    ) {
      const reason = `Query embedding dimensions (${resolved.dimensions}) do not match stored Oracle VECTOR dimensions (${search.storedDimensions}).`;
      return {
        status: 'UNAVAILABLE',
        retrievalMethod: 'ORACLE_VECTOR_COSINE',
        queryEmbeddingModel: resolved.model,
        queryDimensions: resolved.dimensions,
        storedModels,
        droppedWeakCount: 0,
        citations: [],
        limitations: [reason],
        reason,
      };
    }

    const limitations: string[] = [];
    if (droppedWeakCount > 0) {
      limitations.push(
        `Dropped ${droppedWeakCount} weak RAG chunk(s) exceeding cosine distance threshold (0.65).`,
      );
    }
    if (search.citations.length === 0) {
      limitations.push(
        'No active Quezon City SOP chunks met the cosine similarity threshold (distance <= 0.65).',
      );
    }

    return {
      status: 'AVAILABLE',
      retrievalMethod: 'ORACLE_VECTOR_COSINE',
      queryEmbeddingModel: resolved.model,
      queryDimensions: resolved.dimensions,
      storedModels,
      droppedWeakCount,
      citations: search.citations,
      limitations,
    };
  }

  async runAiAssessmentForWorkItem(
    workItemId: number,
    body?: unknown,
  ): Promise<AiAssessmentResult> {
    const record = isPlainObject(body) ? body : {};
    const lease = parseCallbackLeaseClaim(record);
    if (lease) {
      await this.repository.verifyActiveLease(
        workItemId,
        lease.leaseToken,
        lease.attemptCount,
      );
    }

    const context = await this.repository.getWorkItemContext(workItemId);
    assertContextCoherence(record, context);

    const external =
      extractValidatedExternalEvidence(record, context) ??
      (await this.externalEvidence.fetchEvidence({
        sosReportId: context.report.sosReportId,
        workItemId,
        latitude: context.report.latitude,
        longitude: context.report.longitude,
        emergencyType: context.report.emergencyType,
        reportedAt: context.report.reportedAt,
      }));

    const verification =
      extractValidatedVerification(record) ??
      this.deterministic.evaluate(context, external);

    const { ragCitations } = extractValidatedRagContext(record);

    return this.aiAssessment.assess({
      context,
      verification,
      externalEvidence: external,
      ragCitations,
    });
  }

  async completeWorkItemResult(
    workItemId: number,
    body?: unknown,
  ): Promise<CompleteAssessmentResult> {
    const record = isPlainObject(body) ? body : {};
    const lease = parseCallbackLeaseClaim(record);

    const context = await this.repository.getWorkItemContext(workItemId);
    assertContextCoherence(record, context);

    if (context.workItem.statusCode === 'COMPLETED') {
      if (
        lease &&
        (lease.attemptCount === undefined ||
          context.workItem.attemptCount !== lease.attemptCount)
      ) {
        throw new ConflictException('STALE_WORKER_COMPLETION');
      }
      if (
        record.externalEvidence === undefined &&
        record.aiResult === undefined &&
        record.aiAssessment === undefined
      ) {
        const existing = await this.repository.findAssessmentByReportId(
          context.report.sosReportId,
        );
        if (existing?.assessment && existing.assessment.workItemId === workItemId) {
          return {
            assessment: existing.assessment,
            workItem: context.workItem,
            deduplicated: true,
          };
        }
      }
    } else if (lease) {
      await this.repository.verifyActiveLease(
        workItemId,
        lease.leaseToken,
        lease.attemptCount,
      );
    }

    const externalEvidence =
      extractValidatedExternalEvidence(record, context) ??
      (await this.externalEvidence.fetchEvidence({
        sosReportId: context.report.sosReportId,
        workItemId,
        latitude: context.report.latitude,
        longitude: context.report.longitude,
        emergencyType: context.report.emergencyType,
        reportedAt: context.report.reportedAt,
      }));

    const verification =
      extractValidatedVerification(record) ??
      this.deterministic.evaluate(context, externalEvidence);

    const { ragResult, ragCitations } = extractValidatedRagContext(record);

    const aiAssessment =
      extractValidatedAiAssessment(record, context, ragCitations) ??
      (await this.aiAssessment.assess({
        context,
        verification,
        externalEvidence,
        ragCitations,
      }));

    const extraLimitations = Array.isArray(record.limitations)
      ? record.limitations.filter((x): x is string => typeof x === 'string')
      : [];

    const allLimitations = mergeUniqueStrings(
      context.spatialContext.limitations,
      verification.limitations,
      externalEvidence.limitations,
      ragResult?.limitations,
      aiAssessment.limitations,
      extraLimitations,
    );

    const hasAllSignals =
      externalEvidence.status === 'AVAILABLE' &&
      ragCitations.length > 0 &&
      aiAssessment.status === 'AVAILABLE';
    const hasNoSignals =
      context.spatialContext.queryMode === 'COORDINATES_MISSING' &&
      externalEvidence.status === 'UNAVAILABLE' &&
      ragCitations.length === 0 &&
      aiAssessment.status === 'UNAVAILABLE';

    const assessmentStatus: AssessmentStatus = hasAllSignals
      ? 'AVAILABLE'
      : hasNoSignals
        ? 'UNAVAILABLE'
        : 'PARTIAL_EVIDENCE';

    const result = await this.repository.completeAssessment(
      workItemId,
      {
        assessmentStatus,
        ruleVersion: verification.ruleVersion,
        verification,
        externalEvidence,
        spatialContext: context.spatialContext,
        ragCitations,
        aiAssessment,
        limitations: allLimitations,
        modelProvider: aiAssessment.modelProvider,
        modelName: aiAssessment.modelName,
        assessedAt: aiAssessment.assessedAt,
      },
      lease,
    );

    if (!result.deduplicated) {
      await this.publishIntelligenceUpdated(result);
    }

    return result;
  }

  failWorkItem(
    workItemId: number,
    input: FailWorkItemInput,
  ): Promise<IntelligenceWorkItem> {
    const lease: WorkItemLeaseClaim | undefined = input.leaseToken
      ? {
          leaseToken: input.leaseToken,
          ...(input.attemptCount !== undefined
            ? { attemptCount: input.attemptCount }
            : {}),
        }
      : undefined;
    return this.repository.failWorkItem(
      workItemId,
      input.errorMessage,
      input.retryable,
      lease,
    );
  }

  getCorpusPayload(): CuratedCorpusPayload {
    return loadCuratedCorpus();
  }

  upsertKnowledgeChunks(
    chunks: UpsertKnowledgeChunkInput[],
  ): Promise<UpsertKnowledgeResult> {
    return this.repository.upsertKnowledgeChunks(chunks);
  }

  async getReportIntelligence(
    sosReportId: number,
  ): Promise<ReportIntelligenceResponse> {
    const found = await this.repository.findAssessmentByReportId(sosReportId);
    if (!found) {
      throw new NotFoundException('SOS report was not found');
    }
    return found;
  }

  retryReportIntelligence(sosReportId: number): Promise<IntelligenceWorkItem> {
    const correlationId = this.correlation.current() ?? randomUUID();
    return this.repository.retryByReportId(sosReportId, correlationId);
  }

  async runOnceDirectFallback(
    sosReportId: number,
    force = false,
  ): Promise<DirectFallbackResult> {
    const correlationId = this.correlation.current() ?? randomUUID();
    const workItem = force
      ? await this.repository.retryByReportId(sosReportId, correlationId)
      : await this.repository.enqueueWorkItem(sosReportId, correlationId);

    if (workItem.statusCode === 'COMPLETED' && !force) {
      const existing = await this.repository.findAssessmentByReportId(sosReportId);
      if (existing?.assessment) {
        return {
          executionMode: 'DIRECT_FALLBACK',
          deduplicated: true,
          workItem: existing.workItem ?? workItem,
          assessment: existing.assessment,
        };
      }
    }

    const claimed = await this.repository.claimSpecificWorkItem(
      workItem.workItemId,
      'api-direct-fallback',
      120,
    );
    if (!claimed) {
      const existing = await this.repository.findAssessmentByReportId(sosReportId);
      if (existing?.assessment) {
        return {
          executionMode: 'DIRECT_FALLBACK',
          deduplicated: true,
          workItem: existing.workItem ?? workItem,
          assessment: existing.assessment,
        };
      }
      return {
        executionMode: 'DIRECT_FALLBACK',
        deduplicated: true,
        alreadyProcessing: true,
        workItem: existing?.workItem ?? workItem,
        assessment: null,
      };
    }

    const lease: WorkItemLeaseClaim | undefined = claimed.leaseToken
      ? {
          leaseToken: claimed.leaseToken,
          attemptCount: claimed.attemptCount,
          leaseOwner: claimed.leaseOwner ?? 'api-direct-fallback',
        }
      : undefined;

    try {
      const context = await this.repository.getWorkItemContext(claimed.workItemId);
      const externalEvidence = await this.externalEvidence.fetchEvidence({
        sosReportId: context.report.sosReportId,
        workItemId: claimed.workItemId,
        latitude: context.report.latitude,
        longitude: context.report.longitude,
        emergencyType: context.report.emergencyType,
        reportedAt: context.report.reportedAt,
      });
      const verification = this.deterministic.evaluate(context, externalEvidence);
      const ragResult = await this.searchRagForWorkItem(claimed.workItemId, {
        topK: 5,
        queryText: buildRagQueryText(context),
        ...(lease
          ? { leaseToken: lease.leaseToken, attemptCount: lease.attemptCount }
          : {}),
      });
      const aiResult = await this.aiAssessment.assess({
        context,
        verification,
        externalEvidence,
        ragCitations: ragResult.citations,
      });

      const completed = await this.completeWorkItemResult(claimed.workItemId, {
        context,
        externalEvidence,
        verification,
        ragResult,
        aiResult,
        ...(lease
          ? { leaseToken: lease.leaseToken, attemptCount: lease.attemptCount }
          : {}),
        limitations: [
          'Executed in DIRECT_FALLBACK mode via API endpoint while n8n worker was bypassed or offline.',
        ],
      });

      return {
        executionMode: 'DIRECT_FALLBACK',
        deduplicated: completed.deduplicated,
        workItem: completed.workItem,
        assessment: completed.assessment,
      };
    } catch (error) {
      try {
        await this.repository.failWorkItem(
          claimed.workItemId,
          error instanceof Error ? error.message : 'Direct fallback pipeline failed',
          true,
          lease,
        );
      } catch {
        // Preserve original failure.
      }
      throw error;
    }
  }

  async ingestKnowledgeDirect(
    environment: NodeJS.ProcessEnv = process.env,
  ): Promise<
    | ({
        status: 'COMPLETED';
        executionMode: 'DIRECT_FALLBACK';
        corpusVersion: string;
      } & UpsertKnowledgeResult)
    | {
        status: 'MANUAL_N8N_REQUIRED';
        executionMode: 'N8N_NVIDIA_CREDENTIAL_REQUIRED';
        message: string;
        workflowName: string;
        corpusEndpoint: string;
        upsertEndpoint: string;
        documentCount: number;
        chunkCount: number;
        reason?: string;
      }
  > {
    const corpus = loadCuratedCorpus();
    const texts = corpus.chunks.map((c) => c.text);
    const embedded = await this.embedding.embedPassages(texts, environment);

    if (embedded.status !== 'AVAILABLE' || !embedded.model) {
      return {
        status: 'MANUAL_N8N_REQUIRED',
        executionMode: 'N8N_NVIDIA_CREDENTIAL_REQUIRED',
        message:
          'NVIDIA_API_KEY is unset on the API host. Run the "SANGGA — Knowledge Ingestion (NVIDIA Nemotron)" workflow in n8n using your configured n8n NVIDIA credential to embed and upsert the corpus.',
        workflowName: 'SANGGA — Knowledge Ingestion (NVIDIA Nemotron)',
        corpusEndpoint: '/api/integration/intelligence/knowledge/corpus',
        upsertEndpoint: '/api/integration/intelligence/knowledge/upsert',
        documentCount: corpus.documentCount,
        chunkCount: corpus.chunkCount,
        reason: embedded.reason,
      };
    }

    const inputs: UpsertKnowledgeChunkInput[] = corpus.chunks.map(
      (chunk, idx) => ({
        documentKey: chunk.documentKey,
        title: chunk.title,
        categoryCode: chunk.categoryCode,
        sourceName: chunk.sourceName,
        sourceUrl: chunk.sourceUrl,
        versionTag: chunk.versionTag,
        documentContentHash: chunk.documentContentHash,
        chunkKey: chunk.chunkKey,
        chunkIndex: chunk.chunkIndex,
        text: chunk.text,
        contentHash: chunk.contentHash,
        embedding: embedded.embeddings[idx],
        embeddingModel: embedded.model ?? 'nvidia/nemotron-3.5-embed-8b',
      }),
    );

    const upserted = await this.repository.upsertKnowledgeChunks(inputs);
    return {
      status: 'COMPLETED',
      executionMode: 'DIRECT_FALLBACK',
      corpusVersion: corpus.corpusVersion,
      ...upserted,
    };
  }

  private async publishIntelligenceUpdated(
    result: CompleteAssessmentResult,
  ): Promise<void> {
    const correlationId =
      this.correlation.current() ??
      result.workItem.correlationId ??
      randomUUID();
    const payload = sanitizeRealtimePayload({
      sosReportId: result.assessment.sosReportId,
      workItemId: result.assessment.workItemId,
      assessmentId: result.assessment.assessmentId,
      assessmentStatus: result.assessment.assessmentStatus,
      verificationState:
        result.assessment.verification?.verificationState ?? null,
      priorityIndicator:
        result.assessment.verification?.priorityIndicator ?? null,
      aiStatus: result.assessment.aiAssessment?.status ?? 'UNAVAILABLE',
      assessedAt: result.assessment.assessedAt,
    });

    try {
      if (isOperationalEventName('intelligence.updated') && this.publisher) {
        await this.publisher.publish({
          eventName: INTELLIGENCE_UPDATED_EVENT,
          correlationId,
          entityId: result.assessment.sosReportId,
          updatedAt: result.assessment.updatedAt,
          payload,
        });
        return;
      }

      if (this.transport) {
        const envelope: OperationalEventEnvelope = {
          eventId: randomUUID(),
          eventName: INTELLIGENCE_UPDATED_EVENT,
          occurredAt: new Date().toISOString(),
          correlationId,
          entityId: result.assessment.sosReportId,
          updatedAt: result.assessment.updatedAt,
          payload,
        };
        await Promise.resolve(this.transport.publish(envelope));
      }
    } catch {
      this.logger.warn(
        `Unable to emit intelligence.updated event for sosReportId=${result.assessment.sosReportId}`,
      );
    }
  }
}
