import { useColorScheme } from 'react-native';

import { useAppStore } from '@/store/app-store';

// Палитра «степь и Байкал»: светлый ковыль, глубокая байкальская синева, охра степи.
// Смысловые цвета общие для курса, словаря и практики.

export type Palette = {
  bg: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textMuted: string;
  border: string;
  primary: string;
  onPrimary: string;
  accent: string;
  success: string;
  successBg: string;
  error: string;
  errorBg: string;
  warning: string;
  warningBg: string;
  hint: string;
  hintBg: string;
  edge: string;
};

export const light: Palette = {
  bg: '#F8FBFD', hint: '#7435BE', hintBg: '#F2E9FF', edge: '#005E63',
  surface: '#FFFFFF',
  surfaceAlt: '#EAF3F7',
  text: '#193650',
  textMuted: '#516B80',
  border: '#DCE7ED',
  primary: '#00797D',
  onPrimary: '#FFFFFF',
  accent: '#915600',
  success: '#25683F',
  successBg: '#E3F0E6',
  error: '#AD3C2E',
  errorBg: '#F6E3E0',
  warning: '#855111',
  warningBg: '#F7EBD5',
};

export const dark: Palette = {
  bg: '#0D1D2B', hint: '#D5B4FF', hintBg: '#362454', edge: '#268C89',
  surface: '#152B3D',
  surfaceAlt: '#1D394D',
  text: '#F2F9FF',
  textMuted: '#B0C7DB',
  border: '#34526A',
  primary: '#58DBCF',
  onPrimary: '#0E181E',
  accent: '#D9A04A',
  success: '#62B47E',
  successBg: '#17301F',
  error: '#FF978A',
  errorBg: '#3A1F1C',
  warning: '#D9A04A',
  warningBg: '#33291A',
};

export const fonts = {
  regular: 'Nunito600',
  medium: 'Nunito750',
  semibold: 'Nunito850',
  bold: 'Nunito950',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 11, md: 16, lg: 23 } as const;

export function useTheme(): { c: Palette; scheme: 'light' | 'dark' } {
  const system = useColorScheme();
  const pref = useAppStore((s) => s.settings.theme);
  const scheme = pref === 'system' ? (system === 'dark' ? 'dark' : 'light') : pref;
  return { c: scheme === 'dark' ? dark : light, scheme };
}
