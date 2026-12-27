import {
  BEVERAGE_TYPES,
  calculateEffectiveVolumeMl,
  createDrinkLogRecord,
  formatMultiplierBadge,
  getBeverageDefinition,
  getBeverageMultiplier,
  sumEffectiveVolumeMl,
  sumRawEffectiveDeltaMl,
} from '@/domain/beverage';

describe('beverage domain', () => {
  it('defines exact multipliers for all 8 beverage types', () => {
    expect(BEVERAGE_TYPES).toEqual([
      'water',
      'electrolytes',
      'milk',
      'tea',
      'juice',
      'coffee',
      'soda',
      'alcohol',
    ]);
    expect(getBeverageMultiplier('water')).toBe(1.0);
    expect(getBeverageMultiplier('electrolytes')).toBe(1.15);
    expect(getBeverageMultiplier('milk')).toBe(1.1);
    expect(getBeverageMultiplier('tea')).toBe(0.95);
    expect(getBeverageMultiplier('juice')).toBe(0.9);
    expect(getBeverageMultiplier('coffee')).toBe(0.85);
    expect(getBeverageMultiplier('soda')).toBe(0.85);
    expect(getBeverageMultiplier('alcohol')).toBe(-0.5);
  });

  it('computes effective ml with rounding and handles non-positive inputs', () => {
    expect(calculateEffectiveVolumeMl(500, 'water')).toBe(500);
    expect(calculateEffectiveVolumeMl(500, 'electrolytes')).toBe(575);
    expect(calculateEffectiveVolumeMl(250, 'milk')).toBe(275);
    expect(calculateEffectiveVolumeMl(250, 'coffee')).toBe(213);
    expect(calculateEffectiveVolumeMl(350, 'alcohol')).toBe(-175);
    expect(calculateEffectiveVolumeMl(0, 'water')).toBe(0);
    expect(calculateEffectiveVolumeMl(-100, 'water')).toBe(0);
    expect(calculateEffectiveVolumeMl(Number.NaN, 'water')).toBe(0);
  });

  it('returns beverage definitions and formats multiplier badges', () => {
    expect(getBeverageDefinition('electrolytes').label).toBe('Electrolytes');
    expect(formatMultiplierBadge(1.15)).toBe('115%');
    expect(formatMultiplierBadge(-0.5)).toBe('-50%');
  });

  it('creates normalized DrinkLog records and sums totals safely', () => {
    const water = createDrinkLogRecord({
      id: '1',
      timestamp: '2026-12-27T08:00:00.000Z',
      beverageType: 'water',
      rawVolumeMl: 500.4,
      source: 'app',
    });
    expect(water.rawVolumeMl).toBe(500);
    expect(water.externalSyncId).toBeNull();

    const alcohol = createDrinkLogRecord({
      id: '2',
      timestamp: '2026-12-27T18:00:00.000Z',
      beverageType: 'alcohol',
      rawVolumeMl: 1200,
      source: 'notification',
      externalSyncId: 'ext-1',
    });
    expect(alcohol.effectiveVolumeMl).toBe(-600);
    expect(alcohol.externalSyncId).toBe('ext-1');

    expect(sumRawEffectiveDeltaMl([water, alcohol])).toBe(-100);
    expect(sumEffectiveVolumeMl([water, alcohol])).toBe(0);
    expect(sumEffectiveVolumeMl([water])).toBe(500);
  });
});
