import { useState } from 'react';
import { BlurView } from 'expo-blur';
import { Moon } from 'lucide-react-native';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import {
  formatVolume,
  formatVolumeCompact,
  getBeverageDefinition,
  type DrinkLog,
  type TimelineLayout,
  type UnitPreference,
} from '@/domain';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';

export interface GraphicalTimelineTrackerProps {
  layout: TimelineLayout;
  unit: UnitPreference;
  onPressLog: (log: DrinkLog) => void;
}

const TRACK_HEIGHT = 56;
const TRACK_CENTER_Y = TRACK_HEIGHT / 2;
const HORIZONTAL_INSET = 12;

export function GraphicalTimelineTracker({
  layout,
  unit,
  onPressLog,
}: GraphicalTimelineTrackerProps) {
  const { colors } = useHydraTheme();
  const [innerWidth, setInnerWidth] = useState(0);

  const handleTrackLayout = (event: LayoutChangeEvent) => {
    const measured = event.nativeEvent.layout.width;
    if (measured > 0 && Math.abs(measured - innerWidth) > 0.5) {
      setInnerWidth(measured);
    }
  };

  const usableWidth = Math.max(0, innerWidth - HORIZONTAL_INSET * 2);
  const nowX = HORIZONTAL_INSET + usableWidth * layout.nowXRatio;

  return (
    <View
      style={{
        borderRadius: 22,
        backgroundColor: 'rgba(4, 16, 30, 0.62)',
        borderWidth: 1,
        borderColor: colors.glassBorder,
        paddingHorizontal: 14,
        paddingTop: 10,
        paddingBottom: 11,
        shadowColor: '#020612',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.36,
        shadowRadius: 22,
        elevation: 8,
      }}
    >
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: 22,
            overflow: 'hidden',
          },
        ]}
      >
        <BlurView intensity={24} tint="dark" style={StyleSheet.absoluteFill} />
      </View>

      {/* Subtle header strip */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 2,
          paddingHorizontal: 2,
        }}
      >
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            fontFamily: FONT_FAMILY.bold,
            fontSize: 10,
            letterSpacing: 0.9,
            color: colors.glassTextMuted,
          }}
        >
          {"TODAY'S STREAM"}
        </Text>
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            fontFamily: FONT_FAMILY.semibold,
            fontSize: 10.5,
            color: colors.aquariumCrest,
            ...TABULAR_NUMS,
          }}
        >
          {layout.droplets.length === 0
            ? 'No pours yet'
            : `${layout.droplets.length} ${layout.droplets.length === 1 ? 'pour' : 'pours'}`}
        </Text>
      </View>

      {/* Horizontal graphical timeline track */}
      <View
        onLayout={handleTrackLayout}
        style={{
          height: TRACK_HEIGHT,
          justifyContent: 'center',
        }}
      >
        {/* Full inactive hairline track */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: HORIZONTAL_INSET,
            right: HORIZONTAL_INSET,
            top: TRACK_CENTER_Y - 1.5,
            height: 3,
            borderRadius: 999,
            backgroundColor: 'rgba(103, 232, 249, 0.16)',
          }}
        />

        {/* Elapsed luminous cyan stream */}
        {innerWidth > 0 && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: HORIZONTAL_INSET,
              top: TRACK_CENTER_Y - 1.5,
              width: Math.max(0, usableWidth * layout.nowXRatio),
              height: 3,
              borderRadius: 999,
              backgroundColor: colors.aquariumGlow,
              opacity: 0.72,
            }}
          />
        )}

        {/* Milestone vertical tick notches */}
        {innerWidth > 0 &&
          layout.milestones.map((milestone) => {
            const x = HORIZONTAL_INSET + usableWidth * milestone.xRatio;
            return (
              <View
                key={`tick-${milestone.key}`}
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: x - (milestone.isActive ? 1 : 0.75),
                  top: TRACK_CENTER_Y - (milestone.isCutoff ? 9 : milestone.isActive ? 8 : 6),
                  width: milestone.isActive ? 2 : 1.5,
                  height: milestone.isCutoff ? 18 : milestone.isActive ? 16 : 12,
                  borderRadius: 999,
                  backgroundColor: milestone.isCutoff
                    ? 'rgba(167, 139, 250, 0.56)'
                    : milestone.isActive
                      ? colors.aquariumCrest
                      : 'rgba(207, 250, 254, 0.28)',
                }}
              />
            );
          })}

        {/* Subtle empty state micro-hint inside track */}
        {layout.droplets.length === 0 && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: HORIZONTAL_INSET + 4,
              right: HORIZONTAL_INSET + 4,
              top: 4,
              alignItems: 'center',
            }}
          >
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={1.3}
              style={{
                fontFamily: FONT_FAMILY.medium,
                fontSize: 10.5,
                color: 'rgba(207, 250, 254, 0.58)',
              }}
            >
              {"Tap or hold above to drop your first drink on today's stream"}
            </Text>
          </View>
        )}

        {/* Live current-time glowing cyan marker dot */}
        {innerWidth > 0 && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: nowX - 9,
              top: TRACK_CENTER_Y - 9,
              width: 18,
              height: 18,
              borderRadius: 9,
              backgroundColor: 'rgba(34, 211, 238, 0.24)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: '#ECFEFF',
                borderWidth: 1.5,
                borderColor: colors.aquariumGlow,
              }}
            />
          </View>
        )}

        {/* Tappable, glowing, volume-scaled, beverage-color-coded droplet nodes */}
        {innerWidth > 0 &&
          [...layout.droplets]
            .sort((a, b) => b.radiusPx - a.radiusPx)
            .map((node) => {
              const def = getBeverageDefinition(node.log.beverageType);
              const diameter = node.radiusPx * 2;
              const centerX = HORIZONTAL_INSET + usableWidth * node.xRatio;
              const centerY = TRACK_CENTER_Y + node.yOffsetPx;
              const label = `${def.label}, ${formatVolume(node.log.rawVolumeMl, unit)} at ${node.timeLabel}. Tap to edit.`;
              const glowSize = diameter + 8;

              return (
                <Pressable
                  key={node.log.id}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  hitSlop={10}
                  onPress={() => onPressLog(node.log)}
                  style={({ pressed }) => ({
                    position: 'absolute',
                    left: centerX - glowSize / 2,
                    top: centerY - glowSize / 2,
                    width: glowSize,
                    height: glowSize,
                    zIndex: Math.round(30 - node.radiusPx),
                    alignItems: 'center',
                    justifyContent: 'center',
                    transform: [{ scale: pressed ? 1.18 : 1 }],
                  })}
                >
                  {/* Soft outer bioluminescent aura */}
                  <View
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      width: glowSize,
                      height: glowSize,
                      borderRadius: glowSize / 2,
                      backgroundColor: node.colorHex,
                      opacity: 0.24,
                    }}
                  />
                  {/* Translucent glossy droplet bubble */}
                  <View
                    pointerEvents="none"
                    style={{
                      width: diameter,
                      height: diameter,
                      borderRadius: diameter / 2,
                      backgroundColor: node.colorHex,
                      borderWidth: 1.5,
                      borderColor: 'rgba(255, 255, 255, 0.78)',
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: 0.92,
                    }}
                  >
                    {/* Specular highlight glint */}
                    <View
                      style={{
                        position: 'absolute',
                        top: Math.max(2, diameter * 0.16),
                        left: Math.max(2.5, diameter * 0.2),
                        width: Math.max(4, diameter * 0.34),
                        height: Math.max(2.5, diameter * 0.2),
                        borderRadius: 999,
                        backgroundColor: 'rgba(255, 255, 255, 0.78)',
                        transform: [{ rotate: '-28deg' }],
                      }}
                    />
                    {diameter >= 26 && (
                      <Text
                        numberOfLines={1}
                        maxFontSizeMultiplier={1.2}
                        style={{
                          fontFamily: FONT_FAMILY.extrabold,
                          fontSize: 7.5,
                          color: '#03131E',
                          marginTop: 2,
                          ...TABULAR_NUMS,
                        }}
                      >
                        {formatVolumeCompact(node.log.rawVolumeMl, unit)}
                      </Text>
                    )}
                  </View>
                </Pressable>
              );
            })}
      </View>

      {/* Bottom milestone labels & compact window targets */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          marginTop: 3,
          paddingHorizontal: 2,
          gap: 4,
        }}
      >
        {layout.milestones.map((milestone, idx) => {
          const isFirst = idx === 0;
          const isLast = idx === layout.milestones.length - 1 || milestone.isCutoff;
          const isActive = Boolean(milestone.isActive);
          let targetLabel: string | null = null;
          let targetColor = 'rgba(207, 250, 254, 0.56)';

          if (!milestone.isCutoff && milestone.targetMl !== undefined) {
            if (milestone.status === 'met') {
              targetLabel = '✓';
              targetColor = '#5EEAD4';
            } else if (milestone.status === 'active') {
              const leftMl = milestone.remainingMl ?? Math.max(0, milestone.targetMl - (milestone.consumedMl ?? 0));
              targetLabel = leftMl > 0 ? `${formatVolumeCompact(leftMl, unit)} left` : '✓';
              targetColor = leftMl > 0 ? '#67E8F9' : '#5EEAD4';
            } else {
              targetLabel = formatVolumeCompact(milestone.targetMl, unit);
              targetColor = 'rgba(207, 250, 254, 0.54)';
            }
          }

          return (
            <View
              key={milestone.key}
              accessibilityLabel={
                !milestone.isCutoff && milestone.targetMl !== undefined
                  ? `${milestone.label} at ${milestone.clockLabel}, ${
                      milestone.status === 'met'
                        ? 'target met'
                        : milestone.status === 'active'
                          ? `${formatVolumeCompact(milestone.remainingMl ?? 0, unit)} remaining`
                          : `target ${formatVolumeCompact(milestone.targetMl, unit)}`
                    }`
                  : `${milestone.label} at ${milestone.clockLabel}`
              }
              style={{
                flex: isFirst || isLast ? undefined : 1,
                alignItems: isFirst ? 'flex-start' : isLast ? 'flex-end' : 'center',
                paddingHorizontal: isActive ? 6 : 2,
                paddingVertical: 3,
                borderRadius: 9,
                backgroundColor: isActive ? 'rgba(34, 211, 238, 0.12)' : 'transparent',
                borderWidth: isActive ? 1 : 0,
                borderColor: isActive ? 'rgba(103, 232, 249, 0.28)' : 'transparent',
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                {milestone.isCutoff && <Moon size={9.5} color="#C4B5FD" />}
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.3}
                  style={{
                    fontFamily: FONT_FAMILY.bold,
                    fontSize: 9.5,
                    color: milestone.isCutoff
                      ? '#DDD6FE'
                      : isActive
                        ? '#67E8F9'
                        : '#CFFAFE',
                    ...TABULAR_NUMS,
                  }}
                >
                  {milestone.clockLabel}
                </Text>
              </View>
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.3}
                style={{
                  fontFamily: isActive ? FONT_FAMILY.semibold : FONT_FAMILY.medium,
                  fontSize: 8.5,
                  color: milestone.isCutoff
                    ? 'rgba(196, 181, 253, 0.78)'
                    : isActive
                      ? '#A5F3FC'
                      : 'rgba(207, 250, 254, 0.56)',
                  marginTop: 1,
                }}
              >
                {milestone.isCutoff ? 'Cutoff' : milestone.label}
              </Text>
              {targetLabel !== null && (
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.3}
                  style={{
                    fontFamily: isActive || milestone.status === 'met' ? FONT_FAMILY.bold : FONT_FAMILY.medium,
                    fontSize: 8.5,
                    color: targetColor,
                    marginTop: 1,
                    ...TABULAR_NUMS,
                  }}
                >
                  {targetLabel}
                </Text>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}
