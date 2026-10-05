const ACCENT_SYSTEM = '#159BFF';
const ACCENT_BRIGHT = '#22B7FF';

export const RC_COLORS = {
  canvas: '#020914',
  canvasElevated: '#03111E',
  surface1: '#06131F',
  surface2: '#091A28',
  surface3: '#0C2231',
  surfaceInteractive: '#102B3F',
  border: '#153448',
  borderStrong: '#17679F',
  text: '#F7FBFF',
  textMuted: '#B2C3D4',
  textSubtle: '#7F98AD',
  accent: ACCENT_SYSTEM,
  accentBright: ACCENT_BRIGHT,
  accentAction: '#0878D1',
  danger: '#D92D35',
  dangerBright: '#FF3B42',
  dangerWash: '#35151B',
  warning: '#D9A34A',
  warningWash: '#2A200E',
  success: '#55B896',
  successAction: '#2A896F',
  successWash: '#0D2B22',
} as const;

export const RC_TOUCH = {
  min: 48,
} as const;

export const RC_SPACING = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
} as const;

export const RC_RADII = {
  small: 8,
  medium: 12,
  large: 16,
  xlarge: 20,
  pill: 999,
} as const;

export const RC_TYPOGRAPHY = {
  display: { fontSize: 42, lineHeight: 50 },
  screenTitle: { fontSize: 26, lineHeight: 32 },
  sectionTitle: { fontSize: 19, lineHeight: 26 },
  body: { fontSize: 16, lineHeight: 24 },
  bodySmall: { fontSize: 14, lineHeight: 20 },
  metadata: { fontSize: 13, lineHeight: 18 },
  caption: { fontSize: 12, lineHeight: 16 },
} as const;

export const RESQCITY_THEME = {
  colors: RC_COLORS,
  touch: RC_TOUCH,
  spacing: RC_SPACING,
  radii: RC_RADII,
  typography: RC_TYPOGRAPHY,
} as const;

export type ResQCityTheme = typeof RESQCITY_THEME;
