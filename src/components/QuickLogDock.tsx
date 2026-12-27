import { Plus, SlidersHorizontal } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import {
  formatVolume,
  formatVolumeCompact,
  getBeverageDefinition,
  type ContainerPreset,
  type UnitPreference,
} from '@/domain';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';
import { BeverageIcon, getBeverageAccentColors } from './BeverageIcon';

interface QuickLogDockProps {
  presets: ContainerPreset[];
  unit: UnitPreference;
  onLogPreset: (preset: ContainerPreset) => void;
  onOpenOtherDrink: () => void;
}

export function QuickLogDock({
  presets,
  unit,
  onLogPreset,
  onOpenOtherDrink,
}: QuickLogDockProps) {
  const { colors } = useHydraTheme();
  const primaryPreset = presets.find((p) => p.isPrimary) ?? presets[0];
  const secondaryPresets = presets.filter((p) => p.id !== primaryPreset?.id);

  return (
    <View style={{ gap: 10 }}>
      {primaryPreset && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Log ${primaryPreset.label} ${formatVolume(primaryPreset.volumeMl, unit)}`}
          onPress={() => onLogPreset(primaryPreset)}
          style={({ pressed }) => ({
            backgroundColor: pressed ? colors.primaryPressed : colors.primary,
            borderRadius: 18,
            minHeight: 58,
            paddingHorizontal: 20,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            transform: [{ scale: pressed ? 0.985 : 1 }],
            shadowColor: colors.shadowColor,
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.16,
            shadowRadius: 12,
          })}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 12,
                backgroundColor: 'rgba(255,255,255,0.2)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Plus size={20} color={colors.primaryContrast} strokeWidth={2.6} />
            </View>
            <View>
              <Text
                style={{
                  fontFamily: FONT_FAMILY.bold,
                  fontSize: 16,
                  color: colors.primaryContrast,
                  ...TABULAR_NUMS,
                }}
              >
                + {formatVolume(primaryPreset.volumeMl, unit)}
              </Text>
              <Text
                style={{
                  fontFamily: FONT_FAMILY.medium,
                  fontSize: 12,
                  color: colors.primaryContrast,
                  opacity: 0.85,
                }}
              >
                {primaryPreset.label} · 1-tap log
              </Text>
            </View>
          </View>
          <Text
            style={{
              fontFamily: FONT_FAMILY.semibold,
              fontSize: 12,
              color: colors.primaryContrast,
              opacity: 0.9,
            }}
          >
            {getBeverageDefinition(primaryPreset.beverageType).multiplier * 100}%
          </Text>
        </Pressable>
      )}

      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        {secondaryPresets.map((preset) => {
          const def = getBeverageDefinition(preset.beverageType);
          const accent = getBeverageAccentColors(def.accentKey, colors);
          return (
            <Pressable
              key={preset.id}
              accessibilityRole="button"
              accessibilityLabel={`Log ${preset.label} ${formatVolumeCompact(preset.volumeMl, unit)}`}
              onPress={() => onLogPreset(preset)}
              style={({ pressed }) => ({
                width: '48.8%',
                minHeight: 44,
                paddingHorizontal: 12,
                borderRadius: 14,
                backgroundColor: pressed ? colors.surfaceMuted : colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                transform: [{ scale: pressed ? 0.98 : 1 }],
              })}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <BeverageIcon type={preset.beverageType} size={15} color={accent.fg} />
                <Text
                  style={{
                    fontFamily: FONT_FAMILY.semibold,
                    fontSize: 13,
                    color: colors.ink,
                  }}
                >
                  {preset.label}
                </Text>
              </View>
              <Text
                style={{
                  fontFamily: FONT_FAMILY.medium,
                  fontSize: 12,
                  color: colors.inkSecondary,
                  ...TABULAR_NUMS,
                }}
              >
                {formatVolumeCompact(preset.volumeMl, unit)}
              </Text>
            </Pressable>
          );
        })}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Log another drink or back-date"
          onPress={onOpenOtherDrink}
          style={({ pressed }) => ({
            width: '48.8%',
            minHeight: 44,
            paddingHorizontal: 12,
            borderRadius: 14,
            backgroundColor: pressed ? colors.primarySoft : colors.surfaceMuted,
            borderWidth: 1,
            borderColor: colors.border,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          })}
        >
          <SlidersHorizontal size={15} color={colors.primary} />
          <Text
            style={{
              fontFamily: FONT_FAMILY.semibold,
              fontSize: 13,
              color: colors.primary,
            }}
          >
            Other / Back-date
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
