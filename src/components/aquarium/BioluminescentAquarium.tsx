import { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  LinearGradient as SvgLinearGradient,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

import type { AquariumState, TankTheme } from '@/domain';
import { triggerRippleHaptic } from '@/native/audio';
import { useHydraTheme } from '@/theme';
import { AquariumCreatures } from './AquariumCreatures';
import { BeverageEffectLayer, type BeverageEffectEvent } from './BeverageEffectLayer';
import { GlacierCubesLayer } from './GlacierCubesLayer';
import { WaterSurfaceCanvas, type WaterRippleEvent } from './WaterSurfaceCanvas';

export interface BioluminescentAquariumProps {
  width: number;
  height: number;
  aquariumState: AquariumState;
  isPouring: boolean;
  previewBoostRatio: number;
  tiltSlopeRad: number;
  currentDirection: -1 | 0 | 1;
  effectEvent: BeverageEffectEvent | null;
  onWaterTap?: () => void;
  tankTheme?: TankTheme;
  reducedMotion?: boolean;
}

interface AmbientParticleSeed {
  id: number;
  xRatio: number;
  yRatio: number;
  radius: number;
  isBubble: boolean;
  risePx: number;
  driftX: number;
  durationMs: number;
  delayMs: number;
  opacity: number;
}

interface SkyMoteSeed {
  id: number;
  xRatio: number;
  yRatio: number;
  radius: number;
  opacity: number;
}

const AMBIENT_PARTICLES: ReadonlyArray<AmbientParticleSeed> = [
  { id: 0, xRatio: 0.08, yRatio: 0.86, radius: 3.1, isBubble: true, risePx: 190, driftX: 9, durationMs: 8200, delayMs: 0, opacity: 0.45 },
  { id: 1, xRatio: 0.16, yRatio: 0.72, radius: 1.8, isBubble: false, risePx: 72, driftX: -6, durationMs: 6900, delayMs: 420, opacity: 0.38 },
  { id: 2, xRatio: 0.24, yRatio: 0.91, radius: 2.5, isBubble: true, risePx: 230, driftX: -8, durationMs: 9100, delayMs: 950, opacity: 0.4 },
  { id: 3, xRatio: 0.33, yRatio: 0.64, radius: 1.4, isBubble: false, risePx: 54, driftX: 7, durationMs: 7400, delayMs: 1300, opacity: 0.34 },
  { id: 4, xRatio: 0.41, yRatio: 0.84, radius: 3.6, isBubble: true, risePx: 215, driftX: 10, durationMs: 9600, delayMs: 300, opacity: 0.38 },
  { id: 5, xRatio: 0.52, yRatio: 0.77, radius: 1.6, isBubble: false, risePx: 62, driftX: -5, durationMs: 6500, delayMs: 1700, opacity: 0.35 },
  { id: 6, xRatio: 0.61, yRatio: 0.93, radius: 2.8, isBubble: true, risePx: 250, driftX: -9, durationMs: 8900, delayMs: 650, opacity: 0.42 },
  { id: 7, xRatio: 0.7, yRatio: 0.69, radius: 1.5, isBubble: false, risePx: 66, driftX: 8, durationMs: 7800, delayMs: 2100, opacity: 0.36 },
  { id: 8, xRatio: 0.78, yRatio: 0.88, radius: 3.2, isBubble: true, risePx: 205, driftX: 7, durationMs: 9400, delayMs: 1150, opacity: 0.42 },
  { id: 9, xRatio: 0.87, yRatio: 0.79, radius: 1.9, isBubble: false, risePx: 58, driftX: -7, durationMs: 7100, delayMs: 500, opacity: 0.38 },
  { id: 10, xRatio: 0.93, yRatio: 0.89, radius: 2.3, isBubble: true, risePx: 180, driftX: -6, durationMs: 8600, delayMs: 1450, opacity: 0.36 },
  { id: 11, xRatio: 0.29, yRatio: 0.82, radius: 1.3, isBubble: false, risePx: 48, driftX: 5, durationMs: 6800, delayMs: 1900, opacity: 0.3 },
  { id: 12, xRatio: 0.56, yRatio: 0.9, radius: 2.1, isBubble: true, risePx: 165, driftX: 6, durationMs: 8100, delayMs: 2400, opacity: 0.35 },
  { id: 13, xRatio: 0.82, yRatio: 0.62, radius: 1.4, isBubble: false, risePx: 44, driftX: -4, durationMs: 7600, delayMs: 800, opacity: 0.28 },
];

const SKY_MOTES: ReadonlyArray<SkyMoteSeed> = [
  { id: 0, xRatio: 0.12, yRatio: 0.08, radius: 1.2, opacity: 0.38 },
  { id: 1, xRatio: 0.26, yRatio: 0.14, radius: 1.6, opacity: 0.25 },
  { id: 2, xRatio: 0.42, yRatio: 0.06, radius: 1.0, opacity: 0.44 },
  { id: 3, xRatio: 0.58, yRatio: 0.12, radius: 1.4, opacity: 0.3 },
  { id: 4, xRatio: 0.74, yRatio: 0.09, radius: 1.1, opacity: 0.4 },
  { id: 5, xRatio: 0.88, yRatio: 0.16, radius: 1.5, opacity: 0.22 },
  { id: 6, xRatio: 0.19, yRatio: 0.23, radius: 1.0, opacity: 0.24 },
  { id: 7, xRatio: 0.67, yRatio: 0.21, radius: 1.2, opacity: 0.28 },
  { id: 8, xRatio: 0.48, yRatio: 0.19, radius: 0.9, opacity: 0.34 },
  { id: 9, xRatio: 0.83, yRatio: 0.26, radius: 1.1, opacity: 0.19 },
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function AmbientParticle({
  seed,
  width,
  height,
  isSleepMode,
  isShadowed,
  tintColor,
  strokeColor,
  reducedMotion,
}: {
  seed: AmbientParticleSeed;
  width: number;
  height: number;
  isSleepMode: boolean;
  isShadowed: boolean;
  tintColor: string;
  strokeColor: string;
  reducedMotion: boolean;
}) {
  const progress = useSharedValue(reducedMotion ? 0.5 : 0);

  useEffect(() => {
    cancelAnimation(progress);
    if (reducedMotion) {
      progress.value = 0.5;
      return;
    }
    const duration = isSleepMode ? Math.round(seed.durationMs * 1.9) : seed.durationMs;
    progress.value = 0;
    progress.value = withDelay(
      seed.delayMs,
      withRepeat(
        withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }),
        -1,
        false
      )
    );
    return () => cancelAnimation(progress);
  }, [isSleepMode, progress, reducedMotion, seed.delayMs, seed.durationMs]);

  const animStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const modeScale = isSleepMode ? 0.38 : isShadowed ? 0.55 : 1;
    const envelope = p < 0.16 ? p / 0.16 : p > 0.82 ? (1 - p) / 0.18 : 1;
    return {
      opacity: envelope * seed.opacity * modeScale * (reducedMotion ? 0.65 : 1),
      transform: [
        { translateX: Math.sin(p * Math.PI * 2) * seed.driftX },
        { translateY: -p * seed.risePx * (reducedMotion ? 0.45 : 1) },
      ],
    };
  });

  const box = seed.radius * 2 + 6;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: seed.xRatio * width - box / 2,
          top: seed.yRatio * height - box / 2,
          width: box,
          height: box,
        },
        animStyle,
      ]}
    >
      <Svg width={box} height={box} viewBox={`0 0 ${box} ${box}`}>
        {seed.isBubble ? (
          <>
            <Circle
              cx={box / 2}
              cy={box / 2}
              r={seed.radius}
              fill={tintColor}
              fillOpacity={0.14}
              stroke={strokeColor}
              strokeWidth={0.8}
              strokeOpacity={0.75}
            />
            <Circle
              cx={box / 2 - seed.radius * 0.32}
              cy={box / 2 - seed.radius * 0.32}
              r={Math.max(0.65, seed.radius * 0.25)}
              fill="#F8FAFC"
              fillOpacity={0.85}
            />
          </>
        ) : (
          <Circle
            cx={box / 2}
            cy={box / 2}
            r={seed.radius}
            fill={tintColor}
            fillOpacity={0.88}
          />
        )}
      </Svg>
    </Animated.View>
  );
}

function LightShaftsLayer({
  width,
  height,
  beamOpacity,
  isSleepMode,
  primaryColor,
  secondaryColor,
  deepColor,
  reducedMotion,
}: {
  width: number;
  height: number;
  beamOpacity: number;
  isSleepMode: boolean;
  primaryColor: string;
  secondaryColor: string;
  deepColor: string;
  reducedMotion: boolean;
}) {
  const breatheSV = useSharedValue(0.5);
  const opacitySV = useSharedValue(beamOpacity);

  useEffect(() => {
    opacitySV.value = reducedMotion ? beamOpacity : withTiming(beamOpacity, { duration: 1000 });
  }, [beamOpacity, opacitySV, reducedMotion]);

  useEffect(() => {
    cancelAnimation(breatheSV);
    if (reducedMotion) {
      breatheSV.value = 0.5;
      return;
    }
    const duration = isSleepMode ? 11000 : 6200;
    breatheSV.value = 0;
    breatheSV.value = withRepeat(
      withSequence(
        withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
    return () => cancelAnimation(breatheSV);
  }, [breatheSV, isSleepMode, reducedMotion]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacitySV.value * (0.78 + breatheSV.value * 0.28),
    transform: [{ translateX: -12 + breatheSV.value * 24 }],
  }));

  const beamH = height * 0.92;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: -24,
          top: 0,
          width: width + 48,
          height: beamH,
        },
        animStyle,
      ]}
    >
      <Svg
        width={width + 48}
        height={beamH}
        viewBox={`0 0 ${width + 48} ${beamH}`}
      >
        <Defs>
          <SvgLinearGradient id="shaftGradA" x1="0.2" y1="0" x2="0.6" y2="1">
            <Stop offset="0%" stopColor={primaryColor} stopOpacity={0.55} />
            <Stop offset="48%" stopColor={secondaryColor} stopOpacity={0.18} />
            <Stop offset="100%" stopColor={deepColor} stopOpacity={0} />
          </SvgLinearGradient>
          <SvgLinearGradient id="shaftGradB" x1="0.1" y1="0" x2="0.7" y2="1">
            <Stop offset="0%" stopColor="#F0F9FF" stopOpacity={0.34} />
            <Stop offset="55%" stopColor={secondaryColor} stopOpacity={0.12} />
            <Stop offset="100%" stopColor={deepColor} stopOpacity={0} />
          </SvgLinearGradient>
        </Defs>

        <Polygon
          points={`${width * 0.08},0 ${width * 0.28},0 ${width * 0.62},${beamH} ${width * 0.26},${beamH}`}
          fill="url(#shaftGradA)"
        />
        <Polygon
          points={`${width * 0.42},0 ${width * 0.6},0 ${width * 0.92},${beamH} ${width * 0.64},${beamH}`}
          fill="url(#shaftGradB)"
        />
        <Polygon
          points={`${width * 0.72},0 ${width * 0.85},0 ${width * 1.12},${beamH} ${width * 0.92},${beamH}`}
          fill="url(#shaftGradA)"
          fillOpacity={0.55}
        />
      </Svg>
    </Animated.View>
  );
}

function extractTapCoords(
  event: GestureResponderEvent,
  fallbackW: number,
  fallbackH: number
): { x: number; y: number } {
  const native = event.nativeEvent as {
    locationX?: number;
    locationY?: number;
    offsetX?: number;
    offsetY?: number;
  };
  const rawX =
    typeof native.locationX === 'number' && Number.isFinite(native.locationX)
      ? native.locationX
      : typeof native.offsetX === 'number' && Number.isFinite(native.offsetX)
      ? native.offsetX
      : fallbackW * 0.5;
  const rawY =
    typeof native.locationY === 'number' && Number.isFinite(native.locationY)
      ? native.locationY
      : typeof native.offsetY === 'number' && Number.isFinite(native.offsetY)
      ? native.offsetY
      : fallbackH * 0.55;
  return {
    x: clamp(rawX, 16, Math.max(16, fallbackW - 16)),
    y: clamp(rawY, 40, Math.max(40, fallbackH - 24)),
  };
}

export function BioluminescentAquarium({
  width,
  height,
  aquariumState,
  isPouring,
  previewBoostRatio,
  tiltSlopeRad,
  currentDirection,
  effectEvent,
  onWaterTap,
  tankTheme = 'reef',
  reducedMotion = false,
}: BioluminescentAquariumProps) {
  const { colors } = useHydraTheme();
  const [rippleEvent, setRippleEvent] = useState<WaterRippleEvent | null>(null);

  const safeWidth = Math.max(width, 320);
  const safeHeight = Math.max(height, 480);

  const effectiveLevel = clamp(aquariumState.waterLevelRatio + previewBoostRatio, 0.12, 0.92);
  const waterTopY = safeHeight * (1 - effectiveLevel);

  const handleTap = useCallback(
    (event: GestureResponderEvent) => {
      const coords = extractTapCoords(event, safeWidth, safeHeight);
      setRippleEvent((prev) => ({
        id: (prev?.id ?? 0) + 1,
        x: coords.x,
        y: Math.max(waterTopY - 6, coords.y),
      }));
      triggerRippleHaptic();
      onWaterTap?.();
    },
    [onWaterTap, safeHeight, safeWidth, waterTopY]
  );

  const themePalette =
    tankTheme === 'glacier'
      ? {
          skyTop: aquariumState.isSleepMode ? '#051324' : '#081D36',
          skyBottom: aquariumState.isSleepMode ? '#0B2B45' : '#123A5C',
          glowStop: '#7DD3FC',
          moteFill: '#E0F2FE',
          particleFill: '#BAE6FD',
          particleStroke: '#E0F2FE',
          shaftPrimary: '#BAE6FD',
          shaftSecondary: '#38BDF8',
          shaftDeep: '#071D33',
          bg: '#051324',
        }
      : tankTheme === 'zen'
      ? {
          skyTop: aquariumState.isSleepMode ? '#061519' : '#0B242B',
          skyBottom: aquariumState.isSleepMode ? '#0C2D32' : '#123B40',
          glowStop: '#2DD4BF',
          moteFill: '#CCFBF1',
          particleFill: '#5EEAD4',
          particleStroke: '#99F6E4',
          shaftPrimary: '#99F6E4',
          shaftSecondary: '#2DD4BF',
          shaftDeep: '#061519',
          bg: '#061519',
        }
      : {
          skyTop: aquariumState.isSleepMode ? colors.aquariumSleepDeep : colors.aquariumSkyTop,
          skyBottom: aquariumState.isSleepMode ? colors.aquariumSleepTop : colors.aquariumSkyBottom,
          glowStop: colors.aquariumWaterTop,
          moteFill: '#CFFAFE',
          particleFill: '#67E8F9',
          particleStroke: '#A5F3FC',
          shaftPrimary: '#67E8F9',
          shaftSecondary: '#22D3EE',
          shaftDeep: '#0891B2',
          bg: colors.aquariumSleepDeep,
        };

  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        overflow: 'hidden',
        backgroundColor: themePalette.bg,
      }}
    >
      {/* Full-bleed themed sky gradient */}
      <LinearGradient
        pointerEvents="none"
        colors={[themePalette.skyTop, themePalette.skyBottom]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Ambient upper bokeh motes & twilight glow */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width={safeWidth} height={safeHeight * 0.55} viewBox={`0 0 ${safeWidth} ${safeHeight * 0.55}`}>
          <Defs>
            <RadialGradient id="upperAmbientGlow" cx="50%" cy="62%" rx="68%" ry="48%">
              <Stop
                offset="0%"
                stopColor={themePalette.glowStop}
                stopOpacity={aquariumState.isSleepMode ? 0.1 : aquariumState.isShadowed ? 0.16 : 0.28}
              />
              <Stop offset="100%" stopColor={themePalette.skyTop} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={safeWidth} height={safeHeight * 0.55} fill="url(#upperAmbientGlow)" />
          {SKY_MOTES.map((mote) => (
            <Circle
              key={mote.id}
              cx={mote.xRatio * safeWidth}
              cy={mote.yRatio * safeHeight}
              r={mote.radius}
              fill={themePalette.moteFill}
              fillOpacity={aquariumState.isSleepMode ? mote.opacity * 0.55 : mote.opacity}
            />
          ))}
        </Svg>
      </View>

      {/* Diagonal translucent refractive light shafts fading by lighting mode */}
      <LightShaftsLayer
        width={safeWidth}
        height={safeHeight}
        beamOpacity={aquariumState.lightBeamOpacity}
        isSleepMode={aquariumState.isSleepMode}
        primaryColor={themePalette.shaftPrimary}
        secondaryColor={themePalette.shaftSecondary}
        deepColor={themePalette.shaftDeep}
        reducedMotion={reducedMotion}
      />

      {/* Dual undulating SVG waves, caustics, pouring stream, splash crown & tap ripples */}
      <WaterSurfaceCanvas
        width={safeWidth}
        height={safeHeight}
        waterLevelRatio={aquariumState.waterLevelRatio}
        previewBoostRatio={previewBoostRatio}
        tiltSlopeRad={tiltSlopeRad}
        isPouring={isPouring}
        isSleepMode={aquariumState.isSleepMode}
        isShadowed={aquariumState.isShadowed}
        rippleEvent={rippleEvent}
        tankTheme={tankTheme}
        reducedMotion={reducedMotion}
      />

      {/* Deterministic floating micro-particles & rising ambient bubbles */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {AMBIENT_PARTICLES.map((seed) => (
          <AmbientParticle
            key={seed.id}
            seed={seed}
            width={safeWidth}
            height={safeHeight}
            isSleepMode={aquariumState.isSleepMode}
            isShadowed={aquariumState.isShadowed}
            tintColor={themePalette.particleFill}
            strokeColor={themePalette.particleStroke}
            reducedMotion={reducedMotion}
          />
        ))}
      </View>

      {/* Theme-matched hero living layer: Reef fish | Glacier ice cubes | Zen pure water */}
      {tankTheme === 'reef' ? (
        <AquariumCreatures
          width={safeWidth}
          height={safeHeight}
          aquariumState={aquariumState}
          isPouring={isPouring}
          currentDirection={currentDirection}
          rippleEvent={rippleEvent}
          reducedMotion={reducedMotion}
        />
      ) : tankTheme === 'glacier' ? (
        <GlacierCubesLayer
          width={safeWidth}
          height={safeHeight}
          waterLevelRatio={aquariumState.waterLevelRatio}
          previewBoostRatio={previewBoostRatio}
          tiltSlopeRad={tiltSlopeRad}
          currentStreak={aquariumState.nextUnlock ? aquariumState.nextUnlock.targetStreakDays - aquariumState.nextUnlock.daysRemaining : 30}
          percentComplete={aquariumState.percentComplete}
          isPouring={isPouring}
          isSleepMode={aquariumState.isSleepMode}
          isShadowed={aquariumState.isShadowed}
          rippleEvent={rippleEvent}
          reducedMotion={reducedMotion}
        />
      ) : null}

      {/* Transient beverage-specific pour VFX */}
      <BeverageEffectLayer
        width={safeWidth}
        height={safeHeight}
        waterTopY={waterTopY}
        effectEvent={effectEvent}
      />

      {/* Soft abyssal bottom vignette for legible glass timeline & tab bar */}
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(2, 6, 18, 0)', 'rgba(2, 6, 18, 0.44)', 'rgba(2, 6, 18, 0.72)']}
        locations={[0, 0.55, 1]}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: Math.min(260, safeHeight * 0.34),
        }}
      />

      {/* Open-water tap capture layer (sits behind sibling foreground UI overlays) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tap aquarium water to create a ripple"
        onPress={handleTap}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
