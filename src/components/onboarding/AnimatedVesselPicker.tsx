import * as Haptics from 'expo-haptics';
import { Check } from 'lucide-react-native';
import { useEffect } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  LinearGradient as SvgLinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';

import { formatVolume, type UnitPreference } from '@/domain';
import { playChimeSound } from '@/native/audio';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';

export interface AnimatedVesselPickerProps {
  baseGoalMl: number;
  unit: UnitPreference;
  selectedVolumeMl: number;
  onSelectVolumeMl: (ml: number) => void;
  reducedMotion?: boolean;
}

type VesselKind = 'glass' | 'tumbler' | 'bottle' | 'jug';

interface VesselOption {
  kind: VesselKind;
  label: string;
  volumeMl: number;
  bodyPath: string;
  interiorTopY: number;
  interiorBottomY: number;
}

const VESSEL_OPTIONS: readonly VesselOption[] = [
  {
    kind: 'glass',
    label: 'Glass',
    volumeMl: 250,
    bodyPath: 'M 25 22 L 75 22 L 68 88 Q 67 92 62 92 L 38 92 Q 33 92 32 88 Z',
    interiorTopY: 22,
    interiorBottomY: 92,
  },
  {
    kind: 'tumbler',
    label: 'Tumbler',
    volumeMl: 500,
    bodyPath: 'M 28 20 L 72 20 L 66 90 Q 65 93 60 93 L 40 93 Q 35 93 34 90 Z',
    interiorTopY: 20,
    interiorBottomY: 93,
  },
  {
    kind: 'bottle',
    label: 'Sports Bottle',
    volumeMl: 750,
    bodyPath:
      'M 41 18 L 59 18 L 60 28 Q 71 32 71 42 L 71 86 Q 71 93 63 93 L 37 93 Q 29 93 29 86 L 29 42 Q 29 32 40 28 Z',
    interiorTopY: 20,
    interiorBottomY: 93,
  },
  {
    kind: 'jug',
    label: 'Jug',
    volumeMl: 1000,
    bodyPath:
      'M 38 22 L 62 22 Q 77 27 77 41 L 77 85 Q 77 93 68 93 L 32 93 Q 23 93 23 85 L 23 41 Q 23 27 38 22 Z',
    interiorTopY: 22,
    interiorBottomY: 93,
  },
] as const;

const AnimatedRect = Animated.createAnimatedComponent(Rect);

function safeTriggerFeedback(): void {
  if (Platform.OS !== 'web') {
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    } catch {
      // Haptics unavailable on device.
    }
  }
  try {
    void Promise.resolve(playChimeSound()).catch(() => {});
  } catch {
    // Audio chime unavailable on device.
  }
}

function VesselCard({
  option,
  selected,
  fillsPerDay,
  unit,
  reducedMotion,
  onPress,
}: {
  option: VesselOption;
  selected: boolean;
  fillsPerDay: number;
  unit: UnitPreference;
  reducedMotion: boolean;
  onPress: () => void;
}) {
  const { colors } = useHydraTheme();
  const fillProgress = useSharedValue(selected ? 0.78 : 0.14);
  const scaleValue = useSharedValue(1);
  const crestOpacity = useSharedValue(selected ? 1 : 0.35);

  useEffect(() => {
    const targetFill = selected ? 0.78 : 0.14;
    const targetCrest = selected ? 1 : 0.35;
    if (reducedMotion) {
      fillProgress.value = targetFill;
      crestOpacity.value = targetCrest;
      scaleValue.value = 1;
      return;
    }
    fillProgress.value = withSpring(targetFill, {
      damping: 14,
      stiffness: 110,
      mass: 0.9,
    });
    crestOpacity.value = withTiming(targetCrest, { duration: 280 });
    if (selected) {
      scaleValue.value = withSequence(
        withTiming(1.03, { duration: 120 }),
        withSpring(1, { damping: 12, stiffness: 180 })
      );
    }
  }, [crestOpacity, fillProgress, reducedMotion, scaleValue, selected]);

  const animatedCardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scaleValue.value }],
  }));

  const bodyHeight = option.interiorBottomY - option.interiorTopY;

  const liquidAnimatedProps = useAnimatedProps(() => {
    const height = Math.max(2, bodyHeight * fillProgress.value);
    const y = option.interiorBottomY - height;
    return {
      y,
      height,
    };
  });

  const meniscusAnimatedProps = useAnimatedProps(() => {
    const height = Math.max(2, bodyHeight * fillProgress.value);
    const y = option.interiorBottomY - height - 2;
    return {
      y,
      opacity: crestOpacity.value,
    };
  });

  const clipId = `vessel-clip-${option.kind}`;
  const gradId = `vessel-liquid-${option.kind}`;

  return (
    <Animated.View style={[{ width: '48.2%' }, animatedCardStyle]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={`${option.label}, ${formatVolume(option.volumeMl, unit)}, approximately ${fillsPerDay} fills per day`}
        onPress={onPress}
        style={({ pressed }) => ({
          backgroundColor: selected ? 'rgba(8, 52, 78, 0.72)' : colors.glassSurface,
          borderRadius: 22,
          padding: 14,
          borderWidth: selected ? 1.75 : 1,
          borderColor: selected
            ? colors.aquariumGlow
            : pressed
              ? 'rgba(103, 232, 249, 0.42)'
              : colors.glassBorder,
          alignItems: 'center',
          gap: 6,
          shadowColor: selected ? colors.aquariumGlow : '#000000',
          shadowOffset: { width: 0, height: selected ? 0 : 8 },
          shadowOpacity: selected ? 0.45 : 0.25,
          shadowRadius: selected ? 16 : 12,
        })}
      >
        {/* Check badge */}
        {selected && (
          <View
            style={{
              position: 'absolute',
              top: 10,
              right: 10,
              width: 24,
              height: 24,
              borderRadius: 12,
              backgroundColor: colors.aquariumGlow,
              alignItems: 'center',
              justifyContent: 'center',
              shadowColor: colors.aquariumGlow,
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: 0.85,
              shadowRadius: 8,
            }}
          >
            <Check size={14} color="#03131E" strokeWidth={3} />
          </View>
        )}

        {/* Illustrated SVG vessel with Reanimated silhouette-clipped rising cyan liquid */}
        <View style={{ width: 96, height: 96, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={96} height={96} viewBox="0 0 100 100">
            <Defs>
              <ClipPath id={clipId}>
                <Path d={option.bodyPath} />
              </ClipPath>
              <SvgLinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={selected ? '#67E8F9' : '#38BDF8'} stopOpacity={selected ? 0.96 : 0.55} />
                <Stop offset="45%" stopColor={selected ? '#06B6D4' : '#0E7490'} stopOpacity={selected ? 0.92 : 0.48} />
                <Stop offset="100%" stopColor="#042E4C" stopOpacity={selected ? 0.98 : 0.65} />
              </SvgLinearGradient>
            </Defs>

            {/* Ambient glow pool behind selected vessel */}
            {selected && (
              <Circle cx={50} cy={62} r={34} fill={colors.aquariumGlow} fillOpacity={0.14} />
            )}

            {/* Extra silhouette details outside clip */}
            {option.kind === 'tumbler' && (
              <G>
                <Rect x={48} y={6} width={4} height={14} rx={2} fill="rgba(165, 243, 252, 0.72)" />
                <Rect
                  x={26}
                  y={16}
                  width={48}
                  height={6}
                  rx={3}
                  fill="rgba(15, 44, 72, 0.9)"
                  stroke="rgba(103, 232, 249, 0.55)"
                  strokeWidth={1.3}
                />
              </G>
            )}

            {option.kind === 'bottle' && (
              <G>
                <Path
                  d="M 42 12 L 58 12 L 58 18 L 42 18 Z"
                  fill="rgba(14, 48, 76, 0.92)"
                  stroke="rgba(103, 232, 249, 0.6)"
                  strokeWidth={1.3}
                />
                <Path
                  d="M 45 12 Q 50 5 55 12"
                  fill="none"
                  stroke="rgba(165, 243, 252, 0.58)"
                  strokeWidth={1.6}
                />
              </G>
            )}

            {option.kind === 'jug' && (
              <G>
                {/* Integrated side handle */}
                <Path
                  d="M 76 42 Q 89 44 89 58 Q 89 72 76 74"
                  fill="none"
                  stroke={selected ? colors.aquariumCrest : 'rgba(125, 211, 252, 0.42)'}
                  strokeWidth={5}
                  strokeLinecap="round"
                />
                <Path
                  d="M 76 42 Q 89 44 89 58 Q 89 72 76 74"
                  fill="none"
                  stroke="rgba(4, 18, 34, 0.85)"
                  strokeWidth={2}
                  strokeLinecap="round"
                />
                <Rect
                  x={40}
                  y={14}
                  width={20}
                  height={8}
                  rx={3}
                  fill="rgba(14, 48, 76, 0.92)"
                  stroke="rgba(103, 232, 249, 0.6)"
                  strokeWidth={1.3}
                />
              </G>
            )}

            {/* Translucent glass body backing */}
            <Path d={option.bodyPath} fill="rgba(5, 22, 40, 0.72)" />

            {/* Animated interior liquid clipped to silhouette */}
            <G clipPath={`url(#${clipId})`}>
              <AnimatedRect
                x={18}
                width={64}
                fill={`url(#${gradId})`}
                animatedProps={liquidAnimatedProps}
              />
              {/* Bright meniscus highlight stripe */}
              <AnimatedRect
                x={18}
                width={64}
                height={3.5}
                fill="#CFFAFE"
                animatedProps={meniscusAnimatedProps}
              />
              {selected && (
                <G>
                  <Circle cx={40} cy={76} r={2.2} fill="#E0F2FE" fillOpacity={0.55} />
                  <Circle cx={58} cy={66} r={1.8} fill="#CFFAFE" fillOpacity={0.62} />
                  <Circle cx={48} cy={56} r={1.4} fill="#E0F2FE" fillOpacity={0.48} />
                </G>
              )}
            </G>

            {/* Subtle bottle grip lines */}
            {option.kind === 'bottle' && (
              <G>
                <Path d="M 33 52 L 38 52 M 33 60 L 38 60 M 33 68 L 38 68" stroke="rgba(224,242,254,0.32)" strokeWidth={1.2} strokeLinecap="round" />
              </G>
            )}
            {/* Subtle jug measurement tick marks */}
            {option.kind === 'jug' && (
              <G>
                <Path d="M 29 50 L 35 50 M 29 62 L 34 62 M 29 74 L 35 74" stroke="rgba(224,242,254,0.38)" strokeWidth={1.3} strokeLinecap="round" />
              </G>
            )}

            {/* Outer glass rim & specular streak */}
            <Path
              d={option.bodyPath}
              fill="none"
              stroke={selected ? colors.aquariumCrest : 'rgba(148, 226, 250, 0.45)'}
              strokeWidth={selected ? 2 : 1.5}
              strokeLinejoin="round"
            />
            <Path
              d={
                option.kind === 'glass'
                  ? 'M 33 30 L 38 82'
                  : option.kind === 'tumbler'
                    ? 'M 35 28 L 39 83'
                    : option.kind === 'bottle'
                      ? 'M 36 42 L 36 80'
                      : 'M 32 42 L 32 80'
              }
              fill="none"
              stroke="rgba(255, 255, 255, 0.28)"
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          </Svg>
        </View>

        <Text
          style={{
            fontFamily: FONT_FAMILY.bold,
            fontSize: 15,
            color: '#F0F9FF',
            marginTop: 2,
          }}
        >
          {option.label}
        </Text>
        <Text
          style={{
            fontFamily: FONT_FAMILY.extrabold,
            fontSize: 17,
            color: selected ? colors.aquariumCrest : '#7DD3FC',
            ...TABULAR_NUMS,
          }}
        >
          {formatVolume(option.volumeMl, unit)}
        </Text>
        <Text
          style={{
            fontFamily: FONT_FAMILY.medium,
            fontSize: 11.5,
            color: selected ? 'rgba(207, 250, 254, 0.86)' : colors.glassTextMuted,
            ...TABULAR_NUMS,
          }}
        >
          ~{fillsPerDay} fills/day
        </Text>
      </Pressable>
    </Animated.View>
  );
}

export function AnimatedVesselPicker({
  baseGoalMl,
  unit,
  selectedVolumeMl,
  onSelectVolumeMl,
  reducedMotion = false,
}: AnimatedVesselPickerProps) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
      {VESSEL_OPTIONS.map((option) => {
        const fillsPerDay = Math.max(1, Math.round((baseGoalMl / option.volumeMl) * 10) / 10);
        return (
          <VesselCard
            key={option.volumeMl}
            option={option}
            selected={selectedVolumeMl === option.volumeMl}
            fillsPerDay={fillsPerDay}
            unit={unit}
            reducedMotion={reducedMotion}
            onPress={() => {
              safeTriggerFeedback();
              onSelectVolumeMl(option.volumeMl);
            }}
          />
        );
      })}
    </View>
  );
}
