import { StyleSheet, Text, View } from 'react-native';

import { MobileButton } from './MobilePrimitives';
import { SanggaMark, SanggaWordmark } from './SanggaBrand';
import { RC_MATERIAL, RC_V4 } from './theme/resqcity-theme';
import { gradient } from './theme/v4-material';

const CORE = gradient('radial-gradient(circle at 50% 35%, #18222E 0%, #0B1017 78%)', '#0E151E');

export type WelcomeSignal = { label: string; color: string };

/**
 * SANGGA Citizen V4 Welcome (design reference a-welcome). Preview only: it is not
 * mounted by App, adds no launch gate and no delay before SOS. When it appears in
 * normal launches is an open owner decision. The reference's "Sign in" link is
 * deliberately absent because citizen sign-in is an unconnected concept.
 */
export function WelcomeScreen({ signals, onContinue, onReports }: {
  signals: readonly WelcomeSignal[];
  onContinue: () => void;
  onReports: () => void;
}) {
  return (
    <View style={styles.screen}>
      <View style={styles.identity}>
        <View style={styles.rings}>
          <View style={[styles.ring, styles.ringOuter]} />
          <View style={[styles.ring, styles.ringInner]} />
          <View style={[styles.core, CORE]}>
            <SanggaMark size={64} />
          </View>
        </View>
        <View accessible accessibilityRole="header" accessibilityLabel="SANGGA Citizen" style={styles.wordmark}>
          <SanggaWordmark glyphHeight={28} />
          <View style={styles.underline} />
          <Text style={styles.descriptor}>CITIZEN</Text>
        </View>
        <Text style={styles.tagline}>Kasangga sa oras ng saklolo.</Text>
      </View>
      <View style={styles.footer}>
        <View style={styles.signals}>
          {signals.map((signal) => (
            <View key={signal.label} style={styles.signal}>
              <View style={[styles.dot, { backgroundColor: signal.color }]} />
              <Text style={styles.signalText}>{signal.label}</Text>
            </View>
          ))}
        </View>
        <MobileButton tall tone="emergency" label="Continue to SOS" onPress={onContinue} />
        <MobileButton tone="quiet" label="View saved reports" onPress={onReports} />
        <Text style={styles.note}>No account needed to send an SOS</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 24, paddingTop: 48, paddingBottom: 24, justifyContent: 'space-between' },
  identity: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 22 },
  rings: { width: 200, height: 200, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(38, 140, 255, 0.16)' },
  ringOuter: { width: 200, height: 200, borderRadius: 100 },
  ringInner: { width: 142, height: 142, borderRadius: 71, borderColor: 'rgba(38, 140, 255, 0.26)' },
  core: { width: 104, height: 104, borderRadius: 52, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: RC_V4.panelBorder },
  wordmark: { alignItems: 'center', gap: 10 },
  underline: { width: 200, height: 1, backgroundColor: 'rgba(38, 140, 255, 0.7)' },
  descriptor: { color: RC_MATERIAL.secondary, fontSize: 12, lineHeight: 15, fontWeight: '500', letterSpacing: 5.5, marginLeft: 5 },
  tagline: { color: RC_MATERIAL.secondary, fontSize: 17, lineHeight: 24, fontStyle: 'italic' },
  footer: { gap: 12 },
  signals: { flexDirection: 'row', justifyContent: 'center', gap: 18, marginBottom: 4 },
  signal: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  signalText: { color: RC_MATERIAL.secondary, fontSize: 13.5, lineHeight: 18 },
  note: { color: RC_MATERIAL.muted, fontSize: 13, lineHeight: 18, textAlign: 'center', marginTop: 4 },
});
