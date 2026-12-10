"use client";

import { useEffect, useMemo, useState } from "react";

import type { OperationsClient } from "../lib/operations-client";
import { OperationsClientError } from "../lib/operations-client";
import type { OperationsAlert } from "../lib/operations-types";
import { capabilityForIncidentType } from "../lib/operational-capability";
import { compactReferences, formatDistance, formatManilaDateTime, formatQuantity, humanizeCode } from "../lib/display-format";
import { nextIncidentStatus } from "../lib/incidents-workspace-model";
import type {
  OperationalDispatchDetail,
  OperationalIncidentDetail,
  OperationalInventory,
  OperationalSpatialContext,
  OperationalSnapshot,
  OperatorSession,
} from "../lib/operational-types";

import { IntelligencePanel, type IntelligencePanelView } from "./intelligence-panel";
import styles from "../app/page.module.css";

type OperationalWorkspaceProps = {
  alert: OperationsAlert;
  client: OperationsClient;
  session: OperatorSession | null;
  snapshot: OperationalSnapshot | null;
  loading: boolean;
  reconciliationVersion: number;
  intelligenceVersion?: number;
  onOpenLogin: () => void;
  onRefresh: () => Promise<void>;
};

function safeError(error: unknown): string {
  return error instanceof OperationsClientError
    ? error.message
    : "The operational action was not completed.";
}

function numberValue(value: string): number | null {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

/** Groups holdings by holder for the reservation picker, with the dispatched team's own stock first. */
function groupHoldingsByHolder(items: OperationalInventory[], teamCode: string | null) {
  const groups = new Map<string, { label: string; own: boolean; items: OperationalInventory[] }>();
  for (const item of items) {
    const own = Boolean(teamCode) && item.holderCode === teamCode;
    const label = own ? `${item.holderName} (dispatched team)` : item.holderName;
    const group = groups.get(label) ?? { label, own, items: [] };
    group.items.push(item);
    groups.set(label, group);
  }
  return [...groups.values()].sort((a, b) => Number(b.own) - Number(a.own) || a.label.localeCompare(b.label));
}

const PRIORITY_CODES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;

type WorkspaceTab = "assessment" | "evidence" | "dispatch";

const WORKSPACE_TABS: { id: WorkspaceTab; label: string }[] = [
  { id: "assessment", label: "Assessment" },
  { id: "evidence", label: "Evidence" },
  { id: "dispatch", label: "Dispatch" },
];

/** How the team list was produced: the incident's required capability, a fallback without it, or no requirement. */
type TeamFilterMode = { requiredCapability: string | null; fallback: boolean };

function dispatchActionLabel(status: string): string {
  switch (status) {
    case "RECOMMENDED":
      return "APPROVE DISPATCH";
    case "APPROVED":
      return "MARK EN ROUTE";
    case "EN_ROUTE":
      return "MARK ARRIVED";
    case "ARRIVED":
      return "COMPLETE DISPATCH";
    default:
      return "DISPATCH COMPLETE";
  }
}

const OPEN_DISPATCH_STATUSES = new Set(["RECOMMENDED", "APPROVED", "EN_ROUTE", "ARRIVED"]);

/** The dispatch to show for an incident: an open one first, else the latest completed. Cancelled ones never block a new recommendation. */
function currentDispatchFor<T extends { incidentId: number; dispatchId: number; statusCode: string }>(dispatches: readonly T[], incidentId: number): T | undefined {
  const mine = dispatches.filter((candidate) => candidate.incidentId === incidentId).sort((a, b) => b.dispatchId - a.dispatchId);
  return mine.find((candidate) => OPEN_DISPATCH_STATUSES.has(candidate.statusCode)) ?? mine.find((candidate) => candidate.statusCode === "COMPLETED");
}

export function OperationalWorkspace({
  alert,
  client,
  session,
  snapshot,
  loading,
  reconciliationVersion,
  intelligenceVersion = 0,
  onOpenLogin,
  onRefresh,
}: OperationalWorkspaceProps) {
  const [incidentId, setIncidentId] = useState<number | null>(null);
  const [incident, setIncident] = useState<OperationalIncidentDetail | null>(null);
  const [dispatch, setDispatch] = useState<OperationalDispatchDetail | null>(null);
  const [teamId, setTeamId] = useState<number | null>(null);
  const [responderId, setResponderId] = useState<number | null>(null);
  const [vehicleId, setVehicleId] = useState<number | null>(null);
  const [inventoryId, setInventoryId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  // No default: an operator must choose a priority deliberately.
  const [priority, setPriority] = useState("");
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("assessment");
  const [teamFilter, setTeamFilter] = useState<TeamFilterMode>({ requiredCapability: null, fallback: false });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [spatialContext, setSpatialContext] = useState<OperationalSpatialContext | null>(null);
  const [spatialLoading, setSpatialLoading] = useState(false);
  const [spatialError, setSpatialError] = useState<string | null>(null);

  const spatialCoordinates = incident?.coordinates ?? {
    latitude: alert.latitude,
    longitude: alert.longitude,
  };
  const hasSpatialCoordinates =
    typeof spatialCoordinates.latitude === "number" &&
    typeof spatialCoordinates.longitude === "number" &&
    Number.isFinite(spatialCoordinates.latitude) &&
    Number.isFinite(spatialCoordinates.longitude);
  const visibleSpatialContext = session && hasSpatialCoordinates ? spatialContext : null;
  const visibleSpatialError = !session
    ? null
    : !hasSpatialCoordinates
      ? "Oracle Spatial context is unavailable because this report has no valid coordinates."
      : spatialError;
  const visibleSpatialLoading = session && hasSpatialCoordinates ? spatialLoading : false;

  const selectedTeam = useMemo(
    () => visibleSpatialContext?.suitableTeams.find((candidate) => candidate.teamId === teamId) ?? null,
    [teamId, visibleSpatialContext?.suitableTeams],
  );
  const responders = useMemo(
    () =>
      (snapshot?.responders ?? []).filter(
        (candidate) => teamId !== null && candidate.statusCode === "AVAILABLE" && candidate.teamId === teamId,
      ),
    [snapshot?.responders, teamId],
  );
  const vehicles = useMemo(
    () =>
      (snapshot?.vehicles ?? []).filter(
        (candidate) => teamId !== null && candidate.statusCode === "AVAILABLE" && candidate.teamId === teamId,
      ),
    [snapshot?.vehicles, teamId],
  );
  const reservableAllocations = (dispatch?.resourceAllocations ?? []).filter(
    (allocation) => allocation.statusCode === "RESERVED" && allocation.quantityReserved > allocation.quantityIssued,
  );

  const suitableTeams = visibleSpatialContext?.suitableTeams ?? [];

  useEffect(() => {
    if (!session || !hasSpatialCoordinates) return;

    let cancelled = false;
    const latitude = spatialCoordinates.latitude as number;
    const longitude = spatialCoordinates.longitude as number;
    void (async () => {
      await Promise.resolve();
      if (cancelled) return;

      setSpatialLoading(true);
      setSpatialError(null);
      const candidateIncident = incident;
      const capabilityCode = capabilityForIncidentType(candidateIncident?.incidentTypeCode);
      try {
        const [barangay, nearbyIncidents, suitableTeamsResult, hospitals, evacuationCenters] = await Promise.all([
          client.resolveBarangay({ latitude, longitude }),
          client.fetchNearbyIncidents({ latitude, longitude }),
          candidateIncident
            ? client
                .fetchSuitableTeams({ incidentId: candidateIncident.incidentId, capabilityCode })
                .then(async (qualified) => {
                  if (qualified.length > 0 || !capabilityCode) {
                    return { teams: qualified, fallback: false };
                  }
                  // No team holds the required capability: offer nearby teams, clearly marked as fallback.
                  const fallbackTeams = await client.fetchSuitableTeams({
                    incidentId: candidateIncident.incidentId,
                  });
                  return { teams: fallbackTeams, fallback: fallbackTeams.length > 0 };
                })
            : Promise.resolve({ teams: [], fallback: false }),
          candidateIncident
            ? client.fetchNearbyHospitals({ incidentId: candidateIncident.incidentId })
            : Promise.resolve([]),
          candidateIncident
            ? client.fetchSuitableEvacuationCenters({
                incidentId: candidateIncident.incidentId,
                requiredCapacity: Math.max(
                  1,
                  candidateIncident.linkedReports.reduce(
                    (total, report) => total + (report.peopleCount ?? 0),
                    0,
                  ),
                ),
              })
            : Promise.resolve([]),
        ]);

        if (!cancelled) {
          setSpatialContext({
            barangay,
            nearbyIncidents,
            suitableTeams: suitableTeamsResult.teams,
            hospitals,
            evacuationCenters,
          });
          setTeamFilter({ requiredCapability: capabilityCode ?? null, fallback: suitableTeamsResult.fallback });
        }
      } catch (spatialFailure) {
        if (!cancelled) {
          setSpatialContext(null);
          setSpatialError(safeError(spatialFailure));
        }
      } finally {
        if (!cancelled) setSpatialLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [client, hasSpatialCoordinates, incident, reconciliationVersion, session, spatialCoordinates.latitude, spatialCoordinates.longitude]);

  // A report that is already linked reopens on its incident instead of offering to create a duplicate.
  const linkedIncidentId =
    snapshot?.incidents.find((candidate) => candidate.linkedReportIds?.some((reportId) => String(reportId) === alert.id))?.incidentId ?? null;
  useEffect(() => {
    if (incidentId === null && linkedIncidentId !== null) setIncidentId(linkedIncidentId);
  }, [incidentId, linkedIncidentId]);

  useEffect(() => {
    if (!session || incidentId === null) return;
    let cancelled = false;
    void Promise.all([
      client.fetchIncidentDetail(incidentId),
      currentDispatchFor(snapshot?.dispatches ?? [], incidentId)?.dispatchId ?? (dispatch?.statusCode === "CANCELLED" ? undefined : dispatch?.dispatchId),
    ])
      .then(async ([detail, dispatchId]) => {
        if (cancelled) return;
        setIncident(detail);
        setPriority(detail.priorityCode);
        setDispatch(dispatchId ? await client.fetchDispatchDetail(dispatchId) : null);
      })
      .catch((refreshFailure) => {
        if (!cancelled) setError(safeError(refreshFailure));
      });
    return () => {
      cancelled = true;
    };
  }, [client, dispatch?.dispatchId, incidentId, reconciliationVersion, session, snapshot?.dispatches]);

  async function runAction(action: () => Promise<void>, successMessage: string) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await action();
      await onRefresh();
      setMessage(successMessage);
    } catch (actionError) {
      if (actionError instanceof OperationsClientError && (actionError.status === 409 || actionError.status === 423)) {
        try {
          await onRefresh();
        } catch {
          // Preserve the original conflict message when reconciliation itself fails.
        }
      }
      setError(safeError(actionError));
    } finally {
      setBusy(false);
    }
  }

  async function loadIncident(id: number) {
    setBusy(true);
    setError(null);
    try {
      setIncidentId(id);
      const detail = await client.fetchIncidentDetail(id);
      setIncident(detail);
      setPriority(detail.priorityCode);
      const existing = currentDispatchFor(snapshot?.dispatches ?? [], detail.incidentId);
      setDispatch(existing ? await client.fetchDispatchDetail(existing.dispatchId) : null);
    } catch (loadError) {
      setError(safeError(loadError));
    } finally {
      setBusy(false);
    }
  }

  if (!session) {
    return (
      <section className={styles.operationalWorkspace} aria-label="Operational controls">
        <div className={styles.operationalHeader}>
          <div>
            <span className={styles.eyebrow}>COMMAND AUTHORITY</span>
            <strong>Oracle operational controls</strong>
          </div>
          <span className={styles.controlState}>LOCKED</span>
        </div>
        <p className={styles.operationalHint}>
          Sign in as an operator to create incidents, inspect dispatch candidates, and commit response actions.
        </p>
        <button className={styles.primaryAction} type="button" onClick={onOpenLogin}>
          SIGN IN TO OPERATIONS
        </button>
      </section>
    );
  }

  if (loading || !snapshot) {
    return (
      <section className={styles.operationalWorkspace} aria-label="Operational controls">
        <div className={styles.operationalHeader}>
          <div>
            <span className={styles.eyebrow}>COMMAND AUTHORITY</span>
            <strong>Loading committed state…</strong>
          </div>
          <span className={styles.controlState}>SYNCING</span>
        </div>
      </section>
    );
  }

  const matchingIncidents = snapshot.incidents.filter((candidate) => candidate.statusCode !== "CLOSED");
  const activeDispatch = dispatch;
  const selectedInventory = snapshot.inventory.find((candidate) => candidate.inventoryId === inventoryId);
  const reservableInventory = snapshot.inventory.filter((item) => item.availableQuantity > 0);
  const legalNextStatus = incident ? nextIncidentStatus(incident.statusCode) : null;
  const panelView: IntelligencePanelView = activeTab === "evidence" ? "evidence" : "assessment";
  const reportedAt = alert.reportedAt ?? alert.receivedAt ?? null;
  const teamLabel = (candidate: (typeof suitableTeams)[number]) => {
    const qualification = teamFilter.fallback
      ? "Fallback · capability not verified"
      : candidate.capabilityCode
        ? `Qualified · ${humanizeCode(candidate.capabilityCode)}`
        : "General response";
    return `${candidate.teamCode} · ${candidate.teamName} — ${qualification} · ${candidate.availableResponderCount} ready · ${formatDistance(candidate.distanceMeters)}`;
  };
  const quantityOverAvailable = Boolean(selectedInventory && quantity > selectedInventory.availableQuantity);

  function selectTeam(next: number | null) {
    setTeamId(next);
    setResponderId(null);
    setVehicleId(null);
  }

  return (
    <section className={styles.operationalWorkspace} aria-label="Operational controls">
      <div className={styles.operationalHeader}>
        <div>
          <span className={styles.eyebrow}>REPORT {compactReferences(alert.reference)}</span>
          <strong>
            {humanizeCode(alert.emergencyType)} · {alert.peopleCount} {alert.peopleCount === 1 ? "person" : "people"}
          </strong>
          <small className={styles.controlMeta}>
            {humanizeCode(alert.status)} · reported {formatManilaDateTime(reportedAt, "time not recorded")}
            {incident ? ` · ${incident.incidentReference} (${humanizeCode(incident.statusCode)}, ${humanizeCode(incident.priorityCode)})` : " · no incident yet"}
          </small>
        </div>
        <span className={styles.controlState}>ORACLE · {session.user.role === "OPERATOR" ? "DISPATCHER" : session.user.role}</span>
      </div>

      <div className={styles.workspaceTabs} role="tablist" aria-label="Report workspace views">
        {WORKSPACE_TABS.map((tab) => (
          <button
            key={tab.id}
            id={`ops-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`ops-panel-${tab.id}`}
            className={styles.workspaceTab}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
            {tab.id === "dispatch" && activeDispatch ? <small>{humanizeCode(activeDispatch.statusCode)}</small> : null}
          </button>
        ))}
      </div>

      {error ? <p className={styles.operationalError} role="alert">{error}</p> : null}
      {message ? <p className={styles.operationalSuccess} role="status">{message}</p> : null}

      {/* The panel stays mounted across tabs so switching views never refetches or re-runs inference. */}
      <div
        id={activeTab === "dispatch" ? undefined : `ops-panel-${activeTab}`}
        role={activeTab === "dispatch" ? undefined : "tabpanel"}
        aria-labelledby={activeTab === "dispatch" ? undefined : `ops-tab-${activeTab}`}
        hidden={activeTab === "dispatch"}
      >
        <IntelligencePanel
          alert={alert}
          dispatch={activeDispatch}
          client={client}
          reconciliationVersion={reconciliationVersion}
          intelligenceVersion={intelligenceVersion}
          selectedTeamId={teamId}
          view={panelView}
          committedPriority={incident?.priorityCode ?? null}
          onUseSuggestedPriority={(code) => {
            setPriority(code);
            setActiveTab("dispatch");
            setMessage(
              incident
                ? `Suggested priority ${humanizeCode(code)} selected. Review it and press Set priority to commit.`
                : `Suggested priority ${humanizeCode(code)} selected for the new incident. Nothing is committed yet.`,
            );
          }}
          onSelectTeam={(candidateId, candidateName) => {
            selectTeam(candidateId);
            setActiveTab("dispatch");
            setMessage(`Advisory candidate ${candidateName} pre-filled. Review it and commit manually.`);
          }}
        />

        {activeTab === "evidence" ? (
          <div className={styles.controlSection}>
            <div className={styles.controlSectionTitle}>
              <span>LIVE ORACLE SPATIAL</span>
              <small>{visibleSpatialLoading ? "Querying Oracle" : visibleSpatialContext ? "Authoritative" : "Unavailable"}</small>
            </div>
            {visibleSpatialLoading ? <p className={styles.controlMeta}>Resolving location-aware operational context…</p> : null}
            {visibleSpatialError ? <p className={styles.operationalError} role="alert">{visibleSpatialError}</p> : null}
            {!incident && !visibleSpatialLoading ? (
              <p className={styles.controlMeta}>Team, hospital and evacuation-center candidates appear once an incident is created or linked.</p>
            ) : null}
            {visibleSpatialContext ? (
              <div className={styles.spatialGrid}>
                <div className={styles.spatialCard}>
                  <span className={styles.detailLabel}>Barangay containment</span>
                  <strong>{visibleSpatialContext.barangay?.matchStatus === "MATCH" ? visibleSpatialContext.barangay.barangayDisplayName : humanizeCode(visibleSpatialContext.barangay?.matchStatus, "Unavailable")}</strong>
                  <small>{visibleSpatialContext.barangay?.matchStatus === "NO_BOUNDARY_DATA" ? "Authoritative polygon data is not installed; no boundary inferred." : visibleSpatialContext.barangay?.districtNo ? `District ${visibleSpatialContext.barangay.districtNo}` : "Oracle Spatial result"}</small>
                </div>
                <div className={styles.spatialCard}>
                  <span className={styles.detailLabel}>Nearby incidents</span>
                  <strong>{visibleSpatialContext.nearbyIncidents.length}</strong>
                  <small>{visibleSpatialContext.nearbyIncidents.length ? visibleSpatialContext.nearbyIncidents.map((candidate) => `${compactReferences(candidate.incidentReference)} · ${formatDistance(candidate.distanceMeters)}`).join(" · ") : "No nearby incidents returned."}</small>
                </div>
                <div className={styles.spatialCard}>
                  <span className={styles.detailLabel}>Suitable teams</span>
                  <strong>{visibleSpatialContext.suitableTeams.length}</strong>
                  <small>
                    {teamFilter.fallback
                      ? `No team holds ${humanizeCode(teamFilter.requiredCapability)}; nearest teams shown as fallback.`
                      : visibleSpatialContext.suitableTeams.length
                        ? "Ranked by capability, availability and distance."
                        : "No suitable team candidates returned."}
                  </small>
                </div>
                <div className={styles.spatialCard}>
                  <span className={styles.detailLabel}>Facilities</span>
                  <strong>{visibleSpatialContext.hospitals.length} hospitals · {visibleSpatialContext.evacuationCenters.length} evacuation centers</strong>
                  <small>{visibleSpatialContext.hospitals[0] ? `${visibleSpatialContext.hospitals[0].hospitalName} · ${formatDistance(visibleSpatialContext.hospitals[0].distanceMeters)}` : "No hospital candidate returned."}</small>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {activeTab === "dispatch" ? (
        <div id="ops-panel-dispatch" role="tabpanel" aria-labelledby="ops-tab-dispatch" className={`${styles.controlStack} rc-view-enter`}>
          <div className={styles.controlSection}>
            <div className={styles.controlSectionTitle}>
              <span>01 · INCIDENT</span>
              <small>{incident ? humanizeCode(incident.statusCode) : "Not created"}</small>
            </div>
            {!incident ? (
              <div className={styles.controlStack}>
                <label className={styles.controlField}>
                  <span>Priority <em>required</em></span>
                  <select aria-label="Priority for new incident" value={priority} onChange={(event) => setPriority(event.target.value)}>
                    <option value="">Choose priority…</option>
                    {PRIORITY_CODES.map((value) => <option key={value} value={value}>{humanizeCode(value)}</option>)}
                  </select>
                </label>
                <button
                  className={styles.primaryAction}
                  type="button"
                  disabled={busy || !priority}
                  onClick={() =>
                    void runAction(async () => {
                      const reportId = numberValue(alert.id);
                      if (!reportId) {
                        throw new OperationsClientError("This report does not have a valid Oracle identifier yet.", 400);
                      }
                      const created = await client.createIncidentFromReport({
                        sosReportId: reportId,
                        title: `${humanizeCode(alert.emergencyType)} response · ${alert.reference}`,
                        summary: alert.description ?? null,
                        priorityCode: priority,
                      });
                      setIncident(created);
                      setIncidentId(created.incidentId);
                      setPriority(created.priorityCode);
                    }, "Incident created and linked to this report.")
                  }
                >
                  CREATE INCIDENT FROM REPORT
                </button>
                {!priority ? <p className={styles.controlMeta}>Choose a priority first. Use the Assessment tab to adopt the AI suggestion deliberately.</p> : null}
                <div className={styles.controlRow}>
                  <select
                    aria-label="Existing incident"
                    value={incidentId ?? ""}
                    onChange={(event) => {
                      const next = numberValue(event.target.value);
                      if (next) void loadIncident(next);
                    }}
                  >
                    <option value="">Or link to an existing incident…</option>
                    {matchingIncidents.map((candidate) => (
                      <option key={candidate.incidentId} value={candidate.incidentId}>
                        {compactReferences(candidate.incidentReference)} · {humanizeCode(candidate.statusCode)}
                      </option>
                    ))}
                  </select>
                  <button
                    className={styles.secondaryAction}
                    type="button"
                    disabled={!incidentId || busy}
                    onClick={() =>
                      incidentId
                        ? void runAction(async () => {
                            const reportId = numberValue(alert.id);
                            if (!reportId) {
                              throw new OperationsClientError("This report does not have a valid Oracle identifier yet.", 400);
                            }
                            const linked = await client.linkReport(incidentId, { sosReportId: reportId, linkType: "RELATED" });
                            setIncident(linked);
                            setPriority(linked.priorityCode);
                          }, "Report linked to the selected incident.")
                        : undefined
                    }
                  >
                    LINK REPORT
                  </button>
                </div>
              </div>
            ) : (
              <div className={styles.controlStack}>
                <div className={styles.controlIdentity}>
                  <strong>{compactReferences(incident.incidentReference)}</strong>
                  <span>{humanizeCode(incident.statusCode)} · committed priority {humanizeCode(incident.priorityCode)}</span>
                </div>
                <div className={styles.controlRow}>
                  <select aria-label="Incident priority" value={priority} onChange={(event) => setPriority(event.target.value)}>
                    {PRIORITY_CODES.map((value) => <option key={value} value={value}>{humanizeCode(value)}</option>)}
                  </select>
                  <button className={styles.secondaryAction} type="button" disabled={busy || !priority || priority === incident.priorityCode} onClick={() => void runAction(async () => setIncident(await client.setPriority(incident.incidentId, priority)), "Priority committed.")}>SET PRIORITY</button>
                </div>
                {legalNextStatus ? (
                  <button
                    className={styles.secondaryAction}
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(
                        async () => setIncident(await client.transitionStatus(incident.incidentId, { statusCode: legalNextStatus, changeReason: "Operator action from command center" })),
                        `Incident moved to ${humanizeCode(legalNextStatus)}.`,
                      )
                    }
                  >
                    MOVE TO {humanizeCode(legalNextStatus).toUpperCase()}
                  </button>
                ) : (
                  <p className={styles.controlMeta}>This incident is {humanizeCode(incident.statusCode).toLowerCase()}; no further status change is allowed.</p>
                )}
                <details className={styles.controlDisclosure}>
                  <summary>
                    History · {incident.linkedReports.length} linked report{incident.linkedReports.length === 1 ? "" : "s"} · {incident.timeline.length} event{incident.timeline.length === 1 ? "" : "s"}
                  </summary>
                  <div className={styles.historyGrid} aria-label="Incident history">
                    <div>
                      <span className={styles.detailLabel}>Linked reports</span>
                      {incident.linkedReports.length === 0 ? (
                        <p className={styles.controlMeta}>No linked reports returned.</p>
                      ) : (
                        <ul className={styles.operationalList}>
                          {incident.linkedReports.map((report) => (
                            <li key={report.sosReportId}>
                              <strong>{compactReferences(report.sosReference)}</strong>
                              <span>{humanizeCode(report.linkType)} · {humanizeCode(report.statusCode)} · {report.peopleCount ?? 0} affected</span>
                              <small>{report.description || "No report message."}</small>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div>
                      <span className={styles.detailLabel}>Incident timeline</span>
                      {incident.timeline.length === 0 ? (
                        <p className={styles.controlMeta}>No history returned.</p>
                      ) : (
                        <ol className={styles.operationalList}>
                          {incident.timeline.map((entry) => (
                            <li key={entry.eventId}>
                              <strong>{humanizeCode(entry.actionType)}</strong>
                              <span>{humanizeCode(entry.statusCode, "Recorded")} · {entry.actorUsername ?? "Unknown actor"}</span>
                              <small>{entry.reason || "No reason recorded."}</small>
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>
                  </div>
                </details>
              </div>
            )}
          </div>

          {incident ? (
            <div className={styles.controlSection}>
              <div className={styles.controlSectionTitle}>
                <span>02 · DISPATCH</span>
                <small>{activeDispatch ? humanizeCode(activeDispatch.statusCode) : "Not recommended"}</small>
              </div>
              {!activeDispatch ? (
                <div className={styles.controlStack}>
                  {visibleSpatialLoading ? <p className={styles.controlMeta}>Querying Oracle for suitable teams…</p> : null}
                  {teamFilter.fallback ? (
                    <p className={styles.operationalError} role="status">
                      No available team holds {humanizeCode(teamFilter.requiredCapability)}. The teams below are fallback options; confirm their capability before committing.
                    </p>
                  ) : null}
                  <label className={styles.controlField}>
                    <span>Response team <em>required</em></span>
                    <select aria-label="Response team" value={teamId ?? ""} onChange={(event) => selectTeam(numberValue(event.target.value))}>
                      <option value="">Select team…</option>
                      {suitableTeams.map((candidate) => <option key={candidate.teamId} value={candidate.teamId}>{teamLabel(candidate)}</option>)}
                    </select>
                  </label>
                  {selectedTeam ? <p className={styles.controlMeta}>Team status: {humanizeCode(selectedTeam.statusCode)}</p> : null}
                  <div className={styles.controlRow}>
                    <select aria-label="Responder" disabled={teamId === null} value={responderId ?? ""} onChange={(event) => setResponderId(numberValue(event.target.value))}>
                      <option value="">{teamId === null ? "Select a team first" : responders.length ? "Responder (auto-assigned if blank)…" : "No available responders in this team"}</option>
                      {responders.map((candidate) => <option key={candidate.responderId} value={candidate.responderId}>{candidate.responderCode} · {candidate.displayName}</option>)}
                    </select>
                    <select aria-label="Vehicle" disabled={teamId === null} value={vehicleId ?? ""} onChange={(event) => setVehicleId(numberValue(event.target.value))}>
                      <option value="">{teamId === null ? "Select a team first" : vehicles.length ? "Vehicle (auto-assigned if blank)…" : "No available vehicles in this team"}</option>
                      {vehicles.map((candidate) => <option key={candidate.vehicleId} value={candidate.vehicleId}>{candidate.vehicleCode} · {candidate.vehicleType}</option>)}
                    </select>
                  </div>
                  <button className={styles.primaryAction} type="button" disabled={!teamId || suitableTeams.length === 0 || busy} onClick={() => void runAction(async () => setDispatch(await client.createDispatch({ incidentId: incident.incidentId, teamId: teamId as number, responderId, vehicleId })), "Dispatch recommendation committed.")}>CREATE RECOMMENDATION</button>
                  {!visibleSpatialLoading && visibleSpatialContext && suitableTeams.length === 0 ? <p className={styles.controlMeta}>Dispatch selection is locked until Oracle returns a suitable team candidate.</p> : null}
                </div>
              ) : (
                <div className={styles.controlStack}>
                  <div className={styles.controlIdentity}><strong>{compactReferences(activeDispatch.dispatchReference)}</strong><span>{humanizeCode(activeDispatch.statusCode)} · {activeDispatch.teamCode ?? "Team pending"}</span></div>
                  {activeDispatch.statusCode === "RECOMMENDED" ? (
                    <div className={styles.controlStack}>
                      <label className={styles.controlField}>
                        <span>Reserve supplies <em>optional</em></span>
                        <select aria-label="Reserved inventory" value={inventoryId ?? ""} onChange={(event) => { setInventoryId(numberValue(event.target.value)); setQuantity(1); }}>
                          <option value="">No supplies now (load later in Dispatches)</option>
                          {groupHoldingsByHolder(reservableInventory, activeDispatch.teamCode).map((group) => (
                            <optgroup key={group.label} label={group.label}>
                              {group.items.map((item) => <option key={item.inventoryId} value={item.inventoryId}>{item.resourceName} · {formatQuantity(item.availableQuantity, item.unitOfMeasure)} available</option>)}
                            </optgroup>
                          ))}
                        </select>
                      </label>
                      {selectedInventory ? (
                        <dl className={styles.allocationFacts}>
                          <div><dt>On hand</dt><dd>{formatQuantity(selectedInventory.quantityOnHand, selectedInventory.unitOfMeasure)}</dd></div>
                          <div><dt>Reserved</dt><dd>{formatQuantity(selectedInventory.quantityReserved, selectedInventory.unitOfMeasure)}</dd></div>
                          <div><dt>Available</dt><dd>{formatQuantity(selectedInventory.availableQuantity, selectedInventory.unitOfMeasure)}</dd></div>
                        </dl>
                      ) : null}
                      <div className={styles.controlRow}>
                        <input aria-label="Resource quantity" type="number" min={1} max={selectedInventory?.availableQuantity ?? undefined} value={quantity} onChange={(event) => setQuantity(Math.max(1, Math.floor(Number(event.target.value)) || 1))} />
                        <button className={styles.primaryAction} type="button" disabled={busy || quantityOverAvailable} onClick={() => void runAction(async () => setDispatch(await client.approveDispatch(activeDispatch.dispatchId, inventoryId ? [{ inventoryId, quantity }] : [])), inventoryId ? "Dispatch approved and supplies reserved." : "Dispatch approved. Load supplies from the Dispatches tab if needed.")}>APPROVE</button>
                      </div>
                      {quantityOverAvailable && selectedInventory ? <p className={styles.operationalError} role="alert">Only {formatQuantity(selectedInventory.availableQuantity, selectedInventory.unitOfMeasure)} available in this holding.</p> : null}
                    </div>
                  ) : null}
                  {activeDispatch.statusCode !== "COMPLETED" && activeDispatch.statusCode !== "CANCELLED" && activeDispatch.statusCode !== "RECOMMENDED" ? (
                    <button className={styles.primaryAction} type="button" disabled={busy} onClick={() => void runAction(async () => setDispatch(await client.progressDispatch(activeDispatch.dispatchId, activeDispatch.statusCode === "APPROVED" ? "en-route" : activeDispatch.statusCode === "EN_ROUTE" ? "arrived" : "complete")), `${dispatchActionLabel(activeDispatch.statusCode)} committed.`)}>{dispatchActionLabel(activeDispatch.statusCode)}</button>
                  ) : null}
                  {reservableAllocations.map((allocation) => (
                    <div className={styles.allocationRow} key={allocation.allocationId}>
                      <span>Allocation {allocation.allocationId} · {allocation.quantityReserved - allocation.quantityIssued} unissued</span>
                      <button className={styles.secondaryAction} type="button" disabled={busy} onClick={() => void runAction(async () => { await client.issueReserved(activeDispatch.dispatchId, allocation.allocationId, allocation.quantityReserved - allocation.quantityIssued); setDispatch(await client.fetchDispatchDetail(activeDispatch.dispatchId)); }, "Reserved resource issued and inventory read back.")}>ISSUE RESERVED</button>
                      <button className={styles.secondaryAction} type="button" disabled={busy} onClick={() => void runAction(async () => { await client.releaseReserved(activeDispatch.dispatchId, allocation.allocationId); setDispatch(await client.fetchDispatchDetail(activeDispatch.dispatchId)); }, "Reserved resource released and inventory read back.")}>RELEASE</button>
                    </div>
                  ))}
                  <details className={styles.controlDisclosure}>
                    <summary>Dispatch timeline and facilities</summary>
                    <div className={styles.historyGrid} aria-label="Dispatch history">
                      <div>
                        <span className={styles.detailLabel}>Dispatch timeline</span>
                        {activeDispatch.timeline.length === 0 ? (
                          <p className={styles.controlMeta}>No dispatch history returned.</p>
                        ) : (
                          <ol className={styles.operationalList}>
                            {activeDispatch.timeline.map((entry) => (
                              <li key={entry.eventId}>
                                <strong>{humanizeCode(entry.actionType)}</strong>
                                <span>{humanizeCode(entry.statusCode, "Recorded")} · {entry.actorUsername ?? "Unknown actor"}</span>
                                <small>{entry.reason || "No reason recorded."}</small>
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                      <div>
                        <span className={styles.detailLabel}>Facilities</span>
                        <ul className={styles.operationalList}>
                          {visibleSpatialContext?.hospitals.map((hospital) => (
                            <li key={`hospital-${hospital.hospitalId}`}><strong>{hospital.hospitalName}</strong><span>{humanizeCode(hospital.ownershipCode)} · {formatDistance(hospital.distanceMeters)}</span><small>{hospital.addressText}</small></li>
                          ))}
                          {visibleSpatialContext?.evacuationCenters.map((center) => (
                            <li key={`evacuation-${center.evacuationCenterId}`}><strong>{center.centerName}</strong><span>{humanizeCode(center.statusCode)} · {center.availableCapacity} available · {formatDistance(center.distanceMeters)}</span><small>{center.operationalValuesSynthetic ? "Synthetic academic operational values" : center.addressText}</small></li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </details>
                  {activeDispatch.statusCode !== "COMPLETED" && activeDispatch.statusCode !== "CANCELLED" ? <button className={styles.textAction} type="button" disabled={busy} onClick={() => void runAction(async () => setDispatch(await client.progressDispatch(activeDispatch.dispatchId, "cancel")), "Dispatch cancelled and reservations released where applicable.")}>CANCEL DISPATCH</button> : null}
                </div>
              )}
            </div>
          ) : (
            <p className={styles.controlMeta}>Create or link an incident to unlock dispatch.</p>
          )}
        </div>
      ) : null}
    </section>
  );
}
