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
  calculateDynamicGoal,
  calculateNextReminder,
  createDrinkLogRecord,
  evaluatePacingStatus,
  filterLogsForDate,
  formatVolumeCompact,
  reduceBackoffEvent,
  toLocalDateKey,
  type BackoffState,
} from '@/domain';
import { buildWidgetSnapshot, getHydraRepository, persistWidgetSnapshot } from '@/data';
import type {
  AndroidAlarmDiagnostics,
  NotificationPermissionResult,
  ScheduleReminderInput,
  ScheduledReminderSummary,
} from './types';

export const PACING_CHANNEL_ID = 'hydrapace-pacing';
export const PACING_CATEGORY_ID = 'hydrapace-pacing';
export const ACTION_LOG_PRIMARY = 'LOG_PRIMARY_CONTAINER';
export const ACTION_SNOOZE_30M = 'SNOOZE_30M';
const PACING_TRIGGER_ID = 'hydrapace-next-pacing-alarm';

let handlerRegistered = false;
let lastScheduled: ScheduledReminderSummary | null = null;

function createUniqueId(): string {
  return `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

async function ensureChannelAndCategories(primaryVolumeLabel: string): Promise<void> {
  if (Platform.OS === 'android') {
    await notifee.createChannel({
      id: PACING_CHANNEL_ID,
      name: 'Hydration Pacing',
      description: 'Context-aware hydration reminders ending before bedtime cutoff',
      importance: AndroidImportance.HIGH,
      sound: 'default',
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

  if (!plan.scheduledAt) {
    lastScheduled = null;
    return null;
  }

  const triggerTime = new Date(plan.scheduledAt).getTime();
  if (triggerTime <= Date.now()) {
    lastScheduled = null;
    return null;
  }

  const windowLabel = plan.targetWindow
    ? plan.targetWindow.charAt(0).toUpperCase() + plan.targetWindow.slice(1)
    : 'Daily';
  const remainingText = formatVolumeCompact(pacing.remainingGoalMl, profile.unit);
  const title = `${windowLabel} pace check-in`;
  const body = `${remainingText} remaining before ${pacing.cutoffTime} cutoff. Tap to log without opening the app.`;

  await notifee.createTriggerNotification(
    {
      id: PACING_TRIGGER_ID,
      title,
      body,
      android: {
        channelId: PACING_CHANNEL_ID,
        importance: AndroidImportance.HIGH,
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
    },
    {
      type: TriggerType.TIMESTAMP,
      timestamp: triggerTime,
      alarmManager: {
        type: AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE,
      },
    }
  );

  lastScheduled = {
    scheduledAt: plan.scheduledAt,
    title,
    body,
    primaryActionLabel: `+ ${primaryLabel}`,
    reason: plan.reason,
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

  await persistWidgetSnapshot(
    buildWidgetSnapshot({ now, profile, pacing: nextPacing, nextReminder: nextPlan })
  );

  await scheduleExactPacingReminder({ plan: nextPlan, profile, pacing: nextPacing });
}

export function registerBackgroundNotificationHandler(): void {
  if (handlerRegistered) return;
  handlerRegistered = true;
  notifee.onBackgroundEvent(handleBackgroundEvent);
}

export async function checkAndroidAlarmDiagnostics(): Promise<AndroidAlarmDiagnostics> {
  if (Platform.OS !== 'android') {
    const settings = await notifee.getNotificationSettings();
    return {
      platform: 'ios',
      exactAlarmAllowed: true,
      batteryOptimizationIgnored: true,
      notificationsAllowed: settings.authorizationStatus >= AuthorizationStatus.AUTHORIZED,
      bootReceiverRegistered: true,
    };
  }
  const settings = await notifee.getNotificationSettings();
  const batteryOptimized = await notifee.isBatteryOptimizationEnabled();
  return {
    platform: 'android',
    exactAlarmAllowed: settings.android.alarm === 1,
    batteryOptimizationIgnored: !batteryOptimized,
    notificationsAllowed: settings.authorizationStatus >= AuthorizationStatus.AUTHORIZED,
    bootReceiverRegistered: true,
  };
}

export async function openExactAlarmSettings(): Promise<void> {
  if (Platform.OS === 'android') {
    await notifee.openAlarmPermissionSettings();
  }
}

export async function openBatteryOptimizationSettings(): Promise<void> {
  if (Platform.OS === 'android') {
    await notifee.openBatteryOptimizationSettings();
  }
}
