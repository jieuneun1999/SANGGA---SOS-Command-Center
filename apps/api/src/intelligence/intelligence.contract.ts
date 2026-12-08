import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ASSESSMENT_STATUSES,
  KNOWLEDGE_CATEGORY_CODES,
  type AssessmentStatus,
  type ClaimWorkItemInput,
  type CorpusChunkRecord,
  type CorpusDocumentRecord,
  type CuratedCorpusPayload,
  type FailWorkItemInput,
  type KnowledgeCategoryCode,
  type RagQueryInput,
  type RenewLeaseInput,
  type UpsertKnowledgeChunkInput,
  type WorkItemLeaseClaim,
} from './intelligence.types.js';

export const DEFAULT_EMBEDDING_MODEL = 'nvidia/nemotron-3.5-embed-8b' as const;

export type IntelligenceValidationResult<T> =
  | { success: true; data: T }
  | { success: false; errors: string[] };

type InputRecord = Record<string, unknown>;

export function isPlainObject(value: unknown): value is InputRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function parsePositiveIntId(raw: string): number | null {
  if (!/^[1-9]\d*$/.test(raw)) return null;
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

export function isKnowledgeCategoryCode(
  value: unknown,
): value is KnowledgeCategoryCode {
  return (
    typeof value === 'string' &&
    (KNOWLEDGE_CATEGORY_CODES as readonly string[]).includes(value)
  );
}

export function isAssessmentStatus(value: unknown): value is AssessmentStatus {
  return (
    typeof value === 'string' &&
    (ASSESSMENT_STATUSES as readonly string[]).includes(value)
  );
}

function validateFiniteVector(
  value: unknown,
  field: string,
): { vector: number[] | null; errors: string[] } {
  if (!Array.isArray(value) || value.length === 0 || value.length > 8192) {
    return {
      vector: null,
      errors: [`${field} must be a non-empty float array (max 8192)`],
    };
  }
  const parsed: number[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const item = value[index];
    if (typeof item !== 'number' || !Number.isFinite(item)) {
      return {
        vector: null,
        errors: [`${field}[${index}] must be a finite number`],
      };
    }
    parsed.push(item);
  }
  return { vector: parsed, errors: [] };
}

export function validateClaimWorkItemPayload(
  body: unknown,
): IntelligenceValidationResult<ClaimWorkItemInput> {
  if (body === undefined) {
    return {
      success: true,
      data: { leaseOwner: 'n8n-worker', leaseSeconds: 120 },
    };
  }
  if (!isPlainObject(body)) {
    return { success: false, errors: ['body must be a JSON object'] };
  }
  const errors: string[] = [];
  let leaseOwner = 'n8n-worker';
  if (body.leaseOwner !== undefined) {
    if (
      typeof body.leaseOwner !== 'string' ||
      body.leaseOwner.trim().length === 0 ||
      body.leaseOwner.trim().length > 128
    ) {
      errors.push('leaseOwner must be a non-empty string up to 128 characters');
    } else {
      leaseOwner = body.leaseOwner.trim();
    }
  }
  let leaseSeconds = 120;
  if (body.leaseSeconds !== undefined) {
    if (
      typeof body.leaseSeconds !== 'number' ||
      !Number.isSafeInteger(body.leaseSeconds) ||
      body.leaseSeconds < 10 ||
      body.leaseSeconds > 3600
    ) {
      errors.push('leaseSeconds must be an integer between 10 and 3600');
    } else {
      leaseSeconds = body.leaseSeconds;
    }
  }
  return errors.length > 0
    ? { success: false, errors }
    : { success: true, data: { leaseOwner, leaseSeconds } };
}

export function extractLeaseClaim(
  body: unknown,
): WorkItemLeaseClaim | undefined {
  if (!isPlainObject(body)) return undefined;
  const leaseToken =
    typeof body.leaseToken === 'string' && body.leaseToken.trim().length > 0
      ? body.leaseToken.trim()
      : undefined;
  if (!leaseToken) return undefined;
  const attemptCount =
    typeof body.attemptCount === 'number' &&
    Number.isSafeInteger(body.attemptCount) &&
    body.attemptCount >= 1
      ? body.attemptCount
      : undefined;
  const leaseOwner =
    typeof body.leaseOwner === 'string' && body.leaseOwner.trim().length > 0
      ? body.leaseOwner.trim()
      : undefined;
  return {
    leaseToken,
    ...(attemptCount !== undefined ? { attemptCount } : {}),
    ...(leaseOwner !== undefined ? { leaseOwner } : {}),
  };
}

export function validateRenewLeasePayload(
  body: unknown,
): IntelligenceValidationResult<RenewLeaseInput> {
  if (!isPlainObject(body)) {
    return { success: false, errors: ['body must be a JSON object'] };
  }
  const errors: string[] = [];
  const leaseToken =
    typeof body.leaseToken === 'string' ? body.leaseToken.trim() : '';
  if (!leaseToken || leaseToken.length > 64) {
    errors.push('leaseToken must be a non-empty string up to 64 characters');
  }
  let leaseSeconds = 120;
  if (body.leaseSeconds !== undefined) {
    if (
      typeof body.leaseSeconds !== 'number' ||
      !Number.isSafeInteger(body.leaseSeconds) ||
      body.leaseSeconds < 10 ||
      body.leaseSeconds > 3600
    ) {
      errors.push('leaseSeconds must be an integer between 10 and 3600');
    } else {
      leaseSeconds = body.leaseSeconds;
    }
  }
  return errors.length > 0
    ? { success: false, errors }
    : { success: true, data: { leaseToken, leaseSeconds } };
}

export function validateFailWorkItemPayload(
  body: unknown,
): IntelligenceValidationResult<FailWorkItemInput> {
  if (!isPlainObject(body)) {
    return { success: false, errors: ['body must be a JSON object'] };
  }
  const errors: string[] = [];
  const rawMessage = body.errorMessage;
  if (typeof rawMessage !== 'string' || rawMessage.trim().length === 0) {
    errors.push('errorMessage must be a non-empty string');
  }
  let retryable = true;
  if (body.retryable !== undefined) {
    if (typeof body.retryable !== 'boolean') {
      errors.push('retryable must be a boolean');
    } else {
      retryable = body.retryable;
    }
  }
  let leaseToken: string | undefined;
  if (body.leaseToken !== undefined && body.leaseToken !== null) {
    if (
      typeof body.leaseToken !== 'string' ||
      body.leaseToken.trim().length === 0 ||
      body.leaseToken.trim().length > 64
    ) {
      errors.push('leaseToken must be a non-empty string up to 64 characters');
    } else {
      leaseToken = body.leaseToken.trim();
    }
  }
  let attemptCount: number | undefined;
  if (body.attemptCount !== undefined && body.attemptCount !== null) {
    if (
      typeof body.attemptCount !== 'number' ||
      !Number.isSafeInteger(body.attemptCount) ||
      body.attemptCount < 1
    ) {
      errors.push('attemptCount must be a positive safe integer');
    } else {
      attemptCount = body.attemptCount;
    }
  }
  if (errors.length > 0) return { success: false, errors };
  return {
    success: true,
    data: {
      errorMessage: (rawMessage as string).trim().slice(0, 1000),
      retryable,
      ...(leaseToken !== undefined ? { leaseToken } : {}),
      ...(attemptCount !== undefined ? { attemptCount } : {}),
    },
  };
}

export function validateRagQueryPayload(
  body: unknown,
): IntelligenceValidationResult<RagQueryInput> {
  if (body === undefined) {
    return { success: true, data: { topK: 5 } };
  }
  if (!isPlainObject(body)) {
    return { success: false, errors: ['body must be a JSON object'] };
  }
  const errors: string[] = [];
  let queryVector: number[] | undefined;
  if (body.queryVector !== undefined && body.queryVector !== null) {
    const parsedVector = validateFiniteVector(body.queryVector, 'queryVector');
    if (parsedVector.errors.length > 0 || !parsedVector.vector) {
      errors.push(...parsedVector.errors);
    } else {
      queryVector = parsedVector.vector;
    }
  }
  let embeddingModel: string | undefined;
  if (body.embeddingModel !== undefined && body.embeddingModel !== null) {
    if (
      typeof body.embeddingModel !== 'string' ||
      body.embeddingModel.trim().length === 0 ||
      body.embeddingModel.trim().length > 128
    ) {
      errors.push(
        'embeddingModel must be a non-empty string up to 128 characters',
      );
    } else {
      embeddingModel = body.embeddingModel.trim();
    }
  }
  let categoryCode: KnowledgeCategoryCode | undefined;
  if (
    body.categoryCode !== undefined &&
    body.categoryCode !== null &&
    body.categoryCode !== ''
  ) {
    const normalized =
      typeof body.categoryCode === 'string'
        ? body.categoryCode.trim().toUpperCase()
        : body.categoryCode;
    if (!isKnowledgeCategoryCode(normalized)) {
      errors.push(
        `categoryCode must be one of ${KNOWLEDGE_CATEGORY_CODES.join(', ')}`,
      );
    } else {
      categoryCode = normalized;
    }
  }
  let topK = 5;
  if (body.topK !== undefined) {
    if (
      typeof body.topK !== 'number' ||
      !Number.isSafeInteger(body.topK) ||
      body.topK < 1 ||
      body.topK > 20
    ) {
      errors.push('topK must be an integer between 1 and 20');
    } else {
      topK = body.topK;
    }
  }
  let queryText: string | undefined;
  if (body.queryText !== undefined && body.queryText !== null) {
    if (typeof body.queryText !== 'string' || body.queryText.length > 4000) {
      errors.push('queryText must be a string up to 4000 characters');
    } else if (body.queryText.trim().length > 0) {
      queryText = body.queryText.trim();
    }
  }

  let leaseToken: string | undefined;
  if (body.leaseToken !== undefined && body.leaseToken !== null) {
    if (
      typeof body.leaseToken !== 'string' ||
      body.leaseToken.trim().length === 0 ||
      body.leaseToken.trim().length > 64
    ) {
      errors.push('leaseToken must be a non-empty string up to 64 characters');
    } else {
      leaseToken = body.leaseToken.trim();
    }
  }
  let attemptCount: number | undefined;
  if (body.attemptCount !== undefined && body.attemptCount !== null) {
    if (
      typeof body.attemptCount !== 'number' ||
      !Number.isSafeInteger(body.attemptCount) ||
      body.attemptCount < 1
    ) {
      errors.push('attemptCount must be a positive safe integer');
    } else {
      attemptCount = body.attemptCount;
    }
  }

  return errors.length > 0
    ? { success: false, errors }
    : {
        success: true,
        data: {
          ...(queryVector ? { queryVector } : {}),
          ...(embeddingModel ? { embeddingModel } : {}),
          ...(categoryCode ? { categoryCode } : {}),
          topK,
          ...(queryText ? { queryText } : {}),
          ...(leaseToken ? { leaseToken } : {}),
          ...(attemptCount !== undefined ? { attemptCount } : {}),
        },
      };
}

export function validateUpsertKnowledgePayload(
  body: unknown,
): IntelligenceValidationResult<UpsertKnowledgeChunkInput[]> {
  let rawChunks: unknown[];
  if (isPlainObject(body) && Array.isArray(body.chunks)) {
    rawChunks = body.chunks;
  } else if (isPlainObject(body) && typeof body.chunkKey === 'string') {
    rawChunks = [body];
  } else {
    return {
      success: false,
      errors: ['payload must provide a chunks array or a chunk object'],
    };
  }

  if (rawChunks.length === 0 || rawChunks.length > 500) {
    return {
      success: false,
      errors: ['chunks must contain between 1 and 500 entries'],
    };
  }

  const errors: string[] = [];
  const parsed: UpsertKnowledgeChunkInput[] = [];
  for (let i = 0; i < rawChunks.length; i += 1) {
    const item = rawChunks[i];
    const prefix = `chunks[${i}]`;
    if (!isPlainObject(item)) {
      errors.push(`${prefix} must be an object`);
      continue;
    }

    const documentKey =
      typeof item.documentKey === 'string' ? item.documentKey.trim() : '';
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    const rawCategory =
      typeof item.categoryCode === 'string'
        ? item.categoryCode.trim().toUpperCase()
        : '';
    const sourceName =
      typeof item.sourceName === 'string' ? item.sourceName.trim() : '';
    const sourceUrl =
      item.sourceUrl === undefined || item.sourceUrl === null
        ? null
        : typeof item.sourceUrl === 'string'
          ? item.sourceUrl.trim() || null
          : 'INVALID';
    const versionTag =
      typeof item.versionTag === 'string' ? item.versionTag.trim() : '';
    const chunkKey =
      typeof item.chunkKey === 'string' ? item.chunkKey.trim() : '';
    const text = typeof item.text === 'string' ? item.text.trim() : '';
    const embeddingModel =
      typeof item.embeddingModel === 'string' && item.embeddingModel.trim()
        ? item.embeddingModel.trim()
        : 'nvidia/nemotron-3.5-embed-8b';

    if (!documentKey || documentKey.length > 128) {
      errors.push(`${prefix}.documentKey must be 1-128 characters`);
    }
    if (!title || title.length > 300) {
      errors.push(`${prefix}.title must be 1-300 characters`);
    }
    if (!isKnowledgeCategoryCode(rawCategory)) {
      errors.push(
        `${prefix}.categoryCode must be one of ${KNOWLEDGE_CATEGORY_CODES.join(', ')}`,
      );
    }
    if (!sourceName || sourceName.length > 200) {
      errors.push(`${prefix}.sourceName must be 1-200 characters`);
    }
    if (sourceUrl === 'INVALID' || (sourceUrl && sourceUrl.length > 500)) {
      errors.push(`${prefix}.sourceUrl must be null or <= 500 chars`);
    }
    if (!versionTag || versionTag.length > 64) {
      errors.push(`${prefix}.versionTag must be 1-64 characters`);
    }
    if (!chunkKey || chunkKey.length > 160) {
      errors.push(`${prefix}.chunkKey must be 1-160 characters`);
    }
    if (
      typeof item.chunkIndex !== 'number' ||
      !Number.isSafeInteger(item.chunkIndex) ||
      item.chunkIndex < 0
    ) {
      errors.push(`${prefix}.chunkIndex must be a non-negative integer`);
    }
    if (!text) {
      errors.push(`${prefix}.text must be a non-empty string`);
    }

    const vectorCheck = validateFiniteVector(
      item.embedding,
      `${prefix}.embedding`,
    );
    if (vectorCheck.errors.length > 0 || !vectorCheck.vector) {
      errors.push(...vectorCheck.errors);
    }

    if (
      errors.length === 0 &&
      isKnowledgeCategoryCode(rawCategory) &&
      vectorCheck.vector &&
      sourceUrl !== 'INVALID'
    ) {
      const contentHash =
        typeof item.contentHash === 'string' && item.contentHash.trim()
          ? item.contentHash.trim()
          : sha256Hex(text);
      const documentContentHash =
        typeof item.documentContentHash === 'string' &&
        item.documentContentHash.trim()
          ? item.documentContentHash.trim()
          : undefined;
      parsed.push({
        documentKey,
        title,
        categoryCode: rawCategory,
        sourceName,
        sourceUrl,
        versionTag,
        ...(documentContentHash ? { documentContentHash } : {}),
        chunkKey,
        chunkIndex: item.chunkIndex as number,
        text,
        contentHash,
        embedding: vectorCheck.vector,
        embeddingModel,
      });
    }
  }

  return errors.length > 0
    ? { success: false, errors }
    : { success: true, data: parsed };
}

export function validateRunOncePayload(body: unknown): IntelligenceValidationResult<{
  force: boolean;
}> {
  if (body === undefined) {
    return { success: true, data: { force: false } };
  }
  if (!isPlainObject(body)) {
    return { success: false, errors: ['body must be a JSON object'] };
  }
  if (body.force !== undefined && typeof body.force !== 'boolean') {
    return { success: false, errors: ['force must be a boolean'] };
  }
  return { success: true, data: { force: body.force === true } };
}

export function resolveCorpusPath(
  environment: NodeJS.ProcessEnv = process.env,
): string {
  const configured = environment.SANGGA_CORPUS_PATH?.trim();
  if (configured) return configured;

  const moduleDir = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    resolve(moduleDir, '../../../../database/knowledge/sangga-qc-corpus.json'),
    resolve(moduleDir, '../../../database/knowledge/sangga-qc-corpus.json'),
    resolve(process.cwd(), 'database/knowledge/sangga-qc-corpus.json'),
    resolve(process.cwd(), '../../database/knowledge/sangga-qc-corpus.json'),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return candidates[0];
}

export function parseCuratedCorpus(raw: unknown): CuratedCorpusPayload {
  if (!isPlainObject(raw)) {
    throw new Error('Curated corpus root must be an object');
  }
  const corpusVersion =
    typeof raw.corpusVersion === 'string' ? raw.corpusVersion.trim() : '';
  const jurisdiction =
    typeof raw.jurisdiction === 'string' ? raw.jurisdiction.trim() : '';
  if (!corpusVersion || !jurisdiction || !Array.isArray(raw.documents)) {
    throw new Error(
      'Curated corpus requires corpusVersion, jurisdiction, and documents array',
    );
  }

  const documents: CorpusDocumentRecord[] = [];
  const chunks: CorpusChunkRecord[] = [];

  for (const rawDoc of raw.documents) {
    if (!isPlainObject(rawDoc)) {
      throw new Error('Curated corpus document must be an object');
    }
    const documentKey =
      typeof rawDoc.documentKey === 'string' ? rawDoc.documentKey.trim() : '';
    const title = typeof rawDoc.title === 'string' ? rawDoc.title.trim() : '';
    const categoryCode = rawDoc.categoryCode;
    const sourceName =
      typeof rawDoc.sourceName === 'string' ? rawDoc.sourceName.trim() : '';
    const sourceUrl =
      rawDoc.sourceUrl === null || rawDoc.sourceUrl === undefined
        ? null
        : typeof rawDoc.sourceUrl === 'string'
          ? rawDoc.sourceUrl.trim() || null
          : null;
    const versionTag =
      typeof rawDoc.versionTag === 'string' ? rawDoc.versionTag.trim() : '';

    if (
      !documentKey ||
      !title ||
      !isKnowledgeCategoryCode(categoryCode) ||
      !sourceName ||
      !versionTag ||
      !Array.isArray(rawDoc.chunks) ||
      rawDoc.chunks.length === 0
    ) {
      throw new Error(`Invalid corpus document entry: ${documentKey || 'unknown'}`);
    }

    const docChunks: CorpusDocumentRecord['chunks'] = [];
    for (const rawChunk of rawDoc.chunks) {
      if (!isPlainObject(rawChunk)) {
        throw new Error(`Invalid chunk in document ${documentKey}`);
      }
      const chunkKey =
        typeof rawChunk.chunkKey === 'string' ? rawChunk.chunkKey.trim() : '';
      const chunkIndex = rawChunk.chunkIndex;
      const text =
        typeof rawChunk.text === 'string' ? rawChunk.text.trim() : '';
      if (
        !chunkKey ||
        typeof chunkIndex !== 'number' ||
        !Number.isSafeInteger(chunkIndex) ||
        chunkIndex < 0 ||
        !text
      ) {
        throw new Error(`Invalid chunk shape in document ${documentKey}`);
      }
      const contentHash = sha256Hex(text);
      docChunks.push({ chunkKey, chunkIndex, text, contentHash });
    }

    const documentContentHash = sha256Hex(
      `${title}\n${categoryCode}\n${versionTag}\n${docChunks.map((c) => c.contentHash).join(':')}`,
    );

    documents.push({
      documentKey,
      title,
      categoryCode,
      sourceName,
      sourceUrl,
      versionTag,
      documentContentHash,
      chunks: docChunks,
    });

    for (const chunk of docChunks) {
      chunks.push({
        documentKey,
        title,
        categoryCode,
        sourceName,
        sourceUrl,
        versionTag,
        documentContentHash,
        chunkKey: chunk.chunkKey,
        chunkIndex: chunk.chunkIndex,
        text: chunk.text,
        contentHash: chunk.contentHash,
      });
    }
  }

  return {
    corpusVersion,
    jurisdiction,
    documentCount: documents.length,
    chunkCount: chunks.length,
    documents,
    chunks,
  };
}

export function loadCuratedCorpus(
  environment: NodeJS.ProcessEnv = process.env,
): CuratedCorpusPayload {
  const filePath = resolveCorpusPath(environment);
  const rawText = readFileSync(filePath, 'utf8');
  return parseCuratedCorpus(JSON.parse(rawText) as unknown);
}
