import { describe, expect, it, vi } from 'vitest';

import {
  ExternalEvidenceService,
  buildGdacsUrl,
  buildOpenMeteoFloodUrl,
  buildOpenMeteoUrl,
  buildUsgsEarthquakeUrl,
  describeWmoWeatherCode,
} from './external-evidence.service.js';

function makeWeatherPayload(overrides: Record<string, unknown> = {}) {
  return {
    current: {
      time: '2026-12-02T06:15',
      temperature_2m: 28.4,
      precipitation: 6.2,
      rain: 6.2,
      weather_code: 63,
      wind_speed_10m: 22.5,
      wind_gusts_10m: 38.0,
    },
    hourly: {
      time: [
        '2026-12-02T03:00',
        '2026-12-02T04:00',
        '2026-12-02T05:00',
        '2026-12-02T06:00',
        '2026-12-02T07:00',
        '2026-12-02T08:00',
        '2026-12-02T09:00',
      ],
      precipitation: [2.0, 3.0, 4.0, 8.0, 1.5, 2.5, 3.0],
      rain: [2.0, 3.0, 4.0, 8.0, 1.5, 2.5, 3.0],
      wind_speed_10m: [18, 20, 99, 22, 26, 30, 28],
      wind_gusts_10m: [25, 28, 120, 35, 42, 48, 44],
    },
    ...overrides,
  };
}

function makeFloodPayload(overrides: Record<string, unknown> = {}) {
  return {
    daily: {
      time: [
        '2026-11-30',
        '2026-12-01',
        '2026-12-02',
        '2026-12-03',
        '2026-12-04',
      ],
      river_discharge: [12.0, 18.0, 24.0, 35.5, 28.0],
      river_discharge_mean: [11.5, 17.2, 23.4, 33.0, 27.1],
      river_discharge_max: [14.0, 21.0, 29.0, 44.0, 35.0],
      river_discharge_min: [9.0, 14.0, 19.0, 26.0, 21.0],
    },
    ...overrides,
  };
}

function makeGdacsPayload(features: unknown[] = []) {
  return {
    type: 'FeatureCollection',
    features,
  };
}

function makeUsgsPayload(features: unknown[] = []) {
  return {
    type: 'FeatureCollection',
    metadata: { generated: Date.parse('2026-12-02T06:20:00.000Z') },
    features,
  };
}

describe('ExternalEvidenceService', () => {
  it('builds expected upstream URLs with UTC timezone and zero secrets', () => {
    const weatherUrl = buildOpenMeteoUrl(14.676, 121.0437);
    expect(weatherUrl).toContain('https://api.open-meteo.com/v1/forecast');
    expect(weatherUrl).toContain('timezone=UTC');
    expect(weatherUrl).toContain('wind_gusts_10m');
    expect(weatherUrl).toContain('past_days=1');
    expect(weatherUrl).toContain('forecast_days=2');

    const floodUrl = buildOpenMeteoFloodUrl(14.676, 121.0437);
    expect(floodUrl).toContain('https://flood-api.open-meteo.com/v1/flood');
    expect(floodUrl).toContain('river_discharge_mean');
    expect(floodUrl).toContain('past_days=7');
    expect(floodUrl).toContain('forecast_days=7');

    expect(buildGdacsUrl()).toBe(
      'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=FL,TC,EQ&alertlevel=Green;Orange;Red&country=Philippines',
    );

    const usgsUrl = buildUsgsEarthquakeUrl(
      14.676,
      121.0437,
      '2026-11-25T06:20:05.000Z',
    );
    expect(usgsUrl).toContain('https://earthquake.usgs.gov/fdsnws/event/1/query');
    expect(usgsUrl).toContain('maxradiuskm=100');
  });

  it('maps WMO weather codes cleanly via explicit table', () => {
    expect(describeWmoWeatherCode(0)).toBe('Clear');
    expect(describeWmoWeatherCode(2)).toBe('Partly cloudy');
    expect(describeWmoWeatherCode(3)).toBe('Overcast');
    expect(describeWmoWeatherCode(45)).toBe('Fog');
    expect(describeWmoWeatherCode(53)).toContain('drizzle');
    expect(describeWmoWeatherCode(61)).toBe('Slight rain');
    expect(describeWmoWeatherCode(63)).toBe('Moderate rain');
    expect(describeWmoWeatherCode(65)).toBe('Heavy rain');
    expect(describeWmoWeatherCode(67)).toContain('freezing rain');
    expect(describeWmoWeatherCode(80)).toBe('Slight rain showers');
    expect(describeWmoWeatherCode(81)).toBe('Moderate rain showers');
    expect(describeWmoWeatherCode(82)).toBe('Violent rain showers');
    expect(describeWmoWeatherCode(95)).toBe('Thunderstorm');
    expect(describeWmoWeatherCode(99)).toContain('Thunderstorm with heavy hail');
    expect(describeWmoWeatherCode(null)).toBeNull();
  });

  it('fetches all 4 real sources with zero PII, strictly separates past vs future hourly windows, and populates evidenceItems', async () => {
    const requestedUrls: string[] = [];
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      requestedUrls.push(url);

      if (url.includes('flood-api.open-meteo.com')) {
        return new Response(JSON.stringify(makeFloodPayload()), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('api.open-meteo.com')) {
        return new Response(JSON.stringify(makeWeatherPayload()), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('gdacs.org')) {
        return new Response(
          JSON.stringify(
            makeGdacsPayload([
              {
                type: 'Feature',
                id: 'FL-1001',
                properties: {
                  eventtype: 'FL',
                  eventid: 1001,
                  name: 'Metro Manila River Basin Flood',
                  alertlevel: 'Orange',
                  fromdate: '2026-12-01T00:00:00Z',
                  todate: '2026-12-03T00:00:00Z',
                  datemodified: '2026-12-02T05:00:00Z',
                  country: 'Philippines',
                  severitydata: { severitytext: 'Moderate flood alert' },
                  url: { report: 'https://www.gdacs.org/report.aspx?eventid=1001' },
                },
                geometry: {
                  type: 'Point',
                  coordinates: [121.08, 14.66],
                },
              },
            ]),
          ),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      return new Response(
        JSON.stringify(
          makeUsgsPayload([
            {
              id: 'us7000quake1',
              properties: {
                mag: 4.1,
                place: '14 km NE of Quezon City',
                time: Date.parse('2026-12-02T04:18:00.000Z'),
              },
              geometry: {
                coordinates: [121.12, 14.74, 12.5],
              },
            },
          ]),
        ),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    const service = new ExternalEvidenceService(fetchMock);
    const result = await service.fetchEvidence({
      sosReportId: 55,
      workItemId: 88,
      latitude: 14.676,
      longitude: 121.0437,
      emergencyType: 'FLOOD',
      reportedAt: '2026-12-02T06:18:00.000Z',
      now: new Date('2026-12-02T06:20:05.000Z'),
    });

    expect(requestedUrls).toHaveLength(4);
    for (const url of requestedUrls) {
      expect(url).not.toContain('sosReportId');
      expect(url).not.toContain('phone');
      expect(url).not.toContain('description');
    }

    expect(result.status).toBe('AVAILABLE');
    expect(result.sosReportId).toBe(55);
    expect(result.syntheticSensors).toBeNull();

    // Past windows <= 06:00 ONLY (06:00=8, 05:00=4, 04:00=3, 03:00=2); 07:00+ NEVER leaks in
    expect(result.weather.sourceClass).toBe('WEATHER_MODEL');
    expect(result.weather.synthetic).toBe(false);
    expect(result.weather.cached).toBe(false);
    expect(result.weather.freshness).toBe('CURRENT');
    expect(result.weather.normalizedFacts).toEqual({
      temperatureC: 28.4,
      precipitationMm: 6.2,
      rainMm: 6.2,
      weatherCode: 63,
      weatherDescription: 'Moderate rain',
      windSpeedKmh: 22.5,
      windGustsKmh: 38.0,
      past1hPrecipitationMm: 8,
      past3hPrecipitationMm: 15,
      past6hPrecipitationMm: 17,
      past24hPrecipitationMm: 17,
      forecast3hPrecipitationMm: 7,
      forecast6hPrecipitationMm: 7,
      forecast24hPrecipitationMm: 7,
      maxForecastWindKmh: 30,
      maxForecastGustKmh: 48,
    });

    // Flood / GloFAS
    expect(result.flood.status).toBe('AVAILABLE');
    expect(result.flood.sourceClass).toBe('WEATHER_MODEL');
    expect(result.flood.normalizedFacts).toEqual({
      latestDischargeM3s: 24,
      previousDischargeM3s: 18,
      forecastPeakDischargeM3s: 35.5,
      ensembleMeanM3s: 23.4,
      ensembleMaxM3s: 29,
      ensembleMinM3s: 19,
      trend: 'RISING',
      units: 'm³/s',
      modelResolution: 'GloFAS v4 (~5 km / 0.05°)',
      latestDate: '2026-12-02',
      forecastPeakDate: '2026-12-03',
    });
    expect(result.flood.limitations[0]).toContain(
      'GloFAS provides regional modeled river discharge (m³/s)',
    );

    // GDACS
    expect(result.gdacs.status).toBe('AVAILABLE');
    expect(result.gdacs.matchStatus).toBe('MATCH_FOUND');
    expect(result.gdacs.normalizedFacts?.alertCount).toBe(1);
    expect(result.gdacs.normalizedFacts?.alerts[0]?.eventType).toBe('FL');

    // USGS
    expect(result.seismic.status).toBe('AVAILABLE');
    expect(result.seismic.normalizedFacts?.events[0]?.hoursBeforeReport).toBe(2);
    expect(result.seismic.normalizedFacts?.events[0]?.correlationTier).toBe(
      'STRONG_CORRELATION',
    );

    // NormalizedEvidenceItem coverage for all 4 real sources, none synthetic
    expect(result.evidenceItems).toHaveLength(4);
    expect(result.evidenceItems.every((item) => item.synthetic === false)).toBe(
      true,
    );
    expect(
      result.evidenceItems.every((item) => item.workItemId === 88),
    ).toBe(true);
  });

  it('uses instance-scoped 5-minute TTL cache keyed by 2-decimal rounded coords without leaking across instances', async () => {
    let weatherCallCount = 0;
    const buildFetchMock = () =>
      vi.fn<typeof fetch>(async (input) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('flood-api.open-meteo.com')) {
          return new Response(JSON.stringify(makeFloodPayload()), {
            status: 200,
          });
        }
        if (url.includes('api.open-meteo.com')) {
          weatherCallCount += 1;
          return new Response(JSON.stringify(makeWeatherPayload()), {
            status: 200,
          });
        }
        if (url.includes('gdacs.org')) {
          return new Response(JSON.stringify(makeGdacsPayload([])), {
            status: 200,
          });
        }
        return new Response(JSON.stringify(makeUsgsPayload([])), { status: 200 });
      });

    const serviceA = new ExternalEvidenceService(buildFetchMock());
    const t0 = new Date('2026-12-02T06:20:00.000Z');
    const first = await serviceA.fetchEvidence({
      sosReportId: 1,
      latitude: 14.6761,
      longitude: 121.0437,
      now: t0,
    });
    expect(first.weather.cached).toBe(false);
    expect(first.weather.freshness).toBe('CURRENT');
    expect(weatherCallCount).toBe(1);

    // Within 5 minutes, coordinates rounding to 14.68,121.04 hit cache
    const tWithin = new Date('2026-12-02T06:23:30.000Z');
    const second = await serviceA.fetchEvidence({
      sosReportId: 2,
      latitude: 14.6764,
      longitude: 121.0439,
      now: tWithin,
    });
    expect(second.weather.cached).toBe(true);
    expect(second.weather.freshness).toBe('CACHED');
    expect(weatherCallCount).toBe(1);

    // Separate service instance does NOT share cache
    const serviceB = new ExternalEvidenceService(buildFetchMock());
    const separate = await serviceB.fetchEvidence({
      sosReportId: 3,
      latitude: 14.6764,
      longitude: 121.0439,
      now: tWithin,
    });
    expect(separate.weather.cached).toBe(false);
    expect(weatherCallCount).toBe(2);

    // After 5 minutes TTL expires on serviceA, refetches weather
    const tExpired = new Date('2026-12-02T06:26:00.000Z');
    const third = await serviceA.fetchEvidence({
      sosReportId: 4,
      latitude: 14.6764,
      longitude: 121.0439,
      now: tExpired,
    });
    expect(third.weather.cached).toBe(false);
    expect(third.weather.freshness).toBe('CURRENT');
    expect(weatherCallCount).toBe(3);
  });

  it('retries once after 5xx/network error and degrades cleanly without retrying 4xx', async () => {
    let weatherAttempts = 0;
    let gdacsAttempts = 0;
    let usgsAttempts = 0;

    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('flood-api.open-meteo.com')) {
        return new Response('rate limited', { status: 429 });
      }
      if (url.includes('api.open-meteo.com')) {
        weatherAttempts += 1;
        if (weatherAttempts === 1) {
          return new Response('upstream 503', { status: 503 });
        }
        return new Response(JSON.stringify(makeWeatherPayload()), { status: 200 });
      }
      if (url.includes('gdacs.org')) {
        gdacsAttempts += 1;
        throw new Error('network timeout');
      }
      usgsAttempts += 1;
      return new Response('bad request', { status: 400 });
    });

    const service = new ExternalEvidenceService(fetchMock);
    const result = await service.fetchEvidence({
      sosReportId: 55,
      latitude: 14.676,
      longitude: 121.0437,
      now: new Date('2026-12-02T06:20:05.000Z'),
    });

    expect(weatherAttempts).toBe(2);
    expect(gdacsAttempts).toBe(2);
    expect(usgsAttempts).toBe(1);
    expect(result.status).toBe('PARTIAL_EVIDENCE');
    expect(result.weather.status).toBe('AVAILABLE');
    expect(result.flood.status).toBe('UNAVAILABLE');
    expect(result.flood.limitations[0]).toContain('HTTP 429');
    expect(result.gdacs.status).toBe('UNAVAILABLE');
    expect(result.gdacs.matchStatus).toBe('UNAVAILABLE');
    expect(result.gdacs.limitations[0]).toContain('network timeout');
    expect(result.seismic.status).toBe('UNAVAILABLE');
  });

  it('filters GDACS alerts by eventtype, time overlap, and per-hazard haversine distance', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('flood-api.open-meteo.com')) {
        return new Response(JSON.stringify(makeFloodPayload()), { status: 200 });
      }
      if (url.includes('api.open-meteo.com')) {
        return new Response(JSON.stringify(makeWeatherPayload()), { status: 200 });
      }
      if (url.includes('gdacs.org')) {
        return new Response(
          JSON.stringify(
            makeGdacsPayload([
              {
                type: 'Feature',
                id: 'TC-NEAR',
                bbox: [122.0, 14.0, 123.0, 15.0],
                properties: {
                  eventtype: 'TC',
                  eventid: 'TC-NEAR',
                  name: 'Typhoon Luzon',
                  alertlevel: 'Red',
                  fromdate: '2026-12-01T00:00:00Z',
                  todate: '2026-12-03T12:00:00Z',
                  country: 'Philippines',
                },
                geometry: {
                  type: 'Polygon',
                  coordinates: [
                    [
                      [122.0, 14.0],
                      [123.0, 14.0],
                      [123.0, 15.0],
                      [122.0, 15.0],
                      [122.0, 14.0],
                    ],
                  ],
                },
              },
              {
                type: 'Feature',
                id: 'FL-MINDANAO',
                properties: {
                  eventtype: 'FL',
                  eventid: 'FL-MINDANAO',
                  name: 'Davao Mindanao Flood',
                  alertlevel: 'Red',
                  fromdate: '2026-12-01T00:00:00Z',
                  todate: '2026-12-03T00:00:00Z',
                  country: 'Philippines',
                },
                geometry: { type: 'Point', coordinates: [125.61, 7.19] },
              },
              {
                type: 'Feature',
                id: 'FL-EXPIRED',
                properties: {
                  eventtype: 'FL',
                  eventid: 'FL-EXPIRED',
                  name: 'Old October Flood',
                  alertlevel: 'Orange',
                  fromdate: '2026-11-10T00:00:00Z',
                  todate: '2026-11-15T00:00:00Z',
                  country: 'Philippines',
                },
                geometry: { type: 'Point', coordinates: [121.05, 14.67] },
              },
              {
                type: 'Feature',
                id: 'DR-NONMATCH',
                properties: {
                  eventtype: 'DR',
                  eventid: 'DR-NONMATCH',
                  name: 'Drought Luzon',
                  alertlevel: 'Green',
                  fromdate: '2026-12-01T00:00:00Z',
                  todate: '2026-12-03T00:00:00Z',
                },
                geometry: { type: 'Point', coordinates: [121.05, 14.67] },
              },
            ]),
          ),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify(makeUsgsPayload([])), { status: 200 });
    });

    const service = new ExternalEvidenceService(fetchMock);
    const result = await service.fetchEvidence({
      sosReportId: 77,
      latitude: 14.676,
      longitude: 121.0437,
      now: new Date('2026-12-02T06:20:05.000Z'),
    });

    expect(result.gdacs.matchStatus).toBe('MATCH_FOUND');
    expect(result.gdacs.normalizedFacts?.alertCount).toBe(1);
    expect(result.gdacs.normalizedFacts?.alerts[0]?.eventId).toBe('TC-NEAR');
    expect(result.gdacs.limitations[0]).toContain(
      'absence of a matching GDACS alert never downgrades local SOS urgency',
    );
  });

  it('computes GloFAS FALLING, STABLE, and INSUFFICIENT_DATA trends accurately', async () => {
    const cases: Array<{
      series: number[];
      expectedTrend: 'FALLING' | 'STABLE' | 'INSUFFICIENT_DATA';
    }> = [
      { series: [40, 38, 22, 15, 14], expectedTrend: 'FALLING' },
      { series: [10, 10.2, 10.3, 10.4, 10.1], expectedTrend: 'STABLE' },
      { series: [12], expectedTrend: 'INSUFFICIENT_DATA' },
    ];

    for (const c of cases) {
      const fetchMock = vi.fn<typeof fetch>(async (input) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('flood-api.open-meteo.com')) {
          return new Response(
            JSON.stringify({
              daily: {
                time: c.series.map(
                  (_, idx) =>
                    ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'][
                      idx
                    ],
                ),
                river_discharge: c.series,
                river_discharge_mean: c.series,
                river_discharge_max: c.series,
                river_discharge_min: c.series,
              },
            }),
            { status: 200 },
          );
        }
        if (url.includes('api.open-meteo.com')) {
          return new Response(JSON.stringify(makeWeatherPayload()), { status: 200 });
        }
        if (url.includes('gdacs.org')) {
          return new Response(JSON.stringify(makeGdacsPayload([])), { status: 200 });
        }
        return new Response(JSON.stringify(makeUsgsPayload([])), { status: 200 });
      });

      const service = new ExternalEvidenceService(fetchMock);
      const res = await service.fetchEvidence({
        sosReportId: 10,
        latitude: 14.676,
        longitude: 121.0437,
        now: new Date('2026-12-02T06:20:05.000Z'),
      });
      expect(res.flood.normalizedFacts?.trend).toBe(c.expectedTrend);
    }
  });

  it('classifies USGS earthquakes into STRONG_CORRELATION, POTENTIALLY_RELEVANT, and BACKGROUND_HISTORY', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('flood-api.open-meteo.com')) {
        return new Response(JSON.stringify(makeFloodPayload()), { status: 200 });
      }
      if (url.includes('api.open-meteo.com')) {
        return new Response(JSON.stringify(makeWeatherPayload()), { status: 200 });
      }
      if (url.includes('gdacs.org')) {
        return new Response(JSON.stringify(makeGdacsPayload([])), { status: 200 });
      }
      return new Response(
        JSON.stringify(
          makeUsgsPayload([
            {
              id: 'eq-strong',
              properties: {
                mag: 4.3,
                place: '20 km E of QC',
                time: Date.parse('2026-12-02T04:18:00.000Z'),
              },
              geometry: { coordinates: [121.2, 14.676, 10] },
            },
            {
              id: 'eq-relevant',
              properties: {
                mag: 3.7,
                place: '75 km SE of QC',
                time: Date.parse('2026-12-01T14:18:00.000Z'),
              },
              geometry: { coordinates: [121.7, 14.4, 15] },
            },
            {
              id: 'eq-background',
              properties: {
                mag: 4.5,
                place: '50 km N of QC',
                time: Date.parse('2026-11-28T06:18:00.000Z'),
              },
              geometry: { coordinates: [121.04, 15.1, 20] },
            },
          ]),
        ),
        { status: 200 },
      );
    });

    const service = new ExternalEvidenceService(fetchMock);
    const result = await service.fetchEvidence({
      sosReportId: 12,
      latitude: 14.676,
      longitude: 121.0437,
      reportedAt: '2026-12-02T06:18:00.000Z',
      now: new Date('2026-12-02T06:20:00.000Z'),
    });

    const events = result.seismic.normalizedFacts?.events ?? [];
    expect(events.map((e) => [e.eventId, e.correlationTier])).toEqual([
      ['eq-strong', 'STRONG_CORRELATION'],
      ['eq-relevant', 'POTENTIALLY_RELEVANT'],
      ['eq-background', 'BACKGROUND_HISTORY'],
    ]);
    expect(result.gdacs.matchStatus).toBe('NO_MATCHING_ALERT');
  });

  it('enables synthetic academic QC sensors ONLY when explicitly requested or env-enabled', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('flood-api.open-meteo.com')) {
        return new Response(JSON.stringify(makeFloodPayload()), { status: 200 });
      }
      if (url.includes('api.open-meteo.com')) {
        return new Response(JSON.stringify(makeWeatherPayload()), { status: 200 });
      }
      if (url.includes('gdacs.org')) {
        return new Response(JSON.stringify(makeGdacsPayload([])), { status: 200 });
      }
      return new Response(JSON.stringify(makeUsgsPayload([])), { status: 200 });
    });

    const service = new ExternalEvidenceService(fetchMock);

    const disabledRes = await service.fetchEvidence({
      sosReportId: 30,
      latitude: 14.676,
      longitude: 121.0437,
      environment: {},
      now: new Date('2026-12-02T06:20:00.000Z'),
    });
    expect(disabledRes.syntheticSensors).toBeNull();
    expect(disabledRes.evidenceItems.some((i) => i.synthetic)).toBe(false);

    const enabledRes = await service.fetchEvidence({
      sosReportId: 31,
      latitude: 14.676,
      longitude: 121.0437,
      environment: { SANGGA_ENABLE_SYNTHETIC_SENSORS: 'true' },
      now: new Date('2026-12-02T06:21:00.000Z'),
    });
    expect(enabledRes.syntheticSensors).not.toBeNull();
    expect(enabledRes.syntheticSensors?.synthetic).toBe(true);
    expect(enabledRes.syntheticSensors?.sourceClass).toBe('LOCAL_SENSOR');
    expect(
      enabledRes.syntheticSensors?.normalizedFacts?.readings.map(
        (r) => r.sensorId,
      ),
    ).toEqual(['SYN-QC-DARIO-01', 'SYN-QC-TULLAHAN-01', 'SYN-QC-SANJUAN-01']);
    expect(
      enabledRes.syntheticSensors?.normalizedFacts?.readings[0]
        ?.illustrativeThresholdLabel,
    ).toBe(
      'Illustrative academic prototype threshold (NOT an official QCDRRMO or iRISE-UP threshold)',
    );
    expect(enabledRes.evidenceItems.filter((i) => i.synthetic)).toHaveLength(1);
  });

  it('returns UNAVAILABLE without outbound network requests when coordinates are missing or Null Island', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const service = new ExternalEvidenceService(fetchMock);

    for (const coords of [
      { latitude: null, longitude: null },
      { latitude: 0, longitude: 0 },
      { latitude: 95, longitude: 121 },
    ]) {
      const result = await service.fetchEvidence({
        sosReportId: 99,
        latitude: coords.latitude,
        longitude: coords.longitude,
        includeSyntheticSensors: true,
      });

      expect(fetchMock).not.toHaveBeenCalled();
      expect(result.status).toBe('UNAVAILABLE');
      expect(result.weather.status).toBe('UNAVAILABLE');
      expect(result.flood.status).toBe('UNAVAILABLE');
      expect(result.seismic.status).toBe('UNAVAILABLE');
      expect(result.gdacs.matchStatus).toBe('INSUFFICIENT_GEOGRAPHIC_INFO');
      expect(result.syntheticSensors).toBeNull();
      expect(result.evidenceItems).toHaveLength(4);
      expect(
        result.evidenceItems.every((i) => i.availabilityStatus === 'UNAVAILABLE'),
      ).toBe(true);
    }
  });
});
