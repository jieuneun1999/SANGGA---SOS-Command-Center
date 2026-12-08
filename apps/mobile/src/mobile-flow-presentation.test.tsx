import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { BottomNav, ReportsScreen, ResultScreen, TransmissionScreen } from '../App';
import {
  CITIZEN_LIFECYCLE_STAGES,
  type CitizenLifecycleStage,
  type CitizenReportStatusResponse,
  type QueueRecord,
  type QueueStatus,
} from './sos/types';


// Host doubles exercise presentation and disabled semantics, not native layout.
vi.mock('react-native', async () => {
  const { createElement } = await import('react');
  const host = (tag: string) => (props: Record<string, unknown>) => createElement(tag, {
    'aria-label': props.accessibilityLabel,
    'aria-disabled': (props.accessibilityState as { disabled?: boolean })?.disabled,
    'aria-selected': (props.accessibilityState as { selected?: boolean })?.selected,
    disabled: props.disabled,
  }, props.children as React.ReactNode);
  return {
    AccessibilityInfo: {}, AppState: { currentState: 'background' },
    Platform: { OS: 'web' }, StyleSheet: { create: (styles: unknown) => styles },
    View: host('div'), Text: host('span'), ScrollView: host('section'),
    Pressable: host('button'), ActivityIndicator: host('i'),
    useWindowDimensions: () => ({ width: 360, height: 740 }),
    Animated: { View: host('div'), Value: class { interpolate() { return 0; } } },
  };
});
vi.mock('@expo/vector-icons', async () => {
  const { createElement } = await import('react');
  const icon = Object.assign(({ name }: { name: string }) => createElement('i', { 'data-icon': name }), { glyphMap: {} });
  return { MaterialCommunityIcons: icon, Feather: icon };
});
vi.mock('expo-status-bar', () => ({ StatusBar: () => null }));
vi.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));
vi.mock('@react-native-community/netinfo', () => ({}));
vi.mock('expo-location', () => ({}));
vi.mock('expo-sqlite', () => ({}));

const noop = () => undefined;
function record(status: QueueStatus, id = 'synthetic-one'): QueueRecord {
  return {
    clientReportId: id, status, retryCount: 2,
    createdAt: '2026-10-26T10:00:00Z', updatedAt: '2026-10-26T10:05:00Z',
    payload: { clientReportId: id, emergencyType: 'MEDICAL', peopleCount: 2,
      latitude: 14.676, longitude: 121.0437, reportedAt: '2026-10-26T10:00:00Z',
      description: 'Synthetic presentation check' },
    ...(status === 'SENT' ? { serverId: 101, serverReference: 'TEST-ONLY-101', trackingToken: 'tok-101' } : {}),
  };
}
function statusResponse(
  id: number,
  reference: string,
  currentStage: CitizenLifecycleStage,
): CitizenReportStatusResponse {
  const rank = CITIZEN_LIFECYCLE_STAGES.indexOf(currentStage);
  return {
    sosReportId: id,
    sosReference: reference,
    emergencyType: 'MEDICAL',
    peopleCount: 2,
    reportedAt: '2026-10-26T10:00:00Z',
    receivedAt: rank >= 0 ? '2026-10-26T10:01:00Z' : null,
    currentStage,
    stages: CITIZEN_LIFECYCLE_STAGES.map((stage, index) => ({
      stage,
      reached: index <= rank,
      reachedAt: index <= rank && index !== 0 ? `2026-10-26T10:0${index}:00Z` : null,
    })),
    updatedAt: '2026-10-26T10:05:00Z',
  };
}
const transmissionProps = { isOnline: true, isSubmitting: false, onRetry: noop, onViewStatus: noop, onNew: noop, onHome: noop };
const reportsProps = { isOnline: true, isSubmitting: false, queueReadState: 'ready' as const, storeError: '', onRefresh: noop, onRetry: noop, onRetryAll: noop, onOpen: noop, onHome: noop };
const resultProps = { ...transmissionProps, storeError: '', observedReport: null, statusCheckedAt: null, statusReadState: 'idle' as const };
const button = (html: string, label: string) => html.match(new RegExp(`<button[^>]*aria-label="${label}"[^>]*>`))?.[0];

describe('transmission presentation boundaries', () => {
  it('keeps offline reports saved with a cloud and disables network retry', () => {
    const html = renderToStaticMarkup(<TransmissionScreen {...transmissionProps} record={record('PENDING')} isOnline={false} />);
    expect(html).toContain('Saved on this device');
    expect(html).toContain('data-icon="cloud"');
    expect(html).toContain('send automatically when you reconnect');
    expect(button(html, 'Retry now')).toContain(' disabled=""');
    expect(html).not.toContain('Verified');
  });
  it('enables manual retry only with known online connectivity and no active attempt', () => {
    for (const status of ['PENDING', 'ERROR'] as const) {
      const label = status === 'ERROR' ? 'Try again' : 'Retry now';
      expect(button(renderToStaticMarkup(<TransmissionScreen {...transmissionProps} record={record(status)} />), label)).not.toContain(' disabled=""');
      expect(button(renderToStaticMarkup(<TransmissionScreen {...transmissionProps} record={record(status)} isOnline={null} />), label)).toContain(' disabled=""');
      expect(button(renderToStaticMarkup(<TransmissionScreen {...transmissionProps} record={record(status)} isSubmitting />), label)).toContain(' disabled=""');
    }
  });
  it('offers status only for a sent report with a server identity', () => {
    expect(renderToStaticMarkup(<TransmissionScreen {...transmissionProps} record={record('SENT')} />)).toContain('View report status');
    const sent = { ...record('SENT'), serverId: undefined, serverReference: undefined };
    expect(renderToStaticMarkup(<TransmissionScreen {...transmissionProps} record={sent} />)).not.toContain('View report status');
  });
});

describe('saved report history states', () => {
  it('distinguishes loading and read failure from an empty device', () => {
    expect(renderToStaticMarkup(<ReportsScreen {...reportsProps} records={[]} />)).toContain('No saved reports');
    for (const queueReadState of ['checking', 'unavailable'] as const) {
      const html = renderToStaticMarkup(<ReportsScreen {...reportsProps} queueReadState={queueReadState} records={[]} />);
      expect(html).not.toContain('No saved reports');
      expect(html).toContain(queueReadState === 'checking' ? 'Checking saved reports' : 'Saved reports unavailable');
    }
  });
  it('shows Retry All only for multiple retryable records and never retries SENT', () => {
    const sent = record('SENT');
    const one = [sent, record('PENDING')];
    const multiple = [...one, record('ERROR', 'synthetic-two')];
    expect(button(renderToStaticMarkup(<ReportsScreen {...reportsProps} records={one} />), 'Retry all')).toBeUndefined();
    expect(button(renderToStaticMarkup(<ReportsScreen {...reportsProps} records={multiple} />), 'Retry all')).toBeDefined();
    expect(button(renderToStaticMarkup(<ReportsScreen {...reportsProps} records={multiple} isOnline={false} />), 'Retry all')).toContain(' disabled=""');
    const sentOnly = renderToStaticMarkup(<ReportsScreen {...reportsProps} records={[sent]} />);
    expect(sentOnly).toContain('TEST-ONLY-101');
    expect(sentOnly).not.toContain('Try again');
  });
});

describe('single selected-report status surface', () => {
  it('routes PENDING and ERROR to transmission without a lifecycle timeline', () => {
    for (const status of ['PENDING', 'ERROR'] as const) {
      const html = renderToStaticMarkup(<ResultScreen {...resultProps} record={record(status)} />);
      expect(html).toContain('This device: Saved');
      expect(html).not.toContain('Dispatched');
    }
  });
  it('does not display another report’s verification or timestamp', () => {
    const other = statusResponse(999, 'OTHER-REPORT', 'VERIFIED');
    const html = renderToStaticMarkup(<ResultScreen {...resultProps} record={record('SENT')} observedReport={other} statusCheckedAt="2020-01-01T00:00:00Z" />);
    expect(html).not.toContain('VERIFIED');
    expect(html).not.toContain('OTHER-REPORT');
    expect(html).not.toContain('Last successful check');
    expect(html).toContain('SUBMITTED');
    expect(html).toContain('Synthetic presentation check');
    expect(html).toContain('Accuracy unavailable');
  });
  it('shows matched verification while keeping future stages awaiting', () => {
    const confirmed = statusResponse(101, 'TEST-ONLY-101', 'VERIFIED');
    const html = renderToStaticMarkup(<ResultScreen {...resultProps} record={record('SENT')} observedReport={confirmed} statusCheckedAt="2026-10-26T10:05:00Z" />);
    expect(html).toContain('VERIFIED');
    expect(html).toContain('Last successful check');
    expect(html.match(/<span>Awaiting confirmation<\/span>/g)).toHaveLength(4);
    expect(html).toContain('Received by operations · time unavailable');
  });
  it('renders full 6-stage progression up to RESOLVED when confirmed by the citizen status API', () => {
    const resolved = statusResponse(101, 'TEST-ONLY-101', 'RESOLVED');
    const html = renderToStaticMarkup(<ResultScreen {...resultProps} record={record('SENT')} observedReport={resolved} statusCheckedAt="2026-10-26T10:06:00Z" />);
    expect(html).toContain('RESOLVED');
    expect(html).toContain('Response unit assigned');
    expect(html).toContain('Responders are on the way');
    expect(html).toContain('Responders arrived on scene');
    expect(html).toContain('Incident marked resolved');
    expect(html).not.toContain('Awaiting confirmation');
  });
  it('handles legacy local entries without trackingToken safely without fabricating status', () => {
    const legacyRecord = { ...record('SENT'), trackingToken: undefined };
    const html = renderToStaticMarkup(<ResultScreen {...resultProps} record={legacyRecord} />);
    expect(html).toContain('Status tracking unavailable for this legacy local entry');
    expect(html).not.toContain('Dispatched');
  });
});

it('keeps all root tab icons stable and exposes the selected and blocked states', () => {
  for (const active of ['sos', 'progress', 'reports'] as const) {
    const html = renderToStaticMarkup(<BottomNav active={active} disabled onHome={noop} onProgress={noop} onReports={noop} />);
    for (const icon of ['radiobox-marked', 'clock-outline', 'file-document-outline']) expect(html).toContain(`data-icon="${icon}"`);
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1);
    expect(html.match(/disabled=""/g)).toHaveLength(3);
  }
});
