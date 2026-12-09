"use client";

import type { FormEvent, ReactNode } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { COMMAND_CENTER_COPY } from "@/lib/command-center-copy";
import { accessTokenExpiresAt } from "@/lib/session-expiry";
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
import {
  getInitialOperatorSession,
  restoreOperatorSession,
} from "@/lib/operator-session-hydration";
import type { OperationsAlert } from "@/lib/operations-types";
import type {
  OperationalSnapshot,
  OperatorSession,
} from "@/lib/operational-types";

export type StatusFilter = "ALL" | "RECEIVED" | "VERIFIED";

export type LayerState = {
  responders: boolean;
  evacuationCenters: boolean;
  hospitals: boolean;
};

const INITIAL_LAYERS: LayerState = {
  responders: true,
  evacuationCenters: true,
  hospitals: true,
};

export type OperationsContextValue = {
  client: OperationsClient;
  state: OperationsState;
  selectedAlert: OperationsAlert | null;
  derived: ReturnType<typeof deriveOperations>;
  recentEvents: OperationsAlert[];
  loading: boolean;
  error: string | null;
  connection: OperationsConnectionState;
  filter: StatusFilter;
  layers: LayerState;
  operatorSession: OperatorSession | null;
  sessionReady: boolean;
  resumedSession: boolean;
  operationalSnapshot: OperationalSnapshot | null;
  operationalLoading: boolean;
  reconciliationVersion: number;
  intelligenceVersions: Record<number, number>;
  acknowledgingId: string | null;
  acknowledgementMessage: string | null;
  operationalMetrics: ReturnType<typeof deriveOperationalMetrics>;
  availableAssets: number;
  feedHealthy: boolean;
  loginOpen: boolean;
  loginUsername: string;
  loginPassword: string;
  loginError: string | null;
  loginBusy: boolean;
  setFilter: (filter: StatusFilter) => void;
  toggleLayer: (key: keyof LayerState) => void;
  selectAlert: (alertId: string) => void;
  clearSelection: () => void;
  loadSnapshot: () => Promise<void>;
  loadOperational: () => Promise<void>;
  reconcileSession: () => Promise<OperatorSession["user"] | null>;
  retrySnapshot: () => void;
  acknowledge: () => Promise<void>;
  openLogin: () => void;
  closeLogin: () => void;
  setLoginUsername: (username: string) => void;
  setLoginPassword: (password: string) => void;
  submitLogin: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  signOut: () => void;
};

const OperationsContext = createContext<OperationsContextValue | null>(null);

export function getConnectionLabel(
  connection: OperationsConnectionState,
): string {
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

function getSafeError(error: unknown): string {
  if (error instanceof OperationsClientError) return error.message;
  return "The operations snapshot could not be loaded.";
}

export function OperationsProvider({ children }: { children: ReactNode }) {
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
  const [operatorSession, setOperatorSession] = useState<OperatorSession | null>(
    getInitialOperatorSession,
  );
  const [operationalSnapshot, setOperationalSnapshot] =
    useState<OperationalSnapshot | null>(null);
  const [operationalLoading, setOperationalLoading] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [resumedSession, setResumedSession] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);
  const hydratedRef = useRef(false);
  const connectedOnceRef = useRef(false);
  const operatorSessionRef = useRef<OperatorSession | null>(operatorSession);
  const reconciliationCursorRef = useRef(createReconciliationCursor());
  const [reconciliationVersion, setReconciliationVersion] = useState(0);
  const [intelligenceVersions, setIntelligenceVersions] = useState<Record<number, number>>({});

  useEffect(() => {
    operatorSessionRef.current = operatorSession;
  }, [operatorSession]);

  const expireSession = useCallback(
    (message = "Your session has expired or was signed out. Sign in again.") => {
      client.logout();
      operatorSessionRef.current = null;
      reconciliationCursorRef.current = createReconciliationCursor();
      hydratedRef.current = false;
      connectedOnceRef.current = false;
      setOperatorSession(null);
      setOperationalSnapshot(null);
      setState(createOperationsState({}));
      setConnection("disconnected");
      setLoading(false);
      setError(null);
      setLoginError(message);
    },
    [client],
  );

  const reconcileSession = useCallback(async () => {
    if (!operatorSessionRef.current) return null;
    try {
      const { user } = await client.fetchMe();
      setOperatorSession((previous) => {
        if (!previous) return null;
        if (
          previous.user.userId === user.userId &&
          previous.user.username === user.username &&
          previous.user.role === user.role &&
          previous.user.displayName === user.displayName &&
          previous.user.email === user.email
        ) {
          return previous;
        }
        const nextSession: OperatorSession = {
          ...previous,
          user: { ...previous.user, ...user },
        };
        operatorSessionRef.current = nextSession;
        return nextSession;
      });
      return user;
    } catch (meError) {
      if (meError instanceof OperationsClientError && meError.status === 401) {
        expireSession();
        return null;
      }
      return operatorSessionRef.current?.user ?? null;
    }
  }, [client, expireSession]);

  const loadSnapshot = useCallback(async () => {
    if (!operatorSessionRef.current) {
      setLoading(false);
      return;
    }
    try {
      const snapshot = await client.fetchSnapshot();
      const isInitialHydration = !hydratedRef.current;
      setState((previous) => {
        const next = isInitialHydration
          ? createOperationsState(snapshot)
          : reconcileOperationsSnapshot(previous, snapshot);
        return isInitialHydration
          ? {
              ...next,
              selectedAlertId: initialSelectedAlertId(
                next.alerts,
                next.selectedAlertId,
              ),
            }
          : next;
      });
      hydratedRef.current = true;
      setError(null);
    } catch (loadError) {
      if (loadError instanceof OperationsClientError && loadError.status === 401) {
        expireSession();
        return;
      }
      setError(getSafeError(loadError));
    } finally {
      setLoading(false);
    }
  }, [client, expireSession]);

  const loadOperational = useCallback(async () => {
    const session = operatorSessionRef.current;
    if (!session) {
      setOperationalSnapshot(null);
      setOperationalLoading(false);
      return;
    }
    setOperationalLoading(true);
    setReconciliationVersion((version) => version + 1);
    try {
      setOperationalSnapshot(await client.fetchOperationalSnapshot());
    } catch (loadError) {
      if (loadError instanceof OperationsClientError && loadError.status === 401) {
        expireSession();
        return;
      }
      if (loadError instanceof OperationsClientError && loadError.status === 403) {
        void reconcileSession();
      }
      setError(getSafeError(loadError));
    } finally {
      setOperationalLoading(false);
    }
  }, [client, expireSession, reconcileSession]);

  const sessionToken = operatorSession?.accessToken ?? null;

  useEffect(() => {
    if (!sessionToken) return undefined;
    const expiresAt = accessTokenExpiresAt(sessionToken);
    if (expiresAt === null) return undefined;
    // Sign out when the token lapses instead of showing a stale, signed-in screen.
    const delay = Math.min(Math.max(expiresAt - Date.now(), 0), 2_147_483_647);
    const timer = window.setTimeout(
      () => expireSession("Your session ended. Sign in again to continue."),
      delay,
    );
    return () => window.clearTimeout(timer);
  }, [expireSession, sessionToken]);

  useEffect(() => {
    if (!sessionToken) {
      hydratedRef.current = false;
      connectedOnceRef.current = false;
      const timer = window.setTimeout(() => {
        setConnection("disconnected");
        setLoading(false);
        setOperationalSnapshot(null);
      }, 0);
      return () => window.clearTimeout(timer);
    }

    connectedOnceRef.current = false;
    void reconcileSession();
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
          if (operatorSessionRef.current) void loadOperational();
          connectedOnceRef.current = true;
        }
      },
      (event) => {
        if (event.eventName === "intelligence.updated") {
          const payloadId =
            typeof event.payload?.sosReportId === "number" && event.payload.sosReportId > 0
              ? event.payload.sosReportId
              : 0;
          const reportId =
            typeof event.entityId === "number" && event.entityId > 0
              ? event.entityId
              : payloadId;
          setIntelligenceVersions((previous) => ({
            ...previous,
            0: (previous[0] ?? 0) + 1,
            ...(reportId > 0 ? { [reportId]: (previous[reportId] ?? 0) + 1 } : {}),
          }));
          return;
        }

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
        if (operatorSessionRef.current && plan.intent.accepted) {
          void loadOperational();
        }
      },
    );
    return unsubscribe;
  }, [client, loadOperational, loadSnapshot, reconcileSession, sessionToken]);

  useEffect(() => {
    if (!sessionToken) return undefined;
    const timer = window.setTimeout(() => {
      void loadOperational();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadOperational, sessionToken]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const restoredSession = restoreOperatorSession(
        operatorSessionRef.current,
        client.session(),
      );
      setSessionReady(true);
      setResumedSession(Boolean(restoredSession));
      if (restoredSession === operatorSessionRef.current) return;
      operatorSessionRef.current = restoredSession;
      setOperatorSession(restoredSession);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [client]);

  const openLogin = useCallback(() => {
    setLoginError(null);
    setLoginOpen(true);
  }, []);

  const closeLogin = useCallback(() => {
    setLoginOpen(false);
    setLoginError(null);
    setLoginPassword("");
  }, []);

  const submitLogin = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setLoginBusy(true);
      setLoginError(null);
      try {
        const session = await client.login(loginUsername.trim(), loginPassword);
        operatorSessionRef.current = session;
        setOperatorSession(session);
        setResumedSession(false);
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
    operatorSessionRef.current = null;
    reconciliationCursorRef.current = createReconciliationCursor();
    hydratedRef.current = false;
    connectedOnceRef.current = false;
    setOperatorSession(null);
    setOperationalSnapshot(null);
    setState(createOperationsState({}));
    setConnection("disconnected");
    setLoading(false);
    setError(null);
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

  const toggleLayer = useCallback((key: keyof LayerState) => {
    setLayers((previous) => ({ ...previous, [key]: !previous[key] }));
  }, []);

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
    if (!operatorSessionRef.current) {
      openLogin();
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
  }, [client, loadOperational, loadSnapshot, openLogin, selectedAlert]);

  const value = useMemo<OperationsContextValue>(
    () => ({
      client,
      state,
      selectedAlert,
      derived,
      recentEvents,
      loading,
      error,
      connection,
      filter,
      layers,
      operatorSession,
      sessionReady,
      resumedSession,
      operationalSnapshot,
      operationalLoading,
      reconciliationVersion,
      intelligenceVersions,
      acknowledgingId,
      acknowledgementMessage,
      operationalMetrics,
      availableAssets,
      feedHealthy,
      loginOpen,
      loginUsername,
      loginPassword,
      loginError,
      loginBusy,
      setFilter,
      toggleLayer,
      selectAlert,
      clearSelection,
      loadSnapshot,
      loadOperational,
      reconcileSession,
      retrySnapshot: () => {
        setLoading(true);
        void loadSnapshot();
      },
      acknowledge,
      openLogin,
      closeLogin,
      setLoginUsername,
      setLoginPassword,
      submitLogin,
      signOut,
    }),
    [
      acknowledge,
      acknowledgementMessage,
      acknowledgingId,
      availableAssets,
      clearSelection,
      client,
      closeLogin,
      connection,
      derived,
      error,
      feedHealthy,
      filter,
      intelligenceVersions,
      layers,
      loadOperational,
      loadSnapshot,
      loginBusy,
      loginError,
      loginOpen,
      loginPassword,
      loginUsername,
      operationalLoading,
      operationalMetrics,
      operationalSnapshot,
      operatorSession,
      reconcileSession,
      sessionReady,
      resumedSession,
      openLogin,
      recentEvents,
      reconciliationVersion,
      selectAlert,
      selectedAlert,
      signOut,
      state,
      submitLogin,
      toggleLayer,
      loading,
    ],
  );

  return (
    <OperationsContext.Provider value={value}>
      {children}
    </OperationsContext.Provider>
  );
}

export function useOperations(): OperationsContextValue {
  const context = useContext(OperationsContext);
  if (!context) {
    throw new Error("useOperations must be used within OperationsProvider");
  }
  return context;
}

export function formatOperationCoordinate(value: number | null): string {
  return value === null || !Number.isFinite(value) ? "—" : value.toFixed(5);
}

export { getAlertCoordinates };
