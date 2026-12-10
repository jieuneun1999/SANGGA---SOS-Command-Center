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

import { compactReferences, formatManilaDateTime, humanizeCode } from "../lib/display-format";

import styles from "./intelligence-panel.module.css";

export type IntelligencePanelView = "assessment" | "evidence" | "all";

const COMMITTABLE_PRIORITIES = new Set(["LOW", "MEDIUM", "HIGH", "CRITICAL"]);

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
  /** Which subset to render. Fetching never depends on it, so tab switches cost no request. */
  view?: IntelligencePanelView;
  /** Priority currently committed on the linked incident, or null before one exists. */
  committedPriority?: string | null;
  onUseSuggestedPriority?: (priorityCode: string) => void;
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

const SUMMARY_PREVIEW_CHARS = 280;

function ExpandableText({
  text,
  className = styles.summaryCopy,
  clampClassName = styles.summaryClamped,
  previewChars = SUMMARY_PREVIEW_CHARS,
  showLabel = "Show full summary",
}: {
  text: string;
  className?: string;
  clampClassName?: string;
  previewChars?: number;
  showLabel?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const long = text.length > previewChars;
  return (
    <div>
      <p className={`${className} ${long && !expanded ? clampClassName : ""}`}>{text}</p>
      {long ? (
        <button type="button" className={styles.textToggle} aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
          {expanded ? "Show less" : showLabel}
        </button>
      ) : null}
    </div>
  );
}

type Tone = "good" | "warn" | "bad" | "info" | "neutral";
type EvidenceChip = { label: string; verdict: string; detail: string; tone: Tone };

const TONE_CLASS: Record<Tone, string> = {
  good: styles.toneGood,
  warn: styles.toneWarn,
  bad: styles.toneBad,
  info: styles.toneInfo,
  neutral: styles.toneNeutral,
};

function levelTone(level: string | null | undefined): Tone {
  switch ((level ?? "").toUpperCase()) {
    case "CRITICAL":
    case "HIGH":
      return "bad";
    case "MEDIUM":
    case "MODERATE":
      return "warn";
    case "LOW":
      return "good";
    default:
      return "neutral";
  }
}

function credibilityTone(level: string | null | undefined): Tone {
  const tone = levelTone(level);
  return tone === "bad" ? "good" : tone === "good" ? "bad" : tone;
}

/** One word per evidence source, so an operator can scan the basis of the assessment without reading paragraphs. */
function buildEvidenceChips(data: ReportIntelligenceResponse | null): EvidenceChip[] {
  const assessment = data?.assessment ?? null;
  if (!assessment) return [];
  const verification = assessment.verification;
  const external = assessment.externalEvidence;
  const chips: EvidenceChip[] = [];

  const weather = external?.weather;
  const w = weather?.status === "AVAILABLE" ? weather.normalizedFacts : null;
  if (w) {
    const past3h = w.past3hPrecipitationMm ?? 0;
    const now = w.precipitationMm ?? 0;
    const verdict = past3h >= 15 || now >= 7.5 ? "Heavy rain" : past3h >= 2.5 || now >= 1 ? "Raining" : past3h > 0 || now > 0 ? "Light rain" : "No rain";
    chips.push({ label: "Weather", verdict, detail: `${past3h} mm in the past 3h${w.weatherDescription ? ` · ${w.weatherDescription}` : ""} (Open-Meteo)`, tone: verdict === "Heavy rain" ? "bad" : verdict === "Raining" ? "warn" : "neutral" });
  } else if (weather) {
    chips.push({ label: "Weather", verdict: "No data", detail: "Open-Meteo did not return current conditions.", tone: "neutral" });
  }

  const flood = external?.flood;
  if (flood?.status === "AVAILABLE" && flood.normalizedFacts) {
    const trend = String(flood.normalizedFacts.trend ?? "");
    chips.push({ label: "River level", verdict: humanizeCode(trend, "Unknown"), detail: "River discharge trend from GloFAS.", tone: trend === "RISING" ? "warn" : "neutral" });
  }

  const nearby = verification?.corroborationDetail?.compatibleNearbyReports ?? assessment.spatialContext?.nearbyReportCount ?? null;
  if (nearby !== null) {
    chips.push({ label: "Nearby reports", verdict: nearby === 0 ? "None" : `${nearby} similar`, detail: "Other SOS reports of the same kind close to this one (Oracle Spatial).", tone: nearby >= 2 ? "info" : "neutral" });
  }

  const gdacs = external?.gdacs;
  if (gdacs?.matchStatus === "MATCH_FOUND") {
    chips.push({ label: "Disaster alert", verdict: "Active", detail: "A GDACS regional disaster alert matches this area.", tone: "bad" });
  }
  const quake = (external?.seismic?.normalizedFacts?.events ?? []).find((event) => event.correlationTier === "STRONG_CORRELATION");
  if (quake) {
    chips.push({ label: "Earthquake", verdict: `M${quake.magnitude}`, detail: `${quake.place} (USGS).`, tone: "bad" });
  }

  if (verification) {
    const rules = verification.ruleResults;
    const passed = rules.filter((rule) => rule.outcome === "PASS").length;
    const failed = rules.some((rule) => rule.outcome === "FAIL");
    if (rules.length) {
      chips.push({ label: "Rule checks", verdict: `${passed}/${rules.length} passed`, detail: "Fixed verification rules run before the AI.", tone: failed ? "bad" : passed === rules.length ? "good" : "warn" });
    }
    chips.push({ label: "Credibility", verdict: humanizeCode(verification.credibilityLevel, "Unknown"), detail: `Abuse risk ${humanizeCode(verification.abuseRiskLevel, "unknown").toLowerCase()}.`, tone: credibilityTone(verification.credibilityLevel) });
  }

  chips.push({ label: "Protocols", verdict: assessment.ragCitations.length ? `${assessment.ragCitations.length} matched` : "None matched", detail: "Response SOPs retrieved from Oracle vector search.", tone: assessment.ragCitations.length ? "info" : "neutral" });
  return chips;
}

function uniqueReasons(...lists: (readonly string[] | undefined)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const list of lists) {
    for (const raw of list ?? []) {
      const text = compactReferences(raw).trim();
      const key = text.toLowerCase();
      if (text && !seen.has(key)) {
        seen.add(key);
        out.push(text);
      }
    }
  }
  return out;
}

function AssessmentSkeleton({ label }: { label: string }) {
  return (
    <div className={styles.skeleton} role="status" aria-live="polite">
      <span className={styles.skeletonLabel}>{label}</span>
      <div className={styles.skeletonRow}>
        <span className={styles.skeletonBlock} />
        <span className={styles.skeletonBlock} />
        <span className={styles.skeletonBlock} />
      </div>
      <span className={`${styles.skeletonLine} ${styles.skeletonLineWide}`} />
      <span className={styles.skeletonLine} />
    </div>
  );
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
  view = "all",
  committedPriority = null,
  onUseSuggestedPriority,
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
  const showAssessment = view !== "evidence";
  const showEvidence = view !== "assessment";
  const suggestedCommittable = ai ? COMMITTABLE_PRIORITIES.has(ai.suggestedPriority) : false;

  return (
    <section className={styles.panel} aria-label="Automated intelligence assessment">
      <div className={styles.headerRow}>
        <div className={styles.headerIdentity}>
          <span className={styles.headerTitle}>
            {view === "evidence" ? "Evidence & provenance" : "AI-assisted assessment"}
          </span>
          <span className={styles.headerSub}>
            Advisory only. An operator decides.
          </span>
        </div>
        <div className={styles.headerMeta}>
          <span className={`${styles.statusPill} ${statusToneClass(data?.status ?? "PENDING")}`}>
            {loading && !data ? "Loading" : humanizeCode(data?.status, "Unavailable")}
          </span>
        </div>
      </div>

      <div key={view} className={styles.viewEnter}>
      {loading && !data ? <AssessmentSkeleton label="Loading the latest assessment…" /> : null}
      {actionBusy === "direct" ? <AssessmentSkeleton label="AI is assessing this report…" /> : null}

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

      {showAssessment && validReportId && !assessment && !loading && actionBusy !== "direct" ? (
        <div className={styles.summaryCard}>
          <strong className={styles.summaryEmptyTitle}>No AI assessment yet</strong>
          <p className={styles.summaryCopy}>
            The background worker has not assessed this report yet. Run it now to pull weather, river, nearby-report and protocol evidence. It takes about 10 to 30 seconds.
          </p>
          <button
            type="button"
            className={`${styles.actionButton} ${styles.actionButtonPrimary}`}
            disabled={actionBusy !== null}
            onClick={() => void handleRunDirect()}
          >
            <Lightning size={14} aria-hidden="true" />
            Assess now
          </button>
        </div>
      ) : null}

      {showAssessment && (verification || ai) ? (
        <div className={styles.summaryCard}>
          <div className={styles.summaryTop}>
            <div className={styles.summaryLevel}>
              <span>Severity</span>
              <strong className={`${styles.levelBadge} ${TONE_CLASS[levelTone(verification?.urgencyLevel ?? ai?.suggestedPriority)]}`}>
                {humanizeCode(verification?.urgencyLevel ?? ai?.suggestedPriority, "Pending")}
              </strong>
            </div>
            <div className={styles.summaryLevel}>
              <span>AI suggests</span>
              <strong className={`${styles.levelBadge} ${TONE_CLASS[levelTone(ai?.suggestedPriority)]}`}>
                {ai ? humanizeCode(ai.suggestedPriority) : "Unavailable"}
              </strong>
            </div>
            <div className={styles.summaryLevel}>
              <span>Set by operator</span>
              <strong className={`${styles.levelBadge} ${committedPriority ? TONE_CLASS[levelTone(committedPriority)] : styles.toneNeutral}`}>
                {committedPriority ? humanizeCode(committedPriority) : "Not set"}
              </strong>
            </div>
            {suggestedCommittable && onUseSuggestedPriority && ai && ai.suggestedPriority !== committedPriority ? (
              <button type="button" className={styles.actionButton} onClick={() => onUseSuggestedPriority(ai.suggestedPriority)}>
                Use {humanizeCode(ai.suggestedPriority)}
              </button>
            ) : null}
          </div>

          {ai?.incidentSummary ? (
            <ExpandableText text={compactReferences(ai.incidentSummary)} previewChars={220} />
          ) : null}

          {(() => {
            const reasons = uniqueReasons(ai?.supportingReasons, verification?.supportingReasons).slice(0, 3);
            const caution = uniqueReasons(ai?.uncertainty, verification?.missingEvidence)[0];
            return reasons.length || caution ? (
              <div className={styles.whyBlock}>
                <span className={styles.whyTitle}>Why this rating</span>
                {reasons.length ? (
                  <ul className={styles.bulletList}>
                    {reasons.map((reason, idx) => <li key={idx}>{reason}</li>)}
                  </ul>
                ) : null}
                {caution ? <p className={styles.cautionLine}><WarningCircle size={13} aria-hidden="true" /> {caution}</p> : null}
              </div>
            ) : null;
          })()}

          {(() => {
            const chips = buildEvidenceChips(data);
            return chips.length ? (
              <div>
                <span className={styles.whyTitle}>Evidence used</span>
                <ul className={styles.evidenceChips} aria-label="Evidence used in this assessment">
                  {chips.map((chip) => (
                    <li key={chip.label} title={chip.detail}>
                      <span>{chip.label}</span>
                      <strong className={`${styles.badgePill} ${TONE_CLASS[chip.tone]}`}>{chip.verdict}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null;
          })()}
        </div>
      ) : null}

      {showAssessment && ai && teamCandidates.length > 0 ? (
        <div className={styles.teamCandidates}>
          <span className={styles.whyTitle}>Suggested teams · select one to pre-fill Dispatch</span>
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
                  {humanizeCode(teamMeta?.statusCode ?? "ACTIVE")}
                  {teamMeta?.distanceMeters != null
                    ? ` · ${Math.round(teamMeta.distanceMeters)} m`
                    : ""}
                  {candidate.rationale ? ` · ${candidate.rationale}` : ""}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      {showAssessment ? (
      <details className={styles.detailsDisclosure}>
        <summary>Details · rule checks, sources and diagnostics</summary>
        <div className={styles.detailsBody}>
        <ul className={styles.authorityChips} aria-label="Decision authority status">
          <li className={styles.chipAdvisory}>
            <span>Automated Assessment (Advisory)</span>
            <strong>Non-binding</strong>
          </li>
          <li className={isVerifiedHuman ? styles.chipDone : undefined}>
            <span>Human Verification</span>
            <strong>{isVerifiedHuman ? "Confirmed (VERIFIED)" : `Pending (${alert.status})`}</strong>
          </li>
          <li
            className={
              dispatch && ["APPROVED", "EN_ROUTE", "ARRIVED", "COMPLETED"].includes(dispatch.statusCode)
                ? styles.chipDone
                : undefined
            }
          >
            <span>Approved Dispatch</span>
            <strong>{humanDispatchState(dispatch)}</strong>
          </li>
        </ul>


      {showAssessment && (verification || ai) ? (
        <div className={styles.sectionBox}>
          <div className={styles.sectionTitle}>
            <span>Priority</span>
            <small>Three separate signals — only the committed value drives operations</small>
          </div>
          <dl className={styles.priorityStrip}>
            <div>
              <dt>Deterministic urgency</dt>
              <dd>{verification ? humanizeCode(verification.urgencyLevel) : "Pending"}</dd>
              <small>
                {verification
                  ? `Rule indicator: ${humanizeCode(verification.priorityIndicator)}`
                  : "Rules have not run"}
              </small>
            </div>
            <div>
              <dt>AI suggested priority</dt>
              <dd>{ai ? humanizeCode(ai.suggestedPriority) : "Unavailable"}</dd>
              <small>Advisory · non-binding</small>
            </div>
            <div>
              <dt>Committed incident priority</dt>
              <dd>{committedPriority ? humanizeCode(committedPriority) : "Not set"}</dd>
              <small>{committedPriority ? "Set by an operator" : "No incident linked yet"}</small>
            </div>
          </dl>
          {suggestedCommittable &&
          onUseSuggestedPriority &&
          ai &&
          ai.suggestedPriority !== committedPriority ? (
            <button
              type="button"
              className={styles.actionButton}
              onClick={() => onUseSuggestedPriority(ai.suggestedPriority)}
            >
              Use suggested priority ({humanizeCode(ai.suggestedPriority)})
            </button>
          ) : null}
        </div>
      ) : null}

      {showAssessment && aiEnvelope ? (
        <div className={styles.sectionBox}>
          <div className={styles.sectionTitle}>
            <span>AI summary</span>
            <small>{providerMeta !== "Unavailable" ? providerMeta : aiEnvelope.status}</small>
          </div>
          {ai ? (
            <>
              <ExpandableText text={compactReferences(ai.incidentSummary)} />
              <p className={styles.evidenceMeta}>
                Assessed {formatManilaDateTime(aiEnvelope.assessedAt, "time not recorded")}
              </p>
              {ai.recommendedConsiderations.length > 0 ? (
                <>
                  <h4 className={styles.subHeading}>Recommended review</h4>
                  <ul className={styles.bulletList}>
                    {ai.recommendedConsiderations.slice(0, 2).map((step, idx) => (
                      <li key={idx}>{compactReferences(step)}</li>
                    ))}
                  </ul>
                  {ai.recommendedConsiderations.length > 2 ? (
                    <details className={styles.disclosure}>
                      <summary>{ai.recommendedConsiderations.length - 2} more review steps</summary>
                      <ul className={styles.bulletList}>
                        {ai.recommendedConsiderations.slice(2).map((step, idx) => (
                          <li key={idx}>{compactReferences(step)}</li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                </>
              ) : null}
              {ai.uncertainty.length > 0 ? (
                <ExpandableText
                  text={`Uncertainty: ${compactReferences(ai.uncertainty.join("; "))}`}
                  className={styles.limitationNote}
                  clampClassName={styles.noteClamped}
                  previewChars={160}
                  showLabel="Show all uncertainty notes"
                />
              ) : null}
              {ai.supportingReasons.length > 0 || ai.knowledgeCitations.length > 0 || facilityCandidates.length > 0 || aiEnvelope.limitations.length > 0 ? (
                <details className={styles.disclosure}>
                  <summary>Why the model suggested this</summary>
                  {ai.supportingReasons.length > 0 ? (
                    <ul className={styles.bulletList}>
                      {ai.supportingReasons.map((reason, idx) => (
                        <li key={idx}>{reason}</li>
                      ))}
                    </ul>
                  ) : null}
                  {ai.knowledgeCitations.length > 0 ? (
                    <p className={styles.evidenceMeta}>
                      Grounded SOP refs:{" "}
                      {ai.knowledgeCitations
                        .map((ref) => (ref.relevanceNote ? `${ref.chunkKey} (${ref.relevanceNote})` : ref.chunkKey))
                        .join(" · ")}
                    </p>
                  ) : null}
                  {facilityCandidates.length > 0 ? (
                    <p className={styles.evidenceMeta}>
                      Grounded facilities:{" "}
                      {facilityCandidates.map((cand) => `${cand.resourceKind} #${cand.candidateId} · ${cand.label}`).join(" · ")}
                    </p>
                  ) : null}
                  {aiEnvelope.limitations.map((item, idx) => (
                    <p key={idx} className={styles.evidenceMeta}>
                      {item}
                    </p>
                  ))}
                </details>
              ) : null}


            </>
          ) : (
            <>
              <p className={styles.limitationNote}>
                {aiEnvelope.reason || "Structured AI output is unavailable for this report."}
              </p>
              {aiEnvelope.limitations.map((item, idx) => (
                <p key={idx} className={styles.limitationNote}>
                  {item}
                </p>
              ))}
            </>
          )}
        </div>
      ) : null}

      {showAssessment && verification ? (
        <div className={styles.sectionBox}>
          <div className={styles.sectionTitle}>
            <span>Deterministic Verification</span>
            <small>{verification.ruleVersion || assessment?.ruleVersion}</small>
          </div>
          <dl className={styles.indicatorGrid}>
            <div>
              <dt>Urgency</dt>
              <dd>{humanizeCode(verification.urgencyLevel)}</dd>
            </div>
            <div>
              <dt>Credibility</dt>
              <dd>{humanizeCode(verification.credibilityLevel)}</dd>
            </div>
            <div>
              <dt>Abuse risk</dt>
              <dd>{humanizeCode(verification.abuseRiskLevel)}</dd>
            </div>
            <div>
              <dt>Evidence quality</dt>
              <dd>{humanizeCode(verification.evidenceQuality, "Unspecified")}</dd>
            </div>
          </dl>
          <p className={styles.evidenceMeta}>
            Rule verdict: <strong>{humanizeCode(verification.verificationState)}</strong>
          </p>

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
            <details className={styles.disclosure}>
              <summary>
                Corroboration · {verification.corroborationDetail.compatibleNearbyReports} compatible nearby report
                {verification.corroborationDetail.compatibleNearbyReports === 1 ? "" : "s"}
              </summary>
              <p className={styles.evidenceMeta}>
                {verification.corroborationDetail.ignoredUnrelatedReports} unrelated ignored ·{" "}
                {verification.corroborationDetail.deduplicatedReports} retries deduplicated.{" "}
                {verification.corroborationDetail.independenceNote}
              </p>
            </details>
          ) : null}

          {verification.missingEvidence.length > 0 ? (
            <p className={styles.limitationNote}>
              Missing evidence: {verification.missingEvidence.join("; ")}
            </p>
          ) : null}

          {verification.ruleResults.length > 0 ? (
            <details className={styles.disclosure}>
              <summary>
                Rule checks ({verification.ruleResults.length})
              </summary>
              <ul className={styles.ruleList}>
                {verification.ruleResults.map((rule, idx) => (
                  <li key={`${rule.ruleId}-${idx}`} className={styles.ruleRow}>
                    <div className={styles.ruleHeader}>
                      <span className={styles.ruleTitle}>
                        {rule.label}
                        <span className={styles.ruleId}>({rule.ruleId})</span>
                      </span>
                      <span className={`${styles.badgePill} ${pillToneClass(rule.outcome)}`}>
                        {humanizeCode(rule.outcome)}
                      </span>
                    </div>
                    {rule.detail ? <p className={styles.ruleDetail}>{rule.detail}</p> : null}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}

          {verification.supportingReasons.length > 0 ? (
            <details className={styles.disclosure}>
              <summary>Supporting reasons ({verification.supportingReasons.length})</summary>
              <ul className={styles.bulletList}>
                {verification.supportingReasons.map((reason, idx) => (
                  <li key={idx}>{reason}</li>
                ))}
              </ul>
            </details>
          ) : null}
        </div>
      ) : null}

        <details className={styles.disclosure}>
          <summary>Technical diagnostics</summary>
          <dl className={styles.kvGrid}>
            <div>
              <dt>Pipeline / Assessment</dt>
              <dd>
                {workItem
                  ? `${humanizeCode(workItem.statusCode)}${assessment ? ` · ${humanizeCode(assessment.assessmentStatus)}` : ""}`
                  : humanizeCode(assessment?.assessmentStatus ?? data?.status, "Unknown")}
              </dd>
            </div>
            <div>
              <dt>Execution</dt>
              <dd>
                {workItem
                  ? `${humanizeCode(workItem.executionMode ?? "QUEUE")} · attempt ${workItem.attemptCount}/${workItem.maxAttempts}`
                  : "No work item"}
              </dd>
            </div>
            <div>
              <dt>Assessed at</dt>
              <dd>{formatManilaDateTime(aiEnvelope?.assessedAt ?? assessment?.assessedAt, "Pending")}</dd>
            </div>
            <div>
              <dt>AI provider &amp; prompt</dt>
              <dd>{providerMeta}</dd>
            </div>
          </dl>
          {workItem?.leaseOwner || workItem?.updatedAt ? (
            <p className={styles.evidenceMeta}>
              {workItem.leaseOwner
                ? `Lease: ${workItem.leaseOwner}${workItem.leaseExpiresAt ? ` (expires ${formatManilaDateTime(workItem.leaseExpiresAt)})` : ""}`
                : `Updated: ${formatManilaDateTime(workItem.updatedAt)}`}
            </p>
          ) : null}
          {workItem?.lastError ? (
            <p className={styles.limitationNote}>{workItem.lastError}</p>
          ) : null}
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
            Direct Backend Fallback runs synchronous verification, evidence, spatial, RAG, and advisory AI assessment when n8n is offline. Each run may call the paid model; use it only when the queue is stalled.
          </p>
        </details>
        </div>
      </details>
      ) : null}

      {showEvidence && external ? (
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

      {showEvidence && spatial ? (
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

      {showEvidence && assessment ? (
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
                <details className={styles.disclosure}>
                  <summary>Show cited passage</summary>
                  <p>{citation.chunkText}</p>
                </details>
              </div>
            ))
          )}
        </div>
      ) : null}

      </div>
    </section>
  );
}
