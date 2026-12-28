import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft, ArrowRight, Droplets } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import {
  AnimatedVesselPicker,
  PermissionsIllustCards,
  SleepWakeArcSlider,
  WeightRulerSlider,
} from '@/components/onboarding';
import { calculateBaselineGoalMl, type UnitPreference } from '@/domain';
import { useHydraStore } from '@/store/useHydraStore';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';

const STEP_TITLES: readonly { heading: string; subtitle: string }[] = [
  {
    heading: 'Hydrate steadily, never chug at 9 PM.',
    subtitle:
      'Everything stays local on your device with zero login and zero ads. Dial your unit and weight to compute your daily target.',
  },
  {
    heading: 'Protect your sleep with a cutoff.',
    subtitle:
      'We pace your target across Morning (40%), Afternoon (40%), and Evening (20%) — and hush reminders 2 hours before bed.',
  },
  {
    heading: 'Pick your go-to bottle.',
    subtitle:
      'This exact vessel powers your 1-tap Home CTA, lock-screen actions, and Home Widget quick log.',
  },
  {
    heading: 'Reliable nudges & health sync.',
    subtitle:
      'Interactive notifications let you log without opening the app — and automatically back off if ignored twice.',
  },
] as const;

export default function OnboardingScreen() {
  const { colors } = useHydraTheme();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const completeOnboarding = useHydraStore((s) => s.completeOnboarding);
  const requestPermissions = useHydraStore((s) => s.requestOnboardingPermissions);
  const alarmDiagnostics = useHydraStore((s) => s.alarmDiagnostics);
  const fixExactAlarmSetting = useHydraStore((s) => s.fixExactAlarmSetting);
  const fixBatteryOptimization = useHydraStore((s) => s.fixBatteryOptimization);

  const [step, setStep] = useState(0);
  const [unit, setUnit] = useState<UnitPreference>('ml');
  const [weightKg, setWeightKg] = useState(70);
  const [wakeTime, setWakeTime] = useState('07:00');
  const [bedtime, setBedtime] = useState('23:00');
  const [primaryContainerMl, setPrimaryContainerMl] = useState(750);
  const [notifGranted, setNotifGranted] = useState(false);
  const [healthGranted, setHealthGranted] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);

  const baseGoalMl = calculateBaselineGoalMl(weightKg);
  const activeCopy = STEP_TITLES[step] ?? STEP_TITLES[0]!;

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [step]);

  const handleRequestPerms = async () => {
    const res = await requestPermissions();
    setNotifGranted(res.notifications);
    setHealthGranted(res.health);
  };

  const handleFinish = async () => {
    if (isFinishing) return;
    setIsFinishing(true);
    try {
      await completeOnboarding({
        unit,
        weightKg,
        wakeTime,
        bedtime,
        primaryContainerMl,
      });
      router.replace('/(tabs)');
    } finally {
      setIsFinishing(false);
    }
  };

  const primaryLabel = step === 3 ? 'Start Hydrating' : 'Continue';

  return (
    <LinearGradient
      colors={[colors.aquariumSkyTop, colors.aquariumSkyBottom, '#051E34']}
      locations={[0, 0.48, 1]}
      style={{ flex: 1 }}
    >
      <StatusBar style="light" />

      {/* Decorative ambient bioluminescent orbs & subtle deep-water glow */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" viewBox="0 0 400 860" preserveAspectRatio="xMidYMax slice">
          <Defs>
            <RadialGradient id="orbGlowCyan" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={colors.aquariumGlow} stopOpacity={0.22} />
              <Stop offset="55%" stopColor="#0891B2" stopOpacity={0.08} />
              <Stop offset="100%" stopColor="#051E34" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="orbGlowTeal" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor="#2DD4BF" stopOpacity={0.18} />
              <Stop offset="60%" stopColor="#0D9488" stopOpacity={0.05} />
              <Stop offset="100%" stopColor="#051E34" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="orbGlowTop" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor="#38BDF8" stopOpacity={0.12} />
              <Stop offset="100%" stopColor="#030914" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={340} cy={90} r={190} fill="url(#orbGlowTop)" />
          <Circle cx={75} cy={790} r={220} fill="url(#orbGlowCyan)" />
          <Circle cx={340} cy={740} r={200} fill="url(#orbGlowTeal)" />
          {/* Ambient drifting water bubbles */}
          <Circle cx={48} cy={690} r={4.5} fill="#67E8F9" fillOpacity={0.18} />
          <Circle cx={92} cy={642} r={2.8} fill="#A5F3FC" fillOpacity={0.15} />
          <Circle cx={352} cy={650} r={5.5} fill="#5EEAD4" fillOpacity={0.16} />
          <Circle cx={312} cy={708} r={3} fill="#67E8F9" fillOpacity={0.2} />
          <Circle cx={208} cy={778} r={2.5} fill="#CFFAFE" fillOpacity={0.14} />
        </Svg>
      </View>

      <View style={{ flex: 1, paddingTop: Math.max(12, insets.top + 8) }}>
        {/* Header & sleek 4-segment cyan progress bar */}
        <View style={{ paddingHorizontal: 22 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 12,
                  backgroundColor: 'rgba(34, 211, 238, 0.16)',
                  borderWidth: 1,
                  borderColor: 'rgba(103, 232, 249, 0.42)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  shadowColor: colors.aquariumGlow,
                  shadowOffset: { width: 0, height: 0 },
                  shadowOpacity: 0.55,
                  shadowRadius: 10,
                }}
              >
                <Droplets size={19} color={colors.aquariumCrest} strokeWidth={2.4} />
              </View>
              <Text
                style={{
                  fontFamily: FONT_FAMILY.extrabold,
                  fontSize: 18,
                  color: '#F0F9FF',
                  letterSpacing: -0.45,
                }}
              >
                HydraPace
              </Text>
            </View>

            <View
              style={{
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 999,
                backgroundColor: colors.glassSurface,
                borderWidth: 1,
                borderColor: colors.glassBorder,
              }}
            >
              <Text
                style={{
                  fontFamily: FONT_FAMILY.semibold,
                  fontSize: 11.5,
                  color: colors.glassTextMuted,
                  ...TABULAR_NUMS,
                }}
              >
                Step {step + 1} of 4 · No account
              </Text>
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 7, marginTop: 16, marginBottom: 16 }}>
            {[0, 1, 2, 3].map((idx) => {
              const filled = idx <= step;
              const current = idx === step;
              return (
                <View
                  key={idx}
                  style={{
                    flex: 1,
                    height: 5,
                    borderRadius: 999,
                    backgroundColor: filled ? colors.aquariumGlow : 'rgba(148, 197, 224, 0.18)',
                    shadowColor: colors.aquariumGlow,
                    shadowOffset: { width: 0, height: 0 },
                    shadowOpacity: current ? 0.85 : filled ? 0.4 : 0,
                    shadowRadius: current ? 8 : 4,
                  }}
                />
              );
            })}
          </View>
        </View>

        {/* Scrollable step content */}
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 22,
            paddingTop: 4,
            paddingBottom: 24,
            gap: 16,
          }}
        >
          <Animated.View key={step} entering={FadeIn.duration(240)} style={{ gap: 16 }}>
            <View style={{ gap: 6 }}>
              <Text
                style={{
                  fontFamily: FONT_FAMILY.extrabold,
                  fontSize: 27,
                  color: '#F0F9FF',
                  letterSpacing: -0.75,
                  lineHeight: 33,
                }}
              >
                {activeCopy.heading}
              </Text>
              <Text
                style={{
                  fontFamily: FONT_FAMILY.medium,
                  fontSize: 13.5,
                  color: colors.glassTextMuted,
                  lineHeight: 20,
                }}
              >
                {activeCopy.subtitle}
              </Text>
            </View>

            {step === 0 && (
              <View style={{ gap: 14 }}>
                {/* Unit preference pill toggle */}
                <View
                  style={{
                    flexDirection: 'row',
                    padding: 4,
                    borderRadius: 16,
                    backgroundColor: colors.glassSurface,
                    borderWidth: 1,
                    borderColor: colors.glassBorder,
                    gap: 4,
                  }}
                >
                  {(['ml', 'oz'] as const).map((opt) => {
                    const active = unit === opt;
                    return (
                      <Pressable
                        key={opt}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        onPress={() => setUnit(opt)}
                        style={{
                          flex: 1,
                          minHeight: 44,
                          borderRadius: 12,
                          backgroundColor: active ? 'rgba(34, 211, 238, 0.22)' : 'transparent',
                          borderWidth: 1,
                          borderColor: active ? colors.aquariumGlow : 'transparent',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: FONT_FAMILY.bold,
                            fontSize: 13.5,
                            color: active ? colors.aquariumCrest : 'rgba(207, 250, 254, 0.72)',
                          }}
                        >
                          {opt === 'ml' ? 'Metric (ml / kg)' : 'US (oz / lb)'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <WeightRulerSlider
                  unit={unit}
                  weightKg={weightKg}
                  onChangeWeightKg={setWeightKg}
                />
              </View>
            )}

            {step === 1 && (
              <SleepWakeArcSlider
                wakeTime={wakeTime}
                bedtime={bedtime}
                baseGoalMl={baseGoalMl}
                unit={unit}
                onChangeWakeTime={setWakeTime}
                onChangeBedtime={setBedtime}
              />
            )}

            {step === 2 && (
              <AnimatedVesselPicker
                baseGoalMl={baseGoalMl}
                unit={unit}
                selectedVolumeMl={primaryContainerMl}
                onSelectVolumeMl={setPrimaryContainerMl}
              />
            )}

            {step === 3 && (
              <PermissionsIllustCards
                primaryContainerMl={primaryContainerMl}
                unit={unit}
                notifGranted={notifGranted}
                healthGranted={healthGranted}
                onRequestPermissions={() => {
                  handleRequestPerms().catch(() => {});
                }}
                alarmDiagnostics={alarmDiagnostics}
                onFixExactAlarm={() => {
                  fixExactAlarmSetting().catch(() => {});
                }}
                onFixBattery={() => {
                  fixBatteryOptimization().catch(() => {});
                }}
              />
            )}
          </Animated.View>
        </ScrollView>

        {/* Fixed safe-area footer */}
        <View
          style={{
            flexDirection: 'row',
            gap: 10,
            paddingHorizontal: 22,
            paddingTop: 12,
            paddingBottom: Math.max(20, insets.bottom + 12),
            backgroundColor: 'rgba(3, 12, 24, 0.76)',
            borderTopWidth: 1,
            borderTopColor: 'rgba(103, 232, 249, 0.14)',
          }}
        >
          {step > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous step"
              onPress={() => setStep((s) => Math.max(0, s - 1))}
              style={({ pressed }) => ({
                width: 54,
                minHeight: 54,
                borderRadius: 16,
                backgroundColor: pressed ? 'rgba(34, 211, 238, 0.18)' : colors.glassSurface,
                borderWidth: 1,
                borderColor: colors.glassBorder,
                alignItems: 'center',
                justifyContent: 'center',
              })}
            >
              <ArrowLeft size={20} color="#E0F2FE" strokeWidth={2.4} />
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={primaryLabel}
            disabled={isFinishing}
            onPress={() => {
              if (step < 3) {
                setStep((s) => s + 1);
              } else {
                handleFinish().catch(() => {});
              }
            }}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 54,
              borderRadius: 16,
              backgroundColor: pressed ? '#06B6D4' : colors.aquariumGlow,
              borderWidth: 1,
              borderColor: '#A5F3FC',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              opacity: isFinishing ? 0.7 : 1,
              shadowColor: colors.aquariumGlow,
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: pressed ? 0.45 : 0.7,
              shadowRadius: 16,
            })}
          >
            <Text style={{ fontFamily: FONT_FAMILY.extrabold, fontSize: 15.5, color: '#03131E' }}>
              {primaryLabel}
            </Text>
            <ArrowRight size={18} color="#03131E" strokeWidth={2.6} />
          </Pressable>
        </View>
      </View>
    </LinearGradient>
  );
}
