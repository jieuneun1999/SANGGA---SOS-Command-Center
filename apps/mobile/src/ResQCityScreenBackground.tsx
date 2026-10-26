import * as React from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { RC_ATMOSPHERE, RC_MATERIAL } from './theme/resqcity-theme';

export function ResQCityScreenBackground({ children }: React.PropsWithChildren) {
  return (
    <View style={styles.canvas}>
      <View testID="mobile-atmosphere" pointerEvents="none" accessible={false} style={styles.atmosphere} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: { flex: 1, backgroundColor: RC_MATERIAL.canvas },
  atmosphere: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    ...(Platform.OS === 'web'
      ? { backgroundImage: RC_ATMOSPHERE }
      : { experimental_backgroundImage: RC_ATMOSPHERE }),
  },
});
