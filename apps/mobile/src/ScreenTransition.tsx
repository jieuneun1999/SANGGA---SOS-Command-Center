import * as React from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet } from 'react-native';

import type { AppScreen } from './screen-transitions';

export function ScreenTransition({ screen, children }: React.PropsWithChildren<{ screen: AppScreen }>) {
  const [opacity] = React.useState(() => new Animated.Value(1));
  const [reduceMotion, setReduceMotion] = React.useState(true);
  const previousScreen = React.useRef(screen);

  React.useEffect(() => {
    let mounted = true;
    let preferenceChanged = false;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      preferenceChanged = true;
      setReduceMotion(enabled);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted && !preferenceChanged) setReduceMotion(enabled);
    }).catch(() => {});
    return () => { mounted = false; subscription.remove(); };
  }, []);

  React.useLayoutEffect(() => {
    const changed = previousScreen.current !== screen;
    previousScreen.current = screen;
    opacity.stopAnimation();
    if (reduceMotion || !changed) {
      opacity.setValue(1);
      return;
    }
    opacity.setValue(0.82);
    const transition = Animated.timing(opacity, {
      toValue: 1, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web',
    });
    transition.start();
    return () => transition.stop();
  }, [screen, reduceMotion, opacity]);

  return <Animated.View testID="screen-transition" style={[styles.screen, { opacity }]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({ screen: { flex: 1 } });
