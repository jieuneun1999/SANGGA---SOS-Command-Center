import { Injectable } from '@nestjs/common';

import type {
  DeterministicCorroborationDetail,
  DeterministicRuleCheck,
  DeterministicVerificationResult,
  ExternalEvidenceBundle,
  HazardSubtype,
  IntelligenceWorkContext,
  PriorityIndicator,
} from './intelligence.types.js';

export const DETERMINISTIC_RULE_VERSION = 'sangga-verify-v2.0.0' as const;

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

const HEAVY_MODERATE_RAIN_CODES: ReadonlySet<number> = new Set([
  63, 65, 81, 82, 95, 96, 99,
]);

const SUBTYPE_PATTERNS: ReadonlyArray<{
  subtype: HazardSubtype;
  pattern: RegExp;
}> = [
  {
    subtype: 'EARTHQUAKE',
    pattern:
      /\b(earthquake|lindol|lumindol|aftershock|seismic|tremor|yanig)\b/i,
  },
  {
    subtype: 'FIRE',
    pattern:
      /\b(sunog|nasusunog|fire|apoy|makapal na usok|heavy smoke|explosion|sumabog)\b/i,
  },
  {
    subtype: 'FLOOD',
    pattern:
      /\b(baha|flood|floodwater|flooding|tumataas ang tubig|tumataas ang baha|rising water|rising fast|baha sa bubong|lubog|flash flood)\b/i,
  },
  {
    subtype: 'TRAPPED_RESCUE',
    pattern:
      /\b(trapped|nakulong|hindi makalabas|naipit|collapsed|gumuho|nasa bubong)\b/i,
  },
  {
    subtype: 'MEDICAL',
    pattern:
      /\b(medical|unconscious|walang malay|not breathing|hindi makahinga|nahihirapang huminga|difficulty breathing|cardiac|chest pain|masakit ang dibdib|bleeding|malakas na dugo|duguan|seizure|kombulsyon|injured|sugatan)\b/i,
  },
  {
    subtype: 'TRAFFIC',
    pattern:
      /\b(banggaan|crash|collision|traffic|vehicular|nasagasaan|aksidente sa daan|car accident|motorcycle accident)\b/i,
  },
  {
    subtype: 'POLICE_CRIME',
    pattern:
      /\b(holdap|holdup|crime|police|pulis|robbery|nakawan|snatch|assault|barilan|gunshot|pananaksak|stabbing|intruder)\b/i,
  },
  {
    subtype: 'UTILITY_OUTAGE',
    pattern:
      /\b(brownout|blackout|kuryente|power outage|walang kuryente|live wire|naputol na kable|water interruption)\b/i,
  },
  {
    subtype: 'HEAVY_RAIN_STORM',
    pattern:
      /\b(bagyo|typhoon|storm surge|malakas na ulan|heavy rain|buhawi)\b/i,
  },
];

const CRITICAL_LIFE_SAFETY_PATTERN =
  /\b(unconscious|walang malay|not breathing|hindi makahinga|nahihirapang huminga|difficulty breathing|cardiac|chest pain|masakit ang dibdib|bleeding|malakas na dugo|duguan|trapped|nakulong|hindi makalabas|naipit|collapsed|gumuho|explosion|sumabog|rising fast|tumataas ang baha|tumataas ang tubig|baha sa bubong|nasa bubong|roof|lubog|lagpas tao|heavy smoke|makapal na usok|drowning|nalulunod)\b/i;

const VULNERABLE_PERSON_PATTERN =
  /\b(infant|sanggol|newborn|baby|pregnant|buntis)\b/i;

const MULTI_PERSON_TEXT_PATTERN =
  /\b(tatlong tao|apat na tao|limang tao|maraming tao|3 people|4 people|5 people|several people|multiple people)\b/i;

const EARTHQUAKE_MENTION_PATTERN =
  /\b(earthquake|lindol|lumindol|aftershock|seismic|tremor|yanig)\b/i;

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

function inferHazardSubtype(
  emergencyType: string,
  description: string | null,
): {
  inferredHazardSubtype: HazardSubtype;
  subtypeConfidence: DeterministicVerificationResult['subtypeConfidence'];
  overrideReason: string | null;
} {
  const text = (description ?? '').trim();
  const matchedSubtypes = SUBTYPE_PATTERNS.filter((entry) =>
    entry.pattern.test(text),
  ).map((entry) => entry.subtype);

  if (emergencyType === 'FLOOD') {
    if (matchedSubtypes.includes('EARTHQUAKE')) {
      return {
        inferredHazardSubtype: 'EARTHQUAKE',
        subtypeConfidence: 'INFERRED',
        overrideReason:
          'Authoritative category is FLOOD, while description explicitly indicates earthquake/lindol indicators.',
      };
    }
    if (matchedSubtypes.includes('FIRE') && !matchedSubtypes.includes('FLOOD')) {
      return {
        inferredHazardSubtype: 'FIRE',
        subtypeConfidence: 'INFERRED',
        overrideReason:
          'Authoritative category is FLOOD, while description explicitly indicates fire/sunog indicators.',
      };
    }
    return {
      inferredHazardSubtype: 'FLOOD',
      subtypeConfidence: 'EXPLICIT',
      overrideReason: null,
    };
  }

  if (emergencyType === 'TRAPPED') {
    if (matchedSubtypes.includes('EARTHQUAKE')) {
      return {
        inferredHazardSubtype: 'EARTHQUAKE',
        subtypeConfidence: 'INFERRED',
        overrideReason:
          'Authoritative category is TRAPPED with explicit earthquake/lindol indicators.',
      };
    }
    if (matchedSubtypes.includes('FLOOD')) {
      return {
        inferredHazardSubtype: 'FLOOD',
        subtypeConfidence: 'INFERRED',
        overrideReason:
          'Authoritative category is TRAPPED with explicit rising water/flood indicators.',
      };
    }
    if (matchedSubtypes.includes('FIRE')) {
      return {
        inferredHazardSubtype: 'FIRE',
        subtypeConfidence: 'INFERRED',
        overrideReason:
          'Authoritative category is TRAPPED with explicit fire/smoke indicators.',
      };
    }
    return {
      inferredHazardSubtype: 'TRAPPED_RESCUE',
      subtypeConfidence: 'EXPLICIT',
      overrideReason: null,
    };
  }

  if (emergencyType === 'FIRE') {
    if (matchedSubtypes.includes('EARTHQUAKE')) {
      return {
        inferredHazardSubtype: 'EARTHQUAKE',
        subtypeConfidence: 'INFERRED',
        overrideReason:
          'Authoritative category is FIRE with explicit earthquake/lindol indicators.',
      };
    }
    return {
      inferredHazardSubtype: 'FIRE',
      subtypeConfidence: 'EXPLICIT',
      overrideReason: null,
    };
  }

  if (emergencyType === 'MEDICAL') {
    return {
      inferredHazardSubtype: 'MEDICAL',
      subtypeConfidence: 'EXPLICIT',
      overrideReason: null,
    };
  }

  if (
    emergencyType === 'OTHER' ||
    emergencyType === 'GENERAL' ||
    emergencyType === 'SUPPLIES' ||
    emergencyType === ''
  ) {
    if (matchedSubtypes.length > 0) {
      return {
        inferredHazardSubtype: matchedSubtypes[0],
        subtypeConfidence: 'INFERRED',
        overrideReason: `Inferred ${matchedSubtypes[0]} from citizen description under ${emergencyType || 'UNSPECIFIED'} category.`,
      };
    }
    return {
      inferredHazardSubtype: emergencyType === '' ? 'UNCERTAIN' : 'OTHER',
      subtypeConfidence: 'UNCERTAIN',
      overrideReason: null,
    };
  }

  if (matchedSubtypes.length > 0) {
    return {
      inferredHazardSubtype: matchedSubtypes[0],
      subtypeConfidence: 'INFERRED',
      overrideReason: null,
    };
  }

  return {
    inferredHazardSubtype: 'OTHER',
    subtypeConfidence: 'UNCERTAIN',
    overrideReason: null,
  };
}

function isNearbyCategoryCompatible(
  primaryType: string,
  primarySubtype: HazardSubtype,
  primaryDescriptionLower: string,
  candidateTypeRaw: string,
): boolean {
  const cand = candidateTypeRaw.trim().toUpperCase();
  const prim = primaryType.trim().toUpperCase();
  if (!cand) return false;

  if (cand === prim && cand !== 'OTHER') {
    return true;
  }

  const isFloodContext =
    prim === 'FLOOD' ||
    primarySubtype === 'FLOOD' ||
    primarySubtype === 'HEAVY_RAIN_STORM';
  if (isFloodContext) {
    return cand === 'FLOOD' || cand === 'TRAPPED';
  }

  const isFireContext = prim === 'FIRE' || primarySubtype === 'FIRE';
  if (isFireContext) {
    return cand === 'FIRE' || cand === 'TRAPPED' || cand === 'MEDICAL';
  }

  const isEarthquakeContext = primarySubtype === 'EARTHQUAKE';
  if (isEarthquakeContext) {
    return (
      cand === 'TRAPPED' ||
      cand === 'MEDICAL' ||
      cand === 'FIRE' ||
      cand === 'FLOOD'
    );
  }

  const isTrappedContext =
    prim === 'TRAPPED' || primarySubtype === 'TRAPPED_RESCUE';
  if (isTrappedContext) {
    if (cand === 'TRAPPED') return true;
    const collapseOrFireContext =
      /\b(collapsed|gumuho|fire|sunog|explosion|sumabog|usok|smoke|injured|sugatan)\b/i.test(
        primaryDescriptionLower,
      ) || primarySubtype === 'TRAPPED_RESCUE';
    if (cand === 'MEDICAL' && collapseOrFireContext) {
      return true;
    }
    if (cand === 'FIRE' && /\b(fire|sunog|smoke|usok)\b/i.test(primaryDescriptionLower)) {
      return true;
    }
    if (cand === 'FLOOD' && /\b(flood|baha|water|tubig|rain|ulan)\b/i.test(primaryDescriptionLower)) {
      return true;
    }
    return false;
  }

  if (prim === 'MEDICAL' || primarySubtype === 'MEDICAL') {
    return cand === 'MEDICAL' || cand === 'TRAPPED';
  }

  return cand === prim;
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

    const emergencyType = (report.emergencyType ?? '').trim().toUpperCase();
    const descriptionLower = (report.description ?? '').toLowerCase();

    // 1. Field completeness
    const hasCoreFields =
      Boolean(emergencyType) &&
      Number.isSafeInteger(report.peopleCount) &&
      report.peopleCount >= 1 &&
      Boolean(report.reportedAt);
    ruleResults.push({
      ruleId: 'FIELD_COMPLETENESS',
      label: 'Core SOS field completeness',
      outcome: hasCoreFields ? 'PASS' : 'FAIL',
      detail: hasCoreFields
        ? `Emergency type ${emergencyType}, peopleCount ${report.peopleCount}, and reportedAt are present.`
        : 'One or more required SOS fields (emergencyType, peopleCount, reportedAt) are missing.',
    });
    if (!report.description) {
      missingEvidence.push('Citizen free-text situation description was not provided.');
    }

    // 2. WGS84 coordinates (keep missing GPS distinct from spoofed/invalid coords)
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
    const missingCoords = !hasCoords;
    const invalidCoords = hasCoords && !validWgs84;

    ruleResults.push({
      ruleId: 'WGS84_COORDINATES',
      label: 'WGS84 coordinate validity',
      outcome: validWgs84 ? 'PASS' : 'FAIL',
      detail: missingCoords
        ? 'SOS report is missing latitude/longitude coordinates (missing GPS telemetry).'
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

    // 4. Timestamp validity and freshness (offline/SMS queued latency is non-abusive)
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
      const ageMinutes = Math.max(
        0,
        Math.round((now.getTime() - reportedMs) / 60_000),
      );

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
      missingEvidence.push(
        'Client GPS accuracy telemetry (gpsAccuracyMeters) is unavailable.',
      );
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

    // 6. Advisory hazard subtype inference (does not alter authoritative report.emergencyType)
    const { inferredHazardSubtype, subtypeConfidence, overrideReason } =
      inferHazardSubtype(emergencyType, report.description);

    ruleResults.push({
      ruleId: 'HAZARD_SUBTYPE_INFERENCE',
      label: 'Advisory hazard subtype inference',
      outcome: overrideReason
        ? 'WARN'
        : subtypeConfidence === 'EXPLICIT'
          ? 'PASS'
          : 'INDETERMINATE',
      detail:
        overrideReason ??
        `Advisory subtype ${inferredHazardSubtype} (${subtypeConfidence}) from category ${emergencyType || 'UNSPECIFIED'}.`,
    });

    // 7. Rule Group B: Life-safety urgency (English + Filipino/Taglish patterns, non-diagnostic)
    let priorityIndicator: PriorityIndicator =
      inferredHazardSubtype === 'UTILITY_OUTAGE' ? 'LOW' : 'MEDIUM';

    if (
      emergencyType === 'TRAPPED' ||
      emergencyType === 'FIRE' ||
      emergencyType === 'MEDICAL' ||
      inferredHazardSubtype === 'TRAPPED_RESCUE' ||
      inferredHazardSubtype === 'FIRE' ||
      inferredHazardSubtype === 'MEDICAL' ||
      inferredHazardSubtype === 'EARTHQUAKE'
    ) {
      priorityIndicator = raisePriority(priorityIndicator, 'HIGH');
    } else if (emergencyType === 'FLOOD' || inferredHazardSubtype === 'FLOOD') {
      priorityIndicator = raisePriority(priorityIndicator, 'MEDIUM');
    }

    const hasCriticalCue = CRITICAL_LIFE_SAFETY_PATTERN.test(descriptionLower);
    const hasVulnerablePerson = VULNERABLE_PERSON_PATTERN.test(descriptionLower);
    const hasMultiPersonCue = MULTI_PERSON_TEXT_PATTERN.test(descriptionLower);

    if (hasCriticalCue) {
      priorityIndicator = raisePriority(priorityIndicator, 'CRITICAL');
      supportingReasons.push(
        `Emergency category ${emergencyType || 'UNSPECIFIED'} contains high-acuity life-safety indicators requiring urgent human triage.`,
      );
    } else if (
      hasVulnerablePerson &&
      (emergencyType === 'FLOOD' ||
        emergencyType === 'FIRE' ||
        emergencyType === 'TRAPPED' ||
        emergencyType === 'MEDICAL' ||
        inferredHazardSubtype === 'FLOOD' ||
        inferredHazardSubtype === 'FIRE' ||
        inferredHazardSubtype === 'TRAPPED_RESCUE' ||
        inferredHazardSubtype === 'MEDICAL' ||
        inferredHazardSubtype === 'EARTHQUAKE')
    ) {
      priorityIndicator = raisePriority(priorityIndicator, 'CRITICAL');
      supportingReasons.push(
        'Description indicates vulnerable person(s) (pregnant/infant) in active emergency context.',
      );
    } else if (hasVulnerablePerson || hasMultiPersonCue) {
      priorityIndicator = raisePriority(priorityIndicator, 'HIGH');
      supportingReasons.push(
        'Description indicates vulnerable person(s) or multiple affected individuals requiring elevated triage priority.',
      );
    }

    ruleResults.push({
      ruleId: 'CATEGORY_SEVERITY',
      label: 'Emergency category and life-safety urgency',
      outcome: 'PASS',
      detail: `Category ${emergencyType || 'UNSPECIFIED'} (advisory subtype ${inferredHazardSubtype}) yields priority indicator ${priorityIndicator}.`,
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

    // 8. Rule Group C: Filtered spatial corroboration
    const rawNearbyReports = Array.isArray(spatialContext.nearbyReports)
      ? spatialContext.nearbyReports
      : [];
    const seenNearby: Array<{
      type: string;
      distanceMeters: number;
      timeMs: number | null;
    }> = [];
    let compatibleNearbyReports = 0;
    let ignoredUnrelatedReports = 0;
    let deduplicatedReports = 0;

    const selfReportedMs = Number.isFinite(reportedMs) ? reportedMs : null;

    for (const candidate of rawNearbyReports) {
      if (candidate.sosReportId === report.sosReportId) {
        continue;
      }

      const candType = (candidate.emergencyType ?? '').trim().toUpperCase();
      const candParsedMs = candidate.reportedAt
        ? Date.parse(candidate.reportedAt)
        : Number.NaN;
      const candTimeMs = Number.isFinite(candParsedMs) ? candParsedMs : null;

      const matchesPrimaryRetry =
        candidate.distanceMeters <= 15 &&
        candTimeMs !== null &&
        selfReportedMs !== null &&
        Math.abs(candTimeMs - selfReportedMs) <= 60_000;

      const matchesExistingRetry = seenNearby.some(
        (prev) =>
          prev.type === candType &&
          Math.abs(candidate.distanceMeters - prev.distanceMeters) <= 15 &&
          candTimeMs !== null &&
          prev.timeMs !== null &&
          Math.abs(candTimeMs - prev.timeMs) <= 60_000,
      );

      if (matchesPrimaryRetry || matchesExistingRetry) {
        deduplicatedReports += 1;
        continue;
      }

      seenNearby.push({
        type: candType,
        distanceMeters: candidate.distanceMeters,
        timeMs: candTimeMs,
      });

      if (
        isNearbyCategoryCompatible(
          emergencyType,
          inferredHazardSubtype,
          descriptionLower,
          candType,
        )
      ) {
        compatibleNearbyReports += 1;
      } else {
        ignoredUnrelatedReports += 1;
      }
    }

    const activeNearbyIncidents = (spatialContext.nearbyIncidents ?? []).filter(
      (inc) =>
        !['RESOLVED', 'CLOSED', 'CANCELLED'].includes(
          (inc.statusCode ?? '').trim().toUpperCase(),
        ),
    );
    const nearbyIncidentsCount = activeNearbyIncidents.length;
    const spatialCorroborated =
      compatibleNearbyReports > 0 || nearbyIncidentsCount > 0;

    const independenceNote =
      'Nearby SOS spatial proximity does not verify independent physical devices or reporters; duplicate retries within 15m and 60s are deduplicated heuristically.';
    const corroborationDetail: DeterministicCorroborationDetail = {
      compatibleNearbyReports,
      ignoredUnrelatedReports,
      deduplicatedReports,
      independenceNote,
    };

    if (rawNearbyReports.length > 0 || spatialCorroborated) {
      limitations.push(independenceNote);
    }

    if (spatialCorroborated) {
      if (compatibleNearbyReports >= 2) {
        priorityIndicator = raisePriority(priorityIndicator, 'HIGH');
      }
      ruleResults.push({
        ruleId: 'SPATIAL_CORROBORATION',
        label: 'Filtered nearby SOS and active incident corroboration',
        outcome: 'PASS',
        detail: `Found ${compatibleNearbyReports} compatible nearby SOS report(s) and ${nearbyIncidentsCount} active nearby incident(s) (ignored ${ignoredUnrelatedReports} unrelated, deduplicated ${deduplicatedReports} near-identical retries).`,
      });
      supportingReasons.push(
        `Spatially corroborated by ${compatibleNearbyReports} compatible nearby SOS report(s) and ${nearbyIncidentsCount} active incident(s).`,
      );
    } else {
      ruleResults.push({
        ruleId: 'SPATIAL_CORROBORATION',
        label: 'Filtered nearby SOS and active incident corroboration',
        outcome: 'INDETERMINATE',
        detail: `No compatible nearby SOS reports or active incidents found (ignored ${ignoredUnrelatedReports} unrelated, deduplicated ${deduplicatedReports} retries).`,
      });
    }

    // 9. Rule Groups D, E, F: External meteorological, hydrological, GDACS, seismic, and synthetic guard
    const weatherAvailable =
      externalEvidence?.weather?.status === 'AVAILABLE' &&
      externalEvidence.weather.normalizedFacts !== null;
    const floodAvailable =
      externalEvidence?.flood?.status === 'AVAILABLE' &&
      externalEvidence.flood.normalizedFacts !== null;
    const gdacsAvailable = externalEvidence?.gdacs?.status === 'AVAILABLE';
    const seismicAvailable =
      externalEvidence?.seismic?.status === 'AVAILABLE' &&
      externalEvidence.seismic.normalizedFacts !== null;

    const availableExternalCount = [
      weatherAvailable,
      floodAvailable,
      gdacsAvailable,
      seismicAvailable,
    ].filter(Boolean).length;

    let externalCorroborated = false;
    const isFloodOrStormCategory =
      emergencyType === 'FLOOD' ||
      inferredHazardSubtype === 'FLOOD' ||
      inferredHazardSubtype === 'HEAVY_RAIN_STORM';
    const isSeismicCategory =
      emergencyType === 'TRAPPED' ||
      inferredHazardSubtype === 'EARTHQUAKE' ||
      inferredHazardSubtype === 'TRAPPED_RESCUE';
    const isFireCategory =
      emergencyType === 'FIRE' || inferredHazardSubtype === 'FIRE';

    if (!externalEvidence || availableExternalCount === 0) {
      ruleResults.push({
        ruleId: 'EXTERNAL_EVIDENCE_ALIGNMENT',
        label: 'External weather, flood, GDACS, and seismic alignment',
        outcome: 'INDETERMINATE',
        detail:
          'External hazard APIs (Open-Meteo Weather/Flood, GDACS, USGS) were unavailable; urgent SOS priority is preserved without downgrade.',
      });
      missingEvidence.push(
        'External hazard API evidence (Open-Meteo / GDACS / USGS) was unavailable.',
      );
    } else {
      const wf = weatherAvailable
        ? externalEvidence.weather.normalizedFacts
        : null;
      const sf = seismicAvailable
        ? externalEvidence.seismic.normalizedFacts
        : null;

      const heavyRain =
        wf !== null &&
        ((wf.weatherCode !== null &&
          HEAVY_MODERATE_RAIN_CODES.has(wf.weatherCode)) ||
          (wf.precipitationMm ?? 0) >= 2.5 ||
          (wf.rainMm ?? 0) >= 2.5 ||
          (wf.past1hPrecipitationMm ?? 0) >= 7.5 ||
          (wf.past3hPrecipitationMm ?? 0) >= 20 ||
          (wf.past6hPrecipitationMm ?? 0) >= 30 ||
          (wf.forecast3hPrecipitationMm ?? 0) >= 15);
      const strongWind =
        wf !== null &&
        ((wf.windSpeedKmh ?? 0) >= 40 || (wf.windGustsKmh ?? 0) >= 55);

      const events = sf?.events ?? [];
      const strongQuakes = events.filter(
        (ev) => (ev.correlationTier ?? 'BACKGROUND_HISTORY') === 'STRONG_CORRELATION',
      );
      const potentiallyRelevantQuakes = events.filter(
        (ev) =>
          (ev.correlationTier ?? 'BACKGROUND_HISTORY') === 'POTENTIALLY_RELEVANT',
      );
      const backgroundQuakes = events.filter(
        (ev) =>
          (ev.correlationTier ?? 'BACKGROUND_HISTORY') === 'BACKGROUND_HISTORY',
      );
      const mentionsEarthquake = EARTHQUAKE_MENTION_PATTERN.test(descriptionLower);

      const gdacsAlerts = externalEvidence.gdacs?.normalizedFacts?.alerts ?? [];
      const relevantFloodGdacs = gdacsAlerts.filter(
        (a) => a.eventType === 'FL' || a.eventType === 'TC',
      );
      const relevantEqGdacs = gdacsAlerts.filter((a) => a.eventType === 'EQ');

      let weatherOrSeismicAligned = false;
      let fireSpreadCaution = false;
      const alignmentNotes: string[] = [];

      if (isFloodOrStormCategory && wf !== null && (heavyRain || strongWind)) {
        externalCorroborated = true;
        weatherOrSeismicAligned = true;
        priorityIndicator = raisePriority(priorityIndicator, 'HIGH');
        alignmentNotes.push(
          `Open-Meteo weather supports flood/storm hazard (code=${wf.weatherCode ?? 'N/A'}, currentPrecip=${wf.precipitationMm ?? 0}mm, past1h=${wf.past1hPrecipitationMm ?? 'N/A'}mm, past3h=${wf.past3hPrecipitationMm ?? 'N/A'}mm, wind=${wf.windSpeedKmh ?? 0}km/h, gusts=${wf.windGustsKmh ?? 'N/A'}km/h)`,
        );
        supportingReasons.push(
          'Open-Meteo precipitation/wind conditions align with flood/storm report (rainfall alone does not confirm street-level flooding).',
        );
        limitations.push(
          'Meteorological rainfall and wind thresholds support hazard plausibility, though rainfall alone does not confirm street-level flooding.',
        );
      } else if (isFloodOrStormCategory && wf !== null) {
        alignmentNotes.push(
          `Open-Meteo weather showed slight/non-severe conditions (code=${wf.weatherCode ?? 'N/A'}, past1h=${wf.past1hPrecipitationMm ?? 'N/A'}mm); localized drainage or runoff remains possible without downgrading urgency`,
        );
      }

      if (isSeismicCategory && strongQuakes.length > 0) {
        externalCorroborated = true;
        weatherOrSeismicAligned = true;
        priorityIndicator = raisePriority(priorityIndicator, 'CRITICAL');
        alignmentNotes.push(
          `USGS STRONG_CORRELATION quake(s) detected (max M${sf?.maxMagnitude ?? 'N/A'})`,
        );
        supportingReasons.push(
          `USGS STRONG_CORRELATION M${strongQuakes[0]?.magnitude ?? sf?.maxMagnitude ?? 'N/A'} earthquake within ${strongQuakes[0]?.distanceKm ?? 'N/A'} km aligns with ${emergencyType || inferredHazardSubtype} report.`,
        );
      } else if (
        isSeismicCategory &&
        potentiallyRelevantQuakes.length > 0 &&
        mentionsEarthquake
      ) {
        externalCorroborated = true;
        weatherOrSeismicAligned = true;
        priorityIndicator = raisePriority(priorityIndicator, 'HIGH');
        alignmentNotes.push(
          `USGS POTENTIALLY_RELEVANT quake(s) align with citizen earthquake mention (M${potentiallyRelevantQuakes[0]?.magnitude ?? 'N/A'})`,
        );
        supportingReasons.push(
          `USGS POTENTIALLY_RELEVANT M${potentiallyRelevantQuakes[0]?.magnitude ?? 'N/A'} seismic event aligns with earthquake keywords in description.`,
        );
      } else if (events.length > 0) {
        alignmentNotes.push(
          `USGS recorded ${events.length} seismic event(s) (${backgroundQuakes.length} BACKGROUND_HISTORY) treated as background history only without escalating or corroborating`,
        );
      }

      if (isFireCategory && wf !== null) {
        fireSpreadCaution =
          (wf.windSpeedKmh ?? 0) >= 25 || (wf.windGustsKmh ?? 0) >= 40;
        if (fireSpreadCaution) {
          alignmentNotes.push(
            `Open-Meteo wind speed (${wf.windSpeedKmh ?? 0} km/h, gusts ${wf.windGustsKmh ?? 'N/A'} km/h) indicates elevated fire/smoke spread caution`,
          );
          supportingReasons.push(
            `Local wind speed (${wf.windSpeedKmh ?? 0} km/h) increases fire spread caution.`,
          );
        } else {
          alignmentNotes.push(
            `Open-Meteo weather context retrieved (wind ${wf.windSpeedKmh ?? 0} km/h, temp ${wf.temperatureC ?? 'N/A'}C)`,
          );
        }
      }

      // GloFAS Flood context check
      if (floodAvailable && externalEvidence.flood.normalizedFacts) {
        const ff = externalEvidence.flood.normalizedFacts;
        const riverElevatedOrRising =
          ff.trend === 'RISING' ||
          (ff.latestDischargeM3s ?? 0) >= 20 ||
          (ff.forecastPeakDischargeM3s ?? 0) >= 20;
        limitations.push(
          'GloFAS provides regional modeled river discharge (m³/s), not street-level flood depth, QC sensor measurements, or road passability.',
        );
        if (isFloodOrStormCategory && riverElevatedOrRising) {
          ruleResults.push({
            ruleId: 'GLOFAS_RIVER_DISCHARGE',
            label: 'GloFAS regional river discharge context',
            outcome: ff.trend === 'RISING' ? 'WARN' : 'PASS',
            detail: `GloFAS modeled regional river discharge is ${ff.latestDischargeM3s ?? 'N/A'} m³/s (forecast peak ${ff.forecastPeakDischargeM3s ?? 'N/A'} m³/s, trend=${ff.trend}); regional context only, not street-level flood depth.`,
          });
          supportingReasons.push(
            `GloFAS regional river discharge (${ff.latestDischargeM3s ?? 'N/A'} m³/s, trend ${ff.trend}) provides regional hydrological context.`,
          );
        } else {
          ruleResults.push({
            ruleId: 'GLOFAS_RIVER_DISCHARGE',
            label: 'GloFAS regional river discharge context',
            outcome: 'INDETERMINATE',
            detail: `GloFAS regional discharge is ${ff.latestDischargeM3s ?? 'N/A'} m³/s (trend=${ff.trend}); regional model context only.`,
          });
        }
      }

      // GDACS disaster alert check
      if (gdacsAvailable && externalEvidence.gdacs) {
        if (
          externalEvidence.gdacs.matchStatus === 'MATCH_FOUND' &&
          gdacsAlerts.length > 0
        ) {
          if (
            (isFloodOrStormCategory && relevantFloodGdacs.length > 0) ||
            (isSeismicCategory && relevantEqGdacs.length > 0)
          ) {
            externalCorroborated = true;
            weatherOrSeismicAligned = true;
            priorityIndicator = raisePriority(priorityIndicator, 'HIGH');
            const matched = isFloodOrStormCategory
              ? relevantFloodGdacs
              : relevantEqGdacs;
            ruleResults.push({
              ruleId: 'GDACS_DISASTER_ALERT',
              label: 'GDACS regional disaster alert check',
              outcome: 'PASS',
              detail: `GDACS matched ${matched.length} regional alert(s) (${matched.map((a) => `${a.eventType}:${a.alertLevel}`).join(', ')}); regional alert does not prove household-level impact.`,
            });
            supportingReasons.push(
              `GDACS regional ${matched[0]?.eventType} alert (${matched[0]?.eventName}) provides regional disaster context.`,
            );
            limitations.push(
              'GDACS provides regional disaster alerts and does not prove household-level impact.',
            );
          } else {
            ruleResults.push({
              ruleId: 'GDACS_DISASTER_ALERT',
              label: 'GDACS regional disaster alert check',
              outcome: 'INDETERMINATE',
              detail: `GDACS returned ${gdacsAlerts.length} regional alert(s) for non-matching hazard types.`,
            });
          }
        } else {
          ruleResults.push({
            ruleId: 'GDACS_DISASTER_ALERT',
            label: 'GDACS regional disaster alert check',
            outcome: 'INDETERMINATE',
            detail:
              'No matching regional GDACS alert within threshold distance/time; absence of regional alert never downgrades local SOS urgency.',
          });
        }
      }

      ruleResults.push({
        ruleId: 'EXTERNAL_EVIDENCE_ALIGNMENT',
        label: 'External weather, flood, GDACS, and seismic alignment',
        outcome: weatherOrSeismicAligned
          ? 'PASS'
          : fireSpreadCaution
            ? 'WARN'
            : isFireCategory && wf !== null
              ? 'PASS'
              : 'INDETERMINATE',
        detail:
          alignmentNotes.length > 0
            ? `${alignmentNotes.join('; ')}.`
            : 'External hazard feeds retrieved; no automated hazard trigger matched this specific emergency category.',
      });
    }

    // Synthetic academic sensors MUST NEVER corroborate or alter credibility/urgency
    if (
      externalEvidence?.syntheticSensors?.enabled &&
      externalEvidence.syntheticSensors.status === 'AVAILABLE'
    ) {
      const readingCount =
        externalEvidence.syntheticSensors.normalizedFacts?.readingCount ?? 0;
      ruleResults.push({
        ruleId: 'SYNTHETIC_DEMO_SENSOR',
        label: 'Academic simulated QC flood sensor feed (non-corroborating)',
        outcome: 'INDETERMINATE',
        detail: `Synthetic academic demonstration fixture returned ${readingCount} simulated reading(s); excluded from verification credibility, corroboration, and priority scoring.`,
      });
      limitations.push(
        'Synthetic demonstration sensor readings were present and intentionally excluded from verification corroboration and urgency scoring.',
      );
    }

    // Rule Group G: Source evidence quality (excludes synthetic sensors)
    let evidenceQuality: DeterministicVerificationResult['evidenceQuality'];
    if (
      invalidCoords ||
      (missingCoords && availableExternalCount === 0 && !report.description) ||
      (!hasCoreFields && availableExternalCount === 0)
    ) {
      evidenceQuality = 'INSUFFICIENT';
    } else if (
      !missingCoords &&
      resolution.matchStatus === 'MATCH' &&
      availableExternalCount >= 3 &&
      (spatialCorroborated || externalCorroborated) &&
      !timestampAnomaly &&
      report.gpsAccuracyMeters !== null &&
      report.gpsAccuracyMeters <= 200
    ) {
      evidenceQuality = 'STRONG';
    } else if (
      !missingCoords &&
      availableExternalCount >= 2 &&
      (resolution.matchStatus === 'MATCH' ||
        resolution.matchStatus === 'NO_BOUNDARY_DATA') &&
      (Boolean(report.description) ||
        report.gpsAccuracyMeters !== null ||
        spatialCorroborated ||
        externalCorroborated)
    ) {
      evidenceQuality = 'MODERATE';
    } else if (
      hasCoreFields ||
      availableExternalCount >= 1 ||
      resolution.matchStatus === 'MATCH' ||
      spatialCorroborated
    ) {
      evidenceQuality = 'LIMITED';
    } else {
      evidenceQuality = 'INSUFFICIENT';
    }

    ruleResults.push({
      ruleId: 'SOURCE_EVIDENCE_QUALITY',
      label: 'Real-source evidence quality assessment',
      outcome:
        evidenceQuality === 'STRONG' || evidenceQuality === 'MODERATE'
          ? 'PASS'
          : evidenceQuality === 'LIMITED'
            ? 'WARN'
            : 'FAIL',
      detail: `Assessed real-source evidence quality as ${evidenceQuality} across ${availableExternalCount}/4 external source(s) (synthetic feeds excluded).`,
    });

    // Separated indicators (missing GPS kept distinct from malicious abuse)
    const abuseRiskLevel: DeterministicVerificationResult['abuseRiskLevel'] =
      invalidCoords || (outsideQc && timestampAnomaly)
        ? 'HIGH'
        : outsideQc || timestampAnomaly
          ? 'ELEVATED'
          : 'LOW';

    const credibilityLevel: DeterministicVerificationResult['credibilityLevel'] =
      invalidCoords || outsideQc
        ? 'LOW'
        : !missingCoords && (spatialCorroborated || externalCorroborated)
          ? 'HIGH'
          : missingCoords || missingEvidence.length > 0
            ? 'INDETERMINATE'
            : 'MEDIUM';

    const verificationState: DeterministicVerificationResult['verificationState'] =
      invalidCoords || outsideQc
        ? 'LOW_CONFIDENCE'
        : !missingCoords && (spatialCorroborated || externalCorroborated)
          ? 'CORROBORATED'
          : missingCoords ||
              missingEvidence.length > 0 ||
              resolution.matchStatus === 'NO_BOUNDARY_DATA'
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
      evidenceQuality,
      inferredHazardSubtype,
      subtypeConfidence,
      corroborationDetail,
      ruleResults,
      supportingReasons,
      missingEvidence,
      limitations: Array.from(new Set(limitations)),
      autoVerified: false,
    };
  }
}
