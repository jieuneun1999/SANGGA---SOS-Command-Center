export const RC_MATERIAL = {
  canvas: '#07090D',
  surface: '#0B0E13',
  raised: '#10141A',
  edge: '#1A2028',
  text: '#F5F7FB',
  secondary: '#B6C1D0',
  muted: '#8594A7',
  blue: '#268CFF',
  red: '#E23842',
  critical: '#FF4650',
  sosSurface: '#CB2030',
  warning: '#D9A34A',
  success: '#55B896',
} as const;

export const RC_ATMOSPHERE = [
  'radial-gradient(ellipse 90% 34% at 24% 18%, rgba(4, 29, 48, 0.65) 0%, rgba(4, 23, 39, 0.36) 36%, rgba(7, 9, 13, 0) 80%)',
  'radial-gradient(ellipse 85% 30% at 18% 68%, rgba(3, 26, 44, 0.64) 0%, rgba(4, 20, 35, 0.30) 38%, rgba(7, 9, 13, 0) 80%)',
  'radial-gradient(ellipse 70% 28% at 88% 86%, rgba(4, 22, 36, 0.40) 0%, rgba(7, 9, 13, 0) 78%)',
].join(', ');

const ACCENT_SYSTEM = RC_MATERIAL.blue;
const ACCENT_BRIGHT = RC_MATERIAL.blue;

export const RC_COLORS = {
  canvas: RC_MATERIAL.canvas,
  canvasElevated: '#090D13',
  surface1: RC_MATERIAL.surface,
  surface2: RC_MATERIAL.raised,
  surface3: '#151B23',
  surfaceInteractive: '#14202D',
  border: RC_MATERIAL.edge,
  borderStrong: '#2B3F55',
  text: RC_MATERIAL.text,
  textMuted: RC_MATERIAL.secondary,
  textSubtle: RC_MATERIAL.muted,
  accent: ACCENT_SYSTEM,
  accentBright: ACCENT_BRIGHT,
  accentAction: '#123C72',
  actionBorder: '#255488',
  danger: '#D92D35',
  dangerBright: RC_MATERIAL.critical,
  dangerWash: '#251219',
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
  action: { fontSize: 15, lineHeight: 22 },
  display: { fontSize: 42, lineHeight: 50 },
  screenTitle: { fontSize: 26, lineHeight: 32 },
  sectionTitle: { fontSize: 19, lineHeight: 26 },
  body: { fontSize: 16, lineHeight: 24 },
  bodySmall: { fontSize: 14, lineHeight: 20 },
  metadata: { fontSize: 13, lineHeight: 18 },
  caption: { fontSize: 12, lineHeight: 16 },
} as const;

/** SANGGA Citizen V4 (docs/design/sangga-citizen-v4/README.md, Design tokens). Shared with Command V4. */
export const RC_V4 = {
  panel: 'linear-gradient(180deg, rgba(20, 29, 40, 0.55) 0%, rgba(11, 16, 23, 0.55) 100%)',
  panelFallback: '#0E151E',
  panelBorder: 'rgba(255, 255, 255, 0.07)',
  panelHighlight: 'rgba(255, 255, 255, 0.04)',
  tile: 'rgba(255, 255, 255, 0.025)',
  tileBorder: 'rgba(255, 255, 255, 0.07)',
  hairline: 'rgba(255, 255, 255, 0.06)',
  primary: 'linear-gradient(180deg, #2367C6 0%, #1A55A8 100%)',
  primaryFallback: '#1F5EB7',
  primaryBorder: 'rgba(120, 170, 255, 0.30)',
  emergency: 'linear-gradient(180deg, #D7303D 0%, #B51B29 100%)',
  emergencyFallback: '#C6252F',
  emergencyBorder: 'rgba(255, 120, 130, 0.35)',
  secondary: 'rgba(255, 255, 255, 0.03)',
  secondaryBorder: 'rgba(255, 255, 255, 0.10)',
  selection: '#268CFF',
  selectionFill: 'rgba(38, 140, 255, 0.10)',
  selectionBorder: 'rgba(38, 140, 255, 0.55)',
  linkBlue: '#7AB8FF',
  sent: '#55B896',
  waiting: '#D9A34A',
  failed: '#FF6A72',
  inProgress: '#5AA9FF',
  // Refined crimson core: deep, low-gloss red that keeps white SOS type legible edge to edge.
  sosDome: 'radial-gradient(circle at 50% 30%, #DE3D49 0%, #C6283A 46%, #A51B2C 80%, #8C1523 100%)',
  sosDomeFallback: '#C2283A',
  // Restrained matte housing; the ring is a hairline in the same crimson family, not a contrasting chrome rim.
  sosHousing: 'radial-gradient(circle at 50% 42%, #151B23 0%, #0D1218 72%, #0A0E13 100%)',
  sosRim: 'linear-gradient(180deg, rgba(255, 128, 136, 0.55) 0%, rgba(150, 28, 42, 0.85) 55%, rgba(92, 14, 24, 0.95) 100%)',
  type: {
    title: { fontSize: 28, lineHeight: 34, fontWeight: '600', letterSpacing: -0.56 },
    body: { fontSize: 15, lineHeight: 22 },
    meta: { fontSize: 13, lineHeight: 18 },
    eyebrow: { fontSize: 11, lineHeight: 14, fontWeight: '600', letterSpacing: 1.76 },
  },
} as const;

export const RESQCITY_THEME = {
  material: RC_MATERIAL,
  atmosphere: RC_ATMOSPHERE,
  v4: RC_V4,
  colors: RC_COLORS,
  touch: RC_TOUCH,
  spacing: RC_SPACING,
  radii: RC_RADII,
  typography: RC_TYPOGRAPHY,
} as const;

export type ResQCityTheme = typeof RESQCITY_THEME;
