import type { TextStyle } from 'react-native';

export const colors = {
  background: '#FFFFFF',
  surface: '#F4F5F6',
  border: '#E3E5E8',
  text: '#17191C',
  textSecondary: '#5C6269',
  primary: '#17191C',
  onPrimary: '#FFFFFF',
  accent: '#9A4F24',
  success: '#2F6B4F',
  warning: '#8A6100',
  error: '#A8322A',

  // In the designs but not in the CLAUDE.md table.
  stepUpcoming: '#8A9097',
  darkBackground: '#17191C',
  onDark: '#FFFFFF',
  onDarkSecondary: '#B4B9BF',
  overlay: 'rgba(23, 25, 28, 0.48)',
  photoOverlay: 'rgba(255, 255, 255, 0.72)',
  mapLine: '#D3D7DB',
} as const;

export type ColorName = keyof typeof colors;

export const fontFamilies = {
  regular: 'HankenGrotesk_400Regular',
  medium: 'HankenGrotesk_500Medium',
  semibold: 'HankenGrotesk_600SemiBold',
} as const;

export type FontWeightName = keyof typeof fontFamilies;

/** Letter spacing is the design's em value multiplied by the font size. */
export const typography = {
  price: { fontSize: 40, lineHeight: 48, letterSpacing: -0.8 },
  brand: { fontSize: 30, lineHeight: 36, letterSpacing: -0.3 },
  title: { fontSize: 26, lineHeight: 32, letterSpacing: -0.26 },
  section: { fontSize: 17, lineHeight: 24 },
  body: { fontSize: 16, lineHeight: 24 },
  timeSlot: { fontSize: 15, lineHeight: 24 },
  caption: { fontSize: 13, lineHeight: 20 },
  tab: { fontSize: 13, lineHeight: 16 },
  tabAgent: { fontSize: 16, lineHeight: 20 },
} as const satisfies Record<string, TextStyle>;

export type TypographyName = keyof typeof typography;

export const spacing = {
  xxs: 2,
  xs: 4,
  s: 8,
  m: 12,
  l: 16,
  xl: 24,
  xxl: 32,
  screen: 20,
} as const;

export const radius = {
  control: 10,
  sheet: 14,
  photo: 14,
} as const;

/** Agent screens use larger controls than consumer screens. */
export type ControlSize = 'consumer' | 'agent';

export const controlSizes = {
  consumer: {
    primaryButton: 52,
    outlineButton: 52,
    textButton: 44,
    input: 48,
    icon: 20,
  },
  agent: {
    primaryButton: 60,
    outlineButton: 56,
    textButton: 52,
    input: 52,
    icon: 24,
  },
} as const satisfies Record<ControlSize, Record<string, number>>;

export const minTouchTarget = 44;
export const pressedOpacity = 0.7;
