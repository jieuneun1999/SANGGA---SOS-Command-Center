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
      leaseToken: 'lease-101',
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
      sourceClass: 'WEATHER_MODEL',
      synthetic: false,
      cached: false,
      sourceUrl: 'https://api.open-meteo.com/v1/forecast',
      observationTime: '2026-12-02T06:15',
      retrievalTime: '2026-12-02T06:20:05.000Z',
      geographicScope: {
        latitude: 14.676,
        longitude: 121.0437,
        timezone: 'UTC',
      },
      normalizedFacts: {
        temperatureC: 27,
        precipitationMm: 12.4,
        rainMm: 12.4,
        weatherCode: 65,
        weatherDescription: 'Heavy rain',
        windSpeedKmh: 28,
        windGustsKmh: 42,
        past1hPrecipitationMm: 14.2,
        past3hPrecipitationMm: 28.0,
        past6hPrecipitationMm: 35.0,
        past24hPrecipitationMm: 45.0,
        forecast3hPrecipitationMm: 18.0,
        forecast6hPrecipitationMm: 24.0,
        forecast24hPrecipitationMm: 30.0,
        maxForecastWindKmh: 34,
        maxForecastGustKmh: 50,
      },
      freshness: 'CURRENT',
      limitations: [],
    },
    flood: {
      status: 'AVAILABLE',
      provider: 'Open-Meteo Flood / GloFAS',
      sourceClass: 'WEATHER_MODEL',
      synthetic: false,
      sourceUrl: 'https://flood-api.open-meteo.com/v1/flood',
      observationTime: '2026-12-02T00:00:00.000Z',
      retrievalTime: '2026-12-02T06:20:05.000Z',
      geographicScope: {
        latitude: 14.676,
        longitude: 121.0437,
        pastDays: 7,
        forecastDays: 7,
      },
      normalizedFacts: {
        latestDischargeM3s: 12.0,
        previousDischargeM3s: 11.5,
        forecastPeakDischargeM3s: 12.8,
        ensembleMeanM3s: 11.9,
        ensembleMaxM3s: 15.0,
        ensembleMinM3s: 9.0,
        trend: 'STABLE',
        units: 'm³/s',
        modelResolution: 'GloFAS v4 (~5 km / 0.05°)',
        latestDate: '2026-12-02',
        forecastPeakDate: '2026-12-03',
      },
      freshness: 'CURRENT',
      limitations: [
        'GloFAS provides regional modeled river discharge (m³/s), not street-level flood depth, QC sensor measurements, or road passability.',
      ],
    },
    gdacs: {
      status: 'AVAILABLE',
      matchStatus: 'NO_MATCHING_ALERT',
      provider: 'GDACS',
      sourceClass: 'INTERNATIONAL_AUTH',
      synthetic: false,
      sourceUrl: 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH',
      observationTime: '2026-12-02T06:20:05.000Z',
      retrievalTime: '2026-12-02T06:20:05.000Z',
      geographicScope: {
        latitude: 14.676,
        longitude: 121.0437,
        country: 'Philippines',
        eventTypes: ['FL', 'TC', 'EQ'],
      },
      normalizedFacts: {
        alertCount: 0,
        alerts: [],
      },
      freshness: 'CURRENT',
      limitations: [
        'GDACS provides regional disaster alerts and does not prove household-level impact; absence of a matching GDACS alert never downgrades local SOS urgency.',
      ],
    },
    seismic: {
      status: 'AVAILABLE',
      provider: 'USGS Earthquake Hazards Program',
      sourceClass: 'INTERNATIONAL_AUTH',
      synthetic: false,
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
    syntheticSensors: null,
    evidenceItems: [],
    limitations: [],
    ...overrides,
  };
}

describe('DeterministicVerificationService', () => {
  const service = new DeterministicVerificationService();
  const now = new Date('2026-12-02T06:21:00.000Z');

  it('never auto-verifies and produces v2 separated urgency, credibility, abuse-risk, and STRONG evidenceQuality', () => {
    const result = service.evaluate(makeContext(), makeExternal(), now);

    expect(DETERMINISTIC_RULE_VERSION).toBe('sangga-verify-v2.0.0');
    expect(result.ruleVersion).toBe('sangga-verify-v2.0.0');
    expect(result.autoVerified).toBe(false);
    expect(result.verificationState).toBe('CORROBORATED');
    expect(result.priorityIndicator).toBe('HIGH');
    expect(result.urgencyLevel).toBe('HIGH');
    expect(result.credibilityLevel).toBe('HIGH');
    expect(result.abuseRiskLevel).toBe('LOW');
    expect(result.evidenceQuality).toBe('STRONG');
    expect(result.inferredHazardSubtype).toBe('FLOOD');
    expect(result.subtypeConfidence).toBe('EXPLICIT');
    expect(result.supportingReasons.some((r) => r.includes('Open-Meteo'))).toBe(
      true,
    );
  });

  it('infers advisory hazard subtypes cleanly across English and Taglish without mutating report.emergencyType', () => {
    const cases: Array<{
      emergencyType: string;
      description: string;
      expectedSubtype: string;
      expectedConfidence: 'EXPLICIT' | 'INFERRED' | 'UNCERTAIN';
    }> = [
      {
        emergencyType: 'FLOOD',
        description: 'Malakas na lindol dito, gumagalaw ang pader!',
        expectedSubtype: 'EARTHQUAKE',
        expectedConfidence: 'INFERRED',
      },
      {
        emergencyType: 'OTHER',
        description: 'May banggaan ng dalawang sasakyan sa Commonwealth.',
        expectedSubtype: 'TRAFFIC',
        expectedConfidence: 'INFERRED',
      },
      {
        emergencyType: 'OTHER',
        description: 'Brownout at naputol na linya ng kuryente sa kanto.',
        expectedSubtype: 'UTILITY_OUTAGE',
        expectedConfidence: 'INFERRED',
      },
      {
        emergencyType: 'OTHER',
        description: 'May holdap sa tapat ng tindahan, need police now.',
        expectedSubtype: 'POLICE_CRIME',
        expectedConfidence: 'INFERRED',
      },
      {
        emergencyType: 'TRAPPED',
        description: 'Rising water sa ground floor, mataas na ang baha.',
        expectedSubtype: 'FLOOD',
        expectedConfidence: 'INFERRED',
      },
      {
        emergencyType: 'MEDICAL',
        description: 'Chest pain.',
        expectedSubtype: 'MEDICAL',
        expectedConfidence: 'EXPLICIT',
      },
      {
        emergencyType: 'FIRE',
        description: 'Nasusunog ang garahe.',
        expectedSubtype: 'FIRE',
        expectedConfidence: 'EXPLICIT',
      },
      {
        emergencyType: 'TRAPPED',
        description: 'Locked inside stairwell after debris fell.',
        expectedSubtype: 'TRAPPED_RESCUE',
        expectedConfidence: 'EXPLICIT',
      },
    ];

    for (const c of cases) {
      const ctx = makeContext({
        emergencyType: c.emergencyType,
        description: c.description,
      });
      const res = service.evaluate(ctx, null, now);
      expect(res.inferredHazardSubtype).toBe(c.expectedSubtype);
      expect(res.subtypeConfidence).toBe(c.expectedConfidence);
      expect(ctx.report.emergencyType).toBe(c.emergencyType);
    }
  });

  it('escalates English and Filipino/Taglish life-safety urgency to CRITICAL/HIGH without downgrading when external APIs fail', () => {
    const taglishCritical = [
      { emergencyType: 'FLOOD', description: 'Tumataas ang baha sa bubong, lubog na kami, may sanggol at buntis!' },
      { emergencyType: 'TRAPPED', description: 'Nakulong kami, hindi makalabas!' },
      { emergencyType: 'MEDICAL', description: 'Walang malay at nahihirapang huminga, malakas na dugo.' },
      { emergencyType: 'FIRE', description: 'May sunog at makapal na usok sa 2nd floor.' },
      { emergencyType: 'MEDICAL', description: 'Patient has chest pain and is not breathing, unconscious.' },
    ];

    for (const item of taglishCritical) {
      const res = service.evaluate(makeContext(item), null, now);
      expect(res.priorityIndicator).toBe('CRITICAL');
      expect(res.urgencyLevel).toBe('CRITICAL');
    }

    const multiPerson = service.evaluate(
      makeContext({
        emergencyType: 'FLOOD',
        peopleCount: 3,
        description: 'Tatlong tao ang nangangailangan ng saklolo sa baha.',
      }),
      null,
      now,
    );
    expect(multiPerson.priorityIndicator).toBe('HIGH');
  });

  it('filters spatial nearbyReports: excludes self, deduplicates retries (<=15m & <=60s), and rejects incompatible categories', () => {
    const ctx = makeContext(
      {
        sosReportId: 101,
        emergencyType: 'FLOOD',
        reportedAt: '2026-12-02T06:18:00.000Z',
      },
      {
        nearbyReportCount: 6,
        nearbyReports: [
          // Self excluded
          {
            sosReportId: 101,
            sosReference: 'SOS-101',
            emergencyType: 'FLOOD',
            statusCode: 'RECEIVED',
            reportedAt: '2026-12-02T06:18:00.000Z',
            distanceMeters: 0,
          },
          // Retry of self (<= 15m and <= 60s) -> deduplicated
          {
            sosReportId: 102,
            sosReference: 'SOS-102',
            emergencyType: 'FLOOD',
            statusCode: 'RECEIVED',
            reportedAt: '2026-12-02T06:18:30.000Z',
            distanceMeters: 10,
          },
          // Compatible FLOOD report at 120m
          {
            sosReportId: 103,
            sosReference: 'SOS-103',
            emergencyType: 'FLOOD',
            statusCode: 'RECEIVED',
            reportedAt: '2026-12-02T06:15:00.000Z',
            distanceMeters: 120,
          },
          // Pairwise duplicate of #103 (within 15m & 60s) -> deduplicated
          {
            sosReportId: 104,
            sosReference: 'SOS-104',
            emergencyType: 'FLOOD',
            statusCode: 'RECEIVED',
            reportedAt: '2026-12-02T06:15:40.000Z',
            distanceMeters: 128,
          },
          // Unrelated MEDICAL report -> ignored, NOT corroborating FLOOD!
          {
            sosReportId: 105,
            sosReference: 'SOS-105',
            emergencyType: 'MEDICAL',
            statusCode: 'RECEIVED',
            reportedAt: '2026-12-02T06:10:00.000Z',
            distanceMeters: 200,
          },
        ],
      },
    );

    const res = service.evaluate(ctx, null, now);
    expect(res.corroborationDetail?.compatibleNearbyReports).toBe(1);
    expect(res.corroborationDetail?.deduplicatedReports).toBe(2);
    expect(res.corroborationDetail?.ignoredUnrelatedReports).toBe(1);
    expect(res.corroborationDetail?.independenceNote).toContain(
      'independent physical devices',
    );
    expect(res.limitations.some((l) => l.includes('independent physical devices'))).toBe(
      true,
    );

    // If ONLY an unrelated MEDICAL report is near a FLOOD report (even with non-severe external feeds), it must NOT corroborate
    const clearExternal = makeExternal({
      weather: {
        ...makeExternal().weather,
        normalizedFacts: {
          ...makeExternal().weather.normalizedFacts!,
          precipitationMm: 0,
          rainMm: 0,
          weatherCode: 0,
          weatherDescription: 'Clear',
          past1hPrecipitationMm: 0,
          past3hPrecipitationMm: 0,
          past6hPrecipitationMm: 0,
          forecast3hPrecipitationMm: 0,
        },
      },
    });
    const onlyUnrelated = service.evaluate(
      makeContext(
        { emergencyType: 'FLOOD' },
        {
          nearbyReportCount: 1,
          nearbyReports: [
            {
              sosReportId: 205,
              sosReference: 'SOS-205',
              emergencyType: 'MEDICAL',
              statusCode: 'RECEIVED',
              reportedAt: '2026-12-02T06:10:00.000Z',
              distanceMeters: 150,
            },
          ],
        },
      ),
      clearExternal,
      now,
    );
    expect(onlyUnrelated.corroborationDetail?.compatibleNearbyReports).toBe(0);
    expect(onlyUnrelated.corroborationDetail?.ignoredUnrelatedReports).toBe(1);
    expect(onlyUnrelated.verificationState).toBe('NEEDS_REVIEW');
  });

  it('does NOT trigger heavy rain on WMO code 61 (Slight rain) alone, while hourly heavy precip and GDACS/GloFAS integrate accurately', () => {
    const slightRainExternal = makeExternal({
      weather: {
        ...makeExternal().weather,
        normalizedFacts: {
          temperatureC: 27,
          precipitationMm: 0.4,
          rainMm: 0.4,
          weatherCode: 61,
          weatherDescription: 'Slight rain',
          windSpeedKmh: 12,
          windGustsKmh: 20,
          past1hPrecipitationMm: 1.2,
          past3hPrecipitationMm: 3.0,
          past6hPrecipitationMm: 4.5,
          past24hPrecipitationMm: 8.0,
          forecast3hPrecipitationMm: 2.0,
          forecast6hPrecipitationMm: 4.0,
          forecast24hPrecipitationMm: 8.0,
          maxForecastWindKmh: 15,
          maxForecastGustKmh: 24,
        },
      },
    });

    const slightResult = service.evaluate(
      makeContext({ emergencyType: 'FLOOD' }),
      slightRainExternal,
      now,
    );
    expect(slightResult.verificationState).toBe('NEEDS_REVIEW');
    expect(slightResult.priorityIndicator).toBe('MEDIUM');
    expect(
      slightResult.ruleResults.find((r) => r.ruleId === 'EXTERNAL_EVIDENCE_ALIGNMENT')
        ?.outcome,
    ).toBe('INDETERMINATE');

    // Now test hourly past1h >= 7.5 + GloFAS RISING (>= 20 m3/s) + GDACS MATCH_FOUND
    const floodSignalExternal = makeExternal({
      weather: {
        ...makeExternal().weather,
        normalizedFacts: {
          ...slightRainExternal.weather.normalizedFacts!,
          past1hPrecipitationMm: 9.5,
        },
      },
      flood: {
        ...makeExternal().flood,
        normalizedFacts: {
          ...makeExternal().flood.normalizedFacts!,
          latestDischargeM3s: 25.0,
          forecastPeakDischargeM3s: 36.0,
          trend: 'RISING',
        },
      },
      gdacs: {
        ...makeExternal().gdacs,
        matchStatus: 'MATCH_FOUND',
        normalizedFacts: {
          alertCount: 1,
          alerts: [
            {
              eventId: 'FL-1001',
              eventType: 'FL',
              eventName: 'Luzon Flood Alert',
              alertLevel: 'Orange',
              fromDate: '2026-12-01T00:00:00Z',
              toDate: '2026-12-03T00:00:00Z',
              dateModified: '2026-12-02T05:00:00Z',
              country: 'Philippines',
              distanceKm: 25,
              severityText: 'Moderate',
              reportUrl: null,
            },
          ],
        },
      },
    });

    const corroborated = service.evaluate(
      makeContext({ emergencyType: 'FLOOD' }),
      floodSignalExternal,
      now,
    );
    expect(corroborated.verificationState).toBe('CORROBORATED');
    expect(corroborated.priorityIndicator).toBe('HIGH');
    expect(
      corroborated.ruleResults.find((r) => r.ruleId === 'GLOFAS_RIVER_DISCHARGE')
        ?.outcome,
    ).toBe('WARN');
    expect(
      corroborated.ruleResults.find((r) => r.ruleId === 'GDACS_DISASTER_ALERT')
        ?.outcome,
    ).toBe('PASS');
    expect(
      corroborated.limitations.some((l) =>
        l.includes('rainfall alone does not confirm street-level flooding'),
      ),
    ).toBe(true);
    expect(
      corroborated.limitations.some((l) =>
        l.includes('GloFAS provides regional modeled river discharge'),
      ),
    ).toBe(true);
  });

  it('never lets syntheticSensors corroborate or inflate credibility, urgency, or evidenceQuality', () => {
    const baseExternal = makeExternal({
      weather: {
        ...makeExternal().weather,
        normalizedFacts: {
          temperatureC: 29,
          precipitationMm: 0,
          rainMm: 0,
          weatherCode: 0,
          weatherDescription: 'Clear',
          windSpeedKmh: 8,
          windGustsKmh: 12,
          past1hPrecipitationMm: 0,
          past3hPrecipitationMm: 0,
          past6hPrecipitationMm: 0,
          past24hPrecipitationMm: 0,
          forecast3hPrecipitationMm: 0,
          forecast6hPrecipitationMm: 0,
          forecast24hPrecipitationMm: 0,
          maxForecastWindKmh: 10,
          maxForecastGustKmh: 15,
        },
      },
    });

    const withSyntheticExternal = makeExternal({
      ...baseExternal,
      syntheticSensors: {
        status: 'AVAILABLE',
        enabled: true,
        provider: 'SANGGA Academic Simulated QC Sensor Feed',
        sourceClass: 'LOCAL_SENSOR',
        synthetic: true,
        sourceUrl: 'urn:sangga:synthetic:qc-flood-sensors:v1',
        observationTime: '2026-12-02T06:20:05.000Z',
        retrievalTime: '2026-12-02T06:20:05.000Z',
        geographicScope: {
          latitude: 14.676,
          longitude: 121.0437,
          mode: 'ACADEMIC_SIMULATION',
        },
        normalizedFacts: {
          readingCount: 1,
          readings: [
            {
              sensorId: 'SYN-QC-TULLAHAN-01',
              locationLabel: 'Tullahan River Bridge',
              barangayName: 'Gulod',
              latitude: 14.7066,
              longitude: 121.0365,
              distanceKm: 3.5,
              observationTime: '2026-12-02T06:20:05.000Z',
              waterLevelMeters: 3.5,
              rainGaugeMmHr: 45,
              unit: 'm',
              sensorStatus: 'ALERT_DEMO',
              illustrativeThresholdMeters: 1.8,
              illustrativeThresholdLabel:
                'Illustrative academic prototype threshold (NOT an official QCDRRMO or iRISE-UP threshold)',
              sourceClass: 'LOCAL_SENSOR',
              synthetic: true,
            },
          ],
        },
        freshness: 'SYNTHETIC_FIXTURE',
        limitations: ['Synthetic demo only'],
      },
    });

    const ctx = makeContext({ emergencyType: 'FLOOD' });
    const withoutSyn = service.evaluate(ctx, baseExternal, now);
    const withSyn = service.evaluate(ctx, withSyntheticExternal, now);

    expect(withSyn.verificationState).toBe(withoutSyn.verificationState);
    expect(withSyn.priorityIndicator).toBe(withoutSyn.priorityIndicator);
    expect(withSyn.urgencyLevel).toBe(withoutSyn.urgencyLevel);
    expect(withSyn.credibilityLevel).toBe(withoutSyn.credibilityLevel);
    expect(withSyn.evidenceQuality).toBe(withoutSyn.evidenceQuality);
    expect(
      withSyn.ruleResults.find((r) => r.ruleId === 'SYNTHETIC_DEMO_SENSOR')
        ?.outcome,
    ).toBe('INDETERMINATE');
  });

  it('corroborates TRAPPED/EARTHQUAKE only on STRONG_CORRELATION or POTENTIALLY_RELEVANT+mention, never escalating on BACKGROUND_HISTORY', () => {
    const strongQuakeExternal = makeExternal({
      seismic: {
        ...makeExternal().seismic,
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
              hoursBeforeReport: 0.07,
              correlationTier: 'STRONG_CORRELATION',
            },
          ],
        },
      },
    });

    const strongResult = service.evaluate(
      makeContext(
        {
          emergencyType: 'TRAPPED',
          peopleCount: 7,
          description: 'Building wall collapsed, people trapped inside.',
        },
        {
          nearbyReportCount: 2,
          nearbyReports: [
            {
              sosReportId: 201,
              sosReference: 'SOS-201',
              emergencyType: 'TRAPPED',
              statusCode: 'RECEIVED',
              reportedAt: '2026-12-02T06:16:00.000Z',
              distanceMeters: 80,
            },
            {
              sosReportId: 202,
              sosReference: 'SOS-202',
              emergencyType: 'MEDICAL',
              statusCode: 'RECEIVED',
              reportedAt: '2026-12-02T06:17:00.000Z',
              distanceMeters: 95,
            },
          ],
        },
      ),
      strongQuakeExternal,
      now,
    );
    expect(strongResult.priorityIndicator).toBe('CRITICAL');
    expect(strongResult.verificationState).toBe('CORROBORATED');
    expect(strongResult.autoVerified).toBe(false);

    // Days-old BACKGROUND_HISTORY quake MUST NOT corroborate or escalate TRAPPED
    const backgroundQuakeExternal = makeExternal({
      seismic: {
        ...makeExternal().seismic,
        normalizedFacts: {
          eventCount: 1,
          maxMagnitude: 4.9,
          events: [
            {
              eventId: 'us7000old',
              magnitude: 4.9,
              place: '45 km N of Quezon City',
              time: '2026-11-28T06:00:00.000Z',
              distanceKm: 45,
              depthKm: 12,
              hoursBeforeReport: 96.3,
              correlationTier: 'BACKGROUND_HISTORY',
            },
          ],
        },
      },
    });

    const trappedNonCriticalText = service.evaluate(
      makeContext({
        emergencyType: 'TRAPPED',
        peopleCount: 1,
        description: 'Stuck in stalled elevator on 3rd floor.',
      }),
      backgroundQuakeExternal,
      now,
    );
    expect(trappedNonCriticalText.priorityIndicator).toBe('HIGH');
    expect(trappedNonCriticalText.verificationState).toBe('NEEDS_REVIEW');
    expect(
      trappedNonCriticalText.ruleResults.find(
        (r) => r.ruleId === 'EXTERNAL_EVIDENCE_ALIGNMENT',
      )?.detail,
    ).toContain('BACKGROUND_HISTORY');

    // POTENTIALLY_RELEVANT + citizen earthquake mention -> corroborates
    const relevantQuakeExternal = makeExternal({
      seismic: {
        ...makeExternal().seismic,
        normalizedFacts: {
          eventCount: 1,
          maxMagnitude: 3.8,
          events: [
            {
              eventId: 'us7000rel',
              magnitude: 3.8,
              place: '75 km E of Quezon City',
              time: '2026-12-01T14:00:00.000Z',
              distanceKm: 75,
              depthKm: 15,
              hoursBeforeReport: 16.3,
              correlationTier: 'POTENTIALLY_RELEVANT',
            },
          ],
        },
      },
    });
    const eqMentioned = service.evaluate(
      makeContext({
        emergencyType: 'FLOOD',
        description: 'May lindol kanina kaya nabitak ang pader.',
      }),
      relevantQuakeExternal,
      now,
    );
    expect(eqMentioned.inferredHazardSubtype).toBe('EARTHQUAKE');
    expect(eqMentioned.verificationState).toBe('CORROBORATED');
  });

  it('discloses unseeded barangay boundary polygons as partial evidence and keeps missing GPS / offline SMS non-abusive', () => {
    const noBoundaryResult = service.evaluate(
      makeContext(
        {},
        {
          barangayResolution: {
            matchStatus: 'NO_BOUNDARY_DATA',
            barangayId: null,
            barangayDisplayName: null,
            districtNo: null,
          },
        },
      ),
      null,
      now,
    );
    expect(noBoundaryResult.verificationState).toBe('PARTIAL_EVIDENCE');
    expect(noBoundaryResult.evidenceQuality).toBe('LIMITED');
    expect(
      noBoundaryResult.ruleResults.find((r) => r.ruleId === 'QC_JURISDICTION')
        ?.outcome,
    ).toBe('INDETERMINATE');
    expect(
      noBoundaryResult.limitations.some((l) =>
        l.includes('BARANGAY_BOUNDARIES'),
      ),
    ).toBe(true);

    // Offline SMS + missing GPS -> LOW abuse risk (not malicious!)
    const offlineMissingGps = service.evaluate(
      makeContext({
        latitude: null,
        longitude: null,
        gpsAccuracyMeters: null,
        reportedAt: '2026-12-02T01:00:00.000Z',
        receivedAt: '2026-12-02T06:19:00.000Z',
        connectivityCode: 'OFFLINE',
        transportCode: 'SMS',
        description: null,
      }),
      null,
      now,
    );
    expect(offlineMissingGps.abuseRiskLevel).toBe('LOW');
    expect(offlineMissingGps.verificationState).toBe('PARTIAL_EVIDENCE');
    expect(offlineMissingGps.evidenceQuality).toBe('INSUFFICIENT');
    expect(
      offlineMissingGps.ruleResults.find(
        (r) => r.ruleId === 'TIMESTAMP_FRESHNESS',
      )?.outcome,
    ).toBe('PASS');
  });

  it('flags invalid null-island coordinates as LOW_CONFIDENCE, HIGH abuse risk, and INSUFFICIENT evidenceQuality', () => {
    const context = makeContext({
      latitude: 0,
      longitude: 0,
      reportedAt: '2026-12-02T07:00:00.000Z',
    });

    const result = service.evaluate(context, null, now);
    expect(result.verificationState).toBe('LOW_CONFIDENCE');
    expect(result.credibilityLevel).toBe('LOW');
    expect(result.abuseRiskLevel).toBe('HIGH');
    expect(result.evidenceQuality).toBe('INSUFFICIENT');
    expect(result.autoVerified).toBe(false);
  });
});
