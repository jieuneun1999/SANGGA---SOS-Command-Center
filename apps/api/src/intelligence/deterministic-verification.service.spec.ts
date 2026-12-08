import { describe, expect, it } from 'vitest';

import {
  DETERMINISTIC_RULE_VERSION,
  DeterministicVerificationService,
} from './deterministic-verification.service.js';
import type {
  ExternalEvidenceBundle,
  IntelligenceWorkContext,
} from './intelligence.types.js';

function makeContext(
  overrides: Partial<IntelligenceWorkContext['report']> = {},
  spatialOverrides: Partial<IntelligenceWorkContext['spatialContext']> = {},
): IntelligenceWorkContext {
  return {
    workItem: {
      workItemId: 10,
      workKey: 'sos-assess:101',
      sosReportId: 101,
      statusCode: 'PROCESSING',
      attemptCount: 1,
      maxAttempts: 5,
      leaseOwner: 'n8n-sangga-worker',
      leaseExpiresAt: '2026-12-02T06:22:00.000Z',
      nextRetryAt: null,
      lastError: null,
      correlationId: 'corr-101',
      completedAt: null,
      createdAt: '2026-12-02T06:20:00.000Z',
      updatedAt: '2026-12-02T06:20:00.000Z',
    },
    report: {
      sosReportId: 101,
      sosReference: 'SOS-101',
      emergencyType: 'FLOOD',
      peopleCount: 3,
      description: 'Knee-deep floodwater entering ground floor.',
      statusCode: 'RECEIVED',
      reportedAt: '2026-12-02T06:18:00.000Z',
      receivedAt: '2026-12-02T06:19:00.000Z',
      gpsAccuracyMeters: 18,
      connectivityCode: 'ONLINE',
      transportCode: 'HTTPS',
      latitude: 14.676,
      longitude: 121.0437,
      barangayId: 12,
      barangayDisplayName: 'Bagong Pag-asa',
      districtNo: 1,
      ...overrides,
    },
    linkedIncident: null,
    spatialContext: {
      queryMode: 'REPORT_COORDINATES_SPATIAL',
      barangayResolution: {
        matchStatus: 'MATCH',
        barangayId: 12,
        barangayDisplayName: 'Bagong Pag-asa',
        districtNo: 1,
      },
      nearbyReportCount: 0,
      nearbyReports: [],
      nearbyIncidents: [],
      suitableTeams: [],
      teamCapabilityFilter: 'WATER_RESCUE',
      teamFilterFallbackUsed: false,
      nearbyHospitals: [],
      suitableEvacuationCenters: [],
      limitations: [],
      ...spatialOverrides,
    },
  };
}

function makeExternal(
  overrides: Partial<ExternalEvidenceBundle> = {},
): ExternalEvidenceBundle {
  return {
    status: 'AVAILABLE',
    sosReportId: 101,
    retrievalTime: '2026-12-02T06:20:05.000Z',
    weather: {
      status: 'AVAILABLE',
      provider: 'Open-Meteo',
      sourceUrl: 'https://api.open-meteo.com/v1/forecast',
      observationTime: '2026-12-02T14:15',
      retrievalTime: '2026-12-02T06:20:05.000Z',
      geographicScope: {
        latitude: 14.676,
        longitude: 121.0437,
        timezone: 'Asia/Manila',
      },
      normalizedFacts: {
        temperatureC: 27,
        precipitationMm: 12.4,
        rainMm: 12.4,
        weatherCode: 65,
        windSpeedKmh: 28,
      },
      freshness: 'CURRENT',
      limitations: [],
    },
    seismic: {
      status: 'AVAILABLE',
      provider: 'USGS Earthquake Hazards Program',
      sourceUrl: 'https://earthquake.usgs.gov/fdsnws/event/1/query',
      observationTime: '2026-12-02T06:20:05.000Z',
      retrievalTime: '2026-12-02T06:20:05.000Z',
      geographicScope: {
        latitude: 14.676,
        longitude: 121.0437,
        maxRadiusKm: 100,
        minMagnitude: 3.0,
        startTime: '2026-11-25T06:20:05.000Z',
      },
      normalizedFacts: {
        eventCount: 0,
        maxMagnitude: null,
        events: [],
      },
      freshness: 'RECENT_7D',
      limitations: [],
    },
    limitations: [],
    ...overrides,
  };
}

describe('DeterministicVerificationService', () => {
  const service = new DeterministicVerificationService();
  const now = new Date('2026-12-02T06:21:00.000Z');

  it('never auto-verifies and produces separated urgency, credibility, and abuse-risk outputs', () => {
    const result = service.evaluate(makeContext(), makeExternal(), now);

    expect(result.ruleVersion).toBe(DETERMINISTIC_RULE_VERSION);
    expect(result.autoVerified).toBe(false);
    expect(result.verificationState).toBe('CORROBORATED');
    expect(result.priorityIndicator).toBe('HIGH');
    expect(result.urgencyLevel).toBe('HIGH');
    expect(result.credibilityLevel).toBe('HIGH');
    expect(result.abuseRiskLevel).toBe('LOW');
    expect(result.supportingReasons.some((r) => r.includes('Open-Meteo'))).toBe(
      true,
    );
  });

  it('escalates TRAPPED reports with MCI headcount and USGS seismic corroboration to CRITICAL', () => {
    const context = makeContext(
      {
        emergencyType: 'TRAPPED',
        peopleCount: 7,
        description: 'Building wall collapsed, people trapped inside.',
      },
      { nearbyReportCount: 2 },
    );
    const external = makeExternal({
      seismic: {
        status: 'AVAILABLE',
        provider: 'USGS Earthquake Hazards Program',
        sourceUrl: 'https://earthquake.usgs.gov/fdsnws/event/1/query',
        observationTime: '2026-12-02T06:15:00.000Z',
        retrievalTime: '2026-12-02T06:20:05.000Z',
        geographicScope: {
          latitude: 14.676,
          longitude: 121.0437,
          maxRadiusKm: 100,
          minMagnitude: 3.0,
          startTime: '2026-11-25T06:20:05.000Z',
        },
        normalizedFacts: {
          eventCount: 1,
          maxMagnitude: 4.8,
          events: [
            {
              eventId: 'us7000abc',
              magnitude: 4.8,
              place: '12 km E of Quezon City',
              time: '2026-12-02T06:14:00.000Z',
              distanceKm: 12.1,
              depthKm: 10,
            },
          ],
        },
        freshness: 'RECENT_7D',
        limitations: [],
      },
    });

    const result = service.evaluate(context, external, now);
    expect(result.priorityIndicator).toBe('CRITICAL');
    expect(result.verificationState).toBe('CORROBORATED');
    expect(result.autoVerified).toBe(false);
    expect(
      result.ruleResults.find((r) => r.ruleId === 'PEOPLE_COUNT')?.outcome,
    ).toBe('WARN');
  });

  it('discloses unseeded barangay boundary polygons as partial evidence without failing QC envelope checks', () => {
    const context = makeContext(
      {},
      {
        barangayResolution: {
          matchStatus: 'NO_BOUNDARY_DATA',
          barangayId: null,
          barangayDisplayName: null,
          districtNo: null,
        },
      },
    );

    const result = service.evaluate(context, null, now);
    expect(result.verificationState).toBe('PARTIAL_EVIDENCE');
    expect(
      result.ruleResults.find((r) => r.ruleId === 'QC_JURISDICTION')?.outcome,
    ).toBe('INDETERMINATE');
    expect(
      result.limitations.some((l) => l.includes('BARANGAY_BOUNDARIES')),
    ).toBe(true);
  });

  it('respects offline/SMS queued report timestamps without flagging abuse risk', () => {
    const context = makeContext({
      reportedAt: '2026-12-02T01:00:00.000Z',
      receivedAt: '2026-12-02T06:19:00.000Z',
      connectivityCode: 'OFFLINE',
      transportCode: 'SMS',
    });

    const result = service.evaluate(context, null, now);
    expect(result.abuseRiskLevel).toBe('LOW');
    expect(
      result.ruleResults.find((r) => r.ruleId === 'TIMESTAMP_FRESHNESS')
        ?.outcome,
    ).toBe('PASS');
  });

  it('flags invalid null-island coordinates as LOW_CONFIDENCE and HIGH abuse risk', () => {
    const context = makeContext({
      latitude: 0,
      longitude: 0,
      reportedAt: '2026-12-02T07:00:00.000Z',
    });

    const result = service.evaluate(context, null, now);
    expect(result.verificationState).toBe('LOW_CONFIDENCE');
    expect(result.credibilityLevel).toBe('LOW');
    expect(result.abuseRiskLevel).toBe('HIGH');
    expect(result.autoVerified).toBe(false);
  });
});
