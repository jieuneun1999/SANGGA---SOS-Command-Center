import * as React from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image, StyleSheet, Text, View } from 'react-native';

import { getLocationMapViewport } from './location-map';
import type { LocationSnapshot } from './sos/location';
import { SOS_HOME_COLORS as COLORS } from './theme/sos-home-theme';

export function LocationMapPreview({ location, compact }: { location: LocationSnapshot; compact: boolean }) {
  const [width, setWidth] = React.useState(0);
  const [imageFailed, setImageFailed] = React.useState(false);
  const height = compact ? 88 : 136;
  const viewport = getLocationMapViewport(location.latitude, location.longitude, width, height);
  const available = viewport !== null && !imageFailed;

  return (
    <View testID="location-map-preview" onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      accessible accessibilityRole="image"
      accessibilityLabel={available
        ? `${location.isDemo ? 'Demo area' : 'Location'} map preview. Read only. Halo is a location highlight, not measured GPS accuracy.`
        : 'Map preview unavailable for this location. Coordinates are shown below.'}
      style={[styles.map, { height }]}>
      <View pointerEvents="none" accessible={false} style={styles.visual}>
        {available ? <>
          <Image source={require('./theme/assets/quezon-city-location-preview.png')}
            onError={() => setImageFailed(true)} resizeMode="stretch" accessible={false}
            style={{ position: 'absolute', left: viewport.left, top: viewport.top, width: viewport.imageSize, height: viewport.imageSize }} />
          <View style={styles.markerCenter}>
            <View style={styles.haloOuter} />
            <View style={styles.haloInner} />
            <View style={styles.marker}><View style={styles.markerCore} /></View>
          </View>
        </> : <View style={styles.fallback}>
          <MaterialCommunityIcons name="map-marker-off-outline" size={22} color={COLORS.muted} />
          <Text style={styles.fallbackText}>{width === 0 ? 'Loading map preview' : 'Map preview unavailable'}</Text>
        </View>}
        <View style={styles.badge}><Text style={styles.badgeText}>{location.isDemo ? 'Demo area preview' : 'Location preview'}</Text></View>
      </View>
      {available ? <Text style={styles.attribution}>© OpenMapTiles · © OpenStreetMap</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  map: { overflow: 'hidden', borderRadius: 10, backgroundColor: '#071521' },
  visual: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  markerCenter: { position: 'absolute', top: '50%', left: '50%', alignItems: 'center', justifyContent: 'center' },
  haloOuter: { position: 'absolute', width: 88, height: 88, borderRadius: 44, backgroundColor: 'rgba(16, 126, 240, 0.12)' },
  haloInner: { position: 'absolute', width: 58, height: 58, borderRadius: 29, backgroundColor: 'rgba(16, 126, 240, 0.20)' },
  marker: { position: 'absolute', width: 24, height: 24, borderRadius: 12, backgroundColor: '#087BD8', borderWidth: 2, borderColor: '#50B8FF', alignItems: 'center', justifyContent: 'center' },
  markerCore: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#F5F7FB' },
  badge: { position: 'absolute', top: 7, left: 8, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 5, backgroundColor: 'rgba(7, 9, 13, 0.88)' },
  badgeText: { color: COLORS.secondary, fontSize: 10, lineHeight: 14 },
  attribution: { position: 'absolute', bottom: 3, right: 5, paddingHorizontal: 4, color: COLORS.secondary, backgroundColor: 'rgba(7, 9, 13, 0.88)', fontSize: 9, lineHeight: 13 },
  fallback: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 5 },
  fallbackText: { color: COLORS.secondary, fontSize: 12, lineHeight: 17 },
});
