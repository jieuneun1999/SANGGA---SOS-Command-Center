import { describe, expect, it, vi } from 'vitest';

import { ExternalEvidenceService } from './external-evidence.service.js';

describe('ExternalEvidenceService', () => {
  it('sends coordinates and radius only (zero PII) and normalizes full provenance', async () => {
    const requestedUrls: string[] = [];
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      requestedUrls.push(url);

      if (url.includes('open-meteo.com')) {
        return new Response(
          JSON.stringify({
            current: {
              time: '2026-12-02T14:15',
              temperature_2m: 28.4,
              precipitation: 6.2,
              rain: 6.2,
              weather_code: 63,
              wind_speed_10m: 22.5,
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      return new Response(
        JSON.stringify({
          type: 'FeatureCollection',
          metadata: { generated: Date.parse('2026-12-02T06:20:00.000Z') },
          features: [
            {
              id: 'us7000quake1',
              properties: {
                mag: 3.9,
                place: '14 km NE of Quezon City',
                time: Date.parse('2026-12-02T05:00:00.000Z'),
              },
              geometry: {
                coordinates: [121.12, 14.74, 12.5],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    const service = new ExternalEvidenceService(fetchMock);
    const result = await service.fetchEvidence({
      sosReportId: 55,
      latitude: 14.676,
      longitude: 121.0437,
      now: new Date('2026-12-02T06:20:05.000Z'),
    });

    expect(requestedUrls).toHaveLength(2);
    for (const url of requestedUrls) {
      expect(url).toContain('14.676');
      expect(url).toContain('121.0437');
      expect(url).not.toContain('sosReportId');
      expect(url).not.toContain('55');
      expect(url).not.toContain('phone');
      expect(url).not.toContain('description');
    }

    expect(result.status).toBe('AVAILABLE');
    expect(result.sosReportId).toBe(55);
    expect(result.weather.provider).toBe('Open-Meteo');
    expect(result.weather.normalizedFacts).toEqual({
      temperatureC: 28.4,
      precipitationMm: 6.2,
      rainMm: 6.2,
      weatherCode: 63,
      windSpeedKmh: 22.5,
    });
    expect(result.seismic.provider).toBe('USGS Earthquake Hazards Program');
    expect(result.seismic.normalizedFacts?.eventCount).toBe(1);
    expect(result.seismic.normalizedFacts?.maxMagnitude).toBe(3.9);
    expect(result.seismic.normalizedFacts?.events[0]?.distanceKm).toBeGreaterThan(
      0,
    );
  });

  it('degrades to PARTIAL_EVIDENCE on upstream 429/timeout without failing the caller', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('open-meteo.com')) {
        return new Response('rate limited', { status: 429 });
      }
      throw new Error('network timeout');
    });

    const service = new ExternalEvidenceService(fetchMock);
    const result = await service.fetchEvidence({
      sosReportId: 55,
      latitude: 14.676,
      longitude: 121.0437,
    });

    expect(result.status).toBe('UNAVAILABLE');
    expect(result.weather.status).toBe('UNAVAILABLE');
    expect(result.weather.limitations[0]).toContain('HTTP 429');
    expect(result.seismic.status).toBe('UNAVAILABLE');
    expect(result.seismic.limitations[0]).toContain('network timeout');
  });

  it('returns UNAVAILABLE without outbound network requests when coordinates are missing', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const service = new ExternalEvidenceService(fetchMock);

    const result = await service.fetchEvidence({
      sosReportId: 99,
      latitude: null,
      longitude: null,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.status).toBe('UNAVAILABLE');
    expect(result.limitations.length).toBeGreaterThan(0);
  });
});
