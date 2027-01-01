import { createDrinkLogRecord } from '@/domain/beverage';
import { evaluatePacingStatus } from '@/domain/pacing';
import { BEVERAGE_DROPLET_COLORS, buildTimelineLayout } from '@/domain/timeline';

describe('timeline layout domain module', () => {
  const profile = {
    wakeTime: '07:00',
    bedtime: '23:00',
    cutoffMinutesBeforeBed: 120,
  };

  it('builds 4 milestones including cutoff and handles empty logs', () => {
    const pacing = evaluatePacingStatus({
      now: new Date(2026, 11, 27, 13, 0),
      profile,
      totalGoalMl: 2200,
      todayLogs: [],
    });

    const layout = buildTimelineLayout({
      profile,
      pacing,
      todayLogs: [],
    });

    expect(layout.milestones).toHaveLength(4);
    expect(layout.milestones[0]?.label).toBe('Morning');
    expect(layout.milestones[0]?.clockLabel).toBe('7 AM');
    expect(layout.milestones[0]?.xRatio).toBe(0);
    expect(layout.milestones[0]?.targetMl).toBe(880);
    expect(layout.milestones[0]?.consumedMl).toBe(0);
    expect(layout.milestones[0]?.remainingMl).toBe(880);
    expect(layout.milestones[0]?.status).toBe('missed');
    expect(layout.milestones[0]?.isActive).toBe(false);
    expect(layout.milestones[1]?.label).toBe('Afternoon');
    expect(layout.milestones[1]?.xRatio).toBe(0.4);
    expect(layout.milestones[1]?.targetMl).toBe(880);
    expect(layout.milestones[1]?.status).toBe('active');
    expect(layout.milestones[1]?.isActive).toBe(true);
    expect(layout.milestones[2]?.label).toBe('Evening');
    expect(layout.milestones[2]?.xRatio).toBe(0.8);
    expect(layout.milestones[2]?.targetMl).toBe(440);
    expect(layout.milestones[2]?.status).toBe('upcoming');
    expect(layout.milestones[2]?.isActive).toBe(false);
    expect(layout.milestones[3]?.label).toBe('Cutoff');
    expect(layout.milestones[3]?.clockLabel).toBe('9 PM');
    expect(layout.milestones[3]?.isCutoff).toBe(true);
    expect(layout.milestones[3]?.targetMl).toBeUndefined();
    expect(layout.droplets).toEqual([]);
  });

  it('maps, scales, color-codes, staggers clustered drinks, and handles non-round clocks', () => {
    const oddProfile = {
      wakeTime: '07:30',
      bedtime: '22:30',
      cutoffMinutesBeforeBed: 120,
    };
    const logs = [
      createDrinkLogRecord({
        id: 'early',
        timestamp: new Date(2026, 11, 27, 6, 45).toISOString(),
        beverageType: 'water',
        rawVolumeMl: 150,
        source: 'app',
      }),
      createDrinkLogRecord({
        id: 'm1',
        timestamp: new Date(2026, 11, 27, 10, 0).toISOString(),
        beverageType: 'coffee',
        rawVolumeMl: 250,
        source: 'app',
      }),
      createDrinkLogRecord({
        id: 'm2',
        timestamp: new Date(2026, 11, 27, 10, 10).toISOString(),
        beverageType: 'electrolytes',
        rawVolumeMl: 500,
        source: 'app',
      }),
      createDrinkLogRecord({
        id: 'm3',
        timestamp: new Date(2026, 11, 27, 10, 20).toISOString(),
        beverageType: 'alcohol',
        rawVolumeMl: 355,
        source: 'app',
      }),
      createDrinkLogRecord({
        id: 'late',
        timestamp: new Date(2026, 11, 27, 20, 0).toISOString(),
        beverageType: 'water',
        rawVolumeMl: 1000,
        source: 'app',
      }),
    ];

    const pacing = evaluatePacingStatus({
      now: new Date(2026, 11, 27, 15, 0),
      profile: oddProfile,
      totalGoalMl: 2400,
      todayLogs: logs,
    });

    const layout = buildTimelineLayout({
      profile: oddProfile,
      pacing,
      todayLogs: [...logs].reverse(),
    });

    expect(layout.milestones[0]?.clockLabel).toBe('7:30 AM');
    expect(layout.droplets).toHaveLength(5);
    expect(layout.droplets[0]?.xRatio).toBe(0.03);
    expect(layout.droplets[0]?.radiusPx).toBe(10);
    expect(layout.droplets[1]?.colorHex).toBe(BEVERAGE_DROPLET_COLORS.coffee);
    expect(layout.droplets[1]?.yOffsetPx).toBe(0);
    expect(layout.droplets[2]?.yOffsetPx).toBe(-10);
    expect(layout.droplets[3]?.yOffsetPx).toBe(10);
    expect(layout.droplets[4]?.radiusPx).toBe(20);
  });

  it('handles degenerate zero-span wake and cutoff gracefully', () => {
    const sameProfile = {
      wakeTime: '00:00',
      bedtime: '00:00',
      cutoffMinutesBeforeBed: 0,
    };
    const pacing = {
      windows: [],
      cutoffMinutes: 0,
      dayProgressRatio: 0.5,
    };
    const layout = buildTimelineLayout({
      profile: sameProfile,
      pacing,
      todayLogs: [],
    });
    expect(layout.milestones).toHaveLength(1);
    expect(layout.milestones[0]?.clockLabel).toBe('12 AM');
    expect(layout.nowXRatio).toBe(0.5);
  });

  it('fans clustered pours leftward at the right edge instead of stacking at 0.97', () => {
    const lateLogs = [
      createDrinkLogRecord({
        id: 'late-1',
        timestamp: new Date(2026, 11, 27, 22, 0).toISOString(),
        beverageType: 'water',
        rawVolumeMl: 750,
        source: 'app',
      }),
      createDrinkLogRecord({
        id: 'late-2',
        timestamp: new Date(2026, 11, 27, 22, 1).toISOString(),
        beverageType: 'water',
        rawVolumeMl: 750,
        source: 'app',
      }),
    ];
    const pacing = evaluatePacingStatus({
      now: new Date(2026, 11, 27, 22, 5),
      profile,
      totalGoalMl: 2400,
      todayLogs: lateLogs,
    });
    const layout = buildTimelineLayout({
      profile,
      pacing,
      todayLogs: lateLogs,
    });
    expect(layout.droplets).toHaveLength(2);
    expect(layout.droplets[0]?.xRatio).toBe(0.97);
    expect(layout.droplets[1]?.xRatio).toBeLessThan(0.97);
    expect(layout.droplets[1]?.yOffsetPx).toBe(-10);
  });
});
