import * as React from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { SOS_HOME_ATMOSPHERE, SOS_HOME_COLORS } from './theme/sos-home-theme';

export function ResQCityScreenBackground({ children }: React.PropsWithChildren) {
  return (
    <View style={styles.canvas}>
      <View testID="mobile-atmosphere" pointerEvents="none" accessible={false} style={styles.atmosphere} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: { flex: 1, backgroundColor: SOS_HOME_COLORS.canvas },
  atmosphere: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    ...(Platform.OS === 'web'
      ? { backgroundImage: SOS_HOME_ATMOSPHERE }
      : { experimental_backgroundImage: SOS_HOME_ATMOSPHERE }),
  },
});
