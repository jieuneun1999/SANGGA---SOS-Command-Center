import { Inject, Injectable, Optional } from '@nestjs/common';

import { isPlainObject } from './intelligence.contract.js';
import {
  INTELLIGENCE_FETCH,
  type BatchEmbeddingResolution,
  type EmbeddingResolution,
} from './intelligence.types.js';

export const DEFAULT_NVIDIA_EMBED_MODEL = 'nvidia/nemotron-3.5-embed-8b';
const NVIDIA_EMBED_ENDPOINT = 'https://integrate.api.nvidia.com/v1/embeddings';
const EMBED_TIMEOUT_MS = 15_000;

function parseFiniteEmbeddingArray(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const result: number[] = [];
  for (const item of value) {
    if (typeof item !== 'number' || !Number.isFinite(item)) return null;
    result.push(item);
  }
  return result;
}

/**
 * Resolves query and passage vector embeddings for Oracle Vector Search.
 * NVIDIA Nemotron (`nvidia/nemotron-3.5-embed-8b`) via n8n precomputed vectors
 * or `NVIDIA_API_KEY` is the primary embedding path; Gemini embeddings run only
 * when `GEMINI_EMBED_FALLBACK === 'true'` is explicitly requested.
 */
@Injectable()
export class EmbeddingService {
  private readonly fetchImpl: typeof fetch;

  constructor(
    @Optional()
    @Inject(INTELLIGENCE_FETCH)
    fetchImpl?: typeof fetch,
  ) {
    this.fetchImpl = fetchImpl ?? globalThis.fetch;
  }

  async resolveQueryEmbedding(params: {
    queryVector?: number[];
    embeddingModel?: string;
    queryText: string;
    environment?: NodeJS.ProcessEnv;
  }): Promise<EmbeddingResolution> {
    if (params.queryVector && params.queryVector.length > 0) {
      return {
        status: 'AVAILABLE',
        vector: params.queryVector,
        dimensions: params.queryVector.length,
        model: params.embeddingModel?.trim() || DEFAULT_NVIDIA_EMBED_MODEL,
        provider: 'n8n-precomputed',
      };
    }

    const env = params.environment ?? process.env;
    const nvidiaKey = env.NVIDIA_API_KEY?.trim() ?? '';
    const nvidiaModel = env.NVIDIA_EMBED_MODEL?.trim() || DEFAULT_NVIDIA_EMBED_MODEL;

    if (nvidiaKey) {
      const batch = await this.requestNvidiaEmbeddings(
        [params.queryText],
        'query',
        nvidiaKey,
        nvidiaModel,
      );
      if (batch.status === 'AVAILABLE' && batch.embeddings[0]) {
        return {
          status: 'AVAILABLE',
          vector: batch.embeddings[0],
          dimensions: batch.embeddings[0].length,
          model: batch.model,
          provider: 'nvidia-nim',
        };
      }
      return {
        status: 'UNAVAILABLE',
        vector: null,
        dimensions: null,
        model: nvidiaModel,
        provider: 'nvidia-nim',
        reason: batch.reason ?? 'NVIDIA Nemotron embedding request failed.',
      };
    }

    // Explicit opt-in fallback only; never activates when GEMINI_EMBED_FALLBACK is unset.
    if (env.GEMINI_EMBED_FALLBACK === 'true' && env.GEMINI_API_KEY?.trim()) {
      return this.requestGeminiQueryEmbedding(
        params.queryText,
        env.GEMINI_API_KEY.trim(),
      );
    }

    return {
      status: 'UNAVAILABLE',
      vector: null,
      dimensions: null,
      model: null,
      provider: 'none',
      reason:
        'No queryVector from n8n NVIDIA credential and NVIDIA_API_KEY is unset.',
    };
  }

  async embedPassages(
    texts: string[],
    environment: NodeJS.ProcessEnv = process.env,
  ): Promise<BatchEmbeddingResolution> {
    if (texts.length === 0) {
      return {
        status: 'UNAVAILABLE',
        embeddings: [],
        dimensions: null,
        model: null,
        provider: 'none',
        reason: 'No passage texts were provided for embedding.',
      };
    }

    const nvidiaKey = environment.NVIDIA_API_KEY?.trim() ?? '';
    const nvidiaModel =
      environment.NVIDIA_EMBED_MODEL?.trim() || DEFAULT_NVIDIA_EMBED_MODEL;

    if (nvidiaKey) {
      return this.requestNvidiaEmbeddings(
        texts,
        'passage',
        nvidiaKey,
        nvidiaModel,
      );
    }

    if (
      environment.GEMINI_EMBED_FALLBACK === 'true' &&
      environment.GEMINI_API_KEY?.trim()
    ) {
      const embeddings: number[][] = [];
      const apiKey = environment.GEMINI_API_KEY.trim();
      for (const text of texts) {
        const res = await this.requestGeminiQueryEmbedding(
          text,
          apiKey,
          'RETRIEVAL_DOCUMENT',
        );
        if (res.status !== 'AVAILABLE' || !res.vector) {
          return {
            status: 'UNAVAILABLE',
            embeddings: [],
            dimensions: null,
            model: 'gemini-embedding-001',
            provider: 'gemini-fallback',
            reason: res.reason ?? 'Gemini embedding fallback failed.',
          };
        }
        embeddings.push(res.vector);
      }
      return {
        status: 'AVAILABLE',
        embeddings,
        dimensions: embeddings[0]?.length ?? null,
        model: 'gemini-embedding-001',
        provider: 'gemini-fallback',
      };
    }

    return {
      status: 'UNAVAILABLE',
      embeddings: [],
      dimensions: null,
      model: null,
      provider: 'none',
      reason: 'NVIDIA_API_KEY is unset on the API host.',
    };
  }

  private async requestNvidiaEmbeddings(
    inputs: string[],
    inputType: 'query' | 'passage',
    apiKey: string,
    model: string,
  ): Promise<BatchEmbeddingResolution> {
    try {
      const response = await this.fetchImpl(NVIDIA_EMBED_ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          input: inputs,
          model,
          input_type: inputType,
          encoding_format: 'float',
          truncate: 'END',
        }),
        signal: AbortSignal.timeout(EMBED_TIMEOUT_MS),
      });

      if (!response.ok) {
        return {
          status: 'UNAVAILABLE',
          embeddings: [],
          dimensions: null,
          model,
          provider: 'nvidia-nim',
          reason: `NVIDIA embeddings endpoint returned HTTP ${response.status}.`,
        };
      }

      const payload: unknown = await response.json();
      if (!isPlainObject(payload) || !Array.isArray(payload.data)) {
        return {
          status: 'UNAVAILABLE',
          embeddings: [],
          dimensions: null,
          model,
          provider: 'nvidia-nim',
          reason: 'NVIDIA embeddings response lacked a data array.',
        };
      }

      const sorted = [...payload.data]
        .filter((entry): entry is Record<string, unknown> => isPlainObject(entry))
        .sort(
          (a, b) =>
            (typeof a.index === 'number' ? a.index : 0) -
            (typeof b.index === 'number' ? b.index : 0),
        );

      const embeddings: number[][] = [];
      for (const entry of sorted) {
        const vec = parseFiniteEmbeddingArray(entry.embedding);
        if (!vec) {
          return {
            status: 'UNAVAILABLE',
            embeddings: [],
            dimensions: null,
            model,
            provider: 'nvidia-nim',
            reason: 'NVIDIA embeddings response contained a non-numeric vector.',
          };
        }
        embeddings.push(vec);
      }

      if (embeddings.length !== inputs.length) {
        return {
          status: 'UNAVAILABLE',
          embeddings: [],
          dimensions: null,
          model,
          provider: 'nvidia-nim',
          reason: `NVIDIA embeddings count (${embeddings.length}) did not match input count (${inputs.length}).`,
        };
      }

      const dimensions = embeddings[0]?.length ?? 0;
      if (dimensions === 0 || embeddings.some((vec) => vec.length !== dimensions)) {
        return {
          status: 'UNAVAILABLE',
          embeddings: [],
          dimensions: null,
          model,
          provider: 'nvidia-nim',
          reason: 'NVIDIA embeddings returned inconsistent vector dimensions.',
        };
      }

      const responseModel =
        typeof payload.model === 'string' && payload.model.trim()
          ? payload.model.trim()
          : model;

      return {
        status: 'AVAILABLE',
        embeddings,
        dimensions,
        model: responseModel,
        provider: 'nvidia-nim',
      };
    } catch (error) {
      return {
        status: 'UNAVAILABLE',
        embeddings: [],
        dimensions: null,
        model,
        provider: 'nvidia-nim',
        reason: `NVIDIA embeddings request failed: ${error instanceof Error ? error.message : 'network error'}.`,
      };
    }
  }

  private async requestGeminiQueryEmbedding(
    text: string,
    apiKey: string,
    taskType: 'RETRIEVAL_QUERY' | 'RETRIEVAL_DOCUMENT' = 'RETRIEVAL_QUERY',
  ): Promise<EmbeddingResolution> {
    const model = 'gemini-embedding-001';
    try {
      const response = await this.fetchImpl(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            content: { parts: [{ text }] },
            taskType,
          }),
          signal: AbortSignal.timeout(EMBED_TIMEOUT_MS),
        },
      );

      if (!response.ok) {
        return {
          status: 'UNAVAILABLE',
          vector: null,
          dimensions: null,
          model,
          provider: 'gemini-fallback',
          reason: `Gemini embedding fallback returned HTTP ${response.status}.`,
        };
      }

      const payload: unknown = await response.json();
      if (
        !isPlainObject(payload) ||
        !isPlainObject(payload.embedding)
      ) {
        return {
          status: 'UNAVAILABLE',
          vector: null,
          dimensions: null,
          model,
          provider: 'gemini-fallback',
          reason: 'Gemini embedding fallback returned an invalid response shape.',
        };
      }

      const vector = parseFiniteEmbeddingArray(payload.embedding.values);
      if (!vector) {
        return {
          status: 'UNAVAILABLE',
          vector: null,
          dimensions: null,
          model,
          provider: 'gemini-fallback',
          reason: 'Gemini embedding fallback returned non-numeric vector values.',
        };
      }

      return {
        status: 'AVAILABLE',
        vector,
        dimensions: vector.length,
        model,
        provider: 'gemini-fallback',
      };
    } catch (error) {
      return {
        status: 'UNAVAILABLE',
        vector: null,
        dimensions: null,
        model,
        provider: 'gemini-fallback',
        reason: `Gemini embedding fallback failed: ${error instanceof Error ? error.message : 'network error'}.`,
      };
    }
  }
}
