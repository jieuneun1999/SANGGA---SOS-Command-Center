"use client";

import {
  ArrowClockwise,
  BellRinging,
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
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { COMMAND_CENTER_COPY, wrapReportReference } from "@/lib/command-center-copy";
import {
  createOperationsClient,
  type OperationsClient,
  type OperationsConnectionState,
  OperationsClientError,
} from "@/lib/operations-client";
import {
  applyOperationsEvent,
  createOperationsState,
  deriveOperations,
  deriveOperationalMetrics,
  getAlertCoordinates,
  initialSelectedAlertId,
  reconcileOperationsSnapshot,
  type OperationsState,
} from "@/lib/operations-state";
import {
  createReconciliationCursor,
  planOperationalReconciliation,
} from "@/lib/operational-reconciliation";
import type { OperationsAlert } from "@/lib/operations-types";
import type {
  OperationalSnapshot,
  OperatorSession,
} from "@/lib/operational-types";

import { MapLoader } from "./map-loader";
import { OperationalWorkspace } from "./operational-workspace";
import styles from "../app/page.module.css";

type StatusFilter = "ALL" | "RECEIVED" | "VERIFIED";

type LayerState = {
  responders: boolean;
  evacuationCenters: boolean;
  hospitals: boolean;
};

const INITIAL_LAYERS: LayerState = {
  responders: true,
  evacuationCenters: true,
  hospitals: true,
};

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

function formatDateTime(value?: string | null): string {
  if (!value) return "Timestamp not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Timestamp not recorded";
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    hour12: false,
  }).format(date);
}

function formatHeaderClock(value: Date | null): string {
  if (!value) return "--:--:--";
  return new Intl.DateTimeFormat("en-PH", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(value);
}

function formatHeaderDate(value: Date | null): string {
  if (!value) return "Date unavailable";
  return new Intl.DateTimeFormat("en-PH", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(value);
}

function formatCoordinate(value: number | null): string {
  return value === null || !Number.isFinite(value) ? "—" : value.toFixed(5);
}

function peopleLabel(value: number): string {
  return `${value} ${value === 1 ? "person" : "people"}`;
}

function getLocationLabel(alert: OperationsAlert): string {
  if (alert.barangayDisplayName && alert.districtNo) {
    return `${alert.barangayDisplayName} · District ${alert.districtNo}`;
  }
  if (alert.barangayDisplayName) return alert.barangayDisplayName;
  if (alert.districtNo) return `District ${alert.districtNo}`;
  const coordinates = getAlertCoordinates(alert);
  return coordinates.latitude !== null && coordinates.longitude !== null
    ? `${formatCoordinate(coordinates.latitude)}, ${formatCoordinate(coordinates.longitude)}`
    : "Location not recorded";
}

function statusLabel(status: string): string {
  const normalized = status.toUpperCase();
  if (normalized === "VERIFIED") return "Verified";
  if (normalized === "RECEIVED") return "Received";
  return normalized.toLowerCase().replace(/(^|_)\w/g, (part) => part.toUpperCase());
}

function connectionCopy(connection: OperationsConnectionState): string {
  switch (connection) {
    case "connected":
      return COMMAND_CENTER_COPY.connected;
    case "disconnected":
      return COMMAND_CENTER_COPY.disconnected;
    case "error":
      return "Realtime issue";
    default:
      return COMMAND_CENTER_COPY.connecting;
  }
}

function ConnectionIcon({ connection }: { connection: OperationsConnectionState }) {
  return connection === "connected" ? (
    <WifiHigh size={15} weight="bold" aria-hidden="true" />
  ) : (
    <WifiSlash size={15} weight="bold" aria-hidden="true" />
  );
}

function getSafeError(error: unknown): string {
  if (error instanceof OperationsClientError) return error.message;
  return "The operations snapshot could not be loaded.";
}

export function CommandCenterShell() {
  const [client] = useState<OperationsClient>(() => createOperationsClient());
  const [state, setState] = useState<OperationsState>(() =>
    createOperationsState({}),
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connection, setConnection] =
    useState<OperationsConnectionState>("connecting");
  const [filter, setFilter] = useState<StatusFilter>("ALL");
  const [layers, setLayers] = useState<LayerState>(INITIAL_LAYERS);
  const [acknowledgingId, setAcknowledgingId] = useState<string | null>(null);
  const [acknowledgementMessage, setAcknowledgementMessage] = useState<
    string | null
  >(null);
  const [headerClock, setHeaderClock] = useState<Date | null>(null);
  const [operatorSession, setOperatorSession] = useState<OperatorSession | null>(
    () => client.session(),
  );
  const [operationalSnapshot, setOperationalSnapshot] =
    useState<OperationalSnapshot | null>(null);
  const [operationalLoading, setOperationalLoading] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);
  const hydratedRef = useRef(false);
  const connectedOnceRef = useRef(false);
  const reconciliationCursorRef = useRef(createReconciliationCursor());
  const [reconciliationVersion, setReconciliationVersion] = useState(0);

  useEffect(() => {
    const updateClock = () => setHeaderClock(new Date());
    updateClock();
    const timer = window.setInterval(updateClock, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const loadSnapshot = useCallback(async () => {
    try {
      const snapshot = await client.fetchSnapshot();
      const isInitialHydration = !hydratedRef.current;
      setState((previous) =>
        (() => {
          const next = isInitialHydration
            ? createOperationsState(snapshot)
            : reconcileOperationsSnapshot(previous, snapshot);
          return isInitialHydration
            ? {
                ...next,
                selectedAlertId: initialSelectedAlertId(next.alerts, next.selectedAlertId),
              }
            : next;
        })(),
      );
      hydratedRef.current = true;
      setError(null);
    } catch (loadError) {
      setError(getSafeError(loadError));
    } finally {
      setLoading(false);
    }
  }, [client]);

  const loadOperational = useCallback(async () => {
    if (!operatorSession) {
      setOperationalSnapshot(null);
      return;
    }
    setOperationalLoading(true);
    setReconciliationVersion((version) => version + 1);
    try {
      setOperationalSnapshot(await client.fetchOperationalSnapshot());
    } catch (loadError) {
      if (loadError instanceof OperationsClientError && loadError.status === 401) {
        client.logout();
        setOperatorSession(null);
        setOperationalSnapshot(null);
      }
      setError(getSafeError(loadError));
    } finally {
      setOperationalLoading(false);
    }
  }, [client, operatorSession]);

  useEffect(() => {
    void loadSnapshot();
    const unsubscribe = client.subscribe(
      (event) => {
        setState((previous) => applyOperationsEvent(previous, event));
        setError(null);
      },
      (nextConnection) => {
        setConnection(nextConnection);
        if (nextConnection === "connected") {
          if (connectedOnceRef.current) void loadSnapshot();
          if (operatorSession) void loadOperational();
          connectedOnceRef.current = true;
        }
      },
      (event) => {
        const plan = planOperationalReconciliation(
          {
            trigger: "event",
            event,
            selectedIncidentId: null,
            selectedDispatchId: null,
          },
          reconciliationCursorRef.current,
        );
        reconciliationCursorRef.current = plan.cursor;
        if (operatorSession && plan.intent.accepted) void loadOperational();
      },
    );
    return unsubscribe;
  }, [client, loadOperational, loadSnapshot, operatorSession]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadOperational();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadOperational]);

  const submitLogin = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setLoginBusy(true);
      setLoginError(null);
      try {
        const session = await client.login(loginUsername.trim(), loginPassword);
        setOperatorSession(session);
        reconciliationCursorRef.current = createReconciliationCursor();
        setReconciliationVersion((version) => version + 1);
        setLoginOpen(false);
        setLoginPassword("");
        setError(null);
      } catch (loginFailure) {
        setLoginError(getSafeError(loginFailure));
      } finally {
        setLoginBusy(false);
      }
    },
    [client, loginPassword, loginUsername],
  );

  const signOut = useCallback(() => {
    client.logout();
    reconciliationCursorRef.current = createReconciliationCursor();
    setOperatorSession(null);
    setOperationalSnapshot(null);
    setLoginError(null);
  }, [client]);

  const derived = useMemo(
    () => deriveOperations(state, { status: filter }),
    [filter, state],
  );
  const recentEvents = useMemo(() => state.alerts.slice(0, 8), [state.alerts]);
  const selectedAlert = useMemo(
    () =>
      state.selectedAlertId === null
        ? null
        : state.alerts.find((alert) => alert.id === state.selectedAlertId) ??
          null,
    [state.alerts, state.selectedAlertId],
  );
  const operationalMetrics = deriveOperationalMetrics(
    operationalSnapshot,
    operatorSession !== null,
    state.alerts.length,
  );
  const availableAssets = state.responders.filter(
    (responder) => responder.status.toUpperCase() === "AVAILABLE",
  ).length;
  const feedHealthy = !loading && !error && connection !== "error";
  const selectAlert = useCallback((alertId: string) => {
    setAcknowledgementMessage(null);
    setState((previous) => ({ ...previous, selectedAlertId: alertId }));
  }, []);
  const clearSelection = useCallback(() => {
    setAcknowledgementMessage(null);
    setState((previous) => ({ ...previous, selectedAlertId: null }));
  }, []);

  const acknowledge = useCallback(async () => {
    if (!selectedAlert || selectedAlert.status.toUpperCase() !== "RECEIVED") {
      return;
    }
    if (!operatorSession) {
      setLoginError(null);
      setLoginOpen(true);
      return;
    }
    setAcknowledgingId(selectedAlert.id);
    setAcknowledgementMessage(null);
    try {
      await client.acknowledge(selectedAlert.id);
      await loadSnapshot();
      await loadOperational();
      setAcknowledgementMessage(COMMAND_CENTER_COPY.acknowledged);
      setError(null);
    } catch (acknowledgeError) {
      setError(getSafeError(acknowledgeError));
    } finally {
      setAcknowledgingId(null);
    }
  }, [client, loadOperational, loadSnapshot, operatorSession, selectedAlert]);

  const activeCount = operatorSession
    ? Number(operationalMetrics.activeValue)
    : state.alerts.length;

  return (
    <main className={styles.page}>
      <header className={styles.topbar}>
        <div className={styles.brandBlock}>
          <div className={styles.brandMark} aria-hidden="true">
            <svg viewBox="0 0 32 36" focusable="false">
              <path d="M16 1.5 29 6.2v10.4c0 8.1-5.2 14.8-13 17.8C8.2 31.4 3 24.7 3 16.6V6.2z" />
              <path d="M16 9v14M9 16h14" className={styles.brandMarkCross} />
            </svg>
          </div>
          <div>
            <h1 className={styles.title}>
              <span>ResQ</span><em>City</em>
            </h1>
            <p className={styles.brandSubline}>QUEZON CITY COMMAND CENTER</p>
          </div>
        </div>
        <div className={styles.topbarStatus}>
          <div className={styles.localDemoBlock}>
            <span className={styles.liveFlag}><i aria-hidden="true" />{connection === "connected" && !error ? "OPERATIONS ONLINE" : connection === "connecting" ? "CONNECTING" : "OPERATIONS ATTENTION"}</span>
            <span className={styles.localDemoNote}>Oracle-backed reports · realtime updates</span>
          </div>
          <div className={styles.headerAlert} aria-label="Report notifications">
            <BellRinging size={20} weight="duotone" aria-hidden="true" />
            {activeCount > 0 ? <span className={styles.headerAlertDot} aria-hidden="true" /> : null}
          </div>
          <div
            className={styles.connectionStatus}
            role="status"
            aria-live="polite"
            aria-label={connectionCopy(connection)}
          >
            <ConnectionIcon connection={connection} />
            <span>{connectionCopy(connection)}</span>
          </div>
          <div className={styles.headerClock}>
            <strong>{formatHeaderClock(headerClock)}</strong>
            <small>{formatHeaderDate(headerClock)}</small>
          </div>
          {operatorSession ? (
            <div className={styles.operatorIdentity}>
              <span>OPERATOR ONLINE</span>
              <strong>{operatorSession.user.displayName || operatorSession.user.username}</strong>
              <button className={styles.textAction} type="button" onClick={signOut}>
                SIGN OUT
              </button>
            </div>
          ) : (
            <button
              className={styles.operatorAccessButton}
              type="button"
              onClick={() => {
                setLoginError(null);
                setLoginOpen(true);
              }}
            >
              OPERATOR ACCESS
            </button>
          )}
        </div>
      </header>

      <section className={styles.metrics} aria-label="Operational summary">
        <div className={`${styles.metric} ${styles.metricOperational}`}>
          <span className={styles.metricLabel}>City status</span>
          <strong className={`${styles.metricValue} ${feedHealthy ? "" : styles.metricAttention}`}>
            {loading ? "LOADING" : feedHealthy ? "OPERATIONAL" : "ATTENTION"}
          </strong>
          <ShieldCheck size={19} weight="duotone" aria-hidden="true" />
           <span className={styles.metricSubline}>{feedHealthy ? "Oracle OK" : "Feed issue"}</span>
        </div>
        <div className={styles.metric}>
          <span className={styles.metricLabel}>{operationalMetrics.activeLabel}</span>
          <strong className={styles.metricValue}>{operationalMetrics.activeValue}</strong>
          <span className={styles.metricDelta}>{operationalMetrics.activeSubline}</span>
          <BellRinging size={18} weight="bold" aria-hidden="true" />
        </div>
        <div className={styles.metric}>
          <span className={styles.metricLabel}>Units standby</span>
          <strong className={styles.metricValue}>{availableAssets}</strong>
          <span className={styles.metricDelta}>{state.responders.length ? `${Math.round((availableAssets / state.responders.length) * 100)}% available` : "—"}</span>
          <Truck size={18} weight="bold" aria-hidden="true" />
        </div>
        <div className={styles.metric}>
          <span className={styles.metricLabel}>Response telemetry</span>
          <strong className={styles.metricValue}>{operationalMetrics.telemetryValue}</strong>
          <span className={styles.metricDelta}>{operationalMetrics.telemetrySubline}</span>
          <Crosshair size={18} weight="bold" aria-hidden="true" />
        </div>
        <div className={styles.metric}>
          <span className={styles.metricLabel}>Weather context</span>
          <strong className={styles.metricValue}>—</strong>
          <span className={styles.metricDelta}>Provider unavailable</span>
          <Drop size={18} weight="bold" aria-hidden="true" />
        </div>
      </section>

      {error ? (
        <div className={styles.errorBanner} role="alert">
          <WarningCircle size={18} weight="bold" aria-hidden="true" />
          <span>{error}</span>
          <button
            className={styles.inlineButton}
            type="button"
            onClick={() => {
              setLoading(true);
              void loadSnapshot();
            }}
          >
            <ArrowClockwise size={15} weight="bold" aria-hidden="true" />
            {COMMAND_CENTER_COPY.retry}
          </button>
        </div>
      ) : null}

      <div className={styles.workspaceGrid}>
        <aside className={`${styles.panel} ${styles.queuePanel}`} aria-labelledby="queue-heading">
          <div className={styles.panelHeader}>
            <div>
              <div className={styles.panelTitleRow}>
                <h2 className={styles.panelTitle} id="queue-heading">
                  LIVE OPERATIONS
                </h2>
                <span className={styles.countBadge}>{state.alerts.length}</span>
                <span className={styles.livePill}><i aria-hidden="true" /> LIVE</span>
              </div>
              <p className={styles.panelDescription}>{COMMAND_CENTER_COPY.queueDescription}</p>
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
                <span>{value === "ALL"
                  ? COMMAND_CENTER_COPY.all
                  : value === "RECEIVED"
                    ? COMMAND_CENTER_COPY.received
                    : COMMAND_CENTER_COPY.verified}</span>
                <small>{value === "ALL" ? state.alerts.length : derived.statusCounts[value] ?? 0}</small>
              </button>
            ))}
          </div>

          <div className={styles.queueList}>
            {loading && state.alerts.length === 0 ? (
              <div className={styles.loadingList} aria-label={COMMAND_CENTER_COPY.loading}>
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
                      <span className={styles.alertRowLocation}>{getLocationLabel(alert)}</span>
                      <span className={styles.alertRowMeta}>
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

        <section className={`${styles.panel} ${styles.mapPanel}`} aria-labelledby="map-heading">
          <div className={styles.mapPanelHeader}>
            <div>
              <div className={styles.panelTitleRow}>
                <MapPin size={18} weight="bold" aria-hidden="true" />
                <h2 className={styles.panelTitle} id="map-heading">
                  {COMMAND_CENTER_COPY.mapTitle}
                </h2>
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
              onSelectAlert={selectAlert}
            />
          </div>
          <div className={styles.timelineStrip} aria-label="Recent stored report timeline">
            <div className={styles.timelineStripHeading}>
              <span>LIVE TIMELINE</span>
              <small>{recentEvents.length} events</small>
            </div>
            <ol className={styles.timelineStripList}>
              {recentEvents.length === 0 ? (
                <li className={styles.timelineStripEmpty}>Waiting for the first committed report.</li>
              ) : (
                recentEvents.map((alert) => (
                  <li key={alert.id}>
                    <span className={`${styles.timelineStripDot} ${alert.status === "VERIFIED" ? styles.timelineStripDotVerified : styles.timelineStripDotReceived}`} />
                    <span className={styles.timelineStripEvent}>
                      <strong>{alert.emergencyType}</strong>
                      <small>{formatTime(alert.receivedAt || alert.reportedAt)} · {statusLabel(alert.status)}</small>
                    </span>
                  </li>
                ))
              )}
            </ol>
          </div>
        </section>

        <aside className={`${styles.panel} ${styles.inspectorPanel}`} aria-labelledby="inspector-heading">
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.panelTitle} id="inspector-heading">REPORT INSPECTOR</h2>
              <p className={styles.panelDescription}>Stored details from the operations read model.</p>
            </div>
            <button
              className={styles.inspectorClose}
              type="button"
              aria-label="Clear selected report"
              title="Clear selected report"
              onClick={clearSelection}
            >
              <X size={18} weight="bold" aria-hidden="true" />
            </button>
          </div>

          {!selectedAlert ? (
            <div className={styles.inspectorEmpty}>
              <Crosshair size={28} weight="duotone" aria-hidden="true" />
              <strong>{COMMAND_CENTER_COPY.selectReport}</strong>
              <p>Choose a queue item or map marker to open its report context.</p>
            </div>
          ) : (
            <div className={styles.inspectorContent}>
              <div className={styles.inspectorHeading}>
                <span className={`${styles.alertIcon} ${styles[`alertIcon${selectedAlert.emergencyType}`]}`}>
                  <EmergencyIcon type={selectedAlert.emergencyType} size={20} />
                </span>
                <div>
                  <p className={styles.inspectorType}>{selectedAlert.emergencyType} SOS</p>
                  <h3>{wrapReportReference(selectedAlert.reference)}</h3>
                  <p className={styles.inspectorSubline}>{formatTime(selectedAlert.receivedAt || selectedAlert.reportedAt)} · {getLocationLabel(selectedAlert)}</p>
                </div>
                <span className={`${styles.statusTag} ${selectedAlert.status.toUpperCase() === "VERIFIED" ? styles.statusVerified : styles.statusReceived}`}>
                  {statusLabel(selectedAlert.status)}
                </span>
              </div>

              <div className={styles.inspectorFacts} aria-label="Report summary">
                <div><span>STATUS</span><strong className={selectedAlert.status.toUpperCase() === "VERIFIED" ? styles.factGood : styles.factAlert}>{statusLabel(selectedAlert.status).toUpperCase()}</strong></div>
                <div><span>SOURCE</span><strong>SOS REPORT</strong></div>
                <div><span>REPORT TIME</span><strong>{formatTime(selectedAlert.receivedAt || selectedAlert.reportedAt)}</strong></div>
                <div><span>PEOPLE AFFECTED</span><strong>{selectedAlert.peopleCount}</strong></div>
              </div>

              <div className={styles.inspectorTabs} role="tablist" aria-label="Report sections">
                <span className={styles.inspectorTabActive} role="tab" aria-selected="true">DETAILS</span>
                <button className={styles.inspectorTab} type="button" role="tab" aria-selected="false" disabled aria-label="Media unavailable: media records are not available" title="Media records unavailable">MEDIA</button>
                <button className={styles.inspectorTab} type="button" role="tab" aria-selected="false" disabled aria-label="Notes unavailable: notes workflow is not available" title="Notes workflow unavailable">NOTES</button>
                <span className={styles.inspectorTab} role="tab" aria-selected="false" title="Operational history is shown below after sign-in">HISTORY</span>
              </div>

              <div className={styles.inspectorDetailSplit}>
                <div className={styles.inspectorDetailColumn}>
                  <dl className={styles.detailList}>
                    <div>
                      <dt><MapPin size={14} weight="bold" aria-hidden="true" />Location</dt>
                      <dd>{getLocationLabel(selectedAlert)}</dd>
                    </div>
                    <div>
                      <dt><Crosshair size={14} weight="bold" aria-hidden="true" />Coordinates</dt>
                      <dd>
                        {formatCoordinate(getAlertCoordinates(selectedAlert).latitude)}, {formatCoordinate(getAlertCoordinates(selectedAlert).longitude)}
                        {selectedAlert.gpsAccuracyMeters !== null && selectedAlert.gpsAccuracyMeters !== undefined
                          ? ` · ±${selectedAlert.gpsAccuracyMeters.toFixed(1)} m`
                          : " · accuracy not recorded"}
                      </dd>
                    </div>
                    <div>
                      <dt><WifiHigh size={14} weight="bold" aria-hidden="true" />Connectivity</dt>
                      <dd>{selectedAlert.connectivityCode || "Not recorded"} · {selectedAlert.transportCode || "transport not recorded"}</dd>
                    </div>
                    <div>
                      <dt><UsersThree size={14} weight="bold" aria-hidden="true" />People count</dt>
                      <dd>{selectedAlert.peopleCount}</dd>
                    </div>
                  </dl>

                  <div className={styles.messageBlock}>
                    <span className={styles.detailLabel}>Message</span>
                    <p>{selectedAlert.description || "No message provided."}</p>
                  </div>
                </div>

                <div className={styles.inspectorTimelineColumn}>
                  <div className={styles.timelineBlock}>
                    <span className={styles.detailLabel}>Report timeline</span>
                    <ol className={styles.timeline}>
                      <li>
                        <span className={styles.timelineMarker}><Broadcast size={12} weight="bold" aria-hidden="true" /></span>
                        <span><strong>Received</strong><small>{formatDateTime(selectedAlert.receivedAt || selectedAlert.reportedAt)}</small></span>
                      </li>
                      {selectedAlert.status.toUpperCase() === "VERIFIED" ? (
                        <li>
                          <span className={`${styles.timelineMarker} ${styles.timelineMarkerVerified}`}><CheckCircle size={12} weight="bold" aria-hidden="true" /></span>
                          <span><strong>Verified</strong><small>Persisted acknowledgement</small></span>
                        </li>
                      ) : null}
                    </ol>
                  </div>
                </div>
              </div>

              {acknowledgementMessage ? <p className={styles.successMessage} role="status">{acknowledgementMessage}</p> : null}
              {selectedAlert.status.toUpperCase() === "RECEIVED" ? (
                <button
                  className={styles.acknowledgeButton}
                  type="button"
                  disabled={acknowledgingId === selectedAlert.id}
                  onClick={() => void acknowledge()}
                >
                  <ShieldCheck size={18} weight="bold" aria-hidden="true" />
                  {!operatorSession
                    ? "SIGN IN TO ACKNOWLEDGE"
                    : acknowledgingId === selectedAlert.id
                      ? "Saving acknowledgement…"
                      : COMMAND_CENTER_COPY.acknowledge}
                </button>
              ) : (
                <div className={styles.verifiedNotice}>
                  <CheckCircle size={17} weight="bold" aria-hidden="true" />
                  {COMMAND_CENTER_COPY.acknowledged}
                </div>
              )}
              <OperationalWorkspace
                key={selectedAlert.id}
                alert={selectedAlert}
                client={client}
                session={operatorSession}
                snapshot={operationalSnapshot}
                loading={operationalLoading}
                reconciliationVersion={reconciliationVersion}
                onOpenLogin={() => {
                  setLoginError(null);
                  setLoginOpen(true);
                }}
                onRefresh={loadOperational}
              />
            </div>
          )}
        </aside>
      </div>

      <div className={styles.mapFooter}>
            <div className={styles.layerControl}>
              <span className={styles.layerHeading}><MapTrifold size={15} weight="bold" aria-hidden="true" /> MAP LAYERS &amp; FILTERS</span>
              {(
                [
                  ["responders", "Response assets", Truck],
                  ["evacuationCenters", "Evacuation sites", HouseLine],
                  ["hospitals", "Hospitals", Hospital],
                ] as const
              ).map(([key, label, Icon]) => (
                <label className={styles.layerToggle} key={key}>
                  <input
                    checked={layers[key]}
                    type="checkbox"
                    onChange={(event) =>
                      setLayers((previous) => ({
                        ...previous,
                        [key]: event.target.checked,
                      }))
                    }
                  />
                  <Icon size={14} weight="bold" aria-hidden="true" />
                  <span>{label}</span>
                </label>
              ))}
              <span className={styles.layerUnavailable} aria-label="Fire stations layer unavailable">
                <Fire size={14} weight="bold" aria-hidden="true" />
                <span>Fire stations</span>
                <small>—</small>
              </span>
              <span className={styles.layerUnavailable} aria-label="Police stations layer unavailable">
                <ShieldCheck size={14} weight="bold" aria-hidden="true" />
                <span>Police stations</span>
                <small>—</small>
              </span>
              <span className={styles.layerUnavailable} aria-label="Traffic cameras layer unavailable">
                <Broadcast size={14} weight="bold" aria-hidden="true" />
                <span>Traffic cameras</span>
                <small>—</small>
              </span>
            </div>
            <button className={styles.customizeLayers} type="button" disabled aria-label="Customize map layers unavailable: layer customization is not available" title="Layer customization unavailable">
              <Funnel size={15} weight="bold" aria-hidden="true" /> CUSTOMIZE
            </button>
          </div>

      {loginOpen ? (
        <div className={styles.loginBackdrop} role="presentation">
          <form className={styles.loginCard} onSubmit={submitLogin} aria-label="Operator sign in">
            <div className={styles.loginHeader}>
              <div>
                <span className={styles.eyebrow}>SECURE CONTROL</span>
                <h2>Operator access</h2>
              </div>
              <button
                className={styles.inspectorClose}
                type="button"
                aria-label="Close operator access"
                onClick={() => setLoginOpen(false)}
              >
                <X size={18} weight="bold" aria-hidden="true" />
              </button>
            </div>
            <p className={styles.loginHint}>Use an authorized ResQCity operator account to commit Oracle-backed actions.</p>
            <label className={styles.loginField}>
              <span>USERNAME</span>
              <input
                autoComplete="username"
                autoFocus
                value={loginUsername}
                onChange={(event) => setLoginUsername(event.target.value)}
                required
              />
            </label>
            <label className={styles.loginField}>
              <span>PASSWORD</span>
              <input
                autoComplete="current-password"
                type="password"
                value={loginPassword}
                onChange={(event) => setLoginPassword(event.target.value)}
                required
              />
            </label>
            {loginError ? <p className={styles.operationalError} role="alert">{loginError}</p> : null}
            <div className={styles.loginActions}>
              <button className={styles.secondaryAction} type="button" onClick={() => setLoginOpen(false)}>CANCEL</button>
              <button className={styles.primaryAction} type="submit" disabled={loginBusy}>
                {loginBusy ? "AUTHENTICATING…" : "SIGN IN"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </main>
  );
}
