import NetInfo from '@react-native-community/netinfo';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as React from 'react';
import {
  ActivityIndicator,
  Animated,
  AccessibilityInfo,
  AppState,
  BackHandler,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  type TextStyle,
  useWindowDimensions,
  View,
  type ViewInstance,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { sosScreenCopy } from './src/screen-copy';
import { MobileButton, MobileSurface, StatusTag } from './src/MobilePrimitives';
import { ResQCityScreenBackground } from './src/ResQCityScreenBackground';
import { WelcomeScreen, type WelcomeSignal } from './src/WelcomeScreen';
import { markWelcomeSeen, shouldShowWelcome } from './src/welcome';
import { welcomeStorage } from './src/welcome-storage';
import { SanggaCitizenLockup } from './src/SanggaBrand';
import { gradient } from './src/theme/v4-material';
import { ScreenTransition } from './src/ScreenTransition';
import { LocationMapPreview } from './src/LocationMapPreview';
import { LocationPinPicker } from './src/LocationPinPicker';
import { screenAfterBack, screenAfterDetailsContinue, type AppScreen as Screen } from './src/screen-transitions';
import { shouldPulseTransmission } from './src/transmission-motion';
import {
  CATEGORY_OPTIONS,
  categoryKeyForApiType,
  categoryOptionForKey,
  mapCategoryToApiType,
  type CategoryKey,
} from './src/category-options';
import { captureLocation, demoLocationSnapshot, pinnedLocationSnapshot, type LocationSnapshot } from './src/sos/location';
import {
  createClientReportId,
  createSosQueueCoordinator,
  type SosQueueCoordinator,
} from './src/sos/queue';
import { createQueueStore } from './src/sos/store';
import { createHttpSosTransport } from './src/sos/transport';
import {
  getReportProgress,
  normalizeCitizenStage,
  sortQueueHistory,
} from './src/sos/history';
import {
  CitizenStatusError,
  fetchCitizenReportStatus,
  mergeCitizenReportStatus,
  operationsApiBaseUrl,
} from './src/sos/operations';
import {
  CITIZEN_LIFECYCLE_STAGES,
  type CitizenLifecycleStage,
  type CitizenReportStatusResponse,
  type QueueRecord,
  type QueueStatus,
  type SosPayload,
} from './src/sos/types';
import { validateSosForm, type SosFieldError } from './src/sos/validation';
import {
  RC_MATERIAL as HOME,
  RC_COLORS,
  RC_RADII,
  RC_SPACING,
  RC_V4,
} from './src/theme/resqcity-theme';

type QueueReadState = 'checking' | 'ready' | 'unavailable';
type RootTab = 'sos' | 'progress' | 'reports';
export type ReportStatusReadState = 'idle' | 'available' | 'unavailable' | 'legacy_unavailable';

export function screenForRootTab(tab: RootTab, isSubmitting: boolean): Screen | null {
  if (isSubmitting) return null;
  if (tab === 'sos') return 'home';
  return tab;
}

export function screenAfterQueueResult(status: QueueStatus): 'progress' | 'result' {
  return status === 'SENT' ? 'progress' : 'result';
}

export function selectProgressRecord(
  records: QueueRecord[],
  currentRecord: QueueRecord | null = null,
): QueueRecord | null {
  const matchingRecord = currentRecord
    ? records.find((record) => record.clientReportId === currentRecord.clientReportId)
    : undefined;
  const freshestRecord = currentRecord && (!matchingRecord || matchingRecord.updatedAt < currentRecord.updatedAt)
    ? currentRecord
    : matchingRecord;
  const history = freshestRecord
    ? [...records.filter((record) => record.clientReportId !== freshestRecord.clientReportId), freshestRecord]
    : records;

  return sortQueueHistory(history)[0] ?? null;
}

export function confirmedReportForRecord(
  record: QueueRecord | null,
  observedReport: CitizenReportStatusResponse | null,
): CitizenReportStatusResponse | null {
  if (!record || record.status !== 'SENT' || !observedReport) return null;

  const matchesRecord =
    (record.serverId !== undefined && observedReport.sosReportId === record.serverId) ||
    (Boolean(record.serverReference) && observedReport.sosReference === record.serverReference);

  return matchesRecord ? observedReport : null;
}

export function observedStatusForRecord(
  record: QueueRecord | null,
  observedReport: CitizenReportStatusResponse | null,
): CitizenLifecycleStage | null {
  return confirmedReportForRecord(record, observedReport)?.currentStage ?? null;
}

const COLORS = {
  ...RC_COLORS,
  surface: RC_COLORS.surface1,
  raised: RC_COLORS.surface2,
  raisedStrong: RC_COLORS.surface3,
  line: RC_COLORS.border,
  muted: RC_COLORS.textMuted,
  subtle: RC_COLORS.textSubtle,
  red: RC_COLORS.danger,
  amber: RC_COLORS.warning,
  amberWash: RC_COLORS.warningWash,
  green: RC_COLORS.success,
  greenWash: RC_COLORS.successWash,
  cyan: RC_COLORS.accentBright,
} as const;

const webMessageInputStyle: TextStyle & React.CSSProperties = {
  colorScheme: 'dark',
  scrollbarColor: `${HOME.edge} ${HOME.surface}`,
  scrollbarWidth: 'thin',
  outlineStyle: 'solid',
  outlineWidth: 0,
};

const STATUS_COPY: Record<
  QueueStatus,
  {
    title: string;
    support: string;
    icon: keyof typeof MaterialCommunityIcons.glyphMap;
    color: string;
  }
> = {
  PENDING: {
    title: sosScreenCopy.queuedTitle,
    support: sosScreenCopy.queuedSupport,
    icon: 'clock-outline',
    color: COLORS.amber,
  },
  SENT: {
    title: sosScreenCopy.sentTitle,
    support: sosScreenCopy.sentSupport,
    icon: 'check-circle-outline',
    color: COLORS.green,
  },
  ERROR: {
    title: sosScreenCopy.errorTitle,
    support: sosScreenCopy.errorSupport,
    icon: 'close-circle-outline',
    color: COLORS.dangerBright,
  },
};

function formatTimestamp(value: string): string {
  try {
    return new Date(value).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return value;
  }
}

function formatCoordinate(value: number): string {
  return value.toFixed(5);
}

function formatCoordinatePair(latitude: number, longitude: number): string {
  const northOrSouth = latitude < 0 ? 'S' : 'N';
  const eastOrWest = longitude < 0 ? 'W' : 'E';
  return `${formatCoordinate(Math.abs(latitude))}° ${northOrSouth}, ${formatCoordinate(Math.abs(longitude))}° ${eastOrWest}`;
}

function statusIsOnline(isOnline: boolean | null): boolean {
  return isOnline === true;
}

export function formatOperationsCount(count: number | null): string {
  return count === null ? '—' : `${count}`;
}

export type TransmissionPresentation = {
  title: string;
  stateLabel: string;
  stateSupport: string;
  savedValue: string;
  retryValue: string;
  tone: 'accent' | 'success' | 'danger';
};

export function getTransmissionPresentation(
  status: QueueStatus | null,
  isOnline: boolean | null,
  isSubmitting: boolean,
  observedStatus: string | null = null,
): TransmissionPresentation {
  if (isSubmitting && status === null) {
    return {
      title: 'Saving your report',
      stateLabel: 'SAVING REPORT',
      stateSupport: 'Saving your report locally before sending.',
      savedValue: 'Saving',
      retryValue: 'Not available yet',
      tone: 'accent',
    };
  }

  if (isSubmitting && status !== null && status !== 'SENT') {
    return {
      title: 'Sending emergency report',
      stateLabel: 'SENDING REPORT',
      stateSupport: 'Trying to send the report already saved on this device.',
      savedValue: 'Saved locally',
      retryValue: 'Attempt in progress',
      tone: 'accent',
    };
  }

  switch (status) {
    case 'PENDING':
      return {
        title: 'Report progress',
        stateLabel: 'SOS REPORT PROGRESS',
        stateSupport: isOnline === false
          ? 'Report saved locally. It will retry when your connection returns.'
          : isOnline === true
            ? 'Report saved locally and queued. Tap Retry now to try sending again.'
            : 'Report saved locally. Checking the connection before retry.',
        savedValue: 'Saved locally',
        retryValue: isOnline === true ? 'Manual' : 'Automatic on reconnection',
        tone: 'accent',
      };
    case 'SENT': {
      const progress = getReportProgress({ status }, observedStatus);
      switch (progress) {
        case 'RECEIVED':
          return {
            title: 'Report received',
            stateLabel: 'RECEIVED',
            stateSupport: 'Operations received the report. Verification has not been recorded.',
            savedValue: 'Saved locally',
            retryValue: 'Not needed',
            tone: 'success',
          };
        case 'VERIFIED':
          return {
            title: 'Report verified',
            stateLabel: 'VERIFIED',
            stateSupport: 'The command center verified this report.',
            savedValue: 'Saved locally',
            retryValue: 'Not needed',
            tone: 'success',
          };
        case 'DISPATCHED':
          return {
            title: 'Unit dispatched',
            stateLabel: 'DISPATCHED',
            stateSupport: 'A response unit has been assigned to this report.',
            savedValue: 'Saved locally',
            retryValue: 'Not needed',
            tone: 'success',
          };
        case 'EN_ROUTE':
          return {
            title: 'Responders en route',
            stateLabel: 'EN ROUTE',
            stateSupport: 'Responders are on the way to your location.',
            savedValue: 'Saved locally',
            retryValue: 'Not needed',
            tone: 'success',
          };
        case 'ON_SCENE':
          return {
            title: 'Responders on scene',
            stateLabel: 'ON SCENE',
            stateSupport: 'Responders have arrived on scene.',
            savedValue: 'Saved locally',
            retryValue: 'Not needed',
            tone: 'success',
          };
        case 'RESOLVED':
          return {
            title: 'Report resolved',
            stateLabel: 'RESOLVED',
            stateSupport: 'Operations marked this incident resolved.',
            savedValue: 'Saved locally',
            retryValue: 'Not needed',
            tone: 'success',
          };
        default:
          return {
            title: 'Report sent',
            stateLabel: 'SENT TO OPERATIONS',
            stateSupport: 'Sent to operations. Waiting for a status update.',
            savedValue: 'Saved locally',
            retryValue: 'Not needed',
            tone: 'success',
          };
      }
    }
    case 'ERROR':
      return {
        title: 'Retry available',
        stateLabel: 'SEND FAILED',
        stateSupport: 'Report saved locally, but sending failed. Use Retry to try again.',
        savedValue: 'Saved locally',
        retryValue: 'Manual',
        tone: 'danger',
      };
    case null:
      return {
        title: 'SOS report',
        stateLabel: 'READY',
        stateSupport: 'No saved report is available.',
        savedValue: 'Not saved',
        retryValue: 'Not available',
        tone: 'accent',
      };
  }
}

export function getAppHeaderTitle(
  screen: Screen,
  record: QueueRecord | null,
  isOnline: boolean | null,
  isSubmitting: boolean,
  observedReport: CitizenReportStatusResponse | null,
): string | undefined {
  if (screen === 'details') return sosScreenCopy.detailsTitle;

  if ((screen === 'result' || screen === 'status') && record?.status === 'SENT') {
    const confirmedReference =
      confirmedReportForRecord(record, observedReport)?.sosReference;
    const reportReference = record.serverReference ?? confirmedReference ?? 'Awaiting server reference';
    return record.serverId !== undefined
      ? `SOS report #${record.serverId}`
      : reportReference === 'Awaiting server reference'
        ? 'SOS report status'
        : `SOS report #${reportReference.replace(/^SOS-/, '').slice(-6)}`;
  }

  const showTransmissionHeaderTitle = screen === 'result'
    ? record?.status === 'PENDING' || record?.status === 'ERROR' || (isSubmitting && !record)
    : screen === 'progress'
      ? Boolean(record)
      : false;
  const observedStatus = screen === 'progress'
    ? observedStatusForRecord(record, observedReport)
    : null;

  return showTransmissionHeaderTitle
    ? getTransmissionPresentation(
      record?.status ?? null,
      isOnline,
      isSubmitting,
      observedStatus,
    ).title
    : undefined;
}

export function reportStatusSummary(
  progress: ReturnType<typeof getReportProgress>,
  readState: ReportStatusReadState,
  hasServerReference = true,
  hasTrackingToken = true,
): string {
  switch (progress) {
    case 'RESOLVED':
      return 'Operations marked this incident resolved.';
    case 'ON_SCENE':
      return 'Responders have arrived on scene.';
    case 'EN_ROUTE':
      return 'Responders are on the way to your location.';
    case 'DISPATCHED':
      return 'A response unit has been dispatched to your report.';
    case 'VERIFIED':
      return 'Verified by the command center.';
    case 'RECEIVED':
      return 'Operations received this report. Verification is pending.';
    case 'SUBMITTED':
      if (!hasServerReference) return 'Sent to operations. Waiting for a status reference before checking.';
      if (!hasTrackingToken || readState === 'legacy_unavailable') {
        return sosScreenCopy.legacyStatusUnavailable;
      }
      switch (readState) {
        case 'available':
          return 'Waiting for operations to confirm receipt.';
        case 'unavailable':
          return 'Status could not be checked. The sent report remains saved on this device.';
        case 'idle':
          return 'Checking for an operations status update.';
      }
    case 'PENDING':
      return 'Report saved locally and waiting to send.';
    case 'ERROR':
      return 'Report saved locally, but sending failed. Manual retry is available.';
    default: {
      const exhaustiveProgress: never = progress;
      return exhaustiveProgress;
    }
  }
}

export type QueueAnnouncementPhase = 'saving' | 'transmitting' | 'result';

/** Keep status announcements concise, truthful, and stable across platforms. */
export function queueStatusAnnouncement(
  status: QueueStatus,
  phase: QueueAnnouncementPhase = 'result',
): string {
  if (phase === 'saving') return 'Saving your SOS report locally before transmission.';
  if (phase === 'transmitting') return 'Transmitting the saved SOS report now.';
  if (status === 'SENT') return 'SOS sent and saved locally. Waiting for operations status.';
  if (status === 'PENDING') return 'SOS saved locally and queued for retry.';
  return 'SOS saved locally, but transmission failed. Retry is available.';
}

export function observedStatusAnnouncement(status: string | null | undefined): string | null {
  const normalized = normalizeCitizenStage(status);
  switch (normalized) {
    case 'RECEIVED':
      return 'Operations received your SOS report.';
    case 'VERIFIED':
      return 'Operations verified your SOS report.';
    case 'DISPATCHED':
      return 'A response unit was dispatched to your SOS report.';
    case 'EN_ROUTE':
      return 'Responders are en route to your SOS report.';
    case 'ON_SCENE':
      return 'Responders arrived on scene for your SOS report.';
    case 'RESOLVED':
      return 'Operations marked your SOS report resolved.';
    default:
      return null;
  }
}

export function normalizeObservedStatus(status: string | null | undefined): string | null {
  return normalizeCitizenStage(status);
}

export type ObservedStatusAnnouncementState = {
  clientReportId: string;
  status: string;
};

export function shouldAnnounceObservedStatus(
  previous: ObservedStatusAnnouncementState | null,
  next: ObservedStatusAnnouncementState,
): boolean {
  return previous?.clientReportId !== next.clientReportId || previous.status !== next.status;
}

export default function App() {
  const { width } = useWindowDimensions();
  const queueStore = React.useMemo(() => createQueueStore(), []);
  const coordinator = React.useMemo<SosQueueCoordinator>(
    () =>
      createSosQueueCoordinator({
        clock: () => new Date().toISOString(),
        idFactory: createClientReportId,
        store: queueStore,
        transport: createHttpSosTransport(),
      }),
    [queueStore],
  );
  const [screen, setScreen] = React.useState<Screen>('home');
  const [selectedCategory, setSelectedCategory] = React.useState<CategoryKey | null>(null);
  const [peopleCount, setPeopleCount] = React.useState(1);
  const [message, setMessage] = React.useState('');
  const [location, setLocation] = React.useState<LocationSnapshot>(demoLocationSnapshot());
  // Bumped by every location request and every manual pin; a device reading only lands if it is still the latest.
  const locationVersionRef = React.useRef(0);
  const refreshDeviceLocation = React.useCallback(() => {
    const version = ++locationVersionRef.current;
    void captureLocation().then((snapshot) => {
      if (version === locationVersionRef.current) setLocation(snapshot);
    });
  }, []);
  const pinLocation = React.useCallback((latitude: number, longitude: number) => {
    locationVersionRef.current += 1;
    setLocation(pinnedLocationSnapshot(latitude, longitude));
  }, []);
  const [isOnline, setIsOnline] = React.useState<boolean | null>(null);
  const [queueRecords, setQueueRecords] = React.useState<QueueRecord[]>([]);
  const [queueReadState, setQueueReadState] = React.useState<QueueReadState>('checking');
  const [lastRecord, setLastRecord] = React.useState<QueueRecord | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [announcement, setAnnouncement] = React.useState('');
  const [formErrors, setFormErrors] = React.useState<Record<string, SosFieldError>>({});
  const [storeError, setStoreError] = React.useState('');
  const [silentMode, setSilentMode] = React.useState(false);
  const [welcomeVisible, setWelcomeVisible] = React.useState(() => shouldShowWelcome(welcomeStorage()));
  const [statusByServerId, setStatusByServerId] = React.useState<Record<number, CitizenReportStatusResponse>>({});
  const [statusCheckedAtByServerId, setStatusCheckedAtByServerId] = React.useState<Record<number, string>>({});
  const [statusReadStateByServerId, setStatusReadStateByServerId] = React.useState<Record<number, ReportStatusReadState>>({});
  const [statusAnnouncement, setStatusAnnouncement] = React.useState('');
  const queueStatusRef = React.useRef<Map<string, QueueStatus>>(new Map());
  const observedStatusRef = React.useRef<ObservedStatusAnnouncementState | null>(null);

  const handleBack = React.useCallback(() => {
    setScreen(screenAfterBack(screen));
  }, [screen]);

  const dismissWelcome = React.useCallback((destination: 'home' | 'reports') => {
    markWelcomeSeen(welcomeStorage(), new Date().toISOString());
    setWelcomeVisible(false);
    setScreen(destination);
  }, []);

  React.useEffect(() => {
    if (Platform.OS !== 'android') return;

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (welcomeVisible) {
        dismissWelcome('home');
        return true;
      }
      if (isSubmitting) return true;
      if (screen === 'home') return false;
      handleBack();
      return true;
    });

    return () => subscription.remove();
  }, [dismissWelcome, handleBack, isSubmitting, screen, welcomeVisible]);

  const publishStatusAnnouncement = React.useCallback((message: string) => {
    if (!message) return;
    setStatusAnnouncement(message);
    try {
      AccessibilityInfo.announceForAccessibility(message);
    } catch {
      // The live region below remains available when a native announcer is not.
    }
  }, []);

  const activeDisplayRecord = screen === 'progress'
    ? queueReadState === 'ready'
      ? selectProgressRecord(queueRecords, lastRecord)
      : lastRecord
    : lastRecord;
  const activeServerId =
    activeDisplayRecord?.status === 'SENT' ? activeDisplayRecord.serverId : undefined;
  const activeTrackingToken =
    activeDisplayRecord?.status === 'SENT' ? activeDisplayRecord.trackingToken?.trim() : undefined;
  const observedReport =
    activeServerId !== undefined ? (statusByServerId[activeServerId] ?? null) : null;
  const statusCheckedAt =
    activeServerId !== undefined ? (statusCheckedAtByServerId[activeServerId] ?? null) : null;
  const reportStatusReadState: ReportStatusReadState =
    activeDisplayRecord?.status === 'SENT'
      ? activeServerId === undefined || !activeTrackingToken
        ? 'legacy_unavailable'
        : (statusReadStateByServerId[activeServerId] ?? 'idle')
      : 'idle';

  const clearReportReadback = React.useCallback(() => {
    observedStatusRef.current = null;
  }, []);

  const announceQueueResult = React.useCallback(
    (record: QueueRecord) => {
      queueStatusRef.current.set(record.clientReportId, record.status);
      publishStatusAnnouncement(queueStatusAnnouncement(record.status));
    },
    [publishStatusAnnouncement],
  );

  const refreshQueue = React.useCallback(async () => {
    try {
      const records = queueStore.listAll ? await queueStore.listAll() : await queueStore.listPending();
      const history = sortQueueHistory(records);
      setQueueRecords(history);
      setQueueReadState('ready');
      for (const record of history) {
        const previousStatus = queueStatusRef.current.get(record.clientReportId);
        queueStatusRef.current.set(record.clientReportId, record.status);
        if (previousStatus && previousStatus !== record.status) {
          publishStatusAnnouncement(queueStatusAnnouncement(record.status));
        }
      }
      setLastRecord((previous) => {
        if (previous) {
          return history.find((record) => record.clientReportId === previous.clientReportId) ?? previous;
        }
        return selectProgressRecord(history);
      });
      return history;
    } catch {
      setQueueReadState('unavailable');
      setStoreError('Saved alerts are temporarily unavailable on this device.');
      return [];
    }
  }, [publishStatusAnnouncement, queueStore]);

  const retryPending = React.useCallback(async (announce = false) => {
    if (announce) publishStatusAnnouncement('Transmitting saved SOS reports now.');
    try {
      await coordinator.retryPending();
    } catch {
      // The individual queue rows retain their state; the view can still show
      // a manual retry option when a store or transport is unavailable.
    }
    await refreshQueue();
  }, [coordinator, publishStatusAnnouncement, refreshQueue]);

  React.useEffect(() => {
    const hydrationTimer = setTimeout(() => {
      void refreshQueue();
    }, 0);
    let mounted = true;
    const version = ++locationVersionRef.current;
    void captureLocation().then((snapshot) => {
      if (mounted && version === locationVersionRef.current) setLocation(snapshot);
    });
    return () => {
      mounted = false;
      clearTimeout(hydrationTimer);
    };
  }, [refreshQueue]);

  React.useEffect(() => {
    if (activeServerId === undefined || !activeTrackingToken) {
      return undefined;
    }

    let mounted = true;
    const checkStatus = async () => {
      try {
        const runtimePlatform = Platform.OS === 'android' ? 'android' : Platform.OS === 'web' ? 'web' : 'ios';
        const status = await fetchCitizenReportStatus(
          activeServerId,
          activeTrackingToken,
          fetch,
          operationsApiBaseUrl(runtimePlatform),
        );
        if (!mounted) return;
        setStatusByServerId((previous) => ({
          ...previous,
          [activeServerId]: mergeCitizenReportStatus(previous[activeServerId] ?? null, status),
        }));
        setStatusCheckedAtByServerId((previous) => ({
          ...previous,
          [activeServerId]: new Date().toISOString(),
        }));
        setStatusReadStateByServerId((previous) => ({
          ...previous,
          [activeServerId]: 'available',
        }));
      } catch (error) {
        if (!mounted) return;
        const nextState: ReportStatusReadState =
          error instanceof CitizenStatusError && error.code === 'MISSING_TOKEN'
            ? 'legacy_unavailable'
            : 'unavailable';
        setStatusReadStateByServerId((previous) => ({
          ...previous,
          [activeServerId]: nextState,
        }));
      }
    };

    void checkStatus();
    const timer = setInterval(() => void checkStatus(), 8_000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, [activeServerId, activeTrackingToken]);

  React.useEffect(() => {
    const record = activeDisplayRecord;
    if (!record || record.status !== 'SENT' || !observedReport) {
      if (!record || record.status !== 'SENT') observedStatusRef.current = null;
      return;
    }

    const normalized = normalizeObservedStatus(observedStatusForRecord(record, observedReport));
    if (!normalized) return;
    const next = { clientReportId: record.clientReportId, status: normalized };
    if (!shouldAnnounceObservedStatus(observedStatusRef.current, next)) return;

    observedStatusRef.current = next;
    const message = observedStatusAnnouncement(normalized);
    if (!message) return;
    const announcementTimer = setTimeout(() => publishStatusAnnouncement(message), 0);
    return () => clearTimeout(announcementTimer);
  }, [activeDisplayRecord, observedReport, publishStatusAnnouncement]);

  React.useEffect(() => {
    const applyConnectivity = (state: {
      isConnected: boolean | null;
      isInternetReachable: boolean | null;
    }) => {
      const connected = state.isConnected === true && state.isInternetReachable !== false;
      setIsOnline(connected);
      if (connected) void retryPending();
    };

    const subscription = NetInfo.addEventListener(applyConnectivity);
    void NetInfo.fetch().then(applyConnectivity).catch(() => setIsOnline(false));
    return () => subscription();
  }, [retryPending]);

  const waitingCount = queueRecords.filter((record) => record.status !== 'SENT').length;
  const welcomeSignals: WelcomeSignal[] = [
    location.isPinned
      ? { label: 'Pinned location', color: RC_V4.inProgress }
      : location.isDemo
      ? { label: 'Demo location', color: RC_V4.waiting }
      : location.accuracyMeters === null
        ? { label: 'Location accuracy unknown', color: RC_V4.waiting }
        : location.accuracyMeters > 100
          ? { label: 'Location limited', color: RC_V4.waiting }
          : { label: 'Location ready', color: RC_V4.sent },
    isOnline === null
      ? { label: 'Checking connection', color: RC_V4.inProgress }
      : isOnline
        ? { label: 'Online', color: RC_V4.sent }
        : { label: 'Offline · saves first', color: RC_V4.waiting },
  ];
  const desktopSurface = Platform.OS === 'web' && width >= 480;
  const headerTitle = getAppHeaderTitle(screen, activeDisplayRecord, isOnline, isSubmitting, observedReport);

  const resetReport = React.useCallback(() => {
    setSelectedCategory(null);
    setPeopleCount(1);
    setMessage('');
    setFormErrors({});
    setAnnouncement('');
    setStatusAnnouncement('');
    observedStatusRef.current = null;
    clearReportReadback();
    setStoreError('');
    setLastRecord(null);
    setScreen('home');
  }, [clearReportReadback]);

  const submitReport = React.useCallback(async () => {
    if (!selectedCategory) return;

    const report: SosPayload = {
      clientReportId: createClientReportId(),
      emergencyType: mapCategoryToApiType(selectedCategory),
      peopleCount,
      reportedAt: new Date().toISOString(),
      latitude: location.latitude,
      longitude: location.longitude,
      ...(location.accuracyMeters === null ? {} : { gpsAccuracyMeters: location.accuracyMeters }),
      ...(message.trim().length === 0 ? {} : { description: message.trim() }),
    };
    const validation = validateSosForm(report);
    if (!validation.ok) {
      setFormErrors(validation.errors);
      setAnnouncement(validation.announcement);
      setScreen('details');
      return;
    }

    setFormErrors({});
    setAnnouncement('');
    setStoreError('');
    clearReportReadback();
    publishStatusAnnouncement(queueStatusAnnouncement('PENDING', 'saving'));
    setIsSubmitting(true);
    setScreen('result');
    try {
      const result = await coordinator.submit(validation.value);
      setLastRecord(result);
      announceQueueResult(result);
      setScreen(screenAfterQueueResult(result.status));
      await refreshQueue();
    } catch {
      setStoreError('The report could not be saved on this device. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }, [announceQueueResult, clearReportReadback, coordinator, location, message, peopleCount, publishStatusAnnouncement, refreshQueue, selectedCategory]);

  const retryRecord = React.useCallback(
    async (record: QueueRecord) => {
      clearReportReadback();
      publishStatusAnnouncement(queueStatusAnnouncement(record.status, 'transmitting'));
      setIsSubmitting(true);
      try {
        const result = await coordinator.submit(record.payload);
        setLastRecord(result);
        announceQueueResult(result);
        setScreen(screenAfterQueueResult(result.status));
      } catch {
        setStoreError('The report could not be retried. It remains saved here.');
      } finally {
        setIsSubmitting(false);
        await refreshQueue();
      }
    },
    [announceQueueResult, clearReportReadback, coordinator, publishStatusAnnouncement, refreshQueue],
  );

  const openRootTab = (tab: RootTab) => {
    const destination = screenForRootTab(tab, isSubmitting);
    if (!destination) return;
    if (tab === 'progress') {
      setLastRecord(queueReadState === 'ready' ? selectProgressRecord(queueRecords) : null);
    }
    setScreen(destination);
  };
  const openHome = () => openRootTab('sos');
  const openProgress = () => openRootTab('progress');
  const openReports = () => openRootTab('reports');
  const openCategory = () => {
    setStoreError('');
    refreshDeviceLocation();
    setScreen('category');
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView edges={['top', 'right', 'bottom', 'left']} style={[styles.safeArea, styles.homeCanvas]}>
        <Text
          accessible
          accessibilityLiveRegion="polite"
          accessibilityRole="text"
          importantForAccessibility="yes"
          style={styles.accessibilityAnnouncement}
        >
          {statusAnnouncement}
        </Text>
        <StatusBar style="light" />
        <View style={[styles.appFrame, desktopSurface && styles.desktopFrame, styles.homeCanvas]}>
          <View style={[styles.surface, desktopSurface && styles.desktopSurface, styles.homeCanvas]}>
            <ResQCityScreenBackground>
              {welcomeVisible ? (
                <WelcomeScreen signals={welcomeSignals} onContinue={() => dismissWelcome('home')} onReports={() => dismissWelcome('reports')} />
              ) : (
              <>
              <AppHeader
                screen={screen}
                waitingCount={waitingCount}
                eyebrow={headerEyebrow(screen, headerTitle)}
                onBack={handleBack}
                onReports={openReports}
              />
              <ScreenTransition screen={screen}>
                {screen === 'home' && (
                  <HomeScreen
                    location={location}
                    isOnline={isOnline}
                    queueRecords={queueRecords}
                    queueReadState={queueReadState}
                    storeError={storeError}
                    silentMode={silentMode}
                    onSos={openCategory}
                    onProgress={openProgress}
                    onReports={openReports}
                    onHome={openHome}
                    onToggleSilent={() => {
                      setSilentMode((previous) => {
                        const next = !previous;
                        setAnnouncement(next ? 'Quiet feedback is on.' : 'Quiet feedback is off.');
                        return next;
                      });
                    }}
                  />
                )}
                {screen === 'category' && (
                  <CategoryScreen
                    selectedCategory={selectedCategory}
                    onSelect={(category) => {
                      setSelectedCategory(category);
                      setScreen('details');
                    }}
                  />
                )}
                {screen === 'details' && selectedCategory && (
                  <DetailsScreen
                    category={selectedCategory}
                    peopleCount={peopleCount}
                    message={message}
                    location={location}
                    errors={formErrors}
                    announcement={announcement}
                    onPeopleChange={setPeopleCount}
                    onMessageChange={setMessage}
                    onUpdateLocation={refreshDeviceLocation}
                    onPinLocation={pinLocation}
                    onChangeCategory={() => setScreen('category')}
                    onContinue={() => setScreen(screenAfterDetailsContinue())}
                  />
                )}
                {screen === 'review' && selectedCategory && (
                  <ReviewScreen
                    category={selectedCategory}
                    peopleCount={peopleCount}
                    message={message}
                    location={location}
                    isOnline={isOnline}
                    isSubmitting={isSubmitting}
                    onSend={() => void submitReport()}
                    onEdit={() => setScreen('details')}
                  />
                )}
                {screen === 'result' && (
                  <View style={styles.screenWithNav}>
                    <ResultScreen
                      record={lastRecord}
                      isOnline={isOnline}
                      isSubmitting={isSubmitting}
                      storeError={storeError}
                      observedReport={observedReport}
                      statusCheckedAt={statusCheckedAt}
                      statusReadState={reportStatusReadState}
                      onRetry={lastRecord ? () => void retryRecord(lastRecord) : openCategory}
                      onNew={resetReport}
                      onHome={openHome}
                    />
                    {!isSubmitting ? (
                      <BottomNav active="progress" reportsWaiting={waitingCount > 0} onHome={openHome} onProgress={openProgress} onReports={openReports} />
                    ) : null}
                  </View>
                )}
                {screen === 'progress' && (
                  <View style={styles.screenWithNav}>
                    <ProgressScreen
                      record={queueReadState === 'ready' ? selectProgressRecord(queueRecords, lastRecord) : lastRecord}
                      queueReadState={queueReadState}
                      isOnline={isOnline}
                      isSubmitting={isSubmitting}
                      storeError={storeError}
                      observedReport={observedReport}
                      onRetry={(record) => void retryRecord(record)}
                      onViewStatus={(record) => {
                        setLastRecord(record);
                        setScreen('status');
                      }}
                      onNew={resetReport}
                      onHome={openHome}
                      onRefresh={() => void refreshQueue()}
                      onStart={openCategory}
                    />
                    <BottomNav active="progress" reportsWaiting={waitingCount > 0} disabled={isSubmitting} onHome={openHome} onProgress={openProgress} onReports={openReports} />
                  </View>
                )}
                {screen === 'reports' && (
                  <View style={styles.screenWithNav}>
                    <ReportsScreen
                      records={queueRecords}
                      queueReadState={queueReadState}
                      storeError={storeError}
                      isOnline={isOnline}
                      statusByServerId={statusByServerId}
                      onRefresh={() => void refreshQueue()}
                      isSubmitting={isSubmitting}
                      onRetryAll={() => void retryPending(true)}
                      onRetry={(record) => void retryRecord(record)}
                      onOpen={(record) => {
                        setLastRecord(record);
                        setScreen(record.status === 'SENT' ? 'status' : 'result');
                      }}
                      onHome={openHome}
                    />
                    <BottomNav
                      active="reports"
                      reportsWaiting={waitingCount > 0}
                      disabled={isSubmitting}
                      onHome={openHome}
                      onProgress={openProgress}
                      onReports={openReports}
                    />
                  </View>
                )}
                {screen === 'status' && (
                  <View style={styles.screenWithNav}>
                    <ResultScreen
                      record={lastRecord}
                      isOnline={isOnline}
                      isSubmitting={isSubmitting}
                      storeError={storeError}
                      observedReport={observedReport}
                      statusCheckedAt={statusCheckedAt}
                      statusReadState={reportStatusReadState}
                      onRetry={lastRecord ? () => void retryRecord(lastRecord) : openCategory}
                      onNew={resetReport}
                      onHome={openHome}
                    />
                    <BottomNav
                      active="progress"
                      reportsWaiting={waitingCount > 0}
                      disabled={isSubmitting}
                      onHome={openHome}
                      onProgress={openProgress}
                      onReports={openReports}
                    />
                  </View>
                )}
              </ScreenTransition>
              </>
              )}
            </ResQCityScreenBackground>
          </View>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const PANEL = gradient(RC_V4.panel, RC_V4.panelFallback);
const NAV_MATERIAL = gradient('linear-gradient(180deg, rgba(11, 16, 23, 0.78) 0%, rgba(7, 9, 13, 0.94) 100%)', '#0A0E14');
const SOS_HOUSING = gradient(RC_V4.sosHousing, '#0E141C');
const SOS_RIM = gradient(RC_V4.sosRim, '#7A1826');
const SOS_DOME = gradient(RC_V4.sosDome, RC_V4.sosDomeFallback);
const SOS_SHEEN = gradient('radial-gradient(ellipse 72% 36% at 50% 8%, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0) 100%)', 'transparent');
const HERO_DISC = gradient('radial-gradient(circle at 50% 35%, #1A2533 0%, #0D131B 75%)', '#111923');

type StepNumber = 1 | 2 | 3;

function reportStepFor(screen: Screen): StepNumber | null {
  if (screen === 'category') return 1;
  if (screen === 'details') return 2;
  if (screen === 'review') return 3;
  return null;
}

/** Quiet eyebrow for the transmission and status surfaces; the body owns the headline. */
export function headerEyebrow(screen: Screen, title: string | undefined): string | undefined {
  if (screen === 'progress') return 'Report progress';
  if (screen !== 'result' && screen !== 'status') return undefined;
  if (title?.startsWith('SOS report #')) return `Report ${title.slice('SOS report '.length)}`;
  if (title === 'SOS report status' || screen === 'status') return 'Report status';
  return 'Report progress';
}

function tint(hex: string, alpha: number): string {
  return `${hex}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`;
}

function shortReference(reference: string): string {
  return reference.length <= 18 ? reference : `${reference.slice(0, 10)}…${reference.slice(-6)}`;
}

function formatClock(value: string): string {
  try {
    return new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return value;
  }
}

function accuracyLine(accuracyMeters: number | null | undefined): string {
  if (accuracyMeters === null || accuracyMeters === undefined) return sosScreenCopy.noAccuracy;
  const quality = accuracyMeters <= 25 ? 'high' : accuracyMeters <= 100 ? 'fair' : 'limited';
  return `Accuracy ±${Math.round(accuracyMeters)} m · ${quality}`;
}

function CategoryDisc({ category, size = 44 }: { category: CategoryKey; size?: number }) {
  const option = categoryOptionForKey(category);
  return (
    <View accessible={false} style={[styles.categoryDisc, {
      width: size, height: size, borderRadius: size / 2,
      backgroundColor: tint(option.accent, 0.1), borderColor: tint(option.accent, 0.32),
    }]}>
      <MaterialCommunityIcons name={option.icon} size={Math.round(size * 0.5)} color={option.accent} />
    </View>
  );
}

function Eyebrow({ children, color = HOME.muted }: { children: React.ReactNode; color?: string }) {
  return <Text style={[styles.eyebrow, { color }]}>{children}</Text>;
}

function StepBar({ step }: { step: StepNumber }) {
  return (
    <View style={styles.stepTrack} accessible={false}>
      {([1, 2, 3] as const).map((item) => (
        <View key={item} style={[styles.stepSegment, item <= step && styles.stepSegmentDone]} />
      ))}
    </View>
  );
}

function AppHeader({
  screen,
  waitingCount,
  eyebrow,
  onBack,
  onReports,
}: {
  screen: Screen;
  waitingCount: number;
  eyebrow?: string;
  onBack: () => void;
  onReports: () => void;
}) {
  const step = reportStepFor(screen);
  if (screen === 'home') {
    return (
      <View style={styles.homeHeader}>
        <SanggaCitizenLockup />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Saved reports${waitingCount > 0 ? `, ${waitingCount} waiting` : ''}`}
          accessibilityHint="Open your saved SOS report history"
          onPress={onReports}
          style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}
        >
          <MaterialCommunityIcons name="file-document-outline" size={21} color={HOME.text} />
          {waitingCount > 0 ? <View style={styles.waitingDot} /> : null}
        </Pressable>
      </View>
    );
  }
  if (screen === 'reports') return <View style={styles.headerInset} />;
  return (
    <View style={styles.header}>
      <View style={styles.headerRow}>
        <IconButton
          icon="chevron-left"
          label={step ? 'Go back' : 'Return home'}
          hint={step ? 'Return to the previous report step' : 'Return to the SOS home screen'}
          onPress={onBack}
        />
        {step ? (
          <Text accessibilityLabel={`Report emergency. Step ${step} of 3`} style={styles.headerStep}>STEP {step} OF 3</Text>
        ) : (
          <>
            <Text accessibilityRole="header" numberOfLines={1} style={styles.headerEyebrow}>{eyebrow?.toUpperCase()}</Text>
            <View style={styles.headerSpacer} />
          </>
        )}
      </View>
      {step ? <StepBar step={step} /> : null}
    </View>
  );
}

function HomeScreen({
  location,
  isOnline,
  queueRecords,
  queueReadState,
  storeError,
  silentMode,
  onSos,
  onProgress,
  onReports,
  onHome,
  onToggleSilent,
}: {
  location: LocationSnapshot;
  isOnline: boolean | null;
  queueRecords: QueueRecord[];
  queueReadState: QueueReadState;
  storeError: string;
  silentMode: boolean;
  onSos: () => void;
  onProgress: () => void;
  onReports: () => void;
  onHome: () => void;
  onToggleSilent: () => void;
}) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const available = Math.max(0, Math.min(windowWidth, 430) - insets.left - insets.right - RC_SPACING.lg * 2);
  const housing = Math.min(windowHeight < 760 ? 200 : 220, available);
  const core = Math.min(windowWidth < 380 ? 168 : 188, housing - 26);
  const online = statusIsOnline(isOnline);
  const pendingCount = queueRecords.filter((record) => record.status === 'PENDING').length;
  const retryCount = queueRecords.filter((record) => record.status === 'ERROR').length;
  const waitingCount = pendingCount + retryCount;

  const gps = location.isPinned
    ? { value: 'Pinned', detail: 'Set on map', color: RC_V4.inProgress }
    : location.isDemo
    ? { value: 'Demo', detail: location.accuracyMeters === null ? 'Not live GPS' : `Not live GPS · ±${Math.round(location.accuracyMeters)} m`, color: HOME.warning }
    : location.accuracyMeters === null
      ? { value: 'Unknown', detail: 'Accuracy unavailable', color: HOME.warning }
      : location.accuracyMeters > 100
        ? { value: 'Limited', detail: `±${Math.round(location.accuracyMeters)} m`, color: HOME.warning }
        : { value: 'Ready', detail: `±${Math.round(location.accuracyMeters)} m`, color: HOME.success };
  const network = isOnline === null
    ? { value: 'Checking', detail: 'Connection', color: RC_V4.inProgress }
    : online
      ? { value: 'Online', detail: 'Sends now', color: HOME.success }
      : { value: 'Offline', detail: 'Saves, retries', color: HOME.warning };
  const queue = queueReadState === 'checking'
    ? { value: '…', detail: 'Reading', color: RC_V4.inProgress }
    : queueReadState === 'unavailable'
      ? { value: 'Unknown', detail: 'Not readable', color: HOME.warning }
      : waitingCount === 0
        ? { value: 'Clear', detail: queueRecords.length === 0 ? 'No reports' : 'All sent', color: HOME.success }
        : { value: `${waitingCount} waiting`, detail: retryCount > 0 ? `${retryCount} need retry` : 'Will send', color: HOME.warning };

  return (
    <View style={styles.flex}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.homeContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text accessibilityRole="header" style={styles.homeTitle}>{sosScreenCopy.homeTitle}</Text>
        <SosCore housing={housing} core={core} onPress={onSos} />
        <View style={styles.homeAssurance}>
          <Text style={styles.homeAssurancePrimary}>{sosScreenCopy.homeAssurance}</Text>
          <Text style={styles.homeAssuranceSecondary}>{sosScreenCopy.homeAssuranceSecondary}</Text>
        </View>

        <MobileSurface style={styles.readinessPanel}>
          <View style={styles.readinessRow}>
            <ReadinessCell label="GPS" {...gps} />
            <View style={styles.readinessDivider} />
            <ReadinessCell label="Network" {...network} />
            <View style={styles.readinessDivider} />
            <ReadinessCell label="Queue" {...queue} onPress={onProgress} hint="Open report progress" />
          </View>
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel="Quiet feedback"
            accessibilityHint="Toggle haptic and audible feedback cues for this device"
            accessibilityState={{ checked: silentMode }}
            aria-checked={silentMode}
            onPress={onToggleSilent}
            style={({ pressed }) => [styles.quietRow, pressed && styles.pressed]}
          >
            <MaterialCommunityIcons name={silentMode ? 'volume-off' : 'volume-high'} size={19} color={HOME.secondary} />
            <Text style={styles.quietLabel}>
              Quiet feedback <Text style={styles.quietState}>· {silentMode ? 'On' : 'Off'}</Text>
            </Text>
            <View style={[styles.switchTrack, silentMode && styles.switchTrackOn]}>
              <View style={[styles.switchThumb, silentMode && styles.switchThumbOn]} />
            </View>
          </Pressable>
        </MobileSurface>

        {storeError ? <Text style={styles.inlineError}>{storeError}</Text> : null}
      </ScrollView>
      <BottomNav active="sos" reportsWaiting={waitingCount > 0} onHome={onHome} onProgress={onProgress} onReports={onReports} />
    </View>
  );
}

function SosCore({ housing, core, onPress }: { housing: number; core: number; onPress: () => void }) {
  const circle = (size: number) => ({ width: size, height: size, borderRadius: size / 2 });
  return (
    <View style={[styles.sosStage, circle(housing + 56)]}>
      <View pointerEvents="none" accessible={false} style={[styles.sosHalo, circle(housing + 56)]} />
      <View pointerEvents="none" accessible={false} style={[styles.sosHaloInner, circle(housing + 24)]} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="SOS. Start an emergency report"
        accessibilityHint="Choose an emergency category. Nothing is sent until you review it."
        onPress={onPress}
        style={({ pressed }) => [styles.sosHousing, SOS_HOUSING, circle(housing), pressed && styles.sosPressed]}
      >
        <View pointerEvents="none" style={[styles.sosRim, SOS_RIM, circle(core + 6)]} />
        <View pointerEvents="none" style={[styles.sosDome, SOS_DOME, circle(core)]}>
          <View style={[styles.sosSheen, SOS_SHEEN, circle(core)]} />
          <Text style={[styles.sosLabel, core < 180 && styles.sosLabelCompact]}>{sosScreenCopy.sosAction}</Text>
          <Text style={styles.sosHint}>{sosScreenCopy.sosActionHint}</Text>
        </View>
      </Pressable>
    </View>
  );
}

function ReadinessCell({ label, value, detail, color, onPress, hint }: {
  label: string; value: string; detail: string; color: string; onPress?: () => void; hint?: string;
}) {
  const content = (
    <>
      <View style={styles.readinessLabelRow}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text style={styles.readinessLabel}>{label.toUpperCase()}</Text>
      </View>
      <Text numberOfLines={1} style={styles.readinessValue}>{value}</Text>
      <Text numberOfLines={1} style={styles.readinessDetail}>{detail}</Text>
    </>
  );
  const accessibilityLabel = `${label}: ${value}. ${detail}`;
  if (!onPress) {
    return <View accessible accessibilityRole="text" accessibilityLabel={accessibilityLabel} style={styles.readinessCell}>{content}</View>;
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityHint={hint} onPress={onPress}
      style={({ pressed }) => [styles.readinessCell, pressed && styles.pressed]}>
      {content}
    </Pressable>
  );
}

export function BottomNav({ active, disabled = false, reportsWaiting = false, onHome, onProgress, onReports }: {
  active: RootTab; disabled?: boolean; reportsWaiting?: boolean; onHome: () => void; onProgress: () => void; onReports: () => void;
}) {
  const items = [
    { tab: 'sos', label: 'SOS', icon: 'radiobox-marked', onPress: onHome, hint: 'Return to the SOS home screen' },
    { tab: 'progress', label: 'Progress', icon: 'clock-outline', onPress: onProgress, hint: 'Open the latest saved SOS report and its current status' },
    { tab: 'reports', label: 'Reports', icon: 'file-document-outline', onPress: onReports, hint: reportsWaiting ? 'Open your saved SOS reports. Some are waiting to send.' : 'Open your saved SOS reports' },
  ] as const;
  return (
    <View style={[styles.bottomNav, NAV_MATERIAL]} accessibilityLabel="Primary navigation">
      {items.map((item) => {
        const selected = item.tab === active;
        return (
          <Pressable key={item.tab} accessibilityRole="button" accessibilityLabel={item.label}
            accessibilityHint={item.hint} accessibilityState={{ selected, disabled }} onPress={item.onPress} disabled={disabled}
            style={({ pressed }) => [styles.bottomNavItem, pressed && styles.pressed, disabled && styles.disabled]}>
            <View>
              <MaterialCommunityIcons name={item.icon} size={23} color={selected ? HOME.text : HOME.muted} />
              {item.tab === 'reports' && reportsWaiting ? <View style={styles.navWaitingDot} /> : null}
            </View>
            <Text style={[styles.bottomNavLabel, selected && styles.bottomNavLabelSelected]}>{item.label}</Text>
            <View style={[styles.navSelectedDot, !selected && styles.navSelectedDotHidden]} />
          </Pressable>
        );
      })}
    </View>
  );
}

function ProgressScreen({
  record,
  queueReadState,
  isOnline,
  isSubmitting,
  storeError,
  observedReport,
  onRetry,
  onViewStatus,
  onNew,
  onHome,
  onRefresh,
  onStart,
}: {
  record: QueueRecord | null;
  queueReadState: QueueReadState;
  isOnline: boolean | null;
  isSubmitting: boolean;
  storeError: string;
  observedReport: CitizenReportStatusResponse | null;
  onRetry: (record: QueueRecord) => void;
  onViewStatus: (record: QueueRecord) => void;
  onNew: () => void;
  onHome: () => void;
  onRefresh: () => void;
  onStart: () => void;
}) {
  if (!record) {
    const isChecking = queueReadState === 'checking';
    const isUnavailable = queueReadState === 'unavailable';
    const title = isChecking
      ? 'Checking saved reports'
      : isUnavailable
        ? 'Saved reports unavailable'
        : 'No saved report yet';
    const support = isChecking
      ? 'Checking this device for your latest SOS report.'
      : isUnavailable
        ? storeError || 'Saved reports could not be read from this device.'
        : 'Reports you submit will appear here with their send and confirmed status.';
    const icon = isChecking ? 'database-search-outline' : isUnavailable ? 'database-alert-outline' : 'clipboard-text-clock-outline';

    return (
      <ScrollView contentContainerStyle={styles.emptyContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.emptyIcon}>
          <MaterialCommunityIcons name={icon} size={28} color={isUnavailable ? HOME.warning : RC_V4.inProgress} />
        </View>
        <Text accessibilityRole="header" style={styles.emptyTitle}>{title}</Text>
        <Text style={styles.emptySupport}>{support}</Text>
        {isUnavailable ? (
          <MobileButton label="Check again" icon="refresh" onPress={onRefresh} tone="quiet" />
        ) : !isChecking ? (
          <MobileButton tone="emergency" label="Start an SOS report" onPress={onStart} />
        ) : null}
      </ScrollView>
    );
  }

  return (
    <TransmissionScreen
      record={record}
      isOnline={isOnline}
      isSubmitting={isSubmitting}
      observedStatus={observedStatusForRecord(record, observedReport)}
      onRetry={() => onRetry(record)}
      onViewStatus={() => onViewStatus(record)}
      onNew={onNew}
      onHome={onHome}
    />
  );
}

function ScreenTitle({ title, support }: { title: string; support?: string }) {
  return (
    <View style={styles.screenIntro}>
      <Text accessibilityRole="header" style={styles.screenTitle}>{title}</Text>
      {support ? <Text style={styles.screenSupport}>{support}</Text> : null}
    </View>
  );
}

function CategoryScreen({
  selectedCategory,
  onSelect,
}: {
  selectedCategory: CategoryKey | null;
  onSelect: (category: CategoryKey) => void;
}) {
  return (
    <ScrollView contentContainerStyle={styles.stepContent} showsVerticalScrollIndicator={false}>
      <ScreenTitle title={sosScreenCopy.categoryTitle} support={sosScreenCopy.categorySupport} />
      <View style={styles.categoryGrid}>
        {CATEGORY_OPTIONS.map((option) => {
          const selected = selectedCategory === option.key;
          return (
            <Pressable
              key={option.key}
              accessibilityRole="button"
              accessibilityLabel={`${option.label}. ${option.description}`}
              accessibilityState={{ selected }}
              onPress={() => onSelect(option.key)}
              style={({ pressed }) => [styles.categoryTile, selected && styles.categoryTileSelected, pressed && styles.pressed]}
            >
              <View style={styles.categoryTileTop}>
                <CategoryDisc category={option.key} />
                {selected ? (
                  <View style={styles.categoryCheck}>
                    <MaterialCommunityIcons name="check" size={14} color={HOME.text} />
                  </View>
                ) : null}
              </View>
              <Text style={styles.categoryLabel}>{option.label}</Text>
              <Text style={styles.categoryDescription}>{option.description}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.footnote}>Tap one to continue · Saved on this device first</Text>
    </ScrollView>
  );
}

function DetailsScreen({
  category,
  peopleCount,
  message,
  location,
  errors,
  announcement,
  onPeopleChange,
  onMessageChange,
  onUpdateLocation,
  onPinLocation,
  onChangeCategory,
  onContinue,
}: {
  category: CategoryKey;
  peopleCount: number;
  message: string;
  location: LocationSnapshot;
  errors: Record<string, SosFieldError>;
  announcement: string;
  onPeopleChange: (count: number) => void;
  onMessageChange: (message: string) => void;
  onUpdateLocation: () => void;
  onPinLocation: (latitude: number, longitude: number) => void;
  onChangeCategory: () => void;
  onContinue: () => void;
}) {
  const option = categoryOptionForKey(category);
  const { height } = useWindowDimensions();
  const compact = height < 800;
  const scrollRef = React.useRef<ScrollViewInstance>(null);
  const layoutRef = React.useRef<ViewInstance>(null);
  const keyboardTop = React.useRef<number | null>(null);
  const [keyboardInset, setKeyboardInset] = React.useState(0);
  const [messageFocused, setMessageFocused] = React.useState(false);
  const updateKeyboardInset = React.useCallback(() => {
    if (Platform.OS !== 'android' || keyboardTop.current === null) return;
    const top = keyboardTop.current;
    layoutRef.current?.measureInWindow((_x, y, _width, height) => {
      setKeyboardInset(Math.max(0, y + height - top));
    });
  }, []);
  React.useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', (event) => {
      keyboardTop.current = event.endCoordinates.screenY;
      updateKeyboardInset();
      scrollRef.current?.scrollToEnd({ animated: false });
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => {
      keyboardTop.current = null;
      setKeyboardInset(0);
    });
    return () => { shown.remove(); hidden.remove(); };
  }, [updateKeyboardInset]);
  const [pinning, setPinning] = React.useState(false);
  const locationTag = location.isPinned
    ? { label: 'Pinned on map', color: RC_V4.inProgress }
    : location.isDemo
    ? { label: 'Demo · not live GPS', color: HOME.warning }
    : location.accuracyMeters === null
      ? { label: 'Accuracy unknown', color: HOME.warning }
      : location.accuracyMeters > 100
        ? { label: 'Limited accuracy', color: HOME.warning }
        : { label: 'Device location', color: HOME.success };
  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View ref={layoutRef} onLayout={updateKeyboardInset} style={[styles.flex, { paddingBottom: keyboardInset }]}>
        <ScrollView ref={scrollRef} contentContainerStyle={[styles.stepContent, compact && styles.stepContentCompact]} keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
          <ScreenTitle title={sosScreenCopy.detailsTitle} />

          <View style={styles.emergencyRow}>
            <CategoryDisc category={category} size={40} />
            <Text accessibilityLabel={`${sosScreenCopy.reviewEmergency}: ${option.label}`} style={styles.emergencyRowLabel}>{option.label}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Change emergency" accessibilityHint="Choose a different emergency category"
              onPress={onChangeCategory} hitSlop={8} style={({ pressed }) => [styles.textAction, pressed && styles.pressed]}>
              <Text style={styles.textActionLabel}>Change</Text>
            </Pressable>
          </View>

          <View style={styles.sectionHeader}>
            <Eyebrow>YOUR LOCATION</Eyebrow>
            <View style={styles.inlineTag}>
              <View style={[styles.dot, { backgroundColor: locationTag.color }]} />
              <Text style={[styles.inlineTagText, { color: locationTag.color }]}>{locationTag.label}</Text>
            </View>
          </View>
          <MobileSurface style={styles.locationPanel}>
            {pinning ? (
              <LocationPinPicker location={location} onPin={onPinLocation} onDone={() => setPinning(false)} />
            ) : (
              <LocationMapPreview location={location} compact={compact} />
            )}
            <View style={styles.locationRowStack}>
              <View>
                <Text style={styles.locationCoordinates}>{formatCoordinatePair(location.latitude, location.longitude)}</Text>
                <Text style={styles.locationAccuracy}>{location.isPinned ? 'Pinned manually · no GPS accuracy' : accuracyLine(location.accuracyMeters)}</Text>
              </View>
              <View style={styles.locationActions}>
              {pinning ? null : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Pin location on map"
                  accessibilityHint="Choose the report location by tapping a map"
                  onPress={() => setPinning(true)}
                  style={({ pressed }) => [styles.pillButton, pressed && styles.pressed]}
                >
                  <MaterialCommunityIcons name="map-marker-plus-outline" size={17} color={HOME.text} />
                  <Text style={styles.pillButtonLabel}>Pin</Text>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Update location"
                accessibilityHint="Request the current device location again"
                onPress={() => { setPinning(false); onUpdateLocation(); }}
                style={({ pressed }) => [styles.pillButton, pressed && styles.pressed]}
              >
                <MaterialCommunityIcons name="crosshairs-gps" size={17} color={HOME.text} />
                <Text style={styles.pillButtonLabel}>Update</Text>
              </Pressable>
              </View>
            </View>
          </MobileSurface>
          {errors.latitude || errors.longitude ? <FieldError error={errors.latitude ?? errors.longitude!} /> : null}
          {errors.gpsAccuracyMeters ? <FieldError error={errors.gpsAccuracyMeters} /> : null}

          <MobileSurface style={styles.peoplePanel}>
            <View style={styles.flex}>
              <Text style={styles.fieldLabel}>{sosScreenCopy.peopleLabel}</Text>
              <Text style={styles.fieldHelp}>Include yourself</Text>
            </View>
            <View style={styles.counterRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Decrease people count"
                accessibilityHint="Minimum is one person"
                accessibilityState={{ disabled: peopleCount <= 1 }}
                disabled={peopleCount <= 1}
                onPress={() => onPeopleChange(Math.max(1, peopleCount - 1))}
                style={({ pressed }) => [styles.counterButton, pressed && styles.pressed, peopleCount <= 1 && styles.disabled]}
              >
                <MaterialCommunityIcons name="minus" size={21} color={peopleCount <= 1 ? HOME.muted : HOME.text} />
              </Pressable>
              <TextInput
                accessibilityLabel="Number of people affected"
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={3}
                selectTextOnFocus
                value={peopleCount > 0 ? String(peopleCount) : ''}
                placeholder="1"
                placeholderTextColor={HOME.muted}
                onChangeText={text => {
                  const digits = text.replace(/\D/g, '');
                  onPeopleChange(digits ? Math.min(999, Number(digits)) : 0);
                }}
                onBlur={() => { if (peopleCount < 1) onPeopleChange(1); }}
                style={[styles.counterValue, styles.counterInput]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Increase people count"
                accessibilityHint="Add one person"
                accessibilityState={{ disabled: peopleCount >= 999 }}
                disabled={peopleCount >= 999}
                onPress={() => onPeopleChange(Math.min(999, peopleCount + 1))}
                style={({ pressed }) => [styles.counterButton, pressed && styles.pressed, peopleCount >= 999 && styles.disabled]}
              >
                <MaterialCommunityIcons name="plus" size={21} color={peopleCount >= 999 ? HOME.muted : HOME.text} />
              </Pressable>
            </View>
          </MobileSurface>
          {errors.peopleCount ? <FieldError error={errors.peopleCount} /> : null}

          <View style={styles.sectionHeader}>
            <Eyebrow>ADDITIONAL DETAILS · OPTIONAL</Eyebrow>
          </View>
          <View style={[styles.messageField, PANEL, messageFocused && styles.messageFieldFocused]}>
            <TextInput
              accessibilityLabel={sosScreenCopy.messageLabel}
              accessibilityHint="Optional context for the report"
              value={message}
              onChangeText={(value) => onMessageChange(value.slice(0, 250))}
              onFocus={() => {
                setMessageFocused(true);
                scrollRef.current?.scrollToEnd({ animated: false });
              }}
              onBlur={() => setMessageFocused(false)}
              placeholder={sosScreenCopy.messagePlaceholder}
              placeholderTextColor={HOME.muted}
              selectionColor={HOME.blue}
              maxLength={250}
              multiline
              numberOfLines={compact ? 3 : 4}
              style={[styles.messageInput, compact && styles.messageInputCompact, Platform.OS === 'web' && webMessageInputStyle]}
              textAlignVertical="top"
            />
          </View>
          <View style={styles.messageMeta}>
            <Text style={styles.fieldHelp}>You can send without it.</Text>
            <Text style={styles.fieldHelp}>{message.length} / 250</Text>
          </View>
          {errors.description ? <FieldError error={errors.description} /> : null}

          {errors.emergencyType || errors.form ? <FieldError error={errors.emergencyType ?? errors.form!} /> : null}
          {announcement ? (
            <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.announcement}>
              {announcement}
            </Text>
          ) : null}
        </ScrollView>
        <View style={styles.stickyFooter}>
          <MobileButton label={sosScreenCopy.continue} onPress={() => { Keyboard.dismiss(); onContinue(); }} />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function ReviewScreen({
  category,
  peopleCount,
  message,
  location,
  isOnline,
  isSubmitting,
  onSend,
  onEdit,
}: {
  category: CategoryKey;
  peopleCount: number;
  message: string;
  location: LocationSnapshot;
  isOnline: boolean | null;
  isSubmitting: boolean;
  onSend: () => void;
  onEdit: () => void;
}) {
  const option = categoryOptionForKey(category);
  const network = isOnline === null
    ? { title: 'Checking connection.', detail: 'It is saved on this device first either way.', color: RC_V4.inProgress }
    : statusIsOnline(isOnline)
      ? { title: 'Online.', detail: 'Sends immediately, and is saved on this device first.', color: RC_V4.inProgress }
      : { title: 'Offline.', detail: 'Saved on this device and sent automatically when you reconnect.', color: HOME.warning };
  const accuracy = location.isPinned ? 'pinned on map' : location.accuracyMeters === null ? 'accuracy unavailable' : `±${Math.round(location.accuracyMeters)} m`;
  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.stepContent} showsVerticalScrollIndicator={false}>
        <ScreenTitle title={sosScreenCopy.reviewLabel} support="This is what operations will receive." />
        <MobileSurface style={styles.summaryPanel}>
          <View style={styles.summaryHeader}>
            <CategoryDisc category={category} size={56} />
            <View style={styles.flex}>
              <Text accessibilityLabel={`${sosScreenCopy.reviewEmergency}: ${option.label}`} style={styles.summaryTitle}>{option.label}</Text>
              <Text style={styles.summarySupport}>{peopleCount} {peopleCount === 1 ? 'person' : 'people'} affected</Text>
            </View>
          </View>
          <SummaryField label={sosScreenCopy.reviewLocation}>
            <Text style={styles.summaryValue}>
              {formatCoordinatePair(location.latitude, location.longitude)}
              <Text style={styles.summaryValueMuted}> · {accuracy}{location.isDemo ? ' · demo' : ''}</Text>
            </Text>
          </SummaryField>
          {message.trim().length > 0 ? (
            <SummaryField label="Details">
              <Text style={styles.summaryValue}>{message.trim()}</Text>
            </SummaryField>
          ) : null}
        </MobileSurface>
        <View accessible accessibilityRole="text" accessibilityLabel={`Network: ${network.title} ${network.detail}`} style={styles.networkLine}>
          <View style={[styles.networkDot, { backgroundColor: network.color, borderColor: tint(network.color.slice(0, 7), 0.3) }]} />
          <View style={styles.flex}>
            <Text style={styles.networkTitle}>{network.title}</Text>
            <Text style={styles.networkDetail}>{network.detail}</Text>
          </View>
        </View>
        {location.isDemo ? <Text style={styles.footnoteLeft}>Check the demo location before sending.</Text> : null}
      </ScrollView>
      <View style={[styles.stickyFooter, styles.reviewActions]}>
        <MobileButton tall label={sosScreenCopy.send} icon="send-outline" onPress={onSend} loading={isSubmitting} tone="emergency" />
        <MobileButton label="Edit report" onPress={onEdit} loading={isSubmitting} tone="quiet" />
      </View>
    </View>
  );
}

function SummaryField({ label, first = false, children }: { label: string; first?: boolean; children: React.ReactNode }) {
  return (
    <View style={[styles.summaryField, first && styles.summaryFieldFirst]}>
      <Eyebrow>{label.toUpperCase()}</Eyebrow>
      {children}
    </View>
  );
}

type TransmissionVisual = {
  tag: string;
  headline: string;
  support: string;
  tone: string;
  badge: keyof typeof MaterialCommunityIcons.glyphMap;
};

function transmissionVisual(record: QueueRecord | null, isOnline: boolean | null, isSubmitting: boolean, observedStatus: string | null): TransmissionVisual {
  if (isSubmitting && !record) {
    return { tag: 'Saving', headline: 'Saving your report', support: 'Saving on this device before anything is sent.', tone: RC_V4.inProgress, badge: 'arrow-up' };
  }
  if (isSubmitting && record && record.status !== 'SENT') {
    return { tag: 'Sending', headline: 'Sending to operations', support: 'Your report stays safe on this device while it sends.', tone: RC_V4.inProgress, badge: 'arrow-up' };
  }
  switch (record?.status) {
    case 'PENDING':
      return isOnline === false
        ? { tag: 'Waiting for network', headline: 'Saved on this device', support: "You're offline. It will send automatically when you reconnect.", tone: RC_V4.waiting, badge: 'pause' }
        : { tag: 'Waiting to send', headline: 'Saved on this device', support: isOnline === null ? 'Checking the connection before the next attempt.' : 'It has not reached operations yet. Retry now to send it.', tone: RC_V4.waiting, badge: 'pause' };
    case 'ERROR':
      return { tag: 'Send failed', headline: 'Needs attention', support: "It's saved here, but sending failed. Try again.", tone: RC_V4.failed, badge: 'exclamation' };
    case 'SENT': {
      const progress = getReportProgress({ status: 'SENT' }, observedStatus);
      switch (progress) {
        case 'RESOLVED':
          return { tag: 'Resolved', headline: 'Incident resolved', support: 'Operations marked this incident resolved.', tone: RC_V4.sent, badge: 'check' };
        case 'ON_SCENE':
          return { tag: 'On scene', headline: 'Responders on scene', support: 'Responders have arrived on scene.', tone: RC_V4.sent, badge: 'check' };
        case 'EN_ROUTE':
          return { tag: 'En route', headline: 'Responders en route', support: 'Responders are on the way to your location.', tone: RC_V4.sent, badge: 'check' };
        case 'DISPATCHED':
          return { tag: 'Dispatched', headline: 'Unit dispatched', support: 'A response unit has been assigned to your report.', tone: RC_V4.sent, badge: 'check' };
        case 'VERIFIED':
          return { tag: 'Verified', headline: 'Verified by operations', support: 'The command center verified this report.', tone: RC_V4.sent, badge: 'check' };
        case 'RECEIVED':
          return { tag: 'Received', headline: 'Received by operations', support: 'Verification has not been recorded yet.', tone: RC_V4.sent, badge: 'check' };
        default:
          return { tag: 'Sent', headline: 'Sent to operations', support: 'Waiting for operations to confirm receipt.', tone: RC_V4.sent, badge: 'check' };
      }
    }
    default:
      return { tag: 'Ready', headline: 'No saved report', support: 'No saved report is available.', tone: RC_V4.inProgress, badge: 'arrow-up' };
  }
}

export function TransmissionScreen({
  record,
  isOnline,
  isSubmitting,
  observedStatus = null,
  onRetry,
  onViewStatus,
  onNew,
  onHome,
}: {
  record: QueueRecord | null;
  isOnline: boolean | null;
  isSubmitting: boolean;
  observedStatus?: string | null;
  onRetry: () => void;
  onViewStatus?: () => void;
  onNew: () => void;
  onHome: () => void;
}) {
  const online = statusIsOnline(isOnline);
  const isError = record?.status === 'ERROR';
  const isQueued = record?.status === 'PENDING';
  const sending = isSubmitting && record !== null && record.status !== 'SENT';
  const visual = transmissionVisual(record, isOnline, isSubmitting, observedStatus);
  const progress = record?.status === 'SENT' ? getReportProgress({ status: 'SENT' }, observedStatus) : null;
  const connection = sending
    ? { value: 'Sending…', color: RC_V4.inProgress }
    : isOnline === null
      ? { value: 'Checking', color: HOME.muted }
      : online
        ? { value: 'Online', color: RC_V4.sent }
        : { value: 'Offline', color: RC_V4.waiting };
  const operations = record?.status === 'SENT'
    ? progress === 'RESOLVED'
      ? { value: 'Resolved', color: RC_V4.sent }
      : progress === 'ON_SCENE'
        ? { value: 'On scene', color: RC_V4.sent }
        : progress === 'EN_ROUTE'
          ? { value: 'En route', color: RC_V4.sent }
          : progress === 'DISPATCHED'
            ? { value: 'Dispatched', color: RC_V4.sent }
            : progress === 'VERIFIED'
              ? { value: 'Verified', color: RC_V4.sent }
              : progress === 'RECEIVED'
                ? { value: 'Received', color: RC_V4.sent }
                : { value: 'Awaiting status', color: RC_V4.inProgress }
    : isError
      ? { value: 'Not sent', color: RC_V4.failed }
      : { value: 'Not yet', color: HOME.muted };
  const category = record ? categoryOptionForKey(categoryKeyForApiType(record.payload.emergencyType)) : null;

  return (
    <ScrollView contentContainerStyle={styles.transmissionContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <TransmissionHero label={visual.tag} tone={visual.tone} badge={visual.badge} active={isSubmitting} />
      <View style={styles.transmissionState}>
        <View style={styles.centeredTag}><StatusTag label={visual.tag} color={visual.tone} /></View>
        <Text accessibilityRole="header" style={styles.transmissionHeadline}>{visual.headline}</Text>
        <Text style={styles.transmissionSupport}>{visual.support}</Text>
      </View>

      <MobileSurface style={styles.transmissionPanel}>
        <TransmissionRow icon="cellphone" label="This device" value={record ? 'Saved' : 'Saving…'} dot={record ? RC_V4.sent : RC_V4.inProgress} />
        <TransmissionRow icon={isOnline === false ? 'signal-off' : 'signal-cellular-3'} label="Connection" value={connection.value} dot={connection.color} />
        <TransmissionRow icon="domain" label="Operations" value={operations.value} dot={operations.color} last={!category} />
        {category ? <TransmissionRow label="Emergency" value={category.label} last={!(record && record.retryCount > 0)} /> : null}
        {record && record.retryCount > 0 ? (
          <TransmissionRow label="Attempts" value={`${record.retryCount} previous ${record.retryCount === 1 ? 'retry' : 'retries'}`} last />
        ) : null}
      </MobileSurface>

      {isQueued || isError ? (
        <View style={styles.transmissionActions}>
          <MobileButton label={isError ? sosScreenCopy.tryAgain : 'Retry now'} icon="refresh" onPress={onRetry} loading={isSubmitting} disabled={!online} tone="ordinary" />
          {!online && !isSubmitting ? (
            <Text style={styles.actionNote}>{isOnline === false ? "Available once you're back online" : 'Available once the connection is confirmed'}</Text>
          ) : null}
        </View>
      ) : null}
      {record?.status === 'SENT' && (record.serverId !== undefined || record.serverReference) && onViewStatus ? (
        <MobileButton label="View report status" icon="timeline-clock-outline" onPress={onViewStatus} disabled={isSubmitting} tone="ordinary" />
      ) : null}
      {isSubmitting ? (
        <Text style={styles.actionNote}>Keep the app open. This takes a moment.</Text>
      ) : (
        <View style={styles.utilityRow}>
          <View style={styles.flex}><MobileButton tone="quiet" label={sosScreenCopy.newReport} onPress={onNew} /></View>
          <View style={styles.flex}><MobileButton tone="link" label={sosScreenCopy.returnHome} onPress={onHome} /></View>
        </View>
      )}
    </ScrollView>
  );
}

function TransmissionHero({ label, tone, badge, active }: { label: string; tone: string; badge: keyof typeof MaterialCommunityIcons.glyphMap; active: boolean }) {
  const [pulseValue] = React.useState(() => new Animated.Value(0));
  const [reduceMotion, setReduceMotion] = React.useState<boolean | null>(null);
  const [appIsActive, setAppIsActive] = React.useState(AppState.currentState === 'active');
  const { height } = useWindowDimensions();
  const size = height < 800 ? 148 : 172;
  const disc = Math.round(size * 0.56);
  const pulseEnabled = active && shouldPulseTransmission(reduceMotion, appIsActive);

  React.useEffect(() => {
    let isMounted = true;
    let receivedMotionPreferenceEvent = false;
    let isWindowFocused = true;

    const reduceMotionSubscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      if (!isMounted) return;
      receivedMotionPreferenceEvent = true;
      setReduceMotion(enabled);
    });
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (isMounted) setAppIsActive(nextState === 'active' && isWindowFocused);
    });
    const blurSubscription = Platform.OS === 'android'
      ? AppState.addEventListener('blur', () => {
        isWindowFocused = false;
        if (isMounted) setAppIsActive(false);
      })
      : null;
    const focusSubscription = Platform.OS === 'android'
      ? AppState.addEventListener('focus', () => {
        isWindowFocused = true;
        if (isMounted) setAppIsActive(AppState.currentState === 'active');
      })
      : null;

    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (isMounted && !receivedMotionPreferenceEvent) setReduceMotion(enabled);
      })
      .catch(() => {
        if (isMounted && !receivedMotionPreferenceEvent) setReduceMotion(true);
      });

    return () => {
      isMounted = false;
      reduceMotionSubscription.remove();
      appStateSubscription.remove();
      blurSubscription?.remove();
      focusSubscription?.remove();
    };
  }, []);

  React.useEffect(() => {
    if (!pulseEnabled) {
      pulseValue.stopAnimation();
      pulseValue.setValue(0);
      return;
    }

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseValue, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: Platform.OS !== 'web',
          isInteraction: false,
        }),
        Animated.timing(pulseValue, {
          toValue: 0,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: Platform.OS !== 'web',
          isInteraction: false,
        }),
      ]),
    );
    pulseLoop.start();

    return () => {
      pulseLoop.stop();
      pulseValue.stopAnimation();
      pulseValue.setValue(0);
    };
  }, [pulseEnabled, pulseValue]);

  const pulseOpacity = pulseValue.interpolate({ inputRange: [0, 1], outputRange: [0, 0.5] });
  const pulseScale = pulseValue.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const ring = (scale: number) => ({ width: size * scale, height: size * scale, borderRadius: size });

  return (
    <View style={[styles.hero, { width: size, height: size }]} accessible accessibilityRole="image" accessibilityLabel={`Transmission status: ${label}`}>
      <View pointerEvents="none" style={[styles.heroRing, ring(1), { borderColor: tint(tone, 0.14) }]} />
      <View pointerEvents="none" style={[styles.heroRing, ring(0.78), { borderColor: tint(tone, 0.24) }]} />
      <Animated.View pointerEvents="none" style={[styles.heroRing, ring(0.78), { borderColor: tone, opacity: pulseOpacity, transform: [{ scale: pulseScale }] }]} />
      <View style={[styles.heroDisc, HERO_DISC, { width: disc, height: disc, borderRadius: disc / 2, borderColor: tint(tone, 0.4) }]}>
        <Feather name="cloud" size={Math.round(disc * 0.44)} color={HOME.text} />
        <View style={[styles.heroBadge, { backgroundColor: tone }]}>
          <MaterialCommunityIcons name={badge} size={17} color={HOME.canvas} />
        </View>
      </View>
    </View>
  );
}

function TransmissionRow({
  icon,
  label,
  value,
  dot,
  last = false,
}: {
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  value: string;
  dot?: string;
  last?: boolean;
}) {
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={`${label}: ${value}`} style={[styles.transmissionRow, !last && styles.hairlineBottom]}>
      {icon ? <MaterialCommunityIcons name={icon} size={19} color={HOME.secondary} /> : null}
      <Text style={[styles.transmissionRowLabel, !icon && styles.transmissionRowLabelQuiet]}>{label}</Text>
      <Text style={[styles.transmissionRowValue, !icon && styles.transmissionRowValueQuiet]}>{value}</Text>
      {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
    </View>
  );
}

const LIFECYCLE_STAGE_COPY: Record<
  CitizenLifecycleStage,
  {
    label: string;
    doneDetail: string;
    doneWithoutTimeDetail: string;
    waitingDetail: string;
  }
> = {
  RECEIVED: {
    label: 'Received',
    doneDetail: 'Operations received your report',
    doneWithoutTimeDetail: 'Received by operations · time unavailable',
    waitingDetail: 'Awaiting operations readback',
  },
  VERIFIED: {
    label: 'Verified',
    doneDetail: 'Verified by the command center',
    doneWithoutTimeDetail: 'Verified by the command center',
    waitingDetail: 'Awaiting command center review',
  },
  DISPATCHED: {
    label: 'Dispatched',
    doneDetail: 'Response unit assigned',
    doneWithoutTimeDetail: 'Dispatched · time unavailable',
    waitingDetail: 'Awaiting confirmation',
  },
  EN_ROUTE: {
    label: 'En route',
    doneDetail: 'Responders are on the way',
    doneWithoutTimeDetail: 'En route · time unavailable',
    waitingDetail: 'Awaiting confirmation',
  },
  ON_SCENE: {
    label: 'On scene',
    doneDetail: 'Responders arrived on scene',
    doneWithoutTimeDetail: 'On scene · time unavailable',
    waitingDetail: 'Awaiting confirmation',
  },
  RESOLVED: {
    label: 'Resolved',
    doneDetail: 'Incident marked resolved',
    doneWithoutTimeDetail: 'Resolved · time unavailable',
    waitingDetail: 'Awaiting confirmation',
  },
};

export function ResultScreen({
  record,
  isOnline,
  isSubmitting,
  storeError,
  observedReport,
  statusCheckedAt,
  statusReadState,
  onRetry,
  onNew,
  onHome,
}: {
  record: QueueRecord | null;
  isOnline: boolean | null;
  isSubmitting: boolean;
  storeError: string;
  observedReport: CitizenReportStatusResponse | null;
  statusCheckedAt: string | null;
  statusReadState: ReportStatusReadState;
  onRetry: () => void;
  onNew: () => void;
  onHome: () => void;
}) {
  if (isSubmitting && !record) {
    return <TransmissionScreen record={null} isOnline={isOnline} isSubmitting onRetry={onRetry} onNew={onNew} onHome={onHome} />;
  }

  if (!record) {
    return (
      <View style={styles.emptyContent}>
        <View style={styles.emptyIcon}>
          <MaterialCommunityIcons name="alert-circle-outline" size={28} color={RC_V4.failed} />
        </View>
        <Text accessibilityRole="header" style={styles.emptyTitle}>{sosScreenCopy.errorTitle}</Text>
        <Text style={styles.emptySupport}>{storeError || 'The report could not be saved. Please try again.'}</Text>
        <MobileButton label={sosScreenCopy.tryAgain} icon="refresh" onPress={onRetry} tone="ordinary" />
      </View>
    );
  }

  if (record.status !== 'SENT') {
    return <TransmissionScreen record={record} isOnline={isOnline} isSubmitting={isSubmitting} onRetry={onRetry} onNew={onNew} onHome={onHome} />;
  }

  const categoryKey = categoryKeyForApiType(record.payload.emergencyType);
  const option = categoryOptionForKey(categoryKey);
  const hasServerIdentity = record.serverId !== undefined || Boolean(record.serverReference);
  const hasTrackingToken = Boolean(record.trackingToken?.trim()) && record.serverId !== undefined;
  const confirmedReport = hasTrackingToken ? confirmedReportForRecord(record, observedReport) : null;
  const progress = getReportProgress(record, confirmedReport?.currentStage);
  const effectiveReadState: ReportStatusReadState = hasTrackingToken ? statusReadState : 'legacy_unavailable';
  const reportReference = record.serverReference ?? confirmedReport?.sosReference ?? 'Awaiting server reference';
  const coordinateText = `${formatCoordinate(record.payload.latitude)}, ${formatCoordinate(record.payload.longitude)} · ${record.payload.gpsAccuracyMeters === undefined ? sosScreenCopy.noAccuracy : `±${Math.round(record.payload.gpsAccuracyMeters)} m`}`;
  const isAdvancedOrConfirmed = progress !== 'SUBMITTED';
  const tagColor = isAdvancedOrConfirmed ? RC_V4.sent : RC_V4.inProgress;
  const tagLabel = progress === 'EN_ROUTE' ? 'EN ROUTE' : progress === 'ON_SCENE' ? 'ON SCENE' : progress;

  const reachedSet = new Map<CitizenLifecycleStage, string | null>();
  if (confirmedReport) {
    for (const entry of confirmedReport.stages) {
      if (entry.reached) reachedSet.set(entry.stage, entry.reachedAt);
    }
  }
  const stageStates = CITIZEN_LIFECYCLE_STAGES.map((stage) => ({
    stage,
    reached: reachedSet.has(stage),
    reachedAt: reachedSet.get(stage) ?? null,
  }));
  const firstUnreachedIndex = stageStates.findIndex((entry) => !entry.reached);

  return (
    <ScrollView contentContainerStyle={styles.resultContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <StatusTag label={tagLabel} color={tagColor} />
      <View style={styles.resultIdentity}>
        <CategoryDisc category={categoryKey} size={56} />
        <View style={styles.flex}>
          <Text accessibilityRole="header" style={styles.resultTitle}>{option.label}</Text>
          <Text selectable accessibilityLabel={`Report reference ${reportReference}`} numberOfLines={1} style={styles.resultReference}>{shortReference(reportReference)}</Text>
        </View>
      </View>
      <Text style={styles.resultSummaryText}>
        {reportStatusSummary(progress, effectiveReadState, hasServerIdentity, hasTrackingToken)}
      </Text>
      {confirmedReport && statusCheckedAt ? (
        <Text style={styles.resultMeta}>
          {effectiveReadState === 'unavailable'
            ? `Last successful check ${formatClock(statusCheckedAt)}. Live refresh unavailable right now.`
            : `Last successful check ${formatClock(statusCheckedAt)}. Updates while open.`}
        </Text>
      ) : null}

      <MobileSurface style={styles.timelinePanel}>
        <Eyebrow>STATUS</Eyebrow>
        {!hasTrackingToken ? (
          <View style={styles.statusText}>
            <Text style={styles.statusLabel}>Status tracking unavailable for this legacy local entry</Text>
            <Text style={styles.statusDetail}>
              This entry was saved without a per-report status token. Your saved reference and details remain stored on this device.
            </Text>
          </View>
        ) : (
          <View style={styles.timeline}>
            {stageStates.map((entry, index) => {
              const copy = LIFECYCLE_STAGE_COPY[entry.stage];
              const stepState: 'done' | 'active' | 'future' = entry.reached
                ? 'done'
                : index === firstUnreachedIndex
                  ? 'active'
                  : 'future';
              const connector =
                index === stageStates.length - 1
                  ? undefined
                  : entry.reached
                    ? 'solid'
                    : 'dashed';
              const time = entry.reached && entry.reachedAt ? formatClock(entry.reachedAt) : undefined;
              const detail = entry.reached
                ? entry.reachedAt
                  ? copy.doneDetail
                  : copy.doneWithoutTimeDetail
                : copy.waitingDetail;
              return (
                <StatusStep
                  key={entry.stage}
                  state={stepState}
                  connector={connector}
                  label={copy.label}
                  time={time}
                  detail={detail}
                />
              );
            })}
          </View>
        )}
      </MobileSurface>
      <Text style={styles.footnoteLeft}>Later stages appear only after operations confirm them. Your report stays on record either way.</Text>

      <MobileSurface style={styles.detailsPanel}>
        <SummaryField first label="People affected"><Text style={styles.summaryValue}>{record.payload.peopleCount}</Text></SummaryField>
        <SummaryField label="Location"><Text style={styles.summaryValue}>{coordinateText}</Text></SummaryField>
        <SummaryField label="Reported"><Text style={styles.summaryValue}>{formatTimestamp(record.payload.reportedAt)}</Text></SummaryField>
        {record.payload.description ? (
          <SummaryField label="Message"><Text style={styles.summaryValue}>{record.payload.description}</Text></SummaryField>
        ) : null}
      </MobileSurface>
      <View style={styles.utilityRow}>
        <View style={styles.flex}><MobileButton tone="quiet" label={sosScreenCopy.newReport} onPress={onNew} disabled={isSubmitting} /></View>
        <View style={styles.flex}><MobileButton tone="link" label={sosScreenCopy.returnHome} onPress={onHome} disabled={isSubmitting} /></View>
      </View>
    </ScrollView>
  );
}

function StatusStep({
  state,
  connector,
  label,
  detail,
  time,
}: {
  state: 'done' | 'active' | 'future';
  connector?: 'solid' | 'dashed';
  label: string;
  detail: string;
  time?: string;
}) {
  const stateLabel = state === 'done' ? 'confirmed' : state === 'active' ? 'next' : 'awaiting confirmation';
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={`${label}, ${stateLabel}. ${detail}${time ? `, ${time}` : ''}`} style={styles.statusStep}>
      <View style={styles.statusRail}>
        <View style={[styles.statusMarker, state === 'done' && styles.statusMarkerDone, state === 'active' && styles.statusMarkerActive, state === 'future' && styles.statusMarkerFuture]}>
          {state === 'done' ? <View style={styles.statusMarkerCore} /> : null}
        </View>
        {connector ? <View style={[styles.statusConnector, connector === 'solid' ? styles.statusConnectorSolid : styles.statusConnectorDashed]} /> : null}
      </View>
      <View style={styles.statusText}>
        <View style={styles.statusHeading}>
          <Text style={[styles.statusLabel, state === 'done' && styles.statusLabelDone]}>{label}</Text>
          {time ? <Text style={styles.statusTime}>{time}</Text> : null}
        </View>
        <Text style={styles.statusDetail}>{detail}</Text>
      </View>
    </View>
  );
}

export function ReportsScreen({
  records,
  queueReadState,
  storeError,
  isOnline,
  statusByServerId,
  onRefresh,
  isSubmitting,
  onRetryAll,
  onRetry,
  onOpen,
}: {
  records: QueueRecord[];
  queueReadState: QueueReadState;
  storeError: string;
  isOnline: boolean | null;
  statusByServerId?: Record<number, CitizenReportStatusResponse>;
  onRefresh: () => void;
  isSubmitting: boolean;
  onRetryAll: () => void;
  onRetry: (record: QueueRecord) => void;
  onOpen: (record: QueueRecord) => void;
  onHome: () => void;
}) {
  const retryableCount = records.filter((record) => record.status !== 'SENT').length;
  const countLabel = queueReadState === 'ready' ? ` · ${records.length} ${records.length === 1 ? 'REPORT' : 'REPORTS'}` : '';

  return (
    <ScrollView contentContainerStyle={styles.reportsContent} showsVerticalScrollIndicator={false}>
      <View style={styles.screenIntro}>
        <Eyebrow>{`ON THIS DEVICE${countLabel}`}</Eyebrow>
        <Text accessibilityRole="header" style={styles.screenTitle}>Saved reports</Text>
      </View>
      {isOnline !== true ? <Text style={styles.footnoteLeft} accessibilityLiveRegion="polite">
        {isOnline === false ? 'Offline. Pending reports retry on reconnection. Manual retry is available once online.' : 'Checking connection. Retry is available once online.'}
      </Text> : null}
      {queueReadState !== 'ready' ? (
        <MobileSurface style={styles.reportsNotice} accessibilityLiveRegion="polite">
          {queueReadState === 'checking' ? <ActivityIndicator color={HOME.blue} /> : <MaterialCommunityIcons name="database-alert-outline" size={28} color={HOME.warning} />}
          <Text style={styles.emptyTitle}>{queueReadState === 'checking' ? 'Checking saved reports' : 'Saved reports unavailable'}</Text>
          <Text style={styles.emptySupport}>{queueReadState === 'checking' ? 'Reading reports stored on this device.' : storeError || 'Could not read the local report history. Your existing reports have not been removed.'}</Text>
          {queueReadState === 'unavailable' ? <MobileButton label="Check again" icon="refresh" onPress={onRefresh} disabled={isSubmitting} tone="quiet" /> : null}
        </MobileSurface>
      ) : null}
      {records.length === 0 && queueReadState === 'ready' ? (
        <View style={styles.emptyContentInline}>
          <View style={styles.emptyIcon}>
            <MaterialCommunityIcons name="file-document-outline" size={28} color={RC_V4.inProgress} />
          </View>
          <Text style={styles.emptyTitle}>No saved reports</Text>
          <Text style={styles.emptySupport}>Reports will appear here after you start an SOS. They stay on this device.</Text>
        </View>
      ) : records.length > 0 ? (
        <>
          {retryableCount > 0 ? (
            <View style={styles.waitingBanner}>
              <View style={[styles.dot, styles.waitingBannerDot]} />
              <Text style={styles.waitingBannerText}>{retryableCount} {retryableCount === 1 ? 'report' : 'reports'} waiting to send</Text>
              {retryableCount > 1 ? (
                <View style={styles.waitingBannerAction}>
                  <MobileButton label={sosScreenCopy.retryAll} onPress={onRetryAll} loading={isSubmitting} disabled={isOnline !== true} tone="ordinary" />
                </View>
              ) : null}
            </View>
          ) : null}
          <MobileSurface style={styles.reportList}>
            {records.map((record, index) => (
              <QueueRow
                key={record.clientReportId}
                record={record}
                confirmedStage={
                  record.status === 'SENT' && record.serverId !== undefined
                    ? statusByServerId?.[record.serverId]?.currentStage
                    : undefined
                }
                last={index === records.length - 1}
                onOpen={() => onOpen(record)}
                onRetry={() => onRetry(record)}
                disabled={isSubmitting}
                retryDisabled={isSubmitting || isOnline !== true}
              />
            ))}
          </MobileSurface>
          <Text style={styles.footnoteLeft}>Stored only on this device. Open a sent report to see its confirmed status.</Text>
        </>
      ) : null}
    </ScrollView>
  );
}

function QueueRow({
  record,
  confirmedStage,
  last,
  onOpen,
  onRetry,
  disabled,
  retryDisabled,
}: {
  record: QueueRecord;
  confirmedStage?: CitizenLifecycleStage;
  last: boolean;
  onOpen: () => void;
  onRetry: () => void;
  disabled: boolean;
  retryDisabled: boolean;
}) {
  const copy = STATUS_COPY[record.status];
  const categoryKey = categoryKeyForApiType(record.payload.emergencyType);
  const category = categoryOptionForKey(categoryKey);
  const stageLabel = confirmedStage ? LIFECYCLE_STAGE_COPY[confirmedStage].label : 'Sent';
  const tag = record.status === 'PENDING'
    ? { label: 'Waiting', color: RC_V4.waiting }
    : record.status === 'ERROR'
      ? { label: 'Needs attention', color: RC_V4.failed }
      : { label: stageLabel, color: RC_V4.sent };
  const meta = record.status === 'SENT'
    ? [record.serverId !== undefined ? `#${record.serverId}` : null, record.serverReference ? shortReference(record.serverReference) : null].filter(Boolean).join(' · ')
    : record.retryCount > 0 ? `${record.retryCount} ${record.retryCount === 1 ? 'retry' : 'retries'}` : '';
  return (
    <View style={[styles.queueRow, !last && styles.hairlineBottom]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${category.label}, status: ${copy.title}, ${formatTimestamp(record.createdAt)}${record.serverReference ? `, reference ${record.serverReference}` : ''}`}
        accessibilityHint={record.status === 'SENT' ? 'Open incident status' : 'Open saved report details'}
        disabled={disabled}
        accessibilityState={{ disabled }}
        onPress={onOpen}
        style={({ pressed }) => [styles.queueRowBody, pressed && styles.pressed]}
      >
        <CategoryDisc category={categoryKey} size={40} />
        <View style={styles.flex}>
          <View style={styles.queueRowHeading}>
            <Text numberOfLines={1} style={styles.queueRowTitle}>{category.label}</Text>
            <Text style={styles.queueRowTime}>{formatClock(record.createdAt)}</Text>
          </View>
          <View style={styles.queueRowMetaLine}>
            <StatusTag label={tag.label} color={tag.color} />
            {meta ? <Text numberOfLines={1} style={styles.queueRowMeta}>{meta}</Text> : null}
          </View>
        </View>
        {record.status === 'SENT' ? <MaterialCommunityIcons name="chevron-right" size={20} color={HOME.muted} /> : null}
      </Pressable>
      {record.status !== 'SENT' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${sosScreenCopy.tryAgain}: ${copy.title}`}
          accessibilityHint="Try sending this saved report again"
          onPress={onRetry}
          disabled={retryDisabled}
          accessibilityState={{ disabled: retryDisabled }}
          style={({ pressed }) => [styles.rowRetry, pressed && styles.pressed, retryDisabled && styles.disabled]}
        >
          <Text style={styles.rowRetryLabel}>Retry</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function FieldError({ error }: { error: SosFieldError }) {
  return (
    <Text accessibilityRole="alert" style={styles.fieldError}>
      {error.message}
    </Text>
  );
}

function IconButton({
  icon,
  label,
  hint,
  onPress,
  disabled = false,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  hint?: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <MaterialCommunityIcons name={icon} size={26} color={disabled ? HOME.muted : HOME.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.canvas },
  homeCanvas: { backgroundColor: HOME.canvas, borderColor: HOME.edge },
  accessibilityAnnouncement: { position: 'absolute', left: -10000, top: -10000, width: 1, height: 1, opacity: 0 },
  appFrame: { flex: 1, backgroundColor: COLORS.canvas },
  desktopFrame: { alignItems: 'center', justifyContent: 'center', padding: RC_SPACING.xl },
  surface: { flex: 1, width: '100%', backgroundColor: COLORS.canvas },
  desktopSurface: { maxWidth: 390, maxHeight: 844, borderRadius: RC_RADII.xlarge, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.line },
  flex: { flex: 1 },
  screenWithNav: { flex: 1 },
  pressed: { opacity: 0.78 },
  disabled: { opacity: 0.5 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  eyebrow: { ...RC_V4.type.eyebrow },
  hairlineBottom: { borderBottomWidth: 1, borderBottomColor: RC_V4.hairline },

  homeHeader: { minHeight: 64, paddingHorizontal: RC_SPACING.lg, paddingTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  roundButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: RC_V4.secondaryBorder, backgroundColor: RC_V4.secondary },
  waitingDot: { position: 'absolute', top: 9, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: RC_V4.waiting, borderWidth: 1.5, borderColor: HOME.canvas },
  headerInset: { height: 16 },
  header: { paddingHorizontal: RC_SPACING.lg, paddingTop: 8, paddingBottom: 6, gap: 8 },
  headerRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerStep: { ...RC_V4.type.eyebrow, color: HOME.muted, fontSize: 12, lineHeight: 16 },
  headerEyebrow: { ...RC_V4.type.eyebrow, color: HOME.muted, fontSize: 12, lineHeight: 16, flex: 1, textAlign: 'center' },
  headerSpacer: { width: 44 },
  iconButton: { width: 44, height: 44, marginLeft: -10, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  stepTrack: { flexDirection: 'row', gap: 4 },
  stepSegment: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255, 255, 255, 0.09)' },
  stepSegmentDone: { backgroundColor: RC_V4.selection },

  homeContent: { flexGrow: 1, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: RC_SPACING.lg, paddingTop: 12, paddingBottom: 16, gap: 10 },
  homeTitle: { color: HOME.text, fontSize: 24, lineHeight: 30, fontWeight: '500', letterSpacing: -0.3, textAlign: 'center', marginTop: 12 },
  sosStage: { alignItems: 'center', justifyContent: 'center' },
  sosHalo: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(255, 77, 94, 0.05)' },
  sosHaloInner: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(255, 77, 94, 0.09)' },
  sosHousing: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.05)', boxShadow: '0 16px 40px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.04)' },
  sosPressed: { transform: [{ scale: 0.97 }], opacity: 0.94 },
  sosRim: { position: 'absolute' },
  sosDome: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', boxShadow: '0 8px 28px rgba(198, 40, 58, 0.28), inset 0 -8px 18px rgba(60, 0, 8, 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.16)' },
  sosSheen: { position: 'absolute', top: 0, left: 0 },
  sosLabel: { color: '#FFFFFF', fontSize: 50, lineHeight: 56, fontWeight: '800', letterSpacing: 4, textShadowColor: 'rgba(70, 0, 10, 0.35)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  sosLabelCompact: { fontSize: 44, lineHeight: 50 },
  sosHint: { color: 'rgba(255, 255, 255, 0.9)', fontSize: 11.5, lineHeight: 15, fontWeight: '700', letterSpacing: 2.4, marginTop: 4 },
  homeAssurance: { alignItems: 'center', gap: 4 },
  homeAssurancePrimary: { color: HOME.secondary, fontSize: 15, lineHeight: 21, textAlign: 'center' },
  homeAssuranceSecondary: { color: HOME.muted, fontSize: 15, lineHeight: 21, textAlign: 'center' },
  readinessPanel: { alignSelf: 'stretch', overflow: 'hidden' },
  readinessRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: RC_V4.hairline },
  readinessCell: { flex: 1, minHeight: 88, paddingHorizontal: 14, paddingVertical: 12, gap: 3 },
  readinessDivider: { width: 1, backgroundColor: RC_V4.hairline },
  readinessLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  readinessLabel: { ...RC_V4.type.eyebrow, fontSize: 10.5, color: HOME.muted, letterSpacing: 1.5 },
  readinessValue: { color: HOME.text, fontSize: 17, lineHeight: 23, fontWeight: '600' },
  readinessDetail: { color: HOME.muted, fontSize: 12.5, lineHeight: 17 },
  quietRow: { minHeight: 52, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  quietLabel: { flex: 1, color: HOME.text, fontSize: 15, lineHeight: 20, fontWeight: '500' },
  quietState: { color: HOME.muted, fontWeight: '400' },
  switchTrack: { width: 46, height: 28, borderRadius: 14, padding: 3, backgroundColor: 'rgba(255, 255, 255, 0.10)', borderWidth: 1, borderColor: RC_V4.secondaryBorder },
  switchTrackOn: { backgroundColor: RC_V4.selection, borderColor: RC_V4.selection },
  switchThumb: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#E8EDF4' },
  switchThumbOn: { transform: [{ translateX: 18 }], backgroundColor: '#FFFFFF' },
  inlineError: { color: RC_V4.failed, fontSize: 14, lineHeight: 20, textAlign: 'center' },

  bottomNav: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: RC_V4.hairline, paddingHorizontal: 8, paddingTop: 6, paddingBottom: 6 },
  bottomNavItem: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 3 },
  bottomNavLabel: { color: HOME.muted, fontSize: 12.5, lineHeight: 16, fontWeight: '500' },
  bottomNavLabelSelected: { color: HOME.text, fontWeight: '600' },
  navSelectedDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: RC_V4.selection },
  navSelectedDotHidden: { opacity: 0 },
  navWaitingDot: { position: 'absolute', top: -1, right: -4, width: 9, height: 9, borderRadius: 5, backgroundColor: RC_V4.waiting, borderWidth: 1.5, borderColor: HOME.canvas },

  stepContent: { flexGrow: 1, paddingHorizontal: RC_SPACING.lg, paddingTop: 14, paddingBottom: 24, gap: 14 },
  stepContentCompact: { paddingTop: 8, gap: 10 },
  screenIntro: { gap: 6, marginBottom: 4 },
  screenTitle: { color: HOME.text, ...RC_V4.type.title },
  screenSupport: { color: HOME.secondary, ...RC_V4.type.body },
  footnote: { color: HOME.muted, fontSize: 13, lineHeight: 18, textAlign: 'center', marginTop: 2 },
  footnoteLeft: { color: HOME.muted, fontSize: 13, lineHeight: 18 },

  categoryDisc: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  categoryTile: { width: '48.4%', minHeight: 132, padding: 14, gap: 4, borderRadius: 16, borderWidth: 1, borderColor: RC_V4.tileBorder, backgroundColor: RC_V4.tile },
  categoryTileSelected: { borderColor: RC_V4.selectionBorder, backgroundColor: RC_V4.selectionFill },
  categoryTileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  categoryCheck: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: RC_V4.selection },
  categoryLabel: { color: HOME.text, fontSize: 16, lineHeight: 21, fontWeight: '600' },
  categoryDescription: { color: HOME.muted, fontSize: 13, lineHeight: 18 },

  emergencyRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  emergencyRowLabel: { flex: 1, color: HOME.text, fontSize: 17, lineHeight: 23, fontWeight: '500' },
  textAction: { minHeight: 44, minWidth: 64, alignItems: 'flex-end', justifyContent: 'center' },
  textActionLabel: { color: RC_V4.linkBlue, fontSize: 16, lineHeight: 22, fontWeight: '500' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  inlineTag: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  inlineTagText: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
  locationPanel: { padding: 10, gap: 4, overflow: 'hidden' },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 6, paddingTop: 8, paddingBottom: 4 },
  locationRowStack: { gap: 10, paddingHorizontal: 6, paddingTop: 8, paddingBottom: 4 },
  locationActions: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  locationCoordinates: { color: HOME.text, fontSize: 16, lineHeight: 22, fontWeight: '600', fontVariant: ['tabular-nums'] },
  locationAccuracy: { color: HOME.muted, fontSize: 13, lineHeight: 18 },
  pillButton: { minHeight: 48, paddingHorizontal: 16, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: RC_V4.secondaryBorder, backgroundColor: RC_V4.secondary },
  pillButtonLabel: { color: HOME.text, fontSize: 15, lineHeight: 20, fontWeight: '500' },
  peoplePanel: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 12 },
  fieldLabel: { color: HOME.text, fontSize: 16, lineHeight: 22, fontWeight: '500' },
  fieldHelp: { color: HOME.muted, fontSize: 13, lineHeight: 18 },
  counterRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  counterButton: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: RC_V4.secondaryBorder, backgroundColor: RC_V4.secondary },
  counterValue: { minWidth: 34, textAlign: 'center', color: HOME.text, fontSize: 24, lineHeight: 30, fontWeight: '500', fontVariant: ['tabular-nums'] },
  counterInput: { width: 64, height: 48, paddingVertical: 0, borderRadius: 12, borderWidth: 1, borderColor: RC_V4.secondaryBorder, backgroundColor: RC_V4.secondary },
  messageField: { borderRadius: 16, borderWidth: 1, borderColor: RC_V4.panelBorder, paddingHorizontal: 16, paddingVertical: 12 },
  messageFieldFocused: { borderColor: RC_V4.selectionBorder },
  messageInput: { minHeight: 96, color: HOME.text, fontSize: 16, lineHeight: 24, padding: 0 },
  messageInputCompact: { minHeight: 72 },
  messageMeta: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -6 },
  fieldError: { color: RC_V4.failed, fontSize: 14, lineHeight: 20 },
  announcement: { color: HOME.warning, fontSize: 14, lineHeight: 20 },
  stickyFooter: { paddingHorizontal: RC_SPACING.lg, paddingTop: 10, paddingBottom: 14, borderTopWidth: 1, borderTopColor: RC_V4.hairline, backgroundColor: 'rgba(7, 9, 13, 0.86)' },

  summaryPanel: { paddingHorizontal: 18, paddingBottom: 6 },
  summaryHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16 },
  summaryTitle: { color: HOME.text, fontSize: 20, lineHeight: 26, fontWeight: '600' },
  summarySupport: { color: HOME.secondary, fontSize: 15, lineHeight: 21 },
  summaryField: { gap: 5, paddingVertical: 12, borderTopWidth: 1, borderTopColor: RC_V4.hairline },
  summaryFieldFirst: { borderTopWidth: 0 },
  summaryValue: { color: HOME.text, fontSize: 15.5, lineHeight: 22 },
  summaryValueMuted: { color: HOME.muted },
  networkLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 4 },
  networkDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 3, marginTop: 4 },
  networkTitle: { color: HOME.text, fontSize: 15, lineHeight: 21, fontWeight: '500' },
  networkDetail: { color: HOME.muted, fontSize: 13.5, lineHeight: 19 },
  reviewActions: { gap: 10 },

  transmissionContent: { flexGrow: 1, paddingHorizontal: RC_SPACING.lg, paddingTop: 4, paddingBottom: 20, gap: 14 },
  hero: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  heroRing: { position: 'absolute', borderWidth: 1 },
  heroDisc: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  heroBadge: { position: 'absolute', right: -2, bottom: 6, width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#0D131B' },
  transmissionState: { alignItems: 'center', gap: 8 },
  centeredTag: { alignItems: 'center' },
  transmissionHeadline: { color: HOME.text, fontSize: 26, lineHeight: 32, fontWeight: '600', letterSpacing: -0.4, textAlign: 'center' },
  transmissionSupport: { color: HOME.secondary, fontSize: 15.5, lineHeight: 22, textAlign: 'center', maxWidth: 340 },
  transmissionPanel: { paddingHorizontal: 16 },
  transmissionRow: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 12 },
  transmissionRowLabel: { flex: 1, color: HOME.secondary, fontSize: 15.5, lineHeight: 21 },
  transmissionRowLabelQuiet: { color: HOME.muted, fontSize: 14 },
  transmissionRowValue: { color: HOME.text, fontSize: 15.5, lineHeight: 21, fontWeight: '500', textAlign: 'right', flexShrink: 1 },
  transmissionRowValueQuiet: { fontSize: 14, color: HOME.text },
  transmissionActions: { gap: 8 },
  actionNote: { color: HOME.muted, fontSize: 13.5, lineHeight: 19, textAlign: 'center' },
  utilityRow: { flexDirection: 'row', gap: 12 },

  resultContent: { flexGrow: 1, paddingHorizontal: RC_SPACING.lg, paddingTop: 6, paddingBottom: 20, gap: 12 },
  resultIdentity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  resultTitle: { color: HOME.text, fontSize: 26, lineHeight: 32, fontWeight: '600', letterSpacing: -0.4 },
  resultReference: { color: HOME.muted, fontSize: 13.5, lineHeight: 19, letterSpacing: 0.6 },
  resultSummaryText: { color: HOME.secondary, fontSize: 16, lineHeight: 23 },
  resultMeta: { color: HOME.muted, fontSize: 13, lineHeight: 18, marginTop: -4 },
  timelinePanel: { paddingHorizontal: 18, paddingVertical: 16, gap: 12 },
  timeline: { gap: 0 },
  statusStep: { flexDirection: 'row', gap: 14 },
  statusRail: { width: 22, alignItems: 'center' },
  statusMarker: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  statusMarkerDone: { backgroundColor: 'rgba(85, 184, 150, 0.18)' },
  statusMarkerCore: { width: 12, height: 12, borderRadius: 6, backgroundColor: RC_V4.sent },
  statusMarkerActive: { borderWidth: 1.5, borderColor: RC_V4.inProgress },
  statusMarkerFuture: { width: 16, height: 16, marginTop: 3, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(182, 193, 208, 0.45)' },
  statusConnector: { flex: 1, minHeight: 20, marginVertical: 3 },
  statusConnectorSolid: { width: 2, backgroundColor: RC_V4.sent },
  statusConnectorDashed: { width: 0, borderLeftWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(182, 193, 208, 0.30)' },
  statusText: { flex: 1, paddingBottom: 14 },
  statusHeading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  statusLabel: { color: HOME.secondary, fontSize: 16.5, lineHeight: 22, fontWeight: '400' },
  statusLabelDone: { color: HOME.text, fontWeight: '600' },
  statusTime: { color: HOME.secondary, fontSize: 13.5, lineHeight: 18, fontVariant: ['tabular-nums'] },
  statusDetail: { color: HOME.muted, fontSize: 14, lineHeight: 20 },
  detailsPanel: { paddingHorizontal: 18, paddingVertical: 4 },

  reportsContent: { flexGrow: 1, paddingHorizontal: RC_SPACING.lg, paddingTop: 12, paddingBottom: 20, gap: 14 },
  reportsNotice: { padding: 16, alignItems: 'center', gap: 10 },
  waitingBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16, paddingRight: 8, paddingVertical: 8, minHeight: 64, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(217, 163, 74, 0.32)', backgroundColor: 'rgba(217, 163, 74, 0.06)' },
  waitingBannerDot: { backgroundColor: RC_V4.waiting, width: 9, height: 9, borderRadius: 5 },
  waitingBannerText: { flex: 1, color: HOME.text, fontSize: 15, lineHeight: 21 },
  waitingBannerAction: { minWidth: 124 },
  reportList: { paddingHorizontal: 14, overflow: 'hidden' },
  queueRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  queueRowBody: { flex: 1, minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  queueRowHeading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  queueRowTitle: { flexShrink: 1, color: HOME.text, fontSize: 16.5, lineHeight: 22, fontWeight: '500' },
  queueRowTime: { color: HOME.muted, fontSize: 13.5, lineHeight: 18, fontVariant: ['tabular-nums'] },
  queueRowMetaLine: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  queueRowMeta: { flexShrink: 1, color: HOME.muted, fontSize: 13, lineHeight: 18 },
  rowRetry: { minHeight: 44, minWidth: 72, paddingHorizontal: 14, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: RC_V4.secondaryBorder, backgroundColor: RC_V4.secondary },
  rowRetryLabel: { color: HOME.text, fontSize: 15, lineHeight: 20, fontWeight: '500' },

  emptyContent: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: RC_SPACING.xl, paddingVertical: RC_SPACING.xl, gap: 10 },
  emptyContentInline: { alignItems: 'center', paddingHorizontal: RC_SPACING.lg, paddingVertical: 56, gap: 10 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: RC_V4.panelBorder, backgroundColor: RC_V4.tile, marginBottom: 4 },
  emptyTitle: { color: HOME.text, fontSize: 19, lineHeight: 25, fontWeight: '600', textAlign: 'center' },
  emptySupport: { color: HOME.muted, fontSize: 14.5, lineHeight: 21, textAlign: 'center', maxWidth: 320, marginBottom: 6 },
});
