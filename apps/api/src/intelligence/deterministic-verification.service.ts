import { Injectable } from '@nestjs/common';

import type {
  DeterministicRuleCheck,
  DeterministicVerificationResult,
  ExternalEvidenceBundle,
  IntelligenceWorkContext,
  PriorityIndicator,
} from './intelligence.types.js';

export const DETERMINISTIC_RULE_VERSION = 'sangga-verify-v1.0.0' as const;

const QC_ENVELOPE = {
  minLat: 14.57,
  maxLat: 14.8,
  minLng: 120.98,
  maxLng: 121.15,
} as const;

const PRIORITY_RANK: Record<PriorityIndicator, number> = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  CRITICAL: 4,
};

function raisePriority(
  current: PriorityIndicator,
  candidate: PriorityIndicator,
): PriorityIndicator {
  return PRIORITY_RANK[candidate] > PRIORITY_RANK[current]
    ? candidate
    : current;
}

function isWithinQcEnvelope(latitude: number, longitude: number): boolean {
  return (
    latitude >= QC_ENVELOPE.minLat &&
    latitude <= QC_ENVELOPE.maxLat &&
    longitude >= QC_ENVELOPE.minLng &&
    longitude <= QC_ENVELOPE.maxLng
  );
}

@Injectable()
export class DeterministicVerificationService {
  evaluate(
    context: IntelligenceWorkContext,
    externalEvidence?: ExternalEvidenceBundle | null,
    now: Date = new Date(),
  ): DeterministicVerificationResult {
    const { report, spatialContext } = context;
    const ruleResults: DeterministicRuleCheck[] = [];
    const supportingReasons: string[] = [];
    const missingEvidence: string[] = [];
    const limitations: string[] = [
      'Deterministic verification is advisory only; human operator review is required to verify SOS reports.',
    ];

    // 1. Field completeness
    const hasCoreFields =
      Boolean(report.emergencyType) &&
      Number.isSafeInteger(report.peopleCount) &&
      report.peopleCount >= 1 &&
      Boolean(report.reportedAt);
    ruleResults.push({
      ruleId: 'FIELD_COMPLETENESS',
      label: 'Core SOS field completeness',
      outcome: hasCoreFields ? 'PASS' : 'FAIL',
      detail: hasCoreFields
        ? `Emergency type ${report.emergencyType}, peopleCount ${report.peopleCount}, and reportedAt are present.`
        : 'One or more required SOS fields (emergencyType, peopleCount, reportedAt) are missing.',
    });
    if (!report.description) {
      missingEvidence.push('Citizen free-text situation description was not provided.');
    }

    // 2. WGS84 coordinates
    const hasCoords =
      typeof report.latitude === 'number' &&
      Number.isFinite(report.latitude) &&
      typeof report.longitude === 'number' &&
      Number.isFinite(report.longitude);
    const validWgs84 =
      hasCoords &&
      report.latitude !== null &&
      report.longitude !== null &&
      report.latitude >= -90 &&
      report.latitude <= 90 &&
      report.longitude >= -180 &&
      report.longitude <= 180 &&
      !(report.latitude === 0 && report.longitude === 0);

    ruleResults.push({
      ruleId: 'WGS84_COORDINATES',
      label: 'WGS84 coordinate validity',
      outcome: !hasCoords ? 'FAIL' : validWgs84 ? 'PASS' : 'FAIL',
      detail: !hasCoords
        ? 'SOS report is missing latitude/longitude coordinates.'
        : validWgs84
          ? `Valid WGS84 point (${report.latitude?.toFixed(5)}, ${report.longitude?.toFixed(5)}).`
          : 'Coordinates are outside valid WGS84 bounds or point to (0, 0).',
    });
    if (!validWgs84) {
      missingEvidence.push('Valid WGS84 coordinates are absent.');
    }

    // 3. Quezon City jurisdiction
    let outsideQc = false;
    const resolution = spatialContext.barangayResolution;
    if (!validWgs84) {
      ruleResults.push({
        ruleId: 'QC_JURISDICTION',
        label: 'Quezon City jurisdiction check',
        outcome: 'INDETERMINATE',
        detail: 'Cannot verify Quezon City jurisdiction without valid coordinates.',
      });
    } else if (resolution.matchStatus === 'MATCH') {
      ruleResults.push({
        ruleId: 'QC_JURISDICTION',
        label: 'Quezon City jurisdiction check',
        outcome: 'PASS',
        detail: `Spatial containment matched Barangay ${resolution.barangayDisplayName ?? resolution.barangayId} (District ${resolution.districtNo ?? 'unknown'}).`,
      });
      supportingReasons.push(
        `Located inside Quezon City Barangay ${resolution.barangayDisplayName ?? resolution.barangayId}.`,
      );
    } else if (resolution.matchStatus === 'NO_BOUNDARY_DATA') {
      const inEnvelope = isWithinQcEnvelope(
        report.latitude as number,
        report.longitude as number,
      );
      if (inEnvelope) {
        ruleResults.push({
          ruleId: 'QC_JURISDICTION',
          label: 'Quezon City jurisdiction check',
          outcome: 'INDETERMINATE',
          detail: report.barangayDisplayName
            ? `Coordinates fall within coarse Quezon City envelope (persisted barangay: ${report.barangayDisplayName}); authoritative polygon layer has no seeded rows.`
            : 'Coordinates fall within coarse Quezon City envelope; authoritative polygon layer has no seeded rows.',
        });
        limitations.push(
          'BARANGAY_BOUNDARIES table has no seeded polygons; Quezon City jurisdiction used coarse bounding-box envelope only.',
        );
      } else {
        outsideQc = true;
        ruleResults.push({
          ruleId: 'QC_JURISDICTION',
          label: 'Quezon City jurisdiction check',
          outcome: 'WARN',
          detail:
            'Coordinates fall outside coarse Quezon City envelope while polygon boundaries are unseeded.',
        });
      }
    } else {
      outsideQc = true;
      ruleResults.push({
        ruleId: 'QC_JURISDICTION',
        label: 'Quezon City jurisdiction check',
        outcome: 'FAIL',
        detail:
          'Spatial containment found no matching Quezon City barangay polygon.',
      });
    }

    // 4. Timestamp validity and freshness
    const reportedMs = report.reportedAt ? Date.parse(report.reportedAt) : Number.NaN;
    const receivedMs = report.receivedAt ? Date.parse(report.receivedAt) : Number.NaN;
    const isOfflineTransport =
      report.connectivityCode === 'OFFLINE' ||
      report.connectivityCode === 'DEGRADED' ||
      report.transportCode === 'SMS' ||
      report.transportCode === 'RELAY';

    let timestampAnomaly = false;
    if (!Number.isFinite(reportedMs)) {
      timestampAnomaly = true;
      ruleResults.push({
        ruleId: 'TIMESTAMP_FRESHNESS',
        label: 'Timestamp validity and freshness',
        outcome: 'FAIL',
        detail: 'reportedAt timestamp is missing or unparseable.',
      });
      missingEvidence.push('Valid reportedAt timestamp is missing.');
    } else {
      const futureSkewMs = reportedMs - now.getTime();
      const orderValid =
        !Number.isFinite(receivedMs) || reportedMs <= receivedMs + 60_000;
      const ageMinutes = Math.max(0, Math.round((now.getTime() - reportedMs) / 60_000));

      if (futureSkewMs > 300_000 || !orderValid) {
        timestampAnomaly = true;
        ruleResults.push({
          ruleId: 'TIMESTAMP_FRESHNESS',
          label: 'Timestamp validity and freshness',
          outcome: 'WARN',
          detail:
            futureSkewMs > 300_000
              ? 'reportedAt is more than 5 minutes ahead of server clock.'
              : 'reportedAt occurs after receivedAt beyond 60s clock-skew tolerance.',
        });
      } else if (ageMinutes > 180 && isOfflineTransport) {
        ruleResults.push({
          ruleId: 'TIMESTAMP_FRESHNESS',
          label: 'Timestamp validity and freshness',
          outcome: 'PASS',
          detail: `Report is ${ageMinutes} minutes old via ${report.connectivityCode ?? 'UNKNOWN'}/${report.transportCode ?? 'HTTPS'}; delayed delivery is expected under outage queue continuity.`,
        });
        supportingReasons.push(
          `Offline/degraded transport (${report.connectivityCode ?? report.transportCode}) explains queued delivery latency.`,
        );
      } else if (ageMinutes > 360) {
        ruleResults.push({
          ruleId: 'TIMESTAMP_FRESHNESS',
          label: 'Timestamp validity and freshness',
          outcome: 'WARN',
          detail: `Report timestamp is ${ageMinutes} minutes old; operator should verify whether the emergency remains active.`,
        });
      } else {
        ruleResults.push({
          ruleId: 'TIMESTAMP_FRESHNESS',
          label: 'Timestamp validity and freshness',
          outcome: 'PASS',
          detail: `Timestamp is valid (${ageMinutes} minute(s) prior to assessment).`,
        });
      }
    }

    // 5. GPS accuracy
    if (report.gpsAccuracyMeters === null || report.gpsAccuracyMeters === undefined) {
      ruleResults.push({
        ruleId: 'GPS_ACCURACY',
        label: 'GPS accuracy telemetry',
        outcome: 'INDETERMINATE',
        detail: 'GPS horizontal accuracy was not reported by the client device.',
      });
      missingEvidence.push('Client GPS accuracy telemetry (gpsAccuracyMeters) is unavailable.');
    } else if (report.gpsAccuracyMeters <= 50) {
      ruleResults.push({
        ruleId: 'GPS_ACCURACY',
        label: 'GPS accuracy telemetry',
        outcome: 'PASS',
        detail: `High-precision GPS reading (±${report.gpsAccuracyMeters}m).`,
      });
    } else if (report.gpsAccuracyMeters <= 200) {
      ruleResults.push({
        ruleId: 'GPS_ACCURACY',
        label: 'GPS accuracy telemetry',
        outcome: 'PASS',
        detail: `Moderate-precision GPS reading (±${report.gpsAccuracyMeters}m).`,
      });
    } else {
      ruleResults.push({
        ruleId: 'GPS_ACCURACY',
        label: 'GPS accuracy telemetry',
        outcome: 'WARN',
        detail: `Coarse GPS reading (±${report.gpsAccuracyMeters}m); confirm exact street landmark with caller if reachable.`,
      });
    }

    // 6. Category severity & 7. People count
    let priorityIndicator: PriorityIndicator = 'MEDIUM';
    const emergencyType = report.emergencyType.toUpperCase();
    if (emergencyType === 'TRAPPED' || emergencyType === 'FIRE' || emergencyType === 'MEDICAL') {
      priorityIndicator = raisePriority(priorityIndicator, 'HIGH');
    } else if (emergencyType === 'FLOOD') {
      priorityIndicator = raisePriority(priorityIndicator, 'MEDIUM');
    }

    const descriptionLower = (report.description ?? '').toLowerCase();
    const highAcuityKeyword =
      /\b(unconscious|not breathing|cardiac|chest pain|trapped|collapsed|explosion|heavy smoke|rising fast|roof|infant|pregnant|bleeding)\b/.test(
        descriptionLower,
      );
    if (highAcuityKeyword && (emergencyType === 'TRAPPED' || emergencyType === 'FIRE' || emergencyType === 'MEDICAL' || emergencyType === 'FLOOD')) {
      priorityIndicator = raisePriority(priorityIndicator, 'CRITICAL');
      supportingReasons.push(
        `Emergency category ${emergencyType} with high-acuity life-safety indicators in description.`,
      );
    }

    ruleResults.push({
      ruleId: 'CATEGORY_SEVERITY',
      label: 'Emergency category baseline severity',
      outcome: 'PASS',
      detail: `Category ${emergencyType} yields baseline priority indicator ${priorityIndicator}.`,
    });

    if (report.peopleCount >= 5) {
      priorityIndicator = raisePriority(priorityIndicator, 'CRITICAL');
      ruleResults.push({
        ruleId: 'PEOPLE_COUNT',
        label: 'Affected people count assessment',
        outcome: 'WARN',
        detail: `Reported peopleCount is ${report.peopleCount} (>= 5 multi-person / potential MCI threshold).`,
      });
      supportingReasons.push(
        `Multiple affected individuals reported (${report.peopleCount} people).`,
      );
    } else {
      ruleResults.push({
        ruleId: 'PEOPLE_COUNT',
        label: 'Affected people count assessment',
        outcome: 'PASS',
        detail: `Reported peopleCount is ${report.peopleCount}.`,
      });
    }

    // 8. Corroborating nearby SOS reports & incidents
    const nearbyReportsCount = spatialContext.nearbyReportCount;
    const nearbyIncidentsCount = spatialContext.nearbyIncidents.length;
    const spatialCorroborated = nearbyReportsCount > 0 || nearbyIncidentsCount > 0;
    if (spatialCorroborated) {
      if (nearbyReportsCount >= 2) {
        priorityIndicator = raisePriority(priorityIndicator, 'HIGH');
      }
      ruleResults.push({
        ruleId: 'SPATIAL_CORROBORATION',
        label: 'Nearby SOS and active incident corroboration',
        outcome: 'PASS',
        detail: `Found ${nearbyReportsCount} nearby SOS report(s) and ${nearbyIncidentsCount} nearby active incident(s) within spatial search radius.`,
      });
      supportingReasons.push(
        `Spatially corroborated by ${nearbyReportsCount} nearby SOS report(s) and ${nearbyIncidentsCount} active incident(s).`,
      );
    } else {
      ruleResults.push({
        ruleId: 'SPATIAL_CORROBORATION',
        label: 'Nearby SOS and active incident corroboration',
        outcome: 'INDETERMINATE',
        detail:
          'No other nearby SOS reports or active incidents found in the spatial window (single isolated report).',
      });
    }

    // 9. External weather / seismic alignment
    let externalCorroborated = false;
    if (!externalEvidence || externalEvidence.status === 'UNAVAILABLE') {
      ruleResults.push({
        ruleId: 'EXTERNAL_EVIDENCE_ALIGNMENT',
        label: 'External weather and seismic alignment',
        outcome: 'INDETERMINATE',
        detail: 'External Open-Meteo and USGS evidence is unavailable.',
      });
      missingEvidence.push('External hazard API evidence (Open-Meteo / USGS) was unavailable.');
    } else {
      const weatherFacts = externalEvidence.weather.normalizedFacts;
      const seismicFacts = externalEvidence.seismic.normalizedFacts;
      const heavyRain =
        weatherFacts !== null &&
        ((weatherFacts.precipitationMm ?? 0) >= 2.5 ||
          (weatherFacts.rainMm ?? 0) >= 2.5 ||
          (weatherFacts.weatherCode ?? 0) >= 61);
      const strongWind =
        weatherFacts !== null && (weatherFacts.windSpeedKmh ?? 0) >= 40;
      const recentQuake =
        seismicFacts !== null && seismicFacts.eventCount > 0;

      if (emergencyType === 'FLOOD' && (heavyRain || strongWind)) {
        externalCorroborated = true;
        priorityIndicator = raisePriority(priorityIndicator, 'HIGH');
        ruleResults.push({
          ruleId: 'EXTERNAL_EVIDENCE_ALIGNMENT',
          label: 'External weather and seismic alignment',
          outcome: 'PASS',
          detail: `Open-Meteo weather telemetry corroborates flood/storm hazard (precip=${weatherFacts?.precipitationMm ?? 0}mm, rain=${weatherFacts?.rainMm ?? 0}mm, wind=${weatherFacts?.windSpeedKmh ?? 0}km/h).`,
        });
        supportingReasons.push(
          'Open-Meteo local precipitation/wind conditions align with FLOOD report.',
        );
      } else if (emergencyType === 'TRAPPED' && recentQuake) {
        externalCorroborated = true;
        priorityIndicator = raisePriority(priorityIndicator, 'CRITICAL');
        ruleResults.push({
          ruleId: 'EXTERNAL_EVIDENCE_ALIGNMENT',
          label: 'External weather and seismic alignment',
          outcome: 'PASS',
          detail: `USGS recorded ${seismicFacts?.eventCount ?? 0} seismic event(s) M3.0+ within 100km (max M${seismicFacts?.maxMagnitude ?? 'N/A'}).`,
        });
        supportingReasons.push(
          `USGS recent M${seismicFacts?.maxMagnitude ?? '3.0+'} seismic activity within 100km aligns with TRAPPED report.`,
        );
      } else if (emergencyType === 'FIRE' && weatherFacts !== null) {
        const spreadCaution = (weatherFacts.windSpeedKmh ?? 0) >= 25;
        ruleResults.push({
          ruleId: 'EXTERNAL_EVIDENCE_ALIGNMENT',
          label: 'External weather and seismic alignment',
          outcome: spreadCaution ? 'WARN' : 'PASS',
          detail: spreadCaution
            ? `Open-Meteo wind speed (${weatherFacts.windSpeedKmh} km/h) indicates elevated smoke/fire spread caution.`
            : `Open-Meteo weather context retrieved (wind ${weatherFacts.windSpeedKmh ?? 0} km/h, temp ${weatherFacts.temperatureC ?? 'N/A'}C).`,
        });
        if (spreadCaution) {
          supportingReasons.push(
            `Local wind speed (${weatherFacts.windSpeedKmh} km/h) increases fire spread caution.`,
          );
        }
      } else {
        ruleResults.push({
          ruleId: 'EXTERNAL_EVIDENCE_ALIGNMENT',
          label: 'External weather and seismic alignment',
          outcome: 'INDETERMINATE',
          detail:
            'External weather/seismic feeds retrieved; no automated hazard trigger matched this specific emergency category.',
        });
      }
    }

    // Determine separated indicators (no binary REAL/FAKE flag)
    const abuseRiskLevel: DeterministicVerificationResult['abuseRiskLevel'] =
      !validWgs84 || (outsideQc && timestampAnomaly)
        ? 'HIGH'
        : outsideQc || timestampAnomaly
          ? 'ELEVATED'
          : 'LOW';

    const credibilityLevel: DeterministicVerificationResult['credibilityLevel'] =
      !validWgs84 || outsideQc
        ? 'LOW'
        : spatialCorroborated || externalCorroborated
          ? 'HIGH'
          : missingEvidence.length > 0
            ? 'INDETERMINATE'
            : 'MEDIUM';

    const verificationState: DeterministicVerificationResult['verificationState'] =
      !validWgs84 || outsideQc
        ? 'LOW_CONFIDENCE'
        : spatialCorroborated || externalCorroborated
          ? 'CORROBORATED'
          : missingEvidence.length > 0 || resolution.matchStatus === 'NO_BOUNDARY_DATA'
            ? 'PARTIAL_EVIDENCE'
            : 'NEEDS_REVIEW';

    return {
      ruleVersion: DETERMINISTIC_RULE_VERSION,
      assessedAt: now.toISOString(),
      verificationState,
      priorityIndicator,
      urgencyLevel: priorityIndicator,
      credibilityLevel,
      abuseRiskLevel,
      ruleResults,
      supportingReasons,
      missingEvidence,
      limitations,
      autoVerified: false,
    };
  }
}
