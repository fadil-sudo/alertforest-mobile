// Token desain AlertForest — dari Figma Design System (lihat blueprint §5).
// Keputusan 16 Des 2026: primary resmi #064E3B + varian permukaan layar #006855.
export const colors = {
  forestGreen: '#064E3B',      // Primary resmi
  forestSurface: '#006855',    // Varian permukaan/header layar
  leafGreen: '#15803D',        // Secondary
  warning: '#FFB800',
  alert: '#FF6B00',
  critical: '#E52421',
  surface: '#F4F3ED',
  border: '#E5E7EB',
  secondaryNeutral: '#647488',
  text: '#17211D',
  backgroundDark: '#081F17',
  backgroundMint: '#E7F3EC',
  white: '#FFFFFF',
} as const;

export const riskColors = {
  low: colors.leafGreen,
  moderate: colors.warning,
  critical: colors.critical,
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 9999 } as const;

export const typography = {
  display: { fontSize: 32, fontWeight: '700' },
  h1: { fontSize: 28, fontWeight: '700' },
  h2: { fontSize: 24, fontWeight: '600' },
  h3: { fontSize: 20, fontWeight: '600' },
  body: { fontSize: 16, fontWeight: '400' },
  bodySmall: { fontSize: 14, fontWeight: '400' },
  caption: { fontSize: 12, fontWeight: '500' },
  label: { fontSize: 11, fontWeight: '500' },
  overline: { fontSize: 10, fontWeight: '500' },
} as const;

// Font resmi: Plus Jakarta Sans (UI), Inter (wordmark), IBM Plex Sans (data).
export const fonts = {
  ui: 'PlusJakartaSans',
  wordmark: 'Inter',
  data: 'IBMPlexSans',
} as const;
