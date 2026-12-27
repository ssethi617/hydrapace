import { Droplets, Smartphone } from 'lucide-react-native';
import { Text, View } from 'react-native';

import {
  formatVolume,
  formatVolumeCompact,
  type WidgetSnapshot,
} from '@/domain';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';

export function WidgetPreviewCard({ snapshot }: { snapshot: WidgetSnapshot | null }) {
  const { colors, isDark } = useHydraTheme();
  if (!snapshot) return null;

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: 22,
        padding: 16,
        borderWidth: 1,
        borderColor: colors.border,
        gap: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <Smartphone size={15} color={colors.primary} />
          <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14, color: colors.ink }}>
            Live Widget & Dynamic Island Snapshot
          </Text>
        </View>
        <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11, color: colors.inkTertiary }}>
          Shared App Group
        </Text>
      </View>

      {/* Dynamic Island bar mockup */}
      <View
        style={{
          backgroundColor: '#040B11',
          borderRadius: 999,
          paddingHorizontal: 14,
          paddingVertical: 8,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          alignSelf: 'center',
          width: '84%',
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Droplets size={13} color="#38BDF8" />
          <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: '#EFF6FC', ...TABULAR_NUMS }}>
            {snapshot.percentComplete}%
          </Text>
        </View>
        <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11, color: '#9BB4C9', ...TABULAR_NUMS }}>
          {snapshot.activeWindowLabel} · +{formatVolumeCompact(snapshot.primaryContainerMl, snapshot.unit)}
        </Text>
      </View>

      {/* Home widget tile mockup */}
      <View
        style={{
          backgroundColor: isDark ? '#122739' : '#EAF4FC',
          borderRadius: 18,
          padding: 14,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderWidth: 1,
          borderColor: isDark ? '#203E58' : '#CFE3F3',
        }}
      >
        <View>
          <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 22, color: colors.primary, ...TABULAR_NUMS }}>
            {snapshot.percentComplete}%
          </Text>
          <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 12, color: colors.ink, ...TABULAR_NUMS }}>
            {formatVolume(snapshot.effectiveVolumeMl, snapshot.unit)} / {formatVolume(snapshot.goalMl, snapshot.unit)}
          </Text>
          <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11, color: colors.inkSecondary, marginTop: 2 }}>
            {snapshot.nextReminderTime
              ? `Next ${snapshot.nextReminderTime} · Cutoff ${snapshot.cutoffTime}`
              : `Cutoff ${snapshot.cutoffTime}`}
          </Text>
        </View>

        <View
          style={{
            backgroundColor: colors.primary,
            borderRadius: 12,
            paddingHorizontal: 11,
            paddingVertical: 8,
          }}
        >
          <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: colors.primaryContrast, ...TABULAR_NUMS }}>
            + {formatVolumeCompact(snapshot.primaryContainerMl, snapshot.unit)}
          </Text>
        </View>
      </View>
    </View>
  );
}
