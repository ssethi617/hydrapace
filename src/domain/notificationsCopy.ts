import { parseTimeToMinutes } from './pacing';
import type { NotificationCopyInput, NotificationCopyResult, UnitPreference } from './types';
import { formatClockTime, formatVolumeCompact } from './units';

function formatCompactCutoff(hhmm: string): string {
  const mins = parseTimeToMinutes(hhmm);
  if (mins % 60 === 0) {
    const h24 = Math.floor(mins / 60);
    const period = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12} ${period}`;
  }
  return formatClockTime(mins);
}

export function buildAquariumNotificationCopy(input: NotificationCopyInput): NotificationCopyResult {
  const primaryLabel = formatVolumeCompact(input.primaryContainerMl, input.unit);
  const remainingLabel = formatVolumeCompact(Math.max(0, input.remainingWindowMl), input.unit);
  const cutoffLabel = formatCompactCutoff(input.cutoffTime);

  switch (input.window) {
    case 'morning':
      return {
        title: 'Morning Reef Check-In',
        body: `Your fish need room to swim—pour ${primaryLabel} to clear your morning window! 🐠`,
      };
    case 'afternoon':
      return {
        title: 'Afternoon Top-Off',
        body: `Beat the 3 PM slump—your aquarium is waiting for an afternoon top-off ⚡ (${remainingLabel} left)`,
      };
    case 'evening':
      return {
        title: 'Evening Calm Pour',
        body: `One calm pour before your ${cutoffLabel} cutoff keeps your reef glowing 🌙`,
      };
    default:
      return {
        title: 'HydraPace Aquarium',
        body: `Pour ${primaryLabel} to keep your aquarium thriving before ${cutoffLabel} 🐠`,
      };
  }
}

export function buildEndOfDaySummaryCopy(params: {
  consumedEffectiveMl: number;
  totalGoalMl: number;
  unit: UnitPreference;
  streakDays: number;
}): NotificationCopyResult {
  const consumedLabel = formatVolumeCompact(Math.max(0, params.consumedEffectiveMl), params.unit);
  const goalLabel = formatVolumeCompact(Math.max(100, params.totalGoalMl), params.unit);
  const metGoal = params.consumedEffectiveMl >= params.totalGoalMl;
  const streakNote = params.streakDays > 0 ? ` · ${params.streakDays}-day streak` : '';

  return {
    title: metGoal ? 'Evening Reef Recap ✨' : 'Daily Hydration Summary',
    body: `Today: ${consumedLabel} / ${goalLabel}${streakNote}. Tap to review your pacing in History.`,
  };
}
