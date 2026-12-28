import { useCallback, useEffect, useRef, useState } from 'react';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Droplets, Plus } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { formatVolume, mlToOz, ozToMl, type UnitPreference } from '@/domain';
import {
  playChimeSound,
  startPourSound,
  stopPourSound,
  triggerPourHapticTick,
} from '@/native/audio';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';

export interface HoldToPourButtonProps {
  primaryContainerMl: number;
  unit: UnitPreference;
  onQuickPour: () => void;
  onHoldStart: () => void;
  onHoldProgress: (pouredMl: number, ratio: number) => void;
  onHoldEnd: (pouredMl: number | null) => void;
  onOpenBeverageSheet: () => void;
  disabled?: boolean;
}

const HOLD_DELAY_MS = 200;
const POUR_DURATION_MS = 1800;
const TICK_INTERVAL_MS = 40;
const HAPTIC_INTERVAL_MS = 250;

function snapPouredVolumeMl(
  rawTargetMl: number,
  maxMl: number,
  unit: UnitPreference
): number {
  if (rawTargetMl >= maxMl) return maxMl;
  if (unit === 'oz') {
    const rawOz = mlToOz(rawTargetMl);
    const snappedOz = Math.max(2, Math.round(rawOz / 2) * 2);
    return Math.min(maxMl, Math.max(50, ozToMl(snappedOz)));
  }
  const snappedMl = Math.max(100, Math.round(rawTargetMl / 50) * 50);
  return Math.min(maxMl, snappedMl);
}

export function HoldToPourButton({
  primaryContainerMl,
  unit,
  onQuickPour,
  onHoldStart,
  onHoldProgress,
  onHoldEnd,
  onOpenBeverageSheet,
  disabled = false,
}: HoldToPourButtonProps) {
  const { colors } = useHydraTheme();
  const safeMaxMl = Math.max(100, Math.round(primaryContainerMl));

  const [isHolding, setIsHolding] = useState(false);
  const [livePouredMl, setLivePouredMl] = useState(0);

  const pressStartedAtRef = useRef<number | null>(null);
  const holdStartedAtRef = useRef<number | null>(null);
  const isHoldingRef = useRef(false);
  const latestPouredMlRef = useRef(0);
  const lastHapticAtRef = useRef(0);
  const lastCommittedAtRef = useRef(0);
  const holdDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const progressTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const scaleSV = useSharedValue(1);
  const fillRatioSV = useSharedValue(0);
  const glowSV = useSharedValue(0);

  const clearTimers = useCallback(() => {
    if (holdDelayTimerRef.current !== null) {
      clearTimeout(holdDelayTimerRef.current);
      holdDelayTimerRef.current = null;
    }
    if (progressTimerRef.current !== null) {
      clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
      if (isHoldingRef.current) {
        stopPourSound();
        isHoldingRef.current = false;
      }
    };
  }, [clearTimers]);

  const handlePressIn = useCallback(() => {
    if (disabled) return;
    clearTimers();
    const now = Date.now();
    pressStartedAtRef.current = now;
    isHoldingRef.current = false;
    latestPouredMlRef.current = 0;

    scaleSV.value = withSpring(0.97, { damping: 18, stiffness: 260 });

    holdDelayTimerRef.current = setTimeout(() => {
      holdDelayTimerRef.current = null;
      if (pressStartedAtRef.current === null) return;

      isHoldingRef.current = true;
      holdStartedAtRef.current = Date.now();
      const startMl = Math.min(100, safeMaxMl);
      const startRatio = startMl / safeMaxMl;
      latestPouredMlRef.current = startMl;
      lastHapticAtRef.current = Date.now();

      setIsHolding(true);
      setLivePouredMl(startMl);
      glowSV.value = withTiming(1, { duration: 180 });
      fillRatioSV.value = withTiming(startRatio, {
        duration: 110,
        easing: Easing.out(Easing.quad),
      });

      onHoldStart();
      startPourSound();
      triggerPourHapticTick(startRatio);
      onHoldProgress(startMl, startRatio);

      progressTimerRef.current = setInterval(() => {
        const startedAt = holdStartedAtRef.current;
        if (!isHoldingRef.current || startedAt === null) return;

        const elapsed = Date.now() - startedAt;
        const t = Math.min(1, elapsed / POUR_DURATION_MS);
        const linearMl = startMl + (safeMaxMl - startMl) * t;
        const snappedMl = snapPouredVolumeMl(linearMl, safeMaxMl, unit);
        const ratio = Math.min(1, snappedMl / safeMaxMl);

        if (snappedMl !== latestPouredMlRef.current) {
          latestPouredMlRef.current = snappedMl;
          setLivePouredMl(snappedMl);
          onHoldProgress(snappedMl, ratio);
        }

        fillRatioSV.value = withTiming(Math.max(ratio, t), {
          duration: TICK_INTERVAL_MS + 35,
          easing: Easing.linear,
        });

        const tickNow = Date.now();
        if (tickNow - lastHapticAtRef.current >= HAPTIC_INTERVAL_MS) {
          lastHapticAtRef.current = tickNow;
          triggerPourHapticTick(ratio);
        }
      }, TICK_INTERVAL_MS);
    }, HOLD_DELAY_MS);
  }, [
    clearTimers,
    disabled,
    fillRatioSV,
    glowSV,
    onHoldProgress,
    onHoldStart,
    safeMaxMl,
    scaleSV,
    unit,
  ]);

  const handlePressOut = useCallback(() => {
    if (pressStartedAtRef.current === null) return;
    pressStartedAtRef.current = null;
    clearTimers();

    if (isHoldingRef.current) {
      const committedMl = latestPouredMlRef.current;
      isHoldingRef.current = false;
      holdStartedAtRef.current = null;
      latestPouredMlRef.current = 0;

      stopPourSound();
      playChimeSound();

      setIsHolding(false);
      setLivePouredMl(0);
      glowSV.value = withTiming(0, { duration: 280 });
      fillRatioSV.value = withTiming(0, { duration: 260, easing: Easing.out(Easing.cubic) });
      scaleSV.value = withSequence(
        withSpring(1.03, { damping: 12, stiffness: 280 }),
        withSpring(1, { damping: 16, stiffness: 220 })
      );

      lastCommittedAtRef.current = Date.now();
      onHoldEnd(committedMl > 0 ? committedMl : null);
      return;
    }

    scaleSV.value = withSequence(
      withSpring(1.03, { damping: 12, stiffness: 290 }),
      withSpring(1, { damping: 16, stiffness: 230 })
    );
    if (!disabled) {
      lastCommittedAtRef.current = Date.now();
      onQuickPour();
    }
  }, [clearTimers, disabled, fillRatioSV, glowSV, onHoldEnd, onQuickPour, scaleSV]);

  const handlePressFallback = useCallback(() => {
    if (disabled || isHoldingRef.current) return;
    if (Date.now() - lastCommittedAtRef.current < 350) return;
    lastCommittedAtRef.current = Date.now();
    scaleSV.value = withSequence(
      withSpring(1.03, { damping: 12, stiffness: 290 }),
      withSpring(1, { damping: 16, stiffness: 230 })
    );
    onQuickPour();
  }, [disabled, onQuickPour, scaleSV]);

  const pillAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scaleSV.value }],
  }));

  const fillBarStyle = useAnimatedStyle(() => ({
    width: `${Math.max(0, Math.min(100, fillRatioSV.value * 100))}%`,
    opacity: fillRatioSV.value > 0.01 ? 0.92 : 0,
  }));

  const glowBorderStyle = useAnimatedStyle(() => ({
    opacity: 0.32 + glowSV.value * 0.68,
  }));

  const defaultLabel = `+ ${formatVolume(safeMaxMl, unit)} · Hold to Pour`;
  const activeLabel = `Pouring ${formatVolume(livePouredMl, unit)}…`;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
      }}
    >
      <Animated.View style={[{ flex: 1, maxWidth: 286 }, pillAnimStyle]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`+${formatVolume(safeMaxMl, unit)} Hold to Pour`}
          accessibilityHint="Tap for quick pour or press and hold to pour gradually"
          disabled={disabled}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          onPress={handlePressFallback}
          style={{
            minHeight: 54,
            borderRadius: 999,
            backgroundColor: colors.glassSurface,
            borderWidth: 1,
            borderColor: isHolding ? colors.aquariumCrest : colors.glassBorder,
            shadowColor: colors.aquariumGlow,
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: isHolding ? 0.65 : 0.3,
            shadowRadius: isHolding ? 18 : 12,
            elevation: 6,
            opacity: disabled ? 0.52 : 1,
          }}
        >
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                borderRadius: 999,
                overflow: 'hidden',
              },
            ]}
          >
            <BlurView intensity={28} tint="dark" style={StyleSheet.absoluteFill} />

            {/* Liquid cyan fill progress sweeping across button while holding */}
            <Animated.View
              style={[
                {
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                },
                fillBarStyle,
              ]}
            >
              <LinearGradient
                colors={['rgba(8, 145, 178, 0.72)', 'rgba(34, 211, 238, 0.84)', 'rgba(103, 232, 249, 0.92)']}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>

            {/* Subtle top glass specular highlight */}
            <Animated.View
              style={[
                {
                  position: 'absolute',
                  left: 16,
                  right: 16,
                  top: 1,
                  height: 1,
                  backgroundColor: colors.aquariumCrest,
                },
                glowBorderStyle,
              ]}
            />
          </View>

          <View
            pointerEvents="none"
            style={{
              flex: 1,
              minHeight: 54,
              position: 'relative',
              zIndex: 2,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 18,
              gap: 8,
            }}
          >
            <Droplets
              size={18}
              color={isHolding ? '#ECFEFF' : colors.aquariumCrest}
              strokeWidth={2.2}
            />
            <Text
              numberOfLines={1}
              style={{
                fontFamily: FONT_FAMILY.bold,
                fontSize: 14.5,
                letterSpacing: -0.1,
                color: isHolding ? '#FFFFFF' : '#ECFEFF',
                ...TABULAR_NUMS,
              }}
            >
              {isHolding ? activeLabel : defaultLabel}
            </Text>
          </View>
        </Pressable>
      </Animated.View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open beverage picker"
        disabled={disabled}
        onPress={onOpenBeverageSheet}
        style={({ pressed }) => ({
          width: 54,
          height: 54,
          borderRadius: 27,
          overflow: 'hidden',
          backgroundColor: pressed ? 'rgba(14, 116, 144, 0.56)' : colors.glassSurface,
          borderWidth: 1,
          borderColor: pressed ? colors.aquariumCrest : colors.glassBorder,
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: colors.aquariumGlow,
          shadowOffset: { width: 0, height: 0 },
          shadowOpacity: 0.25,
          shadowRadius: 10,
          elevation: 5,
          opacity: disabled ? 0.52 : 1,
        })}
      >
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: 27,
              overflow: 'hidden',
              zIndex: 0,
            },
          ]}
        >
          <BlurView intensity={28} tint="dark" style={StyleSheet.absoluteFill} />
        </View>
        <View pointerEvents="none" style={{ position: 'relative', zIndex: 2 }}>
          <Plus size={22} color={colors.aquariumCrest} strokeWidth={2.5} />
        </View>
      </Pressable>
    </View>
  );
}
