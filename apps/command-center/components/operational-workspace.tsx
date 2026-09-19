"use client";

import { useMemo, useState } from "react";

import type { OperationsClient } from "../lib/operations-client";
import { OperationsClientError } from "../lib/operations-client";
import type { OperationsAlert } from "../lib/operations-types";
import type {
  OperationalDispatchDetail,
  OperationalIncidentDetail,
  OperationalSnapshot,
  OperatorSession,
} from "../lib/operational-types";

import styles from "../app/page.module.css";

type OperationalWorkspaceProps = {
  alert: OperationsAlert;
  client: OperationsClient;
  session: OperatorSession | null;
  snapshot: OperationalSnapshot | null;
  loading: boolean;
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

  const selectedTeam = useMemo(
    () => snapshot?.teams.find((candidate) => candidate.teamId === teamId) ?? null,
    [snapshot?.teams, teamId],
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

  async function runAction(action: () => Promise<void>, successMessage: string) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await action();
      await onRefresh();
      setMessage(successMessage);
    } catch (actionError) {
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
  const activeDispatch = dispatch ?? (incident ? snapshot.dispatches.find((candidate) => candidate.incidentId === incident.incidentId) : undefined);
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
          </div>
        )}
      </div>

      {incident ? (
        <div className={styles.controlSection}>
          <div className={styles.controlSectionTitle}>
            <span>02 · DISPATCH</span>
            <small>{activeDispatch ? activeDispatch.statusCode : "NOT RECOMMENDED"}</small>
          </div>
          {!activeDispatch ? (
            <div className={styles.controlStack}>
              <div className={styles.controlRow}>
                <select aria-label="Response team" value={teamId ?? ""} onChange={(event) => { const next = numberValue(event.target.value); setTeamId(next); setResponderId(null); setVehicleId(null); }}>
                  <option value="">Select team…</option>
                  {snapshot.teams.map((candidate) => <option key={candidate.teamId} value={candidate.teamId}>{candidate.teamCode} · {candidate.availableResponderCount} ready</option>)}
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
              <button className={styles.primaryAction} type="button" disabled={!teamId || busy} onClick={() => void runAction(async () => setDispatch(await client.createDispatch({ incidentId: incident.incidentId, teamId: teamId as number, responderId, vehicleId })), "Dispatch recommendation committed.")}>CREATE RECOMMENDATION</button>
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
                </div>
              ))}
              {activeDispatch.statusCode !== "COMPLETED" && activeDispatch.statusCode !== "CANCELLED" ? <button className={styles.textAction} type="button" disabled={busy} onClick={() => void runAction(async () => setDispatch(await client.progressDispatch(activeDispatch.dispatchId, "cancel")), "Dispatch cancelled and reservations released where applicable.")}>CANCEL DISPATCH</button> : null}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
