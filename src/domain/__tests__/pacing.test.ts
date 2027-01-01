import {
  calculateEndOfDaySummaryTime,
  calculateNextReminder,
  computeCutoffMinutes,
  computeNextMorningWakeDate,
  computePacingWindows,
  evaluatePacingStatus,
  formatMinutesToTime,
  getNextWindowName,
  parseTimeToMinutes,
  resolveWindowAtTimestamp,
} from '@/domain/pacing';
import { createInitialBackoffState } from '@/domain/backoff';

const PROFILE = {
  wakeTime: '07:00',
  bedtime: '23:00',
  cutoffMinutesBeforeBed: 120,
  primaryContainerMl: 750,
};

function makeLocalDate(hours: number, minutes: number, dayOffset = 0): Date {
  return new Date(2026, 11, 27 + dayOffset, hours, minutes, 0, 0);
}

describe('pacing domain', () => {
  it('parses, formats, and wraps clock times safely', () => {
    expect(parseTimeToMinutes('07:30')).toBe(450);
    expect(parseTimeToMinutes('invalid')).toBe(420);
    expect(parseTimeToMinutes('25:99')).toBe(420);
    expect(formatMinutesToTime(450)).toBe('07:30');
    expect(formatMinutesToTime(-30)).toBe('23:30');
    expect(computeCutoffMinutes('23:00', 120)).toBe(21 * 60);
    expect(computeCutoffMinutes('01:00', 120)).toBe(23 * 60);
    expect(getNextWindowName('morning')).toBe('afternoon');
    expect(getNextWindowName('afternoon')).toBe('evening');
    expect(getNextWindowName('evening')).toBeNull();
  });

  it('resolves window at timestamp including overnight schedules', () => {
    // Standard 07:00–21:00 activeSpan=840m -> morning 07:00–12:36, afternoon 12:36–18:12, evening 18:12–21:00
    expect(resolveWindowAtTimestamp(makeLocalDate(9, 0), PROFILE)).toBe('morning');
    expect(resolveWindowAtTimestamp(makeLocalDate(12, 36), PROFILE)).toBe('afternoon');
    expect(resolveWindowAtTimestamp(makeLocalDate(18, 12), PROFILE)).toBe('evening');

    // Overnight shift: 22:00 wake -> 14:00 bed -> 12:00 cutoff (activeSpan=840m)
    const overnight = { wakeTime: '22:00', bedtime: '14:00', cutoffMinutesBeforeBed: 120 };
    expect(resolveWindowAtTimestamp(makeLocalDate(1, 0), overnight)).toBe('morning');
    expect(resolveWindowAtTimestamp(makeLocalDate(5, 0), overnight)).toBe('afternoon');
    expect(resolveWindowAtTimestamp(makeLocalDate(10, 0), overnight)).toBe('evening');
  });

  it('computes next morning wake date (+15m) and end-of-day summary time (-15m before cutoff)', () => {
    expect(computeNextMorningWakeDate(makeLocalDate(5, 30), PROFILE)).toEqual(makeLocalDate(7, 15, 0));
    expect(computeNextMorningWakeDate(makeLocalDate(7, 15), PROFILE)).toEqual(makeLocalDate(7, 15, 1));
    expect(computeNextMorningWakeDate(makeLocalDate(21, 10), PROFILE)).toEqual(makeLocalDate(7, 15, 1));

    // Late-night wake wrap (23:50 + 15m = 00:05)
    expect(computeNextMorningWakeDate(makeLocalDate(0, 1), { wakeTime: '23:50' })).toEqual(
      makeLocalDate(0, 5, 0)
    );
    expect(computeNextMorningWakeDate(makeLocalDate(23, 55), { wakeTime: '23:50' })).toEqual(
      makeLocalDate(0, 5, 1)
    );

    // Cutoff 21:00 -> summary 20:45
    expect(calculateEndOfDaySummaryTime(makeLocalDate(10, 0), PROFILE)).toEqual(
      makeLocalDate(20, 45, 0)
    );
    expect(calculateEndOfDaySummaryTime(makeLocalDate(20, 45), PROFILE)).toEqual(
      makeLocalDate(20, 45, 1)
    );
    expect(calculateEndOfDaySummaryTime(makeLocalDate(21, 30), PROFILE)).toEqual(
      makeLocalDate(20, 45, 1)
    );

    // Midnight cutoff wrap (02:00 bed, 120m cutoff -> 00:00 cutoff -> 23:45 summary)
    const midnightCutoff = { bedtime: '02:00', cutoffMinutesBeforeBed: 120 };
    expect(calculateEndOfDaySummaryTime(makeLocalDate(15, 0), midnightCutoff)).toEqual(
      makeLocalDate(23, 45, 0)
    );
    expect(calculateEndOfDaySummaryTime(makeLocalDate(23, 50), midnightCutoff)).toEqual(
      makeLocalDate(23, 45, 1)
    );
  });

  it('splits daily goal into 40/40/20 windows between wakeTime and cutoffTime', () => {
    const windows = computePacingWindows(PROFILE, 2501);
    expect(windows).toHaveLength(3);
    expect(windows[0]?.name).toBe('morning');
    expect(windows[0]?.startTime).toBe('07:00');
    expect(windows[0]?.targetMl).toBe(1000);
    expect(windows[1]?.name).toBe('afternoon');
    expect(windows[1]?.targetMl).toBe(1000);
    expect(windows[2]?.name).toBe('evening');
    expect(windows[2]?.targetMl).toBe(501);
    expect(windows[2]?.endTime).toBe('21:00');
    expect(windows.reduce((s, w) => s + w.targetMl, 0)).toBe(2501);

    // Degenerate equal wake/bed falls back to safe awake span
    const degenerate = computePacingWindows(
      { wakeTime: '07:00', bedtime: '07:00', cutoffMinutesBeforeBed: 0 },
      1000
    );
    expect(degenerate[0]?.targetMl).toBe(400);
  });

  it('evaluates phases, window statuses, and pace states accurately', () => {
    const morningStart = evaluatePacingStatus({
      now: makeLocalDate(9, 0),
      profile: PROFILE,
      totalGoalMl: 2500,
      todayLogs: [
        { timestamp: makeLocalDate(8, 0).toISOString(), effectiveVolumeMl: 1050 },
      ],
    });
    expect(morningStart.phase).toBe('morning');
    expect(morningStart.paceState).toBe('ahead');
    expect(morningStart.windows[0]?.status).toBe('met');
    expect(morningStart.windows[1]?.status).toBe('upcoming');

    const behindAfternoon = evaluatePacingStatus({
      now: makeLocalDate(15, 0),
      profile: PROFILE,
      totalGoalMl: 2500,
      todayLogs: [
        { timestamp: makeLocalDate(9, 0).toISOString(), effectiveVolumeMl: 200 },
        { timestamp: makeLocalDate(14, 0).toISOString(), effectiveVolumeMl: 100 },
      ],
    });
    expect(behindAfternoon.phase).toBe('afternoon');
    expect(behindAfternoon.paceState).toBe('behind');
    expect(behindAfternoon.windows[0]?.status).toBe('missed');
    expect(behindAfternoon.windows[1]?.status).toBe('active');

    const onTrackEvening = evaluatePacingStatus({
      now: makeLocalDate(19, 0),
      profile: PROFILE,
      totalGoalMl: 2000,
      todayLogs: [
        { timestamp: makeLocalDate(9, 0).toISOString(), effectiveVolumeMl: 800 },
        { timestamp: makeLocalDate(15, 0).toISOString(), effectiveVolumeMl: 800 },
        { timestamp: makeLocalDate(18, 30).toISOString(), effectiveVolumeMl: 100 },
      ],
    });
    expect(onTrackEvening.phase).toBe('evening');
    expect(onTrackEvening.paceState).toBe('on_track');

    const complete = evaluatePacingStatus({
      now: makeLocalDate(16, 0),
      profile: PROFILE,
      totalGoalMl: 2000,
      todayLogs: [
        { timestamp: makeLocalDate(10, 0).toISOString(), effectiveVolumeMl: 2100 },
      ],
    });
    expect(complete.paceState).toBe('complete');

    const cutoff = evaluatePacingStatus({
      now: makeLocalDate(21, 30),
      profile: PROFILE,
      totalGoalMl: 2000,
      todayLogs: [],
    });
    expect(cutoff.phase).toBe('cutoff');
    expect(cutoff.activeWindow).toBeNull();
    expect(cutoff.paceState).toBe('cutoff');

    const sleep = evaluatePacingStatus({
      now: makeLocalDate(23, 30),
      profile: PROFILE,
      totalGoalMl: 2000,
      todayLogs: [],
    });
    expect(sleep.phase).toBe('sleep');
    expect(sleep.paceState).toBe('cutoff');
  });

  it('schedules next morning wakeup instead of null when goal is met, at cutoff, or during sleep', () => {
    const goalMet = calculateNextReminder({
      now: makeLocalDate(12, 0),
      profile: PROFILE,
      totalGoalMl: 2000,
      todayLogs: [{ timestamp: makeLocalDate(9, 0).toISOString(), effectiveVolumeMl: 2000 }],
      backoffState: createInitialBackoffState(),
    });
    expect(goalMet.scheduledAt).toBe(makeLocalDate(7, 15, 1).toISOString());
    expect(goalMet.delayMinutes).toBe(1155);
    expect(goalMet.targetWindow).toBe('morning');
    expect(goalMet.reason).toBe('next_morning_wakeup');
    expect(goalMet.intervalMinutes).toBeNull();

    const cutoff = calculateNextReminder({
      now: makeLocalDate(21, 10),
      profile: PROFILE,
      totalGoalMl: 2000,
      todayLogs: [],
      backoffState: createInitialBackoffState(),
    });
    expect(cutoff.scheduledAt).toBe(makeLocalDate(7, 15, 1).toISOString());
    expect(cutoff.delayMinutes).toBe(605);
    expect(cutoff.targetWindow).toBe('morning');
    expect(cutoff.reason).toBe('next_morning_wakeup');
    expect(cutoff.intervalMinutes).toBeNull();

    const preWakeSleep = calculateNextReminder({
      now: makeLocalDate(5, 30),
      profile: PROFILE,
      totalGoalMl: 2000,
      todayLogs: [],
      backoffState: createInitialBackoffState(),
    });
    expect(preWakeSleep.scheduledAt).toBe(makeLocalDate(7, 15, 0).toISOString());
    expect(preWakeSleep.delayMinutes).toBe(105);
    expect(preWakeSleep.targetWindow).toBe('morning');
    expect(preWakeSleep.reason).toBe('next_morning_wakeup');
    expect(preWakeSleep.intervalMinutes).toBeNull();
  });

  it('handles adaptive backoff pause, cross-window classification, snooze, and back-dated catch-up recalculation', () => {
    // Active window pacing with negative alcohol entry ignored for recent-drink cooldown
    const pacing = calculateNextReminder({
      now: makeLocalDate(10, 0),
      profile: PROFILE,
      totalGoalMl: 2500,
      todayLogs: [
        { timestamp: makeLocalDate(9, 30).toISOString(), effectiveVolumeMl: -150 },
        { timestamp: makeLocalDate(9, 0).toISOString(), effectiveVolumeMl: 300 },
      ],
      backoffState: createInitialBackoffState(),
    });
    expect(pacing.reason).toBe('window_pacing');
    expect(pacing.scheduledAt).not.toBeNull();
    expect(pacing.targetWindow).toBe('morning');

    // No positive logs yet
    const freshMorning = calculateNextReminder({
      now: makeLocalDate(8, 0),
      profile: PROFILE,
      totalGoalMl: 2500,
      todayLogs: [],
      backoffState: createInitialBackoffState(),
    });
    expect(freshMorning.reason).toBe('window_pacing');
    expect(freshMorning.targetWindow).toBe('morning');

    // Late morning pacing whose delay lands in afternoon must label targetWindow as afternoon
    const crossWindowPacing = calculateNextReminder({
      now: makeLocalDate(12, 20),
      profile: PROFILE,
      totalGoalMl: 2500,
      todayLogs: [],
      backoffState: createInitialBackoffState(),
    });
    expect(crossWindowPacing.reason).toBe('window_pacing');
    expect(crossWindowPacing.targetWindow).toBe('afternoon');

    // Back-dated catch-up satisfies morning window -> skips straight to afternoon window
    const backDated = calculateNextReminder({
      now: makeLocalDate(10, 0),
      profile: PROFILE,
      totalGoalMl: 2500,
      todayLogs: [
        { timestamp: makeLocalDate(8, 0).toISOString(), effectiveVolumeMl: 1000 },
      ],
      backoffState: createInitialBackoffState(),
    });
    expect(backDated.reason).toBe('window_target_met_wait_next');
    expect(backDated.targetWindow).toBe('afternoon');

    // Paused by adaptive backoff in morning -> waits until afternoon
    const paused = calculateNextReminder({
      now: makeLocalDate(10, 0),
      profile: PROFILE,
      totalGoalMl: 2500,
      todayLogs: [],
      backoffState: {
        consecutiveIgnores: 2,
        intervalMultiplier: 2,
        pausedUntilWindow: 'afternoon',
      },
    });
    expect(paused.reason).toBe('backoff_paused_until_next_window');
    expect(paused.targetWindow).toBe('afternoon');

    // Evening window target met -> no next window, schedules next morning wakeup
    const eveningWaitCutoff = calculateNextReminder({
      now: makeLocalDate(19, 0),
      profile: PROFILE,
      totalGoalMl: 2000,
      todayLogs: [{ timestamp: makeLocalDate(18, 30).toISOString(), effectiveVolumeMl: 450 }],
      backoffState: createInitialBackoffState(),
    });
    expect(eveningWaitCutoff.reason).toBe('next_morning_wakeup');
    expect(eveningWaitCutoff.targetWindow).toBe('morning');
    expect(eveningWaitCutoff.scheduledAt).toBe(makeLocalDate(7, 15, 1).toISOString());

    // Late evening near cutoff cannot schedule past cutoff
    const nearCutoffSafe = calculateNextReminder({
      now: makeLocalDate(20, 15),
      profile: PROFILE,
      totalGoalMl: 2000,
      todayLogs: [],
      backoffState: createInitialBackoffState(),
    });
    expect(nearCutoffSafe.reason).toBe('window_pacing');
    expect(nearCutoffSafe.delayMinutes).toBe(30);
    expect(nearCutoffSafe.targetWindow).toBe('evening');

    const tooCloseToCutoff = calculateNextReminder({
      now: makeLocalDate(20, 50),
      profile: PROFILE,
      totalGoalMl: 2000,
      todayLogs: [],
      backoffState: createInitialBackoffState(),
    });
    expect(tooCloseToCutoff.reason).toBe('next_morning_wakeup');
    expect(tooCloseToCutoff.scheduledAt).toBe(makeLocalDate(7, 15, 1).toISOString());
    expect(tooCloseToCutoff.targetWindow).toBe('morning');

    // Snooze within window, snooze crossing into afternoon, vs snooze past cutoff
    const snoozedOk = calculateNextReminder({
      now: makeLocalDate(10, 0),
      profile: PROFILE,
      totalGoalMl: 2000,
      todayLogs: [],
      backoffState: createInitialBackoffState(),
      snoozeUntil: makeLocalDate(10, 30),
    });
    expect(snoozedOk.reason).toBe('snoozed');
    expect(snoozedOk.delayMinutes).toBe(30);
    expect(snoozedOk.targetWindow).toBe('morning');

    const snoozedIntoAfternoon = calculateNextReminder({
      now: makeLocalDate(12, 20),
      profile: PROFILE,
      totalGoalMl: 2000,
      todayLogs: [],
      backoffState: createInitialBackoffState(),
      snoozeUntil: makeLocalDate(12, 50),
    });
    expect(snoozedIntoAfternoon.reason).toBe('snoozed');
    expect(snoozedIntoAfternoon.targetWindow).toBe('afternoon');

    const snoozedPastCutoff = calculateNextReminder({
      now: makeLocalDate(20, 45),
      profile: PROFILE,
      totalGoalMl: 2000,
      todayLogs: [],
      backoffState: createInitialBackoffState(),
      snoozeUntil: makeLocalDate(21, 15),
    });
    expect(snoozedPastCutoff.reason).toBe('next_morning_wakeup');
    expect(snoozedPastCutoff.scheduledAt).toBe(makeLocalDate(7, 15, 1).toISOString());
    expect(snoozedPastCutoff.targetWindow).toBe('morning');

    // Exact cutoff boundary edge: evening paused falls through to next morning wakeup
    const lateEveningPaused = calculateNextReminder({
      now: makeLocalDate(20, 40),
      profile: { ...PROFILE, wakeTime: '07:00', bedtime: '23:00', cutoffMinutesBeforeBed: 120 },
      totalGoalMl: 2000,
      todayLogs: [],
      backoffState: {
        consecutiveIgnores: 2,
        intervalMultiplier: 2,
        pausedUntilWindow: 'evening',
      },
    });
    expect(lateEveningPaused.reason).toBe('next_morning_wakeup');
    expect(lateEveningPaused.scheduledAt).toBe(makeLocalDate(7, 15, 1).toISOString());

    // Afternoon paused right before a tiny 15-min evening window -> delay=15 >= minutesUntilCutoff=15
    const shortEveningWait = calculateNextReminder({
      now: makeLocalDate(8, 45),
      profile: { wakeTime: '08:00', bedtime: '11:00', cutoffMinutesBeforeBed: 120, primaryContainerMl: 500 },
      totalGoalMl: 2000,
      todayLogs: [],
      backoffState: {
        consecutiveIgnores: 2,
        intervalMultiplier: 2,
        pausedUntilWindow: 'evening',
      },
    });
    expect(shortEveningWait.reason).toBe('next_morning_wakeup');
    expect(shortEveningWait.scheduledAt).toBe(makeLocalDate(8, 15, 1).toISOString());

    // Evening active right at end of window edge
    const almostCutoff = calculateNextReminder({
      now: makeLocalDate(20, 59),
      profile: {
        wakeTime: '07:00',
        bedtime: '23:00',
        cutoffMinutesBeforeBed: 120,
        primaryContainerMl: 500,
      },
      totalGoalMl: 2000,
      todayLogs: [],
      backoffState: createInitialBackoffState(),
    });
    expect(almostCutoff.reason).toBe('next_morning_wakeup');
    expect(almostCutoff.scheduledAt).toBe(makeLocalDate(7, 15, 1).toISOString());

    // Custom late afternoon boundary always returns next morning wakeup (never null)
    const noonMet = calculateNextReminder({
      now: makeLocalDate(18, 11),
      profile: { wakeTime: '08:00', bedtime: '20:30', cutoffMinutesBeforeBed: 120, primaryContainerMl: 500 },
      totalGoalMl: 2000,
      todayLogs: [],
      backoffState: createInitialBackoffState(),
    });
    expect(noonMet.scheduledAt).not.toBeNull();
    expect(noonMet.reason).toBe('next_morning_wakeup');
  });
});
