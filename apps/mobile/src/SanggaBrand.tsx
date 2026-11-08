import { Image, StyleSheet, Text, View } from 'react-native';

import { RC_MATERIAL } from './theme/resqcity-theme';

// Raster copies of the committed Command Center vectors; see theme/assets/brand/SOURCE.md.
// Required at render time so non-bundler test runners never load the PNGs.
const MARK_RATIO = 166 / 180;
const WORDMARK_RATIO = 576 / 180;
// The wordmark viewBox pads the SANGGA glyphs; they occupy y 47 to 112 of 180.
const GLYPH_TOP = 47 / 180;
const GLYPH_BOTTOM = 112 / 180;

export function SanggaMark({ size = 28 }: { size?: number }) {
  return <Image source={size > 40 ? require('./theme/assets/brand/sangga-mark-hero.png') : require('./theme/assets/brand/sangga-mark.png')} accessible={false} resizeMode="contain" style={{ width: size * MARK_RATIO, height: size }} />;
}

/** Sized by the visible glyph height; the padded viewBox is cropped with negative margins. */
export function SanggaWordmark({ glyphHeight = 16 }: { glyphHeight?: number }) {
  const height = glyphHeight / (GLYPH_BOTTOM - GLYPH_TOP);
  return (
    <Image source={height > 48 ? require('./theme/assets/brand/sangga-wordmark-hero.png') : require('./theme/assets/brand/sangga-wordmark.png')} accessible={false} resizeMode="contain"
      style={{ width: height * WORDMARK_RATIO, height, marginTop: -height * GLYPH_TOP, marginBottom: -height * (1 - GLYPH_BOTTOM), marginLeft: -height * 0.06 }} />
  );
}

/** SANGGA / CITIZEN lockup. The descriptor is live text so it scales with the wordmark. */
export function SanggaCitizenLockup({ scale = 1 }: { scale?: number }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="SANGGA Citizen" style={[styles.lockup, { gap: 10 * scale }]}>
      <SanggaMark size={34 * scale} />
      <View style={[styles.text, { gap: 5 * scale }]}>
        <SanggaWordmark glyphHeight={17 * scale} />
        <Text style={[styles.descriptor, { fontSize: 10 * scale, lineHeight: 12 * scale, letterSpacing: 4 * scale, marginLeft: 2 * scale }]}>CITIZEN</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lockup: { flexDirection: 'row', alignItems: 'center' },
  text: { justifyContent: 'center' },
  descriptor: { color: RC_MATERIAL.secondary, fontWeight: '500' },
});
