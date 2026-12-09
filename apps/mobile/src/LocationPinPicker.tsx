import * as React from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, Text, View, type GestureResponderEvent, type ViewInstance } from 'react-native';

import { coordinatesAtMapPoint, LOCATION_MAP_SNAPSHOT, mapPointForCoordinates, randomMapCoordinates } from './location-map';
import type { LocationSnapshot } from './sos/location';
import { SOS_HOME_COLORS as COLORS } from './theme/sos-home-theme';

type Props = {
  location: LocationSnapshot;
  onPin: (latitude: number, longitude: number) => void;
  onDone: () => void;
};

/**
 * Lets the reporter place the report on the bundled Quezon City map by tapping it.
 * The whole snapshot is shown scaled to the panel width, so a tap maps straight back to coordinates.
 */
export function LocationPinPicker({ location, onPin, onDone }: Props) {
  const [side, setSide] = React.useState(0);
  const mapRef = React.useRef<ViewInstance>(null);
  const scale = side / LOCATION_MAP_SNAPSHOT.size;
  const point = mapPointForCoordinates(location.latitude, location.longitude);

  // Page coordinates are reported consistently on native and web; local ones are not, so measure the map instead.
  const pinAt = (event: GestureResponderEvent) => {
    const { pageX, pageY } = event.nativeEvent;
    if (!scale || !Number.isFinite(pageX) || !Number.isFinite(pageY)) return;
    mapRef.current?.measure((_x, _y, _width, _height, left, top) => {
      const coordinates = coordinatesAtMapPoint((pageX - left) / scale, (pageY - top) / scale);
      if (coordinates) onPin(coordinates.latitude, coordinates.longitude);
    });
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.help}>Tap the map to place this report. The pin is sent instead of device GPS.</Text>
      <Pressable
        ref={mapRef}
        testID="location-pin-map"
        accessibilityRole="button"
        accessibilityLabel="Map of Quezon City. Tap to pin the report location."
        accessibilityHint="Places the report at the tapped point"
        onLayout={(event) => setSide(event.nativeEvent.layout.width)}
        onPress={pinAt}
        style={[styles.map, { height: side || 280 }]}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {side ? (
            <Image
              source={require('./theme/assets/quezon-city-location-preview.png')}
              resizeMode="stretch"
              accessible={false}
              style={{ width: side, height: side }}
            />
          ) : null}
          {side && point ? (
            <View style={[styles.pin, { left: point.x * scale - 14, top: point.y * scale - 28 }]}>
              <MaterialCommunityIcons name="map-marker" size={28} color="#E5484D" />
            </View>
          ) : null}
          <Text style={styles.attribution}>© OpenMapTiles · © OpenStreetMap</Text>
        </View>
      </Pressable>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Random spot"
          accessibilityHint="Pins the report at a random point on the map, useful for spreading out demo reports"
          onPress={() => {
            const spot = randomMapCoordinates();
            onPin(spot.latitude, spot.longitude);
          }}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <MaterialCommunityIcons name="shuffle-variant" size={17} color={COLORS.text} />
          <Text style={styles.buttonLabel}>Random spot</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Done pinning"
          onPress={onDone}
          style={({ pressed }) => [styles.button, styles.buttonPrimary, pressed && styles.pressed]}
        >
          <MaterialCommunityIcons name="check" size={17} color="#FFFFFF" />
          <Text style={[styles.buttonLabel, styles.buttonPrimaryLabel]}>Done</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  help: { color: COLORS.secondary, fontSize: 13, lineHeight: 18, paddingHorizontal: 4 },
  map: { width: '100%', overflow: 'hidden', borderRadius: 10, backgroundColor: '#071521' },
  pin: { position: 'absolute', width: 28, height: 28 },
  attribution: { position: 'absolute', bottom: 3, right: 5, paddingHorizontal: 4, color: COLORS.secondary, backgroundColor: 'rgba(7, 9, 13, 0.88)', fontSize: 9, lineHeight: 13 },
  actions: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  button: { minHeight: 44, paddingHorizontal: 14, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.12)', backgroundColor: 'rgba(255, 255, 255, 0.04)' },
  buttonPrimary: { backgroundColor: '#1F6FD1', borderColor: '#1F6FD1' },
  buttonLabel: { color: COLORS.text, fontSize: 14, lineHeight: 19, fontWeight: '500' },
  buttonPrimaryLabel: { color: '#FFFFFF' },
  pressed: { opacity: 0.8 },
});
