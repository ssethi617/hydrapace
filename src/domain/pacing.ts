import { sumRawEffectiveDeltaMl } from './beverage';
import type {
  BackoffState,
  DrinkLog,
  NextReminderPlan,
  PaceState,
  PacingEvaluation,
  PacingWindowName,
  SchedulePhase,
  UserProfile,
  WindowProgress,
  WindowSchedule,
} from './types';

export const MINUTES_PER_DAY = 1440;
export const WINDOW_ORDER: readonly PacingWindowName[] = ['morning', 'afternoon', 'evening'] as const;
const WINDOW_LABELS: Record<PacingWindowName, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
};

const WINDOW_SHARES: Record<PacingWindowName, number> = {
  morning: 0.4,
  afternoon: 0.4,
  evening: 0.2,
};

export const MIN_REMINDER_INTERVAL_MINUTES = 25;
export const MAX_REMINDER_INTERVAL_MINUTES = 180;
export const DEFAULT_REMINDER_INTERVAL_MINUTES = 60;

export function parseTimeToMinutes(hhmm: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) {
    return 420;
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return 420;
  }
  return hours * 60 + minutes;
}

export function formatMinutesToTime(minutes: number): string {
  const normalized = ((Math.round(minutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

export function computeCutoffMinutes(bedtime: string, cutoffMinutesBeforeBed: number): number {
  const bedMins = parseTimeToMinutes(bedtime);
  const safeCutoffOffset = Math.max(0, Math.min(360, Math.round(cutoffMinutesBeforeBed)));
  return ((bedMins - safeCutoffOffset) % MINUTES_PER_DAY + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

function getRelativeDaySpan(wakeMinutes: number, bedMinutes: number, cutoffMinutes: number): {
  activeSpan: number;
  awakeSpan: number;
} {
  const awakeSpanRaw = ((bedMinutes - wakeMinutes) % MINUTES_PER_DAY + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const awakeSpan = awakeSpanRaw === 0 ? 960 : awakeSpanRaw;
  const cutoffSpanRaw = ((cutoffMinutes - wakeMinutes) % MINUTES_PER_DAY + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const activeSpan = cutoffSpanRaw > 0 && cutoffSpanRaw <= awakeSpan ? cutoffSpanRaw : Math.max(180, awakeSpan - 120);
  return { activeSpan, awakeSpan };
}

function getRelativeMinutesFromWake(minutesOfDay: number, wakeMinutes: number): number {
  return ((minutesOfDay - wakeMinutes) % MINUTES_PER_DAY + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

export function getNextWindowName(current: PacingWindowName): PacingWindowName | null {
  if (current === 'morning') return 'afternoon';
  if (current === 'afternoon') return 'evening';
  return null;
}

export function computePacingWindows(
  profile: Pick<UserProfile, 'wakeTime' | 'bedtime' | 'cutoffMinutesBeforeBed'>,
  totalGoalMl: number
): WindowSchedule[] {
  const wakeMinutes = parseTimeToMinutes(profile.wakeTime);
  const bedMinutes = parseTimeToMinutes(profile.bedtime);
  const cutoffMinutes = computeCutoffMinutes(profile.bedtime, profile.cutoffMinutesBeforeBed);
  const { activeSpan } = getRelativeDaySpan(wakeMinutes, bedMinutes, cutoffMinutes);
  const safeGoal = Math.max(100, Math.round(totalGoalMl));

  const morningDuration = Math.round(activeSpan * WINDOW_SHARES.morning);
  const afternoonDuration = Math.round(activeSpan * WINDOW_SHARES.afternoon);

  const morningStart = wakeMinutes;
  const morningEnd = (wakeMinutes + morningDuration) % MINUTES_PER_DAY;
  const afternoonEnd = (wakeMinutes + morningDuration + afternoonDuration) % MINUTES_PER_DAY;
  const eveningEnd = (wakeMinutes + activeSpan) % MINUTES_PER_DAY;

  const morningTarget = Math.round(safeGoal * WINDOW_SHARES.morning);
  const afternoonTarget = Math.round(safeGoal * WINDOW_SHARES.afternoon);
  const eveningTarget = safeGoal - morningTarget - afternoonTarget;

  return [
    {
      name: 'morning',
      label: WINDOW_LABELS.morning,
      share: WINDOW_SHARES.morning,
      startMinutes: morningStart,
      endMinutes: morningEnd,
      startTime: formatMinutesToTime(morningStart),
      endTime: formatMinutesToTime(morningEnd),
      targetMl: morningTarget,
    },
    {
      name: 'afternoon',
      label: WINDOW_LABELS.afternoon,
      share: WINDOW_SHARES.afternoon,
      startMinutes: morningEnd,
      endMinutes: afternoonEnd,
      startTime: formatMinutesToTime(morningEnd),
      endTime: formatMinutesToTime(afternoonEnd),
      targetMl: afternoonTarget,
    },
    {
      name: 'evening',
      label: WINDOW_LABELS.evening,
      share: WINDOW_SHARES.evening,
      startMinutes: afternoonEnd,
      endMinutes: eveningEnd,
      startTime: formatMinutesToTime(afternoonEnd),
      endTime: formatMinutesToTime(eveningEnd),
      targetMl: eveningTarget,
    },
  ];
}

function classifyLogToWindow(
  logTimestamp: string,
  wakeMinutes: number,
  morningEndOffset: number,
  afternoonEndOffset: number
): PacingWindowName {
  const date = new Date(logTimestamp);
  const mins = date.getHours() * 60 + date.getMinutes();
  const rel = getRelativeMinutesFromWake(mins, wakeMinutes);
  if (rel < morningEndOffset) return 'morning';
  if (rel < afternoonEndOffset) return 'afternoon';
  return 'evening';
}

export function resolveWindowAtTimestamp(
  fireDate: Date,
  profile: Pick<UserProfile, 'wakeTime' | 'bedtime' | 'cutoffMinutesBeforeBed'>
): PacingWindowName {
  const wakeMinutes = parseTimeToMinutes(profile.wakeTime);
  const bedMinutes = parseTimeToMinutes(profile.bedtime);
  const cutoffMinutes = computeCutoffMinutes(profile.bedtime, profile.cutoffMinutesBeforeBed);
  const { activeSpan } = getRelativeDaySpan(wakeMinutes, bedMinutes, cutoffMinutes);
  const morningDuration = Math.round(activeSpan * WINDOW_SHARES.morning);
  const afternoonDuration = Math.round(activeSpan * WINDOW_SHARES.afternoon);
  const fireMinutes = fireDate.getHours() * 60 + fireDate.getMinutes();
  const rel = getRelativeMinutesFromWake(fireMinutes, wakeMinutes);
  if (rel < morningDuration) return 'morning';
  if (rel < morningDuration + afternoonDuration) return 'afternoon';
  return 'evening';
}

export function computeNextMorningWakeDate(
  now: Date,
  profile: Pick<UserProfile, 'wakeTime'>
): Date {
  const wakeMinutes = parseTimeToMinutes(profile.wakeTime);
  const targetMinutes = (wakeMinutes + 15) % MINUTES_PER_DAY;
  const hours = Math.floor(targetMinutes / 60);
  const minutes = targetMinutes % 60;
  const candidate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    hours,
    minutes,
    0,
    0
  );
  if (candidate.getTime() > now.getTime()) {
    return candidate;
  }
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    hours,
    minutes,
    0,
    0
  );
}

export function calculateEndOfDaySummaryTime(
  now: Date,
  profile: Pick<UserProfile, 'bedtime' | 'cutoffMinutesBeforeBed'>
): Date {
  const cutoffMinutes = computeCutoffMinutes(profile.bedtime, profile.cutoffMinutesBeforeBed);
  const summaryMinutes = ((cutoffMinutes - 15) % MINUTES_PER_DAY + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hours = Math.floor(summaryMinutes / 60);
  const minutes = summaryMinutes % 60;
  const candidate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    hours,
    minutes,
    0,
    0
  );
  if (candidate.getTime() > now.getTime()) {
    return candidate;
  }
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    hours,
    minutes,
    0,
    0
  );
}

export function evaluatePacingStatus(params: {
  now: Date;
  profile: Pick<UserProfile, 'wakeTime' | 'bedtime' | 'cutoffMinutesBeforeBed'>;
  totalGoalMl: number;
  todayLogs: ReadonlyArray<Pick<DrinkLog, 'timestamp' | 'effectiveVolumeMl'>>;
}): PacingEvaluation {
  const { now, profile, todayLogs } = params;
  const safeGoal = Math.max(100, Math.round(params.totalGoalMl));
  const wakeMinutes = parseTimeToMinutes(profile.wakeTime);
  const bedMinutes = parseTimeToMinutes(profile.bedtime);
  const cutoffMinutes = computeCutoffMinutes(profile.bedtime, profile.cutoffMinutesBeforeBed);
  const { activeSpan, awakeSpan } = getRelativeDaySpan(wakeMinutes, bedMinutes, cutoffMinutes);
  const windows = computePacingWindows(profile, safeGoal);

  const morningDuration = Math.round(activeSpan * WINDOW_SHARES.morning);
  const afternoonDuration = Math.round(activeSpan * WINDOW_SHARES.afternoon);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const relNow = getRelativeMinutesFromWake(nowMinutes, wakeMinutes);

  let phase: SchedulePhase;
  if (relNow < morningDuration) {
    phase = 'morning';
  } else if (relNow < morningDuration + afternoonDuration) {
    phase = 'afternoon';
  } else if (relNow < activeSpan) {
    phase = 'evening';
  } else if (relNow < awakeSpan) {
    phase = 'cutoff';
  } else {
    phase = 'sleep';
  }

  const activeWindow: PacingWindowName | null =
    phase === 'morning' || phase === 'afternoon' || phase === 'evening' ? phase : null;

  const buckets: Record<PacingWindowName, number> = {
    morning: 0,
    afternoon: 0,
    evening: 0,
  };

  for (const log of todayLogs) {
    const bucket = classifyLogToWindow(
      log.timestamp,
      wakeMinutes,
      morningDuration,
      morningDuration + afternoonDuration
    );
    buckets[bucket] += log.effectiveVolumeMl;
  }

  const windowProgress: WindowProgress[] = windows.map((w, idx) => {
    const consumedMl = Math.max(0, buckets[w.name]);
    const deficitMl = Math.max(0, w.targetMl - consumedMl);
    const completionRatio = Math.min(1, consumedMl / w.targetMl);
    const activeIdx = activeWindow ? WINDOW_ORDER.indexOf(activeWindow) : 3;

    let status: WindowProgress['status'];
    if (consumedMl >= w.targetMl) {
      status = 'met';
    } else if (idx < activeIdx) {
      status = 'missed';
    } else if (idx === activeIdx) {
      status = 'active';
    } else {
      status = 'upcoming';
    }

    return {
      ...w,
      consumedMl,
      deficitMl,
      completionRatio,
      status,
    };
  });

  const rawSignedDeltaMl = sumRawEffectiveDeltaMl(todayLogs);
  const consumedEffectiveMl = Math.max(0, rawSignedDeltaMl);
  const remainingGoalMl = Math.max(0, safeGoal - consumedEffectiveMl);

  const dayProgressRatio =
    phase === 'cutoff' || phase === 'sleep' ? 1 : Math.min(1, Math.max(0, relNow / activeSpan));
  const expectedByNowMl = Math.round(safeGoal * dayProgressRatio);

  let paceState: PaceState;
  if (consumedEffectiveMl >= safeGoal) {
    paceState = 'complete';
  } else if (phase === 'cutoff' || phase === 'sleep') {
    paceState = 'cutoff';
  } else if (consumedEffectiveMl >= expectedByNowMl + Math.round(safeGoal * 0.05)) {
    paceState = 'ahead';
  } else if (consumedEffectiveMl + Math.round(safeGoal * 0.1) < expectedByNowMl) {
    paceState = 'behind';
  } else {
    paceState = 'on_track';
  }

  const nextWindowName = activeWindow ? getNextWindowName(activeWindow) : null;

  return {
    phase,
    activeWindow,
    cutoffMinutes,
    cutoffTime: formatMinutesToTime(cutoffMinutes),
    totalGoalMl: safeGoal,
    consumedEffectiveMl,
    rawSignedDeltaMl,
    remainingGoalMl,
    expectedByNowMl,
    paceState,
    dayProgressRatio,
    windows: windowProgress,
    nextWindowName,
  };
}

function buildFutureDate(now: Date, minutesFromNow: number): Date {
  return new Date(now.getTime() + Math.round(minutesFromNow) * 60_000);
}

export function calculateNextReminder(params: {
  now: Date;
  profile: Pick<UserProfile, 'wakeTime' | 'bedtime' | 'cutoffMinutesBeforeBed' | 'primaryContainerMl'>;
  totalGoalMl: number;
  todayLogs: ReadonlyArray<Pick<DrinkLog, 'timestamp' | 'effectiveVolumeMl'>>;
  backoffState: BackoffState;
  snoozeUntil?: Date | null;
}): NextReminderPlan {
  const { now, profile, todayLogs, backoffState, snoozeUntil } = params;
  const evaluation = evaluatePacingStatus({
    now,
    profile,
    totalGoalMl: params.totalGoalMl,
    todayLogs,
  });

  const scheduleNextMorning = (): NextReminderPlan => {
    const nextMorning = computeNextMorningWakeDate(now, profile);
    return {
      scheduledAt: nextMorning.toISOString(),
      delayMinutes: Math.max(15, Math.round((nextMorning.getTime() - now.getTime()) / 60_000)),
      targetWindow: 'morning',
      reason: 'next_morning_wakeup',
      intervalMinutes: null,
    };
  };

  if (evaluation.remainingGoalMl <= 0) {
    return scheduleNextMorning();
  }

  const wakeMinutes = parseTimeToMinutes(profile.wakeTime);
  const bedMinutes = parseTimeToMinutes(profile.bedtime);
  const cutoffMinutes = computeCutoffMinutes(profile.bedtime, profile.cutoffMinutesBeforeBed);
  const { activeSpan } = getRelativeDaySpan(wakeMinutes, bedMinutes, cutoffMinutes);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const relNow = getRelativeMinutesFromWake(nowMinutes, wakeMinutes);
  const minutesUntilCutoff = activeSpan - relNow;

  if (evaluation.phase === 'cutoff' || evaluation.phase === 'sleep') {
    return scheduleNextMorning();
  }

  const activeWindow = evaluation.phase;
  const activeIdx = WINDOW_ORDER.indexOf(activeWindow);
  const morningDuration = Math.round(activeSpan * WINDOW_SHARES.morning);
  const afternoonDuration = Math.round(activeSpan * WINDOW_SHARES.afternoon);
  const windowEndOffset =
    activeIdx === 0 ? morningDuration : activeIdx === 1 ? morningDuration + afternoonDuration : activeSpan;
  const minutesLeftInWindow = Math.max(0, windowEndOffset - relNow);

  const scheduleAtNextWindow = (
    reason: 'backoff_paused_until_next_window' | 'window_target_met_wait_next'
  ): NextReminderPlan => {
    if (!evaluation.nextWindowName) {
      return scheduleNextMorning();
    }
    const delay = Math.max(15, minutesLeftInWindow + 5);
    if (delay >= minutesUntilCutoff) {
      return scheduleNextMorning();
    }
    const scheduledDate = buildFutureDate(now, delay);
    const scheduledAt = scheduledDate.toISOString();
    return {
      scheduledAt,
      delayMinutes: delay,
      targetWindow: resolveWindowAtTimestamp(new Date(scheduledAt), profile),
      reason,
      intervalMinutes: delay,
    };
  };

  if (backoffState.pausedUntilWindow && backoffState.pausedUntilWindow !== activeWindow) {
    return scheduleAtNextWindow('backoff_paused_until_next_window');
  }

  if (snoozeUntil && snoozeUntil.getTime() > now.getTime()) {
    const snoozeDelay = Math.ceil((snoozeUntil.getTime() - now.getTime()) / 60_000);
    if (snoozeDelay >= minutesUntilCutoff) {
      return scheduleNextMorning();
    }
    const scheduledAt = snoozeUntil.toISOString();
    return {
      scheduledAt,
      delayMinutes: snoozeDelay,
      targetWindow: resolveWindowAtTimestamp(new Date(scheduledAt), profile),
      reason: 'snoozed',
      intervalMinutes: snoozeDelay,
    };
  }

  const remainingWindowDeficit = evaluation.windows[activeIdx]!.deficitMl;
  if (remainingWindowDeficit <= 0) {
    return scheduleAtNextWindow('window_target_met_wait_next');
  }

  const servingMl = Math.max(200, Math.min(profile.primaryContainerMl, 500));
  const servingsRemaining = Math.max(1, Math.ceil(remainingWindowDeficit / servingMl));
  const baseSpacing = Math.round(minutesLeftInWindow / servingsRemaining);
  const clampedBase = Math.min(
    MAX_REMINDER_INTERVAL_MINUTES,
    Math.max(MIN_REMINDER_INTERVAL_MINUTES, baseSpacing)
  );

  const adjustedInterval = Math.min(
    MAX_REMINDER_INTERVAL_MINUTES,
    clampedBase * Math.max(1, backoffState.intervalMultiplier)
  );

  const recentDrinkDelay = computeRecentDrinkCooldownMinutes(todayLogs, now, adjustedInterval);
  const chosenDelay = Math.max(adjustedInterval, recentDrinkDelay);

  if (chosenDelay >= minutesUntilCutoff) {
    const safeBeforeCutoff = minutesUntilCutoff - 15;
    if (safeBeforeCutoff >= MIN_REMINDER_INTERVAL_MINUTES) {
      const scheduledDate = buildFutureDate(now, safeBeforeCutoff);
      const scheduledAt = scheduledDate.toISOString();
      return {
        scheduledAt,
        delayMinutes: safeBeforeCutoff,
        targetWindow: resolveWindowAtTimestamp(new Date(scheduledAt), profile),
        reason: 'window_pacing',
        intervalMinutes: adjustedInterval,
      };
    }
    return scheduleNextMorning();
  }

  const scheduledDate = buildFutureDate(now, chosenDelay);
  const scheduledAt = scheduledDate.toISOString();
  return {
    scheduledAt,
    delayMinutes: chosenDelay,
    targetWindow: resolveWindowAtTimestamp(new Date(scheduledAt), profile),
    reason: 'window_pacing',
    intervalMinutes: adjustedInterval,
  };
}

function computeRecentDrinkCooldownMinutes(
  todayLogs: ReadonlyArray<Pick<DrinkLog, 'timestamp' | 'effectiveVolumeMl'>>,
  now: Date,
  targetInterval: number
): number {
  let latestPositiveMs = -1;
  for (const log of todayLogs) {
    if (log.effectiveVolumeMl <= 0) continue;
    const ms = new Date(log.timestamp).getTime();
    if (ms <= now.getTime() && ms > latestPositiveMs) {
      latestPositiveMs = ms;
    }
  }
  if (latestPositiveMs < 0) {
    return MIN_REMINDER_INTERVAL_MINUTES;
  }
  const minutesSinceLast = Math.floor((now.getTime() - latestPositiveMs) / 60_000);
  return Math.max(MIN_REMINDER_INTERVAL_MINUTES, targetInterval - minutesSinceLast);
}
