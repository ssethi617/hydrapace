import { BlurView } from 'expo-blur';
import { Tabs } from 'expo-router';
import { BarChart3, Droplets, SlidersHorizontal } from 'lucide-react-native';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FONT_FAMILY } from '@/theme';

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(12, insets.bottom);
  const barHeight = 68 + bottomInset;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#22D3EE',
        tabBarInactiveTintColor: 'rgba(207, 250, 254, 0.56)',
        tabBarStyle: {
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: barHeight,
          paddingBottom: bottomInset,
          paddingTop: 8,
          backgroundColor: Platform.OS === 'android' ? 'rgba(3, 12, 24, 0.84)' : 'rgba(3, 12, 24, 0.58)',
          borderTopWidth: 1,
          borderTopColor: 'rgba(103, 232, 249, 0.18)',
          elevation: 0,
        },
        tabBarItemStyle: {
          paddingTop: 2,
          paddingBottom: 2,
        },
        tabBarBackground: () => (
          <View style={StyleSheet.absoluteFill}>
            {Platform.OS !== 'android' ? (
              <BlurView intensity={34} tint="dark" style={StyleSheet.absoluteFill} />
            ) : null}
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: 'rgba(3, 12, 24, 0.42)' },
              ]}
            />
          </View>
        ),
        tabBarLabelStyle: {
          fontFamily: FONT_FAMILY.semibold,
          fontSize: 11,
          lineHeight: 15,
          paddingBottom: 2,
          letterSpacing: 0.2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Today',
          tabBarIcon: ({ color, size }) => <Droplets size={size - 1} color={color} strokeWidth={2.2} />,
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'History',
          tabBarIcon: ({ color, size }) => <BarChart3 size={size - 1} color={color} strokeWidth={2.2} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size }) => <SlidersHorizontal size={size - 1} color={color} strokeWidth={2.2} />,
        }}
      />
    </Tabs>
  );
}
