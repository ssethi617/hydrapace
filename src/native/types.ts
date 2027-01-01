import type { NextReminderPlan, PacingEvaluation, UserProfile } from '@/domain';

export type NotificationActionType = 'log' | 'snooze' | 'ignore';

export interface AndroidAlarmDiagnostics {
  platform: 'android' | 'ios' | 'web';
  exactAlarmAllowed: boolean;
  batteryOptimizationIgnored: boolean;
  notificationsAllowed: boolean;
  bootReceiverRegistered: boolean;
}

export interface ScheduledReminderSummary {
  scheduledAt: string | null;
  title: string;
  body: string;
  primaryActionLabel: string;
  reason: NextReminderPlan['reason'];
  sound?: string;
}

export interface HealthSyncSummary {
  syncedAt: string;
  provider: 'HealthKit' | 'Health Connect' | 'Health Sync Simulator';
  uploadedCount: number;
  importedCount: number;
  skippedOwnSource: number;
  skippedDuplicate: number;
  workoutMinutesToday: number;
}

export interface WeatherForecastResult {
  highCelsius: number;
  fetchedDate: string;
  source: 'open-meteo' | 'cached' | 'offline-fallback';
  locationLabel: string;
}

export interface NotificationPermissionResult {
  granted: boolean;
}

export interface ScheduleReminderInput {
  plan: NextReminderPlan;
  profile: UserProfile;
  pacing: PacingEvaluation;
  streakDays?: number;
}
