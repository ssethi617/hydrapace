import type { ReactNode } from 'react';
import { Platform, View, useWindowDimensions } from 'react-native';

import { useHydraTheme } from '@/theme';

export function AppShell({ children }: { children: ReactNode }) {
  const { colors, isDark } = useHydraTheme();
  const { width } = useWindowDimensions();
  const isWideWeb = Platform.OS === 'web' && width >= 520;

  if (!isWideWeb) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.canvas }}>
        {children}
      </View>
    );
  }

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.canvasOuter,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 16,
      }}
    >
      <View
        style={{
          width: 430,
          maxWidth: '100%',
          flex: 1,
          maxHeight: 900,
          backgroundColor: colors.canvas,
          borderRadius: 34,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: colors.border,
          shadowColor: colors.shadowColor,
          shadowOffset: { width: 0, height: 18 },
          shadowOpacity: isDark ? 0.55 : 0.14,
          shadowRadius: 42,
        }}
      >
        {children}
      </View>
    </View>
  );
}
