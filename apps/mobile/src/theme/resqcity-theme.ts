const ACCENT_BRIGHT = '#159BFF';

export const RC_COLORS = {
  canvas: '#020B14',
  canvasElevated: '#03101D',
  surface1: '#061522',
  surface2: '#091C2D',
  surface3: '#0D2438',
  surfaceInteractive: '#0D2E4D',
  border: '#123A59',
  borderStrong: '#216B9B',
  text: '#F7FBFF',
  textMuted: '#B2C3D4',
  textSubtle: '#7F98AD',
  accent: ACCENT_BRIGHT,
  accentBright: ACCENT_BRIGHT,
  accentAction: '#0878D1',
  danger: '#D92D35',
  dangerBright: '#FF3B42',
  dangerWash: '#35151B',
  warning: '#F2AE3D',
  success: '#25C78B',
  successAction: '#16835E',
} as const;

/** Low-chroma mobile surfaces; semantic action and status colors stay in RC_COLORS. */
export const RC_MOBILE_SURFACES = {
  canvas: '#02070B',
  canvasElevated: '#030A10',
  surface1: '#040A10',
  surface2: '#060E15',
  surface3: '#09141D',
  surfaceInteractive: '#0B1823',
  border: '#0E1D29',
  borderStrong: '#142B3A',
  warningWash: '#171307',
  successWash: '#07150F',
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
  mobileSurfaces: RC_MOBILE_SURFACES,
  touch: RC_TOUCH,
  spacing: RC_SPACING,
  radii: RC_RADII,
  typography: RC_TYPOGRAPHY,
} as const;

export type ResQCityTheme = typeof RESQCITY_THEME;
