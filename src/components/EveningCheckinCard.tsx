import { Battery, BatteryLow, BatteryCharging } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import type { EnergyLevel } from '@/domain';
import { FONT_FAMILY, useHydraTheme } from '@/theme';

const OPTIONS: Array<{ value: EnergyLevel; label: string }> = [
  { value: 'low', label: 'Low' },
  { value: 'ok', label: 'OK' },
  { value: 'high', label: 'High' },
];

export function EveningCheckinCard({
  selectedEnergy,
  cutoffTimeLabel,
  onSelectEnergy,
}: {
  selectedEnergy: EnergyLevel | null;
  cutoffTimeLabel: string;
  onSelectEnergy: (level: EnergyLevel) => void;
}) {
  const { colors } = useHydraTheme();

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: 20,
        padding: 15,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 10,
        }}
      >
        <View style={{ flex: 1 }}>
          <Text
            style={{
              fontFamily: FONT_FAMILY.bold,
              fontSize: 13,
              color: colors.ink,
            }}
          >
            Daily Energy Check-In
          </Text>
          <Text
            style={{
              fontFamily: FONT_FAMILY.medium,
              fontSize: 11,
              color: colors.inkSecondary,
              marginTop: 1,
            }}
          >
            Optional 1-tap tag (cutoff {cutoffTimeLabel}) to spot hydration payoff
          </Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {OPTIONS.map((opt) => {
          const active = selectedEnergy === opt.value;
          const accentColor =
            opt.value === 'high'
              ? colors.accentTeal
              : opt.value === 'ok'
              ? colors.primary
              : colors.warning;
          const accentBg =
            opt.value === 'high'
              ? colors.accentTealSoft
              : opt.value === 'ok'
              ? colors.primarySoft
              : colors.warningSoft;

          const Icon =
            opt.value === 'high'
              ? BatteryCharging
              : opt.value === 'ok'
              ? Battery
              : BatteryLow;

          return (
            <Pressable
              key={opt.value}
              accessibilityRole="button"
              accessibilityLabel={`Set daily energy to ${opt.label}`}
              onPress={() => onSelectEnergy(opt.value)}
              style={{
                flex: 1,
                minHeight: 44,
                borderRadius: 13,
                backgroundColor: active ? accentBg : colors.surfaceMuted,
                borderWidth: 1.5,
                borderColor: active ? accentColor : 'transparent',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <Icon size={16} color={active ? accentColor : colors.inkSecondary} />
              <Text
                style={{
                  fontFamily: FONT_FAMILY.semibold,
                  fontSize: 13,
                  color: active ? accentColor : colors.inkSecondary,
                }}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
