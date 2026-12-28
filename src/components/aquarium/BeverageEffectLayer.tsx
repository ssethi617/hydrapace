import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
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

import { resolveBeverageAquariumEffect, type BeverageType } from '@/domain';

export interface BeverageEffectEvent {
  id: string;
  beverageType: BeverageType;
  amountMl: number;
}

export interface BeverageEffectLayerProps {
  width: number;
  height: number;
  waterTopY: number;
  effectEvent: BeverageEffectEvent | null;
}

interface MineralParticleSeed {
  id: number;
  xRatio: number;
  driftX: number;
  fallPx: number;
  size: number;
  delayMs: number;
  durationMs: number;
  color: string;
  isDiamond: boolean;
}

interface CyanBubbleSeed {
  id: number;
  xRatio: number;
  risePx: number;
  driftX: number;
  radius: number;
  delayMs: number;
  durationMs: number;
}

const MINERAL_PARTICLES: ReadonlyArray<MineralParticleSeed> = [
  { id: 0, xRatio: 0.14, driftX: 10, fallPx: 210, size: 7, delayMs: 0, durationMs: 2400, color: '#67E8F9', isDiamond: true },
  { id: 1, xRatio: 0.21, driftX: -12, fallPx: 245, size: 5, delayMs: 140, durationMs: 2600, color: '#2DD4BF', isDiamond: false },
  { id: 2, xRatio: 0.27, driftX: 14, fallPx: 195, size: 8, delayMs: 70, durationMs: 2500, color: '#E0F2FE', isDiamond: true },
  { id: 3, xRatio: 0.33, driftX: -8, fallPx: 270, size: 6, delayMs: 220, durationMs: 2800, color: '#67E8F9', isDiamond: false },
  { id: 4, xRatio: 0.39, driftX: 11, fallPx: 230, size: 9, delayMs: 40, durationMs: 2650, color: '#5EEAD4', isDiamond: true },
  { id: 5, xRatio: 0.44, driftX: -14, fallPx: 285, size: 5.5, delayMs: 190, durationMs: 2750, color: '#ECFEFF', isDiamond: false },
  { id: 6, xRatio: 0.49, driftX: 8, fallPx: 250, size: 8.5, delayMs: 110, durationMs: 2550, color: '#22D3EE', isDiamond: true },
  { id: 7, xRatio: 0.53, driftX: -10, fallPx: 295, size: 6.5, delayMs: 280, durationMs: 2900, color: '#99F6E4', isDiamond: true },
  { id: 8, xRatio: 0.58, driftX: 13, fallPx: 225, size: 5, delayMs: 60, durationMs: 2350, color: '#E0F2FE', isDiamond: false },
  { id: 9, xRatio: 0.63, driftX: -11, fallPx: 260, size: 8, delayMs: 240, durationMs: 2700, color: '#2DD4BF', isDiamond: true },
  { id: 10, xRatio: 0.69, driftX: 12, fallPx: 215, size: 6, delayMs: 160, durationMs: 2500, color: '#67E8F9', isDiamond: false },
  { id: 11, xRatio: 0.75, driftX: -9, fallPx: 240, size: 7.5, delayMs: 320, durationMs: 2850, color: '#ECFEFF', isDiamond: true },
  { id: 12, xRatio: 0.81, driftX: 10, fallPx: 205, size: 5.5, delayMs: 120, durationMs: 2450, color: '#5EEAD4', isDiamond: false },
  { id: 13, xRatio: 0.87, driftX: -13, fallPx: 235, size: 7, delayMs: 260, durationMs: 2780, color: '#67E8F9', isDiamond: true },
  { id: 14, xRatio: 0.3, driftX: 16, fallPx: 300, size: 4.8, delayMs: 360, durationMs: 2920, color: '#CCFBF1', isDiamond: false },
  { id: 15, xRatio: 0.66, driftX: -15, fallPx: 280, size: 5.2, delayMs: 410, durationMs: 2950, color: '#A5F3FC', isDiamond: true },
];

const CYAN_FLASH_BUBBLES: ReadonlyArray<CyanBubbleSeed> = [
  { id: 0, xRatio: 0.24, risePx: 140, driftX: -10, radius: 4, delayMs: 30, durationMs: 1650 },
  { id: 1, xRatio: 0.31, risePx: 165, driftX: 8, radius: 2.8, delayMs: 130, durationMs: 1520 },
  { id: 2, xRatio: 0.38, risePx: 185, driftX: -6, radius: 5, delayMs: 0, durationMs: 1840 },
  { id: 3, xRatio: 0.44, risePx: 150, driftX: 12, radius: 3.2, delayMs: 210, durationMs: 1590 },
  { id: 4, xRatio: 0.5, risePx: 198, driftX: -8, radius: 5.6, delayMs: 60, durationMs: 1920 },
  { id: 5, xRatio: 0.56, risePx: 160, driftX: 9, radius: 3.4, delayMs: 170, durationMs: 1680 },
  { id: 6, xRatio: 0.62, risePx: 178, driftX: -11, radius: 4.4, delayMs: 90, durationMs: 1790 },
  { id: 7, xRatio: 0.69, risePx: 145, driftX: 7, radius: 2.9, delayMs: 250, durationMs: 1560 },
  { id: 8, xRatio: 0.74, risePx: 132, driftX: -5, radius: 3.6, delayMs: 190, durationMs: 1620 },
  { id: 9, xRatio: 0.47, risePx: 122, driftX: 6, radius: 2.3, delayMs: 300, durationMs: 1420 },
];

function MineralSparkle({
  seed,
  triggerKey,
  width,
  waterTopY,
}: {
  seed: MineralParticleSeed;
  triggerKey: string;
  width: number;
  waterTopY: number;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    cancelAnimation(progress);
    progress.value = 0;
    progress.value = withDelay(
      seed.delayMs,
      withTiming(1, {
        duration: seed.durationMs,
        easing: Easing.out(Easing.quad),
      })
    );
    return () => cancelAnimation(progress);
  }, [progress, seed.delayMs, seed.durationMs, triggerKey]);

  const animStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const twinkle = 0.55 + Math.sin(p * Math.PI * 5) * 0.45;
    const envelope = p < 0.12 ? p / 0.12 : p > 0.75 ? (1 - p) / 0.25 : 1;
    return {
      opacity: Math.max(0, envelope * twinkle * 0.96),
      transform: [
        { translateX: Math.sin(p * Math.PI * 2.2) * seed.driftX },
        { translateY: p * seed.fallPx },
        { scale: 0.5 + envelope * 0.65 },
        { rotate: `${p * 140}deg` },
      ],
    };
  });

  const box = seed.size * 2.4;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: seed.xRatio * width - box / 2,
          top: waterTopY + 4,
          width: box,
          height: box,
        },
        animStyle,
      ]}
    >
      <Svg width={box} height={box} viewBox="0 0 24 24">
        <Circle cx={12} cy={12} r={9} fill={seed.color} fillOpacity={0.22} />
        {seed.isDiamond ? (
          <Path
            d="M 12 2 L 15 9 L 22 12 L 15 15 L 12 22 L 9 15 L 2 12 L 9 9 Z"
            fill={seed.color}
            fillOpacity={0.95}
          />
        ) : (
          <Circle cx={12} cy={12} r={4.8} fill={seed.color} fillOpacity={0.92} />
        )}
      </Svg>
    </Animated.View>
  );
}

function CyanBubbleRise({
  seed,
  triggerKey,
  width,
  waterTopY,
}: {
  seed: CyanBubbleSeed;
  triggerKey: string;
  width: number;
  waterTopY: number;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    cancelAnimation(progress);
    progress.value = 0;
    progress.value = withDelay(
      seed.delayMs,
      withTiming(1, {
        duration: seed.durationMs,
        easing: Easing.out(Easing.cubic),
      })
    );
    return () => cancelAnimation(progress);
  }, [progress, seed.delayMs, seed.durationMs, triggerKey]);

  const animStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const opacity = p < 0.14 ? (p / 0.14) * 0.92 : (1 - (p - 0.14) / 0.86) * 0.92;
    return {
      opacity: Math.max(0, opacity),
      transform: [
        { translateX: Math.sin(p * Math.PI * 2.4) * seed.driftX },
        { translateY: -p * seed.risePx },
        { scale: 0.65 + p * 0.5 },
      ],
    };
  });

  const box = seed.radius * 2 + 8;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: seed.xRatio * width - box / 2,
          top: waterTopY + 135,
          width: box,
          height: box,
        },
        animStyle,
      ]}
    >
      <Svg width={box} height={box} viewBox={`0 0 ${box} ${box}`}>
        <Circle
          cx={box / 2}
          cy={box / 2}
          r={seed.radius}
          fill="#ECFEFF"
          fillOpacity={0.28}
          stroke="#67E8F9"
          strokeWidth={1.1}
          strokeOpacity={0.92}
        />
        <Circle
          cx={box / 2 - seed.radius * 0.34}
          cy={box / 2 - seed.radius * 0.34}
          r={Math.max(0.8, seed.radius * 0.3)}
          fill="#FFFFFF"
          fillOpacity={0.92}
        />
      </Svg>
    </Animated.View>
  );
}

function getSoftTintColor(beverageType: BeverageType): { primary: string; secondary: string } {
  switch (beverageType) {
    case 'milk':
      return { primary: '#E0F2FE', secondary: '#BAE6FD' };
    case 'juice':
      return { primary: '#FB923C', secondary: '#FDBA74' };
    case 'soda':
      return { primary: '#A78BFA', secondary: '#C4B5FD' };
    default:
      return { primary: '#67E8F9', secondary: '#22D3EE' };
  }
}

export function BeverageEffectLayer({
  width,
  height,
  waterTopY,
  effectEvent,
}: BeverageEffectLayerProps) {
  const safeWidth = Math.max(width, 320);
  const safeTopY = Math.max(40, Math.min(height - 90, waterTopY));

  const lastIdRef = useRef<string | null>(null);
  const flashProgress = useSharedValue(1);
  const swirlProgress = useSharedValue(1);
  const tintProgress = useSharedValue(1);
  const offsetProgress = useSharedValue(1);

  const activeEffect = effectEvent ? resolveBeverageAquariumEffect(effectEvent.beverageType) : null;

  useEffect(() => {
    if (!effectEvent || effectEvent.id === lastIdRef.current) return;
    lastIdRef.current = effectEvent.id;

    const kind = resolveBeverageAquariumEffect(effectEvent.beverageType);

    if (kind === 'crystal_cyan') {
      cancelAnimation(flashProgress);
      flashProgress.value = 0;
      flashProgress.value = withTiming(1, { duration: 1550, easing: Easing.out(Easing.cubic) });
    } else if (kind === 'amber_swirl') {
      cancelAnimation(swirlProgress);
      swirlProgress.value = 0;
      swirlProgress.value = withTiming(1, { duration: 4200, easing: Easing.out(Easing.cubic) });
    } else if (kind === 'soft_tint') {
      cancelAnimation(tintProgress);
      tintProgress.value = 0;
      tintProgress.value = withTiming(1, { duration: 2800, easing: Easing.out(Easing.quad) });
    } else if (kind === 'offset_ripple') {
      cancelAnimation(offsetProgress);
      offsetProgress.value = 0;
      offsetProgress.value = withTiming(1, { duration: 2600, easing: Easing.out(Easing.cubic) });
    }
  }, [effectEvent, flashProgress, offsetProgress, swirlProgress, tintProgress]);

  const cyanFlashStyle = useAnimatedStyle(() => {
    const p = flashProgress.value;
    const opacity = p < 0.12 ? (p / 0.12) * 0.92 : Math.max(0, (1 - (p - 0.12) / 0.88) * 0.92);
    return {
      opacity,
      transform: [{ scaleX: 0.25 + p * 0.9 }, { scaleY: 0.7 + (1 - p) * 0.8 }],
    };
  });

  const amberSwirlStyle = useAnimatedStyle(() => {
    const p = swirlProgress.value;
    const opacity = p < 0.14 ? (p / 0.14) * 0.86 : Math.max(0, (1 - (p - 0.14) / 0.86) * 0.86);
    return {
      opacity,
      transform: [
        { translateY: p * 46 },
        { rotate: `${p * 74}deg` },
        { scale: 0.35 + p * 1.15 },
      ],
    };
  });

  const softTintStyle = useAnimatedStyle(() => {
    const p = tintProgress.value;
    const opacity = p < 0.16 ? (p / 0.16) * 0.65 : Math.max(0, (1 - (p - 0.16) / 0.84) * 0.65);
    return {
      opacity,
      transform: [{ translateY: p * 34 }, { scaleX: 0.48 + p * 0.72 }, { scaleY: 0.62 + p * 0.56 }],
    };
  });

  const offsetOuterStyle = useAnimatedStyle(() => {
    const p = offsetProgress.value;
    return {
      opacity: Math.max(0, (1 - p) * 0.85),
      transform: [{ scale: 0.28 + p * 1.55 }],
    };
  });

  const offsetInnerStyle = useAnimatedStyle(() => {
    const p = Math.max(0, (offsetProgress.value - 0.18) / 0.82);
    const visible = offsetProgress.value > 0.18 && offsetProgress.value < 1;
    return {
      opacity: visible ? (1 - p) * 0.7 : 0,
      transform: [{ scale: 0.18 + p * 1.15 }],
    };
  });

  if (!effectEvent || !activeEffect) return null;

  const softTint = getSoftTintColor(effectEvent.beverageType);
  const swirlSize = Math.min(safeWidth * 0.82, 300);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {activeEffect === 'crystal_cyan' && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Animated.View
            style={[
              {
                position: 'absolute',
                left: 0,
                top: safeTopY - 26,
                width: safeWidth,
                height: 52,
              },
              cyanFlashStyle,
            ]}
          >
            <Svg width={safeWidth} height={52} viewBox={`0 0 ${safeWidth} 52`}>
              <Defs>
                <RadialGradient id="crystalFlashGrad" cx="50%" cy="50%" rx="50%" ry="50%">
                  <Stop offset="0%" stopColor="#ECFEFF" stopOpacity={0.96} />
                  <Stop offset="42%" stopColor="#67E8F9" stopOpacity={0.62} />
                  <Stop offset="100%" stopColor="#22D3EE" stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Ellipse cx={safeWidth / 2} cy={26} rx={safeWidth * 0.48} ry={22} fill="url(#crystalFlashGrad)" />
              <Rect x={safeWidth * 0.1} y={24.5} width={safeWidth * 0.8} height={3} rx={1.5} fill="#ECFEFF" fillOpacity={0.9} />
            </Svg>
          </Animated.View>

          {CYAN_FLASH_BUBBLES.map((seed) => (
            <CyanBubbleRise
              key={`${effectEvent.id}-${seed.id}`}
              seed={seed}
              triggerKey={effectEvent.id}
              width={safeWidth}
              waterTopY={safeTopY}
            />
          ))}
        </View>
      )}

      {activeEffect === 'mineral_shimmer' && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {MINERAL_PARTICLES.map((seed) => (
            <MineralSparkle
              key={`${effectEvent.id}-${seed.id}`}
              seed={seed}
              triggerKey={effectEvent.id}
              width={safeWidth}
              waterTopY={safeTopY}
            />
          ))}
        </View>
      )}

      {activeEffect === 'amber_swirl' && (
        <Animated.View
          style={[
            {
              position: 'absolute',
              left: safeWidth * 0.5 - swirlSize / 2,
              top: safeTopY - swirlSize * 0.28,
              width: swirlSize,
              height: swirlSize,
            },
            amberSwirlStyle,
          ]}
        >
          <Svg width={swirlSize} height={swirlSize} viewBox="0 0 240 240">
            <Defs>
              <RadialGradient id="amberNebula" cx="50%" cy="50%" rx="48%" ry="46%">
                <Stop offset="0%" stopColor="#FDE68A" stopOpacity={0.58} />
                <Stop offset="36%" stopColor="#F59E0B" stopOpacity={0.42} />
                <Stop offset="70%" stopColor="#B45309" stopOpacity={0.18} />
                <Stop offset="100%" stopColor="#78350F" stopOpacity={0} />
              </RadialGradient>
              <LinearGradient id="amberRibbon" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#FDE68A" stopOpacity={0.72} />
                <Stop offset="50%" stopColor="#F59E0B" stopOpacity={0.42} />
                <Stop offset="100%" stopColor="#D97706" stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Circle cx={120} cy={120} r={104} fill="url(#amberNebula)" />
            <Path
              d="M 48 112 C 66 56, 146 42, 184 94 C 212 132, 178 188, 122 184 C 76 180, 62 136, 98 110 C 122 92, 152 106, 146 132"
              fill="none"
              stroke="url(#amberRibbon)"
              strokeWidth={18}
              strokeLinecap="round"
            />
            <Path
              d="M 192 128 C 174 182, 92 198, 56 144 C 28 104, 64 52, 118 58 C 162 62, 174 102, 138 128"
              fill="none"
              stroke="#FCD34D"
              strokeOpacity={0.42}
              strokeWidth={9}
              strokeLinecap="round"
            />
          </Svg>
        </Animated.View>
      )}

      {activeEffect === 'soft_tint' && (
        <Animated.View
          style={[
            {
              position: 'absolute',
              left: 0,
              top: safeTopY - 12,
              width: safeWidth,
              height: 150,
            },
            softTintStyle,
          ]}
        >
          <Svg width={safeWidth} height={150} viewBox={`0 0 ${safeWidth} 150`}>
            <Defs>
              <RadialGradient id="softTintBloom" cx="50%" cy="32%" rx="52%" ry="58%">
                <Stop offset="0%" stopColor={softTint.primary} stopOpacity={0.62} />
                <Stop offset="48%" stopColor={softTint.secondary} stopOpacity={0.32} />
                <Stop offset="100%" stopColor={softTint.secondary} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Ellipse cx={safeWidth * 0.5} cy={52} rx={safeWidth * 0.46} ry={58} fill="url(#softTintBloom)" />
            <Path
              d={`M ${safeWidth * 0.14} 38 Q ${safeWidth * 0.34} 18 ${safeWidth * 0.5} 38 T ${safeWidth * 0.86} 36`}
              fill="none"
              stroke={softTint.primary}
              strokeOpacity={0.55}
              strokeWidth={14}
              strokeLinecap="round"
            />
          </Svg>
        </Animated.View>
      )}

      {activeEffect === 'offset_ripple' && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Animated.View
            style={[
              {
                position: 'absolute',
                left: safeWidth * 0.5 - 110,
                top: safeTopY - 38,
                width: 220,
                height: 76,
              },
              offsetOuterStyle,
            ]}
          >
            <Svg width={220} height={76} viewBox="0 0 220 76">
              <Ellipse
                cx={110}
                cy={38}
                rx={98}
                ry={28}
                fill="none"
                stroke="#FB7185"
                strokeOpacity={0.35}
                strokeWidth={5}
              />
              <Ellipse
                cx={110}
                cy={38}
                rx={98}
                ry={28}
                fill="none"
                stroke="#F59E0B"
                strokeOpacity={0.78}
                strokeWidth={2}
              />
            </Svg>
          </Animated.View>

          <Animated.View
            style={[
              {
                position: 'absolute',
                left: safeWidth * 0.5 - 110,
                top: safeTopY - 38,
                width: 220,
                height: 76,
              },
              offsetInnerStyle,
            ]}
          >
            <Svg width={220} height={76} viewBox="0 0 220 76">
              <Ellipse
                cx={110}
                cy={38}
                rx={84}
                ry={23}
                fill="none"
                stroke="#FDA4AF"
                strokeOpacity={0.75}
                strokeWidth={1.6}
              />
            </Svg>
          </Animated.View>
        </View>
      )}
    </View>
  );
}
