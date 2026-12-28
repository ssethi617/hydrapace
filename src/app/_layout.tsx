import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import * as Linking from 'expo-linking';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppShell } from '@/components';
import { parseHydraDeepLink } from '@/domain';
import {
  consumeInitialNotificationDeepLink,
  registerBackgroundNotificationHandler,
  registerForegroundNotificationHandler,
} from '@/native';
import { useHydraStore } from '@/store/useHydraStore';
import { FONT_FAMILY, HydraThemeProvider, useHydraTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
try {
  registerBackgroundNotificationHandler();
} catch {
  // Non-fatal: background notification listener may be unavailable on some runtimes.
}

function NavigationGate() {
  const router = useRouter();
  const segments = useSegments();
  const linkingUrl = Linking.useLinkingURL();
  const { colors, isDark } = useHydraTheme();
  const initialized = useHydraStore((s) => s.initialized);
  const bootstrapError = useHydraStore((s) => s.bootstrapError);
  const bootstrap = useHydraStore((s) => s.bootstrap);
  const queueDeepLinkPour = useHydraStore((s) => s.queueDeepLinkPour);
  const syncExternalWidgetLogs = useHydraStore((s) => s.syncExternalWidgetLogs);
  const onboardingCompleted = useHydraStore((s) => s.profile.onboardingCompleted);

  const segmentList: readonly string[] = segments;

  useEffect(() => {
    if (!initialized) return;
    const inOnboarding = segmentList[0] === 'onboarding';
    const inLogRoute = segmentList[0] === 'log';
    if (inLogRoute) return;
    if (!onboardingCompleted && !inOnboarding) {
      router.replace('/onboarding');
    } else if (onboardingCompleted && inOnboarding) {
      router.replace('/(tabs)');
    }
  }, [initialized, onboardingCompleted, router, segmentList]);

  useEffect(() => {
    if (!linkingUrl) return;
    const action = parseHydraDeepLink(linkingUrl);
    if (action) {
      queueDeepLinkPour(action, linkingUrl);
      if (initialized && onboardingCompleted) {
        router.replace('/(tabs)');
      }
    }
  }, [initialized, linkingUrl, onboardingCompleted, queueDeepLinkPour, router]);

  useEffect(() => {
    const unsubscribe = registerForegroundNotificationHandler((url) => {
      const action = parseHydraDeepLink(url);
      if (action) {
        queueDeepLinkPour(action, url);
        router.replace('/(tabs)');
      }
    });

    consumeInitialNotificationDeepLink()
      .then((url) => {
        if (!url) return;
        const action = parseHydraDeepLink(url);
        if (action) {
          queueDeepLinkPour(action, url);
        }
      })
      .catch(() => {});

    return unsubscribe;
  }, [queueDeepLinkPour, router]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        syncExternalWidgetLogs().catch(() => {});
      }
    });
    return () => {
      subscription.remove();
    };
  }, [syncExternalWidgetLogs]);

  if (!initialized && bootstrapError) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.canvas,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 28,
          gap: 14,
        }}
      >
        <Text
          style={{
            fontFamily: FONT_FAMILY.extrabold,
            fontSize: 19,
            color: colors.ink,
            textAlign: 'center',
          }}
        >
          Unable to start HydraPace
        </Text>
        <Text
          style={{
            fontFamily: FONT_FAMILY.medium,
            fontSize: 13.5,
            color: colors.inkSecondary,
            textAlign: 'center',
            lineHeight: 20,
          }}
        >
          {bootstrapError}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            bootstrap().catch(() => {});
          }}
          style={{
            marginTop: 4,
            backgroundColor: colors.primary,
            paddingHorizontal: 24,
            paddingVertical: 12,
            borderRadius: 14,
          }}
        >
          <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14, color: colors.primaryContrast }}>
            Retry
          </Text>
        </Pressable>
      </View>
    );
  }

  if (!initialized) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.aquariumSkyTop,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
        }}
      >
        <ActivityIndicator size="large" color={colors.aquariumGlow} />
        <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 14, color: '#CFFAFE' }}>
          Preparing your living aquarium...
        </Text>
      </View>
    );
  }

  const inAquariumScreen =
    segmentList[0] === 'onboarding' || (segmentList[0] === '(tabs)' && !segmentList[1]);

  return (
    <>
      <StatusBar style={isDark || inAquariumScreen ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}>
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="log" />
        <Stack.Screen name="(tabs)" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const bootstrap = useHydraStore((s) => s.bootstrap);
  const themeMode = useHydraStore((s) => s.profile.themeMode);
  const [fontTimedOut, setFontTimedOut] = useState(false);

  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setFontTimedOut(true);
    }, 2500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    bootstrap().catch(() => {});
  }, [bootstrap]);

  useEffect(() => {
    if (fontsLoaded || fontError || fontTimedOut) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontError, fontTimedOut, fontsLoaded]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <HydraThemeProvider themeMode={themeMode}>
          <AppShell>
            <NavigationGate />
          </AppShell>
        </HydraThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
