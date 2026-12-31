import { useColorScheme } from 'react-native';

export interface AppTheme {
  isDark: boolean;
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accentSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  badgeBg: string;
}

const LIGHT_THEME: AppTheme = {
  isDark: false,
  background: '#F4F6F9',
  surface: '#FFFFFF',
  surfaceAlt: '#EEF2F7',
  border: '#DCE2EC',
  text: '#111827',
  muted: '#5B6472',
  accent: '#2563EB',
  accentSoft: '#DBEAFE',
  success: '#15803D',
  successSoft: '#DCFCE7',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  danger: '#B91C1C',
  dangerSoft: '#FEE2E2',
  badgeBg: '#E9EEF6',
};

const DARK_THEME: AppTheme = {
  isDark: true,
  background: '#0B1120',
  surface: '#111A2E',
  surfaceAlt: '#19243C',
  border: '#24324E',
  text: '#F3F6FB',
  muted: '#9CA8BC',
  accent: '#60A5FA',
  accentSoft: '#1E3A5F',
  success: '#4ADE80',
  successSoft: '#123322',
  warning: '#FBBF24',
  warningSoft: '#3A2B0D',
  danger: '#F87171',
  dangerSoft: '#3B181A',
  badgeBg: '#1D2942',
};

export function useAppTheme(): AppTheme {
  const scheme = useColorScheme();
  return scheme === 'dark' ? DARK_THEME : LIGHT_THEME;
}
