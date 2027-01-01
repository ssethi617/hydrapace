import { useEffect, useMemo } from 'react';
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
import Svg, { Defs, LinearGradient, Path, Polygon, RadialGradient, Stop } from 'react-native-svg';

import type { WaterRippleEvent } from './WaterSurfaceCanvas';

export interface GlacierCubesLayerProps {
  width: number;
  height: number;
  waterLevelRatio: number;
  previewBoostRatio: number;
  tiltSlopeRad: number;
  currentStreak: number;
  percentComplete: number;
  isPouring: boolean;
  isSleepMode: boolean;
  isShadowed: boolean;
  rippleEvent: WaterRippleEvent | null;
  reducedMotion?: boolean;
}

interface IceCubeSeed {
  id: number;
  xRatio: number;
  size: number;
  baseTiltDeg: number;
  submergeOffsetPx: number;
  bobAmpPx: number;
  bobDurationMs: number;
  delayMs: number;
  depth: 'back' | 'front';
  unlockLabel: string;
}

const ICE_CUBE_SEEDS: ReadonlyArray<IceCubeSeed> = [
  { id: 0, xRatio: 0.16, size: 52, baseTiltDeg: -9, submergeOffsetPx: 14, bobAmpPx: 4.5, bobDurationMs: 3600, delayMs: 0, depth: 'front', unlockLabel: 'base' },
  { id: 1, xRatio: 0.48, size: 58, baseTiltDeg: 6, submergeOffsetPx: 16, bobAmpPx: 5.5, bobDurationMs: 4100, delayMs: 320, depth: 'front', unlockLabel: 'base' },
  { id: 2, xRatio: 0.81, size: 48, baseTiltDeg: 11, submergeOffsetPx: 13, bobAmpPx: 4.0, bobDurationMs: 3800, delayMs: 650, depth: 'front', unlockLabel: 'base' },
  { id: 3, xRatio: 0.32, size: 38, baseTiltDeg: -13, submergeOffsetPx: 11, bobAmpPx: 3.5, bobDurationMs: 4400, delayMs: 210, depth: 'back', unlockLabel: 'hydration' },
  { id: 4, xRatio: 0.65, size: 42, baseTiltDeg: -5, submergeOffsetPx: 12, bobAmpPx: 4.2, bobDurationMs: 4700, delayMs: 520, depth: 'back', unlockLabel: 'streak' },
  { id: 5, xRatio: 0.08, size: 34, baseTiltDeg: 14, submergeOffsetPx: 10, bobAmpPx: 3.2, bobDurationMs: 3950, delayMs: 880, depth: 'back', unlockLabel: 'streak-14' },
  { id: 6, xRatio: 0.91, size: 36, baseTiltDeg: -11, submergeOffsetPx: 10, bobAmpPx: 3.8, bobDurationMs: 4250, delayMs: 410, depth: 'back', unlockLabel: 'streak-30' },
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function computeGlacierCubeCount(currentStreak: number, percentComplete: number): number {
  const safeStreak = Math.max(0, Math.floor(currentStreak));
  const safePct = clamp(percentComplete, 0, 100);
  const waterBonus = safePct >= 80 ? 2 : safePct >= 40 ? 1 : 0;
  const streakBonus = safeStreak >= 30 ? 2 : safeStreak >= 14 ? 2 : safeStreak >= 7 ? 1 : 0;
  return Math.min(7, 3 + waterBonus + streakBonus);
}

function FrostedCubeSvg({ size, idSuffix, isSleepMode }: { size: number; idSuffix: string; isSleepMode: boolean }) {
  const topHighlightOpacity = isSleepMode ? 0.42 : 0.78;
  const frontOpacity = isSleepMode ? 0.36 : 0.56;
  const edgeOpacity = isSleepMode ? 0.45 : 0.88;

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Defs>
        <RadialGradient id={`cubeCaustic-${idSuffix}`} cx="50%" cy="82%" rx="48%" ry="24%">
          <Stop offset="0%" stopColor="#BAE6FD" stopOpacity={isSleepMode ? 0.14 : 0.36} />
          <Stop offset="100%" stopColor="#38BDF8" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id={`cubeTop-${idSuffix}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#F8FAFC" stopOpacity={topHighlightOpacity} />
          <Stop offset="55%" stopColor="#E0F2FE" stopOpacity={frontOpacity * 0.85} />
          <Stop offset="100%" stopColor="#7DD3FC" stopOpacity={frontOpacity * 0.55} />
        </LinearGradient>
        <LinearGradient id={`cubeLeft-${idSuffix}`} x1="0" y1="0" x2="0.4" y2="1">
          <Stop offset="0%" stopColor="#E0F2FE" stopOpacity={frontOpacity * 0.76} />
          <Stop offset="100%" stopColor="#0EA5E9" stopOpacity={frontOpacity * 0.34} />
        </LinearGradient>
        <LinearGradient id={`cubeRight-${idSuffix}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#BAE6FD" stopOpacity={frontOpacity * 0.62} />
          <Stop offset="100%" stopColor="#0369A1" stopOpacity={frontOpacity * 0.36} />
        </LinearGradient>
      </Defs>

      {/* Caustic underside shimmer */}
      <Polygon points="12,48 52,48 58,60 6,60" fill={`url(#cubeCaustic-${idSuffix})`} />

      {/* Top frosted facet */}
      <Path
        d="M 32 8 Q 35 8 52 19 Q 54 20 52 22 L 34 33 Q 32 34 30 33 L 12 22 Q 10 20 12 19 Q 29 8 32 8 Z"
        fill={`url(#cubeTop-${idSuffix})`}
        stroke="#F0F9FF"
        strokeOpacity={edgeOpacity}
        strokeWidth={1.1}
      />

      {/* Left submerged translucent facet */}
      <Path
        d="M 11 21 L 31 33 L 31 54 Q 29 55 27 54 L 12 45 Q 10 43 10 40 L 11 21 Z"
        fill={`url(#cubeLeft-${idSuffix})`}
        stroke="#BAE6FD"
        strokeOpacity={edgeOpacity * 0.72}
        strokeWidth={0.9}
      />

      {/* Right cool shaded facet */}
      <Path
        d="M 53 21 L 33 33 L 33 54 Q 35 55 37 54 L 52 45 Q 54 43 54 40 L 53 21 Z"
        fill={`url(#cubeRight-${idSuffix})`}
        stroke="#E0F2FE"
        strokeOpacity={edgeOpacity * 0.64}
        strokeWidth={0.9}
      />

      {/* Internal refraction sheen line */}
      <Path
        d="M 19 20 L 32 28 L 45 20"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity={isSleepMode ? 0.25 : 0.62}
        strokeWidth={1.1}
        strokeLinecap="round"
      />
      {/* Corner specular glint */}
      <Path
        d="M 21 15 Q 28 11 36 12"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity={isSleepMode ? 0.35 : 0.85}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function FloatingIceCube({
  seed,
  width,
  waterTopY,
  tiltSlopeRad,
  isPouring,
  isSleepMode,
  isShadowed,
  rippleEvent,
  reducedMotion,
}: {
  seed: IceCubeSeed;
  width: number;
  waterTopY: number;
  tiltSlopeRad: number;
  isPouring: boolean;
  isSleepMode: boolean;
  isShadowed: boolean;
  rippleEvent: WaterRippleEvent | null;
  reducedMotion: boolean;
}) {
  const safeSlope = clamp(tiltSlopeRad, -0.14, 0.14);
  const centerX = seed.xRatio * width;
  const slopeOffsetY = (centerX - width * 0.5) * Math.tan(safeSlope);
  const slopeSlideX = safeSlope * 90;
  const targetLeft = clamp(centerX - seed.size * 0.5 + slopeSlideX, 6, Math.max(6, width - seed.size - 6));
  const targetTop = waterTopY - seed.size * 0.52 + seed.submergeOffsetPx + slopeOffsetY;

  const ySV = useSharedValue(targetTop);
  const xSV = useSharedValue(targetLeft);
  const bobSV = useSharedValue(0);
  const swayDegSV = useSharedValue(seed.baseTiltDeg);
  const rippleKickSV = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(xSV);
      cancelAnimation(ySV);
      xSV.value = targetLeft;
      ySV.value = targetTop;
      return;
    }
    xSV.value = withSpring(targetLeft, { damping: 16, stiffness: 55, mass: 1.1 });
    ySV.value = withSpring(targetTop, { damping: 15, stiffness: 60, mass: 1.0 });
  }, [reducedMotion, targetLeft, targetTop, xSV, ySV]);

  useEffect(() => {
    cancelAnimation(bobSV);
    cancelAnimation(swayDegSV);
    if (reducedMotion) {
      bobSV.value = 0;
      swayDegSV.value = seed.baseTiltDeg;
      return;
    }
    const amp = isPouring ? seed.bobAmpPx * 1.9 : isSleepMode ? seed.bobAmpPx * 0.55 : seed.bobAmpPx;
    const duration = isPouring ? Math.round(seed.bobDurationMs * 0.48) : seed.bobDurationMs;
    const tiltDelta = isPouring ? 7 : isSleepMode ? 2.5 : 4.5;

    bobSV.value = -amp;
    bobSV.value = withDelay(
      seed.delayMs,
      withRepeat(
        withSequence(
          withTiming(amp, { duration, easing: Easing.inOut(Easing.sin) }),
          withTiming(-amp, { duration, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        false
      )
    );

    swayDegSV.value = seed.baseTiltDeg - tiltDelta;
    swayDegSV.value = withDelay(
      seed.delayMs,
      withRepeat(
        withSequence(
          withTiming(seed.baseTiltDeg + tiltDelta, { duration: duration + 450, easing: Easing.inOut(Easing.sin) }),
          withTiming(seed.baseTiltDeg - tiltDelta, { duration: duration + 450, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        false
      )
    );

    return () => {
      cancelAnimation(bobSV);
      cancelAnimation(swayDegSV);
    };
  }, [bobSV, isPouring, isSleepMode, reducedMotion, seed.baseTiltDeg, seed.bobAmpPx, seed.bobDurationMs, seed.delayMs, swayDegSV]);

  useEffect(() => {
    if (!rippleEvent || reducedMotion) {
      return;
    }
    const dist = Math.abs(centerX - rippleEvent.x);
    if (dist > width * 0.48) {
      return;
    }
    const strength = clamp(1 - dist / (width * 0.48), 0.25, 1);
    rippleKickSV.value = withSequence(
      withTiming(-10 * strength, { duration: 180, easing: Easing.out(Easing.cubic) }),
      withSpring(0, { damping: 10, stiffness: 52 })
    );
  }, [centerX, reducedMotion, rippleEvent, rippleKickSV, width]);

  const depthOpacity = seed.depth === 'back' ? 0.68 : 0.96;
  const modeOpacity = isSleepMode ? 0.62 : isShadowed ? 0.56 : 1;

  const animStyle = useAnimatedStyle(() => ({
    opacity: depthOpacity * modeOpacity,
    transform: [
      { translateX: xSV.value },
      { translateY: ySV.value + bobSV.value + rippleKickSV.value },
      { rotate: `${swayDegSV.value + (safeSlope * 180) / Math.PI}deg` },
    ],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: 0,
          top: 0,
          width: seed.size,
          height: seed.size,
        },
        animStyle,
      ]}
    >
      <FrostedCubeSvg size={seed.size} idSuffix={`ice-${seed.id}`} isSleepMode={isSleepMode} />
    </Animated.View>
  );
}

export function GlacierCubesLayer({
  width,
  height,
  waterLevelRatio,
  previewBoostRatio,
  tiltSlopeRad,
  currentStreak,
  percentComplete,
  isPouring,
  isSleepMode,
  isShadowed,
  rippleEvent,
  reducedMotion = false,
}: GlacierCubesLayerProps) {
  const safeWidth = Math.max(width, 320);
  const safeHeight = Math.max(height, 480);
  const effectiveLevel = clamp(waterLevelRatio + previewBoostRatio, 0.12, 0.92);
  const waterTopY = safeHeight * (1 - effectiveLevel);

  const visibleCubes = useMemo(() => {
    const count = computeGlacierCubeCount(currentStreak, percentComplete);
    return ICE_CUBE_SEEDS.slice(0, count).sort((a, b) => (a.depth === b.depth ? 0 : a.depth === 'back' ? -1 : 1));
  }, [currentStreak, percentComplete]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {visibleCubes.map((seed) => (
        <FloatingIceCube
          key={seed.id}
          seed={seed}
          width={safeWidth}
          waterTopY={waterTopY}
          tiltSlopeRad={tiltSlopeRad}
          isPouring={isPouring}
          isSleepMode={isSleepMode}
          isShadowed={isShadowed}
          rippleEvent={rippleEvent}
          reducedMotion={reducedMotion}
        />
      ))}
    </View>
  );
}
