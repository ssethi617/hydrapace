import '../global.css';

import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppShell } from '@/components';
import { registerBackgroundNotificationHandler } from '@/native';
import { useHydraStore } from '@/store/useHydraStore';
import { FONT_FAMILY, HydraThemeProvider, useHydraTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
registerBackgroundNotificationHandler();

function NavigationGate() {
  const router = useRouter();
  const segments = useSegments();
  const { colors, isDark } = useHydraTheme();
  const initialized = useHydraStore((s) => s.initialized);
  const onboardingCompleted = useHydraStore((s) => s.profile.onboardingCompleted);

  useEffect(() => {
    if (!initialized) return;
    const inOnboarding = segments[0] === 'onboarding';
    if (!onboardingCompleted && !inOnboarding) {
      router.replace('/onboarding');
    } else if (onboardingCompleted && inOnboarding) {
      router.replace('/(tabs)');
    }
  }, [initialized, onboardingCompleted, router, segments]);

  if (!initialized) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.canvas,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
        }}
      >
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 14, color: colors.inkSecondary }}>
          Preparing your hydration rhythm...
        </Text>
      </View>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}>
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="(tabs)" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const bootstrap = useHydraStore((s) => s.bootstrap);
  const themeMode = useHydraStore((s) => s.profile.themeMode);

  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  useEffect(() => {
    bootstrap().catch(() => {});
  }, [bootstrap]);

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded]);

  return (
    <SafeAreaProvider>
      <HydraThemeProvider themeMode={themeMode}>
        <AppShell>
          <NavigationGate />
        </AppShell>
      </HydraThemeProvider>
    </SafeAreaProvider>
  );
}
