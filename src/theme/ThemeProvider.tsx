import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';

import type { ThemeMode } from '@/domain';
import { DARK_COLORS, type HydraColors } from './tokens';

interface ThemeContextValue {
  mode: ThemeMode;
  resolved: 'light' | 'dark';
  isDark: boolean;
  colors: HydraColors;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'dark',
  resolved: 'dark',
  isDark: true,
  colors: DARK_COLORS,
});

export function HydraThemeProvider({
  children,
}: {
  themeMode?: ThemeMode;
  children: ReactNode;
}) {
  useEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.classList.add('dark');
      root.style.backgroundColor = DARK_COLORS.canvasOuter;
    }
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode: 'dark',
      resolved: 'dark',
      isDark: true,
      colors: DARK_COLORS,
    }),
    []
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useHydraTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
