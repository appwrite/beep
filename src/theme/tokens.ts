/**
 * Appwrite console colour tokens (Pink design system), light and dark.
 * Names follow the console's CSS variables: `--bgcolor-neutral-primary` is `background.primary`.
 */

const neutral = {
  0: '#FFFFFF',
  25: '#FAFAFB',
  40: '#F4F4F7',
  50: '#EDEDF0',
  100: '#E4E4E7',
  200: '#D8D8DB',
  250: '#C3C3C6',
  300: '#ADADB0',
  400: '#97979B',
  500: '#818186',
  600: '#6C6C71',
  700: '#56565C',
  750: '#414146',
  800: '#2D2D31',
  850: '#1D1D21',
  900: '#19191C',
};

export const pink = {
  500: '#FD366E',
  600: '#CA2B58',
  700: '#982042',
} as const;

const light = {
  background: {
    default: neutral[25],
    primary: neutral[0],
    secondary: neutral[40],
    tertiary: neutral[50],
    accent: pink[500],
    /** Critical severity: a solid red, deeper than the error tint, that white text reads on. */
    critical: '#D92D20',
    error: '#FF453A',
    errorWeak: 'rgba(255, 69, 58, 0.12)',
    successWeak: 'rgba(16, 185, 129, 0.16)',
    warningWeak: 'rgba(254, 124, 67, 0.16)',
    neutralWeak: 'rgba(25, 25, 28, 0.06)',
  },
  foreground: {
    primary: neutral[800],
    secondary: neutral[700],
    tertiary: neutral[600],
    weak: neutral[200],
    accent: pink[500],
    onAccent: neutral[0],
    error: '#B31212',
    success: '#0A714F',
    warning: '#61250A',
  },
  border: {
    neutral: neutral[50],
    strong: neutral[200],
    error: 'rgba(255, 69, 58, 0.32)',
  },
  overlay: {
    pressed: 'rgba(25, 25, 28, 0.04)',
  },
  /** What cards sit on and what sits inside them. Light mode outlines a card; dark mode lifts it with its fill. */
  surface: {
    card: neutral[0],
    /** A tile on a card: a step darker than the card in light mode, a step lighter in dark mode. */
    nested: neutral[40],
    raised: neutral[40],
    edge: neutral[50],
  },
  /**
   * An alert's severity, as a tinted pill: blue, amber, orange and solid red, the console's colors for the levels.
   * Only critical is solid, because only critical rings through silent mode.
   */
  severity: {
    info: { background: 'rgba(59, 130, 246, 0.12)', foreground: '#1D4ED8' },
    warning: { background: 'rgba(245, 158, 11, 0.16)', foreground: '#92400E' },
    error: { background: 'rgba(249, 115, 22, 0.14)', foreground: '#9A3412' },
    critical: { background: '#D92D20', foreground: neutral[0] },
  },
  chart: {
    line: pink[500],
    /** The period before, drawn dashed under the line. */
    comparison: neutral[250],
    grid: neutral[50],
    label: neutral[500],
    /** The rule under the finger while scrubbing. */
    cursor: neutral[200],
    /** Stand-in marks while a chart's data loads. */
    skeleton: neutral[100],
    /** Solid fills for the severity pills' hues, for marks too small to carry a tint and a label. */
    severity: {
      info: '#3B82F6',
      warning: '#F59E0B',
      error: '#F97316',
      critical: '#D92D20',
    },
  },
};

export type Palette = typeof light;

const dark: Palette = {
  background: {
    default: neutral[900],
    primary: neutral[850],
    secondary: neutral[800],
    tertiary: neutral[800],
    accent: pink[500],
    critical: '#D92D20',
    error: '#FF453A',
    errorWeak: 'rgba(255, 69, 58, 0.16)',
    successWeak: 'rgba(16, 185, 129, 0.12)',
    warningWeak: 'rgba(254, 124, 67, 0.12)',
    neutralWeak: 'rgba(255, 255, 255, 0.08)',
  },
  foreground: {
    primary: neutral[50],
    secondary: neutral[250],
    tertiary: neutral[400],
    weak: neutral[600],
    accent: pink[500],
    onAccent: neutral[0],
    error: '#FF453A',
    success: '#34D399',
    warning: '#FE7C43',
  },
  border: {
    neutral: neutral[800],
    strong: neutral[750],
    error: 'rgba(255, 69, 58, 0.32)',
  },
  overlay: {
    pressed: 'rgba(255, 255, 255, 0.08)',
  },
  surface: {
    card: neutral[850],
    nested: '#242427',
    raised: neutral[800],
    edge: 'transparent',
  },
  severity: {
    info: { background: 'rgba(96, 165, 250, 0.16)', foreground: '#93C5FD' },
    warning: { background: 'rgba(251, 191, 36, 0.14)', foreground: '#FCD34D' },
    error: { background: 'rgba(251, 146, 60, 0.16)', foreground: '#FDBA74' },
    critical: { background: '#D92D20', foreground: neutral[0] },
  },
  chart: {
    line: pink[500],
    comparison: neutral[600],
    grid: 'rgba(255, 255, 255, 0.07)',
    label: neutral[400],
    cursor: 'rgba(255, 255, 255, 0.24)',
    skeleton: neutral[800],
    severity: {
      info: '#60A5FA',
      warning: '#FBBF24',
      error: '#FB923C',
      critical: '#D92D20',
    },
  },
};

export const palettes = { light, dark };

/** Font families embedded by the expo-font config plugin; iOS resolves them by family name. */
export const fonts = {
  brand: 'Aeonik Pro',
  mono: 'Source Code Pro',
} as const;

export const space = {
  xxs: 4,
  xs: 6,
  s: 8,
  m: 12,
  l: 16,
  xl: 20,
  xxl: 32,
} as const;

export const radius = {
  xs: 6,
  s: 8,
  m: 12,
  l: 20,
  xl: 24,
} as const;
