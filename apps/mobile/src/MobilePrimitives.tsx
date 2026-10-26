import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { PropsWithChildren } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewProps } from 'react-native';

import { RC_COLORS, RC_MATERIAL, RC_RADII, RC_TYPOGRAPHY } from './theme/resqcity-theme';

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

export function MobileButton({ label, icon, onPress, tone = 'ordinary', loading = false, disabled = false }: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  tone?: 'ordinary' | 'emergency' | 'quiet' | 'link';
  loading?: boolean;
  disabled?: boolean;
}) {
  const blocked = loading || disabled;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ busy: loading, disabled: blocked }} disabled={blocked} onPress={onPress}
      style={({ pressed }) => [styles.button, tone === 'emergency' && styles.emergency,
        tone === 'quiet' && styles.quiet, tone === 'link' && styles.link,
        pressed && styles.pressed, blocked && styles.disabled]}>
      {icon || loading ? <View style={styles.iconSpacer} /> : null}
      <Text style={[styles.buttonLabel, tone === 'link' && styles.linkLabel]}>{loading ? 'Working…' : label}</Text>
      {loading ? <ActivityIndicator color={RC_MATERIAL.text} size="small" />
        : icon ? <MaterialCommunityIcons name={icon} size={21} color={RC_MATERIAL.text} /> : null}
    </Pressable>
  );
}

export function MobileSurface({ children, style, ...props }: PropsWithChildren<ViewProps>) {
  return <View {...props} style={[styles.surface, style]}>{children}</View>;
}

export function StatusTag({ label, color }: { label: string; color: string }) {
  return <View style={styles.statusTag}><Text style={[styles.statusText, { color }]}>{label}</Text></View>;
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52, paddingHorizontal: 18, borderRadius: RC_RADII.medium,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    backgroundColor: RC_COLORS.accentAction, borderWidth: 1, borderColor: RC_COLORS.actionBorder,
  },
  buttonLabel: { color: RC_MATERIAL.text, ...RC_TYPOGRAPHY.action, fontWeight: '600', flex: 1, textAlign: 'center' },
  iconSpacer: { width: 21 },
  emergency: { backgroundColor: RC_MATERIAL.sosSurface, borderColor: RC_MATERIAL.red },
  quiet: { backgroundColor: RC_MATERIAL.surface, borderColor: RC_MATERIAL.edge },
  link: { minHeight: 48, backgroundColor: 'transparent', borderWidth: 0 },
  linkLabel: { color: RC_MATERIAL.secondary, fontSize: 14, lineHeight: 20, fontWeight: '500' },
  pressed: { opacity: 0.88 },
  disabled: { opacity: 0.5 },
  surface: { backgroundColor: RC_MATERIAL.surface, borderWidth: 1, borderColor: RC_MATERIAL.edge, borderRadius: RC_RADII.medium },
  statusTag: { alignSelf: 'flex-start', maxWidth: '100%', paddingHorizontal: 7, paddingVertical: 3, borderRadius: RC_RADII.small, backgroundColor: RC_MATERIAL.raised },
  statusText: { ...RC_TYPOGRAPHY.caption, fontWeight: '600', flexShrink: 1 },
});
