import { Inject, Injectable, Optional } from '@nestjs/common';

import { isPlainObject } from './intelligence.contract.js';
import {
  INTELLIGENCE_FETCH,
  type ExternalEvidenceBundle,
  type ExternalSeismicEvidence,
  type ExternalWeatherEvidence,
  type SeismicEventSummary,
} from './intelligence.types.js';

const EXTERNAL_TIMEOUT_MS = 5000;
const USGS_RADIUS_KM = 100;
const USGS_MIN_MAGNITUDE = 3.0;
const USGS_LOOKBACK_DAYS = 7;

function finiteOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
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

export function buildOpenMeteoUrl(latitude: number, longitude: number): string {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: 'temperature_2m,precipitation,rain,weather_code,wind_speed_10m',
    timezone: 'Asia/Manila',
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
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

@Injectable()
export class ExternalEvidenceService {
  private readonly fetchImpl: typeof fetch;

  constructor(
    @Optional()
    @Inject(INTELLIGENCE_FETCH)
    fetchImpl?: typeof fetch,
  ) {
    this.fetchImpl = fetchImpl ?? globalThis.fetch;
  }

  async fetchEvidence(params: {
    sosReportId: number;
    latitude: number | null;
    longitude: number | null;
    now?: Date;
  }): Promise<ExternalEvidenceBundle> {
    const now = params.now ?? new Date();
    const retrievalTime = now.toISOString();

    if (
      params.latitude === null ||
      params.longitude === null ||
      !Number.isFinite(params.latitude) ||
      !Number.isFinite(params.longitude) ||
      params.latitude < -90 ||
      params.latitude > 90 ||
      params.longitude < -180 ||
      params.longitude > 180
    ) {
      const reason = 'Valid latitude/longitude coordinates are unavailable for external lookup.';
      return {
        status: 'UNAVAILABLE',
        sosReportId: params.sosReportId,
        retrievalTime,
        weather: {
          status: 'UNAVAILABLE',
          provider: 'Open-Meteo',
          sourceUrl: 'https://api.open-meteo.com/v1/forecast',
          observationTime: null,
          retrievalTime,
          geographicScope: null,
          normalizedFacts: null,
          freshness: 'UNKNOWN',
          limitations: [reason],
        },
        seismic: {
          status: 'UNAVAILABLE',
          provider: 'USGS Earthquake Hazards Program',
          sourceUrl: 'https://earthquake.usgs.gov/fdsnws/event/1/query',
          observationTime: null,
          retrievalTime,
          geographicScope: null,
          normalizedFacts: null,
          freshness: 'UNKNOWN',
          limitations: [reason],
        },
        limitations: [reason],
      };
    }

    const startTimeIso = new Date(
      now.getTime() - USGS_LOOKBACK_DAYS * 86_400_000,
    ).toISOString();

    const [weather, seismic] = await Promise.all([
      this.fetchWeather(params.latitude, params.longitude, retrievalTime),
      this.fetchSeismic(
        params.latitude,
        params.longitude,
        startTimeIso,
        retrievalTime,
      ),
    ]);

    const limitations = [...weather.limitations, ...seismic.limitations];
    const status =
      weather.status === 'AVAILABLE' && seismic.status === 'AVAILABLE'
        ? 'AVAILABLE'
        : weather.status === 'AVAILABLE' || seismic.status === 'AVAILABLE'
          ? 'PARTIAL_EVIDENCE'
          : 'UNAVAILABLE';

    return {
      status,
      sosReportId: params.sosReportId,
      retrievalTime,
      weather,
      seismic,
      limitations,
    };
  }

  private async fetchWeather(
    latitude: number,
    longitude: number,
    retrievalTime: string,
  ): Promise<ExternalWeatherEvidence> {
    const sourceUrl = buildOpenMeteoUrl(latitude, longitude);
    const geographicScope = {
      latitude,
      longitude,
      timezone: 'Asia/Manila',
    };

    try {
      const response = await this.fetchImpl(sourceUrl, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS),
      });
      if (!response.ok) {
        return this.unavailableWeather(
          sourceUrl,
          retrievalTime,
          geographicScope,
          `Open-Meteo returned HTTP ${response.status}.`,
        );
      }

      const payload: unknown = await response.json();
      if (!isPlainObject(payload) || !isPlainObject(payload.current)) {
        return this.unavailableWeather(
          sourceUrl,
          retrievalTime,
          geographicScope,
          'Open-Meteo returned an unexpected payload without current weather object.',
        );
      }

      const current = payload.current;
      const observationTime =
        typeof current.time === 'string' && current.time.trim()
          ? current.time.trim()
          : null;

      return {
        status: 'AVAILABLE',
        provider: 'Open-Meteo',
        sourceUrl,
        observationTime,
        retrievalTime,
        geographicScope,
        normalizedFacts: {
          temperatureC: finiteOrNull(current.temperature_2m),
          precipitationMm: finiteOrNull(current.precipitation),
          rainMm: finiteOrNull(current.rain),
          weatherCode: finiteOrNull(current.weather_code),
          windSpeedKmh: finiteOrNull(current.wind_speed_10m),
        },
        freshness: observationTime ? 'CURRENT' : 'UNKNOWN',
        limitations: [],
      };
    } catch (error) {
      return this.unavailableWeather(
        sourceUrl,
        retrievalTime,
        geographicScope,
        `Open-Meteo request failed: ${error instanceof Error ? error.message : 'network error'}.`,
      );
    }
  }

  private async fetchSeismic(
    latitude: number,
    longitude: number,
    startTimeIso: string,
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

    try {
      const response = await this.fetchImpl(sourceUrl, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS),
      });
      if (!response.ok) {
        return this.unavailableSeismic(
          sourceUrl,
          retrievalTime,
          geographicScope,
          `USGS Earthquake API returned HTTP ${response.status}.`,
        );
      }

      const payload: unknown = await response.json();
      if (!isPlainObject(payload) || !Array.isArray(payload.features)) {
        return this.unavailableSeismic(
          sourceUrl,
          retrievalTime,
          geographicScope,
          'USGS Earthquake API returned an unexpected GeoJSON payload.',
        );
      }

      const events: SeismicEventSummary[] = [];
      for (const rawFeature of payload.features.slice(0, 10)) {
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
        });
      }

      const maxMagnitude =
        events.length > 0
          ? Math.max(...events.map((event) => event.magnitude))
          : null;
      const generatedMs = isPlainObject(payload.metadata)
        ? finiteOrNull(payload.metadata.generated)
        : null;
      const observationTime =
        generatedMs !== null
          ? new Date(generatedMs).toISOString()
          : events[0]?.time ?? retrievalTime;

      return {
        status: 'AVAILABLE',
        provider: 'USGS Earthquake Hazards Program',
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
        limitations: [],
      };
    } catch (error) {
      return this.unavailableSeismic(
        sourceUrl,
        retrievalTime,
        geographicScope,
        `USGS Earthquake API request failed: ${error instanceof Error ? error.message : 'network error'}.`,
      );
    }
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
      sourceUrl,
      observationTime: null,
      retrievalTime,
      geographicScope,
      normalizedFacts: null,
      freshness: 'UNKNOWN',
      limitations: [reason],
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
      sourceUrl,
      observationTime: null,
      retrievalTime,
      geographicScope,
      normalizedFacts: null,
      freshness: 'UNKNOWN',
      limitations: [reason],
    };
  }
}
