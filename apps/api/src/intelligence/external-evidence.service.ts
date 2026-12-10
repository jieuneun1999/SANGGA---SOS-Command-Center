import { Inject, Injectable, Optional } from '@nestjs/common';

import { isPlainObject } from './intelligence.contract.js';
import {
  INTELLIGENCE_FETCH,
  type ExternalEvidenceBundle,
  type ExternalFloodEvidence,
  type ExternalFloodFacts,
  type ExternalGdacsEvidence,
  type ExternalSeismicEvidence,
  type ExternalSyntheticSensorEvidence,
  type ExternalWeatherEvidence,
  type ExternalWeatherFacts,
  type FloodDischargeTrend,
  type GdacsAlertSummary,
  type NormalizedEvidenceItem,
  type SeismicCorrelationTier,
  type SeismicEventSummary,
  type SyntheticSensorReading,
} from './intelligence.types.js';

const EXTERNAL_TIMEOUT_MS = 10000;
const EXTERNAL_BUDGET_MS = 12000;
const RETRY_DELAY_MS = 400;
const WEATHER_CACHE_TTL_MS = 5 * 60 * 1000;

const USGS_RADIUS_KM = 100;
const USGS_MIN_MAGNITUDE = 3.0;
const USGS_LOOKBACK_DAYS = 7;

const FLOOD_PAST_DAYS = 7;
const FLOOD_FORECAST_DAYS = 7;

const GDACS_LOOKBACK_DAYS = 7;
const GDACS_LOOKAHEAD_DAYS = 2;
const GDACS_MAX_DISTANCE_KM: Readonly<Record<string, number>> = {
  TC: 250,
  FL: 150,
  EQ: 100,
};

const GLOFAS_LIMITATION =
  'GloFAS provides regional modeled river discharge (m³/s), not street-level flood depth, QC sensor measurements, or road passability.';
const GDACS_LIMITATION =
  'GDACS provides regional disaster alerts and does not prove household-level impact; absence of a matching GDACS alert never downgrades local SOS urgency.';
const USGS_LIMITATION =
  'USGS provides epicenter magnitude and depth only; it does not directly measure local ground-shaking intensity or structural damage.';
const SYNTHETIC_SENSOR_THRESHOLD_LABEL =
  'Illustrative academic prototype threshold (NOT an official QCDRRMO or iRISE-UP threshold)';
const SYNTHETIC_SENSOR_LIMITATION =
  'Synthetic academic demonstration fixture only (NOT real QCDRRMO, PAGASA, or iRISE-UP telemetry); never corroborates real SOS reports or affects verification scoring.';

const WMO_WEATHER_DESCRIPTIONS: Readonly<Record<number, string>> = {
  0: 'Clear',
  1: 'Mainly clear / partly cloudy',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  56: 'Light freezing drizzle',
  57: 'Dense freezing drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  66: 'Light freezing rain',
  67: 'Heavy freezing rain',
  71: 'Slight snow fall',
  73: 'Moderate snow fall',
  75: 'Heavy snow fall',
  77: 'Snow grains',
  80: 'Slight rain showers',
  81: 'Moderate rain showers',
  82: 'Violent rain showers',
  85: 'Slight snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with slight hail',
  99: 'Thunderstorm with heavy hail',
};

const SYNTHETIC_QC_SENSOR_CATALOG: ReadonlyArray<{
  sensorId: string;
  locationLabel: string;
  barangayName: string;
  latitude: number;
  longitude: number;
  waterLevelMeters: number;
  rainGaugeMmHr: number;
  sensorStatus: 'ONLINE' | 'ALERT_DEMO';
  illustrativeThresholdMeters: number;
}> = [
  {
    sensorId: 'SYN-QC-TULLAHAN-01',
    locationLabel: 'Tullahan River Bridge (Academic Demo Station)',
    barangayName: 'Gulod',
    latitude: 14.7066,
    longitude: 121.0365,
    waterLevelMeters: 1.92,
    rainGaugeMmHr: 18.4,
    sensorStatus: 'ALERT_DEMO',
    illustrativeThresholdMeters: 1.8,
  },
  {
    sensorId: 'SYN-QC-SANJUAN-01',
    locationLabel: 'San Juan River Quezon Ave (Academic Demo Station)',
    barangayName: 'Damayang Lagi',
    latitude: 14.6297,
    longitude: 121.0168,
    waterLevelMeters: 1.45,
    rainGaugeMmHr: 12.1,
    sensorStatus: 'ONLINE',
    illustrativeThresholdMeters: 2.0,
  },
  {
    sensorId: 'SYN-QC-DARIO-01',
    locationLabel: 'Dario Creek Bagong Pag-asa (Academic Demo Station)',
    barangayName: 'Bagong Pag-asa',
    latitude: 14.6584,
    longitude: 121.0289,
    waterLevelMeters: 1.38,
    rainGaugeMmHr: 14.2,
    sensorStatus: 'ONLINE',
    illustrativeThresholdMeters: 1.7,
  },
];

function finiteOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function roundTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}

function parseUtcTimestampMs(raw: unknown): number | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(trimmed);
  const normalized = hasZone ? trimmed : `${trimmed}Z`;
  const parsed = Date.parse(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusKm * c * 10) / 10;
}

function isValidCoordinatePair(
  latitude: number | null | undefined,
  longitude: number | null | undefined,
): latitude is number {
  return (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180 &&
    !(latitude === 0 && longitude === 0)
  );
}

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function describeWmoWeatherCode(code: number | null): string | null {
  if (code === null || !Number.isFinite(code)) return null;
  const normalized = Math.trunc(code);
  return WMO_WEATHER_DESCRIPTIONS[normalized] ?? `WMO weather code ${normalized}`;
}

export function buildOpenMeteoUrl(latitude: number, longitude: number): string {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current:
      'temperature_2m,precipitation,rain,weather_code,wind_speed_10m,wind_gusts_10m',
    hourly: 'precipitation,rain,wind_speed_10m,wind_gusts_10m',
    past_days: '1',
    forecast_days: '2',
    timezone: 'UTC',
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

export function buildOpenMeteoFloodUrl(
  latitude: number,
  longitude: number,
): string {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    daily:
      'river_discharge,river_discharge_mean,river_discharge_median,river_discharge_max,river_discharge_min',
    past_days: String(FLOOD_PAST_DAYS),
    forecast_days: String(FLOOD_FORECAST_DAYS),
  });
  return `https://flood-api.open-meteo.com/v1/flood?${params.toString()}`;
}

export function buildGdacsUrl(): string {
  return 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=FL,TC,EQ&alertlevel=Green;Orange;Red&country=Philippines';
}

export function buildUsgsEarthquakeUrl(
  latitude: number,
  longitude: number,
  startTimeIso: string,
): string {
  const params = new URLSearchParams({
    format: 'geojson',
    latitude: String(latitude),
    longitude: String(longitude),
    maxradiuskm: String(USGS_RADIUS_KM),
    minmagnitude: String(USGS_MIN_MAGNITUDE),
    starttime: startTimeIso,
  });
  return `https://earthquake.usgs.gov/fdsnws/event/1/query?${params.toString()}`;
}

interface Accumulator {
  sum: number;
  count: number;
}

function addToAccumulator(acc: Accumulator, value: number): void {
  acc.sum += value;
  acc.count += 1;
}

function finalizeAccumulator(acc: Accumulator): number | null {
  return acc.count > 0 ? roundTwoDecimals(acc.sum) : null;
}

function computeHourlyWeatherWindows(
  hourly: unknown,
  currentHourMs: number,
): Pick<
  ExternalWeatherFacts,
  | 'past1hPrecipitationMm'
  | 'past3hPrecipitationMm'
  | 'past6hPrecipitationMm'
  | 'past24hPrecipitationMm'
  | 'forecast3hPrecipitationMm'
  | 'forecast6hPrecipitationMm'
  | 'forecast24hPrecipitationMm'
  | 'maxForecastWindKmh'
  | 'maxForecastGustKmh'
> {
  const emptyResult = {
    past1hPrecipitationMm: null,
    past3hPrecipitationMm: null,
    past6hPrecipitationMm: null,
    past24hPrecipitationMm: null,
    forecast3hPrecipitationMm: null,
    forecast6hPrecipitationMm: null,
    forecast24hPrecipitationMm: null,
    maxForecastWindKmh: null,
    maxForecastGustKmh: null,
  };

  if (!isPlainObject(hourly) || !Array.isArray(hourly.time)) {
    return emptyResult;
  }

  const times = hourly.time;
  const precips = Array.isArray(hourly.precipitation)
    ? hourly.precipitation
    : Array.isArray(hourly.rain)
      ? hourly.rain
      : [];
  const winds = Array.isArray(hourly.wind_speed_10m)
    ? hourly.wind_speed_10m
    : [];
  const gusts = Array.isArray(hourly.wind_gusts_10m)
    ? hourly.wind_gusts_10m
    : [];

  const past1h: Accumulator = { sum: 0, count: 0 };
  const past3h: Accumulator = { sum: 0, count: 0 };
  const past6h: Accumulator = { sum: 0, count: 0 };
  const past24h: Accumulator = { sum: 0, count: 0 };
  const forecast3h: Accumulator = { sum: 0, count: 0 };
  const forecast6h: Accumulator = { sum: 0, count: 0 };
  const forecast24h: Accumulator = { sum: 0, count: 0 };

  let maxForecastWindKmh: number | null = null;
  let maxForecastGustKmh: number | null = null;

  for (let i = 0; i < times.length; i += 1) {
    const entryMs = parseUtcTimestampMs(times[i]);
    if (entryMs === null) continue;

    const precipVal = finiteOrNull(precips[i]);
    const windVal = finiteOrNull(winds[i]);
    const gustVal = finiteOrNull(gusts[i]);

    // Strictly separate past/current hours (<= currentHourMs) from future hours (> currentHourMs).
    if (entryMs <= currentHourMs) {
      if (precipVal !== null) {
        if (entryMs > currentHourMs - 1 * 3_600_000) addToAccumulator(past1h, precipVal);
        if (entryMs > currentHourMs - 3 * 3_600_000) addToAccumulator(past3h, precipVal);
        if (entryMs > currentHourMs - 6 * 3_600_000) addToAccumulator(past6h, precipVal);
        if (entryMs > currentHourMs - 24 * 3_600_000) addToAccumulator(past24h, precipVal);
      }
    } else {
      if (precipVal !== null) {
        if (entryMs <= currentHourMs + 3 * 3_600_000) addToAccumulator(forecast3h, precipVal);
        if (entryMs <= currentHourMs + 6 * 3_600_000) addToAccumulator(forecast6h, precipVal);
        if (entryMs <= currentHourMs + 24 * 3_600_000) addToAccumulator(forecast24h, precipVal);
      }
      if (windVal !== null) {
        maxForecastWindKmh =
          maxForecastWindKmh === null ? windVal : Math.max(maxForecastWindKmh, windVal);
      }
      if (gustVal !== null) {
        maxForecastGustKmh =
          maxForecastGustKmh === null ? gustVal : Math.max(maxForecastGustKmh, gustVal);
      }
    }
  }

  return {
    past1hPrecipitationMm: finalizeAccumulator(past1h),
    past3hPrecipitationMm: finalizeAccumulator(past3h),
    past6hPrecipitationMm: finalizeAccumulator(past6h),
    past24hPrecipitationMm: finalizeAccumulator(past24h),
    forecast3hPrecipitationMm: finalizeAccumulator(forecast3h),
    forecast6hPrecipitationMm: finalizeAccumulator(forecast6h),
    forecast24hPrecipitationMm: finalizeAccumulator(forecast24h),
    maxForecastWindKmh:
      maxForecastWindKmh !== null ? roundTwoDecimals(maxForecastWindKmh) : null,
    maxForecastGustKmh:
      maxForecastGustKmh !== null ? roundTwoDecimals(maxForecastGustKmh) : null,
  };
}

function isDischargeRising(current: number, baseline: number): boolean {
  const diff = current - baseline;
  if (diff < 0.5) return false;
  if (baseline <= 0) return true;
  return diff / baseline >= 0.15;
}

function isDischargeFalling(current: number, baseline: number): boolean {
  const diff = current - baseline;
  if (Math.abs(diff) < 0.5 || diff >= 0) return false;
  if (baseline <= 0) return false;
  return diff / baseline <= -0.15;
}

function collectGeoJsonCoordPairs(
  raw: unknown,
  pairs: Array<[number, number]>,
): void {
  if (!Array.isArray(raw) || raw.length === 0) return;
  if (typeof raw[0] === 'number' && typeof raw[1] === 'number') {
    const lng = finiteOrNull(raw[0]);
    const lat = finiteOrNull(raw[1]);
    if (
      lat !== null &&
      lng !== null &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    ) {
      pairs.push([lat, lng]);
    }
    return;
  }
  for (const child of raw) {
    collectGeoJsonCoordPairs(child, pairs);
  }
}

function extractBboxCenter(bbox: unknown): { lat: number; lng: number } | null {
  if (!Array.isArray(bbox) || bbox.length < 4) return null;
  const minLng = finiteOrNull(bbox[0]);
  const minLat = finiteOrNull(bbox[1]);
  const maxLng = finiteOrNull(bbox.length >= 6 ? bbox[3] : bbox[2]);
  const maxLat = finiteOrNull(bbox.length >= 6 ? bbox[4] : bbox[3]);
  if (
    minLng === null ||
    minLat === null ||
    maxLng === null ||
    maxLat === null
  ) {
    return null;
  }
  const lat = (minLat + maxLat) / 2;
  const lng = (minLng + maxLng) / 2;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

function extractFeatureCoordinates(
  rawFeature: Record<string, unknown>,
): { lat: number; lng: number } | null {
  const geometry = isPlainObject(rawFeature.geometry) ? rawFeature.geometry : null;
  if (
    geometry &&
    geometry.type === 'Point' &&
    Array.isArray(geometry.coordinates)
  ) {
    const lng = finiteOrNull(geometry.coordinates[0]);
    const lat = finiteOrNull(geometry.coordinates[1]);
    if (
      lat !== null &&
      lng !== null &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    ) {
      return { lat, lng };
    }
  }

  const bboxCenter =
    extractBboxCenter(rawFeature.bbox) ??
    (geometry ? extractBboxCenter(geometry.bbox) : null);
  if (bboxCenter) return bboxCenter;

  if (geometry && geometry.coordinates !== undefined) {
    const pairs: Array<[number, number]> = [];
    collectGeoJsonCoordPairs(geometry.coordinates, pairs);
    if (pairs.length > 0) {
      let sumLat = 0;
      let sumLng = 0;
      for (const [lat, lng] of pairs) {
        sumLat += lat;
        sumLng += lng;
      }
      return { lat: sumLat / pairs.length, lng: sumLng / pairs.length };
    }
  }

  return null;
}

function classifySeismicCorrelationTier(
  magnitude: number,
  distanceKm: number | null,
  rawHoursBeforeReport: number,
): SeismicCorrelationTier {
  if (
    rawHoursBeforeReport >= -1 &&
    rawHoursBeforeReport <= 6 &&
    distanceKm !== null &&
    ((distanceKm <= 60 && magnitude >= 4.0) ||
      (distanceKm <= 30 && magnitude >= 3.5))
  ) {
    return 'STRONG_CORRELATION';
  }
  if (
    rawHoursBeforeReport >= -1 &&
    rawHoursBeforeReport <= 24 &&
    (distanceKm === null || distanceKm <= 100) &&
    magnitude >= 3.5
  ) {
    return 'POTENTIALLY_RELEVANT';
  }
  return 'BACKGROUND_HISTORY';
}

function toOptionalWorkItem(workItemId?: number | null): {
  workItemId?: number | null;
} {
  return workItemId !== undefined ? { workItemId } : {};
}

@Injectable()
export class ExternalEvidenceService {
  private readonly fetchImpl: typeof fetch;
  private readonly weatherCache = new Map<
    string,
    { expiresAtMs: number; evidence: ExternalWeatherEvidence }
  >();

  constructor(
    @Optional()
    @Inject(INTELLIGENCE_FETCH)
    fetchImpl?: typeof fetch,
  ) {
    this.fetchImpl = fetchImpl ?? globalThis.fetch;
  }

  clearWeatherCache(): void {
    this.weatherCache.clear();
  }

  async fetchEvidence(params: {
    sosReportId: number;
    workItemId?: number | null;
    latitude: number | null;
    longitude: number | null;
    emergencyType?: string;
    reportedAt?: string | null;
    includeSyntheticSensors?: boolean;
    now?: Date;
    environment?: NodeJS.ProcessEnv;
  }): Promise<ExternalEvidenceBundle> {
    const now = params.now ?? new Date();
    const retrievalTime = now.toISOString();
    const env = params.environment ?? process.env;
    const syntheticEnabled =
      params.includeSyntheticSensors === false
        ? false
        : params.includeSyntheticSensors === true ||
          env.SANGGA_ENABLE_SYNTHETIC_SENSORS === 'true';

    if (
      !isValidCoordinatePair(params.latitude, params.longitude) ||
      params.latitude === null ||
      params.longitude === null
    ) {
      const reason =
        'Valid latitude/longitude coordinates are unavailable for external lookup.';
      const weather = this.unavailableWeather(
        'https://api.open-meteo.com/v1/forecast',
        retrievalTime,
        null,
        reason,
      );
      const flood = this.unavailableFlood(
        'https://flood-api.open-meteo.com/v1/flood',
        retrievalTime,
        null,
        reason,
      );
      const gdacs: ExternalGdacsEvidence = {
        status: 'UNAVAILABLE',
        matchStatus: 'INSUFFICIENT_GEOGRAPHIC_INFO',
        provider: 'GDACS',
        sourceClass: 'INTERNATIONAL_AUTH',
        synthetic: false,
        sourceUrl: buildGdacsUrl(),
        observationTime: null,
        retrievalTime,
        geographicScope: null,
        normalizedFacts: null,
        freshness: 'UNKNOWN',
        limitations: [reason, GDACS_LIMITATION],
      };
      const seismic = this.unavailableSeismic(
        'https://earthquake.usgs.gov/fdsnws/event/1/query',
        retrievalTime,
        null,
        reason,
      );

      const bundle: ExternalEvidenceBundle = {
        status: 'UNAVAILABLE',
        sosReportId: params.sosReportId,
        retrievalTime,
        weather,
        flood,
        gdacs,
        seismic,
        syntheticSensors: null,
        evidenceItems: [],
        limitations: [reason],
      };
      bundle.evidenceItems = this.buildEvidenceItems({
        sosReportId: params.sosReportId,
        workItemId: params.workItemId,
        emergencyType: params.emergencyType,
        retrievalTime,
        weather,
        flood,
        gdacs,
        seismic,
        syntheticSensors: null,
      });
      return bundle;
    }

    const latitude = params.latitude;
    const longitude = params.longitude;
    const startTimeIso = new Date(
      now.getTime() - USGS_LOOKBACK_DAYS * 86_400_000,
    ).toISOString();
    const seismicRefMs =
      parseUtcTimestampMs(params.reportedAt) ?? now.getTime();

    const [weather, flood, gdacs, seismic] = await Promise.all([
      this.fetchWeather(latitude, longitude, now, retrievalTime),
      this.fetchFlood(latitude, longitude, now, retrievalTime),
      this.fetchGdacs(latitude, longitude, now, retrievalTime),
      this.fetchSeismic(
        latitude,
        longitude,
        startTimeIso,
        seismicRefMs,
        retrievalTime,
      ),
    ]);

    const syntheticSensors = syntheticEnabled
      ? this.buildSyntheticSensors(latitude, longitude, retrievalTime)
      : null;

    const realStatuses = [
      weather.status,
      flood.status,
      gdacs.status,
      seismic.status,
    ];
    const availableCount = realStatuses.filter((s) => s === 'AVAILABLE').length;
    const status: ExternalEvidenceBundle['status'] =
      availableCount === 4
        ? 'AVAILABLE'
        : availableCount === 0
          ? 'UNAVAILABLE'
          : 'PARTIAL_EVIDENCE';

    const limitations = Array.from(
      new Set([
        ...weather.limitations,
        ...flood.limitations,
        ...gdacs.limitations,
        ...seismic.limitations,
        ...(syntheticSensors ? syntheticSensors.limitations : []),
      ]),
    );

    const evidenceItems = this.buildEvidenceItems({
      sosReportId: params.sosReportId,
      workItemId: params.workItemId,
      emergencyType: params.emergencyType,
      retrievalTime,
      weather,
      flood,
      gdacs,
      seismic,
      syntheticSensors,
    });

    return {
      status,
      sosReportId: params.sosReportId,
      retrievalTime,
      weather,
      flood,
      gdacs,
      seismic,
      syntheticSensors,
      evidenceItems,
      limitations,
    };
  }

  private async fetchJsonWithRetry(
    url: string,
  ): Promise<
    | { ok: true; status: number; payload: unknown }
    | { ok: false; status?: number; reason: string }
  > {
    // n8n waits 15 s for the whole bundle; if one slow source overruns it, every source is lost.
    const startedAt = Date.now();
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const remainingMs = EXTERNAL_BUDGET_MS - (Date.now() - startedAt);
      if (attempt > 0 && remainingMs < 1500) {
        return { ok: false, reason: 'request failed: no time left to retry within the evidence budget' };
      }
      try {
        const response = await this.fetchImpl(url, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(Math.min(EXTERNAL_TIMEOUT_MS, remainingMs)),
        });

        if (response.status === 204) {
          return { ok: true, status: 204, payload: null };
        }

        if (!response.ok) {
          await response.body?.cancel().catch(() => {});
          if (response.status >= 500 && response.status < 600 && attempt === 0) {
            await delayMs(RETRY_DELAY_MS);
            continue;
          }
          return {
            ok: false,
            status: response.status,
            reason: `returned HTTP ${response.status}`,
          };
        }

        const payload: unknown = await response.json();
        return { ok: true, status: response.status, payload };
      } catch (error) {
        if (attempt === 0) {
          await delayMs(RETRY_DELAY_MS);
          continue;
        }
        return {
          ok: false,
          reason: `request failed: ${error instanceof Error ? error.message : 'network error'}`,
        };
      }
    }

    return { ok: false, reason: 'request failed after retry' };
  }

  private async fetchWeather(
    latitude: number,
    longitude: number,
    now: Date,
    retrievalTime: string,
  ): Promise<ExternalWeatherEvidence> {
    const cacheKey = `${latitude.toFixed(2)},${longitude.toFixed(2)}`;
    const nowMs = now.getTime();
    const cachedEntry = this.weatherCache.get(cacheKey);
    if (cachedEntry) {
      if (cachedEntry.expiresAtMs > nowMs) {
        return {
          ...cachedEntry.evidence,
          cached: true,
          freshness: 'CACHED',
          retrievalTime,
        };
      }
      this.weatherCache.delete(cacheKey);
    }

    const sourceUrl = buildOpenMeteoUrl(latitude, longitude);
    const geographicScope = {
      latitude,
      longitude,
      timezone: 'UTC',
    };

    const res = await this.fetchJsonWithRetry(sourceUrl);
    if (!res.ok) {
      return this.unavailableWeather(
        sourceUrl,
        retrievalTime,
        geographicScope,
        `Open-Meteo ${res.reason}.`,
      );
    }

    if (!isPlainObject(res.payload) || !isPlainObject(res.payload.current)) {
      return this.unavailableWeather(
        sourceUrl,
        retrievalTime,
        geographicScope,
        'Open-Meteo returned an unexpected payload without current weather object.',
      );
    }

    const current = res.payload.current;
    const observationTime =
      typeof current.time === 'string' && current.time.trim()
        ? current.time.trim()
        : null;
    const anchorBaseMs = parseUtcTimestampMs(observationTime) ?? nowMs;
    const currentHourMs = Math.floor(anchorBaseMs / 3_600_000) * 3_600_000;
    const hourlyWindows = computeHourlyWeatherWindows(
      res.payload.hourly,
      currentHourMs,
    );
    const weatherCode = finiteOrNull(current.weather_code);

    const normalizedFacts: ExternalWeatherFacts = {
      temperatureC: finiteOrNull(current.temperature_2m),
      precipitationMm: finiteOrNull(current.precipitation),
      rainMm: finiteOrNull(current.rain),
      weatherCode,
      weatherDescription: describeWmoWeatherCode(weatherCode),
      windSpeedKmh: finiteOrNull(current.wind_speed_10m),
      windGustsKmh: finiteOrNull(current.wind_gusts_10m),
      ...hourlyWindows,
    };

    const evidence: ExternalWeatherEvidence = {
      status: 'AVAILABLE',
      provider: 'Open-Meteo',
      sourceClass: 'WEATHER_MODEL',
      synthetic: false,
      cached: false,
      sourceUrl,
      observationTime,
      retrievalTime,
      geographicScope,
      normalizedFacts,
      freshness: observationTime ? 'CURRENT' : 'UNKNOWN',
      limitations: [
        'Open-Meteo provides modeled grid weather (~11 km resolution), not an on-street rain gauge measurement.',
      ],
    };

    this.weatherCache.set(cacheKey, {
      expiresAtMs: nowMs + WEATHER_CACHE_TTL_MS,
      evidence,
    });

    return evidence;
  }

  private async fetchFlood(
    latitude: number,
    longitude: number,
    now: Date,
    retrievalTime: string,
  ): Promise<ExternalFloodEvidence> {
    const sourceUrl = buildOpenMeteoFloodUrl(latitude, longitude);
    const geographicScope = {
      latitude,
      longitude,
      pastDays: FLOOD_PAST_DAYS,
      forecastDays: FLOOD_FORECAST_DAYS,
    };

    const res = await this.fetchJsonWithRetry(sourceUrl);
    if (!res.ok) {
      return this.unavailableFlood(
        sourceUrl,
        retrievalTime,
        geographicScope,
        `Open-Meteo Flood / GloFAS ${res.reason}.`,
      );
    }

    if (
      !isPlainObject(res.payload) ||
      !isPlainObject(res.payload.daily) ||
      !Array.isArray(res.payload.daily.time)
    ) {
      return this.unavailableFlood(
        sourceUrl,
        retrievalTime,
        geographicScope,
        'Open-Meteo Flood API returned an unexpected payload without daily discharge series.',
      );
    }

    const daily = res.payload.daily;
    const times = daily.time as unknown[];
    const discharges = Array.isArray(daily.river_discharge)
      ? daily.river_discharge
      : [];
    const means = Array.isArray(daily.river_discharge_mean)
      ? daily.river_discharge_mean
      : [];
    const maxes = Array.isArray(daily.river_discharge_max)
      ? daily.river_discharge_max
      : [];
    const mins = Array.isArray(daily.river_discharge_min)
      ? daily.river_discharge_min
      : [];

    interface DailyPoint {
      date: string;
      discharge: number;
      mean: number | null;
      max: number | null;
      min: number | null;
    }

    const points: DailyPoint[] = [];
    for (let i = 0; i < times.length; i += 1) {
      const rawDate = times[i];
      if (typeof rawDate !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(rawDate.trim())) {
        continue;
      }
      const date = rawDate.trim().slice(0, 10);
      const discharge = finiteOrNull(discharges[i]);
      if (discharge === null) continue;
      points.push({
        date,
        discharge,
        mean: finiteOrNull(means[i]),
        max: finiteOrNull(maxes[i]),
        min: finiteOrNull(mins[i]),
      });
    }

    points.sort((a, b) => a.date.localeCompare(b.date));

    const todayUtc = now.toISOString().slice(0, 10);
    const observedOrCurrent = points.filter((p) => p.date <= todayUtc);
    const forecastPoints = points.filter((p) => p.date > todayUtc);

    const latestPoint =
      observedOrCurrent.length > 0
        ? observedOrCurrent[observedOrCurrent.length - 1]
        : null;
    const previousPoint =
      observedOrCurrent.length >= 2
        ? observedOrCurrent[observedOrCurrent.length - 2]
        : null;

    let forecastPeakPoint: DailyPoint | null = null;
    for (const candidate of forecastPoints) {
      if (
        forecastPeakPoint === null ||
        candidate.discharge > forecastPeakPoint.discharge
      ) {
        forecastPeakPoint = candidate;
      }
    }

    const ensemblePoint = latestPoint ?? forecastPeakPoint;

    let trend: FloodDischargeTrend = 'INSUFFICIENT_DATA';
    if (points.length >= 2 && latestPoint !== null) {
      const forecastRising =
        forecastPeakPoint !== null &&
        isDischargeRising(forecastPeakPoint.discharge, latestPoint.discharge);
      const recentRising =
        previousPoint !== null &&
        isDischargeRising(latestPoint.discharge, previousPoint.discharge);

      const forecastFalling =
        forecastPeakPoint !== null &&
        isDischargeFalling(forecastPeakPoint.discharge, latestPoint.discharge);
      const recentFalling =
        previousPoint !== null &&
        isDischargeFalling(latestPoint.discharge, previousPoint.discharge);

      if (forecastRising || recentRising) {
        trend = 'RISING';
      } else if (forecastFalling || recentFalling) {
        trend = 'FALLING';
      } else {
        trend = 'STABLE';
      }
    }

    const normalizedFacts: ExternalFloodFacts = {
      latestDischargeM3s:
        latestPoint !== null ? roundTwoDecimals(latestPoint.discharge) : null,
      previousDischargeM3s:
        previousPoint !== null
          ? roundTwoDecimals(previousPoint.discharge)
          : null,
      forecastPeakDischargeM3s:
        forecastPeakPoint !== null
          ? roundTwoDecimals(forecastPeakPoint.discharge)
          : null,
      ensembleMeanM3s:
        ensemblePoint?.mean !== null && ensemblePoint?.mean !== undefined
          ? roundTwoDecimals(ensemblePoint.mean)
          : null,
      ensembleMaxM3s:
        ensemblePoint?.max !== null && ensemblePoint?.max !== undefined
          ? roundTwoDecimals(ensemblePoint.max)
          : null,
      ensembleMinM3s:
        ensemblePoint?.min !== null && ensemblePoint?.min !== undefined
          ? roundTwoDecimals(ensemblePoint.min)
          : null,
      trend,
      units: 'm³/s',
      modelResolution: 'GloFAS v4 (~5 km / 0.05°)',
      latestDate: latestPoint?.date ?? null,
      forecastPeakDate: forecastPeakPoint?.date ?? null,
    };

    const limitations = [GLOFAS_LIMITATION];
    if (points.length === 0) {
      limitations.push(
        'No GloFAS modeled river channel discharge values were available at this coordinate.',
      );
    }

    return {
      status: 'AVAILABLE',
      provider: 'Open-Meteo Flood / GloFAS',
      sourceClass: 'WEATHER_MODEL',
      synthetic: false,
      sourceUrl,
      observationTime: latestPoint ? `${latestPoint.date}T00:00:00.000Z` : null,
      retrievalTime,
      geographicScope,
      normalizedFacts,
      freshness: latestPoint ? 'CURRENT' : 'UNKNOWN',
      limitations,
    };
  }

  private async fetchGdacs(
    latitude: number,
    longitude: number,
    now: Date,
    retrievalTime: string,
  ): Promise<ExternalGdacsEvidence> {
    const sourceUrl = buildGdacsUrl();
    const geographicScope = {
      latitude,
      longitude,
      country: 'Philippines',
      eventTypes: ['FL', 'TC', 'EQ'],
    };

    const res = await this.fetchJsonWithRetry(sourceUrl);
    if (!res.ok) {
      return {
        status: 'UNAVAILABLE',
        matchStatus: 'UNAVAILABLE',
        provider: 'GDACS',
        sourceClass: 'INTERNATIONAL_AUTH',
        synthetic: false,
        sourceUrl,
        observationTime: null,
        retrievalTime,
        geographicScope,
        normalizedFacts: null,
        freshness: 'UNKNOWN',
        limitations: [`GDACS ${res.reason}.`, GDACS_LIMITATION],
      };
    }

    if (res.status === 204 || res.payload === null) {
      return {
        status: 'AVAILABLE',
        matchStatus: 'NO_MATCHING_ALERT',
        provider: 'GDACS',
        sourceClass: 'INTERNATIONAL_AUTH',
        synthetic: false,
        sourceUrl,
        observationTime: retrievalTime,
        retrievalTime,
        geographicScope,
        normalizedFacts: { alertCount: 0, alerts: [] },
        freshness: 'CURRENT',
        limitations: [GDACS_LIMITATION],
      };
    }

    if (!isPlainObject(res.payload) || !Array.isArray(res.payload.features)) {
      return {
        status: 'UNAVAILABLE',
        matchStatus: 'UNAVAILABLE',
        provider: 'GDACS',
        sourceClass: 'INTERNATIONAL_AUTH',
        synthetic: false,
        sourceUrl,
        observationTime: null,
        retrievalTime,
        geographicScope,
        normalizedFacts: null,
        freshness: 'UNKNOWN',
        limitations: [
          'GDACS returned an unexpected GeoJSON payload without features array.',
          GDACS_LIMITATION,
        ],
      };
    }

    const windowStartMs = now.getTime() - GDACS_LOOKBACK_DAYS * 86_400_000;
    const windowEndMs = now.getTime() + GDACS_LOOKAHEAD_DAYS * 86_400_000;

    const alerts: GdacsAlertSummary[] = [];
    for (const rawFeature of res.payload.features) {
      if (!isPlainObject(rawFeature) || !isPlainObject(rawFeature.properties)) {
        continue;
      }

      const props = rawFeature.properties;
      const rawType =
        typeof props.eventtype === 'string'
          ? props.eventtype
          : typeof props.eventType === 'string'
            ? props.eventType
            : '';
      const eventType = rawType.trim().toUpperCase();
      const maxDistanceKm = GDACS_MAX_DISTANCE_KM[eventType];
      if (maxDistanceKm === undefined) {
        continue;
      }

      const fromDateRaw =
        typeof props.fromdate === 'string'
          ? props.fromdate.trim()
          : typeof props.fromDate === 'string'
            ? props.fromDate.trim()
            : null;
      const toDateRaw =
        typeof props.todate === 'string'
          ? props.todate.trim()
          : typeof props.toDate === 'string'
            ? props.toDate.trim()
            : null;
      const dateModifiedRaw =
        typeof props.datemodified === 'string'
          ? props.datemodified.trim()
          : typeof props.dateModified === 'string'
            ? props.dateModified.trim()
            : null;

      const fromMs = parseUtcTimestampMs(fromDateRaw);
      const toMs = parseUtcTimestampMs(toDateRaw);
      const modMs = parseUtcTimestampMs(dateModifiedRaw);

      let overlapsWindow = false;
      if (fromMs !== null && toMs !== null) {
        const spanStart = Math.min(fromMs, toMs);
        const spanEnd = Math.max(fromMs, toMs);
        overlapsWindow = spanEnd >= windowStartMs && spanStart <= windowEndMs;
      } else if (toMs !== null) {
        overlapsWindow = toMs >= windowStartMs && toMs <= windowEndMs;
      } else if (fromMs !== null) {
        overlapsWindow = fromMs >= windowStartMs && fromMs <= windowEndMs;
      } else if (modMs !== null) {
        overlapsWindow = modMs >= windowStartMs && modMs <= windowEndMs;
      }

      if (!overlapsWindow) {
        continue;
      }

      const coords = extractFeatureCoordinates(rawFeature);
      if (!coords) {
        continue;
      }

      const distanceKm = haversineDistanceKm(
        latitude,
        longitude,
        coords.lat,
        coords.lng,
      );
      if (distanceKm > maxDistanceKm) {
        continue;
      }

      const rawEventId = props.eventid ?? props.eventId ?? rawFeature.id;
      const eventId =
        typeof rawEventId === 'string' && rawEventId.trim()
          ? rawEventId.trim()
          : typeof rawEventId === 'number' && Number.isFinite(rawEventId)
            ? `${eventType}-${rawEventId}`
            : `${eventType}-${alerts.length + 1}`;

      const eventName =
        typeof props.name === 'string' && props.name.trim()
          ? props.name.trim()
          : typeof props.eventname === 'string' && props.eventname.trim()
            ? props.eventname.trim()
            : typeof props.htmldescription === 'string' &&
                props.htmldescription.trim()
              ? props.htmldescription.trim()
              : `GDACS ${eventType} Event`;

      const alertLevel =
        typeof props.alertlevel === 'string' && props.alertlevel.trim()
          ? props.alertlevel.trim()
          : typeof props.alertLevel === 'string' && props.alertLevel.trim()
            ? props.alertLevel.trim()
            : 'Unknown';

      const country =
        typeof props.country === 'string' && props.country.trim()
          ? props.country.trim()
          : null;

      let severityText: string | null = null;
      if (
        isPlainObject(props.severitydata) &&
        typeof props.severitydata.severitytext === 'string' &&
        props.severitydata.severitytext.trim()
      ) {
        severityText = props.severitydata.severitytext.trim();
      } else if (
        typeof props.severitytext === 'string' &&
        props.severitytext.trim()
      ) {
        severityText = props.severitytext.trim();
      } else if (
        typeof props.severityText === 'string' &&
        props.severityText.trim()
      ) {
        severityText = props.severityText.trim();
      }

      let reportUrl: string | null = null;
      if (
        isPlainObject(props.url) &&
        typeof props.url.report === 'string' &&
        props.url.report.trim()
      ) {
        reportUrl = props.url.report.trim();
      } else if (
        typeof props.reporturl === 'string' &&
        props.reporturl.trim()
      ) {
        reportUrl = props.reporturl.trim();
      } else if (
        typeof props.reportUrl === 'string' &&
        props.reportUrl.trim()
      ) {
        reportUrl = props.reportUrl.trim();
      } else if (typeof props.url === 'string' && props.url.trim()) {
        reportUrl = props.url.trim();
      }

      alerts.push({
        eventId,
        eventType,
        eventName,
        alertLevel,
        fromDate: fromDateRaw,
        toDate: toDateRaw,
        dateModified: dateModifiedRaw,
        country,
        distanceKm,
        severityText,
        reportUrl,
      });
    }

    alerts.sort(
      (a, b) =>
        (a.distanceKm ?? Number.POSITIVE_INFINITY) -
        (b.distanceKm ?? Number.POSITIVE_INFINITY),
    );

    return {
      status: 'AVAILABLE',
      matchStatus: alerts.length > 0 ? 'MATCH_FOUND' : 'NO_MATCHING_ALERT',
      provider: 'GDACS',
      sourceClass: 'INTERNATIONAL_AUTH',
      synthetic: false,
      sourceUrl,
      observationTime: alerts[0]?.dateModified ?? alerts[0]?.toDate ?? retrievalTime,
      retrievalTime,
      geographicScope,
      normalizedFacts: {
        alertCount: alerts.length,
        alerts,
      },
      freshness: 'CURRENT',
      limitations: [GDACS_LIMITATION],
    };
  }

  private async fetchSeismic(
    latitude: number,
    longitude: number,
    startTimeIso: string,
    referenceMs: number,
    retrievalTime: string,
  ): Promise<ExternalSeismicEvidence> {
    const sourceUrl = buildUsgsEarthquakeUrl(latitude, longitude, startTimeIso);
    const geographicScope = {
      latitude,
      longitude,
      maxRadiusKm: USGS_RADIUS_KM,
      minMagnitude: USGS_MIN_MAGNITUDE,
      startTime: startTimeIso,
    };

    const res = await this.fetchJsonWithRetry(sourceUrl);
    if (!res.ok) {
      return this.unavailableSeismic(
        sourceUrl,
        retrievalTime,
        geographicScope,
        `USGS Earthquake API ${res.reason}.`,
      );
    }

    if (!isPlainObject(res.payload) || !Array.isArray(res.payload.features)) {
      return this.unavailableSeismic(
        sourceUrl,
        retrievalTime,
        geographicScope,
        'USGS Earthquake API returned an unexpected GeoJSON payload.',
      );
    }

    const events: SeismicEventSummary[] = [];
    for (const rawFeature of res.payload.features.slice(0, 25)) {
      if (!isPlainObject(rawFeature) || !isPlainObject(rawFeature.properties)) {
        continue;
      }
      const props = rawFeature.properties;
      const mag = finiteOrNull(props.mag);
      const timeMs = finiteOrNull(props.time);
      if (mag === null || timeMs === null) continue;

      let distanceKm: number | null = null;
      let depthKm: number | null = null;
      if (
        isPlainObject(rawFeature.geometry) &&
        Array.isArray(rawFeature.geometry.coordinates)
      ) {
        const coords = rawFeature.geometry.coordinates;
        const evLng = finiteOrNull(coords[0]);
        const evLat = finiteOrNull(coords[1]);
        depthKm = finiteOrNull(coords[2]);
        if (evLat !== null && evLng !== null) {
          distanceKm = haversineDistanceKm(latitude, longitude, evLat, evLng);
        }
      }

      const rawHoursBeforeReport = (referenceMs - timeMs) / 3_600_000;
      const hoursBeforeReport = roundTwoDecimals(rawHoursBeforeReport);
      const correlationTier = classifySeismicCorrelationTier(
        mag,
        distanceKm,
        rawHoursBeforeReport,
      );

      events.push({
        eventId:
          typeof rawFeature.id === 'string' && rawFeature.id.trim()
            ? rawFeature.id.trim()
            : `usgs-${timeMs}`,
        magnitude: mag,
        place:
          typeof props.place === 'string' && props.place.trim()
            ? props.place.trim()
            : 'Nearby region',
        time: new Date(timeMs).toISOString(),
        distanceKm,
        depthKm,
        hoursBeforeReport,
        correlationTier,
      });

      if (events.length >= 10) break;
    }

    const maxMagnitude =
      events.length > 0
        ? Math.max(...events.map((event) => event.magnitude))
        : null;
    const generatedMs = isPlainObject(res.payload.metadata)
      ? finiteOrNull(res.payload.metadata.generated)
      : null;
    const observationTime =
      generatedMs !== null
        ? new Date(generatedMs).toISOString()
        : events[0]?.time ?? retrievalTime;

    return {
      status: 'AVAILABLE',
      provider: 'USGS Earthquake Hazards Program',
      sourceClass: 'INTERNATIONAL_AUTH',
      synthetic: false,
      sourceUrl,
      observationTime,
      retrievalTime,
      geographicScope,
      normalizedFacts: {
        eventCount: events.length,
        maxMagnitude,
        events,
      },
      freshness: 'RECENT_7D',
      limitations: [USGS_LIMITATION],
    };
  }

  private buildSyntheticSensors(
    latitude: number,
    longitude: number,
    retrievalTime: string,
  ): ExternalSyntheticSensorEvidence {
    const readings: SyntheticSensorReading[] = SYNTHETIC_QC_SENSOR_CATALOG.map(
      (station): SyntheticSensorReading => ({
        sensorId: station.sensorId,
        locationLabel: station.locationLabel,
        barangayName: station.barangayName,
        latitude: station.latitude,
        longitude: station.longitude,
        distanceKm: haversineDistanceKm(
          latitude,
          longitude,
          station.latitude,
          station.longitude,
        ),
        observationTime: retrievalTime,
        waterLevelMeters: station.waterLevelMeters,
        rainGaugeMmHr: station.rainGaugeMmHr,
        unit: 'm',
        sensorStatus: station.sensorStatus,
        illustrativeThresholdMeters: station.illustrativeThresholdMeters,
        illustrativeThresholdLabel: SYNTHETIC_SENSOR_THRESHOLD_LABEL,
        sourceClass: 'LOCAL_SENSOR',
        synthetic: true,
      }),
    ).sort((a, b) => a.distanceKm - b.distanceKm);

    return {
      status: 'AVAILABLE',
      enabled: true,
      provider: 'SANGGA Academic Simulated QC Sensor Feed',
      sourceClass: 'LOCAL_SENSOR',
      synthetic: true,
      sourceUrl: 'urn:sangga:synthetic:qc-flood-sensors:v1',
      observationTime: retrievalTime,
      retrievalTime,
      geographicScope: {
        latitude,
        longitude,
        mode: 'ACADEMIC_SIMULATION',
      },
      normalizedFacts: {
        readingCount: readings.length,
        readings,
      },
      freshness: 'SYNTHETIC_FIXTURE',
      limitations: [SYNTHETIC_SENSOR_LIMITATION],
    };
  }

  private buildEvidenceItems(params: {
    sosReportId: number;
    workItemId?: number | null;
    emergencyType?: string;
    retrievalTime: string;
    weather: ExternalWeatherEvidence;
    flood: ExternalFloodEvidence;
    gdacs: ExternalGdacsEvidence;
    seismic: ExternalSeismicEvidence;
    syntheticSensors: ExternalSyntheticSensorEvidence | null;
  }): NormalizedEvidenceItem[] {
    const {
      sosReportId,
      workItemId,
      emergencyType,
      retrievalTime,
      weather,
      flood,
      gdacs,
      seismic,
      syntheticSensors,
    } = params;
    const workRef = toOptionalWorkItem(workItemId);
    const normalizedEmergency = (emergencyType ?? '').trim().toUpperCase();

    const weatherAvailable = weather.status === 'AVAILABLE';
    const weatherRelevant =
      weatherAvailable &&
      weather.normalizedFacts !== null &&
      ((weather.normalizedFacts.past1hPrecipitationMm ?? 0) >= 7.5 ||
        (weather.normalizedFacts.past3hPrecipitationMm ?? 0) >= 20 ||
        (weather.normalizedFacts.precipitationMm ?? 0) >= 2.5 ||
        (weather.normalizedFacts.windSpeedKmh ?? 0) >= 40) &&
      (normalizedEmergency === 'FLOOD' ||
        normalizedEmergency === 'TRAPPED' ||
        normalizedEmergency === 'FIRE' ||
        normalizedEmergency === '');

    const items: NormalizedEvidenceItem[] = [
      {
        evidenceId: `sos-${sosReportId}-open-meteo-weather`,
        provider: weather.provider,
        sourceClass: weather.sourceClass,
        sourceUrl: weather.sourceUrl,
        hazardType: 'METEOROLOGICAL',
        observationTime: weather.observationTime,
        retrievalTime,
        geographicScope: weather.geographicScope
          ? { ...weather.geographicScope }
          : null,
        normalizedFacts: weather.normalizedFacts
          ? { ...weather.normalizedFacts }
          : null,
        units: {
          temperatureC: '°C',
          precipitationMm: 'mm',
          rainMm: 'mm',
          windSpeedKmh: 'km/h',
          windGustsKmh: 'km/h',
          past1hPrecipitationMm: 'mm',
          past3hPrecipitationMm: 'mm',
          past6hPrecipitationMm: 'mm',
          past24hPrecipitationMm: 'mm',
          forecast3hPrecipitationMm: 'mm',
          forecast6hPrecipitationMm: 'mm',
          forecast24hPrecipitationMm: 'mm',
          maxForecastWindKmh: 'km/h',
          maxForecastGustKmh: 'km/h',
        },
        freshness: weather.freshness,
        relevanceToSos: !weatherAvailable
          ? 'UNAVAILABLE'
          : weatherRelevant
            ? 'SUPPORTING'
            : 'CONTEXTUAL',
        availabilityStatus: weatherAvailable ? 'AVAILABLE' : 'UNAVAILABLE',
        limitations: [...weather.limitations],
        synthetic: false,
        sosReportId,
        ...workRef,
      },
      {
        evidenceId: `sos-${sosReportId}-open-meteo-flood`,
        provider: flood.provider,
        sourceClass: flood.sourceClass,
        sourceUrl: flood.sourceUrl,
        hazardType: 'HYDROLOGICAL_RIVER_DISCHARGE',
        observationTime: flood.observationTime,
        retrievalTime,
        geographicScope: flood.geographicScope
          ? { ...flood.geographicScope }
          : null,
        normalizedFacts: flood.normalizedFacts
          ? { ...flood.normalizedFacts }
          : null,
        units: {
          latestDischargeM3s: 'm³/s',
          previousDischargeM3s: 'm³/s',
          forecastPeakDischargeM3s: 'm³/s',
          ensembleMeanM3s: 'm³/s',
          ensembleMaxM3s: 'm³/s',
          ensembleMinM3s: 'm³/s',
        },
        freshness: flood.freshness,
        relevanceToSos:
          flood.status === 'UNAVAILABLE' ? 'UNAVAILABLE' : 'CONTEXTUAL',
        availabilityStatus:
          flood.status === 'AVAILABLE' ? 'AVAILABLE' : 'UNAVAILABLE',
        limitations: [...flood.limitations],
        synthetic: false,
        sosReportId,
        ...workRef,
      },
      {
        evidenceId: `sos-${sosReportId}-gdacs`,
        provider: gdacs.provider,
        sourceClass: gdacs.sourceClass,
        sourceUrl: gdacs.sourceUrl,
        hazardType: 'REGIONAL_DISASTER_ALERT',
        observationTime: gdacs.observationTime,
        retrievalTime,
        geographicScope: gdacs.geographicScope
          ? { ...gdacs.geographicScope }
          : null,
        normalizedFacts: gdacs.normalizedFacts
          ? { ...gdacs.normalizedFacts }
          : null,
        units: { distanceKm: 'km' },
        freshness: gdacs.freshness,
        relevanceToSos:
          gdacs.matchStatus === 'UNAVAILABLE' ||
          gdacs.matchStatus === 'INSUFFICIENT_GEOGRAPHIC_INFO'
            ? 'UNAVAILABLE'
            : gdacs.matchStatus === 'NO_MATCHING_ALERT'
              ? 'NO_MATCH'
              : 'SUPPORTING',
        availabilityStatus:
          gdacs.status === 'UNAVAILABLE'
            ? 'UNAVAILABLE'
            : gdacs.matchStatus === 'NO_MATCHING_ALERT'
              ? 'NO_MATCH'
              : 'AVAILABLE',
        limitations: [...gdacs.limitations],
        synthetic: false,
        sosReportId,
        ...workRef,
      },
      {
        evidenceId: `sos-${sosReportId}-usgs-seismic`,
        provider: seismic.provider,
        sourceClass: seismic.sourceClass,
        sourceUrl: seismic.sourceUrl,
        hazardType: 'SEISMIC',
        observationTime: seismic.observationTime,
        retrievalTime,
        geographicScope: seismic.geographicScope
          ? { ...seismic.geographicScope }
          : null,
        normalizedFacts: seismic.normalizedFacts
          ? { ...seismic.normalizedFacts }
          : null,
        units: {
          magnitude: 'Mw/ML',
          distanceKm: 'km',
          depthKm: 'km',
          hoursBeforeReport: 'h',
        },
        freshness: seismic.freshness,
        relevanceToSos:
          seismic.status === 'UNAVAILABLE'
            ? 'UNAVAILABLE'
            : (seismic.normalizedFacts?.eventCount ?? 0) === 0
              ? 'NO_MATCH'
              : seismic.normalizedFacts?.events.some(
                    (e) => e.correlationTier === 'STRONG_CORRELATION',
                  )
                ? 'SUPPORTING'
                : seismic.normalizedFacts?.events.some(
                      (e) => e.correlationTier === 'POTENTIALLY_RELEVANT',
                    )
                  ? 'CONTEXTUAL'
                  : 'BACKGROUND',
        availabilityStatus:
          seismic.status === 'UNAVAILABLE'
            ? 'UNAVAILABLE'
            : (seismic.normalizedFacts?.eventCount ?? 0) === 0
              ? 'NO_MATCH'
              : 'AVAILABLE',
        limitations: [...seismic.limitations],
        synthetic: false,
        sosReportId,
        ...workRef,
      },
    ];

    if (syntheticSensors) {
      items.push({
        evidenceId: `sos-${sosReportId}-synthetic-qc-sensors`,
        provider: syntheticSensors.provider,
        sourceClass: syntheticSensors.sourceClass,
        sourceUrl: syntheticSensors.sourceUrl,
        hazardType: 'SYNTHETIC_QC_FLOOD_SENSOR',
        observationTime: syntheticSensors.observationTime,
        retrievalTime,
        geographicScope: syntheticSensors.geographicScope
          ? { ...syntheticSensors.geographicScope }
          : null,
        normalizedFacts: syntheticSensors.normalizedFacts
          ? { ...syntheticSensors.normalizedFacts }
          : null,
        units: {
          waterLevelMeters: 'm',
          rainGaugeMmHr: 'mm/h',
          distanceKm: 'km',
          illustrativeThresholdMeters: 'm',
        },
        freshness: syntheticSensors.freshness,
        relevanceToSos: 'BACKGROUND',
        availabilityStatus: 'AVAILABLE',
        limitations: [...syntheticSensors.limitations],
        synthetic: true,
        sosReportId,
        ...workRef,
      });
    }

    return items;
  }

  private unavailableWeather(
    sourceUrl: string,
    retrievalTime: string,
    geographicScope: ExternalWeatherEvidence['geographicScope'],
    reason: string,
  ): ExternalWeatherEvidence {
    return {
      status: 'UNAVAILABLE',
      provider: 'Open-Meteo',
      sourceClass: 'WEATHER_MODEL',
      synthetic: false,
      cached: false,
      sourceUrl,
      observationTime: null,
      retrievalTime,
      geographicScope,
      normalizedFacts: null,
      freshness: 'UNKNOWN',
      limitations: [reason],
    };
  }

  private unavailableFlood(
    sourceUrl: string,
    retrievalTime: string,
    geographicScope: ExternalFloodEvidence['geographicScope'],
    reason: string,
  ): ExternalFloodEvidence {
    return {
      status: 'UNAVAILABLE',
      provider: 'Open-Meteo Flood / GloFAS',
      sourceClass: 'WEATHER_MODEL',
      synthetic: false,
      sourceUrl,
      observationTime: null,
      retrievalTime,
      geographicScope,
      normalizedFacts: null,
      freshness: 'UNKNOWN',
      limitations: [reason, GLOFAS_LIMITATION],
    };
  }

  private unavailableSeismic(
    sourceUrl: string,
    retrievalTime: string,
    geographicScope: ExternalSeismicEvidence['geographicScope'],
    reason: string,
  ): ExternalSeismicEvidence {
    return {
      status: 'UNAVAILABLE',
      provider: 'USGS Earthquake Hazards Program',
      sourceClass: 'INTERNATIONAL_AUTH',
      synthetic: false,
      sourceUrl,
      observationTime: null,
      retrievalTime,
      geographicScope,
      normalizedFacts: null,
      freshness: 'UNKNOWN',
      limitations: [reason, USGS_LIMITATION],
    };
  }
}
