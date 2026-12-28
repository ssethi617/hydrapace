import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Platform, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import {
  formatVolume,
  type PacingEvaluation,
  type UnitPreference,
} from '@/domain';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';

interface HydrationOrbRingProps {
  pacing: PacingEvaluation;
  unit: UnitPreference;
  isDynamicGoal: boolean;
  goalDeltaLabel?: string | null;
}

const SIZE = 264;
const CENTER = SIZE / 2;
const OUTER_RADIUS = 118;
const OUTER_STROKE = 9;
const INNER_RADIUS = 96;
const VESSEL_DIAMETER = INNER_RADIUS * 2; // 192
const WAVE_SVG_WIDTH = VESSEL_DIAMETER * 2; // 384 (2 exact wavelengths)

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, radius: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, radius, endAngle);
  const end = polarToCartesian(cx, cy, radius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function buildPeriodicWavePath(
  waterY: number,
  amplitude: number,
  phaseOffset: number
): string {
  const step = 8;
  const wavelength = VESSEL_DIAMETER;
  let path = `M 0 ${VESSEL_DIAMETER + 14} L 0 ${(waterY + Math.sin(phaseOffset) * amplitude).toFixed(2)}`;
  for (let x = step; x <= WAVE_SVG_WIDTH; x += step) {
    const y = waterY + Math.sin((x / wavelength) * Math.PI * 2 + phaseOffset) * amplitude;
    path += ` L ${x} ${y.toFixed(2)}`;
  }
  path += ` L ${WAVE_SVG_WIDTH} ${VESSEL_DIAMETER + 14} Z`;
  return path;
}

export function HydrationOrbRing({
  pacing,
  unit,
  isDynamicGoal,
  goalDeltaLabel,
}: HydrationOrbRingProps) {
  const { colors, isDark } = useHydraTheme();
  const frontAnim = useRef(new Animated.Value(0)).current;
  const backAnim = useRef(new Animated.Value(0)).current;

  const ratio = Math.min(1, Math.max(0, pacing.consumedEffectiveMl / pacing.totalGoalMl));
  const percent = Math.min(100, Math.round(ratio * 100));

  useEffect(() => {
    const useNativeDriver = Platform.OS !== 'web';
    const frontLoop = Animated.loop(
      Animated.timing(frontAnim, {
        toValue: 1,
        duration: 4200,
        easing: Easing.linear,
        useNativeDriver,
      })
    );
    const backLoop = Animated.loop(
      Animated.timing(backAnim, {
        toValue: 1,
        duration: 6000,
        easing: Easing.linear,
        useNativeDriver,
      })
    );
    frontLoop.start();
    backLoop.start();
    return () => {
      frontLoop.stop();
      backLoop.stop();
    };
  }, [backAnim, frontAnim]);

  // 3 segmented outer arcs (Morning 40% / Afternoon 40% / Evening 20%) across 360° with crisp gaps
  const gapDeg = 5;
  const segmentSpans: Array<{ start: number; end: number }> = [
    { start: gapDeg / 2, end: 144 - gapDeg / 2 },
    { start: 144 + gapDeg / 2, end: 288 - gapDeg / 2 },
    { start: 288 + gapDeg / 2, end: 360 - gapDeg / 2 },
  ];

  // Softly keep wave slightly below rim at 100% or gently visible at bottom when 0%
  const fillVisualRatio = ratio <= 0 ? 0.04 : Math.min(0.985, 0.06 + ratio * 0.91);
  const localWaterY = VESSEL_DIAMETER * (1 - fillVisualRatio);
  const isNearFull = ratio >= 0.98;

  const markerAngle = pacing.dayProgressRatio * 360;
  const markerPos = polarToCartesian(CENTER, CENTER, OUTER_RADIUS, markerAngle);

  const paceMeta = (() => {
    switch (pacing.paceState) {
      case 'complete':
        return { label: 'Goal Met', color: colors.accentTeal, bg: colors.accentTealSoft };
      case 'ahead':
        return { label: 'Ahead of Pace', color: colors.accentTeal, bg: colors.accentTealSoft };
      case 'behind':
        return { label: 'Catch Up Slowly', color: colors.warning, bg: colors.warningSoft };
      case 'cutoff':
        return { label: 'Cutoff Active', color: colors.warning, bg: colors.warningSoft };
      default:
        return { label: 'On Pace', color: colors.primary, bg: colors.primarySoft };
    }
  })();

  const frontWave = useMemo(
    () => buildPeriodicWavePath(localWaterY, isNearFull ? 2 : 5.5, 0),
    [isNearFull, localWaterY]
  );
  const backWave = useMemo(
    () => buildPeriodicWavePath(localWaterY + 3, isNearFull ? 1.5 : 4.5, Math.PI * 0.7),
    [isNearFull, localWaterY]
  );

  const frontTranslateX = frontAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -VESSEL_DIAMETER],
  });
  const backTranslateX = backAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-VESSEL_DIAMETER, 0],
  });

  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 6 }}>
      <View
        style={{
          width: SIZE,
          height: SIZE,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* Static outer 3-window ring, vessel backing & current time marker */}
        <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <Defs>
            <LinearGradient id="orbGlassGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={colors.orbGlassTop} />
              <Stop offset="100%" stopColor={colors.orbGlassBottom} />
            </LinearGradient>
          </Defs>

          {segmentSpans.map((seg, idx) => {
            const trackColor = isDark ? '#1A2F42' : '#E2EBF3';
            return (
              <Path
                key={`track-${idx}`}
                d={describeArc(CENTER, CENTER, OUTER_RADIUS, seg.start, seg.end)}
                stroke={trackColor}
                strokeWidth={OUTER_STROKE}
                strokeLinecap="round"
                fill="none"
              />
            );
          })}

          {segmentSpans.map((seg, idx) => {
            const win = pacing.windows[idx];
            const fillRatio = win ? win.completionRatio : 0;
            if (fillRatio <= 0.01) return null;
            const span = seg.end - seg.start;
            const fillEnd = seg.start + Math.max(2, span * fillRatio);
            const fillColor =
              win?.status === 'met'
                ? colors.accentTeal
                : win?.status === 'missed'
                ? colors.warning
                : colors.primary;
            return (
              <Path
                key={`fill-${idx}`}
                d={describeArc(CENTER, CENTER, OUTER_RADIUS, seg.start, Math.min(seg.end, fillEnd))}
                stroke={fillColor}
                strokeWidth={OUTER_STROKE}
                strokeLinecap="round"
                fill="none"
              />
            );
          })}

          <Circle
            cx={CENTER}
            cy={CENTER}
            r={INNER_RADIUS}
            fill="url(#orbGlassGrad)"
            stroke={colors.border}
            strokeWidth={1.25}
          />

          <Circle
            cx={markerPos.x}
            cy={markerPos.y}
            r={6.5}
            fill={colors.surface}
            stroke={colors.ink}
            strokeWidth={2}
          />
        </Svg>

        {/* Circular clipped container with native-driver dual sine waves (0 JS re-renders/frame) */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: VESSEL_DIAMETER,
            height: VESSEL_DIAMETER,
            borderRadius: INNER_RADIUS,
            overflow: 'hidden',
          }}
        >
          <Animated.View
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: WAVE_SVG_WIDTH,
              height: VESSEL_DIAMETER,
              transform: [{ translateX: backTranslateX }],
            }}
          >
            <Svg width={WAVE_SVG_WIDTH} height={VESSEL_DIAMETER} viewBox={`0 0 ${WAVE_SVG_WIDTH} ${VESSEL_DIAMETER}`}>
              <Path d={backWave} fill={colors.orbWaveBack} fillOpacity={isDark ? 0.35 : 0.48} />
            </Svg>
          </Animated.View>

          <Animated.View
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: WAVE_SVG_WIDTH,
              height: VESSEL_DIAMETER,
              transform: [{ translateX: frontTranslateX }],
            }}
          >
            <Svg width={WAVE_SVG_WIDTH} height={VESSEL_DIAMETER} viewBox={`0 0 ${WAVE_SVG_WIDTH} ${VESSEL_DIAMETER}`}>
              <Defs>
                <LinearGradient id="liquidFrontGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor={colors.orbWaveFrontStart} />
                  <Stop offset="100%" stopColor={ratio >= 1 ? colors.accentTeal : colors.orbWaveFrontEnd} />
                </LinearGradient>
              </Defs>
              <Path d={frontWave} fill="url(#liquidFrontGrad)" fillOpacity={0.96} />
            </Svg>
          </Animated.View>
        </View>

        {/* Subtle glass specular reflection overlay */}
        <Svg
          pointerEvents="none"
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          style={{ position: 'absolute' }}
        >
          <Path
            d={describeArc(CENTER, CENTER, INNER_RADIUS - 10, 295, 342)}
            stroke="rgba(255,255,255,0.52)"
            strokeWidth={4}
            strokeLinecap="round"
            fill="none"
          />
        </Svg>

        {/* Centered crisp tabular typography inside subtle frosted readout lens */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 18,
            paddingVertical: 12,
            borderRadius: 24,
            backgroundColor: isDark ? 'rgba(8,19,29,0.58)' : 'rgba(255,255,255,0.78)',
            borderWidth: 1,
            borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.9)',
            minWidth: 138,
          }}
        >
          <Text
            style={{
              fontFamily: FONT_FAMILY.extrabold,
              fontSize: 38,
              letterSpacing: -1.3,
              color: colors.ink,
              lineHeight: 42,
              ...TABULAR_NUMS,
            }}
          >
            {percent}%
          </Text>
          <Text
            style={{
              fontFamily: FONT_FAMILY.bold,
              fontSize: 14,
              color: colors.ink,
              marginTop: 1,
              ...TABULAR_NUMS,
            }}
          >
            {formatVolume(pacing.consumedEffectiveMl, unit)}
          </Text>
          <Text
            style={{
              fontFamily: FONT_FAMILY.semibold,
              fontSize: 11.5,
              color: colors.inkSecondary,
              marginTop: 1,
              ...TABULAR_NUMS,
            }}
          >
            of {formatVolume(pacing.totalGoalMl, unit)}
            {isDynamicGoal && goalDeltaLabel ? ` (${goalDeltaLabel})` : ''}
          </Text>
        </View>
      </View>

      <View
        style={{
          marginTop: 8,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <View
          style={{
            backgroundColor: paceMeta.bg,
            paddingHorizontal: 12,
            paddingVertical: 5,
            borderRadius: 999,
          }}
        >
          <Text
            style={{
              fontFamily: FONT_FAMILY.semibold,
              fontSize: 12,
              color: paceMeta.color,
            }}
          >
            {paceMeta.label}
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
          {pacing.remainingGoalMl > 0
            ? `${formatVolume(pacing.remainingGoalMl, unit)} left today`
            : 'Daily hydration target reached'}
        </Text>
      </View>
    </View>
  );
}
