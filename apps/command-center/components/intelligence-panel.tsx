"use client";

import { ArrowClockwise } from "@phosphor-icons/react/dist/csr/ArrowClockwise";
import { Lightning } from "@phosphor-icons/react/dist/csr/Lightning";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { useCallback, useEffect, useState } from "react";

import { OperationsClientError, type OperationsClient } from "../lib/operations-client";
import type { OperationsAlert } from "../lib/operations-types";
import type {
  IntelligenceAiAssessmentEnvelope,
  IntelligenceAssessmentRecord,
  OperationalDispatchDetail,
  ReportIntelligenceResponse,
  RunDirectIntelligenceResponse,
  SeismicEventSummary,
} from "../lib/operational-types";

import styles from "./intelligence-panel.module.css";

export type IntelligencePanelProps = {
  alert: OperationsAlert;
  dispatch: OperationalDispatchDetail | null;
  client: OperationsClient;
  reconciliationVersion: number;
  intelligenceVersion?: number;
  selectedTeamId: number | null;
  onSelectTeam: (teamId: number, teamName: string) => void;
  initialData?: ReportIntelligenceResponse | null;
  initialNotice?: string | null;
};

export function applyDirectRunResult(
  previous: ReportIntelligenceResponse | null,
  result: RunDirectIntelligenceResponse,
  fallback: { sosReportId: number; sosReference: string; sosStatus: string },
): { nextData: ReportIntelligenceResponse; notice: string } {
  if (result.alreadyProcessing) {
    return {
      nextData: {
        sosReportId: fallback.sosReportId,
        sosReference: previous?.sosReference ?? fallback.sosReference,
        sosStatus: previous?.sosStatus ?? fallback.sosStatus,
        status: result.workItem?.statusCode ?? previous?.status ?? "PROCESSING",
        workItem: result.workItem ?? previous?.workItem ?? null,
        assessment: result.assessment ?? previous?.assessment ?? null,
      },
      notice: "Active intelligence worker lease in progress; showing latest queued state.",
    };
  }

  return {
    nextData: {
      sosReportId: fallback.sosReportId,
      sosReference: previous?.sosReference ?? fallback.sosReference,
      sosStatus: previous?.sosStatus ?? fallback.sosStatus,
      status:
        result.assessment?.assessmentStatus ??
        result.workItem?.statusCode ??
        previous?.status ??
        "AVAILABLE",
      workItem: result.workItem,
      assessment: result.assessment,
    },
    notice: result.deduplicated
      ? `Direct backend fallback (${result.executionMode}): existing assessment returned.`
      : `Direct backend fallback (${result.executionMode}) completed.`,
  };
}

function statusToneClass(status: string): string {
  switch (status) {
    case "AVAILABLE":
      return styles.statusAvailable;
    case "PARTIAL_EVIDENCE":
    case "PENDING":
    case "PROCESSING":
    case "RETRYABLE":
      return styles.statusPartial;
    case "FAILED":
    case "UNAVAILABLE":
      return styles.statusFailed;
    default:
      return "";
  }
}

function pillToneClass(value: string | null | undefined): string {
  switch (value) {
    case "PASS":
    case "AVAILABLE":
    case "STRONG":
    case "MATCH_FOUND":
    case "STRONG_CORRELATION":
      return styles.toneGood;
    case "WARN":
    case "PARTIAL_EVIDENCE":
    case "MODERATE":
    case "POTENTIALLY_RELEVANT":
    case "INSUFFICIENT_GEOGRAPHIC_INFO":
    case "PROCESSING":
    case "PENDING":
    case "RETRYABLE":
      return styles.toneWarn;
    case "FAIL":
    case "FAILED":
    case "UNAVAILABLE":
      return styles.toneBad;
    default:
      return styles.toneNeutral;
  }
}

function humanDispatchState(dispatch: OperationalDispatchDetail | null): string {
  if (!dispatch) return "Not Approved";
  switch (dispatch.statusCode) {
    case "APPROVED":
    case "EN_ROUTE":
    case "ARRIVED":
    case "COMPLETED":
      return `Approved (${dispatch.statusCode})`;
    case "RECOMMENDED":
      return "Recommended (Awaiting Approval)";
    default:
      return dispatch.statusCode;
  }
}

function formatNum(value: number | null | undefined, unit = ""): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return unit ? `${value} ${unit}` : String(value);
}

function formatProviderMeta(
  aiEnvelope: IntelligenceAiAssessmentEnvelope | null,
  assessment: IntelligenceAssessmentRecord | null,
): string {
  const provider = aiEnvelope?.modelProvider ?? assessment?.modelProvider;
  const model = aiEnvelope?.modelName ?? assessment?.modelName;
  const promptVersion = aiEnvelope?.promptVersion;
  return [provider, model, promptVersion].filter(Boolean).join(" · ") || "Unavailable";
}

function pickHighlightedSeismicEvent(
  events: SeismicEventSummary[],
): SeismicEventSummary | null {
  if (events.length === 0) return null;
  const tierRank = (tier: string) =>
    tier === "STRONG_CORRELATION"
      ? 3
      : tier === "POTENTIALLY_RELEVANT"
        ? 2
        : 1;
  return [...events].sort((a, b) => {
    const tierDiff = tierRank(b.correlationTier) - tierRank(a.correlationTier);
    if (tierDiff !== 0) return tierDiff;
    const magDiff = b.magnitude - a.magnitude;
    if (magDiff !== 0) return magDiff;
    return (a.distanceKm ?? Number.POSITIVE_INFINITY) - (b.distanceKm ?? Number.POSITIVE_INFINITY);
  })[0] ?? null;
}

export function IntelligencePanel({
  alert,
  dispatch,
  client,
  reconciliationVersion,
  intelligenceVersion = 0,
  selectedTeamId,
  onSelectTeam,
  initialData = null,
  initialNotice = null,
}: IntelligencePanelProps) {
  const [data, setData] = useState<ReportIntelligenceResponse | null>(initialData);
  const [loading, setLoading] = useState(!initialData);
  const [actionBusy, setActionBusy] = useState<"retry" | "direct" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(initialNotice);

  const reportId = Number(alert.id);
  const validReportId = Number.isSafeInteger(reportId) && reportId > 0 ? reportId : null;

  const loadIntelligence = useCallback(async () => {
    if (!validReportId) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await client.fetchReportIntelligence(validReportId);
      setData(response);
    } catch (loadError) {
      setError(
        loadError instanceof OperationsClientError
          ? loadError.message
          : "Intelligence assessment could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [client, validReportId]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await Promise.resolve();
      if (!cancelled) await loadIntelligence();
    })();
    return () => {
      cancelled = true;
    };
  }, [loadIntelligence, reconciliationVersion, intelligenceVersion]);

  async function handleRetryQueue() {
    if (!validReportId) return;
    setActionBusy("retry");
    setError(null);
    setNotice(null);
    try {
      const workItem = await client.retryReportIntelligence(validReportId);
      setNotice(`Queued intelligence worker retry (status: ${workItem.statusCode}).`);
      await loadIntelligence();
    } catch (err) {
      setError(
        err instanceof OperationsClientError
          ? err.message
          : "Could not enqueue intelligence retry.",
      );
    } finally {
      setActionBusy(null);
    }
  }

  async function handleRunDirect() {
    if (!validReportId) return;
    setActionBusy("direct");
    setError(null);
    setNotice(null);
    try {
      const result = await client.runReportIntelligenceOnce(validReportId);
      setData((previous) => {
        const applied = applyDirectRunResult(previous, result, {
          sosReportId: validReportId,
          sosReference: alert.reference,
          sosStatus: alert.status,
        });
        setNotice(applied.notice);
        return applied.nextData;
      });
      await loadIntelligence();
    } catch (err) {
      setError(
        err instanceof OperationsClientError
          ? err.message
          : "Direct backend fallback assessment failed.",
      );
    } finally {
      setActionBusy(null);
    }
  }

  const workItem = data?.workItem ?? null;
  const assessment = data?.assessment ?? null;
  const verification = assessment?.verification ?? null;
  const external = assessment?.externalEvidence ?? null;
  const spatial = assessment?.spatialContext ?? null;
  const aiEnvelope = assessment?.aiAssessment ?? null;
  const ai = aiEnvelope?.assessment ?? null;

  const teamCandidates =
    ai?.eligibleResourceCandidates.filter(
      (candidate) => candidate.resourceKind === "TEAM",
    ) ?? [];
  const facilityCandidates =
    ai?.eligibleResourceCandidates.filter(
      (candidate) => candidate.resourceKind !== "TEAM",
    ) ?? [];

  const suitableTeamsById = new Map(
    (spatial?.suitableTeams ?? []).map((team) => [team.teamId, team]),
  );

  const weather = external?.weather ?? null;
  const flood = external?.flood ?? null;
  const gdacs = external?.gdacs ?? null;
  const seismic = external?.seismic ?? null;
  const syntheticSensors =
    external?.syntheticSensors && external.syntheticSensors.enabled
      ? external.syntheticSensors
      : null;

  const shownSubLimitations = new Set<string>([
    ...(weather?.limitations ?? []),
    ...(flood?.limitations ?? []),
    ...(gdacs?.limitations ?? []),
    ...(seismic?.limitations ?? []),
    ...(syntheticSensors?.limitations ?? []),
  ]);
  const bundleOnlyLimitations = (external?.limitations ?? []).filter(
    (item) => !shownSubLimitations.has(item),
  );

  const highlightedQuake = pickHighlightedSeismicEvent(
    seismic?.normalizedFacts?.events ?? [],
  );

  const hasSyntheticEvacValues = Boolean(
    spatial?.suitableEvacuationCenters.some(
      (center) => center.operationalValuesSynthetic,
    ),
  );
  const isVerifiedHuman = alert.status.toUpperCase() === "VERIFIED";
  const providerMeta = formatProviderMeta(aiEnvelope, assessment);

  return (
    <section className={styles.panel} aria-label="Automated intelligence assessment">
      <div className={styles.headerRow}>
        <div className={styles.headerIdentity}>
          <span className={styles.headerTitle}>00 · Automated Intelligence</span>
          <span className={styles.headerSub}>
            Advisory intake analysis — never auto-verifies or auto-dispatches.
          </span>
        </div>
        <div className={styles.headerMeta}>
          <span className={`${styles.statusPill} ${statusToneClass(data?.status ?? "PENDING")}`}>
            {loading && !data ? "LOADING" : data?.status ?? "UNAVAILABLE"}
          </span>
        </div>
      </div>

      <div className={styles.authorityStrip} role="group" aria-label="Decision authority status">
        <div className={`${styles.authorityBadge} ${styles.authorityAdvisory}`}>
          <span>Automated Assessment (Advisory)</span>
          <strong>
            {verification
              ? `${verification.priorityIndicator} · Non-binding`
              : data?.status ?? "Awaiting signal"}
          </strong>
        </div>
        <div
          className={`${styles.authorityBadge} ${
            isVerifiedHuman ? styles.authorityVerified : ""
          }`}
        >
          <span>Human Verification</span>
          <strong>{isVerifiedHuman ? "Confirmed (VERIFIED)" : `Pending (${alert.status})`}</strong>
        </div>
        <div
          className={`${styles.authorityBadge} ${
            dispatch && ["APPROVED", "EN_ROUTE", "ARRIVED", "COMPLETED"].includes(dispatch.statusCode)
              ? styles.authorityApproved
              : ""
          }`}
        >
          <span>Approved Dispatch</span>
          <strong>{humanDispatchState(dispatch)}</strong>
        </div>
      </div>

      {validReportId ? (
        <div className={styles.actionsBar}>
          <button
            type="button"
            className={styles.actionButton}
            disabled={loading || actionBusy !== null}
            onClick={() => void loadIntelligence()}
          >
            <ArrowClockwise size={14} aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            className={styles.actionButton}
            disabled={actionBusy !== null}
            onClick={() => void handleRetryQueue()}
          >
            {actionBusy === "retry" ? "Queuing…" : "Retry Queue"}
          </button>
          <button
            type="button"
            className={`${styles.actionButton} ${styles.actionButtonPrimary}`}
            disabled={actionBusy !== null}
            onClick={() => void handleRunDirect()}
          >
            <Lightning size={14} aria-hidden="true" />
            {actionBusy === "direct" ? "Running Fallback…" : "Run Direct Assessment"}
          </button>
        </div>
      ) : null}
      <p className={styles.fallbackHint}>
        Direct Backend Fallback runs synchronous verification, evidence, spatial, RAG, and advisory AI assessment when n8n is offline.
      </p>

      {error ? (
        <p className={styles.limitationNote} role="alert">
          <WarningCircle size={13} aria-hidden="true" /> {error}
        </p>
      ) : null}
      {notice ? (
        <p className={styles.summaryCopy} role="status">
          {notice}
        </p>
      ) : null}
      {workItem?.statusCode === "PROCESSING" &&
      notice !==
        "Active intelligence worker lease in progress; showing latest queued state." ? (
        <p className={styles.concurrencyNotice} role="status">
          Active intelligence worker lease in progress
          {workItem.leaseOwner ? ` (${workItem.leaseOwner})` : ""}; showing latest queued state.
        </p>
      ) : null}

      {workItem || assessment ? (
        <div className={styles.sectionBox}>
          <div className={styles.sectionTitle}>
            <span>Assessment Summary</span>
            <small>
              {workItem
                ? `${workItem.executionMode ?? "QUEUE"} · attempts ${workItem.attemptCount}/${workItem.maxAttempts}`
                : assessment?.assessmentStatus}
            </small>
          </div>
          <dl className={styles.kvGrid}>
            <div>
              <dt>Advisory Priority</dt>
              <dd>{verification?.priorityIndicator ?? ai?.suggestedPriority ?? "Pending"}</dd>
            </div>
            <div>
              <dt>Pipeline / Assessment</dt>
              <dd>
                {workItem
                  ? `${workItem.statusCode}${assessment ? ` · ${assessment.assessmentStatus}` : ""}`
                  : assessment?.assessmentStatus ?? data?.status ?? "Unknown"}
              </dd>
            </div>
            <div>
              <dt>Assessed At</dt>
              <dd>{aiEnvelope?.assessedAt ?? assessment?.assessedAt ?? "Pending"}</dd>
            </div>
            <div>
              <dt>AI Provider &amp; Prompt</dt>
              <dd>{providerMeta}</dd>
            </div>
          </dl>
          {ai?.incidentSummary ? (
            <p className={styles.summaryCopy}>{ai.incidentSummary}</p>
          ) : null}
          {workItem?.leaseOwner || workItem?.updatedAt ? (
            <p className={styles.evidenceMeta}>
              {workItem.leaseOwner
                ? `Lease: ${workItem.leaseOwner}${workItem.leaseExpiresAt ? ` (expires ${workItem.leaseExpiresAt})` : ""}`
                : `Updated: ${workItem.updatedAt ?? "Not recorded"}`}
            </p>
          ) : null}
          {workItem?.lastError ? (
            <p className={styles.limitationNote}>{workItem.lastError}</p>
          ) : null}
        </div>
      ) : null}

      {verification ? (
        <div className={styles.sectionBox}>
          <div className={styles.sectionTitle}>
            <span>Deterministic Verification</span>
            <small>{verification.ruleVersion || assessment?.ruleVersion}</small>
          </div>
          <dl className={styles.kvGrid}>
            <div>
              <dt>Verification State</dt>
              <dd>{verification.verificationState}</dd>
            </div>
            <div>
              <dt>Evidence Quality</dt>
              <dd>{verification.evidenceQuality ?? "UNSPECIFIED"}</dd>
            </div>
            <div>
              <dt>Urgency / Credibility</dt>
              <dd>
                {verification.urgencyLevel} / {verification.credibilityLevel}
              </dd>
            </div>
            <div>
              <dt>Abuse Risk / Auto-Verify</dt>
              <dd>{verification.abuseRiskLevel} / Disabled (Advisory)</dd>
            </div>
          </dl>

          {verification.inferredHazardSubtype ? (
            <div className={styles.advisorySubtypeBox}>
              <span className={styles.advisorySubtypeLabel}>
                Inferred Subtype: {verification.inferredHazardSubtype}
                {verification.subtypeConfidence ? ` (${verification.subtypeConfidence})` : ""}
              </span>
              <span className={styles.advisorySubtypeCaveat}>
                Advisory — original category ({alert.emergencyType}) preserved
              </span>
            </div>
          ) : null}

          {verification.corroborationDetail ? (
            <p className={styles.evidenceMeta}>
              Corroboration: {verification.corroborationDetail.compatibleNearbyReports} compatible
              nearby · {verification.corroborationDetail.ignoredUnrelatedReports} unrelated ignored
              · {verification.corroborationDetail.deduplicatedReports} retries deduplicated.{" "}
              {verification.corroborationDetail.independenceNote}
            </p>
          ) : null}

          {verification.ruleResults.length > 0 ? (
            <>
              <h4 className={styles.subHeading}>Rule Checks</h4>
              <ul className={styles.ruleList}>
                {verification.ruleResults.map((rule, idx) => (
                  <li key={`${rule.ruleId}-${idx}`} className={styles.ruleRow}>
                    <div className={styles.ruleHeader}>
                      <span className={styles.ruleTitle}>
                        {rule.label}
                        <span className={styles.ruleId}>({rule.ruleId})</span>
                      </span>
                      <span className={`${styles.badgePill} ${pillToneClass(rule.outcome)}`}>
                        {rule.outcome}
                      </span>
                    </div>
                    {rule.detail ? <p className={styles.ruleDetail}>{rule.detail}</p> : null}
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          {verification.supportingReasons.length > 0 ? (
            <>
              <h4 className={styles.subHeading}>Supporting Reasons</h4>
              <ul className={styles.bulletList}>
                {verification.supportingReasons.map((reason, idx) => (
                  <li key={idx}>{reason}</li>
                ))}
              </ul>
            </>
          ) : null}

          {verification.missingEvidence.length > 0 ? (
            <p className={styles.limitationNote}>
              Missing evidence: {verification.missingEvidence.join("; ")}
            </p>
          ) : null}
        </div>
      ) : null}

      {external ? (
        <div className={styles.sectionBox}>
          <div className={styles.sectionTitle}>
            <span>External Hazard Evidence</span>
            <small>{external.status}</small>
          </div>
          <div className={styles.evidenceGrid}>
            {weather ? (
              <div className={styles.evidenceCard}>
                <div className={styles.evidenceHeader}>
                  <strong>Weather (Open-Meteo)</strong>
                  <div className={styles.pillGroup}>
                    {weather.cached ? (
                      <span className={`${styles.badgePill} ${styles.toneInfo}`}>CACHED</span>
                    ) : null}
                    <span className={`${styles.badgePill} ${pillToneClass(weather.status)}`}>
                      {weather.status}
                    </span>
                  </div>
                </div>
                {weather.normalizedFacts ? (
                  <>
                    <p className={styles.evidenceFacts}>
                      Current: {formatNum(weather.normalizedFacts.temperatureC, "°C")} ·{" "}
                      {weather.normalizedFacts.weatherDescription ?? "Conditions unavailable"} ·
                      Precip {formatNum(weather.normalizedFacts.precipitationMm, "mm")} (Rain{" "}
                      {formatNum(weather.normalizedFacts.rainMm, "mm")})
                    </p>
                    <p className={styles.evidenceFacts}>
                      Past 1h/3h/24h:{" "}
                      {formatNum(weather.normalizedFacts.past1hPrecipitationMm)} /{" "}
                      {formatNum(weather.normalizedFacts.past3hPrecipitationMm)} /{" "}
                      {formatNum(weather.normalizedFacts.past24hPrecipitationMm)} mm · Forecast
                      3h/6h: {formatNum(weather.normalizedFacts.forecast3hPrecipitationMm)} /{" "}
                      {formatNum(weather.normalizedFacts.forecast6hPrecipitationMm)} mm
                    </p>
                    <p className={styles.evidenceFacts}>
                      Wind {formatNum(weather.normalizedFacts.windSpeedKmh, "km/h")} · Gusts{" "}
                      {formatNum(weather.normalizedFacts.windGustsKmh, "km/h")}
                    </p>
                  </>
                ) : (
                  <p className={styles.evidenceMeta}>Weather metrics unavailable.</p>
                )}
                <p className={styles.evidenceMeta}>
                  Obs: {weather.observationTime ?? "Unavailable"} · Freshness: {weather.freshness}
                </p>
                {weather.limitations.map((item, idx) => (
                  <p key={idx} className={styles.limitationNote}>
                    {item}
                  </p>
                ))}
              </div>
            ) : null}

            {flood ? (
              <div className={styles.evidenceCard}>
                <div className={styles.evidenceHeader}>
                  <strong>Flood / Hydrology (GloFAS)</strong>
                  <span className={`${styles.badgePill} ${pillToneClass(flood.status)}`}>
                    {flood.status}
                  </span>
                </div>
                {flood.normalizedFacts ? (
                  <>
                    <p className={styles.evidenceFacts}>
                      Discharge latest:{" "}
                      {formatNum(
                        flood.normalizedFacts.latestDischargeM3s,
                        flood.normalizedFacts.units,
                      )}{" "}
                      · Previous:{" "}
                      {formatNum(
                        flood.normalizedFacts.previousDischargeM3s,
                        flood.normalizedFacts.units,
                      )}{" "}
                      · Forecast peak:{" "}
                      {formatNum(
                        flood.normalizedFacts.forecastPeakDischargeM3s,
                        flood.normalizedFacts.units,
                      )}
                    </p>
                    <p className={styles.evidenceFacts}>
                      Trend: {flood.normalizedFacts.trend} · Model:{" "}
                      {flood.normalizedFacts.modelResolution}
                    </p>
                  </>
                ) : (
                  <p className={styles.evidenceMeta}>Hydrological discharge unavailable.</p>
                )}
                <p className={styles.evidenceMeta}>
                  Obs: {flood.observationTime ?? "Unavailable"} · Freshness: {flood.freshness}
                </p>
                {flood.limitations.map((item, idx) => (
                  <p key={idx} className={styles.limitationNote}>
                    {item}
                  </p>
                ))}
              </div>
            ) : null}

            {gdacs ? (
              <div className={styles.evidenceCard}>
                <div className={styles.evidenceHeader}>
                  <strong>GDACS Alerts</strong>
                  <span className={`${styles.badgePill} ${pillToneClass(gdacs.matchStatus)}`}>
                    {gdacs.matchStatus}
                  </span>
                </div>
                {gdacs.matchStatus === "MATCH_FOUND" &&
                gdacs.normalizedFacts &&
                gdacs.normalizedFacts.alerts.length > 0 ? (
                  <ul className={styles.bulletList}>
                    {gdacs.normalizedFacts.alerts.map((gdacsAlert, idx) => (
                      <li key={gdacsAlert.eventId || idx}>
                        {gdacsAlert.eventType} ({gdacsAlert.alertLevel}): {gdacsAlert.eventName}
                        {gdacsAlert.distanceKm !== null
                          ? ` · ${gdacsAlert.distanceKm} km`
                          : ""}
                        {gdacsAlert.severityText ? ` · ${gdacsAlert.severityText}` : ""}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={styles.evidenceMeta}>
                    {gdacs.matchStatus === "NO_MATCHING_ALERT"
                      ? "No matching regional GDACS disaster alert within threshold."
                      : "GDACS regional alert match unavailable."}
                  </p>
                )}
                <p className={styles.evidenceMeta}>
                  Obs: {gdacs.observationTime ?? "Unavailable"} · Freshness: {gdacs.freshness}
                </p>
                {gdacs.limitations.map((item, idx) => (
                  <p key={idx} className={styles.limitationNote}>
                    {item}
                  </p>
                ))}
              </div>
            ) : null}

            {seismic ? (
              <div className={styles.evidenceCard}>
                <div className={styles.evidenceHeader}>
                  <strong>USGS Seismic</strong>
                  <span className={`${styles.badgePill} ${pillToneClass(seismic.status)}`}>
                    {seismic.status}
                  </span>
                </div>
                {seismic.normalizedFacts ? (
                  <>
                    <p className={styles.evidenceFacts}>
                      {seismic.normalizedFacts.eventCount} event(s) in 7d · Max magnitude:{" "}
                      {seismic.normalizedFacts.maxMagnitude !== null
                        ? `M${seismic.normalizedFacts.maxMagnitude}`
                        : "None"}
                    </p>
                    {highlightedQuake ? (
                      <p className={styles.evidenceFacts}>
                        Nearest/Max: M{highlightedQuake.magnitude} · {highlightedQuake.place}
                        {highlightedQuake.distanceKm !== null
                          ? ` · ${highlightedQuake.distanceKm} km`
                          : ""}{" "}
                        ·{" "}
                        <span
                          className={`${styles.badgePill} ${pillToneClass(
                            highlightedQuake.correlationTier,
                          )}`}
                        >
                          {highlightedQuake.correlationTier}
                        </span>
                      </p>
                    ) : null}
                  </>
                ) : (
                  <p className={styles.evidenceMeta}>USGS seismic telemetry unavailable.</p>
                )}
                <p className={styles.evidenceMeta}>
                  Obs: {seismic.observationTime ?? "Unavailable"} · Freshness: {seismic.freshness}
                </p>
                {seismic.limitations.map((item, idx) => (
                  <p key={idx} className={styles.limitationNote}>
                    {item}
                  </p>
                ))}
              </div>
            ) : null}

            {syntheticSensors ? (
              <div className={`${styles.evidenceCard} ${styles.syntheticCard}`}>
                <div className={styles.evidenceHeader}>
                  <strong>Synthetic QC Flood Sensor (Academic Demo)</strong>
                  <div className={styles.pillGroup}>
                    <span className={`${styles.badgePill} ${styles.toneWarn}`}>
                      SYNTHETIC DEMO DATA
                    </span>
                    <span
                      className={`${styles.badgePill} ${pillToneClass(syntheticSensors.status)}`}
                    >
                      {syntheticSensors.status}
                    </span>
                  </div>
                </div>
                {syntheticSensors.normalizedFacts?.readings.length ? (
                  <ul className={styles.bulletList}>
                    {syntheticSensors.normalizedFacts.readings.map((reading) => (
                      <li key={reading.sensorId}>
                        {reading.sensorId} · {reading.locationLabel} ({reading.barangayName}):{" "}
                        {reading.waterLevelMeters} {reading.unit}
                        {reading.rainGaugeMmHr !== null
                          ? `, rain ${reading.rainGaugeMmHr} mm/h`
                          : ""}
                        {reading.distanceKm !== null ? `, ${reading.distanceKm} km` : ""} ·{" "}
                        {reading.sensorStatus} (illustrative threshold{" "}
                        {reading.illustrativeThresholdMeters} {reading.unit})
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={styles.evidenceMeta}>No simulated sensor readings returned.</p>
                )}
                <p className={styles.evidenceMeta}>
                  Obs: {syntheticSensors.observationTime ?? "Unavailable"} · Freshness:{" "}
                  {syntheticSensors.freshness}
                </p>
                {syntheticSensors.limitations.map((item, idx) => (
                  <p key={idx} className={styles.limitationNote}>
                    {item}
                  </p>
                ))}
              </div>
            ) : null}
          </div>

          {bundleOnlyLimitations.map((item, idx) => (
            <p key={idx} className={styles.limitationNote}>
              {item}
            </p>
          ))}
        </div>
      ) : null}

      {spatial ? (
        <div className={styles.sectionBox}>
          <div className={styles.sectionTitle}>
            <span>Geographic Intelligence</span>
            <small>{spatial.queryMode ?? "Oracle Spatial"}</small>
          </div>
          <dl className={styles.kvGrid}>
            <div>
              <dt>Barangay Match</dt>
              <dd>
                {spatial.barangayResolution?.matchStatus === "MATCH" &&
                spatial.barangayResolution.barangayDisplayName
                  ? `${spatial.barangayResolution.barangayDisplayName}${
                      spatial.barangayResolution.districtNo
                        ? ` (District ${spatial.barangayResolution.districtNo})`
                        : ""
                    }`
                  : spatial.barangayResolution?.matchStatus === "NO_BOUNDARY_DATA"
                    ? "Coarse QC envelope fallback (0 polygons seeded)"
                    : spatial.barangayResolution?.matchStatus ?? "Unavailable"}
              </dd>
            </div>
            <div>
              <dt>Nearby Reports / Incidents</dt>
              <dd>
                {spatial.nearbyReportCount} reports · {spatial.nearbyIncidents.length} incidents
              </dd>
            </div>
            <div>
              <dt>Suitable Teams</dt>
              <dd>
                {spatial.suitableTeams.length}
                {spatial.teamCapabilityFilter
                  ? ` (filter: ${spatial.teamCapabilityFilter})`
                  : ""}
              </dd>
            </div>
            <div>
              <dt>Hospitals / Evac Centers</dt>
              <dd>
                {spatial.nearbyHospitals.length} hospitals ·{" "}
                {spatial.suitableEvacuationCenters.length} evac centers
              </dd>
            </div>
          </dl>
          {spatial.teamFilterFallbackUsed ? (
            <p className={styles.limitationNote}>
              Team capability filter fallback used — verify specialized capability before dispatch.
            </p>
          ) : null}
          {spatial.suitableTeams.length > 0 ? (
            <p className={styles.evidenceMeta}>
              Teams:{" "}
              {spatial.suitableTeams
                .slice(0, 3)
                .map(
                  (team) =>
                    `${team.teamName}${team.capabilityCode ? ` [${team.capabilityCode}]` : ""} (${Math.round(team.distanceMeters)}m)`,
                )
                .join(" · ")}
            </p>
          ) : null}
          {spatial.nearbyHospitals.length > 0 ? (
            <p className={styles.evidenceMeta}>
              Nearest hospital: {spatial.nearbyHospitals[0].hospitalName} (
              {Math.round(spatial.nearbyHospitals[0].distanceMeters)}m)
            </p>
          ) : null}
          {spatial.suitableEvacuationCenters.length > 0 ? (
            <p className={styles.evidenceMeta}>
              Evac center: {spatial.suitableEvacuationCenters[0].centerName} (
              {spatial.suitableEvacuationCenters[0].availableCapacity} avail ·{" "}
              {Math.round(spatial.suitableEvacuationCenters[0].distanceMeters)}m)
              {hasSyntheticEvacValues ? " · Occupancy values synthetic" : ""}
            </p>
          ) : null}
          {spatial.limitations.map((item, idx) => (
            <p key={idx} className={styles.limitationNote}>
              {item}
            </p>
          ))}
        </div>
      ) : null}

      {assessment ? (
        <div className={styles.sectionBox}>
          <div className={styles.sectionTitle}>
            <span>Knowledge References (Oracle Vector RAG)</span>
            <small>{assessment.ragCitations.length} retrieved</small>
          </div>
          {assessment.ragCitations.length === 0 ? (
            <p className={styles.summaryCopy}>No relevant SOP citations matched.</p>
          ) : (
            assessment.ragCitations.map((citation, idx) => (
              <div key={String(citation.chunkId ?? citation.chunkKey ?? idx)} className={styles.citationItem}>
                <div className={styles.citationHeader}>
                  <strong>
                    {citation.title}
                    {citation.sectionTitle ? ` · ${citation.sectionTitle}` : ""}
                  </strong>
                  <div className={styles.pillGroup}>
                    {citation.matchQuality ? (
                      <span className={`${styles.badgePill} ${pillToneClass(citation.matchQuality)}`}>
                        {citation.matchQuality}
                      </span>
                    ) : null}
                    {citation.isAcademicAdaptation ? (
                      <span className={`${styles.badgePill} ${styles.toneInfo}`}>
                        Academic Adaptation
                      </span>
                    ) : null}
                  </div>
                </div>
                <span className={styles.citationMeta}>
                  {citation.chunkKey} · {citation.sourceName}
                  {citation.similarityScore !== null
                    ? ` · ${Math.round(citation.similarityScore * 100)}% similarity`
                    : ""}
                </span>
                <p>{citation.chunkText}</p>
              </div>
            ))
          )}
        </div>
      ) : null}

      {aiEnvelope ? (
        <div className={styles.sectionBox}>
          <div className={styles.sectionTitle}>
            <span>DeepSeek Advisory</span>
            <small>{providerMeta !== "Unavailable" ? providerMeta : aiEnvelope.status}</small>
          </div>
          {ai ? (
            <>
              <p className={styles.summaryCopy}>{ai.incidentSummary}</p>
              <dl className={styles.kvGrid}>
                <div>
                  <dt>Suggested Priority</dt>
                  <dd>{ai.suggestedPriority}</dd>
                </div>
                <div>
                  <dt>Assessed At</dt>
                  <dd>{aiEnvelope.assessedAt ?? "Unavailable"}</dd>
                </div>
              </dl>
              {ai.supportingReasons.length > 0 ? (
                <>
                  <h4 className={styles.subHeading}>Supporting Reasons</h4>
                  <ul className={styles.bulletList}>
                    {ai.supportingReasons.map((reason, idx) => (
                      <li key={idx}>{reason}</li>
                    ))}
                  </ul>
                </>
              ) : null}
              {ai.recommendedConsiderations.length > 0 ? (
                <>
                  <h4 className={styles.subHeading}>Recommended Considerations</h4>
                  <ul className={styles.bulletList}>
                    {ai.recommendedConsiderations.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ul>
                </>
              ) : null}
              {ai.uncertainty.length > 0 ? (
                <p className={styles.limitationNote}>
                  Uncertainty: {ai.uncertainty.join("; ")}
                </p>
              ) : null}

              {ai.knowledgeCitations.length > 0 ? (
                <p className={styles.evidenceMeta}>
                  Grounded SOP refs:{" "}
                  {ai.knowledgeCitations
                    .map((ref) =>
                      ref.relevanceNote
                        ? `${ref.chunkKey} (${ref.relevanceNote})`
                        : ref.chunkKey,
                    )
                    .join(" · ")}
                </p>
              ) : null}

              {teamCandidates.length > 0 ? (
                <div className={styles.teamCandidates}>
                  <span className={styles.headerSub}>
                    Eligible team candidates (click to pre-fill Dispatch team below):
                  </span>
                  {teamCandidates.map((candidate) => {
                    const active = selectedTeamId === candidate.candidateId;
                    const teamMeta = suitableTeamsById.get(candidate.candidateId);
                    return (
                      <button
                        key={candidate.candidateId}
                        type="button"
                        className={styles.teamCandidateButton}
                        aria-pressed={active}
                        onClick={() => onSelectTeam(candidate.candidateId, candidate.label)}
                      >
                        <span className={styles.teamCandidateTitle}>
                          <span>
                            TEAM #{candidate.candidateId} · {candidate.label}
                          </span>
                          <small>{active ? "Pre-filled" : "Select team"}</small>
                        </span>
                        <span className={styles.teamCandidateMeta}>
                          {teamMeta?.statusCode ?? "ACTIVE"}
                          {teamMeta?.distanceMeters != null
                            ? ` · ${Math.round(teamMeta.distanceMeters)}m`
                            : ""}
                          {candidate.rationale ? ` · ${candidate.rationale}` : ""}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {facilityCandidates.length > 0 ? (
                <p className={styles.evidenceMeta}>
                  Grounded facilities:{" "}
                  {facilityCandidates
                    .map((cand) => `${cand.resourceKind} #${cand.candidateId} · ${cand.label}`)
                    .join(" · ")}
                </p>
              ) : null}
            </>
          ) : (
            <p className={styles.limitationNote}>
              {aiEnvelope.reason || "Structured AI output is unavailable for this report."}
            </p>
          )}
          {aiEnvelope.limitations.map((item, idx) => (
            <p key={idx} className={styles.limitationNote}>
              {item}
            </p>
          ))}
        </div>
      ) : null}
    </section>
  );
}
