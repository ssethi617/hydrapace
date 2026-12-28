import {
  Bell,
  CloudSun,
  HeartPulse,
  Moon,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Sun,
  Volume2,
} from 'lucide-react-native';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AndroidBatteryCard, WidgetPreviewCard } from '@/components';
import {
  calculateDynamicGoal,
  computeCutoffMinutes,
  formatClockTime,
  formatIsoClockTime,
  formatVolume,
  formatVolumeCompact,
  formatWeight,
  parseTimeToMinutes,
  type ThemeMode,
} from '@/domain';
import { useHydraStore } from '@/store/useHydraStore';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';

const CONTAINER_SIZES = [250, 500, 750, 1000] as const;
const THEME_OPTIONS: Array<{ value: ThemeMode; label: string }> = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export default function SettingsScreen() {
  const { colors } = useHydraTheme();
  const profile = useHydraStore((s) => s.profile);
  const backoffState = useHydraStore((s) => s.backoffState);
  const weather = useHydraStore((s) => s.weather);
  const workoutMinutesToday = useHydraStore((s) => s.workoutMinutesToday);
  const lastNextPlan = useHydraStore((s) => s.lastNextPlan);
  const lastSyncSummary = useHydraStore((s) => s.lastSyncSummary);
  const alarmDiagnostics = useHydraStore((s) => s.alarmDiagnostics);
  const widgetSnapshot = useHydraStore((s) => s.widgetSnapshot);
  const statusBanner = useHydraStore((s) => s.statusBanner);
  const isBusy = useHydraStore((s) => s.isBusy);
  const ambientSoundEnabled = useHydraStore((s) => s.ambientSoundEnabled);
  const soundEffectsEnabled = useHydraStore((s) => s.soundEffectsEnabled);

  const updateProfile = useHydraStore((s) => s.updateProfile);
  const setThemeMode = useHydraStore((s) => s.setThemeMode);
  const toggleAmbientSound = useHydraStore((s) => s.toggleAmbientSound);
  const toggleSoundEffects = useHydraStore((s) => s.toggleSoundEffects);
  const logDrink = useHydraStore((s) => s.logDrink);
  const togglePro = useHydraStore((s) => s.togglePro);
  const syncHealthNow = useHydraStore((s) => s.syncHealthNow);
  const refreshWeather = useHydraStore((s) => s.refreshWeather);
  const simulateNotificationAction = useHydraStore((s) => s.simulateNotificationAction);
  const fixExactAlarmSetting = useHydraStore((s) => s.fixExactAlarmSetting);
  const fixBatteryOptimization = useHydraStore((s) => s.fixBatteryOptimization);
  const resetAllData = useHydraStore((s) => s.resetAllData);

  const goal = calculateDynamicGoal({
    weightKg: profile.weightKg,
    isPro: profile.isPro,
    dailyHighCelsius: weather?.highCelsius ?? null,
    workoutMinutes: workoutMinutesToday,
  });
  const cutoffLabel = formatClockTime(
    computeCutoffMinutes(profile.bedtime, profile.cutoffMinutesBeforeBed)
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingTop: 10,
          paddingBottom: 112,
          gap: 15,
        }}
      >
        <View>
          <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 12.5, color: colors.inkSecondary }}>
            Local-first · Zero ads · No account
          </Text>
          <Text style={{ fontFamily: FONT_FAMILY.extrabold, fontSize: 25, color: colors.ink, letterSpacing: -0.6 }}>
            Settings
          </Text>
        </View>

        {statusBanner && (
          <View
            style={{
              backgroundColor: colors.primarySoft,
              borderRadius: 14,
              paddingHorizontal: 13,
              paddingVertical: 10,
            }}
          >
            <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 12, color: colors.primary }}>
              {statusBanner}
            </Text>
          </View>
        )}

        {/* Appearance */}
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 22,
            padding: 16,
            borderWidth: 1,
            borderColor: colors.border,
            gap: 11,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <Sun size={16} color={colors.primary} />
            <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14, color: colors.ink }}>
              Appearance
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {THEME_OPTIONS.map((opt) => {
              const active = profile.themeMode === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  accessibilityRole="button"
                  accessibilityLabel={`Switch theme to ${opt.label}`}
                  onPress={() => {
                    setThemeMode(opt.value).catch(() => {});
                  }}
                  style={{
                    flex: 1,
                    minHeight: 42,
                    borderRadius: 12,
                    backgroundColor: active ? colors.primary : colors.surfaceMuted,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: FONT_FAMILY.bold,
                      fontSize: 13,
                      color: active ? colors.primaryContrast : colors.inkSecondary,
                    }}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Profile & Schedule */}
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 22,
            padding: 16,
            borderWidth: 1,
            borderColor: colors.border,
            gap: 13,
          }}
        >
          <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14, color: colors.ink }}>
            Profile & Primary Bottle
          </Text>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 13, color: colors.inkSecondary }}>
              Units
            </Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {(['ml', 'oz'] as const).map((u) => {
                const active = profile.unit === u;
                return (
                  <Pressable
                    key={u}
                    onPress={() => {
                      updateProfile({ unit: u }).catch(() => {});
                    }}
                    style={{
                      minHeight: 38,
                      paddingHorizontal: 14,
                      borderRadius: 10,
                      backgroundColor: active ? colors.primarySoft : colors.surfaceMuted,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12.5, color: active ? colors.primary : colors.inkSecondary }}>
                      {u.toUpperCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 13, color: colors.inkSecondary }}>
              Weight ({formatWeight(profile.weightKg, profile.unit)})
            </Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Pressable
                onPress={() => {
                  updateProfile({ weightKg: Math.max(40, profile.weightKg - 5) }).catch(() => {});
                }}
                style={{ width: 40, height: 38, borderRadius: 10, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 16, color: colors.ink }}>−</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  updateProfile({ weightKg: Math.min(160, profile.weightKg + 5) }).catch(() => {});
                }}
                style={{ width: 40, height: 38, borderRadius: 10, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 16, color: colors.ink }}>+</Text>
              </Pressable>
            </View>
          </View>

          <View style={{ gap: 6 }}>
            <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 13, color: colors.inkSecondary }}>
              Primary Container (Notification & Widget 1-tap size)
            </Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {CONTAINER_SIZES.map((sz) => {
                const active = profile.primaryContainerMl === sz;
                return (
                  <Pressable
                    key={sz}
                    onPress={() => {
                      updateProfile({ primaryContainerMl: sz }).catch(() => {});
                    }}
                    style={{
                      flex: 1,
                      minHeight: 40,
                      borderRadius: 11,
                      backgroundColor: active ? colors.primarySoft : colors.surfaceMuted,
                      borderWidth: 1,
                      borderColor: active ? colors.primary : 'transparent',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: active ? colors.primary : colors.inkSecondary, ...TABULAR_NUMS }}>
                      {formatVolumeCompact(sz, profile.unit)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: colors.surfaceMuted,
              padding: 12,
              borderRadius: 12,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Moon size={14} color={colors.accentTeal} />
              <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 12, color: colors.inkSecondary, ...TABULAR_NUMS }}>
                {formatClockTime(parseTimeToMinutes(profile.wakeTime))} → Cutoff {cutoffLabel}
              </Text>
            </View>
            <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: colors.primary, ...TABULAR_NUMS }}>
              {formatVolume(goal.baseMl, profile.unit)}
            </Text>
          </View>
        </View>

        {/* Interactive Notification & Adaptive Backoff Simulator */}
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 22,
            padding: 16,
            borderWidth: 1,
            borderColor: colors.border,
            gap: 11,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <Bell size={16} color={colors.primary} />
              <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14, color: colors.ink }}>
                Smart Notification Simulator
              </Text>
            </View>
            <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 11, color: colors.inkTertiary, ...TABULAR_NUMS }}>
              Ignores: {backoffState.consecutiveIgnores}/2 · {backoffState.intervalMultiplier}×
            </Text>
          </View>

          <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 12, color: colors.inkSecondary, lineHeight: 17 }}>
            {lastNextPlan?.scheduledAt
              ? `Next exact alarm: ${formatIsoClockTime(lastNextPlan.scheduledAt)} (${lastNextPlan.reason.replaceAll('_', ' ')}).`
              : `No active alarm (${lastNextPlan?.reason.replaceAll('_', ' ') ?? 'calculating'}).`}
            {backoffState.pausedUntilWindow ? ` Paused until ${backoffState.pausedUntilWindow}.` : ''}
          </Text>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Simulate lock-screen log primary bottle"
              onPress={() => {
                simulateNotificationAction('log').catch(() => {});
              }}
              style={{
                flex: 1.2,
                minHeight: 44,
                borderRadius: 12,
                backgroundColor: colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: colors.primaryContrast, ...TABULAR_NUMS }}>
                +{formatVolumeCompact(profile.primaryContainerMl, profile.unit)} Log
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Simulate snooze 30 minutes"
              onPress={() => {
                simulateNotificationAction('snooze').catch(() => {});
              }}
              style={{
                flex: 1,
                minHeight: 44,
                borderRadius: 12,
                backgroundColor: colors.surfaceMuted,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: colors.ink }}>
                Snooze 30m
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Simulate ignored notification"
              onPress={() => {
                simulateNotificationAction('ignore').catch(() => {});
              }}
              style={{
                flex: 0.9,
                minHeight: 44,
                borderRadius: 12,
                backgroundColor: colors.warningSoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: colors.warning }}>
                Ignore
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Pro Dynamic Goals & Two-Way Health Sync */}
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 22,
            padding: 16,
            borderWidth: 1,
            borderColor: colors.border,
            gap: 12,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}>
              <Sparkles size={16} color={colors.accentTeal} />
              <View>
                <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14, color: colors.ink }}>
                  Dynamic Goals (Pro)
                </Text>
                <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11.5, color: colors.inkSecondary }}>
                  Weather & workout scaling · core logging stays free
                </Text>
              </View>
            </View>
            <Switch
              accessibilityLabel="Toggle Pro dynamic goals"
              value={profile.isPro}
              onValueChange={(val) => {
                togglePro(val).catch(() => {});
              }}
              trackColor={{ false: colors.border, true: colors.accentTeal }}
            />
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                refreshWeather().catch(() => {});
              }}
              style={{
                flex: 1,
                minHeight: 44,
                borderRadius: 12,
                backgroundColor: colors.surfaceMuted,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <CloudSun size={15} color={colors.warning} />
              <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: colors.ink, ...TABULAR_NUMS }}>
                {weather ? `${weather.highCelsius}°C` : 'Fetch Weather'}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={isBusy}
              onPress={() => {
                syncHealthNow().catch(() => {});
              }}
              style={{
                flex: 1.2,
                minHeight: 44,
                borderRadius: 12,
                backgroundColor: colors.accentTealSoft,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <RefreshCw size={14} color={colors.accentTeal} />
              <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: colors.accentTeal }}>
                Sync Health Now
              </Text>
            </Pressable>
          </View>

          {lastSyncSummary && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: colors.surfaceMuted, padding: 11, borderRadius: 12 }}>
              <HeartPulse size={15} color={colors.accentTeal} />
              <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11.5, color: colors.inkSecondary, flex: 1, ...TABULAR_NUMS }}>
                Last sync: +{lastSyncSummary.importedCount} in · {lastSyncSummary.uploadedCount} out · {lastSyncSummary.skippedOwnSource + lastSyncSummary.skippedDuplicate} dupes blocked · {lastSyncSummary.workoutMinutesToday}m workout
              </Text>
            </View>
          )}
        </View>

        {/* Sensory Audio */}
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 22,
            padding: 16,
            borderWidth: 1,
            borderColor: colors.border,
            gap: 12,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <Volume2 size={16} color={colors.primary} />
            <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14, color: colors.ink }}>
              Aquarium Audio &amp; Haptics
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 13, color: colors.ink }}>
                Ambient Water Stream
              </Text>
              <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11.5, color: colors.inkSecondary }}>
                Gentle looping rain &amp; stream soundscape
              </Text>
            </View>
            <Switch
              accessibilityLabel="Toggle ambient water stream"
              value={ambientSoundEnabled}
              onValueChange={(val) => {
                toggleAmbientSound(val).catch(() => {});
              }}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 13, color: colors.ink }}>
                Pour, Chime &amp; Slosh SFX
              </Text>
              <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11.5, color: colors.inkSecondary }}>
                Audio cues for pouring, droplet chimes, and tilting past 15°
              </Text>
            </View>
            <Switch
              accessibilityLabel="Toggle aquarium sound effects"
              value={soundEffectsEnabled}
              onValueChange={(val) => {
                toggleSoundEffects(val).catch(() => {});
              }}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>
        </View>

        {/* Live shared widget snapshot preview */}
        <WidgetPreviewCard
          snapshot={widgetSnapshot}
          onQuickLog={() => {
            logDrink({
              rawVolumeMl: profile.primaryContainerMl,
              beverageType: 'water',
              source: 'widget',
            }).catch(() => {});
          }}
        />

        {/* Android battery & exact alarm diagnostic */}
        <AndroidBatteryCard
          diagnostics={alarmDiagnostics}
          onFixExactAlarm={fixExactAlarmSetting}
          onFixBattery={fixBatteryOptimization}
        />

        {/* Reset local data */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reset local data and replay onboarding"
          onPress={() => {
            resetAllData().catch(() => {});
          }}
          style={{
            minHeight: 46,
            borderRadius: 14,
            backgroundColor: colors.dangerSoft,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 7,
          }}
        >
          <RotateCcw size={15} color={colors.danger} />
          <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 13, color: colors.danger }}>
            Reset Local Data & Replay Onboarding
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
