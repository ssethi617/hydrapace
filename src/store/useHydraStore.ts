import * as Haptics from 'expo-haptics';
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
  reduceBackoffEvent,
  toLocalDateKey,
  type BackoffState,
  type BeverageType,
  type ContainerPreset,
  type DailyCheckin,
  type DrinkLog,
  type EnergyLevel,
  type HydraDeepLinkAction,
  type LogSource,
  type NextReminderPlan,
  type PacingEvaluation,
  type ThemeMode,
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
  runTwoWayHealthSync,
  scheduleExactPacingReminder,
  setAmbientStreamEnabled,
  setSoundEffectsEnabled,
  type AndroidAlarmDiagnostics,
  type HealthSyncSummary,
  type NotificationActionType,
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
  checkins: DailyCheckin[];
  backoffState: BackoffState;
  snoozeUntil: string | null;
  weather: WeatherForecastResult | null;
  workoutMinutesToday: number;
  lastScheduledReminder: ScheduledReminderSummary | null;
  lastNextPlan: NextReminderPlan | null;
  lastSyncSummary: HealthSyncSummary | null;
  alarmDiagnostics: AndroidAlarmDiagnostics | null;
  widgetSnapshot: WidgetSnapshot | null;
  undoToast: UndoToastState | null;
  statusBanner: string | null;
  ambientSoundEnabled: boolean;
  soundEffectsEnabled: boolean;
  lastAquariumEvent: AquariumEffectEvent | null;
  pendingDeepLinkPour: HydraDeepLinkAction | null;

  bootstrap: () => Promise<void>;
  completeOnboarding: (params: {
    unit: UnitPreference;
    weightKg: number;
    wakeTime: string;
    bedtime: string;
    primaryContainerMl: number;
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
  saveCheckin: (energyLevel: EnergyLevel, dateKey?: string) => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  toggleAmbientSound: (enabled?: boolean) => Promise<void>;
  toggleSoundEffects: (enabled?: boolean) => Promise<void>;
  queueDeepLinkPour: (action: HydraDeepLinkAction, dedupeKey?: string) => void;
  consumeDeepLinkPour: () => HydraDeepLinkAction | null;
  syncExternalWidgetLogs: () => Promise<number>;
  savePresets: (presets: ContainerPreset[]) => Promise<void>;
  togglePro: (nextIsPro?: boolean) => Promise<void>;
  syncHealthNow: () => Promise<HealthSyncSummary>;
  refreshWeather: () => Promise<WeatherForecastResult>;
  refreshAlarmDiagnostics: () => Promise<AndroidAlarmDiagnostics>;
  fixExactAlarmSetting: () => Promise<void>;
  fixBatteryOptimization: () => Promise<void>;
  requestOnboardingPermissions: () => Promise<{ notifications: boolean; health: boolean }>;
  simulateNotificationAction: (action: NotificationActionType) => Promise<string>;
  loadSampleHistory: () => Promise<void>;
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

async function recomputeAndPersistSchedule(params: {
  now: Date;
  profile: UserProfile;
  logs: DrinkLog[];
  checkins: DailyCheckin[];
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
    checkins: params.checkins,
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
    });
  } catch {
    // Non-fatal: reminder scheduling must never block app launch or logging.
  }

  return { pacing, plan, reminderSummary, widgetSnapshot, reminderState };
}

export const useHydraStore = create<HydraStoreState>((set, get) => ({
  initialized: false,
  bootstrapError: null,
  isBusy: false,
  profile: { ...DEFAULT_USER_PROFILE },
  presets: createDefaultPresets(DEFAULT_USER_PROFILE.primaryContainerMl),
  logs: [],
  checkins: [],
  backoffState: createInitialBackoffState(),
  snoozeUntil: DEFAULT_REMINDER_STATE.snoozeUntil,
  weather: null,
  workoutMinutesToday: 0,
  lastScheduledReminder: null,
  lastNextPlan: null,
  lastSyncSummary: null,
  alarmDiagnostics: null,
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
        platform: Platform.OS === 'android' ? 'android' : 'ios',
        exactAlarmAllowed: Platform.OS !== 'android',
        batteryOptimizationIgnored: Platform.OS !== 'android',
        notificationsAllowed: false,
        bootReceiverRegistered: true,
      };
      const [profileRaw, presets, initialLogs, checkins, reminderState, diagnostics, sensory] =
        await Promise.all([
          repo.getProfile(),
          repo.getPresets(),
          repo.listDrinkLogs(),
          repo.listDailyCheckins(),
          repo.getReminderState(),
          checkAndroidAlarmDiagnostics().catch(() => fallbackDiagnostics),
          loadSensoryPreferences().catch(() => ({ ...DEFAULT_SENSORY_PREFERENCES })),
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
            }
          }
          logs = await repo.listDrinkLogs();
        }
      } catch {
        // Non-fatal: widget queue sync will retry on foreground.
      }

      setSoundEffectsEnabled(sensory.soundEffectsEnabled);
      setAmbientStreamEnabled(sensory.ambientSoundEnabled).catch(() => {});

      const isPro = await checkProEntitlement(profileRaw.isPro).catch(() => profileRaw.isPro);
      const profile: UserProfile = { ...profileRaw, isPro };
      const backoffState: BackoffState = {
        consecutiveIgnores: reminderState.consecutiveIgnores,
        intervalMultiplier: reminderState.intervalMultiplier,
        pausedUntilWindow: reminderState.pausedUntilWindow,
      };

      const computed = await recomputeAndPersistSchedule({
        now: new Date(),
        profile,
        logs,
        checkins,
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
        checkins,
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
        ambientSoundEnabled: sensory.ambientSoundEnabled,
        soundEffectsEnabled: sensory.soundEffectsEnabled,
      });
    } catch (err) {
      console.error('[HydraPace] bootstrap failed:', err);
      set({
        bootstrapError:
          err instanceof Error ? err.message : 'Unable to initialize local database.',
      });
    }
  },

  completeOnboarding: async ({ unit, weightKg, wakeTime, bedtime, primaryContainerMl }) => {
    const repo = await getHydraRepository();
    const nextProfile: UserProfile = {
      ...get().profile,
      unit,
      weightKg,
      wakeTime,
      bedtime,
      primaryContainerMl,
      cutoffMinutesBeforeBed: 120,
      onboardingCompleted: true,
    };
    await repo.saveProfile(nextProfile);

    const existingPresets = get().presets;
    const nextPresets = existingPresets.map((preset) =>
      preset.isPrimary ? { ...preset, volumeMl: primaryContainerMl } : preset
    );
    await repo.savePresets(nextPresets);

    const computed = await recomputeAndPersistSchedule({
      now: new Date(),
      profile: nextProfile,
      logs: get().logs,
      checkins: get().checkins,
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
    });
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
      checkins: get().checkins,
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

    const computed = await recomputeAndPersistSchedule({
      now: new Date(),
      profile: get().profile,
      logs,
      checkins: get().checkins,
      backoffState: get().backoffState,
      snoozeUntil: get().snoozeUntil,
      weatherHighCelsius: get().weather?.highCelsius ?? null,
      workoutMinutesToday: get().workoutMinutesToday,
    });

    await triggerHaptic('light');
    set({
      logs,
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
    const computed = await recomputeAndPersistSchedule({
      now: new Date(),
      profile: get().profile,
      logs,
      checkins: get().checkins,
      backoffState: get().backoffState,
      snoozeUntil: get().snoozeUntil,
      weatherHighCelsius: get().weather?.highCelsius ?? null,
      workoutMinutesToday: get().workoutMinutesToday,
    });
    await triggerHaptic('light');
    set((state) => ({
      logs,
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

  saveCheckin: async (energyLevel, dateKey) => {
    const repo = await getHydraRepository();
    const targetDate = dateKey ?? toLocalDateKey(new Date());
    const entry: DailyCheckin = { date: targetDate, energyLevel };
    await repo.upsertDailyCheckin(entry);
    const existing = get().checkins;
    const exists = existing.some((c) => c.date === targetDate);
    const nextCheckins = exists
      ? existing.map((c) => (c.date === targetDate ? entry : c))
      : [...existing, entry].sort((a, b) => a.date.localeCompare(b.date));
    await triggerHaptic('light');
    set({ checkins: nextCheckins });
  },

  updateProfile: async (patch) => {
    const repo = await getHydraRepository();
    const nextProfile: UserProfile = { ...get().profile, ...patch, id: 1 };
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
      checkins: get().checkins,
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

  setThemeMode: async (mode) => {
    await get().updateProfile({ themeMode: mode });
  },

  toggleAmbientSound: async (enabled) => {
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
      if (freshLogs.length !== existingBefore.length || pending.length > 0) {
        const computed = await recomputeAndPersistSchedule({
          now: new Date(),
          profile: get().profile,
          logs: freshLogs,
          checkins: get().checkins,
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
        });
        return Math.max(pending.length, freshLogs.length - existingBefore.length);
      }
      return 0;
    } catch {
      return 0;
    }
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
        checkins: get().checkins,
        backoffState: get().backoffState,
        snoozeUntil: get().snoozeUntil,
        weatherHighCelsius: get().weather?.highCelsius ?? null,
        workoutMinutesToday: summary.workoutMinutesToday,
      });
      set({
        logs,
        workoutMinutesToday: summary.workoutMinutesToday,
        lastSyncSummary: summary,
        lastNextPlan: computed.plan,
        lastScheduledReminder: computed.reminderSummary,
        widgetSnapshot: computed.widgetSnapshot,
        statusBanner: `${summary.provider}: +${summary.importedCount} imported, ${summary.uploadedCount} sent, ${summary.skippedOwnSource + summary.skippedDuplicate} duplicates prevented.`,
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
      checkins: get().checkins,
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
    set({ alarmDiagnostics: diagnostics });
    return diagnostics;
  },

  fixExactAlarmSetting: async () => {
    await openExactAlarmSettings();
    const diagnostics = await checkAndroidAlarmDiagnostics();
    set({ alarmDiagnostics: diagnostics });
  },

  fixBatteryOptimization: async () => {
    await openBatteryOptimizationSettings();
    const diagnostics = await checkAndroidAlarmDiagnostics();
    set({ alarmDiagnostics: diagnostics });
  },

  requestOnboardingPermissions: async () => {
    const [notif, health] = await Promise.all([
      requestNotificationPermissions(),
      requestHealthPermissions(),
    ]);
    const diagnostics = await checkAndroidAlarmDiagnostics();
    set({ alarmDiagnostics: diagnostics });
    return { notifications: notif.granted, health };
  },

  simulateNotificationAction: async (action) => {
    const now = new Date();
    const profile = get().profile;
    if (action === 'log') {
      const logged = await get().logDrink({
        rawVolumeMl: profile.primaryContainerMl,
        beverageType: 'water',
        timestamp: now,
        source: 'notification',
      });
      const label = formatVolumeCompact(logged.effectiveVolumeMl, profile.unit);
      const msg = `Zero-open notification logged +${label}, refreshed widget snapshot & reset backoff.`;
      set({ statusBanner: msg });
      return msg;
    }

    if (action === 'snooze') {
      const snoozeUntil = new Date(now.getTime() + 30 * 60_000).toISOString();
      const nextBackoff = reduceBackoffEvent(get().backoffState, { type: 'NOTIFICATION_SNOOZED' });
      const computed = await recomputeAndPersistSchedule({
        now,
        profile,
        logs: get().logs,
        checkins: get().checkins,
        backoffState: nextBackoff,
        snoozeUntil,
        weatherHighCelsius: get().weather?.highCelsius ?? null,
        workoutMinutesToday: get().workoutMinutesToday,
      });
      const msg = 'Snoozed 30m — ignore counter cleared.';
      set({
        backoffState: nextBackoff,
        snoozeUntil,
        lastNextPlan: computed.plan,
        lastScheduledReminder: computed.reminderSummary,
        widgetSnapshot: computed.widgetSnapshot,
        statusBanner: msg,
      });
      return msg;
    }

    const goal = calculateDynamicGoal({
      weightKg: profile.weightKg,
      isPro: profile.isPro,
      dailyHighCelsius: get().weather?.highCelsius ?? null,
      workoutMinutes: get().workoutMinutesToday,
    });
    const pacing = evaluatePacingStatus({
      now,
      profile,
      totalGoalMl: goal.totalGoalMl,
      todayLogs: filterLogsForDate(get().logs, toLocalDateKey(now)),
    });
    const nextBackoff = reduceBackoffEvent(get().backoffState, {
      type: 'NOTIFICATION_IGNORED',
      nextWindow: pacing.nextWindowName,
    });
    const computed = await recomputeAndPersistSchedule({
      now,
      profile,
      logs: get().logs,
      checkins: get().checkins,
      backoffState: nextBackoff,
      snoozeUntil: null,
      weatherHighCelsius: get().weather?.highCelsius ?? null,
      workoutMinutesToday: get().workoutMinutesToday,
    });
    const msg =
      nextBackoff.consecutiveIgnores >= 2
        ? nextBackoff.pausedUntilWindow
          ? `${nextBackoff.consecutiveIgnores} ignores reached — interval doubled (${nextBackoff.intervalMultiplier}×) and paused until ${nextBackoff.pausedUntilWindow}.`
          : `${nextBackoff.consecutiveIgnores} ignores reached — interval doubled (${nextBackoff.intervalMultiplier}×); paused for remainder of evening until tomorrow.`
        : `Ignore ${nextBackoff.consecutiveIgnores}/2 recorded — next ignore triggers adaptive backoff.`;
    set({
      backoffState: nextBackoff,
      snoozeUntil: null,
      lastNextPlan: computed.plan,
      lastScheduledReminder: computed.reminderSummary,
      widgetSnapshot: computed.widgetSnapshot,
      statusBanner: msg,
    });
    return msg;
  },

  loadSampleHistory: async () => {
    const repo = await getHydraRepository();
    const now = new Date();
    const profile = get().profile;
    const goal = calculateDynamicGoal({
      weightKg: profile.weightKg,
      isPro: profile.isPro,
      dailyHighCelsius: null,
      workoutMinutes: 0,
    }).totalGoalMl;

    const existingDates = new Set(get().logs.map((l) => toLocalDateKey(new Date(l.timestamp))));
    const energyPattern: EnergyLevel[] = ['high', 'high', 'ok', 'high', 'low', 'ok', 'high', 'high', 'high', 'ok'];
    const ratioPattern = [1.05, 1.0, 0.85, 1.08, 0.62, 1.0, 1.02, 1.12, 1.0, 0.94];

    for (let daysAgo = 10; daysAgo >= 1; daysAgo -= 1) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo);
      const dateKey = toLocalDateKey(date);
      if (existingDates.has(dateKey)) continue;

      const ratio = ratioPattern[daysAgo % ratioPattern.length] ?? 1;
      const targetDayMl = Math.round(goal * ratio);
      const morningMl = Math.round(targetDayMl * 0.45);
      const afternoonMl = Math.round(targetDayMl * 0.35);
      const eveningMl = Math.max(0, targetDayMl - morningMl - afternoonMl);

      const sampleEntries: Array<{ hour: number; type: BeverageType; vol: number }> = [
        { hour: 8, type: 'water', vol: morningMl },
        { hour: 10, type: 'coffee', vol: 250 },
        { hour: 14, type: daysAgo % 3 === 0 ? 'electrolytes' : 'water', vol: afternoonMl },
      ];
      if (eveningMl > 100) {
        sampleEntries.push({ hour: 18, type: daysAgo % 4 === 0 ? 'tea' : 'water', vol: eveningMl });
      }
      if (daysAgo === 5) {
        sampleEntries.push({ hour: 19, type: 'alcohol', vol: 355 });
      }

      for (const entry of sampleEntries) {
        const ts = new Date(date.getFullYear(), date.getMonth(), date.getDate(), entry.hour, 15);
        await repo.insertDrinkLog(
          createDrinkLogRecord({
            id: `sample-${dateKey}-${entry.hour}`,
            timestamp: ts.toISOString(),
            beverageType: entry.type,
            rawVolumeMl: entry.vol,
            source: entry.hour === 14 ? 'notification' : 'app',
          })
        );
      }

      await repo.upsertDailyCheckin({
        date: dateKey,
        energyLevel: energyPattern[daysAgo % energyPattern.length] ?? 'ok',
      });
    }

    const [logs, checkins] = await Promise.all([repo.listDrinkLogs(), repo.listDailyCheckins()]);
    const computed = await recomputeAndPersistSchedule({
      now,
      profile,
      logs,
      checkins,
      backoffState: get().backoffState,
      snoozeUntil: get().snoozeUntil,
      weatherHighCelsius: get().weather?.highCelsius ?? null,
      workoutMinutesToday: get().workoutMinutesToday,
    });
    set({
      logs,
      checkins,
      lastNextPlan: computed.plan,
      lastScheduledReminder: computed.reminderSummary,
      widgetSnapshot: computed.widgetSnapshot,
      statusBanner: 'Loaded 10 days of sample history & energy check-ins.',
    });
  },

  resetAllData: async () => {
    const repo = await getHydraRepository();
    await repo.clearAllData();
    const freshProfile = await repo.getProfile();
    const freshPresets = await repo.getPresets();
    await setAmbientStreamEnabled(false).catch(() => {});
    set({
      profile: freshProfile,
      presets: freshPresets,
      logs: [],
      checkins: [],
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
    });
  },
}));
