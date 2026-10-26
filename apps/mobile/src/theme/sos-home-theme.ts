export const SOS_HOME_COLORS = {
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

export const SOS_HOME_ATMOSPHERE = [
  'radial-gradient(ellipse 90% 34% at 24% 18%, rgba(4, 29, 48, 0.65) 0%, rgba(4, 23, 39, 0.36) 36%, rgba(7, 9, 13, 0) 80%)',
  'radial-gradient(ellipse 85% 30% at 18% 68%, rgba(3, 26, 44, 0.64) 0%, rgba(4, 20, 35, 0.30) 38%, rgba(7, 9, 13, 0) 80%)',
  'radial-gradient(ellipse 70% 28% at 88% 86%, rgba(4, 22, 36, 0.40) 0%, rgba(7, 9, 13, 0) 78%)',
].join(', ');
