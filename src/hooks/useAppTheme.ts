import { useColorScheme } from 'react-native';
import {
  darkColors,
  lightColors,
  radius,
  spacing,
  ThemeColors,
  typography,
} from '../theme';

export interface AppTheme {
  isDark: boolean;
  colors: ThemeColors;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
}

/**
 * Resolves the active light or dark theme tokens from the system color scheme.
 */
export function useAppTheme(): AppTheme {
  const isDark = useColorScheme() === 'dark';

  return {
    isDark,
    colors: isDark ? darkColors : lightColors,
    spacing,
    radius,
    typography,
  };
}
