import {
  createInitialBackoffState,
  evaluateStreakHistory,
  reduceBackoffEvent,
} from '@/domain/backoff';

describe('backoff and streak domain', () => {
  it('doubles interval and pauses until next window after 2 consecutive ignores', () => {
    const initial = createInitialBackoffState();
    expect(initial).toEqual({
      consecutiveIgnores: 0,
      intervalMultiplier: 1,
      pausedUntilWindow: null,
    });

    const firstIgnore = reduceBackoffEvent(initial, {
      type: 'NOTIFICATION_IGNORED',
      nextWindow: 'afternoon',
    });
    expect(firstIgnore.consecutiveIgnores).toBe(1);
    expect(firstIgnore.intervalMultiplier).toBe(1);
    expect(firstIgnore.pausedUntilWindow).toBeNull();

    const secondIgnore = reduceBackoffEvent(firstIgnore, {
      type: 'NOTIFICATION_IGNORED',
      nextWindow: 'afternoon',
    });
    expect(secondIgnore.consecutiveIgnores).toBe(2);
    expect(secondIgnore.intervalMultiplier).toBe(2);
    expect(secondIgnore.pausedUntilWindow).toBe('afternoon');

    const cappedIgnore = reduceBackoffEvent(
      { consecutiveIgnores: 3, intervalMultiplier: 4, pausedUntilWindow: 'evening' },
      { type: 'NOTIFICATION_IGNORED', nextWindow: null }
    );
    expect(cappedIgnore.intervalMultiplier).toBe(4);
    expect(cappedIgnore.pausedUntilWindow).toBeNull();

    const snoozed = reduceBackoffEvent(secondIgnore, { type: 'NOTIFICATION_SNOOZED' });
    expect(snoozed.consecutiveIgnores).toBe(0);
    expect(snoozed.pausedUntilWindow).toBeNull();
    expect(snoozed.intervalMultiplier).toBe(2);

    const sameWindow = reduceBackoffEvent(secondIgnore, {
      type: 'WINDOW_CHANGED',
      currentWindow: 'morning',
    });
    expect(sameWindow.pausedUntilWindow).toBe('afternoon');

    const nextWindow = reduceBackoffEvent(secondIgnore, {
      type: 'WINDOW_CHANGED',
      currentWindow: 'afternoon',
    });
    expect(nextWindow.pausedUntilWindow).toBeNull();

    const logged = reduceBackoffEvent(secondIgnore, { type: 'DRINK_LOGGED' });
    expect(logged).toEqual(initial);
  });

  it('earns 1 freeze per 7 consecutive met days (max 2) and preserves streak on missed day', () => {
    const sevenMet = Array.from({ length: 7 }, (_, i) => ({
      date: `2026-12-0${i + 1}`,
      effectiveVolumeMl: 2500,
      goalMl: 2500,
    }));

    const earned = evaluateStreakHistory(sevenMet, 0);
    expect(earned.currentStreak).toBe(7);
    expect(earned.longestStreak).toBe(7);
    expect(earned.availableFreezes).toBe(1);
    expect(earned.daysUntilNextFreeze).toBe(7);

    // Add 1 missed day -> consumes freeze automatically, keeping streak alive at 7
    const withFrozenDay = evaluateStreakHistory(
      [...sevenMet, { date: '2026-12-08', effectiveVolumeMl: 1000, goalMl: 2500 }],
      0
    );
    expect(withFrozenDay.currentStreak).toBe(7);
    expect(withFrozenDay.availableFreezes).toBe(0);
    expect(withFrozenDay.days[7]?.frozen).toBe(true);

    // Add a second consecutive missed day with 0 freezes -> streak resets cleanly
    const broken = evaluateStreakHistory(
      [
        ...sevenMet,
        { date: '2026-12-08', effectiveVolumeMl: 1000, goalMl: 2500 },
        { date: '2026-12-09', effectiveVolumeMl: 500, goalMl: 2500 },
      ],
      0
    );
    expect(broken.currentStreak).toBe(0);
    expect(broken.longestStreak).toBe(7);
    expect(broken.days[8]?.met).toBe(false);
    expect(broken.days[8]?.frozen).toBe(false);

    // Caps stored freezes at 2 even with 14+ met days
    const twentyOneMet = Array.from({ length: 21 }, (_, i) => ({
      date: `2026-12-${String(i + 1).padStart(2, '0')}`,
      effectiveVolumeMl: 2500,
      goalMl: 2500,
    }));
    const capped = evaluateStreakHistory(twentyOneMet, 1);
    expect(capped.availableFreezes).toBe(2);
    expect(capped.currentStreak).toBe(21);
  });

  it('handles lower-than-longest streak updates and zero goal days cleanly', () => {
    const res = evaluateStreakHistory(
      [
        { date: '2026-12-01', effectiveVolumeMl: 2000, goalMl: 2000 },
        { date: '2026-12-02', effectiveVolumeMl: 2000, goalMl: 2000 },
        { date: '2026-12-03', effectiveVolumeMl: 0, goalMl: 0 },
        { date: '2026-12-04', effectiveVolumeMl: 2000, goalMl: 2000 },
      ]
    );
    expect(res.longestStreak).toBe(2);
    expect(res.currentStreak).toBe(1);
  });
});
