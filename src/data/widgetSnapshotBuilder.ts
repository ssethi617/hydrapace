import {
  formatIsoClockTime,
  resolveFishTier,
  type NextReminderPlan,
  type PacingEvaluation,
  type UserProfile,
  type WidgetSnapshot,
} from '@/domain';

export const IOS_APP_GROUP_ID = 'group.com.hydrapace.app';
export const WIDGET_SNAPSHOT_KEY = 'hydrapace_widget_snapshot';

export function buildWidgetSnapshot(params: {
  now: Date;
  profile: UserProfile;
  pacing: PacingEvaluation;
  nextReminder: NextReminderPlan;
  streakDays?: number;
}): WidgetSnapshot {
  const { now, profile, pacing, nextReminder, streakDays = 0 } = params;
  const activeWindow = pacing.activeWindow
    ? pacing.windows.find((w) => w.name === pacing.activeWindow)
    : undefined;
  const safeStreak = Math.max(0, Math.floor(streakDays));

  return {
    updatedAt: now.toISOString(),
    effectiveVolumeMl: pacing.consumedEffectiveMl,
    goalMl: pacing.totalGoalMl,
    percentComplete: Math.min(100, Math.round((pacing.consumedEffectiveMl / pacing.totalGoalMl) * 100)),
    primaryContainerMl: profile.primaryContainerMl,
    unit: profile.unit,
    activeWindowLabel: activeWindow ? activeWindow.label : pacing.phase === 'cutoff' ? 'Bedtime Cutoff' : 'Rest Window',
    activeWindowRemainingMl: activeWindow ? activeWindow.deficitMl : 0,
    nextReminderTime: nextReminder.scheduledAt ? formatIsoClockTime(nextReminder.scheduledAt) : null,
    cutoffTime: pacing.cutoffTime,
    paceState: pacing.paceState,
    streakDays: safeStreak,
    isSleepMode: pacing.phase === 'cutoff' || pacing.phase === 'sleep',
    fishTier: resolveFishTier(safeStreak),
    tankTheme: profile.tankTheme,
  };
}
