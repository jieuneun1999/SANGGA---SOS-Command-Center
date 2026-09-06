import { describe, expect, it, vi } from 'vitest';

import {
  normalizeObservedStatus,
  observedStatusAnnouncement,
  queueStatusAnnouncement,
  shouldAnnounceObservedStatus,
} from '../App';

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
