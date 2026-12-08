"use client";

import { useEffect, useMemo, useState } from "react";

import type { OperationsClient } from "../lib/operations-client";
import { OperationsClientError } from "../lib/operations-client";
import type { OperationsAlert } from "../lib/operations-types";
import { capabilityForIncidentType } from "../lib/operational-capability";
import type {
  OperationalDispatchDetail,
  OperationalIncidentDetail,
  OperationalSpatialContext,
  OperationalSnapshot,
  OperatorSession,
} from "../lib/operational-types";

import { IntelligencePanel } from "./intelligence-panel";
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
  const [priority, setPriority] = useState("HIGH");
  const [nextStatus, setNextStatus] = useState("ACKNOWLEDGED");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [spatialContext, setSpatialContext] = useState<OperationalSpatialContext | null>(null);
  const [spatialLoading, setSpatialLoading] = useState(false);
  const [spatialError, setSpatialError] = useState<string | null>(null);
  const [prefilledTeamNote, setPrefilledTeamNote] = useState<string | null>(null);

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
        (candidate) => candidate.statusCode === "AVAILABLE" && (!teamId || candidate.teamId === teamId),
      ),
    [snapshot?.responders, teamId],
  );
  const vehicles = useMemo(
    () =>
      (snapshot?.vehicles ?? []).filter(
        (candidate) => candidate.statusCode === "AVAILABLE" && (!teamId || candidate.teamId === teamId),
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
            ? client.fetchSuitableTeams({ incidentId: candidateIncident.incidentId, capabilityCode })
            : Promise.resolve([]),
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
            suitableTeams: suitableTeamsResult,
            hospitals,
            evacuationCenters,
          });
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

  useEffect(() => {
    if (!session || incidentId === null) return;
    let cancelled = false;
    void Promise.all([
      client.fetchIncidentDetail(incidentId),
      snapshot?.dispatches.find((candidate) => candidate.incidentId === incidentId)?.dispatchId ?? dispatch?.dispatchId,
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
      const existing = snapshot?.dispatches.find(
        (candidate) => candidate.incidentId === detail.incidentId,
      );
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

  return (
    <section className={styles.operationalWorkspace} aria-label="Operational controls">
      <div className={styles.operationalHeader}>
        <div>
          <span className={styles.eyebrow}>COMMAND AUTHORITY</span>
          <strong>Committed operator actions</strong>
        </div>
        <span className={styles.controlState}>ORACLE · {session.user.role}</span>
      </div>

      {error ? <p className={styles.operationalError} role="alert">{error}</p> : null}
      {message ? <p className={styles.operationalSuccess} role="status">{message}</p> : null}

      <IntelligencePanel
        alert={alert}
        dispatch={activeDispatch}
        client={client}
        reconciliationVersion={reconciliationVersion}
        intelligenceVersion={intelligenceVersion}
        selectedTeamId={teamId}
        onSelectTeam={(candidateId, candidateName) => {
          setTeamId(candidateId);
          setResponderId(null);
          setVehicleId(null);
          setPrefilledTeamNote(
            `Advisory candidate #${candidateId} (${candidateName}) pre-filled in Dispatch below. Review and commit manually.`,
          );
        }}
      />
      {prefilledTeamNote ? (
        <p className={styles.operationalSuccess} role="status">
          {prefilledTeamNote}
        </p>
      ) : null}

      <div className={styles.controlSection}>
        <div className={styles.controlSectionTitle}>
          <span>01 · INCIDENT</span>
          <small>REPORT {alert.reference}</small>
        </div>
        {!incident ? (
          <div className={styles.controlStack}>
            <button
              className={styles.primaryAction}
              type="button"
              disabled={busy}
              onClick={() =>
                void runAction(async () => {
                  const reportId = numberValue(alert.id);
                  if (!reportId) {
                    throw new OperationsClientError(
                      "This report does not have a valid Oracle identifier yet.",
                      400,
                    );
                  }
                  const created = await client.createIncidentFromReport({
                    sosReportId: reportId,
                    title: `${alert.emergencyType} response · ${alert.reference}`,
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
            <div className={styles.controlRow}>
              <select
                aria-label="Existing incident"
                value={incidentId ?? ""}
                onChange={(event) => {
                  const next = numberValue(event.target.value);
                  if (next) void loadIncident(next);
                }}
              >
                <option value="">Link to existing incident…</option>
                {matchingIncidents.map((candidate) => (
                  <option key={candidate.incidentId} value={candidate.incidentId}>
                    {candidate.incidentReference} · {candidate.statusCode}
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
                          throw new OperationsClientError(
                            "This report does not have a valid Oracle identifier yet.",
                            400,
                          );
                        }
                        const linked = await client.linkReport(incidentId, {
                          sosReportId: reportId,
                          linkType: "RELATED",
                        });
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
              <strong>{incident.incidentReference}</strong>
              <span>{incident.statusCode} · {incident.priorityCode}</span>
            </div>
            <div className={styles.controlRow}>
              <select aria-label="Incident priority" value={priority} onChange={(event) => setPriority(event.target.value)}>
                {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((value) => <option key={value}>{value}</option>)}
              </select>
              <button className={styles.secondaryAction} type="button" disabled={busy || priority === incident.priorityCode} onClick={() => void runAction(async () => setIncident(await client.setPriority(incident.incidentId, priority)), "Priority committed.")}>SET PRIORITY</button>
            </div>
            <div className={styles.controlRow}>
              <select aria-label="Next incident status" value={nextStatus} onChange={(event) => setNextStatus(event.target.value)}>
                {['ACKNOWLEDGED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((value) => <option key={value}>{value}</option>)}
              </select>
              <button className={styles.secondaryAction} type="button" disabled={busy || nextStatus === incident.statusCode} onClick={() => void runAction(async () => setIncident(await client.transitionStatus(incident.incidentId, { statusCode: nextStatus, changeReason: "Operator action from command center" })), "Incident status committed.")}>UPDATE STATUS</button>
            </div>
            <div className={styles.controlMeta}>{incident.linkedReports.length} linked report{incident.linkedReports.length === 1 ? "" : "s"} · {incident.timeline.length} timeline events</div>
            <div className={styles.historyGrid} aria-label="Incident history">
              <div>
                <span className={styles.detailLabel}>Linked reports</span>
                {incident.linkedReports.length === 0 ? (
                  <p className={styles.controlMeta}>No linked reports returned.</p>
                ) : (
                  <ul className={styles.operationalList}>
                    {incident.linkedReports.map((report) => (
                      <li key={report.sosReportId}>
                        <strong>{report.sosReference}</strong>
                        <span>{report.linkType} · {report.statusCode} · {report.peopleCount ?? 0} affected</span>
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
                        <strong>{entry.actionType}</strong>
                        <span>{entry.statusCode ?? "Recorded"} · {entry.actorUsername ?? "Unknown actor"}</span>
                        <small>{entry.reason || "No reason recorded."}</small>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className={styles.controlSection}>
          <div className={styles.controlSectionTitle}>
            <span>02 · SPATIAL CONTEXT</span>
            <small>{visibleSpatialLoading ? "QUERYING ORACLE" : visibleSpatialContext ? "AUTHORITATIVE" : "UNAVAILABLE"}</small>
          </div>
          {visibleSpatialLoading ? <p className={styles.controlMeta}>Resolving location-aware operational context…</p> : null}
          {visibleSpatialError ? <p className={styles.operationalError} role="alert">{visibleSpatialError}</p> : null}
          {visibleSpatialContext ? (
            <div className={styles.spatialGrid}>
              <div className={styles.spatialCard}>
                <span className={styles.detailLabel}>Barangay containment</span>
                <strong>{visibleSpatialContext.barangay?.matchStatus === "MATCH" ? visibleSpatialContext.barangay.barangayDisplayName : visibleSpatialContext.barangay?.matchStatus ?? "Unavailable"}</strong>
                <small>{visibleSpatialContext.barangay?.matchStatus === "NO_BOUNDARY_DATA" ? "Authoritative polygon data is not installed; no boundary inferred." : visibleSpatialContext.barangay?.districtNo ? `District ${visibleSpatialContext.barangay.districtNo}` : "Oracle Spatial result"}</small>
              </div>
              <div className={styles.spatialCard}>
                <span className={styles.detailLabel}>Nearby incidents</span>
                <strong>{visibleSpatialContext.nearbyIncidents.length}</strong>
                <small>{visibleSpatialContext.nearbyIncidents.length ? visibleSpatialContext.nearbyIncidents.map((candidate) => `${candidate.incidentReference} · ${Math.round(candidate.distanceMeters)}m`).join(" · ") : "No nearby incidents returned."}</small>
              </div>
              <div className={styles.spatialCard}>
                <span className={styles.detailLabel}>Suitable teams</span>
                <strong>{visibleSpatialContext.suitableTeams.length}</strong>
                <small>{visibleSpatialContext.suitableTeams.length ? "Oracle-ranked by capability, availability, and distance." : "No suitable team candidates returned."}</small>
              </div>
              <div className={styles.spatialCard}>
                <span className={styles.detailLabel}>Facilities</span>
                <strong>{visibleSpatialContext.hospitals.length} hospitals · {visibleSpatialContext.evacuationCenters.length} evacuation centers</strong>
                <small>{visibleSpatialContext.hospitals[0] ? `${visibleSpatialContext.hospitals[0].hospitalName} · ${Math.round(visibleSpatialContext.hospitals[0].distanceMeters)}m` : "No hospital candidate returned."}</small>
              </div>
            </div>
          ) : null}
      </div>

      {incident ? (
        <div className={styles.controlSection}>
          <div className={styles.controlSectionTitle}>
            <span>03 · DISPATCH</span>
            <small>{activeDispatch ? activeDispatch.statusCode : "NOT RECOMMENDED"}</small>
          </div>
          {!activeDispatch ? (
            <div className={styles.controlStack}>
              <div className={styles.controlRow}>
                <select aria-label="Response team" value={teamId ?? ""} onChange={(event) => { const next = numberValue(event.target.value); setTeamId(next); setResponderId(null); setVehicleId(null); }}>
                  <option value="">Select team…</option>
                  {suitableTeams.map((candidate) => <option key={candidate.teamId} value={candidate.teamId}>{candidate.teamCode} · {candidate.availableResponderCount} ready · {Math.round(candidate.distanceMeters)}m</option>)}
                </select>
                <span className={styles.controlAvailability}>{selectedTeam?.statusCode ?? "—"}</span>
              </div>
              <div className={styles.controlRow}>
                <select aria-label="Responder" value={responderId ?? ""} onChange={(event) => setResponderId(numberValue(event.target.value))}>
                  <option value="">Responder optional…</option>
                  {responders.map((candidate) => <option key={candidate.responderId} value={candidate.responderId}>{candidate.responderCode} · {candidate.displayName}</option>)}
                </select>
                <select aria-label="Vehicle" value={vehicleId ?? ""} onChange={(event) => setVehicleId(numberValue(event.target.value))}>
                  <option value="">Vehicle optional…</option>
                  {vehicles.map((candidate) => <option key={candidate.vehicleId} value={candidate.vehicleId}>{candidate.vehicleCode} · {candidate.vehicleType}</option>)}
                </select>
              </div>
              <button className={styles.primaryAction} type="button" disabled={!teamId || suitableTeams.length === 0 || busy} onClick={() => void runAction(async () => setDispatch(await client.createDispatch({ incidentId: incident.incidentId, teamId: teamId as number, responderId, vehicleId })), "Dispatch recommendation committed.")}>CREATE RECOMMENDATION</button>
              {!visibleSpatialLoading && visibleSpatialContext && suitableTeams.length === 0 ? <p className={styles.controlMeta}>Dispatch selection is locked until Oracle returns a suitable team candidate.</p> : null}
            </div>
          ) : (
            <div className={styles.controlStack}>
              <div className={styles.controlIdentity}><strong>{activeDispatch.dispatchReference}</strong><span>{activeDispatch.statusCode} · {activeDispatch.teamCode ?? "Team pending"}</span></div>
              {activeDispatch.statusCode === "RECOMMENDED" ? (
                <div className={styles.controlRow}>
                  <select aria-label="Reserved inventory" value={inventoryId ?? ""} onChange={(event) => setInventoryId(numberValue(event.target.value))}>
                    <option value="">Reserve inventory…</option>
                    {snapshot.inventory.filter((item) => item.availableQuantity > 0).map((item) => <option key={item.inventoryId} value={item.inventoryId}>{item.resourceCode} · {item.availableQuantity} available</option>)}
                  </select>
                  <input aria-label="Resource quantity" type="number" min={1} max={selectedInventory?.availableQuantity ?? undefined} value={quantity} onChange={(event) => setQuantity(Math.max(1, Number(event.target.value) || 1))} />
                  <button className={styles.primaryAction} type="button" disabled={!inventoryId || busy} onClick={() => void runAction(async () => setDispatch(await client.approveDispatch(activeDispatch.dispatchId, inventoryId ? [{ inventoryId, quantity }] : [])), "Dispatch approved and resource reservation committed.")}>APPROVE</button>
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
              <div className={styles.historyGrid} aria-label="Dispatch history">
                <div>
                  <span className={styles.detailLabel}>Dispatch timeline</span>
                  {activeDispatch.timeline.length === 0 ? (
                    <p className={styles.controlMeta}>No dispatch history returned.</p>
                  ) : (
                    <ol className={styles.operationalList}>
                      {activeDispatch.timeline.map((entry) => (
                        <li key={entry.eventId}>
                          <strong>{entry.actionType}</strong>
                          <span>{entry.statusCode ?? "Recorded"} · {entry.actorUsername ?? "Unknown actor"}</span>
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
                      <li key={`hospital-${hospital.hospitalId}`}><strong>{hospital.hospitalName}</strong><span>{hospital.ownershipCode} · {Math.round(hospital.distanceMeters)}m</span><small>{hospital.addressText}</small></li>
                    ))}
                  {visibleSpatialContext?.evacuationCenters.map((center) => (
                      <li key={`evacuation-${center.evacuationCenterId}`}><strong>{center.centerName}</strong><span>{center.statusCode} · {center.availableCapacity} available · {Math.round(center.distanceMeters)}m</span><small>{center.operationalValuesSynthetic ? "Synthetic academic operational values" : center.addressText}</small></li>
                    ))}
                  </ul>
                </div>
              </div>
              {activeDispatch.statusCode !== "COMPLETED" && activeDispatch.statusCode !== "CANCELLED" ? <button className={styles.textAction} type="button" disabled={busy} onClick={() => void runAction(async () => setDispatch(await client.progressDispatch(activeDispatch.dispatchId, "cancel")), "Dispatch cancelled and reservations released where applicable.")}>CANCEL DISPATCH</button> : null}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
