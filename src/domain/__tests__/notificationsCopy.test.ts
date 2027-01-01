import {
  buildAquariumNotificationCopy,
  buildEndOfDaySummaryCopy,
} from '@/domain/notificationsCopy';

describe('aquarium notification copy builder', () => {
  it('builds morning, afternoon, evening, and fallback aquarium copy', () => {
    const morning = buildAquariumNotificationCopy({
      window: 'morning',
      primaryContainerMl: 750,
      remainingWindowMl: 750,
      unit: 'ml',
      cutoffTime: '22:00',
    });
    expect(morning.title).toContain('Morning');
    expect(morning.body).toContain('750ml');
    expect(morning.body).toContain('fish need room to swim');

    const afternoon = buildAquariumNotificationCopy({
      window: 'afternoon',
      primaryContainerMl: 750,
      remainingWindowMl: 400,
      unit: 'ml',
      cutoffTime: '22:00',
    });
    expect(afternoon.body).toContain('3 PM slump');
    expect(afternoon.body).toContain('400ml');

    const evening = buildAquariumNotificationCopy({
      window: 'evening',
      primaryContainerMl: 750,
      remainingWindowMl: 300,
      unit: 'ml',
      cutoffTime: '22:00',
    });
    expect(evening.body).toContain('10 PM');

    const fallback = buildAquariumNotificationCopy({
      window: null,
      primaryContainerMl: 500,
      remainingWindowMl: 0,
      unit: 'oz',
      cutoffTime: '21:30',
    });
    expect(fallback.body).toContain('17oz');
    expect(fallback.body).toContain('9:30 PM');

    const midnightFallback = buildAquariumNotificationCopy({
      window: 'evening',
      primaryContainerMl: 250,
      remainingWindowMl: 250,
      unit: 'ml',
      cutoffTime: '00:00',
    });
    expect(midnightFallback.body).toContain('12 AM');
  });

  it('builds end-of-day summary copy encouraging users to view History', () => {
    const met = buildEndOfDaySummaryCopy({
      consumedEffectiveMl: 2600,
      totalGoalMl: 2500,
      unit: 'ml',
      streakDays: 5,
    });
    expect(met.title).toContain('Evening Reef Recap');
    expect(met.body).toContain('2.6L / 2.5L');
    expect(met.body).toContain('5-day streak');
    expect(met.body).toContain('History');

    const partial = buildEndOfDaySummaryCopy({
      consumedEffectiveMl: -100,
      totalGoalMl: 2000,
      unit: 'oz',
      streakDays: 0,
    });
    expect(partial.title).toBe('Daily Hydration Summary');
    expect(partial.body).toContain('0oz / 68oz');
    expect(partial.body).not.toContain('streak');
    expect(partial.body).toContain('History');
  });
});
