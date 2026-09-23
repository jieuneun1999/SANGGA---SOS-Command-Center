"use client";

import {
  ArrowClockwise,
  ArrowUpRight,
  Broadcast,
  CaretRight,
  CheckCircle,
  Clock,
  Crosshair,
  Drop,
  Fire,
  Funnel,
  Heartbeat,
  Hospital,
  HouseLine,
  MapPin,
  MapTrifold,
  Package,
  ShieldCheck,
  Truck,
  Triangle,
  UsersThree,
  WarningCircle,
  WifiHigh,
  WifiSlash,
  X,
} from "@phosphor-icons/react";
import { useMemo, useState } from "react";

import { COMMAND_CENTER_COPY, wrapReportReference } from "../lib/command-center-copy";
import { getAlertCoordinates } from "../lib/operations-state";
import {
  buildOperationalLinks,
  findIncidentForAlert,
} from "../lib/operational-links";
import { useOperations, getConnectionLabel } from "./operations-provider";

import { MapLoader } from "./map-loader";
import { MobileAlertsSheet, MobileIncidentSheet } from "./mobile-incident-sheet";
import { buildIncidentSurfaceModel } from "./live-operations-model";
import { OperationsDrawer } from "./operations-drawer";
import { OperationalWorkspace } from "./operational-workspace";
import styles from "../app/page.module.css";

function EmergencyIcon({ type, size = 17 }: { type: string; size?: number }) {
  switch (type.toUpperCase()) {
    case "FIRE":
      return <Fire size={size} weight="bold" aria-hidden="true" />;
    case "FLOOD":
      return <Drop size={size} weight="bold" aria-hidden="true" />;
    case "MEDICAL":
      return <Heartbeat size={size} weight="bold" aria-hidden="true" />;
    case "TRAPPED":
      return <Triangle size={size} weight="bold" aria-hidden="true" />;
    case "SUPPLIES":
      return <Package size={size} weight="bold" aria-hidden="true" />;
    default:
      return <WarningCircle size={size} weight="bold" aria-hidden="true" />;
  }
}

function formatTime(value?: string | null): string {
  if (!value) return "Time not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Time not recorded";
  return new Intl.DateTimeFormat("en-PH", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function formatCoordinate(value: number | null): string {
  return value === null || !Number.isFinite(value) ? "—" : value.toFixed(5);
}

function peopleLabel(value: number): string {
  return `${value} ${value === 1 ? "person" : "people"}`;
}

function statusLabel(status: string): string {
  const normalized = status.toUpperCase();
  if (normalized === "VERIFIED") return "Verified";
  if (normalized === "RECEIVED") return "Received";
  return normalized.toLowerCase().replace(/_/g, " ").replace(/^\w/, (character) => character.toUpperCase());
}

export function CommandCenterShell() {
  const {
    client,
    state,
    selectedAlert,
    derived,
    loading,
    error,
    connection,
    filter,
    layers,
    operatorSession,
    operationalSnapshot,
    operationalLoading,
    reconciliationVersion,
    acknowledgingId,
    acknowledgementMessage,
    setFilter,
    toggleLayer,
    selectAlert,
    clearSelection,
    retrySnapshot,
    acknowledge,
    openLogin,
    loadOperational,
  } = useOperations();
  const [operationsOpen, setOperationsOpen] = useState(false);
  const [mobileAlertsOpen, setMobileAlertsOpen] = useState(false);

  const selectedIncident = useMemo(() => {
    if (!selectedAlert || !operationalSnapshot) return null;
    return findIncidentForAlert(selectedAlert, operationalSnapshot.incidents);
  }, [operationalSnapshot, selectedAlert]);
  const selectedDispatch = useMemo(() => {
    if (!selectedIncident || !operationalSnapshot) return null;
    return operationalSnapshot.dispatches.find((dispatch) =>
      dispatch.incidentId === selectedIncident.incidentId,
    ) ?? null;
  }, [operationalSnapshot, selectedIncident]);
  const inspectorModel = selectedAlert
    ? buildIncidentSurfaceModel(selectedAlert, {
        priorityCode: selectedIncident?.priorityCode,
        statusCode: selectedIncident?.statusCode,
        teamCode: selectedDispatch?.teamCode,
        unitCode: selectedDispatch?.responderCode,
        vehicleCode: selectedDispatch?.vehicleCode,
      })
    : null;
  const operationalLinks = useMemo(
    () =>
      buildOperationalLinks({
        selectedAlert,
        incidents: operationalSnapshot?.incidents ?? [],
        dispatches: operationalSnapshot?.dispatches ?? [],
        visibleResponders: state.responders,
      }),
    [operationalSnapshot?.dispatches, operationalSnapshot?.incidents, selectedAlert, state.responders],
  );

  return (
    <section
      className={styles.liveOperations}
      data-testid="live-operations-root"
      aria-label="Live operations"
    >
      {error ? (
        <div className={styles.errorBanner} role="alert">
          <WarningCircle size={18} weight="bold" aria-hidden="true" />
          <span>{error}</span>
          <button className={styles.inlineButton} type="button" onClick={retrySnapshot}>
            <ArrowClockwise size={15} weight="bold" aria-hidden="true" />
            {COMMAND_CENTER_COPY.retry}
          </button>
        </div>
      ) : null}

      <button
        id="mobile-alerts-trigger"
        className={styles.mobileAlertsTrigger}
        type="button"
        onClick={() => setMobileAlertsOpen(true)}
      >
        <WarningCircle size={16} weight="bold" aria-hidden="true" />
        Alerts ({state.alerts.length})
      </button>

      <div className={styles.workspaceGrid} data-testid="live-operations-workspace">
        <aside
          className={`${styles.panel} ${styles.queuePanel}`}
          data-testid="live-operations-queue"
          aria-labelledby="queue-heading"
        >
          <div className={styles.panelHeader}>
            <div>
              <div className={styles.panelTitleRow}>
                <h2 className={styles.panelTitle} id="queue-heading">LIVE OPERATIONS</h2>
                <span className={styles.countBadge}>{state.alerts.length}</span>
                <span className={styles.livePill}><i aria-hidden="true" /> LIVE</span>
              </div>
              <p className={styles.panelDescription}>Active incident reports</p>
            </div>
            <Funnel size={17} weight="bold" aria-hidden="true" />
          </div>

          <div className={styles.filterBar} aria-label="Filter SOS reports">
            {(["ALL", "RECEIVED", "VERIFIED"] as const).map((value) => (
              <button
                className={`${styles.filterButton} ${filter === value ? styles.filterButtonActive : ""}`}
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
              >
                <span>{value === "ALL" ? COMMAND_CENTER_COPY.all : value === "RECEIVED" ? COMMAND_CENTER_COPY.received : COMMAND_CENTER_COPY.verified}</span>
                <small>{value === "ALL" ? state.alerts.length : derived.statusCounts[value] ?? 0}</small>
              </button>
            ))}
          </div>

          <div className={styles.queueList}>
            {loading && state.alerts.length === 0 ? (
              <div
                className={styles.loadingList}
                role="status"
                aria-label={COMMAND_CENTER_COPY.loading}
              >
                <span />
                <span />
                <span />
              </div>
            ) : derived.filteredAlerts.length === 0 ? (
              <div className={styles.emptyState}>
                <CheckCircle size={25} weight="duotone" aria-hidden="true" />
                <strong>{COMMAND_CENTER_COPY.empty}</strong>
                <p>New committed reports will appear here automatically.</p>
              </div>
            ) : (
              derived.filteredAlerts.map((alert) => {
                const selected = alert.id === state.selectedAlertId;
                const isNew = state.newAlertIds.includes(alert.id);
                return (
                  <button
                    className={`${styles.alertRow} ${selected ? styles.alertRowSelected : ""}`}
                    key={alert.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => selectAlert(alert.id)}
                  >
                    <span className={`${styles.alertIcon} ${styles[`alertIcon${alert.emergencyType}`]}`}>
                      <EmergencyIcon type={alert.emergencyType} />
                    </span>
                    <span className={styles.alertRowBody}>
                      <span className={styles.alertRowTopline}>
                        <strong>{alert.emergencyType}</strong>
                        <span className={styles.alertRowState}>
                          {isNew ? <span className={styles.newSignal}>{COMMAND_CENTER_COPY.newAlert}</span> : null}
                          <span className={`${styles.alertRowStatus} ${alert.status === "VERIFIED" ? styles.alertRowStatusVerified : styles.alertRowStatusReceived}`}>
                            {statusLabel(alert.status)}
                          </span>
                        </span>
                      </span>
                      <span className={styles.alertRowLocation}>{buildIncidentSurfaceModel(alert).location}</span>
                      <span className={styles.alertRowMeta}>
                        <span>Severity —</span>
                        <UsersThree size={13} weight="bold" aria-hidden="true" />
                        {peopleLabel(alert.peopleCount)}
                        <Clock size={13} weight="bold" aria-hidden="true" />
                        {formatTime(alert.receivedAt || alert.reportedAt)}
                      </span>
                    </span>
                    <CaretRight size={17} weight="bold" aria-hidden="true" />
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <section
          className={`${styles.panel} ${styles.mapPanel}`}
          data-testid="live-operations-map"
          aria-labelledby="map-heading"
        >
          <div className={styles.mapPanelHeader}>
            <div>
              <div className={styles.panelTitleRow}>
                <MapPin size={18} weight="bold" aria-hidden="true" />
                <h2 className={styles.panelTitle} id="map-heading">{COMMAND_CENTER_COPY.mapTitle}</h2>
              </div>
              <p className={styles.panelDescription}>{COMMAND_CENTER_COPY.caption}</p>
            </div>
            <div className={styles.mapReadout}>
              <Crosshair size={15} weight="bold" aria-hidden="true" />
              <span>
                {selectedAlert
                  ? `FOCUS ${formatCoordinate(getAlertCoordinates(selectedAlert).latitude)}° N · ${formatCoordinate(getAlertCoordinates(selectedAlert).longitude)}° E`
                  : "QUEZON CITY · LIVE"}
              </span>
            </div>
          </div>
          <div className={styles.mapFrame}>
            <MapLoader
              alerts={state.alerts}
              responders={state.responders}
              evacuationCenters={state.evacuationCenters}
              hospitals={state.hospitals}
              selectedAlertId={state.selectedAlertId}
              newAlertIds={state.newAlertIds}
              layers={layers}
              operationalLinks={operationalLinks}
              onSelectAlert={selectAlert}
            />
          </div>
        </section>

        <aside
          className={`${styles.panel} ${styles.inspectorPanel}`}
          data-testid="live-operations-inspector"
          aria-labelledby="inspector-heading"
        >
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.panelTitle} id="inspector-heading">SELECTED INCIDENT</h2>
              <p className={styles.panelDescription}>Immediate operational context</p>
            </div>
            <button className={styles.inspectorClose} type="button" aria-label="Clear selected incident" onClick={clearSelection}>
              <X size={18} weight="bold" aria-hidden="true" />
            </button>
          </div>

          {!selectedAlert || !inspectorModel ? (
            <div className={styles.inspectorEmpty}>
              <Crosshair size={28} weight="duotone" aria-hidden="true" />
              <strong>{COMMAND_CENTER_COPY.selectReport}</strong>
              <p>Choose a queue item or map marker to open its incident context.</p>
            </div>
          ) : (
            <div className={styles.inspectorContent}>
              <div className={styles.inspectorHeading}>
                <span className={`${styles.alertIcon} ${styles[`alertIcon${selectedAlert.emergencyType}`]}`}>
                  <EmergencyIcon type={selectedAlert.emergencyType} size={20} />
                </span>
                <div>
                  <p className={styles.inspectorType}>{inspectorModel.type}</p>
                  <h3>{wrapReportReference(inspectorModel.reference)}</h3>
                  <p className={styles.inspectorSubline}>{inspectorModel.location}</p>
                </div>
                <span className={`${styles.statusTag} ${selectedAlert.status === "VERIFIED" ? styles.statusVerified : styles.statusReceived}`}>
                  {inspectorModel.status}
                </span>
              </div>

              <dl className={styles.inspectorSummaryList} aria-label="Selected incident summary">
                <div><dt>REFERENCE</dt><dd>{inspectorModel.reference}</dd></div>
                <div><dt>INCIDENT TYPE</dt><dd>{inspectorModel.type}</dd></div>
                <div><dt>PRIORITY / SEVERITY</dt><dd>{inspectorModel.severity}</dd></div>
                <div><dt>LOCATION</dt><dd>{inspectorModel.location}</dd></div>
                <div><dt>CURRENT STATUS</dt><dd>{inspectorModel.status}</dd></div>
                <div><dt>ASSIGNED TEAM</dt><dd>{inspectorModel.assignedTeam}</dd></div>
                <div><dt>ASSIGNED UNIT</dt><dd>{inspectorModel.assignedUnit}</dd></div>
                <div><dt>VEHICLE</dt><dd>{inspectorModel.vehicle}</dd></div>
                <div><dt>ETA</dt><dd>{inspectorModel.eta}</dd></div>
              </dl>

              <button className={styles.openOperationsButton} type="button" onClick={() => setOperationsOpen(true)}>
                <ArrowUpRight size={16} weight="bold" aria-hidden="true" />
                {inspectorModel.primaryAction}
              </button>

              {acknowledgementMessage ? <p className={styles.successMessage} role="status">{acknowledgementMessage}</p> : null}
              {selectedAlert.status === "RECEIVED" ? (
                <button className={styles.acknowledgeButton} type="button" disabled={acknowledgingId === selectedAlert.id} onClick={() => void acknowledge()}>
                  <ShieldCheck size={18} weight="bold" aria-hidden="true" />
                  {!operatorSession ? "SIGN IN TO ACKNOWLEDGE" : acknowledgingId === selectedAlert.id ? "Saving acknowledgement…" : COMMAND_CENTER_COPY.acknowledge}
                </button>
              ) : (
                <div className={styles.verifiedNotice}>
                  <CheckCircle size={17} weight="bold" aria-hidden="true" />
                  {COMMAND_CENTER_COPY.acknowledged}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      <div className={styles.mapFooter}>
        <div className={styles.layerControl}>
          <span className={styles.layerHeading}><MapTrifold size={15} weight="bold" aria-hidden="true" /> MAP LAYERS</span>
          {(
            [
              ["responders", "Response assets", Truck],
              ["evacuationCenters", "Evacuation sites", HouseLine],
              ["hospitals", "Hospitals", Hospital],
            ] as const
          ).map(([key, label, Icon]) => (
            <label className={styles.layerToggle} key={key}>
              <input checked={layers[key]} type="checkbox" onChange={() => toggleLayer(key)} />
              <Icon size={14} weight="bold" aria-hidden="true" />
              <span>{label}</span>
            </label>
          ))}
          <span className={styles.layerUnavailable} aria-disabled="true">
            <Fire size={14} weight="bold" aria-hidden="true" />
            <span>Fire stations</span><small>—</small>
          </span>
          <span className={styles.layerUnavailable} aria-disabled="true">
            <ShieldCheck size={14} weight="bold" aria-hidden="true" />
            <span>Police stations</span><small>—</small>
          </span>
          <span className={styles.layerUnavailable} aria-disabled="true">
            <Broadcast size={14} weight="bold" aria-hidden="true" />
            <span>Traffic cameras</span><small>—</small>
          </span>
        </div>
        <div className={styles.layerStatus} role="status" aria-live="polite">
          {connection === "connected" ? (
            <WifiHigh size={14} weight="bold" aria-hidden="true" />
          ) : (
            <WifiSlash size={14} weight="bold" aria-hidden="true" />
          )}
          {getConnectionLabel(connection)}
        </div>
      </div>

      {selectedAlert && !mobileAlertsOpen ? (
        <MobileIncidentSheet
          key={selectedAlert.id}
          alert={selectedAlert}
          context={{
            priorityCode: selectedIncident?.priorityCode,
            statusCode: selectedIncident?.statusCode,
            teamCode: selectedDispatch?.teamCode,
            unitCode: selectedDispatch?.responderCode,
            vehicleCode: selectedDispatch?.vehicleCode,
          }}
          onOpenOperations={() => setOperationsOpen(true)}
          onClose={clearSelection}
        />
      ) : null}
      {mobileAlertsOpen ? (
        <MobileAlertsSheet
          alerts={derived.filteredAlerts}
          selectedAlertId={state.selectedAlertId}
          onSelectAlert={selectAlert}
          onClose={() => setMobileAlertsOpen(false)}
        />
      ) : null}
      <OperationsDrawer open={operationsOpen} onClose={() => setOperationsOpen(false)}>
        {selectedAlert ? (
          <OperationalWorkspace
            key={selectedAlert.id}
            alert={selectedAlert}
            client={client}
            session={operatorSession}
            snapshot={operationalSnapshot}
            loading={operationalLoading}
            reconciliationVersion={reconciliationVersion}
            onOpenLogin={openLogin}
            onRefresh={loadOperational}
          />
        ) : null}
      </OperationsDrawer>
    </section>
  );
}
