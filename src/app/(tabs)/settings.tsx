import { StatusBar } from 'expo-status-bar';
import {
  Accessibility,
  Bell,
  Check,
  CloudSun,
  Download,
  HeartPulse,
  MapPin,
  Moon,
  Palette,
  PlusSquare,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
  Volume2,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AndroidBatteryCard, WidgetPreviewCard } from '@/components';
import {
  calculateDynamicGoal,
  computeCutoffMinutes,
  formatClockTime,
  formatVolume,
  formatVolumeCompact,
  formatWeight,
  parseTimeToMinutes,
  toLocalDateKey,
  type SoundPack,
  type TankTheme,
} from '@/domain';
import { parseAndValidateHydraBackup, serializeHydraBackup } from '@/domain/backup';
import { exportHydraBackupFile, pickHydraBackupFile } from '@/native/backup';
import { useHydraStore } from '@/store/useHydraStore';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme, useReducedMotion } from '@/theme';

const CONTAINER_SIZES = [250, 500, 750, 1000] as const;

const TANK_THEME_OPTIONS: ReadonlyArray<{ value: TankTheme; label: string; hint: string }> = [
  { value: 'reef', label: 'Bioluminescent Reef', hint: 'Glowing fish' },
  { value: 'glacier', label: 'Glacier Glass', hint: 'Ice cubes' },
  { value: 'zen', label: 'Pure Zen', hint: 'Water & ripples' },
];

const SOUND_PACK_OPTIONS: ReadonlyArray<{ value: SoundPack; label: string }> = [
  { value: 'crystal_stream', label: 'Crystal Stream' },
  { value: 'glacier_ice', label: 'Glacier Ice' },
  { value: 'raindrop', label: 'Raindrop' },
  { value: 'quiet', label: 'Quiet' },
];

function PermissionStatusRow({
  icon,
  title,
  caption,
  granted,
  actionLabel,
  onPress,
}: {
  icon: React.ReactNode;
  title: string;
  caption: string;
  granted: boolean;
  actionLabel: 'Grant' | 'Enable';
  onPress: () => void;
}) {
  const { colors } = useHydraTheme();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        paddingVertical: 4,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
        <View
          style={{
            width: 34,
            height: 34,
            borderRadius: 11,
            backgroundColor: colors.surfaceMuted,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {icon}
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <Text
            maxFontSizeMultiplier={1.3}
            style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 12.5, color: colors.ink }}
          >
            {title}
          </Text>
          <Text
            maxFontSizeMultiplier={1.3}
            style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11.5, color: colors.inkSecondary }}
          >
            {caption}
          </Text>
        </View>
      </View>

      {granted ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            backgroundColor: colors.accentTealSoft,
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: 'rgba(45, 212, 191, 0.35)',
          }}
        >
          <Check size={12} color={colors.accentTeal} strokeWidth={2.8} />
          <Text
            maxFontSizeMultiplier={1.25}
            style={{ fontFamily: FONT_FAMILY.bold, fontSize: 11, color: colors.accentTeal }}
          >
            Granted
          </Text>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${actionLabel} ${title}`}
          onPress={onPress}
          style={({ pressed }) => ({
            backgroundColor: pressed ? 'rgba(34, 211, 238, 0.28)' : colors.primarySoft,
            paddingHorizontal: 12,
            paddingVertical: 7,
            borderRadius: 10,
            minHeight: 34,
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: 'rgba(34, 211, 238, 0.32)',
          })}
        >
          <Text
            maxFontSizeMultiplier={1.25}
            style={{ fontFamily: FONT_FAMILY.bold, fontSize: 11.5, color: colors.primary }}
          >
            {actionLabel}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

export default function SettingsScreen() {
  const { colors } = useHydraTheme();
  const profile = useHydraStore((s) => s.profile);
  const presets = useHydraStore((s) => s.presets);
  const logs = useHydraStore((s) => s.logs);
  const backoffState = useHydraStore((s) => s.backoffState);
  const snoozeUntil = useHydraStore((s) => s.snoozeUntil);
  const weather = useHydraStore((s) => s.weather);
  const workoutMinutesToday = useHydraStore((s) => s.workoutMinutesToday);
  const lastNextPlan = useHydraStore((s) => s.lastNextPlan);
  const lastSyncSummary = useHydraStore((s) => s.lastSyncSummary);
  const alarmDiagnostics = useHydraStore((s) => s.alarmDiagnostics);
  const locationGranted = useHydraStore((s) => s.locationGranted);
  const healthGranted = useHydraStore((s) => s.healthGranted);
  const widgetSnapshot = useHydraStore((s) => s.widgetSnapshot);
  const statusBanner = useHydraStore((s) => s.statusBanner);
  const isBusy = useHydraStore((s) => s.isBusy);
  const ambientSoundEnabled = useHydraStore((s) => s.ambientSoundEnabled);
  const soundEffectsEnabled = useHydraStore((s) => s.soundEffectsEnabled);

  const updateProfile = useHydraStore((s) => s.updateProfile);
  const setTankTheme = useHydraStore((s) => s.setTankTheme);
  const setSoundPack = useHydraStore((s) => s.setSoundPack);
  const setReducedMotion = useHydraStore((s) => s.setReducedMotion);
  const toggleAmbientSound = useHydraStore((s) => s.toggleAmbientSound);
  const toggleSoundEffects = useHydraStore((s) => s.toggleSoundEffects);
  const logDrink = useHydraStore((s) => s.logDrink);
  const togglePro = useHydraStore((s) => s.togglePro);
  const syncHealthNow = useHydraStore((s) => s.syncHealthNow);
  const refreshWeather = useHydraStore((s) => s.refreshWeather);
  const requestNotificationPermission = useHydraStore((s) => s.requestNotificationPermission);
  const grantExactAlarmPermission = useHydraStore((s) => s.grantExactAlarmPermission);
  const grantBatteryPermission = useHydraStore((s) => s.grantBatteryPermission);
  const requestLocationPermission = useHydraStore((s) => s.requestLocationPermission);
  const requestHealthPermission = useHydraStore((s) => s.requestHealthPermission);
  const requestPinWidget = useHydraStore((s) => s.requestPinWidget);
  const restoreFromBackupPayload = useHydraStore((s) => s.restoreFromBackupPayload);
  const resetAllData = useHydraStore((s) => s.resetAllData);

  const { osReducedMotion } = useReducedMotion(profile.reducedMotion);

  const [backupMessage, setBackupMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const [widgetMessage, setWidgetMessage] = useState<string | null>(null);

  const goal = calculateDynamicGoal({
    weightKg: profile.weightKg,
    isPro: profile.isPro,
    dailyHighCelsius: weather?.highCelsius ?? null,
    workoutMinutes: workoutMinutesToday,
  });
  const cutoffLabel = formatClockTime(
    computeCutoffMinutes(profile.bedtime, profile.cutoffMinutesBeforeBed)
  );
  const isQuietPack = profile.soundPack === 'quiet';
  const notificationsGranted = Boolean(alarmDiagnostics?.notificationsAllowed);

  const handleExportBackup = async () => {
    if (backupBusy) return;
    setBackupBusy(true);
    setBackupMessage(null);
    try {
      const jsonContent = serializeHydraBackup({
        profile,
        presets,
        drinkLogs: logs,
        reminderState: {
          ...backoffState,
          snoozeUntil,
          lastScheduledAt: lastNextPlan?.scheduledAt ?? null,
          lastReason: lastNextPlan?.reason ?? null,
        },
      });
      const filename = `hydrapace-backup-${toLocalDateKey(new Date())}.json`;
      const result = await exportHydraBackupFile(jsonContent, filename);
      if (result.ok) {
        setBackupMessage({ kind: 'ok', text: `Backup exported (${logs.length} logs).` });
      } else if (!result.cancelled) {
        setBackupMessage({
          kind: 'error',
          text: result.error ?? 'Could not export backup file.',
        });
      }
    } catch (err) {
      setBackupMessage({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Could not export backup file.',
      });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleRestoreBackup = async () => {
    if (backupBusy) return;
    setBackupBusy(true);
    setBackupMessage(null);
    try {
      const picked = await pickHydraBackupFile();
      if (!picked.ok) {
        if (!picked.cancelled) {
          setBackupMessage({
            kind: 'error',
            text: picked.error ?? 'Could not open backup file.',
          });
        }
        return;
      }
      const parsed = parseAndValidateHydraBackup(picked.content);
      if (!parsed.ok) {
        setBackupMessage({ kind: 'error', text: parsed.error });
        return;
      }
      await restoreFromBackupPayload(parsed.payload);
      setBackupMessage({
        kind: 'ok',
        text: `Restored ${parsed.payload.drinkLogs.length} logs${picked.name ? ` from ${picked.name}` : ''}.`,
      });
    } catch (err) {
      setBackupMessage({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Could not restore backup.',
      });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleAddWidget = async () => {
    setWidgetMessage(null);
    try {
      const ok = await requestPinWidget();
      setWidgetMessage(
        ok
          ? 'Widget prompt sent to your home screen.'
          : 'Long-press your home screen → Widgets → HydraPace to add it.'
      );
    } catch {
      setWidgetMessage('Long-press your home screen → Widgets → HydraPace to add it.');
    }
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.canvas }}>
      <StatusBar style="light" />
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
          <Text
            maxFontSizeMultiplier={1.3}
            style={{ fontFamily: FONT_FAMILY.medium, fontSize: 12.5, color: colors.inkSecondary }}
          >
            Local-first · Zero ads · No account
          </Text>
          <Text
            maxFontSizeMultiplier={1.3}
            style={{ fontFamily: FONT_FAMILY.extrabold, fontSize: 25, color: colors.ink, letterSpacing: -0.6 }}
          >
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
              borderWidth: 1,
              borderColor: 'rgba(34, 211, 238, 0.25)',
            }}
          >
            <Text
              maxFontSizeMultiplier={1.3}
              style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 12, color: colors.primary }}
            >
              {statusBanner}
            </Text>
          </View>
        )}

        {/* Profile & Primary Bottle */}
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
          <Text
            maxFontSizeMultiplier={1.3}
            style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14, color: colors.ink }}
          >
            Profile &amp; Primary Bottle
          </Text>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 13, color: colors.inkSecondary }}
            >
              Units
            </Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {(['ml', 'oz'] as const).map((u) => {
                const active = profile.unit === u;
                return (
                  <Pressable
                    key={u}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      updateProfile({ unit: u }).catch(() => {});
                    }}
                    style={{
                      minHeight: 38,
                      paddingHorizontal: 14,
                      borderRadius: 10,
                      backgroundColor: active ? colors.primarySoft : colors.surfaceMuted,
                      borderWidth: 1,
                      borderColor: active ? colors.primary : 'transparent',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text
                      maxFontSizeMultiplier={1.25}
                      style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12.5, color: active ? colors.primary : colors.inkSecondary }}
                    >
                      {u.toUpperCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 13, color: colors.inkSecondary }}
            >
              Weight ({formatWeight(profile.weightKg, profile.unit)})
            </Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Decrease weight"
                onPress={() => {
                  updateProfile({ weightKg: Math.max(40, profile.weightKg - 5) }).catch(() => {});
                }}
                style={{ width: 40, height: 38, borderRadius: 10, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 16, color: colors.ink }}>−</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Increase weight"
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
            <Text
              maxFontSizeMultiplier={1.3}
              style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 13, color: colors.inkSecondary }}
            >
              Primary Container (Notification &amp; Widget 1-tap size)
            </Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {CONTAINER_SIZES.map((sz) => {
                const active = profile.primaryContainerMl === sz;
                return (
                  <Pressable
                    key={sz}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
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
                    <Text
                      maxFontSizeMultiplier={1.25}
                      style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: active ? colors.primary : colors.inkSecondary, ...TABULAR_NUMS }}
                    >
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
              <Text
                maxFontSizeMultiplier={1.3}
                style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 12, color: colors.inkSecondary, ...TABULAR_NUMS }}
              >
                {formatClockTime(parseTimeToMinutes(profile.wakeTime))} → Cutoff {cutoffLabel}
              </Text>
            </View>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: colors.primary, ...TABULAR_NUMS }}
            >
              {formatVolume(goal.baseMl, profile.unit)}
            </Text>
          </View>
        </View>

        {/* Tank Theme Selector */}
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
            <Palette size={16} color={colors.primary} />
            <Text
              maxFontSizeMultiplier={1.3}
              style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14, color: colors.ink }}
            >
              Tank Theme
            </Text>
          </View>

          <View style={{ gap: 8 }}>
            {TANK_THEME_OPTIONS.map((opt) => {
              const active = profile.tankTheme === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    setTankTheme(opt.value).catch(() => {});
                  }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    minHeight: 46,
                    paddingHorizontal: 13,
                    paddingVertical: 9,
                    borderRadius: 13,
                    backgroundColor: active ? colors.primarySoft : colors.surfaceMuted,
                    borderWidth: 1,
                    borderColor: active ? colors.primary : 'transparent',
                  }}
                >
                  <View>
                    <Text
                      maxFontSizeMultiplier={1.3}
                      style={{
                        fontFamily: FONT_FAMILY.bold,
                        fontSize: 13,
                        color: active ? colors.primary : colors.ink,
                      }}
                    >
                      {opt.label}
                    </Text>
                    <Text
                      maxFontSizeMultiplier={1.3}
                      style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11.5, color: colors.inkSecondary }}
                    >
                      {opt.hint}
                    </Text>
                  </View>
                  {active && <Check size={16} color={colors.primary} strokeWidth={2.8} />}
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Sound Pack & Sensory Audio */}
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
            <Text
              maxFontSizeMultiplier={1.3}
              style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14, color: colors.ink }}
            >
              Sound Pack &amp; Audio
            </Text>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
            {SOUND_PACK_OPTIONS.map((pack) => {
              const active = profile.soundPack === pack.value;
              return (
                <Pressable
                  key={pack.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    setSoundPack(pack.value).catch(() => {});
                  }}
                  style={{
                    width: '48.6%',
                    minHeight: 42,
                    borderRadius: 12,
                    paddingHorizontal: 10,
                    backgroundColor: active ? colors.primarySoft : colors.surfaceMuted,
                    borderWidth: 1,
                    borderColor: active ? colors.primary : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    maxFontSizeMultiplier={1.25}
                    numberOfLines={1}
                    style={{
                      fontFamily: FONT_FAMILY.bold,
                      fontSize: 12.5,
                      color: active ? colors.primary : colors.inkSecondary,
                    }}
                  >
                    {pack.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', opacity: isQuietPack ? 0.55 : 1 }}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text
                maxFontSizeMultiplier={1.3}
                style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 13, color: colors.ink }}
              >
                Ambient Water Stream
              </Text>
              <Text
                maxFontSizeMultiplier={1.3}
                style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11.5, color: colors.inkSecondary }}
              >
                {isQuietPack ? 'Muted while Quiet sound pack is active' : 'Gentle looping rain & stream soundscape'}
              </Text>
            </View>
            <Switch
              accessibilityLabel="Toggle ambient water stream"
              disabled={isQuietPack}
              value={ambientSoundEnabled}
              onValueChange={(val) => {
                toggleAmbientSound(val).catch(() => {});
              }}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', opacity: isQuietPack ? 0.55 : 1 }}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text
                maxFontSizeMultiplier={1.3}
                style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 13, color: colors.ink }}
              >
                Pour, Chime &amp; Slosh SFX
              </Text>
              <Text
                maxFontSizeMultiplier={1.3}
                style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11.5, color: colors.inkSecondary }}
              >
                Audio cues for pouring, droplet chimes, and tilting past 15°
              </Text>
            </View>
            <Switch
              accessibilityLabel="Toggle aquarium sound effects"
              disabled={isQuietPack}
              value={soundEffectsEnabled}
              onValueChange={(val) => {
                toggleSoundEffects(val).catch(() => {});
              }}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>
        </View>

        {/* Accessibility / Reduced Motion */}
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 22,
            padding: 16,
            borderWidth: 1,
            borderColor: colors.border,
            gap: 10,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 }}>
              <Accessibility size={18} color={colors.accentTeal} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14, color: colors.ink }}
                >
                  Reduced Motion
                </Text>
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11.5, color: colors.inkSecondary }}
                >
                  Calms waves, pauses tilt sloshing, and removes screen bounces
                </Text>
              </View>
            </View>
            <Switch
              accessibilityLabel="Toggle Reduced Motion"
              value={osReducedMotion || profile.reducedMotion}
              disabled={osReducedMotion}
              onValueChange={(val) => {
                setReducedMotion(val).catch(() => {});
              }}
              trackColor={{ false: colors.border, true: colors.accentTeal }}
            />
          </View>

          {osReducedMotion && (
            <Text
              maxFontSizeMultiplier={1.3}
              style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 11.5, color: colors.accentTeal }}
            >
              System Reduce Motion is active on your device.
            </Text>
          )}
        </View>

        {/* Dynamic Goals & Health Sync */}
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
              <View style={{ flex: 1 }}>
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14, color: colors.ink }}
                >
                  Dynamic Goals
                </Text>
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11.5, color: colors.inkSecondary }}
                >
                  Auto-adjust for local weather &amp; workout activity
                </Text>
              </View>
            </View>
            <Switch
              accessibilityLabel="Toggle dynamic goals"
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
              <Text
                maxFontSizeMultiplier={1.25}
                style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: colors.ink, ...TABULAR_NUMS }}
              >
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
              <Text
                maxFontSizeMultiplier={1.25}
                style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: colors.accentTeal }}
              >
                Sync Health Now
              </Text>
            </Pressable>
          </View>

          {lastSyncSummary && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: colors.surfaceMuted, padding: 11, borderRadius: 12 }}>
              <HeartPulse size={15} color={colors.accentTeal} />
              <Text
                maxFontSizeMultiplier={1.3}
                style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11.5, color: colors.inkSecondary, flex: 1, ...TABULAR_NUMS }}
              >
                Health Connect synced · {lastSyncSummary.workoutMinutesToday}m workout today
              </Text>
            </View>
          )}
        </View>

        {/* Android Permissions Section */}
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
            <ShieldCheck size={16} color={colors.primary} />
            <Text
              maxFontSizeMultiplier={1.3}
              style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14, color: colors.ink }}
            >
              Android Permissions
            </Text>
          </View>

          <PermissionStatusRow
            icon={<Bell size={16} color={colors.primary} />}
            title="Notifications"
            caption="Interactive sip reminders and quick snooze controls"
            granted={notificationsGranted}
            actionLabel="Grant"
            onPress={() => {
              requestNotificationPermission().catch(() => {});
            }}
          />
          <PermissionStatusRow
            icon={<MapPin size={16} color="#7DD3FC" />}
            title="Location for Weather"
            caption="Scales your hydration goal on warmer days"
            granted={locationGranted}
            actionLabel="Grant"
            onPress={() => {
              requestLocationPermission().catch(() => {});
            }}
          />
          <PermissionStatusRow
            icon={<HeartPulse size={16} color={colors.accentTeal} />}
            title="Health Connect"
            caption="Syncs water logs and workout duration cleanly"
            granted={healthGranted}
            actionLabel="Grant"
            onPress={() => {
              requestHealthPermission().catch(() => {});
            }}
          />
        </View>

        <AndroidBatteryCard
          diagnostics={alarmDiagnostics}
          onGrantExactAlarm={() => {
            grantExactAlarmPermission().catch(() => {});
          }}
          onGrantBattery={() => {
            grantBatteryPermission().catch(() => {});
          }}
        />

        {/* Home Screen Widget Card */}
        <View style={{ gap: 10 }}>
          <View
            style={{
              backgroundColor: colors.surface,
              borderRadius: 22,
              padding: 16,
              borderWidth: 1,
              borderColor: colors.border,
              gap: 10,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14, color: colors.ink }}
                >
                  Home Screen Widget
                </Text>
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11.5, color: colors.inkSecondary }}
                >
                  Log +{formatVolumeCompact(profile.primaryContainerMl, profile.unit)} with one tap
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add Widget"
                onPress={() => {
                  handleAddWidget().catch(() => {});
                }}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  minHeight: 38,
                  paddingHorizontal: 13,
                  borderRadius: 11,
                  backgroundColor: pressed ? 'rgba(34, 211, 238, 0.28)' : colors.primarySoft,
                  borderWidth: 1,
                  borderColor: 'rgba(34, 211, 238, 0.34)',
                })}
              >
                <PlusSquare size={14} color={colors.primary} />
                <Text
                  maxFontSizeMultiplier={1.25}
                  style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: colors.primary }}
                >
                  Add Widget
                </Text>
              </Pressable>
            </View>
            {widgetMessage && (
              <Text
                maxFontSizeMultiplier={1.3}
                style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11.5, color: colors.inkSecondary }}
              >
                {widgetMessage}
              </Text>
            )}
          </View>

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
        </View>

        {/* Zero-Login Backup & Restore */}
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
          <View style={{ gap: 2 }}>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14, color: colors.ink }}
            >
              Zero-Login Backup &amp; Restore
            </Text>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11.5, color: colors.inkSecondary, lineHeight: 16 }}
            >
              Automatic device backups also sync encrypted via Google Drive Android Auto Backup.
            </Text>
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Export Backup JSON"
              disabled={backupBusy}
              onPress={() => {
                handleExportBackup().catch(() => {});
              }}
              style={({ pressed }) => ({
                flex: 1,
                minHeight: 44,
                borderRadius: 12,
                backgroundColor: pressed ? 'rgba(34, 211, 238, 0.24)' : colors.primarySoft,
                borderWidth: 1,
                borderColor: 'rgba(34, 211, 238, 0.3)',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                opacity: backupBusy ? 0.65 : 1,
              })}
            >
              <Download size={14} color={colors.primary} />
              <Text
                maxFontSizeMultiplier={1.25}
                style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: colors.primary }}
              >
                Export (.json)
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Restore from Backup"
              disabled={backupBusy}
              onPress={() => {
                handleRestoreBackup().catch(() => {});
              }}
              style={({ pressed }) => ({
                flex: 1,
                minHeight: 44,
                borderRadius: 12,
                backgroundColor: pressed ? colors.border : colors.surfaceMuted,
                borderWidth: 1,
                borderColor: colors.border,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                opacity: backupBusy ? 0.65 : 1,
              })}
            >
              <Upload size={14} color={colors.ink} />
              <Text
                maxFontSizeMultiplier={1.25}
                style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: colors.ink }}
              >
                Restore Backup
              </Text>
            </Pressable>
          </View>

          {backupMessage && (
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                fontFamily: FONT_FAMILY.semibold,
                fontSize: 11.5,
                color: backupMessage.kind === 'ok' ? colors.accentTeal : colors.danger,
              }}
            >
              {backupMessage.text}
            </Text>
          )}
        </View>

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
          <Text
            maxFontSizeMultiplier={1.3}
            style={{ fontFamily: FONT_FAMILY.bold, fontSize: 13, color: colors.danger }}
          >
            Reset Local Data &amp; Replay Onboarding
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
