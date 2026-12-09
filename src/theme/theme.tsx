import React, { createContext, useContext, useMemo } from 'react';
import { Platform, useColorScheme } from 'react-native';

export type ThemeMode = 'system' | 'light' | 'dark';

const palette = {
  green900: '#0C2A1F',
  green800: '#123A2B',
  green700: '#174A37',
  green600: '#1F5C45',
  green500: '#2E7A5C',
  green300: '#7FB79C',
  gold: '#C9A55C',
  goldLight: '#E2C88E',
  goldDark: '#A8843D',
};

const dark = {
  dark: true,
  bg: '#0A0D0C',
  surface: '#121715',
  surface2: '#1A211E',
  surface3: '#232C28',
  border: '#26302B',
  text: '#F1F3F2',
  textMuted: '#8E9A94',
  textFaint: '#5D6863',
  primary: '#2F8A66',
  primaryStrong: palette.green600,
  primarySoft: 'rgba(47,138,102,0.16)',
  onPrimary: '#FFFFFF',
  gold: palette.gold,
  goldSoft: 'rgba(201,165,92,0.14)',
  danger: '#E26D5A',
  dangerSoft: 'rgba(226,109,90,0.14)',
  success: '#4CB487',
  warning: '#E0A85A',
  protein: '#4CB487',
  fat: '#D4AF63',
  carbs: '#7FA2C4',
  track: '#222A26',
  overlay: 'rgba(0,0,0,0.6)',
  tabBar: 'rgba(14,18,16,0.97)',
  hero: palette.green900,
  heroText: '#F1F3F2',
};

const light: typeof dark = {
  dark: false,
  bg: '#F4F3EE',
  surface: '#FFFFFF',
  surface2: '#F0EFE9',
  surface3: '#E6E5DE',
  border: '#E2E0D8',
  text: '#111614',
  textMuted: '#626C67',
  textFaint: '#9AA29E',
  primary: palette.green600,
  primaryStrong: palette.green700,
  primarySoft: 'rgba(31,92,69,0.10)',
  onPrimary: '#FFFFFF',
  gold: palette.goldDark,
  goldSoft: 'rgba(168,132,61,0.12)',
  danger: '#C2533F',
  dangerSoft: 'rgba(194,83,63,0.10)',
  success: '#2E8A60',
  warning: '#B87A23',
  protein: '#2E8A60',
  fat: '#B08D47',
  carbs: '#4F7AA3',
  track: '#E8E7E0',
  overlay: 'rgba(10,13,12,0.45)',
  tabBar: 'rgba(255,255,255,0.98)',
  hero: palette.green800,
  heroText: '#F6F5F0',
};

export type Colors = typeof dark;

export const fonts = {
  serif: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' }) as string,
  sans: Platform.select({ ios: 'System', android: 'sans-serif', default: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif' }) as string,
  medium: Platform.select({ ios: 'System', android: 'sans-serif-medium', default: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif' }) as string,
};

export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 };
export const space = (n: number) => n * 4;

type ThemeCtx = { c: Colors; mode: ThemeMode; setMode: (m: ThemeMode) => void };
const Ctx = createContext<ThemeCtx>({ c: dark, mode: 'system', setMode: () => {} });

export function ThemeProvider({ mode, setMode, children }: { mode: ThemeMode; setMode: (m: ThemeMode) => void; children: React.ReactNode }) {
  const sys = useColorScheme();
  const isDark = mode === 'system' ? sys !== 'light' : mode === 'dark';
  const value = useMemo(() => ({ c: isDark ? dark : light, mode, setMode }), [isDark, mode, setMode]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useTheme = () => useContext(Ctx);
export const brand = palette;
