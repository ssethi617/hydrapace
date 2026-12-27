import type { BackoffEvent, BackoffState, EvaluatedStreakDay, StreakDayInput, StreakEvaluation } from './types';

export const MAX_INTERVAL_MULTIPLIER = 4;
export const IGNORE_THRESHOLD_FOR_BACKOFF = 2;
export const DAYS_PER_STREAK_FREEZE = 7;
export const MAX_STREAK_FREEZES = 2;

export function createInitialBackoffState(): BackoffState {
  return {
    consecutiveIgnores: 0,
    intervalMultiplier: 1,
    pausedUntilWindow: null,
  };
}

export function reduceBackoffEvent(state: BackoffState, event: BackoffEvent): BackoffState {
  switch (event.type) {
    case 'DRINK_LOGGED':
      return createInitialBackoffState();
    case 'NOTIFICATION_SNOOZED':
      return {
        ...state,
        consecutiveIgnores: 0,
        pausedUntilWindow: null,
      };
    case 'WINDOW_CHANGED':
      if (state.pausedUntilWindow === event.currentWindow) {
        return {
          ...state,
          pausedUntilWindow: null,
        };
      }
      return state;
    case 'NOTIFICATION_IGNORED': {
      const nextIgnores = state.consecutiveIgnores + 1;
      if (nextIgnores >= IGNORE_THRESHOLD_FOR_BACKOFF) {
        return {
          consecutiveIgnores: nextIgnores,
          intervalMultiplier: Math.min(MAX_INTERVAL_MULTIPLIER, state.intervalMultiplier * 2),
          pausedUntilWindow: event.nextWindow,
        };
      }
      return {
        ...state,
        consecutiveIgnores: nextIgnores,
      };
    }
  }
}

export function evaluateStreakHistory(
  daysChronological: ReadonlyArray<StreakDayInput>,
  initialFreezes?: number
): StreakEvaluation {
  let availableFreezes = Math.min(MAX_STREAK_FREEZES, Math.max(0, Math.floor(initialFreezes ?? 0)));
  let consecutiveMetForFreeze = 0;
  let runningStreak = 0;
  let longestStreak = 0;
  const evaluatedDays: EvaluatedStreakDay[] = [];

  for (const day of daysChronological) {
    const met = day.goalMl > 0 && day.effectiveVolumeMl >= day.goalMl;

    if (met) {
      runningStreak += 1;
      consecutiveMetForFreeze += 1;
      if (consecutiveMetForFreeze >= DAYS_PER_STREAK_FREEZE) {
        availableFreezes = Math.min(MAX_STREAK_FREEZES, availableFreezes + 1);
        consecutiveMetForFreeze = 0;
      }
      if (runningStreak > longestStreak) {
        longestStreak = runningStreak;
      }
      evaluatedDays.push({ ...day, met: true, frozen: false });
      continue;
    }

    if (runningStreak > 0 && availableFreezes > 0) {
      availableFreezes -= 1;
      evaluatedDays.push({ ...day, met: false, frozen: true });
      continue;
    }

    runningStreak = 0;
    consecutiveMetForFreeze = 0;
    evaluatedDays.push({ ...day, met: false, frozen: false });
  }

  return {
    currentStreak: runningStreak,
    longestStreak,
    availableFreezes,
    daysUntilNextFreeze: DAYS_PER_STREAK_FREEZE - consecutiveMetForFreeze,
    days: evaluatedDays,
  };
}
