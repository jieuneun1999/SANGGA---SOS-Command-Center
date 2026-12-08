import { describe, expect, it, vi } from 'vitest';

import {
  DEFAULT_NVIDIA_EMBED_MODEL,
  EmbeddingService,
} from './embedding.service.js';

describe('EmbeddingService', () => {
  it('uses precomputed n8n query vectors directly without external network calls', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const service = new EmbeddingService(fetchMock);

    const result = await service.resolveQueryEmbedding({
      queryVector: [0.1, 0.2, 0.3],
      embeddingModel: DEFAULT_NVIDIA_EMBED_MODEL,
      queryText: 'flood rescue',
      environment: {},
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result).toEqual({
      status: 'AVAILABLE',
      vector: [0.1, 0.2, 0.3],
      dimensions: 3,
      model: DEFAULT_NVIDIA_EMBED_MODEL,
      provider: 'n8n-precomputed',
    });
  });

  it('returns explicit UNAVAILABLE when queryVector and NVIDIA_API_KEY are absent', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const service = new EmbeddingService(fetchMock);

    const result = await service.resolveQueryEmbedding({
      queryText: 'fire response',
      environment: {},
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.status).toBe('UNAVAILABLE');
    expect(result.vector).toBeNull();
    expect(result.reason).toContain('NVIDIA_API_KEY is unset');
  });

  it('calls NVIDIA Nemotron embeddings endpoint with input_type and truncate=END when NVIDIA_API_KEY is set', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (_input, init) => {
      const parsedBody = JSON.parse(String(init?.body)) as Record<
        string,
        unknown
      >;
      expect(parsedBody.model).toBe(DEFAULT_NVIDIA_EMBED_MODEL);
      expect(parsedBody.input_type).toBe('passage');
      expect(parsedBody.truncate).toBe('END');
      expect(init?.headers).toMatchObject({
        Authorization: 'Bearer nvapi-test-secret',
      });

      return new Response(
        JSON.stringify({
          model: DEFAULT_NVIDIA_EMBED_MODEL,
          data: [
            { index: 0, embedding: [0.5, 0.25, 0.75] },
            { index: 1, embedding: [0.1, 0.9, 0.2] },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    const service = new EmbeddingService(fetchMock);
    const result = await service.embedPassages(['chunk one', 'chunk two'], {
      NVIDIA_API_KEY: 'nvapi-test-secret',
    });

    expect(result).toEqual({
      status: 'AVAILABLE',
      embeddings: [
        [0.5, 0.25, 0.75],
        [0.1, 0.9, 0.2],
      ],
      dimensions: 3,
      model: DEFAULT_NVIDIA_EMBED_MODEL,
      provider: 'nvidia-nim',
    });
  });

  it('calls NVIDIA Nemotron with input_type=query for query embeddings when NVIDIA_API_KEY is set', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (_input, init) => {
      const parsedBody = JSON.parse(String(init?.body)) as Record<
        string,
        unknown
      >;
      expect(parsedBody.model).toBe(DEFAULT_NVIDIA_EMBED_MODEL);
      expect(parsedBody.input_type).toBe('query');
      expect(parsedBody.truncate).toBe('END');

      return new Response(
        JSON.stringify({
          model: DEFAULT_NVIDIA_EMBED_MODEL,
          data: [{ index: 0, embedding: [0.4, 0.6, 0.8] }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    const service = new EmbeddingService(fetchMock);
    const result = await service.resolveQueryEmbedding({
      queryText: 'flood rescue Batasan Hills',
      environment: { NVIDIA_API_KEY: 'nvapi-query-secret' },
    });

    expect(result).toEqual({
      status: 'AVAILABLE',
      vector: [0.4, 0.6, 0.8],
      dimensions: 3,
      model: DEFAULT_NVIDIA_EMBED_MODEL,
      provider: 'nvidia-nim',
    });
  });

  it('never falls back to Gemini when GEMINI_EMBED_FALLBACK is not explicitly true', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const service = new EmbeddingService(fetchMock);

    const result = await service.resolveQueryEmbedding({
      queryText: 'earthquake trapped',
      environment: { GEMINI_API_KEY: 'gemini-key-unused' },
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.status).toBe('UNAVAILABLE');
    expect(result.provider).toBe('none');
  });

  it('uses Gemini embedding fallback only when GEMINI_EMBED_FALLBACK=true is explicitly requested', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      expect(url).toContain('gemini-embedding-001:embedContent');
      expect(init?.headers).toMatchObject({ 'x-goog-api-key': 'gemini-opt-in' });

      return new Response(
        JSON.stringify({ embedding: { values: [0.2, 0.3, 0.5] } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    const service = new EmbeddingService(fetchMock);
    const result = await service.resolveQueryEmbedding({
      queryText: 'medical emergency',
      environment: {
        GEMINI_EMBED_FALLBACK: 'true',
        GEMINI_API_KEY: 'gemini-opt-in',
      },
    });

    expect(result).toEqual({
      status: 'AVAILABLE',
      vector: [0.2, 0.3, 0.5],
      dimensions: 3,
      model: 'gemini-embedding-001',
      provider: 'gemini-fallback',
    });
  });
});
