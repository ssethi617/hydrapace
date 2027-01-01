import {
  buildAquariumNotificationCopy,
  buildEndOfDaySummaryCopy,
  calculateEndOfDaySummaryTime,
  formatVolumeCompact,
  resolveWindowAtTimestamp,
  type PacingEvaluation,
  type UserProfile,
} from '@/domain';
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
const NOTIFICATION_SOUND = 'hydra_chime';

let lastScheduled: ScheduledReminderSummary | null = null;
let simulatedPermissionGranted = true;
let simulatedExactAlarm = true;
let simulatedBatteryIgnored = true;

export async function requestNotificationPermissions(): Promise<NotificationPermissionResult> {
  simulatedPermissionGranted = true;
  return { granted: true };
}

export async function scheduleEndOfDaySummaryNotification(params: {
  profile: UserProfile;
  pacing: PacingEvaluation;
  streakDays: number;
  now?: Date;
}): Promise<void> {
  const referenceNow = params.now ?? new Date();
  calculateEndOfDaySummaryTime(referenceNow, params.profile);
  buildEndOfDaySummaryCopy({
    consumedEffectiveMl: params.pacing.consumedEffectiveMl,
    totalGoalMl: params.pacing.totalGoalMl,
    unit: params.profile.unit,
    streakDays: params.streakDays,
  });
}

export async function scheduleExactPacingReminder(
  input: ScheduleReminderInput
): Promise<ScheduledReminderSummary | null> {
  const { plan, profile, pacing } = input;
  await scheduleEndOfDaySummaryNotification({
    profile,
    pacing,
    streakDays: input.streakDays ?? 0,
  });
  if (!plan.scheduledAt) {
    lastScheduled = null;
    return null;
  }
  const primaryLabel = formatVolumeCompact(profile.primaryContainerMl, profile.unit);
  const copyWindow = resolveWindowAtTimestamp(new Date(plan.scheduledAt), profile);
  const targetWin = pacing.windows.find((w) => w.name === copyWindow);
  const { title, body } = buildAquariumNotificationCopy({
    window: copyWindow,
    primaryContainerMl: profile.primaryContainerMl,
    remainingWindowMl: targetWin ? targetWin.deficitMl : pacing.remainingGoalMl,
    unit: profile.unit,
    cutoffTime: pacing.cutoffTime,
  });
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

export function registerBackgroundNotificationHandler(): void {
  // Web preview uses interactive notification controls in Settings instead of headless OS events.
}

export function registerForegroundNotificationHandler(_onDeepLink: (url: string) => void): () => void {
  return () => {};
}

export async function consumeInitialNotificationDeepLink(): Promise<string | null> {
  return null;
}

export async function checkAndroidAlarmDiagnostics(): Promise<AndroidAlarmDiagnostics> {
  return {
    platform: 'web',
    exactAlarmAllowed: simulatedExactAlarm,
    batteryOptimizationIgnored: simulatedBatteryIgnored,
    notificationsAllowed: simulatedPermissionGranted,
    bootReceiverRegistered: true,
  };
}

export async function openExactAlarmSettings(): Promise<void> {
  simulatedExactAlarm = true;
}

export async function openBatteryOptimizationSettings(): Promise<void> {
  simulatedBatteryIgnored = true;
}
