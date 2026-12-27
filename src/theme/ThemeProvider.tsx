import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useColorScheme as useSystemColorScheme } from 'react-native';
import { useColorScheme as useNativeWindColorScheme } from 'nativewind';

import type { ThemeMode } from '@/domain';
import { DARK_COLORS, LIGHT_COLORS, type HydraColors } from './tokens';

interface ThemeContextValue {
  mode: ThemeMode;
  resolved: 'light' | 'dark';
  isDark: boolean;
  colors: HydraColors;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'system',
  resolved: 'light',
  isDark: false,
  colors: LIGHT_COLORS,
});

export function HydraThemeProvider({
  themeMode,
  children,
}: {
  themeMode: ThemeMode;
  children: ReactNode;
}) {
  const systemScheme = useSystemColorScheme();
  const { setColorScheme } = useNativeWindColorScheme();

  const resolved: 'light' | 'dark' =
    themeMode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : themeMode;

  useEffect(() => {
    setColorScheme(themeMode);
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      if (resolved === 'dark') {
        root.classList.add('dark');
        root.style.backgroundColor = DARK_COLORS.canvasOuter;
      } else {
        root.classList.remove('dark');
        root.style.backgroundColor = LIGHT_COLORS.canvasOuter;
      }
    }
  }, [resolved, setColorScheme, themeMode]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode: themeMode,
      resolved,
      isDark: resolved === 'dark',
      colors: resolved === 'dark' ? DARK_COLORS : LIGHT_COLORS,
    }),
    [resolved, themeMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useHydraTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
