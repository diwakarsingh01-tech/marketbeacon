/**
 * MarketBeacon Pro — Design Token System
 * Single source of truth for JS/TS consumers; CSS variables live in src/index.css.
 */

export const lightColors = {
  brand: {
    primary: '#047857',
    primaryHover: '#065f46',
    primaryLight: 'rgba(4, 120, 87, 0.1)',
    primaryBorder: 'rgba(4, 120, 87, 0.25)',
    secondary: '#1d4ed8',
    secondaryHover: '#1e40af',
    secondaryLight: 'rgba(29, 78, 216, 0.1)',
    accent: '#b45309',
    accentHover: '#92400e',
    accentLight: 'rgba(180, 83, 9, 0.1)',
    danger: '#b91c1c',
    dangerHover: '#991b1b',
    dangerLight: 'rgba(185, 28, 28, 0.1)',
    purple: '#7c3aed',
    purpleHover: '#6d28d9',
  },
  semantic: {
    success: '#047857',
    successHover: '#065f46',
    successLight: 'rgba(4, 120, 87, 0.1)',
    info: '#1d4ed8',
    infoHover: '#1e40af',
    infoLight: 'rgba(29, 78, 216, 0.1)',
    warning: '#b45309',
    warningHover: '#92400e',
    warningLight: 'rgba(180, 83, 9, 0.1)',
    danger: '#b91c1c',
    dangerHover: '#991b1b',
    dangerLight: 'rgba(185, 28, 28, 0.1)',
  },
  bg: {
    primary: '#ffffff',
    secondary: '#f8fafc',
    tertiary: '#f1f5f9',
    inverse: '#0f172a',
    card: '#ffffff',
    overlay: 'rgba(15, 23, 42, 0.55)',
  },
  text: {
    primary: '#0f172a',
    secondary: '#334155',
    tertiary: '#475569',
    muted: '#64748b',
    inverse: '#ffffff',
    link: '#047857',
    linkHover: '#065f46',
  },
  border: {
    primary: '#e2e8f0',
    secondary: '#cbd5e1',
    focus: '#047857',
    error: '#b91c1c',
  },
  status: {
    qualified: '#047857',
    qualifiedLight: 'rgba(4, 120, 87, 0.1)',
    observation: '#1d4ed8',
    observationLight: 'rgba(29, 78, 216, 0.1)',
    rejected: '#b91c1c',
    rejectedLight: 'rgba(185, 28, 28, 0.1)',
    pending: '#b45309',
    pendingLight: 'rgba(180, 83, 9, 0.1)',
    open: '#047857',
    closed: '#b91c1c',
    watchlist: '#b45309',
    neutral: '#1d4ed8',
  },
  level: {
    a: { main: '#1d4ed8', light: 'rgba(29, 78, 216, 0.1)', border: 'rgba(29, 78, 216, 0.25)' },
    b: { main: '#7c3aed', light: 'rgba(124, 58, 237, 0.1)', border: 'rgba(124, 58, 237, 0.25)' },
    c: { main: '#7c3aed', light: 'rgba(124, 58, 237, 0.1)', border: 'rgba(124, 58, 237, 0.25)' },
    d: { main: '#047857', light: 'rgba(4, 120, 87, 0.1)', border: 'rgba(4, 120, 87, 0.25)' },
  },
  category: [
    '#047857',
    '#1d4ed8',
    '#7c3aed',
    '#b45309',
    '#b91c1c',
    '#0e7490',
    '#be185d',
    '#4d7c0f',
  ],
};

export const darkColors = {
  bg: {
    primary: '#0b1120',
    secondary: '#1e293b',
    tertiary: '#1e293b',
    inverse: '#f8fafc',
    card: '#0f172a',
    overlay: 'rgba(2, 6, 23, 0.72)',
  },
  text: {
    primary: '#f8fafc',
    secondary: '#e2e8f0',
    tertiary: '#cbd5e1',
    muted: '#94a3b8',
    inverse: '#022c22',
    link: '#34d399',
    linkHover: '#6ee7b7',
  },
  border: {
    primary: '#334155',
    secondary: '#475569',
    focus: '#34d399',
    error: '#f87171',
  },
  brand: {
    primary: '#34d399',
    primaryHover: '#6ee7b7',
    primaryForeground: '#022c22',
  },
};

export const colors = lightColors;

export const semanticVars = {
  background: 'var(--background)',
  foreground: 'var(--foreground)',
  card: 'var(--card)',
  secondary: 'var(--secondary)',
  mutedForeground: 'var(--muted-foreground)',
  border: 'var(--border)',
  primary: 'var(--primary)',
  primaryHover: 'var(--primary-hover)',
  primaryForeground: 'var(--primary-foreground)',
  placeholder: 'var(--placeholder)',
  success: 'var(--success)',
  warning: 'var(--warning)',
  error: 'var(--error)',
  info: 'var(--info)',
} as const;

export const spacing = {
  0: '0',
  1: '0.25rem',
  2: '0.5rem',
  3: '0.75rem',
  4: '1rem',
  5: '1.25rem',
  6: '1.5rem',
  8: '2rem',
  10: '2.5rem',
  12: '3rem',
  16: '4rem',
  20: '5rem',
  24: '6rem',
};

export const typography = {
  fontFamily: {
    sans: 'Outfit, Inter, system-ui, sans-serif',
    mono: 'JetBrains Mono, ui-monospace, monospace',
  },
  fontWeight: {
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
    extrabold: 800,
    black: 900,
  },
  fontSize: {
    xs: ['0.75rem', { lineHeight: '1rem' }],
    sm: ['0.875rem', { lineHeight: '1.25rem' }],
    base: ['1rem', { lineHeight: '1.5rem' }],
    lg: ['1.125rem', { lineHeight: '1.75rem' }],
    xl: ['1.25rem', { lineHeight: '1.75rem' }],
    '2xl': ['1.5rem', { lineHeight: '2rem' }],
    '3xl': ['1.875rem', { lineHeight: '2.25rem' }],
    '4xl': ['2.25rem', { lineHeight: '2.5rem' }],
    '5xl': ['3rem', { lineHeight: '1' }],
  },
};

export const borderRadius = {
  none: '0',
  sm: '0.25rem',
  md: '0.375rem',
  lg: '0.5rem',
  xl: '0.75rem',
  '2xl': '1rem',
  '3xl': '1.5rem',
  full: '9999px',
};

export const shadows = {
  none: 'none',
  xs: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
  sm: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
  md: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
  lg: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
  xl: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
  focus: '0 0 0 3px color-mix(in srgb, var(--primary) 35%, transparent)',
};

export default {
  colors,
  lightColors,
  darkColors,
  semanticVars,
  spacing,
  typography,
  borderRadius,
  shadows,
};
