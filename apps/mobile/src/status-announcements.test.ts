import { describe, expect, it, vi } from 'vitest';

import {
  formatOperationsCount,
  getTransmissionPresentation,
  normalizeObservedStatus,
  observedStatusAnnouncement,
  queueStatusAnnouncement,
  reportStatusSummary,
  observedStatusForRecord,
  screenAfterQueueResult,
  screenForRootTab,
  selectProgressRecord,
  shouldAnnounceObservedStatus,
} from '../App';
import type { QueueRecord, QueueStatus } from './sos/types';

vi.mock('react-native', () => ({
  AccessibilityInfo: { announceForAccessibility: vi.fn() },
  Platform: { OS: 'web' },
  StyleSheet: { create: (styles: unknown) => styles },
}));
vi.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: { glyphMap: {} } }));
vi.mock('expo-status-bar', () => ({ StatusBar: () => null }));
vi.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
  SafeAreaView: ({ children }: { children: unknown }) => children,
}));
vi.mock('@react-native-community/netinfo', () => ({
  addEventListener: () => () => undefined,
  fetch: vi.fn(),
}));
vi.mock('expo-location', () => ({}));
vi.mock('expo-sqlite', () => ({}));

function queueRecord(
  clientReportId: string,
  status: QueueStatus,
  updatedAt: string,
): QueueRecord {
  return {
    clientReportId,
    payload: {
      clientReportId,
      emergencyType: 'FIRE',
      peopleCount: 1,
      reportedAt: updatedAt,
      latitude: 14.676,
      longitude: 121.0437,
    },
    status,
    retryCount: 0,
    createdAt: updatedAt,
    updatedAt,
  };
}

describe('mobile status announcements', () => {
  it('covers local persistence, transmission, and each queue result', () => {
    expect(queueStatusAnnouncement('PENDING', 'saving')).toMatch(/locally/i);
    expect(queueStatusAnnouncement('PENDING', 'transmitting')).toMatch(/transmitting/i);
    expect(queueStatusAnnouncement('SENT')).toMatch(/sent/i);
    expect(queueStatusAnnouncement('PENDING')).toMatch(/queued/i);
    expect(queueStatusAnnouncement('ERROR')).toMatch(/failed|retry/i);
  });

  it('announces only supported backend transitions and suppresses duplicate polling', () => {
    expect(normalizeObservedStatus('received')).toBe('RECEIVED');
    expect(normalizeObservedStatus('acknowledged')).toBe('VERIFIED');
    expect(observedStatusAnnouncement('RECEIVED')).toMatch(/received/i);
    expect(observedStatusAnnouncement('VERIFIED')).toMatch(/verified/i);
    expect(observedStatusAnnouncement('DISPATCHED')).toBeNull();

    const received = { clientReportId: 'client-1', status: 'RECEIVED' };
    expect(shouldAnnounceObservedStatus(null, received)).toBe(true);
    expect(shouldAnnounceObservedStatus(received, received)).toBe(false);
    expect(
      shouldAnnounceObservedStatus(received, {
        clientReportId: 'client-1',
        status: 'VERIFIED',
      }),
    ).toBe(true);
  });
});

describe('mobile status display', () => {
  it('keeps unknown citywide counts distinct from a real zero', () => {
    expect(formatOperationsCount(null)).toBe('—');
    expect(formatOperationsCount(0)).toBe('0');
    expect(formatOperationsCount(4)).toBe('4');
  });

  it('uses queue and connectivity state for retry guidance', () => {
    expect(getTransmissionPresentation('PENDING', false, false)).toMatchObject({
      title: 'Emergency report saved',
      stateLabel: 'QUEUED OFFLINE',
      savedValue: 'Saved locally',
      retryValue: 'Automatic on reconnection',
    });
    expect(getTransmissionPresentation('PENDING', false, true)).toMatchObject({
      title: 'Sending emergency report',
      stateLabel: 'SENDING REPORT',
    });
    expect(getTransmissionPresentation('ERROR', true, false)).toMatchObject({
      stateLabel: 'SEND FAILED',
      retryValue: 'Manual',
    });
    expect(getTransmissionPresentation('SENT', true, false)).toMatchObject({
      stateLabel: 'SENT TO OPERATIONS',
      retryValue: 'Not needed',
    });
    expect(getTransmissionPresentation('SENT', false, false)).toMatchObject({
      stateLabel: 'SENT TO OPERATIONS',
    });
    expect(getTransmissionPresentation(null, null, true)).toMatchObject({
      stateLabel: 'SAVING REPORT',
      savedValue: 'Saving',
    });
  });

  it('shows manual retry while online and automatic retry after reconnection while offline', () => {
    expect(getTransmissionPresentation('PENDING', true, false)).toMatchObject({
      stateSupport: 'Report saved locally and queued. Tap Retry now to try sending again.',
      retryValue: 'Manual',
    });
    expect(getTransmissionPresentation('PENDING', false, false)).toMatchObject({
      stateSupport: 'Report saved locally. It will retry when your connection returns.',
      retryValue: 'Automatic on reconnection',
    });
    expect(getTransmissionPresentation('PENDING', null, false)).toMatchObject({
      stateLabel: 'QUEUED',
      stateSupport: 'Report saved locally. Checking the connection before retry.',
      retryValue: 'Automatic on reconnection',
    });
  });

  it('uses matching operations readback for sent cloud status without inventing later states', () => {
    const sent = {
      ...queueRecord('client-587', 'SENT', '2026-09-24T10:00:00.000Z'),
      serverId: 587,
      serverReference: 'RQC-587',
    };
    const received = { id: '587', reference: 'RQC-587', status: 'RECEIVED' };
    const verified = { ...received, status: 'VERIFIED' };
    const mismatched = { id: '588', reference: 'RQC-588', status: 'VERIFIED' };

    expect(observedStatusForRecord(sent, received)).toBe('RECEIVED');
    expect(getTransmissionPresentation('SENT', false, false, observedStatusForRecord(sent, received))).toMatchObject({
      title: 'Report received',
      stateLabel: 'RECEIVED',
    });
    expect(getTransmissionPresentation('SENT', true, false, observedStatusForRecord(sent, verified))).toMatchObject({
      title: 'Report verified',
      stateLabel: 'VERIFIED',
    });
    expect(observedStatusForRecord(sent, mismatched)).toBeNull();
    expect(getTransmissionPresentation('SENT', true, false, 'DISPATCHED')).toMatchObject({
      title: 'Report sent',
      stateLabel: 'SENT TO OPERATIONS',
    });
  });

  it('does not claim live status when an operations read fails', () => {
    expect(reportStatusSummary('SUBMITTED', 'unavailable')).toBe(
      'Status could not be checked. The sent report remains saved on this device.',
    );
    expect(reportStatusSummary('SUBMITTED', 'idle', false)).toBe(
      'Sent to operations. Waiting for a status reference before checking.',
    );
    expect(reportStatusSummary('VERIFIED', 'unavailable')).toBe('Verified by the command center.');
  });
});

describe('mobile progress tab', () => {
  it('selects the newest persisted record regardless of delivery status', () => {
    const olderSent = queueRecord('sent', 'SENT', '2026-09-20T10:00:00.000Z');
    const newestError = queueRecord('error', 'ERROR', '2026-09-22T12:00:00.000Z');
    const middlePending = queueRecord('pending', 'PENDING', '2026-09-21T11:00:00.000Z');

    expect(selectProgressRecord([olderSent, newestError, middlePending])).toBe(newestError);
    expect(selectProgressRecord([olderSent, middlePending])).toBe(middlePending);
    expect(selectProgressRecord([])).toBeNull();
  });

  it('routes the three real tabs and blocks navigation while a send is active', () => {
    expect(screenForRootTab('sos', false)).toBe('home');
    expect(screenForRootTab('progress', false)).toBe('progress');
    expect(screenForRootTab('reports', false)).toBe('reports');
    expect(screenForRootTab('progress', true)).toBeNull();
    expect(screenForRootTab('reports', true)).toBeNull();
  });

  it('keeps a newly submitted SENT report on Progress instead of auto-opening the timeline', () => {
    expect(screenAfterQueueResult('SENT')).toBe('progress');
    expect(screenAfterQueueResult('PENDING')).toBe('result');
    expect(screenAfterQueueResult('ERROR')).toBe('result');
  });

  it('includes an immediately saved record until the refreshed queue catches up', () => {
    const older = queueRecord('older', 'SENT', '2026-09-23T10:00:00.000Z');
    const justSubmitted = queueRecord('newest', 'SENT', '2026-09-24T10:00:00.000Z');
    const staleCopy = queueRecord('same', 'PENDING', '2026-09-23T10:00:00.000Z');
    const refreshedCopy = queueRecord('same', 'SENT', '2026-09-24T10:00:00.000Z');

    expect(selectProgressRecord([older], justSubmitted)).toBe(justSubmitted);
    expect(selectProgressRecord([refreshedCopy], staleCopy)).toBe(refreshedCopy);
  });
});
