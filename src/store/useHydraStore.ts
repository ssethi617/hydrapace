import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { create } from 'zustand';

import {
  DEFAULT_REMINDER_STATE,
  DEFAULT_SENSORY_PREFERENCES,
  DEFAULT_USER_PROFILE,
  buildWidgetSnapshot,
  createDefaultPresets,
  getHydraRepository,
  loadSensoryPreferences,
  persistWidgetSnapshot,
  saveSensoryPreferences,
  type ReminderStateRecord,
} from '@/data';
import {
  buildDailySummaries,
  calculateDynamicGoal,
  calculateNextReminder,
  createDrinkLogRecord,
  createInitialBackoffState,
  evaluatePacingStatus,
  evaluateStreakHistory,
  filterLogsForDate,
  formatVolumeCompact,
  getDefaultSoundPackForTheme,
  reduceBackoffEvent,
  toLocalDateKey,
  type BackoffState,
  type BeverageType,
  type ContainerPreset,
  type DrinkLog,
  type HydraBackupPayloadV1,
  type HydraDeepLinkAction,
  type LogSource,
  type NextReminderPlan,
  type PacingEvaluation,
  type SoundPack,
  type TankTheme,
  type UnitPreference,
  type UserProfile,
  type WidgetSnapshot,
} from '@/domain';
import {
  checkAndroidAlarmDiagnostics,
  checkProEntitlement,
  consumePendingWidgetLogs,
  fetchDailyHighWeather,
  openBatteryOptimizationSettings,
  openExactAlarmSettings,
  requestHealthPermissions,
  requestNotificationPermissions,
  requestPinAndroidWidget,
  runTwoWayHealthSync,
  scheduleExactPacingReminder,
  setAmbientStreamEnabled,
  setSoundEffectsEnabled,
  setSoundPack as applyNativeSoundPack,
  type AndroidAlarmDiagnostics,
  type HealthSyncSummary,
  type ScheduledReminderSummary,
  type WeatherForecastResult,
} from '@/native';

export interface UndoToastState {
  id: string;
  logId: string;
  message: string;
  expiresAt: number;
}

export interface AquariumEffectEvent {
  id: string;
  beverageType: BeverageType;
  amountMl: number;
}

interface HydraStoreState {
  initialized: boolean;
  bootstrapError: string | null;
  isBusy: boolean;
  profile: UserProfile;
  presets: ContainerPreset[];
  logs: DrinkLog[];
  backoffState: BackoffState;
  snoozeUntil: string | null;
  weather: WeatherForecastResult | null;
  workoutMinutesToday: number;
  lastScheduledReminder: ScheduledReminderSummary | null;
  lastNextPlan: NextReminderPlan | null;
  lastSyncSummary: HealthSyncSummary | null;
  alarmDiagnostics: AndroidAlarmDiagnostics | null;
  locationGranted: boolean;
  healthGranted: boolean;
  lastDateKey: string;
  widgetSnapshot: WidgetSnapshot | null;
  undoToast: UndoToastState | null;
  statusBanner: string | null;
  ambientSoundEnabled: boolean;
  soundEffectsEnabled: boolean;
  lastAquariumEvent: AquariumEffectEvent | null;
  pendingDeepLinkPour: Extract<HydraDeepLinkAction, { type: 'log' }> | null;

  bootstrap: () => Promise<void>;
  completeOnboarding: (params: {
    unit: UnitPreference;
    weightKg: number;
    wakeTime: string;
    bedtime: string;
    primaryContainerMl: number;
    tankTheme: TankTheme;
    dynamicGoalsEnabled: boolean;
  }) => Promise<void>;
  logDrink: (params: {
    rawVolumeMl: number;
    beverageType: BeverageType;
    timestamp?: Date;
    source?: LogSource;
    showUndo?: boolean;
  }) => Promise<DrinkLog>;
  editDrink: (params: {
    id: string;
    rawVolumeMl: number;
    beverageType: BeverageType;
    timestamp: Date;
  }) => Promise<void>;
  deleteDrink: (id: string) => Promise<void>;
  undoLastLog: () => Promise<void>;
  dismissUndoToast: () => void;
  clearStatusBanner: () => void;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  setTankTheme: (theme: TankTheme) => Promise<void>;
  setSoundPack: (pack: SoundPack) => Promise<void>;
  setReducedMotion: (enabled: boolean) => Promise<void>;
  toggleAmbientSound: (enabled?: boolean) => Promise<void>;
  toggleSoundEffects: (enabled?: boolean) => Promise<void>;
  queueDeepLinkPour: (
    action: Extract<HydraDeepLinkAction, { type: 'log' }>,
    dedupeKey?: string
  ) => void;
  consumeDeepLinkPour: () => Extract<HydraDeepLinkAction, { type: 'log' }> | null;
  syncExternalWidgetLogs: () => Promise<number>;
  checkMidnightRolloverAndReschedule: () => Promise<boolean>;
  savePresets: (presets: ContainerPreset[]) => Promise<void>;
  togglePro: (nextIsPro?: boolean) => Promise<void>;
  syncHealthNow: () => Promise<HealthSyncSummary>;
  refreshWeather: () => Promise<WeatherForecastResult>;
  refreshAlarmDiagnostics: () => Promise<AndroidAlarmDiagnostics>;
  requestNotificationPermission: () => Promise<boolean>;
  grantExactAlarmPermission: () => Promise<void>;
  grantBatteryPermission: () => Promise<void>;
  requestHealthPermission: () => Promise<boolean>;
  requestLocationPermission: () => Promise<boolean>;
  restoreFromBackupPayload: (payload: HydraBackupPayloadV1) => Promise<void>;
  requestPinWidget: () => Promise<boolean>;
  resetAllData: () => Promise<void>;
}

let undoTimer: ReturnType<typeof setTimeout> | null = null;
let lastDeepLinkKey: string | null = null;
let lastDeepLinkAtMs = 0;

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function triggerHaptic(style: 'light' | 'success' | 'warning'): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    if (style === 'success') {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (style === 'warning') {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } else {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  } catch {
    // Device may not support haptics.
  }
}

async function checkLocationGranted(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const res = await Location.getForegroundPermissionsAsync();
    return Boolean(res.granted);
  } catch {
    return false;
  }
}

async function recomputeAndPersistSchedule(params: {
  now: Date;
  profile: UserProfile;
  logs: DrinkLog[];
  backoffState: BackoffState;
  snoozeUntil: string | null;
  weatherHighCelsius: number | null;
  workoutMinutesToday: number;
}): Promise<{
  pacing: PacingEvaluation;
  plan: NextReminderPlan;
  reminderSummary: ScheduledReminderSummary | null;
  widgetSnapshot: WidgetSnapshot;
  reminderState: ReminderStateRecord;
}> {
  const repo = await getHydraRepository();
  const goal = calculateDynamicGoal({
    weightKg: params.profile.weightKg,
    isPro: params.profile.isPro,
    dailyHighCelsius: params.weatherHighCelsius,
    workoutMinutes: params.workoutMinutesToday,
  });
  const todayLogs = filterLogsForDate(params.logs, toLocalDateKey(params.now));
  const pacing = evaluatePacingStatus({
    now: params.now,
    profile: params.profile,
    totalGoalMl: goal.totalGoalMl,
    todayLogs,
  });

  const normalizedBackoff = pacing.activeWindow
    ? reduceBackoffEvent(params.backoffState, {
        type: 'WINDOW_CHANGED',
        currentWindow: pacing.activeWindow,
      })
    : params.backoffState;

  const snoozeDate = params.snoozeUntil ? new Date(params.snoozeUntil) : null;
  const plan = calculateNextReminder({
    now: params.now,
    profile: params.profile,
    totalGoalMl: goal.totalGoalMl,
    todayLogs,
    backoffState: normalizedBackoff,
    snoozeUntil: snoozeDate,
  });

  const reminderState: ReminderStateRecord = {
    ...normalizedBackoff,
    snoozeUntil: params.snoozeUntil,
    lastScheduledAt: plan.scheduledAt,
    lastReason: plan.reason,
  };
  await repo.saveReminderState(reminderState);

  const summaries = buildDailySummaries({
    logs: params.logs,
    dailyGoalMl: goal.totalGoalMl,
    endDate: params.now,
    daysCount: 30,
  });
  const streak = evaluateStreakHistory(
    summaries.map((s) => ({
      date: s.date,
      effectiveVolumeMl: s.effectiveVolumeMl,
      goalMl: s.goalMl,
    })),
    params.profile.streakFreezes
  );

  const widgetSnapshot = buildWidgetSnapshot({
    now: params.now,
    profile: params.profile,
    pacing,
    nextReminder: plan,
    streakDays: streak.currentStreak,
  });
  try {
    await persistWidgetSnapshot(widgetSnapshot);
  } catch {
    // Non-fatal: widget snapshot sync can retry on next action.
  }

  let reminderSummary: ScheduledReminderSummary | null = null;
  try {
    reminderSummary = await scheduleExactPacingReminder({
      plan,
      profile: params.profile,
      pacing,
      streakDays: streak.currentStreak,
    });
  } catch {
    // Non-fatal: reminder scheduling must never block app launch or logging.
  }

  return { pacing, plan, reminderSummary, widgetSnapshot, reminderState };
}

function hasLogSetChanged(prev: DrinkLog[], next: DrinkLog[]): boolean {
  if (prev.length !== next.length) return true;
  const prevIds = new Set(prev.map((l) => l.id));
  for (const item of next) {
    if (!prevIds.has(item.id)) return true;
  }
  return false;
}

export const useHydraStore = create<HydraStoreState>((set, get) => ({
  initialized: false,
  bootstrapError: null,
  isBusy: false,
  profile: { ...DEFAULT_USER_PROFILE },
  presets: createDefaultPresets(DEFAULT_USER_PROFILE.primaryContainerMl),
  logs: [],
  backoffState: createInitialBackoffState(),
  snoozeUntil: DEFAULT_REMINDER_STATE.snoozeUntil,
  weather: null,
  workoutMinutesToday: 0,
  lastScheduledReminder: null,
  lastNextPlan: null,
  lastSyncSummary: null,
  alarmDiagnostics: null,
  locationGranted: false,
  healthGranted: false,
  lastDateKey: toLocalDateKey(new Date()),
  widgetSnapshot: null,
  undoToast: null,
  statusBanner: null,
  ambientSoundEnabled: DEFAULT_SENSORY_PREFERENCES.ambientSoundEnabled,
  soundEffectsEnabled: DEFAULT_SENSORY_PREFERENCES.soundEffectsEnabled,
  lastAquariumEvent: null,
  pendingDeepLinkPour: null,

  bootstrap: async () => {
    set({ bootstrapError: null });
    try {
      const repo = await getHydraRepository();
      const fallbackDiagnostics: AndroidAlarmDiagnostics = {
        platform: Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'web',
        exactAlarmAllowed: Platform.OS !== 'android',
        batteryOptimizationIgnored: Platform.OS !== 'android',
        notificationsAllowed: false,
        bootReceiverRegistered: true,
      };
      const [profileRaw, presets, initialLogs, reminderState, diagnostics, sensory, locGranted] =
        await Promise.all([
          repo.getProfile(),
          repo.getPresets(),
          repo.listDrinkLogs(),
          repo.getReminderState(),
          checkAndroidAlarmDiagnostics().catch(() => fallbackDiagnostics),
          loadSensoryPreferences().catch(() => ({ ...DEFAULT_SENSORY_PREFERENCES })),
          checkLocationGranted(),
        ]);

      let logs = initialLogs;
      try {
        const pending = await consumePendingWidgetLogs();
        if (pending.length > 0) {
          const existingIds = new Set(logs.map((l) => l.id));
          for (const entry of pending) {
            if (!existingIds.has(entry.id)) {
              await repo.insertDrinkLog(
                createDrinkLogRecord({
                  id: entry.id,
                  timestamp: entry.timestamp,
                  beverageType: entry.beverageType,
                  rawVolumeMl: entry.rawVolumeMl,
                  source: 'widget',
                })
              );
              existingIds.add(entry.id);
            }
          }
          logs = await repo.listDrinkLogs();
        }
      } catch {
        // Non-fatal: widget queue sync will retry on foreground.
      }

      const isPro = await checkProEntitlement(profileRaw.isPro).catch(() => profileRaw.isPro);
      const profile: UserProfile = { ...profileRaw, isPro, themeMode: 'dark' };
      const effectiveSfxEnabled = profile.soundPack !== 'quiet' && sensory.soundEffectsEnabled;
      const effectiveAmbientEnabled = profile.soundPack !== 'quiet' && sensory.ambientSoundEnabled;

      applyNativeSoundPack(profile.soundPack);
      setSoundEffectsEnabled(effectiveSfxEnabled);
      setAmbientStreamEnabled(effectiveAmbientEnabled).catch(() => {});

      const backoffState: BackoffState = {
        consecutiveIgnores: reminderState.consecutiveIgnores,
        intervalMultiplier: reminderState.intervalMultiplier,
        pausedUntilWindow: reminderState.pausedUntilWindow,
      };

      const now = new Date();
      const computed = await recomputeAndPersistSchedule({
        now,
        profile,
        logs,
        backoffState,
        snoozeUntil: reminderState.snoozeUntil,
        weatherHighCelsius: null,
        workoutMinutesToday: 0,
      });

      set({
        initialized: true,
        bootstrapError: null,
        profile,
        presets,
        logs,
        backoffState: {
          consecutiveIgnores: computed.reminderState.consecutiveIgnores,
          intervalMultiplier: computed.reminderState.intervalMultiplier,
          pausedUntilWindow: computed.reminderState.pausedUntilWindow,
        },
        snoozeUntil: computed.reminderState.snoozeUntil,
        lastNextPlan: computed.plan,
        lastScheduledReminder: computed.reminderSummary,
        widgetSnapshot: computed.widgetSnapshot,
        alarmDiagnostics: diagnostics,
        locationGranted: locGranted,
        lastDateKey: toLocalDateKey(now),
        ambientSoundEnabled: effectiveAmbientEnabled,
        soundEffectsEnabled: effectiveSfxEnabled,
      });
    } catch (err) {
      console.error('[HydraPace] bootstrap failed:', err);
      set({
        bootstrapError:
          err instanceof Error ? err.message : 'Unable to initialize local database.',
      });
    }
  },

  completeOnboarding: async ({
    unit,
    weightKg,
    wakeTime,
    bedtime,
    primaryContainerMl,
    tankTheme,
    dynamicGoalsEnabled,
  }) => {
    const repo = await getHydraRepository();
    const soundPack = getDefaultSoundPackForTheme(tankTheme);
    const nextProfile: UserProfile = {
      ...get().profile,
      unit,
      weightKg,
      wakeTime,
      bedtime,
      primaryContainerMl,
      tankTheme,
      soundPack,
      isPro: dynamicGoalsEnabled,
      themeMode: 'dark',
      cutoffMinutesBeforeBed: 120,
      onboardingCompleted: true,
    };
    await repo.saveProfile(nextProfile);

    applyNativeSoundPack(soundPack);
    setSoundEffectsEnabled(true);
    await saveSensoryPreferences({
      ambientSoundEnabled: get().ambientSoundEnabled,
      soundEffectsEnabled: true,
      soundPack,
    }).catch(() => {});

    const existingPresets = get().presets;
    const nextPresets = existingPresets.map((preset) =>
      preset.isPrimary ? { ...preset, volumeMl: primaryContainerMl } : preset
    );
    await repo.savePresets(nextPresets);

    const now = new Date();
    const computed = await recomputeAndPersistSchedule({
      now,
      profile: nextProfile,
      logs: get().logs,
      backoffState: createInitialBackoffState(),
      snoozeUntil: null,
      weatherHighCelsius: get().weather?.highCelsius ?? null,
      workoutMinutesToday: get().workoutMinutesToday,
    });

    await triggerHaptic('success');
    set({
      profile: nextProfile,
      presets: nextPresets,
      backoffState: createInitialBackoffState(),
      snoozeUntil: null,
      lastNextPlan: computed.plan,
      lastScheduledReminder: computed.reminderSummary,
      widgetSnapshot: computed.widgetSnapshot,
      lastDateKey: toLocalDateKey(now),
      soundEffectsEnabled: true,
    });

    if (dynamicGoalsEnabled) {
      void get().refreshWeather().catch(() => {});
    }
  },

  logDrink: async ({ rawVolumeMl, beverageType, timestamp, source = 'app', showUndo = true }) => {
    const repo = await getHydraRepository();
    const now = new Date();
    const logTime = timestamp ?? now;
    const newLog = createDrinkLogRecord({
      id: createId('drink'),
      timestamp: logTime.toISOString(),
      beverageType,
      rawVolumeMl,
      source,
    });

    await repo.insertDrinkLog(newLog);
    const logs = [newLog, ...get().logs].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    const resetBackoff = reduceBackoffEvent(get().backoffState, { type: 'DRINK_LOGGED' });

    const computed = await recomputeAndPersistSchedule({
      now,
      profile: get().profile,
      logs,
      backoffState: resetBackoff,
      snoozeUntil: null,
      weatherHighCelsius: get().weather?.highCelsius ?? null,
      workoutMinutesToday: get().workoutMinutesToday,
    });

    if (undoTimer) {
      clearTimeout(undoTimer);
      undoTimer = null;
    }

    const effText = formatVolumeCompact(newLog.effectiveVolumeMl, get().profile.unit);
    const isBackDated = now.getTime() - logTime.getTime() > 15 * 60_000;
    const toast: UndoToastState | null = showUndo
      ? {
          id: createId('toast'),
          logId: newLog.id,
          message: isBackDated
            ? `Back-dated ${effText} net · pace updated`
            : `Logged ${newLog.effectiveVolumeMl < 0 ? effText : `+${effText}`} net`,
          expiresAt: Date.now() + 5000,
        }
      : null;

    if (toast) {
      undoTimer = setTimeout(() => {
        set((state) => (state.undoToast?.id === toast.id ? { undoToast: null } : state));
      }, 5000);
    }

    await triggerHaptic(newLog.effectiveVolumeMl >= 0 ? 'success' : 'warning');

    set({
      logs,
      backoffState: resetBackoff,
      snoozeUntil: null,
      lastNextPlan: computed.plan,
      lastScheduledReminder: computed.reminderSummary,
      widgetSnapshot: computed.widgetSnapshot,
      undoToast: toast,
      lastDateKey: toLocalDateKey(now),
      lastAquariumEvent: {
        id: createId('vfx'),
        beverageType,
        amountMl: newLog.rawVolumeMl,
      },
    });

    return newLog;
  },

  editDrink: async ({ id, rawVolumeMl, beverageType, timestamp }) => {
    const repo = await getHydraRepository();
    const existing = get().logs.find((l) => l.id === id);
    if (!existing) return;

    const updated = createDrinkLogRecord({
      id: existing.id,
      timestamp: timestamp.toISOString(),
      beverageType,
      rawVolumeMl,
      source: existing.source,
      externalSyncId: existing.externalSyncId,
    });
    await repo.updateDrinkLog(updated);

    const logs = get()
      .logs.map((l) => (l.id === id ? updated : l))
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

    const now = new Date();
    const goal = calculateDynamicGoal({
      weightKg: get().profile.weightKg,
      isPro: get().profile.isPro,
      dailyHighCelsius: get().weather?.highCelsius ?? null,
      workoutMinutes: get().workoutMinutesToday,
    });
    const pacing = evaluatePacingStatus({
      now,
      profile: get().profile,
      totalGoalMl: goal.totalGoalMl,
      todayLogs: filterLogsForDate(logs, toLocalDateKey(now)),
    });
    const activeDeficit = pacing.activeWindow
      ? (pacing.windows.find((w) => w.name === pacing.activeWindow)?.deficitMl ?? 0)
      : 0;
    const nextSnooze = activeDeficit > 0 ? null : get().snoozeUntil;

    const computed = await recomputeAndPersistSchedule({
      now,
      profile: get().profile,
      logs,
      backoffState: get().backoffState,
      snoozeUntil: nextSnooze,
      weatherHighCelsius: get().weather?.highCelsius ?? null,
      workoutMinutesToday: get().workoutMinutesToday,
    });

    await triggerHaptic('light');
    set({
      logs,
      snoozeUntil: nextSnooze,
      lastNextPlan: computed.plan,
      lastScheduledReminder: computed.reminderSummary,
      widgetSnapshot: computed.widgetSnapshot,
      statusBanner: 'Entry updated and next reminder recalculated.',
    });
  },

  deleteDrink: async (id) => {
    const repo = await getHydraRepository();
    await repo.deleteDrinkLog(id);
    const logs = get().logs.filter((l) => l.id !== id);
    const now = new Date();
    const goal = calculateDynamicGoal({
      weightKg: get().profile.weightKg,
      isPro: get().profile.isPro,
      dailyHighCelsius: get().weather?.highCelsius ?? null,
      workoutMinutes: get().workoutMinutesToday,
    });
    const pacing = evaluatePacingStatus({
      now,
      profile: get().profile,
      totalGoalMl: goal.totalGoalMl,
      todayLogs: filterLogsForDate(logs, toLocalDateKey(now)),
    });
    const activeDeficit = pacing.activeWindow
      ? (pacing.windows.find((w) => w.name === pacing.activeWindow)?.deficitMl ?? 0)
      : 0;
    const nextSnooze = activeDeficit > 0 ? null : get().snoozeUntil;

    const computed = await recomputeAndPersistSchedule({
      now,
      profile: get().profile,
      logs,
      backoffState: get().backoffState,
      snoozeUntil: nextSnooze,
      weatherHighCelsius: get().weather?.highCelsius ?? null,
      workoutMinutesToday: get().workoutMinutesToday,
    });
    await triggerHaptic('light');
    set((state) => ({
      logs,
      snoozeUntil: nextSnooze,
      lastNextPlan: computed.plan,
      lastScheduledReminder: computed.reminderSummary,
      widgetSnapshot: computed.widgetSnapshot,
      undoToast: state.undoToast?.logId === id ? null : state.undoToast,
    }));
  },

  undoLastLog: async () => {
    const toast = get().undoToast;
    if (!toast) return;
    if (undoTimer) {
      clearTimeout(undoTimer);
      undoTimer = null;
    }
    await get().deleteDrink(toast.logId);
    set({ undoToast: null });
  },

  dismissUndoToast: () => {
    if (undoTimer) {
      clearTimeout(undoTimer);
      undoTimer = null;
    }
    set({ undoToast: null });
  },

  clearStatusBanner: () => set({ statusBanner: null }),

  updateProfile: async (patch) => {
    const repo = await getHydraRepository();
    const nextProfile: UserProfile = {
      ...get().profile,
      ...patch,
      id: 1,
      themeMode: 'dark',
    };
    await repo.saveProfile(nextProfile);

    let nextPresets = get().presets;
    if (patch.primaryContainerMl !== undefined) {
      nextPresets = nextPresets.map((p) =>
        p.isPrimary ? { ...p, volumeMl: patch.primaryContainerMl as number } : p
      );
      await repo.savePresets(nextPresets);
    }

    const computed = await recomputeAndPersistSchedule({
      now: new Date(),
      profile: nextProfile,
      logs: get().logs,
      backoffState: get().backoffState,
      snoozeUntil: get().snoozeUntil,
      weatherHighCelsius: get().weather?.highCelsius ?? null,
      workoutMinutesToday: get().workoutMinutesToday,
    });

    set({
      profile: nextProfile,
      presets: nextPresets,
      lastNextPlan: computed.plan,
      lastScheduledReminder: computed.reminderSummary,
      widgetSnapshot: computed.widgetSnapshot,
    });
  },

  setTankTheme: async (theme) => {
    const currentPack = get().profile.soundPack;
    const nextPack: SoundPack =
      currentPack === 'quiet' ? 'quiet' : getDefaultSoundPackForTheme(theme);
    await get().updateProfile({ tankTheme: theme, soundPack: nextPack });
    applyNativeSoundPack(nextPack);
    const nextSfx = nextPack !== 'quiet' && get().soundEffectsEnabled;
    setSoundEffectsEnabled(nextSfx);
    await saveSensoryPreferences({
      ambientSoundEnabled: nextPack === 'quiet' ? false : get().ambientSoundEnabled,
      soundEffectsEnabled: nextSfx,
      soundPack: nextPack,
    }).catch(() => {});
  },

  setSoundPack: async (pack) => {
    await get().updateProfile({ soundPack: pack });
    applyNativeSoundPack(pack);
    const sfxEnabled = pack !== 'quiet';
    const nextAmbient = sfxEnabled ? get().ambientSoundEnabled : false;
    setSoundEffectsEnabled(sfxEnabled);
    await setAmbientStreamEnabled(nextAmbient).catch(() => {});
    set({ soundEffectsEnabled: sfxEnabled, ambientSoundEnabled: nextAmbient });
    await saveSensoryPreferences({
      ambientSoundEnabled: nextAmbient,
      soundEffectsEnabled: sfxEnabled,
      soundPack: pack,
    }).catch(() => {});
  },

  setReducedMotion: async (enabled) => {
    await get().updateProfile({ reducedMotion: enabled });
  },

  toggleAmbientSound: async (enabled) => {
    const currentPack = get().profile.soundPack;
    if (currentPack === 'quiet') {
      set({ ambientSoundEnabled: false });
      await setAmbientStreamEnabled(false).catch(() => {});
      return;
    }
    const nextEnabled = enabled ?? !get().ambientSoundEnabled;
    const nextPrefs = {
      ambientSoundEnabled: nextEnabled,
      soundEffectsEnabled: get().soundEffectsEnabled,
    };
    set({ ambientSoundEnabled: nextEnabled });
    await setAmbientStreamEnabled(nextEnabled).catch(() => {});
    await saveSensoryPreferences(nextPrefs).catch(() => {});
  },

  toggleSoundEffects: async (enabled) => {
    const nextEnabled = enabled ?? !get().soundEffectsEnabled;
    const nextPrefs = {
      ambientSoundEnabled: get().ambientSoundEnabled,
      soundEffectsEnabled: nextEnabled,
    };
    setSoundEffectsEnabled(nextEnabled);
    set({ soundEffectsEnabled: nextEnabled });
    await saveSensoryPreferences(nextPrefs).catch(() => {});
  },

  queueDeepLinkPour: (action, dedupeKey) => {
    const now = Date.now();
    const key = dedupeKey ?? `${action.beverageType}:${action.amountMl ?? 'default'}:${action.source}`;
    if (lastDeepLinkKey === key && now - lastDeepLinkAtMs < 3000) {
      return;
    }
    lastDeepLinkKey = key;
    lastDeepLinkAtMs = now;
    set({ pendingDeepLinkPour: action });
  },

  consumeDeepLinkPour: () => {
    const pending = get().pendingDeepLinkPour;
    if (!pending) return null;
    set({ pendingDeepLinkPour: null });
    return pending;
  },

  syncExternalWidgetLogs: async () => {
    if (!get().initialized) return 0;
    try {
      const repo = await getHydraRepository();
      const pending = await consumePendingWidgetLogs();
      const existingBefore = get().logs;
      const existingIds = new Set(existingBefore.map((l) => l.id));

      for (const entry of pending) {
        if (!existingIds.has(entry.id)) {
          await repo.insertDrinkLog(
            createDrinkLogRecord({
              id: entry.id,
              timestamp: entry.timestamp,
              beverageType: entry.beverageType,
              rawVolumeMl: entry.rawVolumeMl,
              source: 'widget',
            })
          );
          existingIds.add(entry.id);
        }
      }

      const freshLogs = await repo.listDrinkLogs();
      if (hasLogSetChanged(existingBefore, freshLogs) || pending.length > 0) {
        const now = new Date();
        const computed = await recomputeAndPersistSchedule({
          now,
          profile: get().profile,
          logs: freshLogs,
          backoffState: get().backoffState,
          snoozeUntil: get().snoozeUntil,
          weatherHighCelsius: get().weather?.highCelsius ?? null,
          workoutMinutesToday: get().workoutMinutesToday,
        });
        set({
          logs: freshLogs,
          lastNextPlan: computed.plan,
          lastScheduledReminder: computed.reminderSummary,
          widgetSnapshot: computed.widgetSnapshot,
          lastDateKey: toLocalDateKey(now),
        });
        return Math.max(pending.length, Math.abs(freshLogs.length - existingBefore.length));
      }
      return 0;
    } catch {
      return 0;
    }
  },

  checkMidnightRolloverAndReschedule: async () => {
    if (!get().initialized) return false;
    const now = new Date();
    const currentKey = toLocalDateKey(now);
    if (currentKey === get().lastDateKey) {
      return false;
    }
    const freshBackoff = createInitialBackoffState();
    const computed = await recomputeAndPersistSchedule({
      now,
      profile: get().profile,
      logs: get().logs,
      backoffState: freshBackoff,
      snoozeUntil: null,
      weatherHighCelsius: null,
      workoutMinutesToday: 0,
    });
    set({
      lastDateKey: currentKey,
      backoffState: freshBackoff,
      snoozeUntil: null,
      workoutMinutesToday: 0,
      weather: null,
      lastNextPlan: computed.plan,
      lastScheduledReminder: computed.reminderSummary,
      widgetSnapshot: computed.widgetSnapshot,
    });
    return true;
  },

  savePresets: async (presets) => {
    const repo = await getHydraRepository();
    const saved = await repo.savePresets(presets);
    const primary = saved.find((p) => p.isPrimary) ?? saved[0];
    if (primary && primary.volumeMl !== get().profile.primaryContainerMl) {
      await get().updateProfile({ primaryContainerMl: primary.volumeMl });
    }
    set({ presets: saved });
  },

  togglePro: async (nextIsPro) => {
    const desired = nextIsPro ?? !get().profile.isPro;
    await get().updateProfile({ isPro: desired });
    if (desired && !get().weather) {
      await get().refreshWeather();
    }
  },

  syncHealthNow: async () => {
    set({ isBusy: true });
    try {
      const repo = await getHydraRepository();
      const summary = await runTwoWayHealthSync(repo, get().logs, new Date());
      const logs = await repo.listDrinkLogs();
      const computed = await recomputeAndPersistSchedule({
        now: new Date(),
        profile: get().profile,
        logs,
        backoffState: get().backoffState,
        snoozeUntil: get().snoozeUntil,
        weatherHighCelsius: get().weather?.highCelsius ?? null,
        workoutMinutesToday: summary.workoutMinutesToday,
      });
      set({
        logs,
        workoutMinutesToday: summary.workoutMinutesToday,
        lastSyncSummary: summary,
        healthGranted: true,
        lastNextPlan: computed.plan,
        lastScheduledReminder: computed.reminderSummary,
        widgetSnapshot: computed.widgetSnapshot,
        statusBanner: 'Health Connect synced.',
      });
      return summary;
    } finally {
      set({ isBusy: false });
    }
  },

  refreshWeather: async () => {
    const result = await fetchDailyHighWeather(new Date());
    const computed = await recomputeAndPersistSchedule({
      now: new Date(),
      profile: get().profile,
      logs: get().logs,
      backoffState: get().backoffState,
      snoozeUntil: get().snoozeUntil,
      weatherHighCelsius: result.highCelsius,
      workoutMinutesToday: get().workoutMinutesToday,
    });
    set({
      weather: result,
      lastNextPlan: computed.plan,
      lastScheduledReminder: computed.reminderSummary,
      widgetSnapshot: computed.widgetSnapshot,
    });
    return result;
  },

  refreshAlarmDiagnostics: async () => {
    const diagnostics = await checkAndroidAlarmDiagnostics();
    const locGranted = await checkLocationGranted();
    set({ alarmDiagnostics: diagnostics, locationGranted: locGranted });
    return diagnostics;
  },

  requestNotificationPermission: async () => {
    const res = await requestNotificationPermissions();
    const diagnostics = await checkAndroidAlarmDiagnostics();
    set({ alarmDiagnostics: diagnostics });
    return res.granted;
  },

  grantExactAlarmPermission: async () => {
    await openExactAlarmSettings();
    const diagnostics = await checkAndroidAlarmDiagnostics();
    set({ alarmDiagnostics: diagnostics });
  },

  grantBatteryPermission: async () => {
    await openBatteryOptimizationSettings();
    const diagnostics = await checkAndroidAlarmDiagnostics();
    set({ alarmDiagnostics: diagnostics });
  },

  requestHealthPermission: async () => {
    const granted = await requestHealthPermissions();
    set({ healthGranted: granted });
    return granted;
  },

  requestLocationPermission: async () => {
    if (Platform.OS === 'web') {
      set({ locationGranted: true });
      return true;
    }
    try {
      const res = await Location.requestForegroundPermissionsAsync();
      set({ locationGranted: res.granted });
      if (res.granted && get().profile.isPro) {
        void get().refreshWeather().catch(() => {});
      }
      return res.granted;
    } catch {
      return false;
    }
  },

  restoreFromBackupPayload: async (payload) => {
    const repo = await getHydraRepository();
    await repo.replaceAllFromBackup(payload);
    const [profile, presets, logs, reminderState] = await Promise.all([
      repo.getProfile(),
      repo.getPresets(),
      repo.listDrinkLogs(),
      repo.getReminderState(),
    ]);
    const now = new Date();
    const backoffState: BackoffState = {
      consecutiveIgnores: reminderState.consecutiveIgnores,
      intervalMultiplier: reminderState.intervalMultiplier,
      pausedUntilWindow: reminderState.pausedUntilWindow,
    };
    const computed = await recomputeAndPersistSchedule({
      now,
      profile,
      logs,
      backoffState,
      snoozeUntil: reminderState.snoozeUntil,
      weatherHighCelsius: get().weather?.highCelsius ?? null,
      workoutMinutesToday: get().workoutMinutesToday,
    });
    const nextSfx = profile.soundPack !== 'quiet';
    const nextAmbient = nextSfx ? get().ambientSoundEnabled : false;
    applyNativeSoundPack(profile.soundPack);
    setSoundEffectsEnabled(nextSfx);
    await setAmbientStreamEnabled(nextAmbient).catch(() => {});
    await saveSensoryPreferences({
      ambientSoundEnabled: nextAmbient,
      soundEffectsEnabled: nextSfx,
      soundPack: profile.soundPack,
    }).catch(() => {});

    set({
      profile,
      presets,
      logs,
      backoffState: {
        consecutiveIgnores: computed.reminderState.consecutiveIgnores,
        intervalMultiplier: computed.reminderState.intervalMultiplier,
        pausedUntilWindow: computed.reminderState.pausedUntilWindow,
      },
      snoozeUntil: computed.reminderState.snoozeUntil,
      lastNextPlan: computed.plan,
      lastScheduledReminder: computed.reminderSummary,
      widgetSnapshot: computed.widgetSnapshot,
      lastDateKey: toLocalDateKey(now),
      ambientSoundEnabled: nextAmbient,
      soundEffectsEnabled: nextSfx,
      statusBanner: `Backup restored (${logs.length} logs).`,
    });
  },

  requestPinWidget: async () => {
    return await requestPinAndroidWidget();
  },

  resetAllData: async () => {
    const repo = await getHydraRepository();
    await repo.clearAllData();
    const freshProfile = await repo.getProfile();
    const freshPresets = await repo.getPresets();
    applyNativeSoundPack(freshProfile.soundPack);
    setSoundEffectsEnabled(true);
    await setAmbientStreamEnabled(false).catch(() => {});
    await saveSensoryPreferences({
      ambientSoundEnabled: false,
      soundEffectsEnabled: true,
      soundPack: freshProfile.soundPack,
    }).catch(() => {});
    set({
      profile: freshProfile,
      presets: freshPresets,
      logs: [],
      backoffState: createInitialBackoffState(),
      snoozeUntil: null,
      weather: null,
      workoutMinutesToday: 0,
      lastScheduledReminder: null,
      lastNextPlan: null,
      lastSyncSummary: null,
      widgetSnapshot: null,
      undoToast: null,
      statusBanner: null,
      lastAquariumEvent: null,
      pendingDeepLinkPour: null,
      ambientSoundEnabled: false,
      soundEffectsEnabled: true,
      lastDateKey: toLocalDateKey(new Date()),
    });
  },
}));
