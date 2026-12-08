"use client";

import { ArrowClockwise } from "@phosphor-icons/react/dist/csr/ArrowClockwise";
import { Lightning } from "@phosphor-icons/react/dist/csr/Lightning";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { useCallback, useEffect, useState } from "react";

import { OperationsClientError, type OperationsClient } from "../lib/operations-client";
import type { OperationsAlert } from "../lib/operations-types";
import type {
  OperationalDispatchDetail,
  ReportIntelligenceResponse,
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
};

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

function summarizeExternalSection(data: Record<string, unknown> | null): string[] {
  if (!data) return [];
  return Object.entries(data)
    .filter(([, value]) => value !== null && value !== undefined && typeof value !== "object")
    .slice(0, 6)
    .map(([key, value]) => `${key}: ${String(value)}`);
}

export function IntelligencePanel({
  alert,
  dispatch,
  client,
  reconciliationVersion,
  intelligenceVersion = 0,
  selectedTeamId,
  onSelectTeam,
}: IntelligencePanelProps) {
  const [data, setData] = useState<ReportIntelligenceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState<"retry" | "direct" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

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
      setNotice(
        `Queued intelligence worker retry (status: ${workItem.status ?? "PENDING"}).`,
      );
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
      setData((previous) => ({
        sosReportId: validReportId,
        sosReference: previous?.sosReference ?? alert.reference,
        sosStatus: previous?.sosStatus ?? alert.status,
        status: (result.assessment?.assessmentStatus as ReportIntelligenceResponse["status"]) ?? previous?.status ?? "AVAILABLE",
        workItem: result.workItem,
        assessment: result.assessment,
      }));
      setNotice(
        result.deduplicated
          ? `Direct backend fallback (${result.executionMode}): existing assessment returned.`
          : `Direct backend fallback (${result.executionMode}) completed.`,
      );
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

  const assessment = data?.assessment ?? null;
  const verification = assessment?.verification ?? null;
  const external = assessment?.externalEvidence ?? null;
  const spatial = assessment?.spatialContext ?? null;
  const aiEnvelope = assessment?.aiAssessment ?? null;
  const ai = aiEnvelope?.assessment ?? null;

  const teamCandidates = ai?.eligibleResourceCandidates.filter(
    (candidate) => candidate.candidateType === "TEAM",
  ) ?? [];

  const weatherFacts = summarizeExternalSection(external?.weather ?? null);
  const seismicFacts = summarizeExternalSection(external?.seismic ?? null);
  const isVerifiedHuman = alert.status.toUpperCase() === "VERIFIED";

  return (
    <section className={styles.panel} aria-label="Automated intelligence assessment">
      <div className={styles.headerRow}>
        <div>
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

      {data?.workItem ? (
        <div className={styles.sectionBox}>
          <div className={styles.sectionTitle}>
            <span>Pipeline Work Item</span>
            <small>
              {data.workItem.executionMode ?? "ASYNC"} · attempts {data.workItem.attemptCount ?? 0}/
              {data.workItem.maxAttempts ?? 3}
            </small>
          </div>
          <dl className={styles.kvGrid}>
            <div>
              <dt>Work Status</dt>
              <dd>{data.workItem.status ?? "Unknown"}</dd>
            </div>
            <div>
              <dt>Updated</dt>
              <dd>{data.workItem.updatedAt ?? "Not recorded"}</dd>
            </div>
          </dl>
          {data.workItem.lastError ? (
            <p className={styles.limitationNote}>{data.workItem.lastError}</p>
          ) : null}
        </div>
      ) : null}

      {verification ? (
        <div className={styles.sectionBox}>
          <div className={styles.sectionTitle}>
            <span>Deterministic Verification</span>
            <small>{assessment?.ruleVersion}</small>
          </div>
          <dl className={styles.kvGrid}>
            <div>
              <dt>Verification State</dt>
              <dd>{verification.verificationState}</dd>
            </div>
            <div>
              <dt>Priority Indicator</dt>
              <dd>{verification.priorityIndicator}</dd>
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
          {verification.supportingReasons.length > 0 ? (
            <ul className={styles.bulletList}>
              {verification.supportingReasons.map((reason, idx) => (
                <li key={idx}>{reason}</li>
              ))}
            </ul>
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
            <span>External Evidence (Open-Meteo + USGS)</span>
            <small>{external.status}</small>
          </div>
          {weatherFacts.length > 0 ? (
            <p className={styles.summaryCopy}>Weather: {weatherFacts.join(" · ")}</p>
          ) : null}
          {seismicFacts.length > 0 ? (
            <p className={styles.summaryCopy}>Seismic: {seismicFacts.join(" · ")}</p>
          ) : null}
          {external.limitations.map((item, idx) => (
            <p key={idx} className={styles.limitationNote}>
              {item}
            </p>
          ))}
        </div>
      ) : null}

      {spatial ? (
        <div className={styles.sectionBox}>
          <div className={styles.sectionTitle}>
            <span>Intelligence Spatial Summary</span>
            <small>{spatial.queryMode ?? "Oracle Spatial"}</small>
          </div>
          <dl className={styles.kvGrid}>
            <div>
              <dt>Nearby Reports</dt>
              <dd>{spatial.nearbyReportCount}</dd>
            </div>
            <div>
              <dt>Suitable Teams</dt>
              <dd>{spatial.suitableTeams.length}</dd>
            </div>
            <div>
              <dt>Nearby Hospitals</dt>
              <dd>{spatial.nearbyHospitals.length}</dd>
            </div>
            <div>
              <dt>Evacuation Centers</dt>
              <dd>{spatial.suitableEvacuationCenters.length}</dd>
            </div>
          </dl>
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
            <span>Knowledge Citations (Oracle Vector RAG)</span>
            <small>{assessment.ragCitations.length} retrieved</small>
          </div>
          {assessment.ragCitations.length === 0 ? (
            <p className={styles.summaryCopy}>No relevant SOP citations matched.</p>
          ) : (
            assessment.ragCitations.map((citation, idx) => (
              <div key={String(citation.chunkId ?? idx)} className={styles.citationItem}>
                <strong>
                  {citation.documentTitle || "SOP Reference"}
                  {citation.sectionTitle ? ` · ${citation.sectionTitle}` : ""}
                </strong>
                <p>{citation.excerpt}</p>
              </div>
            ))
          )}
        </div>
      ) : null}

      {aiEnvelope ? (
        <div className={styles.sectionBox}>
          <div className={styles.sectionTitle}>
            <span>Structured AI Assessment</span>
            <small>
              {aiEnvelope.modelProvider && aiEnvelope.modelName
                ? `${aiEnvelope.modelProvider} · ${aiEnvelope.modelName}`
                : aiEnvelope.status}
            </small>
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
              {ai.recommendedConsiderations.length > 0 ? (
                <ul className={styles.bulletList}>
                  {ai.recommendedConsiderations.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ul>
              ) : null}
              {ai.uncertainty.length > 0 ? (
                <p className={styles.limitationNote}>
                  Uncertainty: {ai.uncertainty.join("; ")}
                </p>
              ) : null}

              {teamCandidates.length > 0 ? (
                <div className={styles.teamCandidates}>
                  <span className={styles.headerSub}>
                    Eligible team candidates (click to pre-fill Dispatch team below):
                  </span>
                  {teamCandidates.map((candidate) => {
                    const active = selectedTeamId === candidate.id;
                    return (
                      <button
                        key={candidate.id}
                        type="button"
                        className={styles.teamCandidateButton}
                        aria-pressed={active}
                        onClick={() => onSelectTeam(candidate.id, candidate.name)}
                      >
                        <span className={styles.teamCandidateTitle}>
                          <span>
                            TEAM #{candidate.id} · {candidate.name}
                          </span>
                          <small>{active ? "Pre-filled" : "Select team"}</small>
                        </span>
                        <span className={styles.teamCandidateMeta}>
                          {candidate.statusCode ?? "ACTIVE"}
                          {candidate.distanceMeters != null
                            ? ` · ${Math.round(candidate.distanceMeters)}m`
                            : ""}
                          {candidate.rationale ? ` · ${candidate.rationale}` : ""}
                        </span>
                      </button>
                    );
                  })}
                </div>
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
