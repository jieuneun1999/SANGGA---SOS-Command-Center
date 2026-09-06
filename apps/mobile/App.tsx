import NetInfo from '@react-native-community/netinfo';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as React from 'react';
import {
  ActivityIndicator,
  AccessibilityInfo,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { sosScreenCopy } from './src/screen-copy';
import { screenAfterDetailsContinue } from './src/screen-transitions';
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
  selectNewestSentRecord,
  sortQueueHistory,
} from './src/sos/history';
import {
  countSnapshotRows,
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

type Screen = 'home' | 'category' | 'details' | 'review' | 'result' | 'reports' | 'status';

const COLORS = {
  canvas: '#030D15',
  surface: '#07131F',
  raised: '#0B1B2A',
  raisedStrong: '#0E2434',
  line: '#1E3949',
  text: '#F8FAFC',
  muted: '#9BB2C2',
  subtle: '#6F899A',
  red: '#D9484A',
  redDark: '#8E2E36',
  amber: '#F2B258',
  amberWash: '#2E251B',
  green: '#20C997',
  greenWash: '#123329',
  cyan: '#2AB9D1',
} as const;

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
    color: COLORS.red,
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

function locationAccuracyLabel(location: LocationSnapshot): string {
  if (location.accuracyMeters === null) return 'Location unavailable';
  if (location.accuracyMeters <= 25) return 'Accuracy: high';
  if (location.accuracyMeters <= 100) return 'Accuracy: fair';
  return 'Accuracy: limited';
}

function countResponderTypes(snapshot: OperationsSnapshot, terms: readonly string[]): number {
  const rows = Array.isArray(snapshot.responders) ? snapshot.responders : [];
  return rows.filter((row) => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) return false;
    const text = Object.values(row as Record<string, unknown>)
      .filter((value): value is string | number => typeof value === 'string' || typeof value === 'number')
      .join(' ')
      .toLowerCase();
    return terms.some((term) => text.includes(term));
  }).length;
}

function statusIsOnline(isOnline: boolean | null): boolean {
  return isOnline === true;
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
  const [statusAnnouncement, setStatusAnnouncement] = React.useState('');
  const queueStatusRef = React.useRef<Map<string, QueueStatus>>(new Map());
  const observedStatusRef = React.useRef<ObservedStatusAnnouncementState | null>(null);

  const publishStatusAnnouncement = React.useCallback((message: string) => {
    if (!message) return;
    setStatusAnnouncement(message);
    try {
      AccessibilityInfo.announceForAccessibility(message);
    } catch {
      // The live region below remains available when a native announcer is not.
    }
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
        return selectNewestSentRecord(history);
      });
      return history;
    } catch {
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
      setOperationsError('Nearby operations context is unavailable right now.');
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
      } catch {
        if (mounted) setStatusCheckedAt(new Date().toISOString());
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

    const reportMatchesRecord =
      (record.serverId !== undefined && observedReport.id === String(record.serverId)) ||
      (Boolean(record.serverReference) && observedReport.reference === record.serverReference);
    if (!reportMatchesRecord) return;

    const normalized = normalizeObservedStatus(observedReport.status);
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
  const desktopSurface = Platform.OS === 'web' && width >= 720;

  const resetReport = React.useCallback(() => {
    setSelectedCategory(null);
    setPeopleCount(1);
    setMessage('');
    setFormErrors({});
    setAnnouncement('');
    setStatusAnnouncement('');
    observedStatusRef.current = null;
    setStoreError('');
    setLastRecord(null);
    setScreen('home');
  }, []);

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
    publishStatusAnnouncement(queueStatusAnnouncement('PENDING', 'saving'));
    setIsSubmitting(true);
    setScreen('result');
    try {
      const result = await coordinator.submit(validation.value);
      setLastRecord(result);
      announceQueueResult(result);
      setScreen(result.status === 'SENT' ? 'status' : 'result');
      await refreshQueue();
    } catch {
      setStoreError('The report could not be saved on this device. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }, [announceQueueResult, coordinator, location, message, peopleCount, publishStatusAnnouncement, refreshQueue, selectedCategory]);

  const retryRecord = React.useCallback(
    async (record: QueueRecord) => {
      publishStatusAnnouncement(queueStatusAnnouncement(record.status, 'transmitting'));
      setIsSubmitting(true);
      try {
        const result = await coordinator.submit(record.payload);
        setLastRecord(result);
        announceQueueResult(result);
        setScreen(result.status === 'SENT' ? 'status' : 'result');
      } catch {
        setStoreError('The report could not be retried. It remains saved here.');
      } finally {
        setIsSubmitting(false);
        await refreshQueue();
      }
    },
    [announceQueueResult, coordinator, publishStatusAnnouncement, refreshQueue],
  );

  const openHome = () => setScreen('home');
  const openReports = () => setScreen('reports');
  const openCategory = () => {
    setStoreError('');
    void captureLocation().then(setLocation);
    setScreen('category');
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safeArea}>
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
        <View style={[styles.appFrame, desktopSurface && styles.desktopFrame]}>
          <View style={[styles.surface, desktopSurface && styles.desktopSurface]}>
            <AppHeader
              screen={screen}
              savedCount={savedCount}
              onBack={() => {
                if (screen === 'category') setScreen('home');
                else if (screen === 'details') setScreen('category');
                else if (screen === 'review') setScreen('details');
                else setScreen('home');
              }}
              onReports={openReports}
            />

            {screen === 'home' && (
              <HomeScreen
                location={location}
                isOnline={isOnline}
                storeError={storeError}
                operationsLoading={operationsLoading}
                operationsError={operationsError}
                operationsSnapshot={operationsSnapshot}
                silentMode={silentMode}
                onSos={openCategory}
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
              <ResultScreen
                record={lastRecord}
                isOnline={isOnline}
                isSubmitting={isSubmitting}
                storeError={storeError}
                observedReport={observedReport}
                statusCheckedAt={statusCheckedAt}
                onRetry={lastRecord ? () => void retryRecord(lastRecord) : openCategory}
                onNew={resetReport}
                onHome={openHome}
              />
            )}
            {screen === 'reports' && (
              <View style={styles.screenWithNav}>
                <ReportsScreen
                  records={queueRecords}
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
                  onHome={openHome}
                  onReports={openReports}
                  onReport={openCategory}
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
                  onRetry={lastRecord ? () => void retryRecord(lastRecord) : openCategory}
                  onNew={resetReport}
                  onHome={openHome}
                />
                <BottomNav
                  active="status"
                  onHome={openHome}
                  onReports={openReports}
                  onReport={openCategory}
                />
              </View>
            )}
          </View>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function AppHeader({
  screen,
  savedCount,
  onBack,
  onReports,
}: {
  screen: Screen;
  savedCount: number;
  onBack: () => void;
  onReports: () => void;
}) {
  const canGoBack = screen !== 'home' && screen !== 'reports' && screen !== 'result' && screen !== 'status';
  const showBrand = screen === 'home' || screen === 'reports';
  return (
    <View style={styles.header}>
      <View style={styles.headerSide}>
        {canGoBack ? (
          <IconButton
            icon="arrow-left"
            label="Go back"
            hint="Return to the previous report step"
            onPress={onBack}
          />
        ) : screen === 'result' || screen === 'status' ? (
          <IconButton icon="home-outline" label="Home" hint="Return to the SOS home screen" onPress={onBack} />
        ) : showBrand ? (
          <BrandShield size={42} />
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>
      {showBrand ? (
        <View style={styles.headerTitleBlock}>
          <Text style={styles.headerTitle}>
            <Text>ResQ</Text><Text style={styles.headerTitleAccent}>City</Text>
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
  storeError,
  operationsLoading,
  operationsError,
  operationsSnapshot,
  silentMode,
  onSos,
  onReports,
  onHome,
  onToggleSilent,
}: {
  location: LocationSnapshot;
  isOnline: boolean | null;
  storeError: string;
  operationsLoading: boolean;
  operationsError: string;
  operationsSnapshot: OperationsSnapshot;
  silentMode: boolean;
  onSos: () => void;
  onReports: () => void;
  onHome: () => void;
  onToggleSilent: () => void;
}) {
  const online = statusIsOnline(isOnline);
  const evacuationSites = countSnapshotRows(operationsSnapshot, 'evacuationCenters');
  const hospitals = countSnapshotRows(operationsSnapshot, 'hospitals');
  const policeAssets = countResponderTypes(operationsSnapshot, ['police']);
  const fireAssets = countResponderTypes(operationsSnapshot, ['fire']);
  return (
    <View style={styles.homeScreen}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.homeContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.homeSignalLine}>
          <BrandShield size={25} />
          <View style={styles.homeSignalCopy}>
            <Text style={styles.homeSignalText}>You&apos;re protected</Text>
            <Text style={styles.homeSignalMeta}>{locationAccuracyLabel(location)}</Text>
          </View>
        </View>

        <View style={styles.sosActionWrap}>
          <View style={styles.sosRingOuter}>
            <View style={styles.sosRingMiddle}>
              <View style={styles.sosRingInner}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="SOS. Start an emergency report"
                  accessibilityHint="Choose an emergency category"
                  onPress={onSos}
                  style={({ pressed }) => [styles.sosAction, pressed && styles.sosActionPressed]}
                >
                  <Text style={styles.sosActionText}>{sosScreenCopy.sosAction}</Text>
                  <Text style={styles.sosActionHint}>{sosScreenCopy.sosActionHint}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>

        <Pressable
          accessibilityRole="switch"
          accessibilityLabel="Quiet feedback"
          accessibilityHint="Toggle haptic and audible feedback cues for this device"
          accessibilityState={{ checked: silentMode }}
          onPress={onToggleSilent}
          style={({ pressed }) => [styles.silentToggle, silentMode && styles.silentToggleActive, pressed && styles.pressed]}
        >
          <MaterialCommunityIcons name={silentMode ? 'volume-off' : 'volume-high'} size={21} color={silentMode ? COLORS.amber : COLORS.cyan} />
          <Text style={styles.silentToggleTitle}>Silent mode</Text>
        </Pressable>

        <View style={styles.myStatusSection}>
          <View style={styles.sectionHeadingRow}>
            <Text style={styles.sectionHeading}>My Status</Text>
          </View>
          <View style={styles.statusCards}>
            <HomeStatusCard
              icon={location.isDemo ? 'map-marker-alert-outline' : 'crosshairs-gps'}
              accent={location.isDemo ? COLORS.amber : COLORS.green}
              label="GPS"
              value={location.isDemo ? 'N/A' : location.accuracyMeters === null ? 'Ready' : `${Math.round(location.accuracyMeters)}m`}
              detail={location.isDemo ? 'Unavailable' : 'Location ready'}
            />
            <HomeStatusCard
              icon={online ? 'wifi' : 'wifi-off'}
              accent={online ? COLORS.green : COLORS.amber}
              label="Network"
              value={isOnline === null ? 'Check' : online ? 'Online' : 'Offline'}
              detail={online ? 'Ready to send' : 'Queue will retry'}
            />
            <HomeStatusCard
              icon="battery-unknown"
              accent={COLORS.green}
              label="Battery"
              value="N/A"
              detail="Not available"
            />
          </View>
        </View>

        <View style={styles.contextPanel}>
          <View style={styles.contextPanelHeader}>
            <View>
              <Text style={styles.contextPanelTitle}>Nearby Services</Text>
              <Text style={styles.contextPanelSupport}>Within 2 km</Text>
            </View>
            <MaterialCommunityIcons name="map-marker-radius-outline" size={21} color={COLORS.cyan} />
          </View>
          <View style={styles.contextMetricGrid}>
            <ContextMetric icon="hospital-building" color={COLORS.red} label="Hospitals" value={operationsLoading ? '—' : `${hospitals}`} />
            <ContextMetric icon="police-badge-outline" color={COLORS.cyan} label="Police" value={operationsLoading ? '—' : policeAssets > 0 ? `${policeAssets}` : '—'} />
            <ContextMetric icon="fire-truck" color={COLORS.red} label="Fire" value={operationsLoading ? '—' : fireAssets > 0 ? `${fireAssets}` : '—'} />
            <ContextMetric icon="home-group" color={COLORS.green} label="Shelters" value={operationsLoading ? '—' : `${evacuationSites}`} />
          </View>
          <Text style={styles.contextPanelFootnote}>
            {operationsError || 'Service availability updates from operations.'}
          </Text>
        </View>

        {storeError ? <Text style={styles.inlineError}>{storeError}</Text> : null}
      </ScrollView>
      <BottomNav
        active="home"
        onHome={onHome}
        onReports={onReports}
        onReport={onSos}
      />
    </View>
  );
}

function ContextMetric({
  icon,
  color = COLORS.cyan,
  label,
  value,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  color?: string;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.contextMetric}>
      <MaterialCommunityIcons name={icon} size={19} color={color} />
      <Text style={styles.contextMetricValue}>{value}</Text>
      <Text style={styles.contextMetricLabel}>{label}</Text>
    </View>
  );
}

function HomeStatusCard({
  icon,
  accent,
  label,
  value,
  detail,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  accent: string;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <View style={styles.homeStatusCard}>
      <MaterialCommunityIcons name={icon} size={18} color={accent} />
      <Text style={styles.homeStatusLabel}>{label}</Text>
      <Text style={[styles.homeStatusValue, { color: accent }]}>{value}</Text>
      <Text style={styles.homeStatusDetail}>{detail}</Text>
    </View>
  );
}

function BottomNav({
  active,
  onHome,
  onReports,
  onReport,
}: {
  active: 'home' | 'reports' | 'status';
  onHome: () => void;
  onReports: () => void;
  onReport: () => void;
}) {
  const isHome = active === 'home';
  const isReports = active === 'reports';
  const isStatus = active === 'status';
  return (
    <View style={styles.bottomNav} accessibilityLabel="Primary navigation">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="SOS"
        accessibilityHint="Open the SOS home screen"
        accessibilityState={{ selected: isHome }}
        onPress={isHome ? onHome : onReport}
        style={({ pressed }) => [styles.bottomNavItem, isHome && styles.bottomNavItemActive, pressed && styles.pressed]}
      >
        <MaterialCommunityIcons name="shield-alert-outline" size={21} color={isHome ? COLORS.red : COLORS.subtle} />
        <Text style={[styles.bottomNavLabel, isHome && styles.bottomNavLabelActive]}>SOS</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Incidents"
        accessibilityHint="Open saved incident reports"
        accessibilityState={{ selected: isReports }}
        onPress={onReports}
        style={({ pressed }) => [styles.bottomNavItem, isReports && styles.bottomNavItemActive, pressed && styles.pressed]}
      >
        <MaterialCommunityIcons name="format-list-bulleted" size={21} color={isReports ? COLORS.cyan : COLORS.subtle} />
        <Text style={[styles.bottomNavLabel, isReports && styles.bottomNavLabelActive]}>Incidents</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Map"
        accessibilityState={{ disabled: true }}
        disabled
        onPress={() => undefined}
        style={styles.bottomNavItem}
      >
        <MaterialCommunityIcons name="map-outline" size={21} color={COLORS.subtle} />
        <Text style={styles.bottomNavLabel}>Map</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Alerts"
        accessibilityHint="Open saved incident alerts"
        onPress={onReports}
        style={({ pressed }) => [styles.bottomNavItem, pressed && styles.pressed]}
      >
        <MaterialCommunityIcons name="bell-outline" size={21} color={COLORS.subtle} />
        <Text style={styles.bottomNavLabel}>Alerts</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Profile"
        accessibilityState={{ disabled: true }}
        disabled
        onPress={() => undefined}
        style={styles.bottomNavItem}
      >
        <MaterialCommunityIcons name="account-outline" size={21} color={isStatus ? COLORS.green : COLORS.subtle} />
        <Text style={[styles.bottomNavLabel, isStatus && styles.bottomNavLabelStatus]}>Profile</Text>
      </Pressable>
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
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <View style={[styles.screenIntro, styles.categoryIntro]}>
        <Text style={[styles.screenTitle, styles.categoryScreenTitle]}>{sosScreenCopy.categoryTitle}</Text>
        <Text style={[styles.screenSupport, styles.categoryScreenSupport]}>{sosScreenCopy.categorySupport}</Text>
      </View>
      <View style={styles.categoryGrid}>
        {CATEGORY_OPTIONS.map((option) => {
          const category = option.key;
          const selected = selectedCategory === category;
          return (
            <Pressable
              key={category}
              accessibilityRole="button"
              accessibilityLabel={`${option.label}. ${option.description}`}
              accessibilityState={{ selected }}
              onPress={() => onSelect(category)}
              style={({ pressed }) => [styles.categoryCard, selected && styles.categoryCardSelected, pressed && styles.pressed]}
            >
              <MaterialCommunityIcons
                name={option.icon}
                size={32}
                color={selected ? COLORS.text : option.accent}
              />
              <Text style={[styles.categoryLabel, selected && styles.categoryLabelSelected]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

function LocationPreview({
  latitude,
  longitude,
  isDemo,
}: {
  latitude: number;
  longitude: number;
  isDemo: boolean;
}) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Map preview at ${formatCoordinate(latitude)}, ${formatCoordinate(longitude)}`}
      style={styles.locationPreview}
    >
      <View style={[styles.mapRoad, styles.mapRoadOne]} />
      <View style={[styles.mapRoad, styles.mapRoadTwo]} />
      <View style={[styles.mapRoad, styles.mapRoadThree]} />
      <View style={[styles.mapRoad, styles.mapRoadFour]} />
      <View style={styles.mapBlockOne} />
      <View style={styles.mapBlockTwo} />
      <View style={styles.mapBlockThree} />
      <View style={styles.mapMarker}>
        <View style={styles.mapMarkerCore} />
      </View>
      <View style={styles.mapPreviewTag}>
        <MaterialCommunityIcons name="map-outline" size={13} color={COLORS.muted} />
        <Text style={styles.mapPreviewTagText}>{isDemo ? 'MAP PREVIEW' : 'DEVICE LOCATION'}</Text>
      </View>
    </View>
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
  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={[styles.screenIntro, styles.detailIntro]}>
          <Text style={[styles.screenTitle, styles.detailScreenTitle]}>{sosScreenCopy.detailsTitle}</Text>
          <Text style={[styles.screenSupport, styles.detailScreenSupport]}>{sosScreenCopy.detailsSupport}</Text>
        </View>

        <View style={styles.fieldGroup}>
          <View style={styles.labelLine}>
            <View style={styles.locationHeading}>
              <Text style={styles.fieldLabel}>Your location</Text>
              <Text style={styles.fieldHelp}>{location.isDemo ? 'Location unavailable' : 'Device location'}</Text>
            </View>
            <View style={[styles.accuracyPill, location.isDemo && styles.accuracyPillDemo]}>
              <MaterialCommunityIcons
                name={location.isDemo ? 'map-marker-alert-outline' : 'crosshairs-gps'}
                size={14}
                color={location.isDemo ? COLORS.amber : COLORS.green}
              />
              <Text style={[styles.accuracyPillText, location.isDemo && styles.accuracyPillTextDemo]}>
                {location.isDemo ? 'UNAVAILABLE' : location.accuracyMeters === null ? 'NO GPS' : `ACCURACY: ${location.accuracyMeters <= 25 ? 'HIGH' : 'FAIR'}`}
              </Text>
            </View>
          </View>
          <View style={styles.locationCard}>
            <Text style={styles.locationAddress}>{location.isDemo ? 'Quezon City · Location unavailable' : 'Current device location'}</Text>
            <Text style={styles.locationCoordinates}>
              {formatCoordinate(location.latitude)}° N, {formatCoordinate(Math.abs(location.longitude))}° E
            </Text>
            <LocationPreview latitude={location.latitude} longitude={location.longitude} isDemo={location.isDemo} />
            <View style={styles.locationCardFooter}>
              <Text style={styles.fieldHelp}>
                {location.isDemo
                  ? 'Accuracy unavailable'
                  : location.accuracyMeters === null
                    ? sosScreenCopy.noAccuracy
                    : `${sosScreenCopy.reviewAccuracy}: ${Math.round(location.accuracyMeters)} m`}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Update location"
                accessibilityHint="Request the current device location again"
                onPress={onUpdateLocation}
                style={({ pressed }) => [styles.updateLocationButton, pressed && styles.pressed]}
              >
                <Text style={styles.updateLocationLabel}>Update</Text>
              </Pressable>
            </View>
          </View>
          {errors.latitude || errors.longitude ? <FieldError error={errors.latitude ?? errors.longitude!} /> : null}
          {errors.gpsAccuracyMeters ? <FieldError error={errors.gpsAccuracyMeters} /> : null}
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>{sosScreenCopy.peopleLabel}</Text>
          <Text style={styles.fieldHelp}>Include yourself and anyone with you.</Text>
          <View style={styles.counterRow}>
            <IconButton
              icon="minus"
              label="Decrease people count"
              hint="Minimum is one person"
              disabled={peopleCount <= 1}
              onPress={() => onPeopleChange(Math.max(1, peopleCount - 1))}
            />
            <Text accessibilityRole="text" style={styles.counterValue}>{peopleCount}</Text>
            <IconButton
              icon="plus"
              label="Increase people count"
              hint="Add one person"
              disabled={peopleCount >= 99}
              onPress={() => onPeopleChange(Math.min(99, peopleCount + 1))}
            />
          </View>
          {errors.peopleCount ? <FieldError error={errors.peopleCount} /> : null}
        </View>

        <View style={styles.selectedCategoryRow}>
          <MaterialCommunityIcons name={option.icon} size={24} color={option.accent} />
          <View style={styles.selectedCategoryText}>
            <Text style={styles.fieldLabel}>{sosScreenCopy.reviewEmergency}</Text>
            <Text style={styles.selectedCategoryValue}>{option.label}</Text>
          </View>
          <Text style={styles.selectedCategoryEdit}>Selected</Text>
        </View>

        <View style={styles.fieldGroup}>
          <View style={styles.labelLine}>
            <Text style={styles.fieldLabel}>{sosScreenCopy.messageLabel}</Text>
            <Text style={styles.characterCount}>{message.length}/250</Text>
          </View>
          <TextInput
            accessibilityLabel={sosScreenCopy.messageLabel}
            accessibilityHint="Optional context for the report"
            value={message}
            onChangeText={onMessageChange}
            placeholder={sosScreenCopy.messagePlaceholder}
            placeholderTextColor={COLORS.subtle}
            maxLength={250}
            multiline
            numberOfLines={4}
            style={styles.messageInput}
            textAlignVertical="top"
          />
          {errors.description ? <FieldError error={errors.description} /> : null}
        </View>

        <View style={styles.mediaPlaceholder} accessibilityRole="text">
          <MaterialCommunityIcons name="camera-off-outline" size={21} color={COLORS.subtle} />
          <View style={styles.mediaPlaceholderText}>
            <Text style={styles.mediaPlaceholderTitle}>Add photos or videos</Text>
            <Text style={styles.mediaPlaceholderDetail}>Optional evidence · unavailable on this device</Text>
          </View>
          <Text style={styles.mediaPlaceholderTag}>OPTIONAL</Text>
        </View>

        {errors.emergencyType || errors.form ? <FieldError error={errors.emergencyType ?? errors.form!} /> : null}
        {announcement ? (
          <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.announcement}>
            {announcement}
          </Text>
        ) : null}
        <PrimaryButton label={sosScreenCopy.continue} icon="chevron-right" onPress={onContinue} />
      </ScrollView>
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
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <View style={styles.screenIntro}>
        <Text style={styles.screenTitle}>{sosScreenCopy.reviewLabel}</Text>
        <Text style={styles.screenSupport}>Check these details before the report is sent.</Text>
      </View>
      <View style={styles.reviewList}>
        <ReviewRow icon={option.icon} label={sosScreenCopy.reviewEmergency} value={option.label} />
        <ReviewRow icon="account-group-outline" label={sosScreenCopy.peopleLabel} value={`${peopleCount}`} />
        <ReviewRow
          icon={location.isDemo ? 'map-marker-alert-outline' : 'crosshairs-gps'}
          label={sosScreenCopy.reviewLocation}
          value={`${formatCoordinate(location.latitude)}, ${formatCoordinate(location.longitude)}`}
        />
        <ReviewRow
          icon="clock-outline"
          label={sosScreenCopy.reviewTime}
          value={formatTimestamp(new Date().toISOString())}
        />
        {message.trim().length > 0 ? <ReviewRow icon="message-text-outline" label={sosScreenCopy.messageLabel} value={message.trim()} /> : null}
      </View>
      <View style={[styles.transmissionHint, online ? styles.transmissionHintOnline : styles.transmissionHintOffline]}>
        <MaterialCommunityIcons name={online ? 'wifi' : 'wifi-off'} size={21} color={online ? COLORS.green : COLORS.amber} />
        <Text style={styles.transmissionHintText}>
          {online ? 'Online — the report will be sent now.' : 'Offline — the report will be saved and queued.'}
        </Text>
      </View>
      <PrimaryButton label={sosScreenCopy.send} icon="send-outline" onPress={onSend} loading={isSubmitting} />
      <SecondaryButton label="Edit report" icon="pencil-outline" onPress={onEdit} disabled={isSubmitting} />
    </ScrollView>
  );
}

function TransmissionScreen({
  record,
  isOnline,
  isSubmitting,
  onRetry,
  onNew,
  onHome,
}: {
  record: QueueRecord | null;
  isOnline: boolean | null;
  isSubmitting: boolean;
  onRetry: () => void;
  onNew: () => void;
  onHome: () => void;
}) {
  const online = statusIsOnline(isOnline);
  const isError = record?.status === 'ERROR';
  const isQueued = record?.status === 'PENDING';
  const stateLabel = isSubmitting
    ? 'SAVING REPORT'
    : isError
      ? 'RETRY AVAILABLE'
      : isQueued
        ? online
          ? 'QUEUED FOR RETRY'
          : 'OFFLINE MODE'
        : 'READY';
  const stateColor = isError ? COLORS.red : isQueued ? COLORS.amber : COLORS.cyan;
  const signalLabel = isOnline === null ? 'Checking' : online ? 'Online' : 'No internet';
  const saveLabel = isSubmitting ? 'Saving now' : record ? 'Active' : 'Ready';
  const retryLabel = isQueued ? 'Every 15s' : isError ? 'Manual retry' : 'Enabled';

  return (
    <ScrollView contentContainerStyle={styles.transmissionContent} keyboardShouldPersistTaps="handled">
      <View style={styles.transmissionIntro}>
        <Text style={styles.transmissionTitle}>Transmitting SOS</Text>
        <Text style={styles.transmissionSupport}>Stay calm. Your report is saved before transmission.</Text>
      </View>
      <TransmissionRings />
      <View style={[styles.transmissionState, { borderColor: `${stateColor}70`, backgroundColor: `${stateColor}15` }]}>
        <MaterialCommunityIcons name={isError ? 'refresh-circle' : isQueued && !online ? 'cloud-off-outline' : 'cloud-upload-outline'} size={17} color={stateColor} />
        <Text style={[styles.transmissionStateLabel, { color: stateColor }]}>{stateLabel}</Text>
      </View>
      <Text style={styles.transmissionStateSupport}>
        {isSubmitting
          ? 'Keeping a durable copy before any network request.'
          : isError
            ? 'The saved report was not lost. Try transmission again when ready.'
            : online
              ? 'Sending to operations now. The saved report can be retried if needed.'
              : "We'll send automatically when connection is restored."}
      </Text>

      <View style={styles.transmissionPanel}>
        <Text style={styles.detailLabel}>Transmission status</Text>
        <TransmissionRow icon={online ? 'signal-cellular-3' : 'signal-off'} label="Signal" value={signalLabel} valueColor={online ? COLORS.green : COLORS.red} />
        <TransmissionRow icon="database-check-outline" label="Save mode" value={saveLabel} valueColor={COLORS.green} />
        <TransmissionRow icon="timer-outline" label="Auto retry" value={retryLabel} valueColor={isQueued ? COLORS.green : COLORS.muted} />
      </View>
      <View style={styles.queuePositionPanel}>
        <View style={styles.queuePositionHeader}>
          <Text style={styles.detailLabel}>Queue position</Text>
          <Text style={styles.queuePositionValue}>{record ? (isError ? 'Needs attention' : isQueued ? 'Pending' : 'Saved') : 'Preparing'}</Text>
        </View>
        <View style={styles.queueTrack}>
          <View style={[styles.queueTrackFill, { width: isError ? '32%' : isQueued ? '52%' : '70%' }]} />
          <View style={styles.queueTrackDot} />
          <View style={styles.queueTrackDotMiddle} />
          <View style={styles.queueTrackDotEnd} />
        </View>
        <Text style={styles.queuePositionSupport}>
          {record ? `Retry count: ${record.retryCount}. Stored on this device.` : 'A durable copy is being created.'}
        </Text>
      </View>

      {isQueued || isError ? <PrimaryButton label={isError ? sosScreenCopy.tryAgain : 'Retry now'} icon="refresh" onPress={onRetry} loading={isSubmitting} /> : null}
      <SecondaryButton label={sosScreenCopy.newReport} icon="plus" onPress={onNew} disabled={isSubmitting} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={sosScreenCopy.returnHome}
        onPress={onHome}
        style={({ pressed }) => [styles.textButton, pressed && styles.pressed]}
      >
        <MaterialCommunityIcons name="home-outline" size={19} color={COLORS.cyan} />
        <Text style={styles.textButtonLabel}>{sosScreenCopy.returnHome}</Text>
      </Pressable>
    </ScrollView>
  );
}

function TransmissionRings() {
  return (
    <View style={styles.transmissionRings} accessible accessibilityRole="image" accessibilityLabel="SOS transmission indicator">
      <View style={styles.transmissionRingOuter}>
        <View style={styles.transmissionRingMiddle}>
          <View style={styles.transmissionRingInner}>
            <View style={styles.transmissionCore}>
              <Text style={styles.transmissionCoreLabel}>SOS</Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

function TransmissionRow({
  icon,
  label,
  value,
  valueColor = COLORS.muted,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  value: string;
  valueColor?: string;
}) {
  return (
    <View style={styles.transmissionRow}>
      <MaterialCommunityIcons name={icon} size={19} color={valueColor} />
      <Text style={styles.transmissionRowLabel}>{label}</Text>
      <Text style={[styles.transmissionRowValue, { color: valueColor }]}>{value}</Text>
    </View>
  );
}

function ResultScreen({
  record,
  isOnline,
  isSubmitting,
  storeError,
  observedReport,
  statusCheckedAt,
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
        <PrimaryButton label={sosScreenCopy.tryAgain} icon="refresh" onPress={onRetry} />
      </View>
    );
  }

  if (record.status !== 'SENT') {
    return <TransmissionScreen record={record} isOnline={isOnline} isSubmitting={isSubmitting} onRetry={onRetry} onNew={onNew} onHome={onHome} />;
  }

  const copy = STATUS_COPY[record.status];
  const option = categoryOptionForKey(categoryKeyForApiType(record.payload.emergencyType));
  const progress = getReportProgress(record, observedReport?.status);
  const isVerified = progress === 'VERIFIED';
  const reportReference = record.serverReference ?? observedReport?.reference ?? 'Awaiting server reference';
  const incidentTitle = record.serverId !== undefined
    ? `Incident #${record.serverId}`
    : reportReference === 'Awaiting server reference'
      ? 'Incident status'
      : `Incident #${reportReference.replace(/^SOS-/, '').slice(-6)}`;
  const coordinateText = `${formatCoordinate(record.payload.latitude)}, ${formatCoordinate(record.payload.longitude)}${record.payload.gpsAccuracyMeters === undefined ? '' : ` · ±${Math.round(record.payload.gpsAccuracyMeters)} m`}`;
  return (
    <ScrollView contentContainerStyle={styles.resultContent} keyboardShouldPersistTaps="handled">
      <View style={styles.resultTopline}>
        <Text style={styles.resultKicker}>INCIDENT STATUS</Text>
        <View style={[styles.resultStatusTag, { borderColor: copy.color, backgroundColor: `${copy.color}18` }]}>
          <MaterialCommunityIcons name={copy.icon} size={15} color={copy.color} />
          <Text style={[styles.resultStatusTagText, { color: copy.color }]}>{isVerified ? 'VERIFIED' : progress}</Text>
        </View>
      </View>
      <Text style={styles.resultTitle}>{incidentTitle}</Text>
      <Text style={styles.resultSupport}>
        {isVerified
          ? 'Verified by the command center.'
          : 'Live status updates from the command center.'}
      </Text>
      <View style={styles.statusTimelinePanel}>
        <Text style={styles.detailLabel}>Status tracking</Text>
        <View style={styles.statusTimeline}>
          <StatusStep
            done={progress === 'RECEIVED' || isVerified}
            active={progress === 'SUBMITTED'}
            icon={progress === 'RECEIVED' || isVerified ? 'check-circle-outline' : 'radio-tower'}
            label="Received"
            detail={
              observedReport?.receivedAt || observedReport?.reportedAt
                ? formatTimestamp(observedReport.receivedAt || observedReport.reportedAt || '')
                : 'Awaiting operations readback'
            }
          />
          <StatusStep
            done={isVerified}
            active={progress === 'RECEIVED'}
            icon={isVerified ? 'check-decagram-outline' : 'shield-check-outline'}
            label="Verified"
            detail={isVerified ? 'Acknowledged by command center' : 'Awaiting command center review'}
          />
          <StatusStep future icon="account-multiple-outline" label="Dispatched" detail="Awaiting unit assignment" />
          <StatusStep future icon="map-marker-path" label="En Route" detail="Awaiting dispatch" />
          <StatusStep future icon="map-marker-check-outline" label="On Scene" detail="Awaiting unit arrival" />
          <StatusStep future icon="check-circle-outline" label="Resolved" detail="Will appear when the incident is closed" />
        </View>
      </View>
      {record.status === 'SENT' ? (
        <View style={styles.referencePanel}>
          <Text style={styles.referenceLabel}>{sosScreenCopy.referenceLabel}</Text>
          <Text selectable style={styles.referenceValue}>{reportReference}</Text>
          {statusCheckedAt ? <Text style={styles.referenceMeta}>Last checked {formatTimestamp(statusCheckedAt)}</Text> : null}
        </View>
      ) : null}
      {record.status !== 'SENT' ? (
        <View style={styles.savedPanel}>
          <MaterialCommunityIcons name="database-check-outline" size={20} color={COLORS.cyan} />
          <Text style={styles.savedPanelText}>Saved on this device at {formatTimestamp(record.createdAt)}. {record.status === 'PENDING' ? 'It will retry when connectivity returns.' : 'It remains here until you retry.'}</Text>
        </View>
      ) : null}
      <View style={styles.resultSummary}>
        <View style={styles.resultSummaryHeader}>
          <Text style={styles.detailLabel}>Report details</Text>
          <Text style={styles.resultSummaryMeta}>{option.label}</Text>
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
      </View>
      <View style={styles.dispatchNote}>
        <MaterialCommunityIcons name="information-outline" size={18} color={COLORS.cyan} />
        <Text style={styles.dispatchNoteText}>Command center updates will appear here as the incident progresses.</Text>
      </View>
      <SecondaryButton label={sosScreenCopy.newReport} icon="plus" onPress={onNew} disabled={isSubmitting} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={sosScreenCopy.returnHome}
        onPress={onHome}
        style={({ pressed }) => [styles.textButton, pressed && styles.pressed]}
      >
        <MaterialCommunityIcons name="home-outline" size={19} color={COLORS.cyan} />
        <Text style={styles.textButtonLabel}>{sosScreenCopy.returnHome}</Text>
      </Pressable>
    </ScrollView>
  );
}

function StatusStep({
  done,
  active = false,
  future = false,
  icon,
  label,
  detail,
}: {
  done?: boolean;
  active?: boolean;
  future?: boolean;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  detail: string;
}) {
  return (
    <View style={[styles.statusStep, future && styles.statusStepFuture]}>
      <View style={[styles.statusStepMarker, done && styles.statusStepMarkerDone, active && styles.statusStepMarkerActive, future && styles.statusStepMarkerFuture]}>
        <MaterialCommunityIcons name={icon} size={16} color={done ? COLORS.green : active ? COLORS.amber : COLORS.subtle} />
      </View>
      <View style={styles.statusStepText}>
        <Text style={[styles.statusStepLabel, future && styles.statusStepLabelFuture]}>{label}</Text>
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

function ReportsScreen({
  records,
  isSubmitting,
  onRetryAll,
  onRetry,
  onOpen,
  onHome,
}: {
  records: QueueRecord[];
  isSubmitting: boolean;
  onRetryAll: () => void;
  onRetry: (record: QueueRecord) => void;
  onOpen: (record: QueueRecord) => void;
  onHome: () => void;
}) {
  return (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <View style={styles.screenIntro}>
        <Text style={styles.screenTitle}>Saved reports</Text>
        <Text style={styles.screenSupport}>Sent, pending, and attention-needed reports saved on this device.</Text>
      </View>
      {records.length === 0 ? (
        <View style={styles.emptyState}>
          <MaterialCommunityIcons name="check-circle-outline" size={48} color={COLORS.green} />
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
              />
            ))}
          </View>
          <PrimaryButton label={sosScreenCopy.retryAll} icon="refresh" onPress={onRetryAll} loading={isSubmitting} />
        </>
      )}
      <SecondaryButton label={sosScreenCopy.returnHome} icon="home-outline" onPress={onHome} disabled={isSubmitting} />
    </ScrollView>
  );
}

function QueueRow({
  record,
  onOpen,
  onRetry,
  disabled,
}: {
  record: QueueRecord;
  onOpen: () => void;
  onRetry: () => void;
  disabled: boolean;
}) {
  const copy = STATUS_COPY[record.status];
  return (
    <View style={styles.queueRow}>
      <View style={[styles.queueRowIcon, { backgroundColor: `${copy.color}20` }]}>
        <MaterialCommunityIcons name={copy.icon} size={22} color={copy.color} />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${copy.title}, ${formatTimestamp(record.updatedAt)}`}
        accessibilityHint={record.status === 'SENT' ? 'Open incident status' : 'Open saved report details'}
        onPress={onOpen}
        style={({ pressed }) => [styles.queueRowBody, pressed && styles.pressed]}
      >
        <Text style={styles.queueRowTitle}>{record.status === 'SENT' ? 'Incident status' : copy.title}</Text>
        <Text style={styles.queueRowMeta}>
          {record.status === 'SENT' && record.serverReference
            ? `${record.serverReference} · `
            : ''}
          {formatTimestamp(record.updatedAt)} · {copy.support}
        </Text>
        {record.status === 'ERROR' ? <Text style={styles.queueRowError}>Check details and try again.</Text> : null}
      </Pressable>
      {record.status === 'SENT' ? (
        <MaterialCommunityIcons name="chevron-right" size={22} color={COLORS.subtle} />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${sosScreenCopy.tryAgain}: ${copy.title}`}
          onPress={onRetry}
          disabled={disabled}
          style={({ pressed }) => [styles.smallRetry, pressed && styles.pressed, disabled && styles.disabled]}
        >
          <MaterialCommunityIcons name="refresh" size={20} color={disabled ? COLORS.subtle : COLORS.cyan} />
        </Pressable>
      )}
    </View>
  );
}

function ReviewRow({ icon, label, value }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; value: string }) {
  return (
    <View style={styles.reviewRow}>
      <MaterialCommunityIcons name={icon} size={21} color={COLORS.cyan} />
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
      <MaterialCommunityIcons name={icon} size={22} color={disabled ? COLORS.subtle : COLORS.text} />
    </Pressable>
  );
}

function PrimaryButton({
  label,
  icon,
  onPress,
  loading = false,
}: {
  label: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  onPress: () => void;
  loading?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: loading, disabled: loading }}
      disabled={loading}
      onPress={onPress}
      style={({ pressed }) => [styles.primaryButton, pressed && styles.primaryButtonPressed, loading && styles.disabled]}
    >
      {loading ? <ActivityIndicator size="small" color={COLORS.text} /> : <MaterialCommunityIcons name={icon} size={21} color={COLORS.text} />}
      <Text style={styles.primaryButtonLabel}>{loading ? 'Working…' : label}</Text>
    </Pressable>
  );
}

function SecondaryButton({
  label,
  icon,
  onPress,
  disabled = false,
}: {
  label: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <MaterialCommunityIcons name={icon} size={20} color={disabled ? COLORS.subtle : COLORS.cyan} />
      <Text style={[styles.secondaryButtonLabel, disabled && styles.disabledText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
    padding: 24,
  },
  surface: {
    flex: 1,
    width: '100%',
    backgroundColor: COLORS.surface,
  },
  desktopSurface: {
    maxWidth: 500,
    borderRadius: 26,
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
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  headerSide: {
    width: 52,
    minHeight: 48,
    justifyContent: 'center',
  },
  headerSideRight: {
    alignItems: 'flex-end',
  },
  headerTitleBlock: {
    flex: 1,
    alignItems: 'flex-start',
  },
  headerTitle: {
    color: COLORS.text,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: '800',
    letterSpacing: 0.1,
  },
  headerTitleAccent: {
    color: COLORS.red,
  },
  headerSubtitle: {
    color: COLORS.subtle,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.6,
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
    width: 48,
    height: 48,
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
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: COLORS.raised,
  },
  homeScreen: {
    flex: 1,
  },
  homeContent: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    gap: 8,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 24,
    gap: 18,
  },
  homeSignalLine: {
    minHeight: 56,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1c654f',
    backgroundColor: '#0a2a27',
  },
  homeSignalCopy: {
    flex: 1,
    gap: 1,
  },
  homeSignalText: {
    color: '#6be5b0',
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  homeSignalMeta: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 15,
  },
  homeIntro: {
    gap: 10,
    paddingTop: 4,
  },
  screenIntro: {
    gap: 9,
  },
  categoryIntro: {
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
  },
  detailIntro: {
    gap: 4,
  },
  screenTitle: {
    color: COLORS.text,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  screenSupport: {
    color: COLORS.muted,
    fontSize: 16,
    lineHeight: 24,
  },
  categoryScreenTitle: {
    fontSize: 23,
    lineHeight: 29,
    letterSpacing: -0.2,
  },
  categoryScreenSupport: {
    maxWidth: 300,
    fontSize: 13,
    lineHeight: 18,
  },
  detailScreenTitle: {
    fontSize: 24,
    lineHeight: 30,
  },
  detailScreenSupport: {
    fontSize: 13,
    lineHeight: 18,
  },
  statusStack: {
    paddingVertical: 5,
    paddingHorizontal: 8,
    flexDirection: 'row',
    gap: 8,
    borderRadius: 8,
    backgroundColor: '#06131d',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.line,
  },
  myStatusSection: {
    gap: 8,
    paddingTop: 2,
  },
  sectionHeadingRow: {
    minHeight: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionHeading: {
    color: COLORS.text,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
  },
  sectionHeadingMeta: {
    color: COLORS.subtle,
    fontSize: 9,
    lineHeight: 13,
    fontWeight: '800',
    letterSpacing: 1,
  },
  statusCards: {
    flexDirection: 'row',
    gap: 8,
  },
  homeStatusCard: {
    flex: 1,
    minHeight: 82,
    paddingHorizontal: 9,
    paddingVertical: 8,
    gap: 2,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1b3545',
    backgroundColor: '#071723',
  },
  homeStatusLabel: {
    color: COLORS.muted,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '600',
  },
  homeStatusValue: {
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  homeStatusDetail: {
    color: COLORS.subtle,
    fontSize: 9,
    lineHeight: 12,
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
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    gap: 7,
  },
  quickSosLabel: {
    color: COLORS.subtle,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '800',
    letterSpacing: 1.8,
  },
  sosRingOuter: {
    width: 262,
    height: 262,
    borderRadius: 131,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#37212d',
    boxShadow: '0px 0px 18px rgba(217, 72, 74, 0.2)',
    elevation: 7,
  },
  sosRingMiddle: {
    width: 240,
    height: 240,
    borderRadius: 120,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#5d2736',
  },
  sosRingInner: {
    width: 218,
    height: 218,
    borderRadius: 109,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#9e3341',
  },
  sosAction: {
    width: 194,
    height: 194,
    borderRadius: 97,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ad373e',
    borderWidth: 3,
    borderColor: '#f05a50',
    boxShadow: '0px 5px 15px rgba(255, 79, 75, 0.4)',
    elevation: 9,
  },
  sosActionPressed: {
    backgroundColor: '#aa3942',
  },
  sosActionText: {
    color: COLORS.text,
    fontSize: 46,
    lineHeight: 52,
    fontWeight: '600',
    letterSpacing: 1,
  },
  sosActionHint: {
    color: '#ffe4e1',
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  silentToggle: {
    alignSelf: 'center',
    minWidth: 122,
    minHeight: 38,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2c4655',
    backgroundColor: '#081722',
  },
  silentToggleActive: {
    borderColor: '#6e512e',
    backgroundColor: COLORS.amberWash,
  },
  silentToggleTitle: {
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
  },
  contextPanel: {
    padding: 10,
    gap: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.raised,
  },
  contextPanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  contextPanelTitle: {
    color: COLORS.text,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
  },
  contextPanelSupport: {
    marginTop: 2,
    color: COLORS.subtle,
    fontSize: 11,
    lineHeight: 15,
  },
  contextMetricGrid: {
    flexDirection: 'row',
    gap: 6,
  },
  contextMetric: {
    flex: 1,
    minHeight: 56,
    padding: 7,
    gap: 3,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#2b4654',
    backgroundColor: '#071723',
  },
  contextMetricValue: {
    color: COLORS.text,
    fontSize: 17,
    lineHeight: 21,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  contextMetricLabel: {
    color: COLORS.subtle,
    fontSize: 9,
    lineHeight: 12,
  },
  contextPanelFootnote: {
    color: COLORS.subtle,
    fontSize: 10,
    lineHeight: 14,
  },
  homeFooter: {
    gap: 14,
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
  contextNote: {
    color: COLORS.subtle,
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 18,
  },
  inlineError: {
    color: '#ff9a9f',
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
    backgroundColor: COLORS.surface,
  },
  bottomNavItem: {
    flex: 1,
    minWidth: 0,
    minHeight: 52,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderRadius: 10,
  },
  bottomNavItemActive: {
    backgroundColor: '#112a35',
  },
  bottomNavLabel: {
    color: COLORS.subtle,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '600',
  },
  bottomNavLabelActive: {
    color: COLORS.red,
  },
  bottomNavLabelStatus: {
    color: COLORS.green,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  categoryCard: {
    width: '48.5%',
    minHeight: 112,
    padding: 13,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: '#0a1825',
  },
  categoryCardSelected: {
    borderColor: COLORS.cyan,
    backgroundColor: COLORS.raisedStrong,
  },
  categoryLabel: {
    color: COLORS.text,
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
  },
  categoryLabelSelected: {
    color: COLORS.cyan,
  },
  categoryDescription: {
    color: COLORS.subtle,
    fontSize: 12,
    lineHeight: 17,
  },
  categoryDescriptionSelected: {
    color: COLORS.muted,
  },
  categoryTaxonomyNote: {
    color: COLORS.subtle,
    textAlign: 'center',
    fontSize: 11,
    lineHeight: 16,
  },
  selectedCategoryRow: {
    minHeight: 64,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.raised,
  },
  selectedCategoryText: {
    flex: 1,
    gap: 2,
  },
  selectedCategoryValue: {
    color: COLORS.text,
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '700',
  },
  selectedCategoryEdit: {
    color: COLORS.cyan,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
  locationHeading: {
    flex: 1,
    gap: 2,
  },
  accuracyPill: {
    minHeight: 28,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#23654f',
    backgroundColor: '#0a2a27',
  },
  accuracyPillDemo: {
    borderColor: '#6e512e',
    backgroundColor: COLORS.amberWash,
  },
  accuracyPillText: {
    color: COLORS.green,
    fontSize: 9,
    lineHeight: 13,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  accuracyPillTextDemo: {
    color: COLORS.amber,
  },
  locationCard: {
    padding: 11,
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: '#0a1825',
  },
  locationAddress: {
    color: COLORS.text,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
  },
  locationCardFooter: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  updateLocationButton: {
    minHeight: 40,
    paddingHorizontal: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: '#102637',
  },
  updateLocationLabel: {
    color: COLORS.cyan,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '800',
  },
  locationPreview: {
    height: 128,
    overflow: 'hidden',
    position: 'relative',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#234356',
    backgroundColor: '#122635',
  },
  mapRoad: {
    position: 'absolute',
    backgroundColor: '#2e5261',
    opacity: 0.8,
  },
  mapRoadOne: {
    width: '140%',
    height: 3,
    left: '-20%',
    top: '40%',
    transform: [{ rotate: '-18deg' }],
  },
  mapRoadTwo: {
    width: '125%',
    height: 2,
    left: '-8%',
    top: '63%',
    transform: [{ rotate: '23deg' }],
  },
  mapRoadThree: {
    width: 3,
    height: '150%',
    left: '37%',
    top: '-25%',
    transform: [{ rotate: '20deg' }],
  },
  mapRoadFour: {
    width: 2,
    height: '160%',
    left: '72%',
    top: '-30%',
    transform: [{ rotate: '-31deg' }],
  },
  mapBlockOne: {
    position: 'absolute',
    width: 54,
    height: 26,
    left: 16,
    top: 17,
    borderRadius: 5,
    backgroundColor: '#1b3442',
  },
  mapBlockTwo: {
    position: 'absolute',
    width: 38,
    height: 33,
    right: 24,
    top: 58,
    borderRadius: 5,
    backgroundColor: '#1b3442',
  },
  mapBlockThree: {
    position: 'absolute',
    width: 48,
    height: 22,
    left: 88,
    bottom: 15,
    borderRadius: 5,
    backgroundColor: '#1b3442',
  },
  mapMarker: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: 30,
    height: 30,
    marginLeft: -15,
    marginTop: -15,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    backgroundColor: '#1677db40',
    borderWidth: 1,
    borderColor: '#3ea4ff',
  },
  mapMarkerCore: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#4caeff',
    borderWidth: 2,
    borderColor: '#e9f5ff',
  },
  mapPreviewTag: {
    position: 'absolute',
    right: 7,
    bottom: 7,
    minHeight: 24,
    paddingHorizontal: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 6,
    backgroundColor: '#06131ddd',
  },
  mapPreviewTagText: {
    color: COLORS.muted,
    fontSize: 8,
    lineHeight: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  mediaPlaceholder: {
    minHeight: 62,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#2a4553',
    backgroundColor: '#081722',
    opacity: 0.9,
  },
  mediaPlaceholderText: {
    flex: 1,
    gap: 2,
  },
  mediaPlaceholderTitle: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
  mediaPlaceholderDetail: {
    color: COLORS.subtle,
    fontSize: 10,
    lineHeight: 14,
  },
  mediaPlaceholderTag: {
    color: COLORS.subtle,
    fontSize: 9,
    lineHeight: 13,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    color: COLORS.text,
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '700',
  },
  fieldHelp: {
    color: COLORS.subtle,
    fontSize: 13,
    lineHeight: 18,
  },
  counterRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.raised,
  },
  counterValue: {
    color: COLORS.text,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
  },
  locationPanel: {
    minHeight: 76,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.raised,
  },
  locationPanelDemo: {
    borderColor: '#6e512e',
    backgroundColor: COLORS.amberWash,
  },
  locationPanelText: {
    flex: 1,
    gap: 3,
  },
  locationCoordinates: {
    color: COLORS.text,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  labelLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  characterCount: {
    color: COLORS.subtle,
    fontSize: 12,
    lineHeight: 17,
  },
  messageInput: {
    minHeight: 112,
    padding: 14,
    color: COLORS.text,
    fontSize: 16,
    lineHeight: 23,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.raised,
  },
  fieldError: {
    color: '#ff9a9f',
    fontSize: 13,
    lineHeight: 19,
  },
  announcement: {
    color: '#ffd1d4',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },
  reviewList: {
    gap: 1,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.line,
  },
  reviewRow: {
    minHeight: 70,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#1c3441',
  },
  reviewRowText: {
    flex: 1,
    gap: 2,
  },
  reviewRowLabel: {
    color: COLORS.subtle,
    fontSize: 12,
    lineHeight: 17,
  },
  reviewRowValue: {
    color: COLORS.text,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
  },
  transmissionHint: {
    minHeight: 58,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  transmissionHintOnline: {
    borderColor: '#2a5948',
    backgroundColor: COLORS.greenWash,
  },
  transmissionHintOffline: {
    borderColor: '#6e512e',
    backgroundColor: COLORS.amberWash,
  },
  transmissionHintText: {
    flex: 1,
    color: COLORS.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  primaryButton: {
    minHeight: 56,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderRadius: 13,
    backgroundColor: COLORS.red,
  },
  primaryButtonPressed: {
    backgroundColor: '#d74750',
  },
  primaryButtonLabel: {
    color: COLORS.text,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
  },
  secondaryButton: {
    minHeight: 52,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.raised,
  },
  secondaryButtonLabel: {
    color: COLORS.cyan,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
  },
  transmissionContent: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 30,
    gap: 12,
  },
  transmissionIntro: {
    alignItems: 'center',
    gap: 4,
  },
  transmissionTitle: {
    color: COLORS.text,
    textAlign: 'center',
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
  },
  transmissionSupport: {
    color: COLORS.muted,
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 18,
  },
  transmissionRings: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
  },
  transmissionRingOuter: {
    width: 196,
    height: 196,
    borderRadius: 98,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#17455c',
    boxShadow: '0px 0px 20px rgba(42, 185, 209, 0.16)',
    elevation: 5,
  },
  transmissionRingMiddle: {
    width: 166,
    height: 166,
    borderRadius: 83,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#1b6680',
  },
  transmissionRingInner: {
    width: 138,
    height: 138,
    borderRadius: 69,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#2c8faa',
  },
  transmissionCore: {
    width: 86,
    height: 86,
    borderRadius: 43,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#9e363c',
    borderWidth: 2,
    borderColor: '#f05b50',
    boxShadow: '0px 4px 13px rgba(217, 72, 74, 0.32)',
    elevation: 7,
  },
  transmissionCoreLabel: {
    color: COLORS.text,
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  transmissionState: {
    alignSelf: 'center',
    minHeight: 31,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  transmissionStateLabel: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  transmissionStateSupport: {
    color: COLORS.muted,
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: 14,
  },
  transmissionPanel: {
    padding: 14,
    gap: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: '#091a27',
  },
  transmissionRow: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#17303e',
  },
  transmissionRowLabel: {
    flex: 1,
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  transmissionRowValue: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
  queuePositionPanel: {
    padding: 14,
    gap: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.surface,
  },
  queuePositionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  queuePositionValue: {
    color: COLORS.green,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
  queueTrack: {
    height: 10,
    position: 'relative',
    justifyContent: 'center',
    borderRadius: 5,
    backgroundColor: '#162c38',
  },
  queueTrackFill: {
    height: 3,
    borderRadius: 2,
    backgroundColor: COLORS.cyan,
  },
  queueTrackDot: {
    position: 'absolute',
    left: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.cyan,
  },
  queueTrackDotMiddle: {
    position: 'absolute',
    left: '50%',
    width: 10,
    height: 10,
    marginLeft: -5,
    borderRadius: 5,
    backgroundColor: '#668797',
  },
  queueTrackDotEnd: {
    position: 'absolute',
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#668797',
  },
  queuePositionSupport: {
    color: COLORS.subtle,
    fontSize: 11,
    lineHeight: 16,
  },
  resultContent: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 30,
    justifyContent: 'flex-start',
    gap: 15,
  },
  resultLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 15,
  },
  resultIcon: {
    alignSelf: 'center',
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultTopline: {
    minHeight: 27,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  resultKicker: {
    color: COLORS.subtle,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '800',
    letterSpacing: 1.6,
  },
  resultStatusTag: {
    minHeight: 27,
    paddingHorizontal: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 7,
    borderWidth: 1,
  },
  resultStatusTagText: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  resultTitle: {
    color: COLORS.text,
    textAlign: 'left',
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
  },
  resultSupport: {
    color: COLORS.muted,
    textAlign: 'left',
    fontSize: 13,
    lineHeight: 19,
  },
  referencePanel: {
    padding: 17,
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2a5948',
    backgroundColor: COLORS.greenWash,
  },
  referenceLabel: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  referenceValue: {
    color: COLORS.green,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
    letterSpacing: 0.3,
    overflow: 'hidden',
    flexShrink: 1,
  },
  referenceMeta: {
    color: COLORS.subtle,
    fontSize: 11,
    lineHeight: 16,
  },
  savedPanel: {
    minHeight: 54,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.raised,
  },
  savedPanelText: {
    flex: 1,
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  detailLabel: {
    color: COLORS.subtle,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  resultSummary: {
    padding: 15,
    gap: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.raised,
  },
  resultSummaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  resultSummaryMeta: {
    color: COLORS.cyan,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
  },
  resultSummaryGrid: {
    gap: 11,
  },
  resultDetail: {
    minHeight: 26,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  resultDetailLabel: {
    width: 65,
    color: COLORS.subtle,
    fontSize: 12,
    lineHeight: 17,
  },
  resultDetailValue: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  resultMessage: {
    paddingTop: 10,
    gap: 4,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },
  resultMessageLabel: {
    color: COLORS.subtle,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  resultMessageValue: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  statusTimelinePanel: {
    padding: 15,
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.surface,
  },
  statusTimeline: {
    gap: 11,
  },
  statusStep: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  statusStepFuture: {
    opacity: 0.72,
  },
  statusStepMarker: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#1d2b34',
  },
  statusStepMarkerDone: {
    backgroundColor: COLORS.greenWash,
  },
  statusStepMarkerActive: {
    backgroundColor: COLORS.amberWash,
  },
  statusStepMarkerFuture: {
    backgroundColor: '#111e28',
    borderWidth: 1,
    borderColor: '#38505d',
  },
  statusStepText: {
    flex: 1,
    gap: 2,
  },
  statusStepLabel: {
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
  statusStepDetail: {
    color: COLORS.subtle,
    fontSize: 12,
    lineHeight: 17,
  },
  statusStepLabelFuture: {
    color: COLORS.muted,
  },
  statusStepDetailFuture: {
    color: COLORS.subtle,
  },
  dispatchNote: {
    minHeight: 52,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    borderLeftWidth: 2,
    borderLeftColor: COLORS.cyan,
    backgroundColor: '#0d222d',
  },
  dispatchNoteText: {
    flex: 1,
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 18,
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
    color: COLORS.cyan,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
  },
  emptyState: {
    flex: 1,
    minHeight: 260,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 12,
  },
  emptyTitle: {
    color: COLORS.text,
    textAlign: 'center',
    fontSize: 21,
    lineHeight: 28,
    fontWeight: '700',
  },
  emptySupport: {
    color: COLORS.muted,
    textAlign: 'center',
    fontSize: 15,
    lineHeight: 22,
  },
  pendingList: {
    gap: 10,
  },
  queueRow: {
    minHeight: 92,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.raised,
  },
  queueRowIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueRowBody: {
    flex: 1,
    gap: 3,
  },
  queueRowTitle: {
    color: COLORS.text,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
  },
  queueRowMeta: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  queueRowError: {
    color: '#ff9a9f',
    fontSize: 12,
    lineHeight: 17,
  },
  smallRetry: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: COLORS.surface,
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
