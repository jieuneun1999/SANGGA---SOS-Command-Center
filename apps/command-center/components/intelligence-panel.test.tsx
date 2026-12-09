import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { normalizeReportIntelligence, type OperationsClient } from "../lib/operations-client";
import type { OperationsAlert } from "../lib/operations-types";
import { applyDirectRunResult, IntelligencePanel } from "./intelligence-panel";

function createMockClient(): OperationsClient {
  return {
    fetchReportIntelligence: vi.fn(async () => {
      throw new Error("not awaited in SSR");
    }),
    retryReportIntelligence: vi.fn(),
    runReportIntelligenceOnce: vi.fn(),
  } as unknown as OperationsClient;
}

const BASE_ALERT: OperationsAlert = {
  id: "7001",
  reference: "SOS-7001",
  emergencyType: "FLOOD",
  peopleCount: 4,
  status: "RECEIVED",
  latitude: 14.676,
  longitude: 121.05,
};

function buildBackendIntelligencePayload(overrides?: {
  syntheticEnabled?: boolean;
  gdacsMatch?: "MATCH_FOUND" | "NO_MATCHING_ALERT";
  processing?: boolean;
}) {
  const syntheticEnabled = overrides?.syntheticEnabled ?? true;
  const gdacsMatch = overrides?.gdacsMatch ?? "MATCH_FOUND";
  const processing = overrides?.processing ?? false;

  return normalizeReportIntelligence({
    sosReportId: 7001,
    sosReference: "SOS-7001",
    sosStatus: "RECEIVED",
    status: processing ? "PROCESSING" : "AVAILABLE",
    workItem: {
      workItemId: 801,
      workKey: "sos-assess:7001",
      sosReportId: 7001,
      statusCode: processing ? "PROCESSING" : "COMPLETED",
      attemptCount: 1,
      maxAttempts: 3,
      leaseToken: processing ? "lease-tok-1" : null,
      leaseOwner: processing ? "n8n-worker" : null,
      leaseExpiresAt: processing ? "2026-09-21T10:05:00.000Z" : null,
      nextRetryAt: null,
      lastError: null,
      correlationId: "corr-7001",
      completedAt: processing ? null : "2026-09-21T10:01:00.000Z",
      createdAt: "2026-09-21T10:00:00.000Z",
      updatedAt: "2026-09-21T10:01:00.000Z",
    },
    assessment: processing
      ? null
      : {
          assessmentId: 901,
          workItemId: 801,
          sosReportId: 7001,
          assessmentStatus: "AVAILABLE",
          ruleVersion: "sangga-verify-v2.0.0",
          verification: {
            ruleVersion: "sangga-verify-v2.0.0",
            assessedAt: "2026-09-21T10:01:00.000Z",
            verificationState: "CORROBORATED",
            priorityIndicator: "HIGH",
            urgencyLevel: "HIGH",
            credibilityLevel: "HIGH",
            abuseRiskLevel: "LOW",
            evidenceQuality: "STRONG",
            inferredHazardSubtype: "FLOOD",
            subtypeConfidence: "EXPLICIT",
            corroborationDetail: {
              compatibleNearbyReports: 1,
              ignoredUnrelatedReports: 0,
              deduplicatedReports: 0,
              independenceNote: "Proximity does not prove distinct callers.",
            },
            ruleResults: [
              {
                ruleId: "GLOFAS_RIVER_DISCHARGE",
                label: "GloFAS regional river discharge context",
                outcome: "WARN",
                detail: "GloFAS modeled regional river discharge is rising.",
              },
            ],
            supportingReasons: ["Open-Meteo precipitation aligns with flood report."],
            missingEvidence: [],
            limitations: ["Advisory only."],
            autoVerified: false,
          },
          externalEvidence: {
            status: "AVAILABLE",
            sosReportId: 7001,
            retrievalTime: "2026-09-21T10:00:30.000Z",
            weather: {
              status: "AVAILABLE",
              provider: "Open-Meteo",
              sourceClass: "WEATHER_MODEL",
              synthetic: false,
              cached: true,
              sourceUrl: "https://api.open-meteo.com/v1/forecast",
              observationTime: "2026-09-21T10:00:00.000Z",
              retrievalTime: "2026-09-21T10:00:30.000Z",
              freshness: "CACHED",
              normalizedFacts: {
                temperatureC: 27.4,
                precipitationMm: 12.4,
                rainMm: 12.4,
                weatherCode: 65,
                weatherDescription: "Heavy rain",
                windSpeedKmh: 24,
                windGustsKmh: 38,
                past1hPrecipitationMm: 14.2,
                past3hPrecipitationMm: 28.6,
                past6hPrecipitationMm: 35.0,
                past24hPrecipitationMm: 62.4,
                forecast3hPrecipitationMm: 18.0,
                forecast6hPrecipitationMm: 26.5,
                forecast24hPrecipitationMm: 45.0,
                maxForecastWindKmh: 28,
                maxForecastGustKmh: 44,
              },
              limitations: ["Open-Meteo provides modeled grid weather (~11 km resolution)."],
            },
            flood: {
              status: "AVAILABLE",
              provider: "Open-Meteo Flood / GloFAS",
              sourceClass: "WEATHER_MODEL",
              synthetic: false,
              sourceUrl: "https://flood-api.open-meteo.com/v1/flood",
              observationTime: "2026-09-21T00:00:00.000Z",
              retrievalTime: "2026-09-21T10:00:30.000Z",
              freshness: "CURRENT",
              normalizedFacts: {
                latestDischargeM3s: 42.5,
                previousDischargeM3s: 31.0,
                forecastPeakDischargeM3s: 58.2,
                ensembleMeanM3s: 44.1,
                ensembleMaxM3s: 61.0,
                ensembleMinM3s: 33.5,
                trend: "RISING",
                units: "m³/s",
                modelResolution: "GloFAS v4 (~5 km / 0.05°)",
                latestDate: "2026-09-21",
                forecastPeakDate: "2026-09-22",
              },
              limitations: [
                "GloFAS provides regional modeled river discharge (m³/s), not street-level flood depth.",
              ],
            },
            gdacs: {
              status: "AVAILABLE",
              matchStatus: gdacsMatch,
              provider: "GDACS",
              sourceClass: "INTERNATIONAL_AUTH",
              synthetic: false,
              sourceUrl: "https://www.gdacs.org/gdacsapi",
              observationTime: "2026-09-21T09:00:00.000Z",
              retrievalTime: "2026-09-21T10:00:30.000Z",
              freshness: "CURRENT",
              normalizedFacts:
                gdacsMatch === "MATCH_FOUND"
                  ? {
                      alertCount: 1,
                      alerts: [
                        {
                          eventId: "FL-123",
                          eventType: "FL",
                          eventName: "Luzon Flood Watch",
                          alertLevel: "Orange",
                          fromDate: "2026-09-20",
                          toDate: "2026-09-22",
                          dateModified: "2026-09-21T09:00:00.000Z",
                          country: "Philippines",
                          distanceKm: 18.2,
                          severityText: "Orange flood alert",
                          reportUrl: null,
                        },
                      ],
                    }
                  : { alertCount: 0, alerts: [] },
              limitations: ["GDACS provides regional disaster alerts only."],
            },
            seismic: {
              status: "AVAILABLE",
              provider: "USGS Earthquake Hazards Program",
              sourceClass: "INTERNATIONAL_AUTH",
              synthetic: false,
              sourceUrl: "https://earthquake.usgs.gov/fdsnws",
              observationTime: "2026-09-21T09:00:00.000Z",
              retrievalTime: "2026-09-21T10:00:30.000Z",
              freshness: "RECENT_7D",
              normalizedFacts: {
                eventCount: 1,
                maxMagnitude: 4.1,
                events: [
                  {
                    eventId: "us7000abc",
                    magnitude: 4.1,
                    place: "18km NE of Quezon City",
                    time: "2026-09-20T12:00:00.000Z",
                    distanceKm: 24.5,
                    depthKm: 10.0,
                    hoursBeforeReport: 22,
                    correlationTier: "BACKGROUND_HISTORY",
                  },
                ],
              },
              limitations: ["USGS provides epicenter magnitude and depth only."],
            },
            syntheticSensors: syntheticEnabled
              ? {
                  status: "AVAILABLE",
                  enabled: true,
                  provider: "SANGGA Academic Simulated QC Sensor Feed",
                  sourceClass: "LOCAL_SENSOR",
                  synthetic: true,
                  sourceUrl: "urn:sangga:synthetic:qc-flood-sensors:v1",
                  observationTime: "2026-09-21T10:00:30.000Z",
                  retrievalTime: "2026-09-21T10:00:30.000Z",
                  freshness: "SYNTHETIC_FIXTURE",
                  normalizedFacts: {
                    readingCount: 1,
                    readings: [
                      {
                        sensorId: "SYN-QC-TULLAHAN-01",
                        locationLabel: "Tullahan River Bridge (Academic Demo Station)",
                        barangayName: "Gulod",
                        latitude: 14.7066,
                        longitude: 121.0365,
                        distanceKm: 3.1,
                        observationTime: "2026-09-21T10:00:30.000Z",
                        waterLevelMeters: 1.92,
                        rainGaugeMmHr: 18.4,
                        unit: "m",
                        sensorStatus: "ALERT_DEMO",
                        illustrativeThresholdMeters: 1.8,
                        illustrativeThresholdLabel: "Illustrative academic prototype threshold",
                        sourceClass: "LOCAL_SENSOR",
                        synthetic: true,
                      },
                    ],
                  },
                  limitations: ["Synthetic academic demonstration fixture only."],
                }
              : null,
            evidenceItems: [],
            limitations: ["Open-Meteo provides modeled grid weather (~11 km resolution)."],
          },
          spatialContext: {
            queryMode: "LINKED_INCIDENT_SPATIAL",
            barangayResolution: {
              matchStatus: "NO_BOUNDARY_DATA",
              barangayId: null,
              barangayDisplayName: null,
              districtNo: null,
            },
            nearbyReportCount: 1,
            nearbyReports: [],
            nearbyIncidents: [],
            suitableTeams: [
              {
                teamId: 4101,
                teamCode: "TEAM-E2E-01",
                teamName: "Pansol Response Unit",
                statusCode: "ACTIVE",
                distanceMeters: 180,
                availableResponderCount: 3,
                capabilityCode: "FLOOD_RESPONSE",
              },
            ],
            teamCapabilityFilter: "FLOOD_RESPONSE",
            teamFilterFallbackUsed: true,
            nearbyHospitals: [
              {
                hospitalId: 5201,
                hospitalCode: "H-5201",
                hospitalName: "Quezon City General Hospital",
                ownershipCode: "PUBLIC",
                addressText: "Seminary Rd",
                barangayDisplayName: "Pansol",
                distanceMeters: 850,
              },
            ],
            suitableEvacuationCenters: [
              {
                evacuationCenterId: 5101,
                centerCode: "EV-5101",
                centerName: "Pansol Covered Court",
                statusCode: "OPEN",
                capacity: 240,
                occupiedCapacity: 86,
                availableCapacity: 154,
                addressText: "Pansol",
                barangayDisplayName: "Pansol",
                operationalValuesSynthetic: true,
                distanceMeters: 320,
              },
            ],
            limitations: ["BARANGAY_BOUNDARIES table is unseeded."],
          },
          ragCitations: [
            {
              chunkId: 12,
              chunkKey: "qc-flood-sop-01",
              chunkIndex: 0,
              chunkText: "Assign nearest rescue team with watercraft gear when flood exceeds curb depth.",
              documentId: 3,
              documentKey: "qc-flood-sop",
              title: "QC DRRMO Flood SOP",
              categoryCode: "FLOOD",
              sourceName: "SANGGA QC Curated Corpus (Academic Adaptation)",
              sourceUrl: null,
              versionTag: "v2.0.0",
              distance: 0.14,
              similarityScore: 0.86,
              embeddingModel: "nvidia/nemotron-3.5-embed-8b",
              embeddingDimensions: 1024,
              matchQuality: "STRONG",
              isAcademicAdaptation: true,
            },
          ],
          aiAssessment: {
            status: "AVAILABLE",
            advisoryOnly: true,
            modelProvider: "openrouter",
            modelName: "deepseek/deepseek-v4.1-flash",
            requestedModel: "deepseek/deepseek-v4.1-flash",
            promptVersion: "sangga-prompt-v2.0.0",
            assessedAt: "2026-09-21T10:01:00.000Z",
            assessment: {
              incidentSummary: "Localized flooding in Pansol requiring rescue team review.",
              suggestedPriority: "HIGH",
              supportingReasons: ["Precipitation and GloFAS discharge rise align."],
              relevantEvidence: ["Open-Meteo 14.2mm past 1h"],
              uncertainty: ["Citizen water depth estimate not yet field verified."],
              recommendedConsiderations: ["Verify flooded lane access before vehicle commitment."],
              eligibleResourceCandidates: [
                {
                  resourceKind: "TEAM",
                  candidateId: 4101,
                  label: "Pansol Response Unit",
                  rationale: "Closest active team with available responders.",
                },
              ],
              knowledgeCitations: [
                {
                  chunkKey: "qc-flood-sop-01",
                  relevanceNote: "Flood rescue unit staging guidance",
                },
              ],
              limitations: ["Advisory only."],
            },
            limitations: ["Advisory only."],
            usage: { promptTokens: 420, completionTokens: 140, totalTokens: 560 },
          },
          limitations: ["Advisory only."],
          modelProvider: "openrouter",
          modelName: "deepseek/deepseek-v4.1-flash",
          assessedAt: "2026-09-21T10:01:00.000Z",
        },
  });
}

describe("IntelligencePanel authority boundaries and backend wire rendering", () => {
  it("renders separate advisory, human verification, and dispatch authority badges plus direct fallback control", () => {
    const html = renderToStaticMarkup(
      React.createElement(IntelligencePanel, {
        alert: BASE_ALERT,
        dispatch: null,
        client: createMockClient(),
        reconciliationVersion: 0,
        selectedTeamId: null,
        onSelectTeam: vi.fn(),
      }),
    );

    expect(html).toContain("Automated Assessment (Advisory)");
    expect(html).toContain("Human Verification");
    expect(html).toContain("Pending (RECEIVED)");
    expect(html).toContain("Approved Dispatch");
    expect(html).toContain("Not Approved");
    expect(html).toContain("Retry Queue");
    expect(html).toContain("Run Direct Assessment");
    expect(html).toContain("Direct Backend Fallback");
  });

  it("renders full backend intelligence payload sections including Weather, GloFAS, GDACS, USGS, Synthetic Sensor badge, DeepSeek, RAG Academic Adaptation, and clickable TEAM button", () => {
    const html = renderToStaticMarkup(
      React.createElement(IntelligencePanel, {
        alert: BASE_ALERT,
        dispatch: null,
        client: createMockClient(),
        reconciliationVersion: 0,
        selectedTeamId: 4101,
        onSelectTeam: vi.fn(),
        initialData: buildBackendIntelligencePayload({
          syntheticEnabled: true,
          gdacsMatch: "MATCH_FOUND",
        }),
      }),
    );

    expect(html).toContain("sangga-verify-v2.0.0");
    expect(html).toContain("openrouter · deepseek/deepseek-v4.1-flash · sangga-prompt-v2.0.0");
    expect(html).toContain("Advisory — original category (FLOOD) preserved");
    expect(html).toContain("GLOFAS_RIVER_DISCHARGE");
    expect(html).toContain("Weather (Open-Meteo)");
    expect(html).toContain("CACHED");
    expect(html).toContain("Flood / Hydrology (GloFAS)");
    expect(html).toContain("42.5 m³/s");
    expect(html).toContain("not street-level flood depth");
    expect(html).toContain("GDACS Alerts");
    expect(html).toContain("MATCH_FOUND");
    expect(html).toContain("Luzon Flood Watch");
    expect(html).toContain("USGS Seismic");
    expect(html).toContain("BACKGROUND_HISTORY");
    expect(html).toContain("Synthetic QC Flood Sensor (Academic Demo)");
    expect(html).toContain("SYNTHETIC DEMO DATA");
    expect(html).toContain("SYN-QC-TULLAHAN-01");
    expect(html).toContain("Coarse QC envelope fallback (0 polygons seeded)");
    expect(html).toContain("Team capability filter fallback used");
    expect(html).toContain("Occupancy values synthetic");
    expect(html).toContain("QC DRRMO Flood SOP");
    expect(html).toContain("qc-flood-sop-01");
    expect(html).toContain("Academic Adaptation");
    expect(html).toContain("TEAM #4101 · Pansol Response Unit");
    expect(html).toContain('aria-pressed="true"');
  });

  it("omits synthetic flood sensor card when syntheticSensors is null and renders GDACS NO_MATCHING_ALERT cleanly", () => {
    const html = renderToStaticMarkup(
      React.createElement(IntelligencePanel, {
        alert: BASE_ALERT,
        dispatch: null,
        client: createMockClient(),
        reconciliationVersion: 0,
        selectedTeamId: null,
        onSelectTeam: vi.fn(),
        initialData: buildBackendIntelligencePayload({
          syntheticEnabled: false,
          gdacsMatch: "NO_MATCHING_ALERT",
        }),
      }),
    );

    expect(html).not.toContain("SYNTHETIC DEMO DATA");
    expect(html).not.toContain("SYN-QC-TULLAHAN-01");
    expect(html).toContain("NO_MATCHING_ALERT");
  });

  it("surfaces concurrency notice when alreadyProcessing direct fallback or PROCESSING lease is active", () => {
    const processingData = buildBackendIntelligencePayload({ processing: true });
    const applied = applyDirectRunResult(
      null,
      {
        executionMode: "DIRECT_FALLBACK",
        deduplicated: true,
        alreadyProcessing: true,
        workItem: processingData.workItem,
        assessment: null,
      },
      { sosReportId: 7001, sosReference: "SOS-7001", sosStatus: "RECEIVED" },
    );

    expect(applied.notice).toBe(
      "Active intelligence worker lease in progress; showing latest queued state.",
    );
    expect(applied.nextData.status).toBe("PROCESSING");

    const html = renderToStaticMarkup(
      React.createElement(IntelligencePanel, {
        alert: BASE_ALERT,
        dispatch: null,
        client: createMockClient(),
        reconciliationVersion: 0,
        selectedTeamId: null,
        onSelectTeam: vi.fn(),
        initialData: applied.nextData,
      }),
    );

    expect(html).toContain(
      "Active intelligence worker lease in progress (n8n-worker); showing latest queued state.",
    );
  });

  it("splits assessment and evidence views without changing the data it renders", () => {
    const props = {
      alert: BASE_ALERT,
      dispatch: null,
      client: createMockClient(),
      reconciliationVersion: 0,
      selectedTeamId: null,
      onSelectTeam: vi.fn(),
      initialData: buildBackendIntelligencePayload({ syntheticEnabled: false, gdacsMatch: "NO_MATCHING_ALERT" }),
    };
    const assessment = renderToStaticMarkup(
      React.createElement(IntelligencePanel, {
        ...props,
        view: "assessment",
        committedPriority: null,
        onUseSuggestedPriority: vi.fn(),
      }),
    );
    expect(assessment).toContain("Deterministic urgency");
    expect(assessment).toContain("AI suggested priority");
    expect(assessment).toContain("Committed incident priority");
    expect(assessment).toContain("No incident linked yet");
    expect(assessment).toContain("Use suggested priority");
    expect(assessment).toContain("Technical diagnostics");
    expect(assessment).not.toContain("Weather (Open-Meteo)");

    const evidence = renderToStaticMarkup(React.createElement(IntelligencePanel, { ...props, view: "evidence" }));
    expect(evidence).toContain("Weather (Open-Meteo)");
    expect(evidence).toContain("qc-flood-sop-01");
    expect(evidence).not.toContain("Run Direct Assessment");
    expect(evidence).not.toContain("Committed incident priority");
  });
});
