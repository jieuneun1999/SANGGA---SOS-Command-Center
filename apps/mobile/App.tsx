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
import { ScreenTransition } from './src/ScreenTransition';
import { LocationMapPreview } from './src/LocationMapPreview';
import { screenAfterBack, screenAfterDetailsContinue, type AppScreen as Screen } from './src/screen-transitions';
import { shouldPulseTransmission } from './src/transmission-motion';
import {
  CATEGORY_OPTIONS,
  categoryKeyForApiType,
  categoryOptionForKey,
  mapCategoryToApiType,
  type CategoryKey,
} from './src/category-options';
import { captureLocation, demoLocationSnapshot, type LocationSnapshot } from './src/sos/location';
import {
  createClientReportId,
  createSosQueueCoordinator,
  type SosQueueCoordinator,
} from './src/sos/queue';
import { createQueueStore } from './src/sos/store';
import { createHttpSosTransport } from './src/sos/transport';
import {
  getReportProgress,
  sortQueueHistory,
} from './src/sos/history';
import {
  fetchOperationsSnapshot,
  findReportStatus,
  operationsApiBaseUrl,
  type OperationsReport,
  type OperationsSnapshot,
} from './src/sos/operations';
import {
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
  RC_TOUCH,
  RC_TYPOGRAPHY,
} from './src/theme/resqcity-theme';

type QueueReadState = 'checking' | 'ready' | 'unavailable';
type RootTab = 'sos' | 'progress' | 'reports';
export type ReportStatusReadState = 'idle' | 'available' | 'unavailable';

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

export function observedStatusForRecord(
  record: QueueRecord | null,
  observedReport: OperationsReport | null,
): string | null {
  if (!record || record.status !== 'SENT' || !observedReport) return null;

  const matchesRecord =
    (record.serverId !== undefined && observedReport.id === String(record.serverId)) ||
    (Boolean(record.serverReference) && observedReport.reference === record.serverReference);

  return matchesRecord ? observedReport.status : null;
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

function locationAccuracyLabel(location: LocationSnapshot): string {
  if (location.accuracyMeters === null) return 'Location unavailable';
  if (location.accuracyMeters <= 25) return 'Accuracy: high';
  if (location.accuracyMeters <= 100) return 'Accuracy: fair';
  return 'Accuracy: limited';
}

function isLocationNeedsReview(location: LocationSnapshot): boolean {
  return location.isDemo || location.accuracyMeters === null || location.accuracyMeters > 100;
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
      if (progress === 'RECEIVED') {
        return {
          title: 'Report received',
          stateLabel: 'RECEIVED',
          stateSupport: 'Operations received the report. Verification has not been recorded.',
          savedValue: 'Saved locally',
          retryValue: 'Not needed',
          tone: 'success',
        };
      }
      if (progress === 'VERIFIED') {
        return {
          title: 'Report verified',
          stateLabel: 'VERIFIED',
          stateSupport: 'The command center verified this report.',
          savedValue: 'Saved locally',
          retryValue: 'Not needed',
          tone: 'success',
        };
      }
      return {
        title: 'Report sent',
        stateLabel: 'SENT TO OPERATIONS',
        stateSupport: 'Sent to operations. Waiting for a status update.',
        savedValue: 'Saved locally',
        retryValue: 'Not needed',
        tone: 'success',
      };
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
  observedReport: OperationsReport | null,
): string | undefined {
  if (screen === 'details') return sosScreenCopy.detailsTitle;

  if ((screen === 'result' || screen === 'status') && record?.status === 'SENT') {
    const confirmedReference = observedStatusForRecord(record, observedReport) === null ? undefined : observedReport?.reference;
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
): string {
  switch (progress) {
    case 'VERIFIED':
      return 'Verified by the command center.';
    case 'RECEIVED':
      return 'Operations received this report. Verification is pending.';
    case 'SUBMITTED':
      if (!hasServerReference) return 'Sent to operations. Waiting for a status reference before checking.';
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
  const normalized = status?.trim().toUpperCase();
  if (normalized === 'RECEIVED') return 'Operations received your SOS report.';
  if (normalized === 'VERIFIED' || normalized === 'ACKNOWLEDGED' || normalized === 'CLOSED') {
    return 'Operations verified your SOS report.';
  }
  return null;
}

export function normalizeObservedStatus(status: string | null | undefined): string | null {
  const normalized = status?.trim().toUpperCase();
  if (normalized === 'RECEIVED') return 'RECEIVED';
  if (normalized === 'VERIFIED' || normalized === 'ACKNOWLEDGED' || normalized === 'CLOSED') {
    return 'VERIFIED';
  }
  return null;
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
  const [isOnline, setIsOnline] = React.useState<boolean | null>(null);
  const [queueRecords, setQueueRecords] = React.useState<QueueRecord[]>([]);
  const [queueReadState, setQueueReadState] = React.useState<QueueReadState>('checking');
  const [lastRecord, setLastRecord] = React.useState<QueueRecord | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [announcement, setAnnouncement] = React.useState('');
  const [formErrors, setFormErrors] = React.useState<Record<string, SosFieldError>>({});
  const [storeError, setStoreError] = React.useState('');
  const [silentMode, setSilentMode] = React.useState(false);
  const [operationsSnapshot, setOperationsSnapshot] = React.useState<OperationsSnapshot>({
    sosInbox: [],
    responders: [],
    evacuationCenters: [],
    hospitals: [],
  });
  const [operationsLoading, setOperationsLoading] = React.useState(true);
  const [operationsError, setOperationsError] = React.useState('');
  const [observedReport, setObservedReport] = React.useState<OperationsReport | null>(null);
  const [statusCheckedAt, setStatusCheckedAt] = React.useState<string | null>(null);
  const [reportStatusReadState, setReportStatusReadState] = React.useState<ReportStatusReadState>('idle');
  const [statusAnnouncement, setStatusAnnouncement] = React.useState('');
  const queueStatusRef = React.useRef<Map<string, QueueStatus>>(new Map());
  const observedStatusRef = React.useRef<ObservedStatusAnnouncementState | null>(null);

  const handleBack = React.useCallback(() => {
    setScreen(screenAfterBack(screen));
  }, [screen]);

  React.useEffect(() => {
    if (Platform.OS !== 'android') return;

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (isSubmitting) return true;
      if (screen === 'home') return false;
      handleBack();
      return true;
    });

    return () => subscription.remove();
  }, [handleBack, isSubmitting, screen]);

  const publishStatusAnnouncement = React.useCallback((message: string) => {
    if (!message) return;
    setStatusAnnouncement(message);
    try {
      AccessibilityInfo.announceForAccessibility(message);
    } catch {
      // The live region below remains available when a native announcer is not.
    }
  }, []);

  const clearReportReadback = React.useCallback(() => {
    setObservedReport(null);
    setStatusCheckedAt(null);
    setReportStatusReadState('idle');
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

  const refreshOperationsContext = React.useCallback(async () => {
    try {
      const runtimePlatform = Platform.OS === 'android' ? 'android' : Platform.OS === 'web' ? 'web' : 'ios';
      const snapshot = await fetchOperationsSnapshot(fetch, operationsApiBaseUrl(runtimePlatform));
      setOperationsSnapshot(snapshot);
      setOperationsError('');
    } catch {
      setOperationsError('Citywide service counts are unavailable right now.');
    } finally {
      setOperationsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const hydrationTimer = setTimeout(() => {
      void refreshQueue();
    }, 0);
    let mounted = true;
    void captureLocation().then((snapshot) => {
      if (mounted) setLocation(snapshot);
    });
    return () => {
      mounted = false;
      clearTimeout(hydrationTimer);
    };
  }, [refreshQueue]);

  React.useEffect(() => {
    const refreshTimer = setTimeout(() => void refreshOperationsContext(), 0);
    return () => clearTimeout(refreshTimer);
  }, [refreshOperationsContext]);

  React.useEffect(() => {
    const serverId = lastRecord?.status === 'SENT' ? lastRecord.serverId : undefined;
    const serverReference = lastRecord?.status === 'SENT' ? lastRecord.serverReference : undefined;
    if (serverId === undefined && !serverReference) {
      const resetTimer = setTimeout(() => {
        setObservedReport(null);
        setStatusCheckedAt(null);
        setReportStatusReadState('idle');
      }, 0);
      return () => clearTimeout(resetTimer);
    }

    let mounted = true;
    const checkStatus = async () => {
      try {
        const runtimePlatform = Platform.OS === 'android' ? 'android' : Platform.OS === 'web' ? 'web' : 'ios';
        const snapshot = await fetchOperationsSnapshot(fetch, operationsApiBaseUrl(runtimePlatform));
        if (!mounted) return;
        setOperationsSnapshot(snapshot);
        setObservedReport(findReportStatus(snapshot, serverId, serverReference) ?? null);
        setStatusCheckedAt(new Date().toISOString());
        setReportStatusReadState('available');
      } catch {
        if (mounted) setReportStatusReadState('unavailable');
      }
    };

    void checkStatus();
    const timer = setInterval(() => void checkStatus(), 8_000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, [lastRecord]);

  React.useEffect(() => {
    const record = lastRecord;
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
  }, [lastRecord, observedReport, publishStatusAnnouncement]);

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

  const savedCount = queueRecords.length;
  const desktopSurface = Platform.OS === 'web' && width >= 480;
  const headerTransmissionRecord = screen === 'progress'
    ? queueReadState === 'ready' ? selectProgressRecord(queueRecords, lastRecord) : lastRecord
    : lastRecord;
  const headerTitle = getAppHeaderTitle(screen, headerTransmissionRecord, isOnline, isSubmitting, observedReport);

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
      clearReportReadback();
      setLastRecord(queueReadState === 'ready' ? selectProgressRecord(queueRecords) : null);
    }
    setScreen(destination);
  };
  const openHome = () => openRootTab('sos');
  const openProgress = () => openRootTab('progress');
  const openReports = () => openRootTab('reports');
  const openCategory = () => {
    setStoreError('');
    void captureLocation().then(setLocation);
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
            <AppHeader
              screen={screen}
              savedCount={savedCount}
              title={screen === 'category' || screen === 'details' ? 'Report Emergency' : screen === 'review' ? 'Review SOS' : headerTitle}
              onBack={handleBack}
              onReports={openReports}
            />

            <ResQCityScreenBackground>
              <ScreenTransition screen={screen}>
                {screen === 'home' && (
                  <HomeScreen
                    location={location}
                    isOnline={isOnline}
                    queueRecords={queueRecords}
                    queueReadState={queueReadState}
                    storeError={storeError}
                    operationsLoading={operationsLoading}
                    operationsError={operationsError}
                    operationsSnapshot={operationsSnapshot}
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
                    onUpdateLocation={() => void captureLocation().then(setLocation)}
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
                      <BottomNav active="progress" onHome={openHome} onProgress={openProgress} onReports={openReports} />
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
                        clearReportReadback();
                        setLastRecord(record);
                        setScreen('status');
                      }}
                      onNew={resetReport}
                      onHome={openHome}
                      onRefresh={() => void refreshQueue()}
                      onStart={openCategory}
                    />
                    <BottomNav active="progress" disabled={isSubmitting} onHome={openHome} onProgress={openProgress} onReports={openReports} />
                  </View>
                )}
                {screen === 'reports' && (
                  <View style={styles.screenWithNav}>
                    <ReportsScreen
                      records={queueRecords}
                      queueReadState={queueReadState}
                      storeError={storeError}
                      isOnline={isOnline}
                      onRefresh={() => void refreshQueue()}
                      isSubmitting={isSubmitting}
                      onRetryAll={() => void retryPending(true)}
                      onRetry={(record) => void retryRecord(record)}
                      onOpen={(record) => {
                        clearReportReadback();
                        setLastRecord(record);
                        setScreen(record.status === 'SENT' ? 'status' : 'result');
                      }}
                      onHome={openHome}
                    />
                    <BottomNav
                      active="reports"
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
                      disabled={isSubmitting}
                      onHome={openHome}
                      onProgress={openProgress}
                      onReports={openReports}
                    />
                  </View>
                )}
              </ScreenTransition>
            </ResQCityScreenBackground>
          </View>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function AppHeader({
  screen,
  savedCount,
  title,
  onBack,
  onReports,
}: {
  screen: Screen;
  savedCount: number;
  title?: string;
  onBack: () => void;
  onReports: () => void;
}) {
  const canGoBack = screen !== 'home' && screen !== 'progress' && screen !== 'reports' && screen !== 'result' && screen !== 'status';
  const showBrand = screen === 'home' || screen === 'reports';
  return (
    <View style={[styles.header, styles.sharedHeaderCanvas, screen === 'home' && styles.headerHome, !showBrand && styles.headerCompact]}>
      <View style={[styles.headerSide, screen === 'home' && styles.headerSideHome]}>
        {canGoBack ? (
          <IconButton
            icon="arrow-left"
            label="Go back"
            hint="Return to the previous report step"
            onPress={onBack}
            variant="quiet"
          />
        ) : screen === 'progress' || screen === 'result' || screen === 'status' ? (
          <IconButton icon="arrow-left" label="Return home" hint="Return to the SOS home screen" onPress={onBack} variant="quiet" />
        ) : showBrand ? (
          <BrandShield size={32} />
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>
      {title ? (
        <View style={[styles.headerTitleBlock, styles.headerTitleBlockCentered]}>
          <Text accessibilityRole="header" style={styles.headerScreenTitle}>{title}</Text>
        </View>
      ) : showBrand ? (
        <View style={styles.headerTitleBlock}>
          <Text style={[styles.headerTitle, screen === 'home' && styles.homeHeaderTitle]}>
            <Text>ResQ</Text><Text style={screen === 'home' ? styles.homeBrandAccent : styles.headerTitleAccent}>City</Text>
          </Text>
        </View>
      ) : <View style={styles.headerTitleBlock} />}
      <View style={[styles.headerSide, styles.headerSideRight]}>
        {screen === 'home' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Saved reports${savedCount > 0 ? `, ${savedCount}` : ''}`}
            accessibilityHint="Open your saved SOS report history"
            onPress={onReports}
            style={({ pressed }) => [styles.headerQueueButton, pressed && styles.pressed]}
          >
            <MaterialCommunityIcons name="bell-outline" size={21} color={COLORS.text} />
            {savedCount > 0 && (
              <View style={styles.headerBadge}>
                <Text style={styles.headerBadgeText}>{savedCount > 9 ? '9+' : savedCount}</Text>
              </View>
            )}
          </Pressable>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>
    </View>
  );
}

function BrandShield({ size = 42 }: { size?: number }) {
  return (
    <View
      accessible={false}
      style={[styles.brandShield, { width: size, height: size, borderRadius: size * 0.27 }]}
    >
      <MaterialCommunityIcons name="shield" size={size * 0.92} color={COLORS.red} />
      <MaterialCommunityIcons
        name="plus"
        size={size * 0.34}
        color={COLORS.text}
        style={styles.brandShieldCross}
      />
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
  operationsLoading: boolean;
  operationsError: string;
  operationsSnapshot: OperationsSnapshot;
  silentMode: boolean;
  onSos: () => void;
  onProgress: () => void;
  onReports: () => void;
  onHome: () => void;
  onToggleSilent: () => void;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const safeAreaInsets = useSafeAreaInsets();
  const sosArtworkSize = Math.max(
    0,
    Math.min(348, windowWidth - safeAreaInsets.left - safeAreaInsets.right - RC_SPACING.md * 2),
  );
  const sosActionSize = sosArtworkSize * 0.70;
  const online = statusIsOnline(isOnline);
  const pendingCount = queueRecords.filter((record) => record.status === 'PENDING').length;
  const retryCount = queueRecords.filter((record) => record.status === 'ERROR').length;
  const waitingCount = pendingCount + retryCount;
  const locationNeedsReview = isLocationNeedsReview(location);
  const locationSignalTitle = location.isDemo
    ? 'Location unavailable'
    : location.accuracyMeters === null
      ? 'GPS accuracy unavailable'
      : location.accuracyMeters > 100
        ? 'Location accuracy is limited'
        : 'Location available';
  const locationSignalDetail = location.isDemo
    ? 'Demo coordinates only. Check location before sending.'
    : location.accuracyMeters === null
      ? 'GPS accuracy is unknown. Check location before sending.'
      : location.accuracyMeters > 100
        ? `Accuracy ±${Math.round(location.accuracyMeters)} m. Check location before sending.`
        : `${locationAccuracyLabel(location)} · ±${Math.round(location.accuracyMeters)} m`;
  const queueValue =
    queueReadState === 'checking'
      ? '…'
      : queueReadState === 'unavailable'
        ? '—'
        : `${waitingCount}`;
  const queueDetail =
    queueReadState === 'checking'
      ? 'Reading local reports'
      : queueReadState === 'unavailable'
        ? 'Saved state unknown'
        : pendingCount > 0 && retryCount > 0
          ? `${pendingCount} queued · ${retryCount} need retry`
          : pendingCount > 0
            ? `${pendingCount} waiting to send`
            : retryCount > 0
              ? `${retryCount} need retry`
              : 'No reports waiting';
  return (
    <View style={styles.homeScreen}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.homeContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.sosActionWrap}>
          <View style={[styles.sosArtworkFrame, { width: sosArtworkSize, height: sosArtworkSize }]}>
            <View pointerEvents="none" accessible={false} style={styles.sosOuterRing} />
            <View pointerEvents="none" accessible={false} style={styles.sosInnerRing} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="SOS. Start an emergency report"
              accessibilityHint="Choose an emergency category"
              onPress={onSos}
              style={({ pressed }) => [
                styles.sosAction,
                { width: sosActionSize, height: sosActionSize, borderRadius: sosActionSize / 2 },
                pressed && styles.sosActionPressed,
              ]}
            >
              <MaterialCommunityIcons name="phone" size={44} color={HOME.text} />
              <Text style={styles.sosActionText}>{sosScreenCopy.sosAction}</Text>
              <Text style={styles.sosActionHint}>{sosScreenCopy.sosActionHint}</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.homeReadiness}>
          <HomeStatusPanel
            icon={locationNeedsReview ? 'map-marker-alert-outline' : 'map-marker'}
            accent={locationNeedsReview ? HOME.warning : HOME.blue}
            label="Location"
            value={locationSignalTitle}
            detail={location.isDemo
              ? 'Demo coordinates. Check before sending.'
              : formatCoordinatePair(location.latitude, location.longitude)}
            metadata={location.isDemo
              ? undefined
              : locationSignalDetail}
            warning={locationNeedsReview}
          />
          <HomeStatusPanel
            icon={isOnline === null ? 'wifi' : online ? 'signal' : 'wifi-off'}
            accent={isOnline === null ? HOME.blue : online ? HOME.success : HOME.warning}
            label="Network"
            value={isOnline === null ? 'Checking' : online ? 'Online' : 'Offline'}
            detail={isOnline === null ? 'Checking connection' : online ? 'Connection available' : 'Auto-retry on reconnect'}
            warning={isOnline === false}
          />
        </View>

        <View style={styles.homeUtilities}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Queue: ${queueValue}. ${queueDetail}`}
            accessibilityHint="Open report progress"
            onPress={onProgress}
            style={({ pressed }) => [styles.homeQueueLink, pressed && styles.pressed]}
          >
            <MaterialCommunityIcons
              name="cloud-upload-outline"
              size={19}
              color={queueReadState !== 'ready' || waitingCount > 0 ? HOME.warning : HOME.muted}
            />
            <Text style={[styles.homeQueueText, (queueReadState !== 'ready' || waitingCount > 0) && styles.homeWarningText]}>
              {queueDetail}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel="Quiet feedback"
            accessibilityHint="Toggle haptic and audible feedback cues for this device"
            accessibilityState={{ checked: silentMode }}
            aria-checked={silentMode}
            onPress={onToggleSilent}
            style={({ pressed }) => [styles.silentToggle, silentMode && styles.silentToggleActive, pressed && styles.pressed]}
          >
            <MaterialCommunityIcons
              name={silentMode ? 'volume-off' : 'volume-high'}
              size={19}
              color={silentMode ? HOME.warning : HOME.secondary}
            />
            <Text style={styles.silentToggleTitle}>Quiet {silentMode ? 'on' : 'off'}</Text>
          </Pressable>
        </View>

        {storeError ? <Text style={styles.inlineError}>{storeError}</Text> : null}
      </ScrollView>
      <BottomNav
        active="sos"
        onHome={onHome}
        onProgress={onProgress}
        onReports={onReports}
      />
    </View>
  );
}

function HomeStatusPanel({
  icon,
  accent,
  label,
  value,
  detail,
  metadata,
  warning = false,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  accent: string;
  label: string;
  value: string;
  detail: string;
  metadata?: string;
  warning?: boolean;
}) {
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${label}: ${value}. ${detail}${metadata ? `. ${metadata}` : ''}`}
      style={styles.homeStatusPanel}
    >
      <View style={styles.homePanelHeading}>
        <MaterialCommunityIcons name={icon} size={22} color={accent} />
        <Text style={styles.homePanelLabel}>{label}</Text>
      </View>
      <Text style={[styles.homePanelValue, warning && styles.homeWarningText, label === 'Network' && { color: accent }]}>{value}</Text>
      <Text style={styles.homePanelDetail}>{detail}</Text>
      {metadata ? <Text style={styles.homePanelMetadata}>{metadata}</Text> : null}
    </View>
  );
}

export function BottomNav({ active, disabled = false, onHome, onProgress, onReports }: {
  active: RootTab; disabled?: boolean; onHome: () => void; onProgress: () => void; onReports: () => void;
}) {
  const items = [
    { tab: 'sos', label: 'SOS', icon: 'home', onPress: onHome, hint: 'Return to the SOS home screen' },
    { tab: 'progress', label: 'Progress', icon: 'clock-outline', onPress: onProgress, hint: 'Open the latest saved SOS report and its current status' },
    { tab: 'reports', label: 'Reports', icon: 'file-document-outline', onPress: onReports, hint: 'Open your saved SOS reports' },
  ] as const;
  return (
    <View style={[styles.bottomNav, styles.sharedNavCanvas, styles.homeBottomNav]} accessibilityLabel="Primary navigation">
      {items.map((item) => {
        const selected = item.tab === active;
        return <Pressable key={item.tab} accessibilityRole="button" accessibilityLabel={item.label}
          accessibilityHint={item.hint} accessibilityState={{ selected, disabled }} onPress={item.onPress} disabled={disabled}
          style={({ pressed }) => [styles.bottomNavItem, selected && styles.homeNavSelected, pressed && styles.pressed, disabled && styles.disabled]}>
          <MaterialCommunityIcons name={item.icon} size={23} color={selected ? HOME.critical : HOME.secondary} />
          <Text style={[styles.bottomNavLabel, styles.homeNavInactiveLabel, selected && styles.homeNavLabel]}>{item.label}</Text>
        </Pressable>;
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
  observedReport: OperationsReport | null;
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
      <ScrollView contentContainerStyle={styles.progressEmptyContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <MobileSurface style={styles.progressEmptyPanel}>
          <View style={styles.progressEmptyIcon}>
            <MaterialCommunityIcons name={icon} size={29} color={isUnavailable ? COLORS.warning : COLORS.accentBright} />
          </View>
          <Text style={styles.progressEmptyTitle}>{title}</Text>
          <Text style={styles.progressEmptySupport}>{support}</Text>
          {isUnavailable ? (
            <MobileButton label="Check again" icon="refresh" onPress={onRefresh} tone="ordinary" />
          ) : !isChecking ? (
            <MobileButton tone="emergency" label="Start an SOS report" icon="shield-alert-outline" onPress={onStart} />
          ) : null}
        </MobileSurface>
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

function ReportStep({ step }: { step: 1 | 2 | 3 }) {
  return (
    <View style={styles.reportStep} accessibilityLabel={`Report emergency. Step ${step} of 3`}>
      <Text style={styles.reportStepLabel}>{step} of 3</Text>
      <View style={styles.reportStepTrack} accessible={false}>
        {([1, 2, 3] as const).map((item) => (
          <View key={item} style={[styles.reportStepSegment, item <= step && styles.reportStepComplete]} />
        ))}
      </View>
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
    <ScrollView contentContainerStyle={styles.reportContent} showsVerticalScrollIndicator={false}>
      <ReportStep step={1} />
      <View style={[styles.screenIntro, styles.categoryIntro]}>
        <Text style={[styles.screenTitle, styles.categoryScreenTitle]}>{sosScreenCopy.categoryTitle}</Text>
        <Text style={[styles.screenSupport, styles.categoryScreenSupport]}>{sosScreenCopy.categorySupport}</Text>
      </View>
      <View style={styles.categoryGrid}>
        {CATEGORY_OPTIONS.map((option) => {
          const category = option.key;
          const selected = selectedCategory === category;
          const displayLabel = category === 'MEDICAL'
            ? 'Medical\nEmergency'
            : category === 'FIRE'
              ? 'Fire\n& Smoke'
              : option.label;
          return (
            <Pressable
              key={category}
              accessibilityRole="button"
              accessibilityLabel={`${option.label}. ${option.description}`}
              accessibilityState={{ selected }}
              onPress={() => onSelect(category)}
              style={({ pressed }) => [styles.categoryCard, selected && styles.categoryCardSelected, pressed && styles.pressed]}
            >
              <View style={styles.categoryCardTop}>
                <MaterialCommunityIcons name={option.icon} size={34} color={option.accent} />
                {selected ? (
                  <MaterialCommunityIcons
                    name="check-circle"
                    size={21}
                    color={HOME.critical}
                    style={styles.categorySelectedIndicator}
                  />
                ) : null}
              </View>
              <Text style={styles.categoryLabel}>{displayLabel}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.reportFootnote}>Tap a category to continue. You can review before sending.</Text>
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
  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View ref={layoutRef} onLayout={updateKeyboardInset} style={[styles.flex, { paddingBottom: keyboardInset }]}>
        <ScrollView ref={scrollRef} contentContainerStyle={[styles.detailsContent, compact && styles.compactDetailsContent]} keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
          <ReportStep step={2} />
          <View style={[styles.screenIntro, styles.detailIntro]}>
            <Text accessibilityRole="header" style={[styles.detailScreenTitle, compact && styles.compactDetailsTitle]}>Confirm location{'\n'}and provide details.</Text>
            {!compact ? <Text style={[styles.screenSupport, styles.detailScreenSupport]}>{sosScreenCopy.detailsSupport}</Text> : null}
          </View>

          <View style={styles.selectedCategoryRow}>
            <MaterialCommunityIcons name={option.icon} size={22} color={option.accent} />
            <View style={styles.selectedCategoryText}>
              {!compact ? <Text style={styles.selectedCategoryLabel}>{sosScreenCopy.reviewEmergency}</Text> : null}
              <Text style={styles.selectedCategoryValue}>{option.label}</Text>
            </View>
            <MaterialCommunityIcons name="check-circle-outline" size={18} color={HOME.muted} />
          </View>

          <View style={styles.detailsFieldGroup}>
            <View style={[styles.locationCard, compact && styles.compactLocationCard]}>
              <View style={styles.locationSectionHeader}>
                <View style={styles.locationSectionIcon}>
                  <MaterialCommunityIcons
                    name={location.isDemo ? 'map-marker-alert-outline' : 'crosshairs-gps'}
                    size={18}
                    color={isLocationNeedsReview(location) ? HOME.warning : HOME.blue}
                  />
                </View>
                <View style={styles.locationHeading}>
                  <Text style={styles.fieldLabel}>Your location</Text>
                  <Text style={[styles.fieldHelp, location.isDemo && styles.locationDemoWarning]}>
                    {location.isDemo ? 'Demo location · not live GPS' : 'Current device location'}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Update location"
                  accessibilityHint="Request the current device location again"
                  onPress={onUpdateLocation}
                  style={({ pressed }) => [styles.updateLocationButton, pressed && styles.pressed]}
                >
                  <MaterialCommunityIcons name="refresh" size={17} color={HOME.secondary} />
                  <Text style={styles.updateLocationLabel}>Update</Text>
                </Pressable>
              </View>
              <LocationMapPreview location={location} compact={compact} />
              <View style={[styles.locationCoordinatePanel, compact && styles.compactCoordinates]}>
                <MaterialCommunityIcons
                  name={location.isDemo ? 'map-marker-outline' : 'crosshairs-gps'}
                  size={19}
                  color={isLocationNeedsReview(location) ? HOME.warning : HOME.blue}
                />
                <View style={styles.locationCoordinateText}>
                  <Text style={styles.locationCoordinates}>{formatCoordinatePair(location.latitude, location.longitude)}</Text>
                </View>
              </View>
              <Text style={styles.locationFootnote}>
                {location.accuracyMeters === null
                  ? 'Accuracy unknown'
                  : `${sosScreenCopy.reviewAccuracy}: ${Math.round(location.accuracyMeters)} m`}
              </Text>
            </View>
            {errors.latitude || errors.longitude ? <FieldError error={errors.latitude ?? errors.longitude!} /> : null}
            {errors.gpsAccuracyMeters ? <FieldError error={errors.gpsAccuracyMeters} /> : null}
          </View>

          <View style={styles.peopleField}>
            <View style={styles.flex}>
              <Text style={styles.fieldLabel}>{sosScreenCopy.peopleLabel}</Text>
              <Text style={styles.fieldHelp}>Include yourself.</Text>
            </View>
            <View style={styles.counterRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Decrease people count"
                accessibilityHint="Minimum is one person"
                accessibilityState={{ disabled: peopleCount <= 1 }}
                disabled={peopleCount <= 1}
                onPress={() => onPeopleChange(Math.max(1, peopleCount - 1))}
                style={({ pressed }) => [styles.detailsCounterButton, pressed && styles.pressed, peopleCount <= 1 && styles.disabled]}
              >
                <MaterialCommunityIcons name="minus" size={21} color={peopleCount <= 1 ? COLORS.subtle : COLORS.text} />
              </Pressable>
              <Text accessibilityRole="text" style={styles.counterValue}>{peopleCount}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Increase people count"
                accessibilityHint="Add one person"
                accessibilityState={{ disabled: peopleCount >= 99 }}
                disabled={peopleCount >= 99}
                onPress={() => onPeopleChange(Math.min(99, peopleCount + 1))}
                style={({ pressed }) => [styles.detailsCounterButton, pressed && styles.pressed, peopleCount >= 99 && styles.disabled]}
              >
                <MaterialCommunityIcons name="plus" size={21} color={peopleCount >= 99 ? COLORS.subtle : COLORS.text} />
              </Pressable>
            </View>
            {errors.peopleCount ? <FieldError error={errors.peopleCount} /> : null}
          </View>

          <View style={styles.detailsFieldGroup}>
            <View style={styles.labelLine}>
              <Text style={styles.fieldLabel}>{sosScreenCopy.messageLabel}</Text>
            </View>
            <View style={[styles.messageField, messageFocused && styles.messageFieldFocused]}>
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
                style={[styles.messageInput, compact && styles.compactMessageInput, Platform.OS === 'web' && webMessageInputStyle]}
                textAlignVertical="top"
              />
              <View pointerEvents="none" style={styles.messageCount}>
                <Text style={styles.characterCount}>{message.length}/250</Text>
              </View>
            </View>
            {errors.description ? <FieldError error={errors.description} /> : null}
          </View>

          {errors.emergencyType || errors.form ? <FieldError error={errors.emergencyType ?? errors.form!} /> : null}
          {announcement ? (
            <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.announcement}>
              {announcement}
            </Text>
          ) : null}
        </ScrollView>
        <View style={styles.reportFooter}>
          <MobileButton label={sosScreenCopy.continue} icon="chevron-right" onPress={() => { Keyboard.dismiss(); onContinue(); }} />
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
  const online = statusIsOnline(isOnline);
  return (
    <View style={styles.flex}>
    <ScrollView contentContainerStyle={styles.reviewContent} showsVerticalScrollIndicator={false}>
      <ReportStep step={3} />
      <View style={[styles.screenIntro, styles.detailIntro]}>
        <Text style={[styles.screenTitle, styles.reviewTitle]}>{sosScreenCopy.reviewLabel}</Text>
        <Text style={[styles.screenSupport, styles.reviewSupport]}>Check these details before the report is sent.</Text>
      </View>
      <View style={styles.reviewList}>
        <ReviewRow icon={option.icon} label={sosScreenCopy.reviewEmergency} value={option.label} />
        <ReviewRow icon="account-group-outline" label={sosScreenCopy.peopleLabel} value={`${peopleCount}`} />
        <ReviewRow
          icon={location.isDemo ? 'map-marker-alert-outline' : 'crosshairs-gps'}
          label={sosScreenCopy.reviewLocation}
          value={`${location.isDemo ? 'Demo coordinates' : 'Device location'} · ${formatCoordinatePair(location.latitude, location.longitude)}`}
        />
        <ReviewRow icon="crosshairs-gps" label={sosScreenCopy.reviewAccuracy}
          value={location.accuracyMeters === null ? 'Accuracy unavailable' : `${Math.round(location.accuracyMeters)} m`} />
        <ReviewRow
          icon={isOnline === null ? 'wifi' : online ? 'wifi' : 'wifi-off'}
          label="Network"
          value={isOnline === null ? 'Checking connection' : online ? 'Online · sends now' : 'Offline · saved and queued'}
        />
        {message.trim().length > 0 ? <ReviewRow icon="message-text-outline" label={sosScreenCopy.messageLabel} value={message.trim()} /> : null}
      </View>
      <Text style={styles.reportFootnote}>{sosScreenCopy.homeSupport}{location.isDemo ? ' Check the demo location before sending.' : ''}</Text>
    </ScrollView>
      <View style={[styles.reportFooter, styles.reviewActions]}>
        <MobileButton label="Edit report" icon="pencil-outline" onPress={onEdit} loading={isSubmitting} tone="quiet" />
        <MobileButton label={sosScreenCopy.send} icon="send-outline" onPress={onSend} loading={isSubmitting} tone="emergency" />
      </View>
    </View>
  );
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
  const isOfflineQueued = isQueued && isOnline === false;
  const presentation = getTransmissionPresentation(record?.status ?? null, isOnline, isSubmitting, observedStatus);
  const stateColor = presentation.tone === 'danger'
    ? COLORS.dangerBright
    : presentation.tone === 'success'
      ? COLORS.success
      : COLORS.accentBright;
  const signalLabel = isOnline === null ? 'Checking' : online ? 'Online' : 'Offline';
  const signalColor = isOnline === null ? COLORS.accentBright : online ? COLORS.success : COLORS.warning;
  const signalValueColor = isOnline === null ? COLORS.textMuted : COLORS.text;

  return (
    <ScrollView contentContainerStyle={styles.transmissionContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <TransmissionRings label={presentation.stateLabel} active={isSubmitting} tone={isError ? 'danger' : record?.status === 'SENT' ? 'success' : isOnline === false ? 'warning' : 'accent'} />
      <View style={styles.transmissionStateBlock}>
        <Text style={styles.transmissionStateLabel}>{isOfflineQueued ? 'Report saved offline' : presentation.title}</Text>
        <StatusTag label={presentation.stateLabel} color={isOfflineQueued ? COLORS.warning : stateColor} />
        <Text style={styles.transmissionStateSupport}>{presentation.stateSupport}</Text>
      </View>

      <MobileSurface style={styles.transmissionPanel}>
        <TransmissionRow
          icon={record ? 'check-circle' : isSubmitting ? 'progress-clock' : 'cloud-upload-outline'}
          label="Report"
          value={presentation.savedValue}
          iconColor={record ? COLORS.accentBright : COLORS.textMuted}
          valueColor={record ? COLORS.text : COLORS.textMuted}
        />
        <TransmissionRow
          icon={isOnline === null ? 'wifi' : online ? 'wifi' : 'wifi-off'}
          label="Connection"
          value={signalLabel}
          iconColor={signalColor}
          valueColor={signalValueColor}
        />
        <TransmissionRow
          icon={isError ? 'gesture-tap-button' : 'refresh'}
          label="Retry"
          value={presentation.retryValue}
          iconColor={isError ? COLORS.warning : COLORS.accentBright}
          valueColor={isError ? COLORS.warning : COLORS.text}
        />
        {record && record.retryCount > 0 ? (
          <Text style={styles.transmissionAttempts}>Previous retries: {record.retryCount}</Text>
        ) : null}
      </MobileSurface>

      {isOfflineQueued ? (
        <MobileButton tone="quiet" label="Retry now" icon="refresh" onPress={onRetry} disabled={isSubmitting || !online} />
      ) : isQueued || isError ? (
        <MobileButton label={isError ? sosScreenCopy.tryAgain : 'Retry now'} icon="refresh" onPress={onRetry} loading={isSubmitting} disabled={!online} tone="ordinary" />
      ) : null}
      {record?.status === 'SENT' && (record.serverId !== undefined || record.serverReference) && onViewStatus ? (
        <MobileButton tone="quiet"
          label="View report status"
          icon="timeline-clock-outline"
          onPress={onViewStatus}
          disabled={isSubmitting}
        />
      ) : null}
      <View style={styles.transmissionUtilityActions}>
        <MobileButton tone="quiet" label={sosScreenCopy.newReport} icon="plus" onPress={onNew} disabled={isSubmitting} />
        <MobileButton tone="link" label={sosScreenCopy.returnHome} onPress={onHome} disabled={isSubmitting} />
      </View>
    </ScrollView>
  );
}

function TransmissionRings({ label, tone, active }: { label: string; tone: 'accent' | 'warning' | 'danger' | 'success'; active: boolean }) {
  const [pulseValue] = React.useState(() => new Animated.Value(0));
  const [reduceMotion, setReduceMotion] = React.useState<boolean | null>(null);
  const [appIsActive, setAppIsActive] = React.useState(AppState.currentState === 'active');
  const { height } = useWindowDimensions();
  const ringsSize = height < 800 ? 148 : 190;
  const tint = tone === 'warning' ? COLORS.warning : tone === 'danger' ? COLORS.dangerBright : tone === 'success' ? COLORS.success : COLORS.accentBright;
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

  const pulseOpacity = pulseValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0.12, 0.24],
  });
  const pulseScale = pulseValue.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.04],
  });

  return (
    <View style={[styles.transmissionRings, { width: ringsSize, height: ringsSize }]} accessible accessibilityRole="image" accessibilityLabel={`Transmission status: ${label}`}>
      {[1, 0.77, 0.54].map((scale) => <View key={scale} pointerEvents="none" style={[styles.cloudOrbit, { width: ringsSize * scale, height: ringsSize * scale, borderRadius: ringsSize, opacity: scale === 1 ? 0.35 : 0.65 }]} />)}
      <Animated.View pointerEvents="none" style={[styles.cloudPulse, { borderColor: tint, opacity: pulseOpacity, transform: [{ scale: pulseScale }] }]} />
      <Feather name="cloud" size={62} color={HOME.secondary} />
      <View style={[styles.cloudBadge, { backgroundColor: tint }]}>
        <Feather name={tone === 'success' ? 'check' : tone === 'warning' || tone === 'danger' ? 'alert-circle' : 'arrow-up'} size={23} color={HOME.canvas} />
      </View>
    </View>
  );
}

function TransmissionRow({
  icon,
  label,
  value,
  iconColor,
  valueColor = COLORS.muted,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  value: string;
  iconColor: string;
  valueColor?: string;
}) {
  return (
    <View style={styles.transmissionRow}>
      <MaterialCommunityIcons name={icon} size={19} color={iconColor} />
      <Text style={styles.transmissionRowLabel}>{label}</Text>
      <Text style={[styles.transmissionRowValue, { color: valueColor }]}>{value}</Text>
    </View>
  );
}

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
  observedReport: OperationsReport | null;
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
      <View style={styles.resultLoading}>
        <MaterialCommunityIcons name="alert-circle-outline" size={54} color={COLORS.red} />
        <Text style={styles.resultTitle}>{sosScreenCopy.errorTitle}</Text>
        <Text style={styles.resultSupport}>{storeError || 'The report could not be saved. Please try again.'}</Text>
        <MobileButton label={sosScreenCopy.tryAgain} icon="refresh" onPress={onRetry} tone="ordinary" />
      </View>
    );
  }

  if (record.status !== 'SENT') {
    return <TransmissionScreen record={record} isOnline={isOnline} isSubmitting={isSubmitting} onRetry={onRetry} onNew={onNew} onHome={onHome} />;
  }

  const option = categoryOptionForKey(categoryKeyForApiType(record.payload.emergencyType));
  const confirmedReport = observedStatusForRecord(record, observedReport) === null ? null : observedReport;
  const progress = getReportProgress(record, confirmedReport?.status);
  const isVerified = progress === 'VERIFIED';
  const reportReference = record.serverReference ?? confirmedReport?.reference ?? 'Awaiting server reference';
  const coordinateText = `${formatCoordinate(record.payload.latitude)}, ${formatCoordinate(record.payload.longitude)} · ${record.payload.gpsAccuracyMeters === undefined ? 'Accuracy unavailable' : `±${Math.round(record.payload.gpsAccuracyMeters)} m`}`;
  return (
    <ScrollView contentContainerStyle={styles.resultContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <MobileSurface style={styles.resultStatusBanner}>
        <MaterialCommunityIcons name={option.icon} size={30} color={option.accent} />
        <View style={styles.resultStatusContent}>
          <Text style={styles.reportIdentityTitle}>{option.label}</Text>
          <Text selectable style={styles.referenceValue}>{reportReference}</Text>
          <StatusTag label={isVerified ? 'VERIFIED' : progress} color={isVerified ? COLORS.success : COLORS.accentBright} />
          <Text style={styles.resultStatusSummary}>
            {reportStatusSummary(progress, statusReadState, record.serverId !== undefined || Boolean(record.serverReference))}
          </Text>
        </View>
      </MobileSurface>
      <View style={styles.statusTimelinePanel}>
        <View style={styles.statusTimeline}>
          <StatusStep
            done={progress === 'RECEIVED' || isVerified}
            active={progress === 'SUBMITTED'}
            connectorDone={progress === 'RECEIVED' || isVerified}
            icon={progress === 'RECEIVED' || isVerified ? 'check-circle-outline' : 'radio-tower'}
            label="Received"
            detail={
              confirmedReport?.receivedAt
                ? formatTimestamp(confirmedReport.receivedAt)
                : progress === 'RECEIVED' || isVerified
                  ? 'Received by operations · time unavailable'
                  : 'Awaiting operations readback'
            }
          />
          <StatusStep
            done={isVerified}
            active={progress === 'RECEIVED'}
            connectorDone={isVerified}
            icon={isVerified ? 'check-decagram-outline' : 'shield-check-outline'}
            label="Verified"
            detail={isVerified ? 'Acknowledged by command center' : 'Awaiting command center review'}
          />
          <StatusStep future icon="account-multiple-outline" label="Dispatched" detail="Awaiting unit assignment" />
          <StatusStep future icon="map-marker-path" label="En Route" detail="Awaiting dispatch" />
          <StatusStep future icon="map-marker-check-outline" label="On Scene" detail="Awaiting unit arrival" />
          <StatusStep future last icon="check-circle-outline" label="Resolved" detail="Awaiting incident closure" />
        </View>
      </View>
      {confirmedReport && statusCheckedAt ? <Text style={styles.referenceMeta}>Last successful check {formatTimestamp(statusCheckedAt)}</Text> : null}
      <MobileSurface style={styles.resultSummary}>
        <View style={styles.resultSummaryHeader}>
          <Text style={styles.detailLabel}>Report details</Text>
        </View>
        <View style={styles.resultSummaryGrid}>
          <ResultDetail icon={option.icon} label="Emergency" value={option.label} />
          <ResultDetail icon="account-group-outline" label="People" value={`${record.payload.peopleCount}`} />
          <ResultDetail icon={record.payload.gpsAccuracyMeters === undefined ? 'map-marker-alert-outline' : 'crosshairs-gps'} label="Location" value={coordinateText} />
          <ResultDetail icon="clock-outline" label="Reported" value={formatTimestamp(record.payload.reportedAt)} />
        </View>
        {record.payload.description ? (
          <View style={styles.resultMessage}>
            <Text style={styles.resultMessageLabel}>Message</Text>
            <Text style={styles.resultMessageValue}>{record.payload.description}</Text>
          </View>
        ) : null}
      </MobileSurface>
      <View style={styles.dispatchNote}>
        <MaterialCommunityIcons name="information-outline" size={18} color={COLORS.cyan} />
        <Text style={styles.dispatchNoteText}>Only confirmed command center updates appear here. Dispatch stages remain awaiting.</Text>
      </View>
      <MobileButton tone="quiet" label={sosScreenCopy.newReport} icon="plus" onPress={onNew} disabled={isSubmitting} />
      <MobileButton tone="link" label={sosScreenCopy.returnHome} onPress={onHome} disabled={isSubmitting} />
    </ScrollView>
  );
}

function StatusStep({
  done,
  active = false,
  future = false,
  connectorDone = false,
  last = false,
  icon,
  label,
  detail,
}: {
  done?: boolean;
  active?: boolean;
  future?: boolean;
  connectorDone?: boolean;
  last?: boolean;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  detail: string;
}) {
  return (
    <View style={styles.statusStep}>
      <View style={styles.statusStepRail}>
        <View style={[styles.statusStepMarker, done && styles.statusStepMarkerDone, active && styles.statusStepMarkerActive, future && styles.statusStepMarkerFuture]}>
          <MaterialCommunityIcons name={done ? 'check' : icon} size={16} color={done ? COLORS.text : active ? COLORS.accentBright : COLORS.subtle} />
        </View>
        {!last ? <View style={[styles.statusStepConnector, connectorDone && styles.statusStepConnectorDone, future && styles.statusStepConnectorFuture]} /> : null}
      </View>
      <View style={styles.statusStepText}>
        <View style={styles.statusStepHeading}>
          <Text style={[styles.statusStepLabel, future && styles.statusStepLabelFuture]}>{label}</Text>
          {future ? <Text style={styles.statusStepAwaiting}>AWAITING</Text> : null}
        </View>
        <Text style={[styles.statusStepDetail, future && styles.statusStepDetailFuture]}>{detail}</Text>
      </View>
    </View>
  );
}

function ResultDetail({
  icon,
  label,
  value,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.resultDetail}>
      <MaterialCommunityIcons name={icon} size={18} color={COLORS.cyan} />
      <Text style={styles.resultDetailLabel}>{label}</Text>
      <Text style={styles.resultDetailValue}>{value}</Text>
    </View>
  );
}

export function ReportsScreen({
  records,
  queueReadState,
  storeError,
  isOnline,
  onRefresh,
  isSubmitting,
  onRetryAll,
  onRetry,
  onOpen,
  onHome,
}: {
  records: QueueRecord[];
  queueReadState: QueueReadState;
  storeError: string;
  isOnline: boolean | null;
  onRefresh: () => void;
  isSubmitting: boolean;
  onRetryAll: () => void;
  onRetry: (record: QueueRecord) => void;
  onOpen: (record: QueueRecord) => void;
  onHome: () => void;
}) {
  const retryableCount = records.filter((record) => record.status !== 'SENT').length;

  return (
    <ScrollView contentContainerStyle={[styles.scrollContent, styles.reportsContent]} showsVerticalScrollIndicator={false}>
      <View style={styles.reportsIntro}>
        <Text style={styles.reportsTitle}>Saved reports</Text>
        <Text style={styles.reportsSupport}>Reports saved on this device.</Text>
      </View>
      {isOnline !== true ? <Text style={styles.reportFootnote} accessibilityLiveRegion="polite">
        {isOnline === false ? 'Offline. Pending reports retry on reconnection. Manual retry is available once online.' : 'Checking connection. Retry is available once online.'}
      </Text> : null}
      {queueReadState !== 'ready' ? <MobileSurface style={styles.reportsNotice} accessibilityLiveRegion="polite">
        {queueReadState === 'checking' ? <ActivityIndicator color={HOME.blue} /> : <MaterialCommunityIcons name="database-alert-outline" size={28} color={HOME.warning} />}
        <Text style={styles.emptyTitle}>{queueReadState === 'checking' ? 'Checking saved reports' : 'Saved reports unavailable'}</Text>
        <Text style={styles.emptySupport}>{queueReadState === 'checking' ? 'Reading reports stored on this device.' : storeError || 'Could not read the local report history. Your existing reports have not been removed.'}</Text>
        {queueReadState === 'unavailable' ? <MobileButton label="Check again" icon="refresh" onPress={onRefresh} disabled={isSubmitting} /> : null}
      </MobileSurface> : null}
      {records.length === 0 && queueReadState === 'ready' ? (
        <View style={styles.emptyState}>
          <MaterialCommunityIcons name="file-document-outline" size={40} color={COLORS.accentBright} />
          <Text style={styles.emptyTitle}>No saved reports</Text>
          <Text style={styles.emptySupport}>Reports will appear here after you start an SOS.</Text>
        </View>
      ) : (
        <>
          <View style={styles.pendingList}>
            {records.map((record) => (
              <QueueRow
                key={record.clientReportId}
                record={record}
                onOpen={() => onOpen(record)}
                onRetry={() => onRetry(record)}
                disabled={isSubmitting}
                retryDisabled={isSubmitting || isOnline !== true}
              />
            ))}
          </View>
          {retryableCount <= 1 ? null : (
            <MobileButton label={sosScreenCopy.retryAll} icon="refresh" onPress={onRetryAll} loading={isSubmitting} disabled={isOnline !== true} tone="ordinary" />
          )}
        </>
      )}
      <View style={styles.reportsHomeAction}>
        <MobileButton tone="link" label={sosScreenCopy.returnHome} onPress={onHome} disabled={isSubmitting} />
      </View>
    </ScrollView>
  );
}

function QueueRow({
  record,
  onOpen,
  onRetry,
  disabled,
  retryDisabled,
}: {
  record: QueueRecord;
  onOpen: () => void;
  onRetry: () => void;
  disabled: boolean;
  retryDisabled: boolean;
}) {
  const copy = STATUS_COPY[record.status];
  const category = categoryOptionForKey(categoryKeyForApiType(record.payload.emergencyType));
  return (
    <MobileSurface style={styles.queueRow}>
      <View style={styles.queueRowMain}>
        <MaterialCommunityIcons style={styles.queueRowIcon} name={category.icon} size={22} color={category.accent} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${category.label}, status: ${copy.title}, ${formatTimestamp(record.createdAt)}`}
          accessibilityHint={record.status === 'SENT' ? 'Open incident status' : 'Open saved report details'}
          disabled={disabled}
          accessibilityState={{ disabled }}
          onPress={onOpen}
          style={({ pressed }) => [styles.queueRowBody, pressed && styles.pressed]}
        >
          <View style={styles.queueRowHeading}>
            <Text style={styles.queueRowTitle}>{category.label}</Text>
            <StatusTag label={record.status === 'PENDING' ? 'Waiting to send' : record.status === 'ERROR' ? 'Needs attention' : 'Sent'} color={copy.color} />
          </View>
          <Text style={styles.queueRowMeta}>
            {formatTimestamp(record.createdAt)}
          </Text>
          {record.status === 'SENT' && record.serverReference ? (
            <Text style={styles.queueRowReference}>{record.serverReference}</Text>
          ) : null}
          <Text style={styles.queueRowSupport}>{copy.support}</Text>
        </Pressable>
        {record.status === 'SENT' ? (
          <MaterialCommunityIcons name="chevron-right" size={22} color={COLORS.subtle} />
        ) : null}
      </View>
      {record.status !== 'SENT' ? (
        <View style={styles.queueRowActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${sosScreenCopy.tryAgain}: ${copy.title}`}
            accessibilityHint="Try sending this saved report again"
            onPress={onRetry}
            disabled={retryDisabled}
            accessibilityState={{ disabled: retryDisabled }}
            style={({ pressed }) => [styles.smallRetry, pressed && styles.pressed, retryDisabled && styles.disabled]}
          >
            <MaterialCommunityIcons name="refresh" size={18} color={retryDisabled ? COLORS.subtle : COLORS.accentBright} />
            <Text style={[styles.smallRetryLabel, retryDisabled && styles.smallRetryLabelDisabled]}>Retry</Text>
          </Pressable>
        </View>
      ) : null}
    </MobileSurface>
  );
}

function ReviewRow({ icon, label, value }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; value: string }) {
  return (
    <View style={styles.reviewRow}>
      <MaterialCommunityIcons name={icon} size={20} color={HOME.secondary} style={styles.reviewRowIcon} />
      <View style={styles.reviewRowText}>
        <Text style={styles.reviewRowLabel}>{label}</Text>
        <Text style={styles.reviewRowValue}>{value}</Text>
      </View>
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
  variant = 'default',
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  hint?: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'default' | 'quiet';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, variant === 'quiet' && styles.iconButtonQuiet, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <MaterialCommunityIcons name={icon} size={22} color={disabled ? COLORS.subtle : COLORS.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cloudOrbit: { position: 'absolute', borderWidth: 1, borderColor: '#24445E' },
  cloudPulse: { position: 'absolute', width: 98, height: 98, borderRadius: 49, borderWidth: 1 },
  cloudBadge: { position: 'absolute', left: '56%', top: '54%', width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: HOME.canvas },
  reportIdentityTitle: { color: HOME.text, fontSize: 18, lineHeight: 24, fontWeight: '600' },
  reportsNotice: { padding: 16, alignItems: 'center', gap: 12 },
  sharedHeaderCanvas: { backgroundColor: HOME.canvas, borderBottomColor: HOME.edge },
  sharedNavCanvas: { backgroundColor: HOME.canvas, borderColor: HOME.edge },
  reportContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 22,
  },
  reportStep: { flexDirection: 'row', alignItems: 'center', gap: 18, minHeight: 24 },
  reportStepLabel: { color: HOME.secondary, fontSize: 12, lineHeight: 18 },
  reportStepTrack: { flex: 1, flexDirection: 'row', gap: 5 },
  reportStepSegment: { flex: 1, height: 3, borderRadius: 2, backgroundColor: HOME.edge },
  reportStepComplete: { backgroundColor: '#2872B8' },
  reportFootnote: { color: HOME.secondary, fontSize: 12, lineHeight: 19 },
  reportFooter: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16, backgroundColor: HOME.canvas },

  reviewActions: { gap: 10, paddingTop: 10 },
  peopleField: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  messageFieldFocused: { borderColor: HOME.blue },
  compactDetailsContent: { gap: 10, paddingTop: 8, paddingBottom: 8 },
  compactDetailsTitle: { fontSize: 22, lineHeight: 27 },
  compactLocationCard: { padding: 10, gap: 4 },
  compactCoordinates: { minHeight: 32 },
  compactMessageInput: { minHeight: 72 },
  reviewContent: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, gap: 12 },
  homeCanvas: {
    backgroundColor: HOME.canvas,
    borderColor: HOME.edge,
  },
  homeBrandAccent: {
    color: HOME.text,
  },
  sosOuterRing: {
    position: 'absolute',
    width: '98%',
    height: '98%',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(226, 56, 66, 0.07)',
  },
  sosInnerRing: {
    position: 'absolute',
    width: '86%',
    height: '86%',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(226, 56, 66, 0.34)',
  },
  homeReadiness: {
    flexDirection: 'row',
    gap: RC_SPACING.xs,
  },
  homeStatusPanel: {
    flex: 1,
    minWidth: 0,
    padding: RC_SPACING.sm,
    gap: 4,
    borderRadius: RC_RADII.medium,
    borderWidth: 1,
    borderColor: HOME.edge,
    backgroundColor: HOME.surface,
  },
  homePanelHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 4,
  },
  homePanelLabel: {
    flexShrink: 1,
    color: HOME.text,
    ...RC_TYPOGRAPHY.bodySmall,
    fontWeight: '500',
  },
  homePanelValue: {
    color: HOME.text,
    ...RC_TYPOGRAPHY.metadata,
    fontWeight: '500',
  },
  homePanelDetail: {
    color: HOME.secondary,
    ...RC_TYPOGRAPHY.caption,
    fontVariant: ['tabular-nums'],
  },
  homePanelMetadata: {
    color: HOME.secondary,
    ...RC_TYPOGRAPHY.caption,
  },
  homeWarningText: {
    color: HOME.warning,
  },
  homeUtilities: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: RC_SPACING.xs,
  },
  homeQueueLink: {
    flex: 1,
    minWidth: 0,
    minHeight: RC_TOUCH.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  homeQueueText: {
    flexShrink: 1,
    color: HOME.secondary,
    ...RC_TYPOGRAPHY.caption,
  },
  homeBottomNav: {
    marginTop: 0,
    minHeight: 66,
    backgroundColor: HOME.canvas,
    borderColor: HOME.edge,
  },
  homeNavSelected: {
    backgroundColor: 'transparent',
  },
  homeNavLabel: {
    color: HOME.critical,
  },
  homeNavInactiveLabel: {
    color: HOME.secondary,
  },
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.canvas,
  },
  accessibilityAnnouncement: {
    position: 'absolute',
    left: -10000,
    top: -10000,
    width: 1,
    height: 1,
    opacity: 0,
  },
  appFrame: {
    flex: 1,
    backgroundColor: COLORS.canvas,
  },
  desktopFrame: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: RC_SPACING.xl,
  },
  surface: {
    flex: 1,
    width: '100%',
    backgroundColor: COLORS.canvas,
  },
  desktopSurface: {
    maxWidth: 390,
    maxHeight: 844,
    borderRadius: RC_RADII.xlarge,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  flex: {
    flex: 1,
  },
  screenWithNav: {
    flex: 1,
  },
  header: {
    minHeight: 64,
    paddingHorizontal: RC_SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
    backgroundColor: COLORS.canvas,
  },
  headerCompact: {
    minHeight: 56,
    borderBottomWidth: 0,
  },
  headerHome: {
    borderBottomWidth: 0,
    paddingHorizontal: RC_SPACING.lg,
    backgroundColor: HOME.canvas,
  },
  headerSide: {
    width: 52,
    minHeight: 48,
    justifyContent: 'center',
  },
  headerSideHome: {
    width: 40,
  },
  headerSideRight: {
    alignItems: 'flex-end',
  },
  headerTitleBlock: {
    flex: 1,
    alignItems: 'flex-start',
  },
  headerTitleBlockCentered: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerScreenTitle: {
    width: '100%',
    color: COLORS.text,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '500',
    textAlign: 'center',
  },
  headerTitle: {
    color: COLORS.text,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  homeHeaderTitle: {
    color: HOME.text,
    fontSize: 27,
    lineHeight: 34,
    letterSpacing: -0.5,
    fontWeight: '600',
  },
  headerTitleAccent: {
    color: HOME.text,
  },
  headerSubtitle: {
    color: COLORS.subtle,
    ...RC_TYPOGRAPHY.caption,
    letterSpacing: 0.2,
  },
  brandShield: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  brandShieldCross: {
    position: 'absolute',
  },
  headerQueueButton: {
    width: RC_TOUCH.min,
    height: RC_TOUCH.min,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderRadius: 24,
  },
  headerBadge: {
    position: 'absolute',
    top: 4,
    right: 0,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    backgroundColor: COLORS.red,
  },
  headerBadgeText: {
    color: COLORS.text,
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '800',
  },
  headerSpacer: {
    width: 48,
    height: 48,
  },
  iconButton: {
    width: RC_TOUCH.min,
    height: RC_TOUCH.min,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: COLORS.raised,
  },
  iconButtonQuiet: {
    backgroundColor: 'transparent',
  },
  homeScreen: {
    flex: 1,
  },
  homeContent: {
    flexGrow: 1,
    paddingHorizontal: RC_SPACING.lg,
    paddingBottom: RC_SPACING.xs,
    gap: RC_SPACING.xs,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: RC_SPACING.lg,
    paddingTop: RC_SPACING.md,
    paddingBottom: RC_SPACING.xl,
    gap: RC_SPACING.md,
  },
  detailsContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
    gap: 14,
  },
  reportsContent: {
    paddingTop: RC_SPACING.md,
    paddingBottom: RC_SPACING.md,
    gap: RC_SPACING.sm,
  },
  screenIntro: {
    alignItems: 'center',
    gap: 9,
  },
  reportsIntro: {
    alignItems: 'flex-start',
    gap: RC_SPACING.xxs,
    paddingHorizontal: RC_SPACING.xs,
  },
  reportsTitle: {
    color: COLORS.text,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '500',
    letterSpacing: -0.3,
    textAlign: 'left',
  },
  reportsSupport: {
    color: COLORS.muted,
    ...RC_TYPOGRAPHY.metadata,
    textAlign: 'left',
  },
  categoryIntro: {
    alignItems: 'flex-start',
    gap: 8,
  },
  detailIntro: {
    alignItems: 'flex-start',
    gap: 8,
  },
  screenTitle: {
    color: COLORS.text,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '600',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  screenSupport: {
    color: COLORS.muted,
    maxWidth: 320,
    ...RC_TYPOGRAPHY.bodySmall,
    textAlign: 'center',
  },
  reviewTitle: {
    color: HOME.text,
    fontSize: 25,
    lineHeight: 31,
    fontWeight: '600',
    textAlign: 'left',
  },
  reviewSupport: {
    color: HOME.secondary,
    fontSize: 14,
    lineHeight: 21,
    maxWidth: 300,
    textAlign: 'left',
  },
  categoryScreenTitle: {
    color: HOME.text,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '600',
    textAlign: 'left',
    letterSpacing: -0.3,
  },
  categoryScreenSupport: {
    color: HOME.secondary,
    fontSize: 14,
    lineHeight: 21,
    maxWidth: 300,
    textAlign: 'left',
  },
  detailScreenTitle: {
    color: HOME.text,
    fontSize: 24,
    lineHeight: 29,
    fontWeight: '600',
    textAlign: 'left',
    letterSpacing: -0.3,
  },
  detailScreenSupport: {
    color: HOME.secondary,
    maxWidth: 300,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'left',
  },
  statusStack: {
    paddingVertical: 5,
    paddingHorizontal: 8,
    flexDirection: 'row',
    gap: 8,
    borderRadius: RC_RADII.small,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.line,
  },
  infoRow: {
    flex: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoRowCompact: {
    minHeight: 52,
  },
  infoText: {
    flex: 1,
    gap: 2,
  },
  infoLabel: {
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  infoDetail: {
    color: COLORS.subtle,
    fontSize: 10,
    lineHeight: 14,
  },
  sosActionWrap: {
    flexGrow: 1,
    minHeight: 390,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingTop: RC_SPACING.xl,
    paddingBottom: 72,
  },
  sosArtworkFrame: {
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  sosAction: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: HOME.sosSurface,
    borderWidth: 1,
    borderColor: HOME.red,
    boxShadow: 'inset 0px -6px 14px rgba(72, 4, 14, 0.34)',
  },
  sosActionPressed: {
    backgroundColor: '#AC1C2B',
    transform: [{ scale: 0.98 }],
  },
  sosActionText: {
    color: HOME.text,
    fontSize: 48,
    lineHeight: 58,
    fontWeight: '600',
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  sosActionHint: {
    color: HOME.text,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '500',
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  silentToggle: {
    minHeight: RC_TOUCH.min,
    paddingHorizontal: RC_SPACING.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: RC_RADII.small,
  },
  silentToggleActive: {
    backgroundColor: HOME.raised,
  },
  silentToggleTitle: {
    color: HOME.secondary,
    ...RC_TYPOGRAPHY.caption,
    fontWeight: '500',
  },
  pendingLink: {
    minHeight: 68,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.raised,
  },
  pendingLinkText: {
    flex: 1,
    gap: 2,
  },
  pendingLinkTitle: {
    color: COLORS.text,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
  },
  pendingLinkDetail: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  inlineError: {
    color: COLORS.dangerBright,
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 19,
  },
  bottomNav: {
    minHeight: 60,
    marginTop: 2,
    paddingHorizontal: 4,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.canvasElevated,
  },
  bottomNavItem: {
    flex: 1,
    minWidth: 0,
    minHeight: RC_TOUCH.min,
    paddingHorizontal: RC_SPACING.xxs,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderRadius: 10,
  },

  bottomNavLabel: {
    color: COLORS.subtle,
    ...RC_TYPOGRAPHY.caption,
    fontWeight: '500',
  },

  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  categoryCard: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 108,
    padding: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: HOME.edge,
    backgroundColor: 'rgba(11, 14, 19, 0.88)',
  },
  categoryCardTop: {
    width: '100%',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
  },
  categorySelectedIndicator: {
    position: 'absolute',
    top: 0,
    right: 0,
  },
  categoryCardSelected: {
    borderColor: HOME.critical,
    backgroundColor: '#161117',
  },
  categoryLabel: {
    color: HOME.text,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '500',
    textAlign: 'center',
  },
  selectedCategoryRow: {
    minHeight: RC_TOUCH.min,
    paddingHorizontal: RC_SPACING.sm,
    paddingVertical: RC_SPACING.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: RC_SPACING.xs,
    borderRadius: RC_RADII.small,
    borderWidth: 1,
    borderColor: HOME.edge,
    backgroundColor: HOME.surface,
  },
  selectedCategoryText: {
    flex: 1,
    gap: 2,
  },
  selectedCategoryLabel: {
    color: HOME.secondary,
    ...RC_TYPOGRAPHY.caption,
    fontWeight: '400',
  },
  selectedCategoryValue: {
    color: HOME.text,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  locationHeading: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  locationSectionHeader: {
    minHeight: RC_TOUCH.min,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: RC_SPACING.xs,
  },
  locationSectionIcon: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationDemoWarning: {
    color: COLORS.warning,
  },
  locationCard: {
    padding: RC_SPACING.sm,
    gap: RC_SPACING.xs,
    borderRadius: RC_RADII.small,
    borderWidth: 1,
    borderColor: HOME.edge,
    backgroundColor: HOME.surface,
  },
  locationCoordinatePanel: {
    minHeight: RC_TOUCH.min,
    paddingVertical: RC_SPACING.xxs,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: RC_SPACING.xs,
  },
  locationCoordinateText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  locationFootnote: {
    color: HOME.secondary,
    ...RC_TYPOGRAPHY.caption,
    flexShrink: 1,
  },
  updateLocationButton: {
    minHeight: RC_TOUCH.min,
    paddingHorizontal: RC_SPACING.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: RC_SPACING.xxs,
    borderRadius: RC_RADII.small,
    borderWidth: 1,
    borderColor: HOME.edge,
    backgroundColor: HOME.surface,
  },
  updateLocationLabel: {
    color: HOME.secondary,
    ...RC_TYPOGRAPHY.caption,
    fontWeight: '500',
  },
  detailsFieldGroup: {
    gap: RC_SPACING.xs,
  },
  fieldGroup: {
    gap: RC_SPACING.xs,
  },
  fieldLabel: {
    color: HOME.text,
    ...RC_TYPOGRAPHY.bodySmall,
    fontWeight: '500',
  },
  fieldHelp: {
    color: HOME.muted,
    ...RC_TYPOGRAPHY.metadata,
    flexShrink: 1,
  },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: HOME.edge,
    backgroundColor: HOME.surface,
  },
  detailsCounterButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
  },
  counterValue: {
    minWidth: 26,
    textAlign: 'center',
    color: HOME.text,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  locationPanel: {
    minHeight: RC_TOUCH.min,
    paddingHorizontal: RC_SPACING.sm,
    paddingVertical: RC_SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: RC_SPACING.sm,
    borderRadius: RC_RADII.medium,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.raised,
  },
  locationPanelDemo: {
    borderColor: COLORS.warning,
    backgroundColor: COLORS.amberWash,
  },
  locationPanelText: {
    flex: 1,
    gap: 3,
  },
  locationCoordinates: {
    color: HOME.text,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  labelLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: RC_SPACING.xs,
  },
  characterCount: {
    color: HOME.muted,
    ...RC_TYPOGRAPHY.caption,
  },
  messageField: {
    position: 'relative',
    borderRadius: RC_RADII.small,
    borderWidth: 1,
    borderColor: HOME.edge,
    backgroundColor: HOME.surface,
  },
  messageCount: {
    alignItems: 'flex-end',
    paddingHorizontal: RC_SPACING.sm,
    paddingBottom: RC_SPACING.xs,
  },
  messageInput: {
    minHeight: 96,
    padding: RC_SPACING.sm,
    color: HOME.text,
    fontSize: 14,
    lineHeight: 20,
    borderRadius: RC_RADII.small,
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  fieldError: {
    color: COLORS.dangerBright,
    ...RC_TYPOGRAPHY.metadata,
  },
  announcement: {
    color: COLORS.dangerBright,
    ...RC_TYPOGRAPHY.bodySmall,
    fontWeight: '600',
  },
  reviewList: {
    gap: 0,
  },
  reviewRow: {
    minHeight: 56,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: HOME.edge,
  },
  reviewRowIcon: {
    flexShrink: 0,
  },
  reviewRowText: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  reviewRowLabel: {
    color: HOME.secondary,
    fontSize: 12,
    lineHeight: 17,
  },
  reviewRowValue: {
    color: HOME.text,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
  },

  transmissionContent: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 20, gap: 12 },

  transmissionRings: {
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },

  transmissionStateBlock: { alignItems: 'center', gap: 8 },
  transmissionStateLabel: { color: HOME.text, fontSize: 24, lineHeight: 30, fontWeight: '600', textAlign: 'center' },
  transmissionStateSupport: { color: HOME.secondary, textAlign: 'center', width: '100%', maxWidth: 300, fontSize: 14, lineHeight: 21 },
  transmissionPanel: { padding: 12, gap: 0 },
  transmissionRow: {
    minHeight: 40,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: RC_SPACING.xs,
  },
  transmissionRowLabel: {
    flex: 1,
    minWidth: 0,
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 18,
  },
  transmissionRowValue: {
    maxWidth: '58%',
    minWidth: 0,
    flexShrink: 1,
    textAlign: 'right',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400',
  },
  transmissionAttempts: {
    marginTop: RC_SPACING.xs,
    color: COLORS.subtle,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'right',
  },
  transmissionUtilityActions: { gap: 2, paddingTop: 4 },
  reportsHomeAction: { marginTop: 'auto', paddingTop: 12 },

  resultContent: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24, gap: 12 },
  resultLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: RC_SPACING.xl,
    gap: RC_SPACING.md,
  },
  progressEmptyContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: RC_SPACING.md,
    paddingVertical: RC_SPACING.lg,
  },
  progressEmptyPanel: { width: '100%', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 24, gap: 12 },
  progressEmptyIcon: {
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 30,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.surface,
  },
  progressEmptyTitle: {
    color: COLORS.text,
    ...RC_TYPOGRAPHY.screenTitle,
    textAlign: 'center',
    fontWeight: '700',
  },
  progressEmptySupport: {
    color: COLORS.muted,
    ...RC_TYPOGRAPHY.body,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: RC_SPACING.xs,
  },
  resultIcon: {
    alignSelf: 'center',
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultStatusBanner: { padding: 14, flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  resultStatusContent: { flex: 1, minWidth: 0, gap: 6 },

  resultStatusSummary: {
    color: COLORS.muted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'left',
  },
  resultTitle: {
    color: COLORS.text,
    textAlign: 'center',
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '600',
  },
  resultSupport: {
    color: COLORS.muted,
    textAlign: 'center',
    ...RC_TYPOGRAPHY.bodySmall,
    flexShrink: 1,
  },

  referenceValue: {
    color: COLORS.text,
    ...RC_TYPOGRAPHY.bodySmall,
    minWidth: 0,
    fontWeight: '500',
    flexShrink: 1,
    textAlign: 'left',
  },
  referenceMeta: {
    color: COLORS.textSubtle,
    ...RC_TYPOGRAPHY.caption,
    textAlign: 'left',
  },

  detailLabel: {
    color: COLORS.textSubtle,
    ...RC_TYPOGRAPHY.caption,
    fontWeight: '500',
  },
  resultSummary: { padding: 12, gap: 12 },
  resultSummaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: RC_SPACING.xs,
  },

  resultSummaryGrid: {
    gap: RC_SPACING.xs,
  },
  resultDetail: { minHeight: 32, flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  resultDetailLabel: {
    width: 76,
    color: COLORS.textSubtle,
    ...RC_TYPOGRAPHY.caption,
    flexShrink: 0,
  },
  resultDetailValue: {
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
    color: COLORS.text,
    ...RC_TYPOGRAPHY.bodySmall,
    fontWeight: '500',
  },
  resultMessage: {
    paddingTop: RC_SPACING.sm,
    gap: RC_SPACING.xxs,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },
  resultMessageLabel: {
    color: COLORS.textSubtle,
    ...RC_TYPOGRAPHY.caption,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  resultMessageValue: {
    color: COLORS.textMuted,
    ...RC_TYPOGRAPHY.bodySmall,
  },
  statusTimelinePanel: {
    paddingHorizontal: RC_SPACING.xs,
    paddingVertical: RC_SPACING.sm,
    gap: RC_SPACING.sm,
    backgroundColor: 'transparent',
  },
  statusTimeline: {
    gap: RC_SPACING.xxs,
  },
  statusStep: { minHeight: 54, flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  statusStepRail: { width: 28, alignItems: 'center' },
  statusStepConnector: { width: 1, flex: 1, minHeight: 18, backgroundColor: HOME.edge },
  statusStepConnectorDone: { backgroundColor: '#2872B8' },
  statusStepConnectorFuture: { backgroundColor: HOME.edge },
  statusStepMarker: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 999, backgroundColor: HOME.raised, borderWidth: 1, borderColor: HOME.edge },
  statusStepMarkerDone: { backgroundColor: RC_COLORS.accentAction, borderColor: RC_COLORS.actionBorder },
  statusStepMarkerActive: { backgroundColor: HOME.raised, borderColor: HOME.blue },
  statusStepMarkerFuture: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statusStepHeading: {
    minHeight: 24,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: RC_SPACING.xs,
  },
  statusStepAwaiting: {
    color: COLORS.textSubtle,
    ...RC_TYPOGRAPHY.caption,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  statusStepText: { flex: 1, minWidth: 0, gap: 2, paddingBottom: 10 },
  statusStepLabel: {
    color: COLORS.text,
    ...RC_TYPOGRAPHY.bodySmall,
    fontWeight: '600',
  },
  statusStepDetail: {
    color: COLORS.textSubtle,
    ...RC_TYPOGRAPHY.caption,
    flexShrink: 1,
  },
  statusStepLabelFuture: {
    color: COLORS.muted,
  },
  statusStepDetailFuture: {
    color: COLORS.textSubtle,
  },
  dispatchNote: { paddingVertical: 4, flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  dispatchNoteText: {
    flex: 1,
    minWidth: 0,
    color: COLORS.textMuted,
    ...RC_TYPOGRAPHY.bodySmall,
  },
  textButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
  },
  textButtonLabel: {
    color: COLORS.text,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '500',
  },
  emptyState: {
    flex: 1,
    minHeight: 190,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: RC_SPACING.xl,
    gap: RC_SPACING.xs,
  },
  emptyTitle: {
    color: COLORS.text,
    textAlign: 'center',
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '600',
  },
  emptySupport: {
    color: COLORS.textMuted,
    maxWidth: 300,
    textAlign: 'center',
    ...RC_TYPOGRAPHY.bodySmall,
    flexShrink: 1,
  },
  pendingList: {
    gap: RC_SPACING.xs,
  },
  queueRow: { padding: 14, gap: 8 },
  queueRowMain: { minWidth: 0, flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  queueRowIcon: { width: 28, flexShrink: 0, marginTop: 3 },
  queueRowBody: {
    flex: 1,
    minWidth: 0,
    minHeight: RC_TOUCH.min,
    justifyContent: 'center',
    gap: RC_SPACING.xxs,
  },
  queueRowHeading: { alignItems: 'flex-start', gap: 5 },
  queueRowTitle: { color: HOME.text, fontSize: 15, lineHeight: 22, fontWeight: '600', flexShrink: 1 },

  queueRowMeta: {
    color: COLORS.subtle,
    ...RC_TYPOGRAPHY.caption,
    flexShrink: 1,
  },
  queueRowReference: {
    color: COLORS.subtle,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '400',
    flexShrink: 1,
  },
  queueRowSupport: {
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 16,
    flexShrink: 1,
  },
  queueRowActions: {
    alignItems: 'flex-end',
    paddingTop: RC_SPACING.xxs,
    borderTopWidth: 1,
    borderColor: COLORS.line,
  },
  smallRetry: {
    minWidth: 88,
    minHeight: RC_TOUCH.min,
    paddingHorizontal: RC_SPACING.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: RC_SPACING.xxs,
    borderRadius: RC_RADII.medium,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  smallRetryLabel: {
    color: COLORS.text,
    ...RC_TYPOGRAPHY.bodySmall,
    fontWeight: '500',
  },
  smallRetryLabelDisabled: {
    color: COLORS.textSubtle,
  },
  pressed: {
    opacity: 0.78,
  },
  disabled: {
    opacity: 0.5,
  },
  disabledText: {
    color: COLORS.subtle,
  },
});
