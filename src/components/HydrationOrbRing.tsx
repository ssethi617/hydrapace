import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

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

function buildWavePath(
  waterY: number,
  amplitude: number,
  phase: number,
  wavelength: number
): string {
  const left = CENTER - INNER_RADIUS - 8;
  const right = CENTER + INNER_RADIUS + 8;
  const step = 10;
  let path = `M ${left} ${CENTER + INNER_RADIUS + 14} L ${left} ${waterY.toFixed(2)}`;
  for (let x = left; x <= right; x += step) {
    const y = waterY + Math.sin(((x - left) / wavelength) * Math.PI * 2 + phase) * amplitude;
    path += ` L ${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  path += ` L ${right} ${CENTER + INNER_RADIUS + 14} Z`;
  return path;
}

export function HydrationOrbRing({
  pacing,
  unit,
  isDynamicGoal,
  goalDeltaLabel,
}: HydrationOrbRingProps) {
  const { colors, isDark } = useHydraTheme();
  const [phase, setPhase] = useState(0);

  const ratio = Math.min(1, Math.max(0, pacing.consumedEffectiveMl / pacing.totalGoalMl));
  const percent = Math.min(100, Math.round(ratio * 100));

  useEffect(() => {
    let rafId = 0;
    let last = Date.now();
    const tick = () => {
      const now = Date.now();
      const dt = Math.min(50, now - last);
      last = now;
      setPhase((prev) => (prev + dt * 0.0022) % (Math.PI * 2));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // 3 segmented outer arcs (Morning 40% / Afternoon 40% / Evening 20%) across 360° with crisp gaps
  const gapDeg = 5;
  const segmentSpans: Array<{ start: number; end: number }> = [
    { start: gapDeg / 2, end: 144 - gapDeg / 2 },
    { start: 144 + gapDeg / 2, end: 288 - gapDeg / 2 },
    { start: 288 + gapDeg / 2, end: 360 - gapDeg / 2 },
  ];

  const vesselTop = CENTER - INNER_RADIUS;
  const vesselHeight = INNER_RADIUS * 2;
  // Softly keep wave slightly below rim at 100% or gently visible at bottom when 0%
  const fillVisualRatio = ratio <= 0 ? 0.04 : Math.min(0.985, 0.06 + ratio * 0.91);
  const waterY = vesselTop + vesselHeight * (1 - fillVisualRatio);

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

  const frontWave = buildWavePath(waterY, ratio >= 0.98 ? 2 : 5.5, phase, 138);
  const backWave = buildWavePath(waterY + 3, ratio >= 0.98 ? 1.5 : 4.5, phase + 2.2, 162);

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
        <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <Defs>
            <LinearGradient id="orbGlassGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={colors.orbGlassTop} />
              <Stop offset="100%" stopColor={colors.orbGlassBottom} />
            </LinearGradient>
            <LinearGradient id="liquidFrontGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={colors.orbWaveFrontStart} />
              <Stop offset="100%" stopColor={ratio >= 1 ? colors.accentTeal : colors.orbWaveFrontEnd} />
            </LinearGradient>
            <ClipPath id="orbClip">
              <Circle cx={CENTER} cy={CENTER} r={INNER_RADIUS} />
            </ClipPath>
          </Defs>

          {/* Outer 3-window pacing ring tracks + active fill */}
          {segmentSpans.map((seg, idx) => {
            const win = pacing.windows[idx];
            const fillRatio = win ? win.completionRatio : 0;
            const span = seg.end - seg.start;
            const fillEnd = seg.start + span * fillRatio;
            const trackColor = isDark ? '#1A2F42' : '#E2EBF3';
            const fillColor =
              win?.status === 'met'
                ? colors.accentTeal
                : win?.status === 'missed'
                ? colors.warning
                : colors.primary;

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

          {/* Inner mineral glass vessel */}
          <Circle
            cx={CENTER}
            cy={CENTER}
            r={INNER_RADIUS}
            fill="url(#orbGlassGrad)"
            stroke={colors.border}
            strokeWidth={1.25}
          />

          {/* Layered dual sine wave liquid */}
          <Path d={backWave} fill={colors.orbWaveBack} fillOpacity={isDark ? 0.35 : 0.48} clipPath="url(#orbClip)" />
          <Path d={frontWave} fill="url(#liquidFrontGrad)" fillOpacity={0.96} clipPath="url(#orbClip)" />

          {/* Subtle glass specular reflection */}
          <Path
            d={describeArc(CENTER, CENTER, INNER_RADIUS - 10, 295, 342)}
            stroke="rgba(255,255,255,0.52)"
            strokeWidth={4}
            strokeLinecap="round"
            fill="none"
          />

          {/* Current time-of-day pace marker on perimeter track */}
          <Circle
            cx={markerPos.x}
            cy={markerPos.y}
            r={6.5}
            fill={colors.surface}
            stroke={colors.ink}
            strokeWidth={2}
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
