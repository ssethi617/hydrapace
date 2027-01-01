import { LinearGradient } from 'expo-linear-gradient';
import { CheckCircle2, Droplets, Fish, PlusSquare, Snowflake, Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { formatVolumeCompact, type TankTheme, type UnitPreference } from '@/domain';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';

export interface WidgetSetupCardProps {
  primaryContainerMl: number;
  unit: UnitPreference;
  baseGoalMl: number;
  tankTheme: TankTheme;
  onPinWidget: () => Promise<boolean>;
}

export function WidgetSetupCard({
  primaryContainerMl,
  unit,
  baseGoalMl,
  tankTheme,
  onPinWidget,
}: WidgetSetupCardProps) {
  const { colors } = useHydraTheme();
  const [pinState, setPinState] = useState<'idle' | 'requesting' | 'pinned' | 'manual'>('idle');

  const compactVol = formatVolumeCompact(primaryContainerMl, unit);
  const sampleGoalRemaining = formatVolumeCompact(Math.max(200, Math.round(baseGoalMl * 0.32)), unit);

  const themeColors: readonly [string, string, string] =
    tankTheme === 'glacier'
      ? ['rgba(56, 189, 248, 0.42)', 'rgba(14, 116, 144, 0.38)', 'rgba(7, 28, 46, 0.9)']
      : tankTheme === 'zen'
        ? ['rgba(45, 212, 191, 0.34)', 'rgba(15, 118, 110, 0.32)', 'rgba(4, 25, 38, 0.9)']
        : ['rgba(6, 182, 212, 0.46)', 'rgba(8, 145, 178, 0.4)', 'rgba(4, 28, 50, 0.9)'];

  const crestColor =
    tankTheme === 'glacier' ? '#BAE6FD' : tankTheme === 'zen' ? '#5EEAD4' : '#67E8F9';

  const handlePin = async () => {
    if (pinState === 'requesting') return;
    setPinState('requesting');
    try {
      const pinned = await onPinWidget();
      setPinState(pinned ? 'pinned' : 'manual');
    } catch {
      setPinState('manual');
    }
  };

  return (
    <View
      style={{
        backgroundColor: colors.glassSurface,
        borderRadius: 24,
        padding: 16,
        borderWidth: 1,
        borderColor: colors.glassBorder,
        gap: 14,
      }}
    >
      {/* Miniature Android Glance aquarium widget preview */}
      <View
        style={{
          borderRadius: 22,
          overflow: 'hidden',
          borderWidth: 1.2,
          borderColor: 'rgba(103, 232, 249, 0.36)',
          backgroundColor: '#040F1E',
          minHeight: 132,
          position: 'relative',
        }}
      >
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: '68%',
            overflow: 'hidden',
          }}
        >
          <LinearGradient colors={themeColors} style={{ flex: 1 }} />
          <View
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 2,
              backgroundColor: crestColor,
              opacity: 0.78,
            }}
          />
        </View>

        <View style={{ padding: 15, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {tankTheme === 'glacier' ? (
                <Snowflake size={14} color={crestColor} />
              ) : tankTheme === 'zen' ? (
                <Sparkles size={14} color={crestColor} />
              ) : (
                <Fish size={14} color={crestColor} />
              )}
              <Text
                maxFontSizeMultiplier={1.3}
                style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: '#E0F2FE' }}
              >
                HydraPace Widget
              </Text>
            </View>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                fontFamily: FONT_FAMILY.semibold,
                fontSize: 11,
                color: 'rgba(224, 242, 254, 0.76)',
                ...TABULAR_NUMS,
              }}
            >
              Preview
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <View style={{ flex: 1, gap: 6 }}>
              <Text
                maxFontSizeMultiplier={1.3}
                style={{
                  fontFamily: FONT_FAMILY.extrabold,
                  fontSize: 30,
                  color: '#FFFFFF',
                  lineHeight: 34,
                  ...TABULAR_NUMS,
                }}
              >
                68%
              </Text>
              <View
                style={{
                  height: 5,
                  borderRadius: 999,
                  backgroundColor: 'rgba(255,255,255,0.16)',
                  overflow: 'hidden',
                }}
              >
                <View
                  style={{
                    height: '100%',
                    width: '68%',
                    backgroundColor: crestColor,
                    borderRadius: 999,
                  }}
                />
              </View>
              <Text
                maxFontSizeMultiplier={1.3}
                style={{
                  fontFamily: FONT_FAMILY.medium,
                  fontSize: 11.5,
                  color: '#E0F2FE',
                  ...TABULAR_NUMS,
                }}
              >
                Afternoon: {sampleGoalRemaining} left
              </Text>
            </View>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                backgroundColor: colors.aquariumGlow,
                paddingHorizontal: 13,
                paddingVertical: 10,
                borderRadius: 14,
              }}
            >
              <Droplets size={14} color="#03131E" strokeWidth={2.5} />
              <Text
                maxFontSizeMultiplier={1.25}
                style={{
                  fontFamily: FONT_FAMILY.extrabold,
                  fontSize: 12.5,
                  color: '#03131E',
                  ...TABULAR_NUMS,
                }}
              >
                + {compactVol}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add Home Screen Widget"
        disabled={pinState === 'requesting'}
        onPress={() => {
          handlePin().catch(() => {});
        }}
        style={({ pressed }) => ({
          minHeight: 50,
          borderRadius: 15,
          backgroundColor:
            pinState === 'pinned'
              ? 'rgba(45, 212, 191, 0.2)'
              : pressed
                ? 'rgba(34, 211, 238, 0.26)'
                : 'rgba(34, 211, 238, 0.16)',
          borderWidth: 1.2,
          borderColor: pinState === 'pinned' ? '#2DD4BF' : 'rgba(103, 232, 249, 0.5)',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: pinState === 'requesting' ? 0.72 : 1,
        })}
      >
        {pinState === 'pinned' ? (
          <CheckCircle2 size={17} color="#5EEAD4" />
        ) : (
          <PlusSquare size={17} color={colors.aquariumCrest} />
        )}
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            fontFamily: FONT_FAMILY.bold,
            fontSize: 14,
            color: pinState === 'pinned' ? '#5EEAD4' : '#E0F2FE',
          }}
        >
          {pinState === 'requesting'
            ? 'Opening widget prompt...'
            : pinState === 'pinned'
              ? 'Widget Prompt Sent'
              : 'Add Home Screen Widget'}
        </Text>
      </Pressable>

      {pinState === 'manual' && (
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            fontFamily: FONT_FAMILY.semibold,
            fontSize: 11.5,
            color: '#FDE68A',
            textAlign: 'center',
          }}
        >
          Direct pin is unavailable on this launcher — add it manually below.
        </Text>
      )}

      <Text
        maxFontSizeMultiplier={1.3}
        style={{
          fontFamily: FONT_FAMILY.medium,
          fontSize: 12,
          color: colors.glassTextMuted,
          textAlign: 'center',
          lineHeight: 17,
        }}
      >
        Or long-press your home screen → Widgets → HydraPace
      </Text>
    </View>
  );
}
