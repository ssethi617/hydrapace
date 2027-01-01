import notifee, {
  AlarmType,
  AndroidImportance,
  AuthorizationStatus,
  EventType,
  TriggerType,
  type Event,
} from '@notifee/react-native';
import { Platform } from 'react-native';

import {
  buildAquariumNotificationCopy,
  buildDailySummaries,
  buildEndOfDaySummaryCopy,
  calculateDynamicGoal,
  calculateEndOfDaySummaryTime,
  calculateNextReminder,
  createDrinkLogRecord,
  evaluatePacingStatus,
  evaluateStreakHistory,
  filterLogsForDate,
  formatVolumeCompact,
  reduceBackoffEvent,
  resolveWindowAtTimestamp,
  toLocalDateKey,
  type BackoffState,
  type PacingEvaluation,
  type UserProfile,
} from '@/domain';
import { buildWidgetSnapshot, getHydraRepository, persistWidgetSnapshot } from '@/data';
import type {
  AndroidAlarmDiagnostics,
  NotificationPermissionResult,
  ScheduleReminderInput,
  ScheduledReminderSummary,
} from './types';

export const PACING_CHANNEL_ID = 'hydrapace-pacing-v2';
export const SUMMARY_CHANNEL_ID = 'hydrapace-summary-v1';
export const PACING_CATEGORY_ID = 'hydrapace-pacing';
export const ACTION_LOG_PRIMARY = 'LOG_PRIMARY_CONTAINER';
export const ACTION_SNOOZE_30M = 'SNOOZE_30M';
export const SUMMARY_TRIGGER_ID = 'hydrapace-eod-summary';
const LEGACY_PACING_CHANNEL_ID = 'hydrapace-pacing';
const PACING_TRIGGER_ID = 'hydrapace-next-pacing-alarm';
const NOTIFICATION_SOUND = 'hydra_chime';

let handlerRegistered = false;
let lastScheduled: ScheduledReminderSummary | null = null;

function createUniqueId(): string {
  return `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

async function ensureChannelAndCategories(primaryVolumeLabel: string): Promise<void> {
  try {
    if (Platform.OS === 'android') {
      try {
        await notifee.deleteChannel(LEGACY_PACING_CHANNEL_ID);
      } catch {
        // Ignore when legacy channel does not exist or cannot be deleted.
      }
      await notifee.createChannel({
        id: PACING_CHANNEL_ID,
        name: 'Hydration Pacing',
        description: 'Context-aware hydration reminders ending before bedtime cutoff',
        importance: AndroidImportance.HIGH,
        sound: NOTIFICATION_SOUND,
      });
      await notifee.createChannel({
        id: SUMMARY_CHANNEL_ID,
        name: 'Daily Summary',
        description: 'Gentle evening recap inviting you to review pacing in History',
        importance: AndroidImportance.DEFAULT,
        sound: NOTIFICATION_SOUND,
      });
    }
    if (Platform.OS === 'ios') {
      await notifee.setNotificationCategories([
        {
          id: PACING_CATEGORY_ID,
          actions: [
            {
              id: ACTION_LOG_PRIMARY,
              title: `+ ${primaryVolumeLabel}`,
              foreground: false,
            },
            {
              id: ACTION_SNOOZE_30M,
              title: 'Snooze 30m',
              foreground: false,
            },
          ],
        },
      ]);
    }
  } catch {
    // Non-fatal: continue gracefully if platform notification API is unavailable.
  }
}

async function createTriggerWithExactFallback(
  notification: Parameters<typeof notifee.createTriggerNotification>[0],
  triggerTime: number
): Promise<boolean> {
  let useExactAlarm = Platform.OS !== 'android';
  if (Platform.OS === 'android') {
    try {
      const settings = await notifee.getNotificationSettings();
      useExactAlarm = settings.android.alarm === 1;
    } catch {
      useExactAlarm = false;
    }
  }

  const preferredAlarmType = useExactAlarm
    ? AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE
    : AlarmType.SET_AND_ALLOW_WHILE_IDLE;

  try {
    await notifee.createTriggerNotification(notification, {
      type: TriggerType.TIMESTAMP,
      timestamp: triggerTime,
      alarmManager: {
        type: preferredAlarmType,
      },
    });
    return true;
  } catch {
    if (!useExactAlarm) {
      return false;
    }
    try {
      await notifee.createTriggerNotification(notification, {
        type: TriggerType.TIMESTAMP,
        timestamp: triggerTime,
        alarmManager: {
          type: AlarmType.SET_AND_ALLOW_WHILE_IDLE,
        },
      });
      return true;
    } catch {
      return false;
    }
  }
}

export async function requestNotificationPermissions(): Promise<NotificationPermissionResult> {
  try {
    const settings = await notifee.requestPermission();
    return {
      granted: settings.authorizationStatus >= AuthorizationStatus.AUTHORIZED,
    };
  } catch {
    return { granted: false };
  }
}

export async function scheduleEndOfDaySummaryNotification(params: {
  profile: UserProfile;
  pacing: PacingEvaluation;
  streakDays: number;
  now?: Date;
}): Promise<void> {
  const { profile, pacing, streakDays } = params;
  const referenceNow = params.now ?? new Date();
  const primaryLabel = formatVolumeCompact(profile.primaryContainerMl, profile.unit);
  await ensureChannelAndCategories(primaryLabel);

  try {
    await notifee.cancelTriggerNotification(SUMMARY_TRIGGER_ID);
  } catch {
    // Ignore when no previous summary trigger exists.
  }

  const summaryDate = calculateEndOfDaySummaryTime(referenceNow, profile);
  const triggerTime = summaryDate.getTime();
  if (triggerTime <= referenceNow.getTime()) {
    return;
  }

  const { title, body } = buildEndOfDaySummaryCopy({
    consumedEffectiveMl: pacing.consumedEffectiveMl,
    totalGoalMl: pacing.totalGoalMl,
    unit: profile.unit,
    streakDays,
  });

  await createTriggerWithExactFallback(
    {
      id: SUMMARY_TRIGGER_ID,
      title,
      body,
      data: {
        deepLink: 'hydrapace://history',
      },
      android: {
        channelId: SUMMARY_CHANNEL_ID,
        importance: AndroidImportance.DEFAULT,
        sound: NOTIFICATION_SOUND,
        pressAction: { id: 'default' },
      },
    },
    triggerTime
  );
}

export async function scheduleExactPacingReminder(
  input: ScheduleReminderInput
): Promise<ScheduledReminderSummary | null> {
  const { plan, profile, pacing } = input;
  const primaryLabel = formatVolumeCompact(profile.primaryContainerMl, profile.unit);
  await ensureChannelAndCategories(primaryLabel);

  try {
    await notifee.cancelTriggerNotification(PACING_TRIGGER_ID);
  } catch {
    // Ignore when no previous trigger exists.
  }

  await scheduleEndOfDaySummaryNotification({
    profile,
    pacing,
    streakDays: input.streakDays ?? 0,
  });

  if (!plan.scheduledAt) {
    lastScheduled = null;
    return null;
  }

  const fireDate = new Date(plan.scheduledAt);
  const triggerTime = fireDate.getTime();
  if (triggerTime <= Date.now()) {
    lastScheduled = null;
    return null;
  }

  const copyWindow = resolveWindowAtTimestamp(fireDate, profile);
  const targetWin = pacing.windows.find((w) => w.name === copyWindow);
  const { title, body } = buildAquariumNotificationCopy({
    window: copyWindow,
    primaryContainerMl: profile.primaryContainerMl,
    remainingWindowMl: targetWin ? targetWin.deficitMl : pacing.remainingGoalMl,
    unit: profile.unit,
    cutoffTime: pacing.cutoffTime,
  });
  const deepLink = `hydrapace://log?amount=${profile.primaryContainerMl}&beverage=water&source=notification`;

  const notification = {
    id: PACING_TRIGGER_ID,
    title,
    body,
    data: {
      deepLink,
    },
    android: {
      channelId: PACING_CHANNEL_ID,
      importance: AndroidImportance.HIGH,
      sound: NOTIFICATION_SOUND,
      pressAction: { id: 'default' },
      actions: [
        {
          title: `+ ${primaryLabel}`,
          pressAction: { id: ACTION_LOG_PRIMARY },
        },
        {
          title: 'Snooze 30m',
          pressAction: { id: ACTION_SNOOZE_30M },
        },
      ],
    },
    ios: {
      categoryId: PACING_CATEGORY_ID,
    },
  };

  const scheduled = await createTriggerWithExactFallback(notification, triggerTime);
  if (!scheduled) {
    lastScheduled = null;
    return null;
  }

  lastScheduled = {
    scheduledAt: plan.scheduledAt,
    title,
    body,
    primaryActionLabel: `+ ${primaryLabel}`,
    reason: plan.reason,
    sound: NOTIFICATION_SOUND,
  };
  return lastScheduled;
}

export function getLastScheduledReminder(): ScheduledReminderSummary | null {
  return lastScheduled;
}

async function handleBackgroundEvent(event: Event): Promise<void> {
  const { type, detail } = event;
  const repo = await getHydraRepository();
  const now = new Date();
  const profile = await repo.getProfile();
  const reminderState = await repo.getReminderState();
  const allLogs = await repo.listDrinkLogs();
  const todayLogs = filterLogsForDate(allLogs, toLocalDateKey(now));
  const goal = calculateDynamicGoal({
    weightKg: profile.weightKg,
    isPro: profile.isPro,
    dailyHighCelsius: null,
    workoutMinutes: 0,
  });

  let nextBackoff: BackoffState = {
    consecutiveIgnores: reminderState.consecutiveIgnores,
    intervalMultiplier: reminderState.intervalMultiplier,
    pausedUntilWindow: reminderState.pausedUntilWindow,
  };
  let snoozeUntil: Date | null = null;
  let updatedTodayLogs = todayLogs;

  const actionId = detail.pressAction?.id;
  if (type === EventType.ACTION_PRESS && actionId === ACTION_LOG_PRIMARY) {
    const newLog = createDrinkLogRecord({
      id: createUniqueId(),
      timestamp: now.toISOString(),
      beverageType: 'water',
      rawVolumeMl: profile.primaryContainerMl,
      source: 'notification',
    });
    await repo.insertDrinkLog(newLog);
    updatedTodayLogs = [newLog, ...todayLogs];
    nextBackoff = reduceBackoffEvent(nextBackoff, { type: 'DRINK_LOGGED' });
  } else if (type === EventType.ACTION_PRESS && actionId === ACTION_SNOOZE_30M) {
    snoozeUntil = new Date(now.getTime() + 30 * 60_000);
    nextBackoff = reduceBackoffEvent(nextBackoff, { type: 'NOTIFICATION_SNOOZED' });
  } else if (type === EventType.DISMISSED) {
    const currentPacing = evaluatePacingStatus({
      now,
      profile,
      totalGoalMl: goal.totalGoalMl,
      todayLogs,
    });
    nextBackoff = reduceBackoffEvent(nextBackoff, {
      type: 'NOTIFICATION_IGNORED',
      nextWindow: currentPacing.nextWindowName,
    });
  } else {
    return;
  }

  if (detail.notification?.id) {
    await notifee.cancelNotification(detail.notification.id);
  }

  const nextPacing = evaluatePacingStatus({
    now,
    profile,
    totalGoalMl: goal.totalGoalMl,
    todayLogs: updatedTodayLogs,
  });
  const nextPlan = calculateNextReminder({
    now,
    profile,
    totalGoalMl: goal.totalGoalMl,
    todayLogs: updatedTodayLogs,
    backoffState: nextBackoff,
    snoozeUntil,
  });

  await repo.saveReminderState({
    ...nextBackoff,
    snoozeUntil: snoozeUntil ? snoozeUntil.toISOString() : null,
    lastScheduledAt: nextPlan.scheduledAt,
    lastReason: nextPlan.reason,
  });

  const summaries = buildDailySummaries({
    logs: allLogs,
    dailyGoalMl: goal.totalGoalMl,
    endDate: now,
    daysCount: 30,
  });
  const streak = evaluateStreakHistory(
    summaries.map((s) => ({
      date: s.date,
      effectiveVolumeMl: s.effectiveVolumeMl,
      goalMl: s.goalMl,
    })),
    profile.streakFreezes
  );

  await persistWidgetSnapshot(
    buildWidgetSnapshot({
      now,
      profile,
      pacing: nextPacing,
      nextReminder: nextPlan,
      streakDays: streak.currentStreak,
    })
  );

  await scheduleExactPacingReminder({
    plan: nextPlan,
    profile,
    pacing: nextPacing,
    streakDays: streak.currentStreak,
  });
  await scheduleEndOfDaySummaryNotification({
    profile,
    pacing: nextPacing,
    streakDays: streak.currentStreak,
    now,
  });
}

export function registerBackgroundNotificationHandler(): void {
  if (handlerRegistered) return;
  handlerRegistered = true;
  try {
    notifee.onBackgroundEvent(handleBackgroundEvent);
  } catch {
    handlerRegistered = false;
  }
}

export function registerForegroundNotificationHandler(
  onDeepLink: (url: string) => void
): () => void {
  try {
    return notifee.onForegroundEvent((event: Event) => {
      if (event.type === EventType.PRESS) {
        const deepLink = event.detail.notification?.data?.deepLink;
        if (typeof deepLink === 'string' && deepLink.length > 0) {
          onDeepLink(deepLink);
        }
      }
    });
  } catch {
    return () => {};
  }
}

export async function consumeInitialNotificationDeepLink(): Promise<string | null> {
  try {
    const initial = await notifee.getInitialNotification();
    const deepLink = initial?.notification?.data?.deepLink;
    if (typeof deepLink === 'string' && deepLink.length > 0) {
      return deepLink;
    }
    return null;
  } catch {
    return null;
  }
}

export async function checkAndroidAlarmDiagnostics(): Promise<AndroidAlarmDiagnostics> {
  if (Platform.OS !== 'android') {
    try {
      const settings = await notifee.getNotificationSettings();
      return {
        platform: 'ios',
        exactAlarmAllowed: true,
        batteryOptimizationIgnored: true,
        notificationsAllowed: settings.authorizationStatus >= AuthorizationStatus.AUTHORIZED,
        bootReceiverRegistered: true,
      };
    } catch {
      return {
        platform: 'ios',
        exactAlarmAllowed: true,
        batteryOptimizationIgnored: true,
        notificationsAllowed: false,
        bootReceiverRegistered: true,
      };
    }
  }
  try {
    const settings = await notifee.getNotificationSettings();
    const batteryOptimized = await notifee.isBatteryOptimizationEnabled();
    return {
      platform: 'android',
      exactAlarmAllowed: settings.android.alarm === 1,
      batteryOptimizationIgnored: !batteryOptimized,
      notificationsAllowed: settings.authorizationStatus >= AuthorizationStatus.AUTHORIZED,
      bootReceiverRegistered: true,
    };
  } catch {
    return {
      platform: 'android',
      exactAlarmAllowed: false,
      batteryOptimizationIgnored: false,
      notificationsAllowed: false,
      bootReceiverRegistered: true,
    };
  }
}

export async function openExactAlarmSettings(): Promise<void> {
  if (Platform.OS === 'android') {
    try {
      await notifee.openAlarmPermissionSettings();
    } catch {
      // Settings screen may not be supported on older Android OEM builds.
    }
  }
}

export async function openBatteryOptimizationSettings(): Promise<void> {
  if (Platform.OS === 'android') {
    try {
      await notifee.openBatteryOptimizationSettings();
    } catch {
      // Settings screen may not be supported on older Android OEM builds.
    }
  }
}
