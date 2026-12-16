// Every color in the app comes from here, so light and dark mode always match.
// Clean and light by default, dark when the phone is in dark mode.
export const Colors = {
  light: {
    background: '#FFFFFF',
    surface: '#F4F6FA',
    border: '#E2E6ED',
    text: '#111827',
    textSecondary: '#5B6472',
    primary: '#2563EB',
    onPrimary: '#FFFFFF',
    primarySoft: '#E8EFFE',
    success: '#15803D',
    successSoft: '#E7F6EC',
    danger: '#C62828',
    dangerSoft: '#FCEBEB',
    chart: '#2563EB',
  },
  dark: {
    background: '#0F1115',
    surface: '#1A1D23',
    border: '#2A2F38',
    text: '#F3F4F6',
    textSecondary: '#A0A7B4',
    primary: '#6EA8FE',
    onPrimary: '#0B1220',
    primarySoft: '#1B2740',
    success: '#4ADE80',
    successSoft: '#14291C',
    danger: '#F87171',
    dangerSoft: '#341A1A',
    // A bit deeper than primary so chart bars stay in the readable range on dark.
    chart: '#5B9BF8',
  },
} as const;

export type ThemeColors = { [K in keyof typeof Colors.light]: string };

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
} as const;

export const MaxContentWidth = 640;
