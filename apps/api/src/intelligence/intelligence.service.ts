import { randomUUID } from 'node:crypto';
import {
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
import { isPlainObject, loadCuratedCorpus } from './intelligence.contract.js';
import {
  INTELLIGENCE_REPOSITORY,
  type AiAssessmentResult,
  type AssessmentStatus,
  type ClaimWorkItemInput,
  type CompleteAssessmentResult,
  type CuratedCorpusPayload,
  type DeterministicVerificationResult,
  type ExternalEvidenceBundle,
  type FailWorkItemInput,
  type IntelligenceRepository,
  type IntelligenceWorkContext,
  type IntelligenceWorkItem,
  type RagQueryInput,
  type RagSearchResult,
  type ReportIntelligenceResponse,
  type UpsertKnowledgeChunkInput,
  type UpsertKnowledgeResult,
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

  getWorkItemContext(workItemId: number): Promise<IntelligenceWorkContext> {
    return this.repository.getWorkItemContext(workItemId);
  }

  async verifyWorkItem(
    workItemId: number,
    body?: unknown,
  ): Promise<DeterministicVerificationResult> {
    const record = isPlainObject(body) ? body : {};
    const context = isPlainObject(record.context)
      ? (record.context as unknown as IntelligenceWorkContext)
      : await this.repository.getWorkItemContext(workItemId);
    const external = isPlainObject(record.externalEvidence)
      ? (record.externalEvidence as unknown as ExternalEvidenceBundle)
      : null;

    return this.deterministic.evaluate(context, external);
  }

  async fetchExternalEvidenceForWorkItem(
    workItemId: number,
    body?: unknown,
  ): Promise<ExternalEvidenceBundle> {
    const record = isPlainObject(body) ? body : {};
    const hasExplicitCoords =
      typeof record.latitude === 'number' &&
      typeof record.longitude === 'number' &&
      typeof record.sosReportId === 'number';

    if (hasExplicitCoords) {
      return this.externalEvidence.fetchEvidence({
        sosReportId: record.sosReportId as number,
        latitude: record.latitude as number,
        longitude: record.longitude as number,
      });
    }

    const context = await this.repository.getWorkItemContext(workItemId);
    return this.externalEvidence.fetchEvidence({
      sosReportId: context.report.sosReportId,
      latitude: context.report.latitude,
      longitude: context.report.longitude,
    });
  }

  async searchRagForWorkItem(
    workItemId: number,
    input: RagQueryInput,
  ): Promise<RagSearchResult> {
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

    if (resolved.status !== 'AVAILABLE' || !resolved.vector || !resolved.dimensions) {
      const reason =
        resolved.reason ??
        'No query embedding vector available; Oracle Vector Search skipped.';
      return {
        status: 'UNAVAILABLE',
        retrievalMethod: 'ORACLE_VECTOR_COSINE',
        queryEmbeddingModel: resolved.model,
        queryDimensions: null,
        citations: [],
        limitations: [reason],
        reason,
      };
    }

    const search = await this.repository.searchKnowledgeVectors(
      resolved.vector,
      resolved.dimensions,
      input.categoryCode ?? null,
      input.topK,
    );

    if (search.embeddedChunkCount === 0) {
      const reason =
        'Knowledge corpus has no active Oracle VECTOR embeddings yet; run SANGGA — Knowledge Ingestion (NVIDIA Nemotron) workflow.';
      return {
        status: 'UNAVAILABLE',
        retrievalMethod: 'ORACLE_VECTOR_COSINE',
        queryEmbeddingModel: resolved.model,
        queryDimensions: resolved.dimensions,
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
        citations: [],
        limitations: [reason],
        reason,
      };
    }

    return {
      status: 'AVAILABLE',
      retrievalMethod: 'ORACLE_VECTOR_COSINE',
      queryEmbeddingModel: resolved.model,
      queryDimensions: resolved.dimensions,
      citations: search.citations,
      limitations: [],
    };
  }

  async runAiAssessmentForWorkItem(
    workItemId: number,
    body?: unknown,
  ): Promise<AiAssessmentResult> {
    const record = isPlainObject(body) ? body : {};
    const context = isPlainObject(record.context)
      ? (record.context as unknown as IntelligenceWorkContext)
      : await this.repository.getWorkItemContext(workItemId);

    const external = isPlainObject(record.externalEvidence)
      ? (record.externalEvidence as unknown as ExternalEvidenceBundle)
      : await this.externalEvidence.fetchEvidence({
          sosReportId: context.report.sosReportId,
          latitude: context.report.latitude,
          longitude: context.report.longitude,
        });

    const verification = isPlainObject(record.verification)
      ? (record.verification as unknown as DeterministicVerificationResult)
      : this.deterministic.evaluate(context, external);

    const ragResult = isPlainObject(record.ragResult)
      ? (record.ragResult as unknown as RagSearchResult)
      : null;
    const ragCitations = Array.isArray(ragResult?.citations)
      ? ragResult.citations
      : Array.isArray(record.ragCitations)
        ? (record.ragCitations as RagSearchResult['citations'])
        : [];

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
    const context = isPlainObject(record.context)
      ? (record.context as unknown as IntelligenceWorkContext)
      : await this.repository.getWorkItemContext(workItemId);

    const externalEvidence = isPlainObject(record.externalEvidence)
      ? (record.externalEvidence as unknown as ExternalEvidenceBundle)
      : await this.externalEvidence.fetchEvidence({
          sosReportId: context.report.sosReportId,
          latitude: context.report.latitude,
          longitude: context.report.longitude,
        });

    const verification = isPlainObject(record.verification)
      ? (record.verification as unknown as DeterministicVerificationResult)
      : this.deterministic.evaluate(context, externalEvidence);

    const ragResult = isPlainObject(record.ragResult)
      ? (record.ragResult as unknown as RagSearchResult)
      : null;
    const ragCitations = Array.isArray(ragResult?.citations)
      ? ragResult.citations
      : Array.isArray(record.ragCitations)
        ? (record.ragCitations as RagSearchResult['citations'])
        : [];

    const aiAssessment = isPlainObject(record.aiResult)
      ? (record.aiResult as unknown as AiAssessmentResult)
      : isPlainObject(record.aiAssessment)
        ? (record.aiAssessment as unknown as AiAssessmentResult)
        : await this.aiAssessment.assess({
            context,
            verification,
            externalEvidence,
            ragCitations,
          });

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

    const result = await this.repository.completeAssessment(workItemId, {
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
    });

    if (!result.deduplicated) {
      await this.publishIntelligenceUpdated(result);
    }

    return result;
  }

  failWorkItem(
    workItemId: number,
    input: FailWorkItemInput,
  ): Promise<IntelligenceWorkItem> {
    return this.repository.failWorkItem(
      workItemId,
      input.errorMessage,
      input.retryable,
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
  ): Promise<{
    executionMode: 'DIRECT_FALLBACK';
    deduplicated: boolean;
    workItem: IntelligenceWorkItem;
    assessment: CompleteAssessmentResult['assessment'];
  }> {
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
          workItem,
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
    }

    const activeWorkItemId = claimed?.workItemId ?? workItem.workItemId;
    try {
      const context = await this.repository.getWorkItemContext(activeWorkItemId);
      const externalEvidence = await this.externalEvidence.fetchEvidence({
        sosReportId: context.report.sosReportId,
        latitude: context.report.latitude,
        longitude: context.report.longitude,
      });
      const verification = this.deterministic.evaluate(context, externalEvidence);
      const ragResult = await this.searchRagForWorkItem(activeWorkItemId, {
        topK: 5,
        queryText: buildRagQueryText(context),
      });
      const aiResult = await this.aiAssessment.assess({
        context,
        verification,
        externalEvidence,
        ragCitations: ragResult.citations,
      });

      const completed = await this.completeWorkItemResult(activeWorkItemId, {
        context,
        externalEvidence,
        verification,
        ragResult,
        aiResult,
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
          activeWorkItemId,
          error instanceof Error ? error.message : 'Direct fallback pipeline failed',
          true,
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
