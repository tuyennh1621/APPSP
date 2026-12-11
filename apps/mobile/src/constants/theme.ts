import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#0B1A12',
    background: '#FFFFFF',
    backgroundElement: '#F1F5F3',
    backgroundSelected: '#E2EAE5',
    textSecondary: '#5B6B62',
    border: '#D5DED9',
    primary: '#16A34A',
    primaryText: '#FFFFFF',
    danger: '#DC2626',
  },
  dark: {
    text: '#F2F7F4',
    background: '#0B0F0D',
    backgroundElement: '#18201B',
    backgroundSelected: '#243029',
    textSecondary: '#A3B3AA',
    border: '#2C3832',
    primary: '#22C55E',
    primaryText: '#05210F',
    danger: '#F87171',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = { sm: 8, md: 12, lg: 16 } as const;

/** Bề rộng tối đa của nội dung, để trên web/tablet form không bị kéo quá dài. */
export const MaxContentWidth = 480;
