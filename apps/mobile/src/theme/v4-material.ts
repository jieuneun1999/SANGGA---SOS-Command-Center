import { Platform, type ViewStyle } from 'react-native';

/**
 * Applies a CSS gradient over an opaque fallback colour. React Native's native
 * renderer supports linear and radial gradients through experimental_backgroundImage;
 * conic gradients are web-only, so native keeps the fallback colour.
 */
export function gradient(image: string, fallback: string): ViewStyle {
  if (Platform.OS === 'web') return { backgroundColor: fallback, backgroundImage: image } as ViewStyle;
  if (image.startsWith('conic-gradient')) return { backgroundColor: fallback };
  return { backgroundColor: fallback, experimental_backgroundImage: image } as ViewStyle;
}
