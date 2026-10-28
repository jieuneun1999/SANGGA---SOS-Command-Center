"use client";

import {
  ArrowClockwise,
  ArrowUpRight,
  CheckCircle,
  Clock,
  Crosshair,
  Drop,
  Fire,
  Heartbeat,
  Hospital,
  HouseLine,
  MapPin,
  MapTrifold,
  MagnifyingGlass,
  LinkSimple,
  TextAlignLeft,
  Package,
  ShieldCheck,
  Truck,
  Triangle,
  UsersThree,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { useMemo, useRef, useState } from "react";

import { COMMAND_CENTER_COPY, wrapReportReference } from "../lib/command-center-copy";
import { getAlertCoordinates } from "../lib/operations-state";
import {
  buildOperationalLinks,
  findIncidentForAlert,
} from "../lib/operational-links";
import { useOperations } from "./operations-provider";

import { MapLoader } from "./map-loader";
import { MobileAlertsSheet, MobileIncidentSheet } from "./mobile-incident-sheet";
import { buildIncidentSurfaceModel } from "./live-operations-model";
import { OperationsDrawer } from "./operations-drawer";
import { OperationalWorkspace } from "./operational-workspace";
import styles from "./live-operations.module.css";

function emergencyLabel(type: string): string {
  const labels: Record<string, string> = {
    MEDICAL: "Medical Emergency", FIRE: "Fire", FLOOD: "Flood",
    TRAPPED: "Trapped", SUPPLIES: "Supplies", OTHER: "Other Emergency",
  };
  return labels[type.toUpperCase()] ?? type;
}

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
  const [search, setSearch] = useState("");
  const [inspectorCollapsed, setInspectorCollapsed] = useState(false);
  const [mapFocusRequest, setMapFocusRequest] = useState(0);
  const mapPanelRef = useRef<HTMLElement>(null);
  const query = search.trim().toLocaleLowerCase();
  const visibleAlerts = derived.filteredAlerts.filter((alert) =>
    !query || [alert.reference, emergencyLabel(alert.emergencyType), buildIncidentSurfaceModel(alert).location]
      .some((value) => value.toLocaleLowerCase().includes(query)),
  );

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
      className={`${styles.liveOperations} ${inspectorCollapsed ? styles.mapFocused : ""}`}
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
              </div>
              <p className={styles.panelDescription}>Incoming citizen SOS reports</p>
            </div>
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

          <label className={styles.queueSearch}>
            <MagnifyingGlass size={16} aria-hidden="true" />
            <input type="search" aria-label="Search SOS reports" placeholder="Search reports or location…"
              value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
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
            ) : visibleAlerts.length === 0 ? (
              <div className={styles.emptyState}>
                <CheckCircle size={25} weight="duotone" aria-hidden="true" />
                <strong>{query ? "No matching reports" : COMMAND_CENTER_COPY.empty}</strong>
                <p>{query ? "Try another reference, category or location." : "New committed reports will appear here automatically."}</p>
              </div>
            ) : (
              visibleAlerts.map((alert) => {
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
                        <strong>{emergencyLabel(alert.emergencyType)}</strong>
                        <span className={styles.alertRowState}>
                          {isNew ? <span className={styles.newSignal}>{COMMAND_CENTER_COPY.newAlert}</span> : null}
                          <span className={`${styles.alertRowStatus} ${alert.status === "VERIFIED" ? styles.alertRowStatusVerified : styles.alertRowStatusReceived}`}>
                            {statusLabel(alert.status)}
                          </span>
                        </span>
                      </span>
                      <span className={styles.alertReference} title={alert.reference}>{alert.reference}</span>
                      <span className={styles.alertRowLocation}><MapPin size={12} aria-hidden="true" />{buildIncidentSurfaceModel(alert).location}</span>
                      <span className={styles.alertRowMeta}>
                        <UsersThree size={13} weight="bold" aria-hidden="true" />
                        {peopleLabel(alert.peopleCount)}
                        <time dateTime={alert.receivedAt || alert.reportedAt || undefined}>{formatTime(alert.receivedAt || alert.reportedAt)}</time>
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <section
          ref={mapPanelRef}
          className={`${styles.panel} ${styles.mapPanel}`}
          data-testid="live-operations-map"
          aria-labelledby="map-heading"
        >
          <div className={styles.mapPanelHeader}>
            <div className={styles.mapContext}>
              <div className={styles.panelTitleRow}>
                <MapPin size={18} weight="bold" aria-hidden="true" />
                <h2 className={styles.panelTitle} id="map-heading">{COMMAND_CENTER_COPY.mapTitle}</h2>
              </div>
            </div>
            <button type="button" className={styles.focusPanelButton} aria-pressed={inspectorCollapsed}
              onClick={() => setInspectorCollapsed((value) => !value)}>
              {inspectorCollapsed ? "Show report panel" : "Focus map"}
            </button>
            <a className={styles.narrowDetailsLink} href="#inspector-heading">Report details</a>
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
              focusRequest={mapFocusRequest}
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
              <h2 className={styles.panelTitle} id="inspector-heading" tabIndex={-1}>SELECTED REPORT</h2>
            </div>
            <button className={styles.inspectorClose} type="button" aria-label="Clear selected report" onClick={clearSelection}>
              <X size={18} weight="bold" aria-hidden="true" />
            </button>
          </div>

          {!selectedAlert || !inspectorModel ? (
            <div className={styles.inspectorEmpty}>
              <Crosshair size={28} weight="duotone" aria-hidden="true" />
              <strong>{COMMAND_CENTER_COPY.selectReport}</strong>
              <p>Choose a queue item or map marker to inspect its report.</p>
            </div>
          ) : (
            <div className={styles.inspectorContent}>
              <div className={styles.inspectorHeading}>
                <span className={`${styles.alertIcon} ${styles[`alertIcon${selectedAlert.emergencyType}`]}`}>
                  <EmergencyIcon type={selectedAlert.emergencyType} size={20} />
                </span>
                <div>
                  <h3>{emergencyLabel(selectedAlert.emergencyType)}</h3>
                </div>
                <span className={`${styles.statusTag} ${selectedAlert.status === "VERIFIED" ? styles.statusVerified : styles.statusReceived}`}>
                  {statusLabel(selectedAlert.status)}
                </span>
                <p className={styles.reference}>{wrapReportReference(inspectorModel.reference)}</p>
              </div>

              <p className={styles.reportTiming}><Clock size={13} aria-hidden="true" />
                Reported {selectedAlert.reportedAt
                  ? new Date(selectedAlert.reportedAt).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" })
                  : "time unavailable"}
              </p>
              <section className={styles.propertyGroup} aria-label="Report location">
                <h4 className={styles.propertyHeading}><MapPin size={18} aria-hidden="true" />Location</h4>
                <p className={styles.propertyValue}>{formatCoordinate(getAlertCoordinates(selectedAlert).latitude)}, {formatCoordinate(getAlertCoordinates(selectedAlert).longitude)}</p>
                {selectedAlert.barangayDisplayName || selectedAlert.districtNo ? <p className={styles.propertySupport}>{inspectorModel.location}</p> : null}
                <p className={styles.propertySupport}>{selectedAlert.gpsAccuracyMeters == null ? "Accuracy not reported" : `Accuracy ±${Math.round(selectedAlert.gpsAccuracyMeters)} m`}</p>
              </section>
              <section className={styles.propertyGroup} aria-label="People affected">
                <h4 className={styles.propertyHeading}><UsersThree size={18} aria-hidden="true" />People affected</h4>
                <p className={styles.propertyValue}>{peopleLabel(selectedAlert.peopleCount)}</p>
              </section>
              <section className={styles.propertyGroup} aria-label="Report description">
                <h4 className={styles.propertyHeading}><TextAlignLeft size={18} aria-hidden="true" />Report description</h4>
                <p className={styles.reportDescription}>{selectedAlert.description?.trim() || "No additional description provided."}</p>
              </section>
              <section className={styles.propertyGroup} aria-label="Linked incident">
                <h4 className={styles.propertyHeading}><LinkSimple size={18} aria-hidden="true" />Linked incident</h4>
                <p className={styles.incidentLink}>{selectedIncident ? `${selectedIncident.incidentReference} · ${inspectorModel.status}` : "No linked incident yet"}</p>
                {selectedIncident ? <p className={styles.propertySupport}>
                  {selectedDispatch ? `Assigned team ${inspectorModel.assignedTeam} · ${inspectorModel.assignedUnit}` : "No dispatch assigned"}
                </p> : <p className={styles.propertySupport}>Report receipt and verification do not create an incident or dispatch.</p>}
              </section>
              <div className={styles.inspectorActions}>
              <button className={styles.openOperationsButton} type="button" onClick={() => setOperationsOpen(true)}>
                <ArrowUpRight size={16} weight="bold" aria-hidden="true" />
                {inspectorModel.primaryAction}
              </button>

              {acknowledgementMessage && selectedAlert.status !== "VERIFIED" ? <p className={styles.successMessage} role="status">{acknowledgementMessage}</p> : null}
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
              <button className={styles.viewOnMap} type="button" onClick={() => {
                setMapFocusRequest((value) => value + 1);
                mapPanelRef.current?.scrollIntoView({ block: "nearest" });
              }}>
                <Crosshair size={16} aria-hidden="true" />View on map
              </button>
              </div>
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
