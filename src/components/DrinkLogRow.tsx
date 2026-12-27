import { Trash2 } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import {
  formatIsoClockTime,
  formatMultiplierBadge,
  formatSignedVolume,
  formatVolume,
  getBeverageDefinition,
  type DrinkLog,
  type UnitPreference,
} from '@/domain';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';
import { BeverageIcon, getBeverageAccentColors } from './BeverageIcon';

const SOURCE_LABELS: Record<DrinkLog['source'], string> = {
  app: 'App',
  notification: 'Notif',
  widget: 'Widget',
  health_sync: 'Health',
};

export function DrinkLogRow({
  log,
  unit,
  onPressEdit,
  onDelete,
}: {
  log: DrinkLog;
  unit: UnitPreference;
  onPressEdit?: (log: DrinkLog) => void;
  onDelete?: (id: string) => void;
}) {
  const { colors } = useHydraTheme();
  const def = getBeverageDefinition(log.beverageType);
  const accent = getBeverageAccentColors(def.accentKey, colors);

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: colors.surface,
        paddingVertical: 6,
        paddingLeft: 10,
        paddingRight: 8,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: colors.border,
        gap: 6,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Edit ${def.label} entry from ${formatIsoClockTime(log.timestamp)}`}
        onPress={onPressEdit ? () => onPressEdit(log) : undefined}
        style={({ pressed }) => ({
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingVertical: 5,
          paddingHorizontal: 3,
          borderRadius: 12,
          opacity: pressed ? 0.72 : 1,
          gap: 10,
        })}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1 }}>
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              backgroundColor: accent.bg,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <BeverageIcon type={log.beverageType} size={18} color={accent.fg} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: FONT_FAMILY.semibold,
                  fontSize: 14,
                  color: colors.ink,
                }}
              >
                {def.label}
              </Text>
              <View
                style={{
                  backgroundColor: colors.surfaceMuted,
                  paddingHorizontal: 6,
                  paddingVertical: 2,
                  borderRadius: 6,
                }}
              >
                <Text
                  style={{
                    fontFamily: FONT_FAMILY.semibold,
                    fontSize: 10,
                    color: colors.inkTertiary,
                  }}
                >
                  {SOURCE_LABELS[log.source]}
                </Text>
              </View>
            </View>
            <Text
              style={{
                fontFamily: FONT_FAMILY.medium,
                fontSize: 12,
                color: colors.inkSecondary,
                marginTop: 1,
                ...TABULAR_NUMS,
              }}
            >
              {formatIsoClockTime(log.timestamp)} · {formatVolume(log.rawVolumeMl, unit)} ({formatMultiplierBadge(log.multiplier)})
            </Text>
          </View>
        </View>

        <Text
          style={{
            fontFamily: FONT_FAMILY.bold,
            fontSize: 14,
            color: log.effectiveVolumeMl < 0 ? colors.danger : accent.fg,
            ...TABULAR_NUMS,
          }}
        >
          {formatSignedVolume(log.effectiveVolumeMl, unit)}
        </Text>
      </Pressable>

      {onDelete && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Delete ${def.label} entry`}
          hitSlop={8}
          onPress={() => onDelete(log.id)}
          style={({ pressed }) => ({
            width: 36,
            height: 36,
            borderRadius: 10,
            backgroundColor: pressed ? colors.dangerSoft : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          })}
        >
          <Trash2 size={15} color={colors.inkTertiary} />
        </Pressable>
      )}
    </View>
  );
}
