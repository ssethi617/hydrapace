import { LinearGradient } from 'expo-linear-gradient';
import { Droplets, Fish, Moon, Smartphone } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import {
  formatVolumeCompact,
  type WidgetSnapshot,
} from '@/domain';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';

interface WidgetPreviewCardProps {
  snapshot: WidgetSnapshot | null;
  onQuickLog?: () => void;
}

export function WidgetPreviewCard({ snapshot, onQuickLog }: WidgetPreviewCardProps) {
  const { colors } = useHydraTheme();
  if (!snapshot) return null;

  const pct = Math.min(100, Math.max(0, snapshot.percentComplete));
  const fillHeightPct = Math.max(16, Math.min(92, pct));
  const primaryCompact = formatVolumeCompact(snapshot.primaryContainerMl, snapshot.unit);
  const windowRemainingText =
    snapshot.activeWindowRemainingMl > 0
      ? `${snapshot.activeWindowLabel}: ${formatVolumeCompact(snapshot.activeWindowRemainingMl, snapshot.unit)} left`
      : `${snapshot.activeWindowLabel}: On target`;

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: 22,
        padding: 16,
        borderWidth: 1,
        borderColor: colors.border,
        gap: 13,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1 }}>
          <Smartphone size={15} color={colors.primary} />
          <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14, color: colors.ink }}>
            Companion Aquarium Widgets
          </Text>
        </View>
        <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11, color: colors.inkTertiary }}>
          Home &amp; Lock Screen
        </Text>
      </View>

      {/* Lock Screen / Dynamic Island miniature pill preview */}
      <View
        style={{
          backgroundColor: '#030A16',
          borderRadius: 999,
          paddingHorizontal: 14,
          paddingVertical: 8,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          alignSelf: 'center',
          width: '88%',
          borderWidth: 1,
          borderColor: 'rgba(103, 232, 249, 0.25)',
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Fish size={13} color="#67E8F9" />
          <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: '#ECFEFF', ...TABULAR_NUMS }}>
            {pct}%
          </Text>
        </View>
        <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11, color: '#A5F3FC', ...TABULAR_NUMS }}>
          {snapshot.streakDays}d · +{primaryCompact}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <Moon size={11} color="#94A3B8" />
          <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 10, color: '#94A3B8', ...TABULAR_NUMS }}>
            {snapshot.cutoffTime}
          </Text>
        </View>
      </View>

      {/* Home Screen Miniature Bioluminescent Aquarium Widget */}
      <View
        style={{
          borderRadius: 20,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: 'rgba(103, 232, 249, 0.34)',
          backgroundColor: '#040F1E',
          minHeight: 116,
          position: 'relative',
        }}
      >
        {/* Dynamic living water fill */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: `${fillHeightPct}%`,
            overflow: 'hidden',
          }}
        >
          <LinearGradient
            colors={
              snapshot.isSleepMode
                ? ['rgba(30, 58, 138, 0.48)', 'rgba(2, 6, 23, 0.85)']
                : ['rgba(6, 182, 212, 0.44)', 'rgba(8, 145, 178, 0.38)', 'rgba(4, 28, 50, 0.82)']
            }
            style={{ flex: 1 }}
          />
          <View
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 2,
              backgroundColor: snapshot.isSleepMode ? 'rgba(129, 140, 248, 0.55)' : 'rgba(103, 232, 249, 0.72)',
            }}
          />
        </View>

        <View style={{ padding: 14, gap: 9 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Fish size={14} color="#67E8F9" />
              <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 11.5, color: '#CFFAFE', letterSpacing: 0.2 }}>
                HydraPace Aquarium
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Moon size={11} color="#A5F3FC" />
              <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 10.5, color: '#A5F3FC', ...TABULAR_NUMS }}>
                Cutoff {snapshot.cutoffTime}
              </Text>
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <View style={{ flex: 1, gap: 5 }}>
              <Text style={{ fontFamily: FONT_FAMILY.extrabold, fontSize: 27, color: '#FFFFFF', lineHeight: 30, ...TABULAR_NUMS }}>
                {pct}%
              </Text>
              <View style={{ height: 5, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.16)', overflow: 'hidden' }}>
                <View style={{ height: '100%', width: `${pct}%`, backgroundColor: '#22D3EE', borderRadius: 999 }} />
              </View>
              <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11.5, color: '#E0F2FE', ...TABULAR_NUMS }}>
                {windowRemainingText}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Widget quick log plus ${primaryCompact}`}
              onPress={onQuickLog}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                backgroundColor: pressed ? '#06B6D4' : '#22D3EE',
                paddingHorizontal: 13,
                paddingVertical: 10,
                borderRadius: 14,
                minHeight: 42,
              })}
            >
              <Droplets size={14} color="#03131E" strokeWidth={2.5} />
              <Text style={{ fontFamily: FONT_FAMILY.extrabold, fontSize: 12.5, color: '#03131E', ...TABULAR_NUMS }}>
                + {primaryCompact}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11.5, color: colors.inkTertiary, lineHeight: 16 }}>
        Add the HydraPace widget on your Home or Lock Screen to tap +{primaryCompact} without opening the app.
      </Text>
    </View>
  );
}
