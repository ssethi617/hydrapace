import { useState } from 'react';
import { router } from 'expo-router';
import { ArrowLeft, ArrowRight, Bell, Check, Droplets, HeartPulse, Moon } from 'lucide-react-native';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AndroidBatteryCard } from '@/components';
import {
  calculateBaselineGoalMl,
  computeCutoffMinutes,
  computePacingWindows,
  formatClockTime,
  formatVolume,
  formatVolumeCompact,
  kgToLb,
  parseTimeToMinutes,
  type UnitPreference,
} from '@/domain';
import { useHydraStore } from '@/store/useHydraStore';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';

const CONTAINER_OPTIONS = [
  { label: 'Glass', volumeMl: 250 },
  { label: 'Tumbler', volumeMl: 500 },
  { label: 'My Bottle', volumeMl: 750 },
  { label: 'Large Flask', volumeMl: 1000 },
] as const;

const WAKE_OPTIONS = ['06:00', '06:30', '07:00', '07:30', '08:00', '09:00'] as const;
const BED_OPTIONS = ['21:30', '22:00', '22:30', '23:00', '23:30', '00:00'] as const;

export default function OnboardingScreen() {
  const { colors } = useHydraTheme();
  const insets = useSafeAreaInsets();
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

  const baseGoalMl = calculateBaselineGoalMl(weightKg);
  const cutoffMins = computeCutoffMinutes(bedtime, 120);
  const previewWindows = computePacingWindows(
    { wakeTime, bedtime, cutoffMinutesBeforeBed: 120 },
    baseGoalMl
  );

  const handleRequestPerms = async () => {
    const res = await requestPermissions();
    setNotifGranted(res.notifications);
    setHealthGranted(res.health);
  };

  const handleFinish = async () => {
    await completeOnboarding({
      unit,
      weightKg,
      wakeTime,
      bedtime,
      primaryContainerMl,
    });
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.canvas }}>
      <View
        style={{
          flex: 1,
          paddingHorizontal: 22,
          paddingTop: 14,
          paddingBottom: Math.max(20, insets.bottom + 12),
        }}
      >
        {/* Header & 4-step progress dots */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 11,
                backgroundColor: colors.primarySoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Droplets size={18} color={colors.primary} strokeWidth={2.4} />
            </View>
            <Text style={{ fontFamily: FONT_FAMILY.extrabold, fontSize: 17, color: colors.ink, letterSpacing: -0.4 }}>
              HydraPace
            </Text>
          </View>
          <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 12, color: colors.inkTertiary, ...TABULAR_NUMS }}>
            Step {step + 1} of 4 · No account
          </Text>
        </View>

        <View style={{ flexDirection: 'row', gap: 6, marginTop: 16, marginBottom: 22 }}>
          {[0, 1, 2, 3].map((idx) => (
            <View
              key={idx}
              style={{
                flex: 1,
                height: 5,
                borderRadius: 999,
                backgroundColor: idx <= step ? colors.primary : colors.border,
              }}
            />
          ))}
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 18, paddingBottom: 20 }}>
          {step === 0 && (
            <>
              <View style={{ gap: 6 }}>
                <Text style={{ fontFamily: FONT_FAMILY.extrabold, fontSize: 27, color: colors.ink, letterSpacing: -0.7, lineHeight: 33 }}>
                  Hydrate steadily, never chug at 9 PM.
                </Text>
                <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 14, color: colors.inkSecondary, lineHeight: 20 }}>
                  Everything stays local on your device with zero login and zero ads. Set your unit and weight to compute your daily target.
                </Text>
              </View>

              <View
                style={{
                  backgroundColor: colors.surface,
                  borderRadius: 22,
                  padding: 18,
                  borderWidth: 1,
                  borderColor: colors.border,
                  gap: 14,
                }}
              >
                <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 13, color: colors.ink }}>
                  Unit preference
                </Text>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  {(['ml', 'oz'] as const).map((opt) => {
                    const active = unit === opt;
                    return (
                      <Pressable
                        key={opt}
                        accessibilityRole="button"
                        onPress={() => setUnit(opt)}
                        style={{
                          flex: 1,
                          minHeight: 48,
                          borderRadius: 14,
                          backgroundColor: active ? colors.primary : colors.surfaceMuted,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: FONT_FAMILY.bold,
                            fontSize: 14,
                            color: active ? colors.primaryContrast : colors.ink,
                          }}
                        >
                          {opt === 'ml' ? 'Metric (ml / kg)' : 'US (oz / lb)'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                  <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 13, color: colors.ink }}>
                    Body weight
                  </Text>
                  <Text style={{ fontFamily: FONT_FAMILY.extrabold, fontSize: 22, color: colors.primary, ...TABULAR_NUMS }}>
                    {unit === 'oz' ? `${kgToLb(weightKg)} lb` : `${weightKg} kg`}
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Decrease weight"
                    onPress={() => setWeightKg((w) => Math.max(40, w - 5))}
                    style={{
                      flex: 1,
                      minHeight: 46,
                      borderRadius: 14,
                      backgroundColor: colors.surfaceMuted,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 18, color: colors.ink }}>−</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Increase weight"
                    onPress={() => setWeightKg((w) => Math.min(160, w + 5))}
                    style={{
                      flex: 1,
                      minHeight: 46,
                      borderRadius: 14,
                      backgroundColor: colors.surfaceMuted,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 18, color: colors.ink }}>+</Text>
                  </Pressable>
                </View>

                <View
                  style={{
                    backgroundColor: colors.primarySoft,
                    borderRadius: 16,
                    padding: 14,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 13, color: colors.primary }}>
                    Daily baseline target
                  </Text>
                  <Text style={{ fontFamily: FONT_FAMILY.extrabold, fontSize: 18, color: colors.primary, ...TABULAR_NUMS }}>
                    {formatVolume(baseGoalMl, unit)}
                  </Text>
                </View>
              </View>
            </>
          )}

          {step === 1 && (
            <>
              <View style={{ gap: 6 }}>
                <Text style={{ fontFamily: FONT_FAMILY.extrabold, fontSize: 27, color: colors.ink, letterSpacing: -0.7 }}>
                  Protect your sleep with a cutoff.
                </Text>
                <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 14, color: colors.inkSecondary, lineHeight: 20 }}>
                  We split your daily goal across Morning (40%), Afternoon (40%), and Evening (20%) — and silence reminders 2 hours before bed.
                </Text>
              </View>

              <View
                style={{
                  backgroundColor: colors.surface,
                  borderRadius: 22,
                  padding: 18,
                  borderWidth: 1,
                  borderColor: colors.border,
                  gap: 14,
                }}
              >
                <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 13, color: colors.ink }}>
                  Wake time
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {WAKE_OPTIONS.map((t) => {
                    const active = wakeTime === t;
                    return (
                      <Pressable
                        key={t}
                        onPress={() => setWakeTime(t)}
                        style={{
                          paddingHorizontal: 13,
                          minHeight: 42,
                          borderRadius: 12,
                          backgroundColor: active ? colors.primary : colors.surfaceMuted,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: FONT_FAMILY.semibold,
                            fontSize: 13,
                            color: active ? colors.primaryContrast : colors.ink,
                            ...TABULAR_NUMS,
                          }}
                        >
                          {formatClockTime(parseTimeToMinutes(t))}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 13, color: colors.ink, marginTop: 4 }}>
                  Bedtime
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {BED_OPTIONS.map((t) => {
                    const active = bedtime === t;
                    return (
                      <Pressable
                        key={t}
                        onPress={() => setBedtime(t)}
                        style={{
                          paddingHorizontal: 13,
                          minHeight: 42,
                          borderRadius: 12,
                          backgroundColor: active ? colors.primary : colors.surfaceMuted,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: FONT_FAMILY.semibold,
                            fontSize: 13,
                            color: active ? colors.primaryContrast : colors.ink,
                            ...TABULAR_NUMS,
                          }}
                        >
                          {formatClockTime(parseTimeToMinutes(t))}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View
                  style={{
                    backgroundColor: colors.surfaceMuted,
                    borderRadius: 16,
                    padding: 13,
                    gap: 10,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Moon size={14} color={colors.accentTeal} />
                    <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12.5, color: colors.accentTeal, ...TABULAR_NUMS }}>
                      Soft hydration cutoff: {formatClockTime(cutoffMins)}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {previewWindows.map((win) => (
                      <View
                        key={win.name}
                        style={{
                          flex: win.share === 0.2 ? 0.8 : 1,
                          backgroundColor: colors.surface,
                          borderRadius: 10,
                          padding: 8,
                        }}
                      >
                        <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 11, color: colors.inkSecondary }}>
                          {win.label}
                        </Text>
                        <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 13, color: colors.ink, ...TABULAR_NUMS }}>
                          {formatVolumeCompact(win.targetMl, unit)}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            </>
          )}

          {step === 2 && (
            <>
              <View style={{ gap: 6 }}>
                <Text style={{ fontFamily: FONT_FAMILY.extrabold, fontSize: 27, color: colors.ink, letterSpacing: -0.7 }}>
                  Pick your go-to bottle.
                </Text>
                <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 14, color: colors.inkSecondary, lineHeight: 20 }}>
                  This exact size powers your 1-tap Home CTA, lock-screen notifications, and Home Widget action.
                </Text>
              </View>

              <View style={{ gap: 10 }}>
                {CONTAINER_OPTIONS.map((opt) => {
                  const active = primaryContainerMl === opt.volumeMl;
                  const bottlesPerDay = Math.max(1, Math.round((baseGoalMl / opt.volumeMl) * 10) / 10);
                  return (
                    <Pressable
                      key={opt.volumeMl}
                      accessibilityRole="button"
                      onPress={() => setPrimaryContainerMl(opt.volumeMl)}
                      style={{
                        backgroundColor: active ? colors.primarySoft : colors.surface,
                        borderRadius: 18,
                        padding: 16,
                        borderWidth: 1.5,
                        borderColor: active ? colors.primary : colors.border,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <View>
                        <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 16, color: colors.ink }}>
                          {opt.label}
                        </Text>
                        <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 12, color: colors.inkSecondary, marginTop: 2, ...TABULAR_NUMS }}>
                          ~{bottlesPerDay} fills to hit {formatVolumeCompact(baseGoalMl, unit)}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <Text style={{ fontFamily: FONT_FAMILY.extrabold, fontSize: 17, color: colors.primary, ...TABULAR_NUMS }}>
                          {formatVolume(opt.volumeMl, unit)}
                        </Text>
                        {active && (
                          <View
                            style={{
                              width: 24,
                              height: 24,
                              borderRadius: 12,
                              backgroundColor: colors.primary,
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Check size={14} color={colors.primaryContrast} strokeWidth={3} />
                          </View>
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          {step === 3 && (
            <>
              <View style={{ gap: 6 }}>
                <Text style={{ fontFamily: FONT_FAMILY.extrabold, fontSize: 27, color: colors.ink, letterSpacing: -0.7 }}>
                  Reliable nudges & health sync.
                </Text>
                <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 14, color: colors.inkSecondary, lineHeight: 20 }}>
                  Interactive lock-screen notifications let you log without opening the app — and automatically back off if ignored twice.
                </Text>
              </View>

              <View
                style={{
                  backgroundColor: colors.surface,
                  borderRadius: 20,
                  padding: 16,
                  borderWidth: 1,
                  borderColor: colors.border,
                  gap: 12,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Bell size={18} color={colors.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 13.5, color: colors.ink }}>
                      Interactive Notifications
                    </Text>
                    <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 12, color: colors.inkSecondary }}>
                      One-tap +{formatVolumeCompact(primaryContainerMl, unit)} & Snooze 30m actions
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <HeartPulse size={18} color={colors.accentTeal} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 13.5, color: colors.ink }}>
                      HealthKit & Health Connect
                    </Text>
                    <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 12, color: colors.inkSecondary }}>
                      Two-way sync with duplicate protection
                    </Text>
                  </View>
                </View>

                <Pressable
                  accessibilityRole="button"
                  onPress={handleRequestPerms}
                  style={{
                    minHeight: 44,
                    borderRadius: 13,
                    backgroundColor: notifGranted && healthGranted ? colors.accentTealSoft : colors.primarySoft,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: FONT_FAMILY.bold,
                      fontSize: 13,
                      color: notifGranted && healthGranted ? colors.accentTeal : colors.primary,
                    }}
                  >
                    {notifGranted && healthGranted ? 'Permissions Ready' : 'Enable Notifications & Health Sync'}
                  </Text>
                </Pressable>
              </View>

              <AndroidBatteryCard
                diagnostics={alarmDiagnostics}
                onFixExactAlarm={fixExactAlarmSetting}
                onFixBattery={fixBatteryOptimization}
              />
            </>
          )}
        </ScrollView>

        {/* Bottom nav buttons */}
        <View style={{ flexDirection: 'row', gap: 10, paddingTop: 10 }}>
          {step > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous step"
              onPress={() => setStep((s) => Math.max(0, s - 1))}
              style={{
                width: 52,
                minHeight: 54,
                borderRadius: 16,
                backgroundColor: colors.surfaceMuted,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ArrowLeft size={20} color={colors.ink} />
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={step === 3 ? 'Start Hydrating' : 'Continue'}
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
              backgroundColor: pressed ? colors.primaryPressed : colors.primary,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            })}
          >
            <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 15.5, color: colors.primaryContrast }}>
              {step === 3 ? 'Start Hydrating' : 'Continue'}
            </Text>
            <ArrowRight size={18} color={colors.primaryContrast} strokeWidth={2.5} />
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
