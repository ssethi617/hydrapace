import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { parseHydraDeepLink } from '@/domain';
import { useHydraStore } from '@/store/useHydraStore';
import { FONT_FAMILY } from '@/theme';

function firstParam(value: string | string[] | undefined): string | null {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && value.length > 0) {
    return value[0] ?? null;
  }
  return null;
}

export default function DeepLinkLogScreen() {
  const params = useLocalSearchParams<{
    amount?: string | string[];
    beverage?: string | string[];
    source?: string | string[];
  }>();
  const queueDeepLinkPour = useHydraStore((s) => s.queueDeepLinkPour);

  useEffect(() => {
    const pairs: string[] = [];
    const amount = firstParam(params.amount);
    const beverage = firstParam(params.beverage);
    const source = firstParam(params.source);
    if (amount) pairs.push(`amount=${encodeURIComponent(amount)}`);
    if (beverage) pairs.push(`beverage=${encodeURIComponent(beverage)}`);
    if (source) pairs.push(`source=${encodeURIComponent(source)}`);

    const rawUrl = `hydrapace://log${pairs.length > 0 ? `?${pairs.join('&')}` : ''}`;
    const action = parseHydraDeepLink(rawUrl);
    if (action?.type === 'log') {
      queueDeepLinkPour(action, rawUrl);
    }
    router.replace('/(tabs)');
  }, [params.amount, params.beverage, params.source, queueDeepLinkPour]);

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: '#030914',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
      }}
    >
      <ActivityIndicator size="large" color="#22D3EE" />
      <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 14, color: '#CFFAFE' }}>
        Preparing your aquarium pour…
      </Text>
    </View>
  );
}
