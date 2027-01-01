import { CloudSun, HeartPulse, Sparkles } from 'lucide-react-native';
import { Switch, Text, View } from 'react-native';

import { formatVolume, type UnitPreference } from '@/domain';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';

export interface DynamicGoalsCardProps {
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  baseGoalMl: number;
  unit: UnitPreference;
}

export function DynamicGoalsCard({
  enabled,
  onToggle,
  baseGoalMl,
  unit,
}: DynamicGoalsCardProps) {
  const { colors } = useHydraTheme();

  return (
    <View
      style={{
        backgroundColor: enabled ? 'rgba(8, 52, 74, 0.62)' : colors.glassSurface,
        borderRadius: 22,
        padding: 15,
        borderWidth: 1,
        borderColor: enabled ? 'rgba(45, 212, 191, 0.48)' : colors.glassBorder,
        gap: 12,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: 11,
              backgroundColor: 'rgba(45, 212, 191, 0.16)',
              borderWidth: 1,
              borderColor: 'rgba(45, 212, 191, 0.34)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Sparkles size={17} color="#5EEAD4" />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14, color: '#F0F9FF' }}
            >
              Dynamic Daily Goals
            </Text>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                fontFamily: FONT_FAMILY.medium,
                fontSize: 12,
                color: colors.glassTextMuted,
                lineHeight: 16,
              }}
            >
              Auto-adjust for local weather &amp; workout activity
            </Text>
          </View>
        </View>

        <Switch
          accessibilityLabel="Enable Dynamic Daily Goals"
          value={enabled}
          onValueChange={onToggle}
          trackColor={{ false: 'rgba(148, 197, 224, 0.24)', true: '#2DD4BF' }}
          thumbColor={enabled ? '#ECFEFF' : '#94A3B8'}
        />
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5,
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: 999,
            backgroundColor: 'rgba(6, 22, 38, 0.7)',
            borderWidth: 1,
            borderColor: 'rgba(251, 191, 36, 0.28)',
          }}
        >
          <CloudSun size={12.5} color="#FCD34D" />
          <Text
            maxFontSizeMultiplier={1.3}
            style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 11, color: '#E0F2FE' }}
          >
            Local heat scaling
          </Text>
        </View>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5,
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: 999,
            backgroundColor: 'rgba(6, 22, 38, 0.7)',
            borderWidth: 1,
            borderColor: 'rgba(45, 212, 191, 0.28)',
          }}
        >
          <HeartPulse size={12.5} color="#5EEAD4" />
          <Text
            maxFontSizeMultiplier={1.3}
            style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 11, color: '#E0F2FE' }}
          >
            Health Connect workouts
          </Text>
        </View>
      </View>

      <Text
        maxFontSizeMultiplier={1.3}
        style={{
          fontFamily: FONT_FAMILY.medium,
          fontSize: 11.5,
          color: 'rgba(207, 250, 254, 0.68)',
          ...TABULAR_NUMS,
        }}
      >
        Baseline target: {formatVolume(baseGoalMl, unit)} · You can change this anytime in Settings.
      </Text>
    </View>
  );
}
