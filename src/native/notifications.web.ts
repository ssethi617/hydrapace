import { formatVolumeCompact } from '@/domain';
import type {
  AndroidAlarmDiagnostics,
  NotificationPermissionResult,
  ScheduleReminderInput,
  ScheduledReminderSummary,
} from './types';

let lastScheduled: ScheduledReminderSummary | null = null;
let simulatedPermissionGranted = true;
let simulatedExactAlarm = true;
let simulatedBatteryIgnored = true;

export async function requestNotificationPermissions(): Promise<NotificationPermissionResult> {
  simulatedPermissionGranted = true;
  return { granted: true };
}

export async function scheduleExactPacingReminder(
  input: ScheduleReminderInput
): Promise<ScheduledReminderSummary | null> {
  const { plan, profile, pacing } = input;
  if (!plan.scheduledAt) {
    lastScheduled = null;
    return null;
  }
  const primaryLabel = formatVolumeCompact(profile.primaryContainerMl, profile.unit);
  const windowLabel = plan.targetWindow
    ? plan.targetWindow.charAt(0).toUpperCase() + plan.targetWindow.slice(1)
    : 'Daily';
  lastScheduled = {
    scheduledAt: plan.scheduledAt,
    title: `${windowLabel} pace check-in`,
    body: `${formatVolumeCompact(pacing.remainingGoalMl, profile.unit)} remaining before ${pacing.cutoffTime} cutoff.`,
    primaryActionLabel: `+ ${primaryLabel}`,
    reason: plan.reason,
  };
  return lastScheduled;
}

export function getLastScheduledReminder(): ScheduledReminderSummary | null {
  return lastScheduled;
}

export function registerBackgroundNotificationHandler(): void {
  // Web preview uses interactive notification controls in Settings instead of headless OS events.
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
