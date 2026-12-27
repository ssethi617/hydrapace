import {
  calculateNextReminder,
  computeCutoffMinutes,
  computePacingWindows,
  evaluatePacingStatus,
  formatMinutesToTime,
  getNextWindowName,
  parseTimeToMinutes,
} from '@/domain/pacing';
import { createInitialBackoffState } from '@/domain/backoff';

const PROFILE = {
  wakeTime: '07:00',
  bedtime: '23:00',
  cutoffMinutesBeforeBed: 120,
  primaryContainerMl: 750,
};

function makeLocalDate(hours: number, minutes: number): Date {
  return new Date(2026, 11, 27, hours, minutes, 0, 0);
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

  it('never schedules reminders past cutoffTime, when goal is met, or during sleep', () => {
    const goalMet = calculateNextReminder({
      now: makeLocalDate(12, 0),
      profile: PROFILE,
      totalGoalMl: 2000,
      todayLogs: [{ timestamp: makeLocalDate(9, 0).toISOString(), effectiveVolumeMl: 2000 }],
      backoffState: createInitialBackoffState(),
    });
    expect(goalMet.scheduledAt).toBeNull();
    expect(goalMet.reason).toBe('goal_met');

    const cutoff = calculateNextReminder({
      now: makeLocalDate(21, 10),
      profile: PROFILE,
      totalGoalMl: 2000,
      todayLogs: [],
      backoffState: createInitialBackoffState(),
    });
    expect(cutoff.scheduledAt).toBeNull();
    expect(cutoff.reason).toBe('cutoff_reached');

    const sleep = calculateNextReminder({
      now: makeLocalDate(2, 0),
      profile: PROFILE,
      totalGoalMl: 2000,
      todayLogs: [],
      backoffState: createInitialBackoffState(),
    });
    expect(sleep.scheduledAt).toBeNull();
    expect(sleep.reason).toBe('sleep_window');
  });

  it('handles adaptive backoff pause, snooze, and back-dated catch-up recalculation', () => {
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

    // No positive logs yet
    const freshMorning = calculateNextReminder({
      now: makeLocalDate(8, 0),
      profile: PROFILE,
      totalGoalMl: 2500,
      todayLogs: [],
      backoffState: createInitialBackoffState(),
    });
    expect(freshMorning.reason).toBe('window_pacing');

    // Back-dated catch-up satisfies morning window -> skips straight to afternoon window!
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

    // Evening window target met -> no next window, stops cleanly at cutoff
    const eveningWaitCutoff = calculateNextReminder({
      now: makeLocalDate(19, 0),
      profile: PROFILE,
      totalGoalMl: 2000,
      todayLogs: [{ timestamp: makeLocalDate(18, 30).toISOString(), effectiveVolumeMl: 450 }],
      backoffState: createInitialBackoffState(),
    });
    expect(eveningWaitCutoff.reason).toBe('cutoff_reached');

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

    const tooCloseToCutoff = calculateNextReminder({
      now: makeLocalDate(20, 50),
      profile: PROFILE,
      totalGoalMl: 2000,
      todayLogs: [],
      backoffState: createInitialBackoffState(),
    });
    expect(tooCloseToCutoff.reason).toBe('cutoff_reached');
    expect(tooCloseToCutoff.scheduledAt).toBeNull();

    // Snooze within window vs snooze past cutoff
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

    const snoozedPastCutoff = calculateNextReminder({
      now: makeLocalDate(20, 45),
      profile: PROFILE,
      totalGoalMl: 2000,
      todayLogs: [],
      backoffState: createInitialBackoffState(),
      snoozeUntil: makeLocalDate(21, 15),
    });
    expect(snoozedPastCutoff.reason).toBe('cutoff_reached');
    expect(snoozedPastCutoff.scheduledAt).toBeNull();

    // Exact cutoff boundary edge: 1 min left in afternoon waits >=15 min; near-cutoff wait cancels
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
    expect(lateEveningPaused.reason).toBe('cutoff_reached');

    // Afternoon paused right before a tiny 12-min evening window -> delay=15 >= minutesUntilCutoff=15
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
    expect(shortEveningWait.reason).toBe('cutoff_reached');

    // Evening active right at end of window edge (minutesLeftInWindow == 0 via clock check fallback)
    const zeroSpanProfile = {
      wakeTime: '07:00',
      bedtime: '23:00',
      cutoffMinutesBeforeBed: 120,
      primaryContainerMl: 500,
    };
    const almostCutoff = calculateNextReminder({
      now: makeLocalDate(20, 59),
      profile: zeroSpanProfile,
      totalGoalMl: 2000,
      todayLogs: [],
      backoffState: createInitialBackoffState(),
    });
    expect(almostCutoff.reason).toBe('cutoff_reached');

    // Custom backoff with activeWindow null wouldn't occur; check remainingWindowDeficit with 0
    const noonMet = calculateNextReminder({
      now: makeLocalDate(18, 11),
      profile: { wakeTime: '08:00', bedtime: '20:30', cutoffMinutesBeforeBed: 120, primaryContainerMl: 500 },
      totalGoalMl: 2000,
      todayLogs: [],
      backoffState: createInitialBackoffState(),
    });
    expect(noonMet.scheduledAt).toBeNull();
  });
});
