import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { PropsWithChildren } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewProps } from 'react-native';

import { RC_MATERIAL, RC_TYPOGRAPHY, RC_V4 } from './theme/resqcity-theme';
import { gradient } from './theme/v4-material';

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

const PANEL = gradient(RC_V4.panel, RC_V4.panelFallback);
const FILL = {
  ordinary: gradient(RC_V4.primary, RC_V4.primaryFallback),
  emergency: gradient(RC_V4.emergency, RC_V4.emergencyFallback),
} as const;

export function MobileButton({ label, icon, onPress, tone = 'ordinary', loading = false, disabled = false, tall = false }: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  tone?: 'ordinary' | 'emergency' | 'quiet' | 'link';
  loading?: boolean;
  disabled?: boolean;
  tall?: boolean;
}) {
  const blocked = loading || disabled;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ busy: loading, disabled: blocked }} disabled={blocked} onPress={onPress}
      style={({ pressed }) => [styles.button, (tone === 'ordinary' || tone === 'emergency') && FILL[tone],
        tone === 'emergency' && styles.emergency, tone === 'quiet' && styles.quiet, tone === 'link' && styles.link,
        tall && styles.tall, pressed && styles.pressed, blocked && styles.disabled]}>
      {loading ? <ActivityIndicator color={RC_MATERIAL.text} size="small" />
        : icon ? <MaterialCommunityIcons name={icon} size={20} color={tone === 'link' ? RC_MATERIAL.secondary : RC_MATERIAL.text} /> : null}
      <Text style={[styles.buttonLabel, tone === 'link' && styles.linkLabel]}>{loading ? 'Working…' : label}</Text>
    </Pressable>
  );
}

/** Translucent V4 graphite panel. The opaque fallback colour is the base layer on every platform. */
export function MobileSurface({ children, style, ...props }: PropsWithChildren<ViewProps>) {
  return <View {...props} style={[styles.surface, PANEL, style]}>{children}</View>;
}

/** Dot-and-text state tag. Colour is never the only signal: the label carries the state. */
export function StatusTag({ label, color }: { label: string; color: string }) {
  return (
    <View style={styles.statusTag}>
      <View style={[styles.statusDot, { backgroundColor: color }]} />
      <Text style={[styles.statusText, { color }]}>{label.toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 54, paddingHorizontal: 18, borderRadius: 14,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: RC_V4.primaryFallback, borderWidth: 1, borderColor: RC_V4.primaryBorder,
  },
  tall: { minHeight: 58 },
  buttonLabel: { color: RC_MATERIAL.text, fontSize: 16, lineHeight: 22, fontWeight: '600', textAlign: 'center', flexShrink: 1 },
  emergency: { backgroundColor: RC_V4.emergencyFallback, borderColor: RC_V4.emergencyBorder },
  quiet: { backgroundColor: RC_MATERIAL.surface, borderColor: RC_V4.secondaryBorder },
  link: { minHeight: 48, backgroundColor: 'transparent', borderWidth: 0 },
  linkLabel: { color: RC_MATERIAL.secondary, fontSize: 14, lineHeight: 20, fontWeight: '500' },
  pressed: { opacity: 0.88 },
  disabled: { opacity: 0.5 },
  surface: { backgroundColor: RC_V4.panelFallback, borderWidth: 1, borderColor: RC_V4.panelBorder, borderTopColor: 'rgba(255, 255, 255, 0.10)', borderRadius: 16 },
  statusTag: { alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { ...RC_TYPOGRAPHY.caption, fontWeight: '600', letterSpacing: 1.3, flexShrink: 1 },
});
