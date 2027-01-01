import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

import type { TankTheme } from '@/domain';
import { useHydraTheme } from '@/theme';

export interface WaterRippleEvent {
  id: number;
  x: number;
  y: number;
}

export interface WaterSurfaceCanvasProps {
  width: number;
  height: number;
  waterLevelRatio: number;
  previewBoostRatio: number;
  tiltSlopeRad: number;
  isPouring: boolean;
  isSleepMode: boolean;
  isShadowed: boolean;
  rippleEvent: WaterRippleEvent | null;
  tankTheme?: TankTheme;
  reducedMotion?: boolean;
}

const WAVE_TOP_PAD = 64;
const MAX_TILT_RAD = 0.14;

interface PourBubbleSeed {
  id: number;
  dx: number;
  radius: number;
  risePx: number;
  durationMs: number;
  delayMs: number;
  driftX: number;
}

const POUR_BUBBLES: ReadonlyArray<PourBubbleSeed> = [
  { id: 0, dx: -26, radius: 3.4, risePx: 148, durationMs: 1120, delayMs: 0, driftX: -8 },
  { id: 1, dx: -16, radius: 2.2, risePx: 120, durationMs: 880, delayMs: 180, driftX: 6 },
  { id: 2, dx: -8, radius: 4.1, risePx: 170, durationMs: 1240, delayMs: 90, driftX: -5 },
  { id: 3, dx: 0, radius: 2.9, risePx: 135, durationMs: 960, delayMs: 300, driftX: 7 },
  { id: 4, dx: 9, radius: 4.5, risePx: 178, durationMs: 1340, delayMs: 210, driftX: -6 },
  { id: 5, dx: 18, radius: 2.6, risePx: 126, durationMs: 920, delayMs: 420, driftX: 9 },
  { id: 6, dx: 27, radius: 3.6, risePx: 156, durationMs: 1180, delayMs: 140, driftX: -7 },
  { id: 7, dx: -22, radius: 1.9, risePx: 98, durationMs: 790, delayMs: 520, driftX: 5 },
  { id: 8, dx: -11, radius: 3.1, risePx: 142, durationMs: 1050, delayMs: 610, driftX: -4 },
  { id: 9, dx: 5, radius: 2.4, risePx: 114, durationMs: 840, delayMs: 490, driftX: 6 },
  { id: 10, dx: 15, radius: 3.8, risePx: 162, durationMs: 1210, delayMs: 680, driftX: -8 },
  { id: 11, dx: 23, radius: 2.1, risePx: 104, durationMs: 820, delayMs: 760, driftX: 4 },
  { id: 12, dx: -4, radius: 3.2, risePx: 150, durationMs: 1090, delayMs: 830, driftX: 5 },
  { id: 13, dx: 12, radius: 1.8, risePx: 96, durationMs: 740, delayMs: 350, driftX: -5 },
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function buildWaveFillPath(
  period: number,
  svgWidth: number,
  totalHeight: number,
  baselineY: number,
  amplitude: number,
  secondaryAmp: number,
  phaseOffset: number
): string {
  const step = 12;
  const startY =
    baselineY +
    Math.sin(phaseOffset) * amplitude +
    Math.sin(phaseOffset * 2.1) * secondaryAmp;
  let d = `M 0 ${totalHeight.toFixed(1)} L 0 ${startY.toFixed(1)}`;
  for (let x = step; x <= svgWidth; x += step) {
    const theta = (x / period) * Math.PI * 2;
    const y =
      baselineY +
      Math.sin(theta + phaseOffset) * amplitude +
      Math.sin(theta * 2 + phaseOffset * 1.4) * secondaryAmp;
    d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  d += ` L ${svgWidth.toFixed(1)} ${totalHeight.toFixed(1)} Z`;
  return d;
}

function buildWaveCrestPath(
  period: number,
  svgWidth: number,
  baselineY: number,
  amplitude: number,
  secondaryAmp: number,
  phaseOffset: number
): string {
  const step = 12;
  const startY =
    baselineY +
    Math.sin(phaseOffset) * amplitude +
    Math.sin(phaseOffset * 2.1) * secondaryAmp;
  let d = `M 0 ${startY.toFixed(1)}`;
  for (let x = step; x <= svgWidth; x += step) {
    const theta = (x / period) * Math.PI * 2;
    const y =
      baselineY +
      Math.sin(theta + phaseOffset) * amplitude +
      Math.sin(theta * 2 + phaseOffset * 1.4) * secondaryAmp;
    d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

function PourBubbleParticle({
  seed,
  centerX,
  isPouring,
  crestColor,
  highlightColor,
  reducedMotion,
}: {
  seed: PourBubbleSeed;
  centerX: number;
  isPouring: boolean;
  crestColor: string;
  highlightColor: string;
  reducedMotion: boolean;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    cancelAnimation(progress);
    if (!isPouring || reducedMotion) {
      progress.value = reducedMotion ? 0 : withTiming(0, { duration: 180 });
      return;
    }
    progress.value = 0;
    progress.value = withDelay(
      seed.delayMs,
      withRepeat(
        withTiming(1, {
          duration: seed.durationMs,
          easing: Easing.out(Easing.quad),
        }),
        -1,
        false
      )
    );
    return () => {
      cancelAnimation(progress);
    };
  }, [isPouring, progress, reducedMotion, seed.delayMs, seed.durationMs]);

  const animStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const opacity =
      reducedMotion || !isPouring
        ? 0
        : p < 0.14
        ? (p / 0.14) * 0.85
        : (1 - (p - 0.14) / 0.86) * 0.85;
    return {
      opacity,
      transform: [
        { translateX: Math.sin(p * Math.PI * 2.5) * seed.driftX },
        { translateY: -p * seed.risePx },
        { scale: 0.72 + p * 0.45 },
      ],
    };
  });

  const size = seed.radius * 2 + 4;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: centerX + seed.dx - size / 2,
          top: 138,
          width: size,
          height: size,
        },
        animStyle,
      ]}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={seed.radius}
          fill={crestColor}
          fillOpacity={0.28}
          stroke={crestColor}
          strokeOpacity={0.82}
          strokeWidth={0.9}
        />
        <Circle
          cx={size / 2 - seed.radius * 0.32}
          cy={size / 2 - seed.radius * 0.32}
          r={Math.max(0.7, seed.radius * 0.28)}
          fill={highlightColor}
          fillOpacity={0.9}
        />
      </Svg>
    </Animated.View>
  );
}

function RippleRingBurst({
  event,
  crestColor,
  glowColor,
  innerColor,
  reducedMotion,
}: {
  event: WaterRippleEvent | null;
  crestColor: string;
  glowColor: string;
  innerColor: string;
  reducedMotion: boolean;
}) {
  const progress = useSharedValue(1);
  const posX = useSharedValue(0);
  const posY = useSharedValue(0);

  useEffect(() => {
    if (!event) return;
    posX.value = event.x;
    posY.value = event.y;
    cancelAnimation(progress);
    if (reducedMotion) {
      progress.value = 1;
      return;
    }
    progress.value = 0;
    progress.value = withTiming(1, {
      duration: 1350,
      easing: Easing.out(Easing.cubic),
    });
  }, [event, posX, posY, progress, reducedMotion]);

  const outerStyle = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: (1 - p) * 0.85,
      transform: [
        { translateX: posX.value - 90 },
        { translateY: posY.value - 34 },
        { scale: 0.22 + p * 1.45 },
      ],
    };
  });

  const innerStyle = useAnimatedStyle(() => {
    const p = Math.max(0, (progress.value - 0.14) / 0.86);
    const active = progress.value > 0.14 && progress.value < 1;
    return {
      opacity: active ? (1 - p) * 0.72 : 0,
      transform: [
        { translateX: posX.value - 90 },
        { translateY: posY.value - 34 },
        { scale: 0.12 + p * 1.05 },
      ],
    };
  });

  if (!event) return null;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[{ position: 'absolute', width: 180, height: 68 }, outerStyle]}>
        <Svg width={180} height={68} viewBox="0 0 180 68">
          <Ellipse
            cx={90}
            cy={34}
            rx={82}
            ry={24}
            fill="none"
            stroke={glowColor}
            strokeWidth={3.2}
            strokeOpacity={0.35}
          />
          <Ellipse
            cx={90}
            cy={34}
            rx={82}
            ry={24}
            fill="none"
            stroke={crestColor}
            strokeWidth={1.6}
            strokeOpacity={0.95}
          />
        </Svg>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', width: 180, height: 68 }, innerStyle]}>
        <Svg width={180} height={68} viewBox="0 0 180 68">
          <Ellipse
            cx={90}
            cy={34}
            rx={74}
            ry={21}
            fill="none"
            stroke={innerColor}
            strokeWidth={1.2}
            strokeOpacity={0.85}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

export function WaterSurfaceCanvas({
  width,
  height,
  waterLevelRatio,
  previewBoostRatio,
  tiltSlopeRad,
  isPouring,
  isSleepMode,
  isShadowed,
  rippleEvent,
  tankTheme = 'reef',
  reducedMotion = false,
}: WaterSurfaceCanvasProps) {
  const { colors } = useHydraTheme();

  const safeWidth = Math.max(width, 320);
  const safeHeight = Math.max(height, 480);

  const extraX = Math.ceil(safeWidth * 0.36);
  const planeWidth = safeWidth + extraX * 2;
  const planeHeight = Math.ceil(safeHeight * 1.48) + WAVE_TOP_PAD;
  const period = planeWidth;
  const waveSvgWidth = period * 2;

  const effectiveLevel = clamp(waterLevelRatio + previewBoostRatio, 0.12, 0.92);
  const targetTopY = safeHeight * (1 - effectiveLevel);
  const cappedTiltRad = reducedMotion ? 0 : clamp(tiltSlopeRad, -MAX_TILT_RAD, MAX_TILT_RAD);

  const waterTopSV = useSharedValue(targetTopY);
  const tiltSV = useSharedValue(cappedTiltRad);
  const frontPhaseSV = useSharedValue(0);
  const backPhaseSV = useSharedValue(0);
  const shimmerPhaseSV = useSharedValue(0);
  const pourOpacitySV = useSharedValue(isPouring ? 1 : 0);
  const streamFlowSV = useSharedValue(0);
  const splashPulseSV = useSharedValue(0);

  // Persist two ripple burst slots so rapid consecutive taps overlap cleanly
  const [rippleSlots, setRippleSlots] = useState<{
    a: WaterRippleEvent | null;
    b: WaterRippleEvent | null;
  }>({ a: null, b: null });

  useEffect(() => {
    if (!rippleEvent) return;
    setRippleSlots((prev) =>
      rippleEvent.id % 2 === 0
        ? { a: rippleEvent, b: prev.b }
        : { a: prev.a, b: rippleEvent }
    );
  }, [rippleEvent]);

  const slotAEvent = rippleSlots.a;
  const slotBEvent = rippleSlots.b;

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(waterTopSV);
      waterTopSV.value = targetTopY;
      return;
    }
    waterTopSV.value = withSpring(targetTopY, {
      damping: 16,
      stiffness: 65,
      mass: 1.05,
    });
  }, [reducedMotion, targetTopY, waterTopSV]);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(tiltSV);
      tiltSV.value = 0;
      return;
    }
    tiltSV.value = withSpring(cappedTiltRad, {
      damping: 14,
      stiffness: 80,
      mass: 0.9,
    });
  }, [cappedTiltRad, reducedMotion, tiltSV]);

  useEffect(() => {
    cancelAnimation(frontPhaseSV);
    cancelAnimation(backPhaseSV);
    cancelAnimation(shimmerPhaseSV);

    if (reducedMotion) {
      frontPhaseSV.value = 0;
      backPhaseSV.value = -period;
      shimmerPhaseSV.value = 0;
      return;
    }

    const frontDuration = isSleepMode ? 8800 : isPouring ? 2300 : isShadowed ? 6600 : 4900;
    const backDuration = isSleepMode ? 12400 : isPouring ? 3400 : isShadowed ? 9000 : 7100;
    const shimmerDuration = isSleepMode ? 10500 : 5400;

    frontPhaseSV.value = 0;
    frontPhaseSV.value = withRepeat(
      withTiming(-period, { duration: frontDuration, easing: Easing.linear }),
      -1,
      false
    );

    backPhaseSV.value = -period;
    backPhaseSV.value = withRepeat(
      withTiming(0, { duration: backDuration, easing: Easing.linear }),
      -1,
      false
    );

    shimmerPhaseSV.value = 0;
    shimmerPhaseSV.value = withRepeat(
      withSequence(
        withTiming(-period * 0.5, { duration: shimmerDuration, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: shimmerDuration, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );

    return () => {
      cancelAnimation(frontPhaseSV);
      cancelAnimation(backPhaseSV);
      cancelAnimation(shimmerPhaseSV);
    };
  }, [backPhaseSV, frontPhaseSV, isPouring, isShadowed, isSleepMode, period, reducedMotion, shimmerPhaseSV]);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(pourOpacitySV);
      cancelAnimation(streamFlowSV);
      cancelAnimation(splashPulseSV);
      pourOpacitySV.value = isPouring ? 0.65 : 0;
      streamFlowSV.value = 0;
      splashPulseSV.value = 0;
      return;
    }
    pourOpacitySV.value = withTiming(isPouring ? 1 : 0, { duration: isPouring ? 150 : 280 });
    if (isPouring) {
      streamFlowSV.value = 0;
      streamFlowSV.value = withRepeat(
        withTiming(1, { duration: 480, easing: Easing.linear }),
        -1,
        false
      );
      splashPulseSV.value = 0;
      splashPulseSV.value = withRepeat(
        withTiming(1, { duration: 760, easing: Easing.out(Easing.cubic) }),
        -1,
        false
      );
    } else {
      cancelAnimation(streamFlowSV);
      cancelAnimation(splashPulseSV);
    }
    return () => {
      cancelAnimation(streamFlowSV);
      cancelAnimation(splashPulseSV);
    };
  }, [isPouring, pourOpacitySV, reducedMotion, splashPulseSV, streamFlowSV]);

  const frontAmplitude = isSleepMode ? 4 : isPouring ? 11.5 : isShadowed ? 5.5 : 8.5;
  const backAmplitude = isSleepMode ? 3.5 : isPouring ? 9.5 : 7;

  const paths = useMemo(() => {
    return {
      backFill: buildWaveFillPath(
        period,
        waveSvgWidth,
        planeHeight,
        WAVE_TOP_PAD - 3,
        backAmplitude,
        backAmplitude * 0.32,
        Math.PI * 0.65
      ),
      backCrest: buildWaveCrestPath(
        period,
        waveSvgWidth,
        WAVE_TOP_PAD - 3,
        backAmplitude,
        backAmplitude * 0.32,
        Math.PI * 0.65
      ),
      frontFill: buildWaveFillPath(
        period,
        waveSvgWidth,
        planeHeight,
        WAVE_TOP_PAD,
        frontAmplitude,
        frontAmplitude * 0.28,
        0
      ),
      frontCrest: buildWaveCrestPath(
        period,
        waveSvgWidth,
        WAVE_TOP_PAD,
        frontAmplitude,
        frontAmplitude * 0.28,
        0
      ),
      causticPath: buildWaveCrestPath(
        period,
        waveSvgWidth,
        WAVE_TOP_PAD + 20,
        frontAmplitude * 0.65,
        2.5,
        1.15
      ),
      causticPathLower: buildWaveCrestPath(
        period,
        waveSvgWidth,
        WAVE_TOP_PAD + 48,
        frontAmplitude * 0.5,
        2,
        2.4
      ),
    };
  }, [backAmplitude, frontAmplitude, period, planeHeight, waveSvgWidth]);

  // Pivot tilt mathematically around (planeWidth / 2, WAVE_TOP_PAD) sitting exactly at y = waterTopSV
  const pivotOffsetY = planeHeight / 2 - WAVE_TOP_PAD;

  const tiltedPlaneStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: waterTopSV.value - WAVE_TOP_PAD },
      { translateY: -pivotOffsetY },
      { rotate: `${tiltSV.value}rad` },
      { translateY: pivotOffsetY },
    ],
  }));

  const frontWaveStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: frontPhaseSV.value }],
  }));

  const backWaveStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: backPhaseSV.value }],
  }));

  const causticStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shimmerPhaseSV.value }],
  }));

  const horizonGlowStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: waterTopSV.value - 84 }],
  }));

  const pourStreamContainerStyle = useAnimatedStyle(() => ({
    opacity: pourOpacitySV.value,
    height: Math.max(40, waterTopSV.value + 16),
  }));

  const streamStreakStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -64 + streamFlowSV.value * 128 }],
  }));

  const splashCrownAnchorStyle = useAnimatedStyle(() => ({
    opacity: pourOpacitySV.value,
    transform: [{ translateY: waterTopSV.value - 36 }],
  }));

  const splashOuterRingStyle = useAnimatedStyle(() => {
    const p = splashPulseSV.value;
    return {
      opacity: (1 - p) * 0.9,
      transform: [{ scaleX: 0.45 + p * 1.15 }, { scaleY: 0.55 + p * 0.72 }],
    };
  });

  const splashInnerRingStyle = useAnimatedStyle(() => {
    const p = (splashPulseSV.value + 0.5) % 1;
    return {
      opacity: (1 - p) * 0.75,
      transform: [{ scaleX: 0.3 + p * 0.9 }, { scaleY: 0.45 + p * 0.58 }],
    };
  });

  const pourBubbleAnchorStyle = useAnimatedStyle(() => ({
    opacity: pourOpacitySV.value,
    transform: [{ translateY: waterTopSV.value - 10 }],
  }));

  const themePalette =
    tankTheme === 'glacier'
      ? {
          waterTop: isSleepMode ? '#0B2B45' : isShadowed ? '#0F4C6E' : '#125F88',
          waterMid: isSleepMode ? '#071D33' : '#0C3554',
          waterDeep: isSleepMode ? '#04111F' : '#071D33',
          abyss: '#04111F',
          skyBottom: '#081D36',
          crest: '#E0F2FE',
          glow: '#BAE6FD',
          caustic: '#F0F9FF',
          pourCoreEdge: '#7DD3FC',
          pourCoreCenter: '#F8FAFC',
          pourCoreMid: '#38BDF8',
          pourCoreDeep: '#0284C7',
          rippleInner: '#E0F2FE',
        }
      : tankTheme === 'zen'
      ? {
          waterTop: isSleepMode ? '#0B2C30' : isShadowed ? '#0F4A4A' : '#115E59',
          waterMid: isSleepMode ? '#082028' : '#0F3F46',
          waterDeep: isSleepMode ? '#041014' : '#082028',
          abyss: '#041014',
          skyBottom: '#0B242B',
          crest: '#99F6E4',
          glow: '#5EEAD4',
          caustic: '#CCFBF1',
          pourCoreEdge: '#5EEAD4',
          pourCoreCenter: '#F0FDFA',
          pourCoreMid: '#2DD4BF',
          pourCoreDeep: '#0F766E',
          rippleInner: '#CCFBF1',
        }
      : {
          waterTop: isSleepMode ? '#09304C' : isShadowed ? '#0A5E7A' : colors.aquariumWaterTop,
          waterMid: isSleepMode ? colors.aquariumSleepTop : '#09435E',
          waterDeep: isSleepMode ? colors.aquariumSleepDeep : colors.aquariumWaterDeep,
          abyss: colors.aquariumSleepDeep,
          skyBottom: colors.aquariumSkyBottom,
          crest: colors.aquariumCrest,
          glow: colors.aquariumGlow,
          caustic: '#A5F3FC',
          pourCoreEdge: '#67E8F9',
          pourCoreCenter: '#ECFEFF',
          pourCoreMid: '#22D3EE',
          pourCoreDeep: '#0891B2',
          rippleInner: '#CFFAFE',
        };

  const crestOpacity = isSleepMode ? 0.34 : isShadowed ? 0.52 : 0.95;
  const glowOpacity = isSleepMode ? 0.14 : isShadowed ? 0.22 : 0.52;
  const causticOpacity = isSleepMode ? 0.1 : isShadowed ? 0.18 : 0.38;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* Soft radial bioluminescent horizon bloom riding behind the waterline */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: 0,
            top: 0,
            width: safeWidth,
            height: 168,
          },
          horizonGlowStyle,
        ]}
      >
        <Svg width={safeWidth} height={168} viewBox={`0 0 ${safeWidth} 168`}>
          <Defs>
            <RadialGradient id="horizonBloom" cx="50%" cy="54%" rx="62%" ry="48%">
              <Stop
                offset="0%"
                stopColor={themePalette.glow}
                stopOpacity={isSleepMode ? 0.12 : isShadowed ? 0.16 : 0.34}
              />
              <Stop
                offset="52%"
                stopColor={themePalette.waterTop}
                stopOpacity={isSleepMode ? 0.05 : 0.14}
              />
              <Stop offset="100%" stopColor={themePalette.skyBottom} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={safeWidth} height={168} fill="url(#horizonBloom)" />
        </Svg>
      </Animated.View>

      {/* Tilted water plane extending beyond viewport sides so sloshing never exposes corners */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: -extraX,
            top: 0,
            width: planeWidth,
            height: planeHeight,
          },
          tiltedPlaneStyle,
        ]}
      >
        {/* Back translucent wave */}
        <Animated.View
          style={[
            {
              position: 'absolute',
              left: 0,
              top: 0,
              width: waveSvgWidth,
              height: planeHeight,
            },
            backWaveStyle,
          ]}
        >
          <Svg
            width={waveSvgWidth}
            height={planeHeight}
            viewBox={`0 0 ${waveSvgWidth} ${planeHeight}`}
          >
            <Defs>
              <LinearGradient id="backWaveGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={themePalette.crest} stopOpacity={isSleepMode ? 0.14 : 0.28} />
                <Stop offset="26%" stopColor={themePalette.waterTop} stopOpacity={0.34} />
                <Stop offset="100%" stopColor={themePalette.waterDeep} stopOpacity={0.2} />
              </LinearGradient>
            </Defs>
            <Path d={paths.backFill} fill="url(#backWaveGrad)" />
            <Path
              d={paths.backCrest}
              fill="none"
              stroke={themePalette.glow}
              strokeWidth={1.6}
              strokeOpacity={isSleepMode ? 0.18 : 0.42}
            />
          </Svg>
        </Animated.View>

        {/* Front rich bioluminescent wave + glowing crest */}
        <Animated.View
          style={[
            {
              position: 'absolute',
              left: 0,
              top: 0,
              width: waveSvgWidth,
              height: planeHeight,
            },
            frontWaveStyle,
          ]}
        >
          <Svg
            width={waveSvgWidth}
            height={planeHeight}
            viewBox={`0 0 ${waveSvgWidth} ${planeHeight}`}
          >
            <Defs>
              <LinearGradient id="frontWaveGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={themePalette.waterTop} stopOpacity={isSleepMode ? 0.88 : 0.82} />
                <Stop offset="20%" stopColor={themePalette.waterMid} stopOpacity={0.91} />
                <Stop offset="58%" stopColor={themePalette.waterDeep} stopOpacity={0.96} />
                <Stop offset="100%" stopColor={themePalette.abyss} stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Path d={paths.frontFill} fill="url(#frontWaveGrad)" />
            {/* Wide soft bioluminescent crest aura */}
            <Path
              d={paths.frontCrest}
              fill="none"
              stroke={themePalette.glow}
              strokeWidth={11}
              strokeOpacity={glowOpacity * 0.42}
              strokeLinecap="round"
            />
            <Path
              d={paths.frontCrest}
              fill="none"
              stroke={themePalette.glow}
              strokeWidth={4.5}
              strokeOpacity={glowOpacity * 0.82}
              strokeLinecap="round"
            />
            {/* Crisp luminous crest line */}
            <Path
              d={paths.frontCrest}
              fill="none"
              stroke={themePalette.crest}
              strokeWidth={2.2}
              strokeOpacity={crestOpacity}
              strokeLinecap="round"
            />
          </Svg>
        </Animated.View>

        {/* Sub-surface caustic shimmer ribbons */}
        <Animated.View
          style={[
            {
              position: 'absolute',
              left: 0,
              top: 0,
              width: waveSvgWidth,
              height: WAVE_TOP_PAD + 90,
            },
            causticStyle,
          ]}
        >
          <Svg
            width={waveSvgWidth}
            height={WAVE_TOP_PAD + 90}
            viewBox={`0 0 ${waveSvgWidth} ${WAVE_TOP_PAD + 90}`}
          >
            <Path
              d={paths.causticPath}
              fill="none"
              stroke={themePalette.crest}
              strokeWidth={7}
              strokeOpacity={causticOpacity * 0.3}
              strokeLinecap="round"
            />
            <Path
              d={paths.causticPath}
              fill="none"
              stroke={themePalette.caustic}
              strokeWidth={1.6}
              strokeOpacity={causticOpacity * 0.72}
              strokeDasharray="28 36 16 44"
              strokeLinecap="round"
            />
            <Path
              d={paths.causticPathLower}
              fill="none"
              stroke={themePalette.glow}
              strokeWidth={1.4}
              strokeOpacity={causticOpacity * 0.42}
              strokeDasharray="18 52 34 40"
              strokeLinecap="round"
            />
          </Svg>
        </Animated.View>
      </Animated.View>

      {/* Pouring water stream falling from top edge into waterline */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: safeWidth * 0.5 - 24,
            top: 0,
            width: 48,
            overflow: 'hidden',
          },
          pourStreamContainerStyle,
        ]}
      >
        <Svg width={48} height={safeHeight} viewBox={`0 0 48 ${safeHeight}`}>
          <Defs>
            <LinearGradient id="pourOuterGrad" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor={themePalette.glow} stopOpacity={0} />
              <Stop offset="50%" stopColor={themePalette.glow} stopOpacity={0.42} />
              <Stop offset="100%" stopColor={themePalette.glow} stopOpacity={0} />
            </LinearGradient>
            <LinearGradient id="pourCoreGrad" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor={themePalette.pourCoreEdge} stopOpacity={0.18} />
              <Stop offset="45%" stopColor={themePalette.pourCoreCenter} stopOpacity={0.92} />
              <Stop offset="70%" stopColor={themePalette.pourCoreMid} stopOpacity={0.78} />
              <Stop offset="100%" stopColor={themePalette.pourCoreDeep} stopOpacity={0.22} />
            </LinearGradient>
          </Defs>
          <Rect x={2} y={0} width={44} height={safeHeight} fill="url(#pourOuterGrad)" />
          <Rect x={16} y={0} width={16} height={safeHeight} rx={8} fill="url(#pourCoreGrad)" />
        </Svg>

        <Animated.View
          style={[
            {
              position: 'absolute',
              left: 0,
              top: 0,
              width: 48,
              height: safeHeight + 128,
            },
            streamStreakStyle,
          ]}
        >
          <Svg width={48} height={safeHeight + 128} viewBox={`0 0 48 ${safeHeight + 128}`}>
            <Rect x={20} y={12} width={2.5} height={52} rx={1.25} fill={themePalette.pourCoreCenter} fillOpacity={0.85} />
            <Rect x={27} y={76} width={2} height={40} rx={1} fill={themePalette.caustic} fillOpacity={0.72} />
            <Rect x={21} y={142} width={3} height={58} rx={1.5} fill={themePalette.pourCoreCenter} fillOpacity={0.8} />
            <Rect x={26} y={226} width={2} height={44} rx={1} fill={themePalette.rippleInner} fillOpacity={0.75} />
            <Rect x={20} y={298} width={2.5} height={56} rx={1.25} fill={themePalette.pourCoreCenter} fillOpacity={0.8} />
            <Rect x={27} y={386} width={2} height={48} rx={1} fill={themePalette.caustic} fillOpacity={0.7} />
          </Svg>
        </Animated.View>
      </Animated.View>

      {/* Luminous splash crown at stream impact point */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: safeWidth * 0.5 - 70,
            top: 0,
            width: 140,
            height: 72,
            alignItems: 'center',
            justifyContent: 'center',
          },
          splashCrownAnchorStyle,
        ]}
      >
        <Svg width={140} height={72} viewBox="0 0 140 72" style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id="splashCore" cx="50%" cy="52%" rx="48%" ry="42%">
              <Stop offset="0%" stopColor={themePalette.pourCoreCenter} stopOpacity={0.88} />
              <Stop offset="45%" stopColor={themePalette.crest} stopOpacity={0.42} />
              <Stop offset="100%" stopColor={themePalette.glow} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={70} cy={38} rx={52} ry={22} fill="url(#splashCore)" />
          {/* Crown droplets flicking up from surface */}
          <Circle cx={42} cy={22} r={2.2} fill={themePalette.rippleInner} fillOpacity={0.85} />
          <Circle cx={54} cy={14} r={1.8} fill={themePalette.pourCoreCenter} fillOpacity={0.9} />
          <Circle cx={88} cy={16} r={2.1} fill={themePalette.pourCoreCenter} fillOpacity={0.88} />
          <Circle cx={100} cy={24} r={1.9} fill={themePalette.caustic} fillOpacity={0.82} />
        </Svg>

        <Animated.View style={[{ position: 'absolute', width: 120, height: 48 }, splashOuterRingStyle]}>
          <Svg width={120} height={48} viewBox="0 0 120 48">
            <Ellipse
              cx={60}
              cy={26}
              rx={52}
              ry={14}
              fill="none"
              stroke={themePalette.crest}
              strokeWidth={2.2}
              strokeOpacity={0.9}
            />
          </Svg>
        </Animated.View>

        <Animated.View style={[{ position: 'absolute', width: 120, height: 48 }, splashInnerRingStyle]}>
          <Svg width={120} height={48} viewBox="0 0 120 48">
            <Ellipse
              cx={60}
              cy={26}
              rx={44}
              ry={11}
              fill="none"
              stroke={themePalette.pourCoreCenter}
              strokeWidth={1.6}
              strokeOpacity={0.88}
            />
          </Svg>
        </Animated.View>
      </Animated.View>

      {/* Dense rising bubble plume under active pour stream */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: 0,
            top: 0,
            width: safeWidth,
            height: 200,
          },
          pourBubbleAnchorStyle,
        ]}
      >
        {POUR_BUBBLES.map((seed) => (
          <PourBubbleParticle
            key={seed.id}
            seed={seed}
            centerX={safeWidth * 0.5}
            isPouring={isPouring}
            crestColor={themePalette.crest}
            highlightColor={themePalette.pourCoreCenter}
            reducedMotion={reducedMotion}
          />
        ))}
      </Animated.View>

      {/* Dual-slot concentric tap ripple bursts */}
      <RippleRingBurst
        event={slotAEvent}
        crestColor={themePalette.crest}
        glowColor={themePalette.glow}
        innerColor={themePalette.rippleInner}
        reducedMotion={reducedMotion}
      />
      <RippleRingBurst
        event={slotBEvent}
        crestColor={themePalette.crest}
        glowColor={themePalette.glow}
        innerColor={themePalette.rippleInner}
        reducedMotion={reducedMotion}
      />
    </View>
  );
}
