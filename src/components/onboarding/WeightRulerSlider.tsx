import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Minus, Plus, Waves } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import {
  ML_PER_KG_BASELINE,
  calculateBaselineGoalMl,
  formatVolume,
  kgToLb,
  type UnitPreference,
} from '@/domain';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';

export interface WeightRulerSliderProps {
  unit: UnitPreference;
  weightKg: number;
  onChangeWeightKg: (kg: number) => void;
}

const MIN_WEIGHT_KG = 40;
const MAX_WEIGHT_KG = 160;
const TICK_WIDTH = 12;
const TICK_COUNT = MAX_WEIGHT_KG - MIN_WEIGHT_KG + 1;
const RULER_HEIGHT = 92;

const WEIGHT_VALUES: readonly number[] = Array.from(
  { length: TICK_COUNT },
  (_, index) => MIN_WEIGHT_KG + index
);

function clampWeightKg(value: number): number {
  return Math.min(MAX_WEIGHT_KG, Math.max(MIN_WEIGHT_KG, Math.round(value)));
}

function triggerSelectionHaptic(): void {
  if (Platform.OS === 'web') return;
  try {
    void Haptics.selectionAsync().catch(() => {});
  } catch {
    // Device may not support selection haptics.
  }
}

export function WeightRulerSlider({
  unit,
  weightKg,
  onChangeWeightKg,
}: WeightRulerSliderProps) {
  const { colors } = useHydraTheme();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [rulerWidth, setRulerWidth] = useState(312);
  const lastEmittedKgRef = useRef<number>(clampWeightKg(weightKg));
  const hasAlignedInitialRef = useRef(false);
  const programmaticScrollUntilRef = useRef<number>(0);

  const safeWeightKg = clampWeightKg(weightKg);
  const baseGoalMl = calculateBaselineGoalMl(safeWeightKg);
  const sidePadding = Math.max(0, (rulerWidth - TICK_WIDTH) / 2);

  const scrollToWeight = useCallback((kg: number, animated: boolean) => {
    programmaticScrollUntilRef.current = Date.now() + (animated ? 480 : 120);
    const offset = (clampWeightKg(kg) - MIN_WEIGHT_KG) * TICK_WIDTH;
    scrollRef.current?.scrollTo({ x: offset, animated });
  }, []);

  useEffect(() => {
    if (!hasAlignedInitialRef.current && rulerWidth > 0) {
      hasAlignedInitialRef.current = true;
      lastEmittedKgRef.current = safeWeightKg;
      requestAnimationFrame(() => {
        scrollToWeight(safeWeightKg, false);
      });
      return;
    }

    if (Date.now() >= programmaticScrollUntilRef.current && safeWeightKg !== lastEmittedKgRef.current) {
      lastEmittedKgRef.current = safeWeightKg;
      scrollToWeight(safeWeightKg, true);
    }
  }, [rulerWidth, safeWeightKg, scrollToWeight]);

  const handleRulerLayout = useCallback((event: LayoutChangeEvent) => {
    const nextWidth = Math.round(event.nativeEvent.layout.width);
    if (nextWidth > 0) {
      setRulerWidth(nextWidth);
    }
  }, []);

  const syncFromOffset = useCallback(
    (offsetX: number) => {
      const nextKg = clampWeightKg(MIN_WEIGHT_KG + offsetX / TICK_WIDTH);
      if (nextKg !== lastEmittedKgRef.current) {
        lastEmittedKgRef.current = nextKg;
        triggerSelectionHaptic();
        onChangeWeightKg(nextKg);
      }
    },
    [onChangeWeightKg]
  );

  const handleScrollBeginDrag = useCallback(() => {
    programmaticScrollUntilRef.current = 0;
  }, []);

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (Date.now() < programmaticScrollUntilRef.current) return;
      syncFromOffset(event.nativeEvent.contentOffset.x);
    },
    [syncFromOffset]
  );

  const handleScrollSettled = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (Date.now() < programmaticScrollUntilRef.current) return;
      syncFromOffset(event.nativeEvent.contentOffset.x);
    },
    [syncFromOffset]
  );

  const handleStep = useCallback(
    (delta: number) => {
      const nextKg = clampWeightKg(safeWeightKg + delta);
      if (nextKg === safeWeightKg) return;
      lastEmittedKgRef.current = nextKg;
      triggerSelectionHaptic();
      onChangeWeightKg(nextKg);
      scrollToWeight(nextKg, true);
    },
    [onChangeWeightKg, safeWeightKg, scrollToWeight]
  );

  const displayPrimary = useMemo(
    () => (unit === 'oz' ? kgToLb(safeWeightKg) : safeWeightKg),
    [safeWeightKg, unit]
  );
  const displayUnit = unit === 'oz' ? 'lb' : 'kg';
  const secondaryEquivalent = useMemo(
    () => (unit === 'oz' ? `${safeWeightKg} kg` : `${kgToLb(safeWeightKg)} lb`),
    [safeWeightKg, unit]
  );

  return (
    <View
      style={{
        backgroundColor: colors.glassSurface,
        borderRadius: 26,
        padding: 18,
        borderWidth: 1,
        borderColor: colors.glassBorder,
        gap: 16,
      }}
    >
      {/* Readout header + precision glass steppers */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Decrease weight"
          onPress={() => handleStep(-1)}
          disabled={safeWeightKg <= MIN_WEIGHT_KG}
          style={({ pressed }) => ({
            width: 50,
            height: 50,
            borderRadius: 16,
            backgroundColor: pressed ? 'rgba(34, 211, 238, 0.2)' : 'rgba(14, 41, 68, 0.72)',
            borderWidth: 1,
            borderColor: pressed ? colors.aquariumGlow : 'rgba(103, 232, 249, 0.28)',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: safeWeightKg <= MIN_WEIGHT_KG ? 0.4 : 1,
          })}
        >
          <Minus size={20} color={colors.aquariumCrest} strokeWidth={2.5} />
        </Pressable>

        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text
            style={{
              fontFamily: FONT_FAMILY.semibold,
              fontSize: 11.5,
              color: colors.glassTextMuted,
              letterSpacing: 0.6,
              textTransform: 'uppercase',
            }}
          >
            Body Weight
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5, marginTop: 2 }}>
            <Text
              style={{
                fontFamily: FONT_FAMILY.extrabold,
                fontSize: 48,
                lineHeight: 54,
                color: '#F0F9FF',
                letterSpacing: -1.8,
                ...TABULAR_NUMS,
                textShadowColor: 'rgba(34, 211, 238, 0.45)',
                textShadowOffset: { width: 0, height: 0 },
                textShadowRadius: 16,
              }}
            >
              {displayPrimary}
            </Text>
            <Text
              style={{
                fontFamily: FONT_FAMILY.bold,
                fontSize: 18,
                color: colors.aquariumCrest,
              }}
            >
              {displayUnit}
            </Text>
          </View>
          <Text
            style={{
              fontFamily: FONT_FAMILY.medium,
              fontSize: 12,
              color: 'rgba(186, 230, 253, 0.72)',
              ...TABULAR_NUMS,
            }}
          >
            {secondaryEquivalent} · slide ruler or tap − / +
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Increase weight"
          onPress={() => handleStep(1)}
          disabled={safeWeightKg >= MAX_WEIGHT_KG}
          style={({ pressed }) => ({
            width: 50,
            height: 50,
            borderRadius: 16,
            backgroundColor: pressed ? 'rgba(34, 211, 238, 0.2)' : 'rgba(14, 41, 68, 0.72)',
            borderWidth: 1,
            borderColor: pressed ? colors.aquariumGlow : 'rgba(103, 232, 249, 0.28)',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: safeWeightKg >= MAX_WEIGHT_KG ? 0.4 : 1,
          })}
        >
          <Plus size={20} color={colors.aquariumCrest} strokeWidth={2.5} />
        </Pressable>
      </View>

      {/* Tactile horizontal scrollable ruler */}
      <View
        onLayout={handleRulerLayout}
        style={{
          height: RULER_HEIGHT,
          borderRadius: 20,
          backgroundColor: 'rgba(3, 13, 26, 0.82)',
          borderWidth: 1,
          borderColor: 'rgba(56, 189, 248, 0.22)',
          overflow: 'hidden',
          justifyContent: 'center',
        }}
      >
        {/* Subtle horizontal scale baseline */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 22,
            height: 1,
            backgroundColor: 'rgba(103, 232, 249, 0.16)',
          }}
        />

        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={TICK_WIDTH}
          decelerationRate="fast"
          scrollEventThrottle={16}
          bounces={false}
          onScrollBeginDrag={handleScrollBeginDrag}
          onScroll={handleScroll}
          onScrollEndDrag={handleScrollSettled}
          onMomentumScrollEnd={handleScrollSettled}
          contentContainerStyle={{
            paddingHorizontal: sidePadding,
            alignItems: 'flex-start',
            height: RULER_HEIGHT,
          }}
        >
          {WEIGHT_VALUES.map((kg) => {
            const isMajor = kg % 5 === 0;
            const isMid = !isMajor && kg % 1 === 0;
            const isActive = kg === safeWeightKg;
            const tickLabel = unit === 'oz' ? kgToLb(kg) : kg;

            return (
              <View
                key={kg}
                style={{
                  width: TICK_WIDTH,
                  height: RULER_HEIGHT,
                  alignItems: 'center',
                  paddingTop: 22,
                }}
              >
                <View
                  style={{
                    width: isActive ? 3 : isMajor ? 2.5 : 1.5,
                    height: isActive ? 40 : isMajor ? 34 : isMid ? 18 : 14,
                    borderRadius: 999,
                    backgroundColor: isActive
                      ? colors.aquariumGlow
                      : isMajor
                        ? 'rgba(165, 243, 252, 0.78)'
                        : 'rgba(125, 211, 252, 0.28)',
                  }}
                />
                {isMajor && (
                  <View
                    style={{
                      position: 'absolute',
                      bottom: 10,
                      width: 44,
                      left: (TICK_WIDTH - 44) / 2,
                      alignItems: 'center',
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: isActive ? FONT_FAMILY.extrabold : FONT_FAMILY.semibold,
                        fontSize: 11.5,
                        color: isActive ? colors.aquariumCrest : 'rgba(186, 230, 253, 0.62)',
                        ...TABULAR_NUMS,
                      }}
                    >
                      {tickLabel}
                    </Text>
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>

        {/* Edge fades */}
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(3, 13, 26, 0.96)', 'rgba(3, 13, 26, 0)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 44 }}
        />
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(3, 13, 26, 0)', 'rgba(3, 13, 26, 0.96)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 44 }}
        />

        {/* Fixed glowing cyan center needle */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: '50%',
            width: 30,
            marginLeft: -15,
            alignItems: 'center',
          }}
        >
          <View
            style={{
              width: 10,
              height: 10,
              borderRadius: 3,
              backgroundColor: colors.aquariumCrest,
              transform: [{ rotate: '45deg' }, { translateY: 3 }],
              shadowColor: colors.aquariumGlow,
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: 0.95,
              shadowRadius: 8,
            }}
          />
          <View
            style={{
              width: 3,
              height: 54,
              borderRadius: 999,
              backgroundColor: colors.aquariumGlow,
              shadowColor: colors.aquariumGlow,
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: 1,
              shadowRadius: 10,
            }}
          />
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              marginTop: -2,
              backgroundColor: 'rgba(34, 211, 238, 0.35)',
            }}
          />
        </View>
      </View>

      {/* Live daily baseline calculation card */}
      <LinearGradient
        colors={['rgba(8, 145, 178, 0.24)', 'rgba(13, 148, 136, 0.14)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          borderRadius: 18,
          padding: 15,
          borderWidth: 1,
          borderColor: 'rgba(103, 232, 249, 0.32)',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 12,
              backgroundColor: 'rgba(34, 211, 238, 0.18)',
              borderWidth: 1,
              borderColor: 'rgba(103, 232, 249, 0.36)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Waves size={18} color={colors.aquariumCrest} strokeWidth={2.2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 13, color: '#ECFEFF' }}>
              Daily baseline goal
            </Text>
            <Text
              style={{
                fontFamily: FONT_FAMILY.medium,
                fontSize: 11.5,
                color: colors.glassTextMuted,
                marginTop: 1,
                ...TABULAR_NUMS,
              }}
            >
              {safeWeightKg} kg × {ML_PER_KG_BASELINE} ml/kg
            </Text>
          </View>
        </View>
        <Text
          style={{
            fontFamily: FONT_FAMILY.extrabold,
            fontSize: 21,
            color: colors.aquariumCrest,
            letterSpacing: -0.5,
            ...TABULAR_NUMS,
          }}
        >
          {formatVolume(baseGoalMl, unit)}
        </Text>
      </LinearGradient>
    </View>
  );
}
