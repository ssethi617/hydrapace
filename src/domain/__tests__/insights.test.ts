import { createDrinkLogRecord } from '@/domain/beverage';
import {
  buildDailySummaries,
  computeBeverageBreakdown,
  filterLogsForDate,
  toLocalDateKey,
} from '@/domain/insights';

describe('insights domain', () => {
  it('builds chronological daily summaries, filters by date, and computes beverage breakdown', () => {
    const endDate = new Date(2026, 11, 27, 12, 0);
    const todayKey = toLocalDateKey(endDate);

    const logs = [
      createDrinkLogRecord({
        id: '1',
        timestamp: new Date(2026, 11, 27, 9, 0).toISOString(),
        beverageType: 'water',
        rawVolumeMl: 1000,
        source: 'app',
      }),
      createDrinkLogRecord({
        id: '2',
        timestamp: new Date(2026, 11, 27, 11, 0).toISOString(),
        beverageType: 'water',
        rawVolumeMl: 1000,
        source: 'app',
      }),
      createDrinkLogRecord({
        id: '3',
        timestamp: new Date(2026, 11, 26, 10, 0).toISOString(),
        beverageType: 'coffee',
        rawVolumeMl: 500,
        source: 'app',
      }),
    ];

    expect(filterLogsForDate(logs, todayKey)).toHaveLength(2);

    const summaries = buildDailySummaries({
      logs,
      dailyGoalMl: 2000,
      endDate,
      daysCount: 3,
    });

    expect(summaries).toHaveLength(3);
    expect(summaries[2]?.met).toBe(true);
    expect(summaries[1]?.effectiveVolumeMl).toBe(425);
    expect(summaries[0]?.logCount).toBe(0);

    const mix = computeBeverageBreakdown(logs);
    expect(mix[0]?.beverageType).toBe('water');
    expect(mix[0]?.sharePct).toBe(80);
    expect(mix[0]?.count).toBe(2);
    expect(mix[1]?.beverageType).toBe('coffee');
    expect(mix[1]?.sharePct).toBe(20);

    expect(computeBeverageBreakdown([])).toEqual([]);
  });
});
