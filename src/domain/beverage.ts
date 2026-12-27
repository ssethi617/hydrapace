import type { BeverageDefinition, BeverageType, DrinkLog, LogSource } from './types';

export const BEVERAGE_TYPES: readonly BeverageType[] = [
  'water',
  'electrolytes',
  'milk',
  'tea',
  'juice',
  'coffee',
  'soda',
  'alcohol',
] as const;

export const BEVERAGE_CATALOG: Record<BeverageType, BeverageDefinition> = {
  water: {
    type: 'water',
    label: 'Water',
    shortLabel: 'Water',
    description: 'Still or sparkling baseline',
    multiplier: 1.0,
    category: 'hydrating',
    defaultVolumeMl: 350,
    accentKey: 'cerulean',
  },
  electrolytes: {
    type: 'electrolytes',
    label: 'Electrolytes',
    shortLabel: 'Electrolytes',
    description: 'Enhanced sodium retention',
    multiplier: 1.15,
    category: 'optimal',
    defaultVolumeMl: 500,
    accentKey: 'seaglass',
  },
  milk: {
    type: 'milk',
    label: 'Milk',
    shortLabel: 'Milk',
    description: 'Dairy or fortified plant milk',
    multiplier: 1.1,
    category: 'optimal',
    defaultVolumeMl: 250,
    accentKey: 'seaglass',
  },
  tea: {
    type: 'tea',
    label: 'Tea',
    shortLabel: 'Tea',
    description: 'Herbal, green, or black tea',
    multiplier: 0.95,
    category: 'hydrating',
    defaultVolumeMl: 250,
    accentKey: 'cerulean',
  },
  juice: {
    type: 'juice',
    label: 'Juice / Smoothie',
    shortLabel: 'Juice',
    description: 'Mild natural sugar offset',
    multiplier: 0.9,
    category: 'hydrating',
    defaultVolumeMl: 250,
    accentKey: 'cerulean',
  },
  coffee: {
    type: 'coffee',
    label: 'Coffee',
    shortLabel: 'Coffee',
    description: 'Net positive despite caffeine',
    multiplier: 0.85,
    category: 'offset',
    defaultVolumeMl: 250,
    accentKey: 'amberpace',
  },
  soda: {
    type: 'soda',
    label: 'Soda',
    shortLabel: 'Soda',
    description: 'Carbonated sweetened drink',
    multiplier: 0.85,
    category: 'offset',
    defaultVolumeMl: 355,
    accentKey: 'amberpace',
  },
  alcohol: {
    type: 'alcohol',
    label: 'Alcohol',
    shortLabel: 'Alcohol',
    description: 'Net dehydrating fluid balance',
    multiplier: -0.5,
    category: 'dehydrating',
    defaultVolumeMl: 355,
    accentKey: 'coraloffset',
  },
};

export function getBeverageDefinition(beverageType: BeverageType): BeverageDefinition {
  return BEVERAGE_CATALOG[beverageType];
}

export function getBeverageMultiplier(beverageType: BeverageType): number {
  return BEVERAGE_CATALOG[beverageType].multiplier;
}

export function calculateEffectiveVolumeMl(rawVolumeMl: number, beverageType: BeverageType): number {
  if (!Number.isFinite(rawVolumeMl) || rawVolumeMl <= 0) {
    return 0;
  }
  const multiplierPct = Math.round(getBeverageMultiplier(beverageType) * 100);
  return Math.round((rawVolumeMl * multiplierPct) / 100);
}

export function formatMultiplierBadge(multiplier: number): string {
  const pct = Math.round(multiplier * 100);
  return pct < 0 ? `${pct}%` : `${pct}%`;
}

export function createDrinkLogRecord(params: {
  id: string;
  timestamp: string;
  beverageType: BeverageType;
  rawVolumeMl: number;
  source: LogSource;
  externalSyncId?: string | null;
}): DrinkLog {
  const sanitizedVolume = Math.max(0, Math.round(params.rawVolumeMl));
  const multiplier = getBeverageMultiplier(params.beverageType);
  return {
    id: params.id,
    timestamp: params.timestamp,
    beverageType: params.beverageType,
    rawVolumeMl: sanitizedVolume,
    multiplier,
    effectiveVolumeMl: calculateEffectiveVolumeMl(sanitizedVolume, params.beverageType),
    source: params.source,
    externalSyncId: params.externalSyncId ?? null,
  };
}

export function sumRawEffectiveDeltaMl(logs: ReadonlyArray<Pick<DrinkLog, 'effectiveVolumeMl'>>): number {
  return logs.reduce((acc, log) => acc + log.effectiveVolumeMl, 0);
}

export function sumEffectiveVolumeMl(logs: ReadonlyArray<Pick<DrinkLog, 'effectiveVolumeMl'>>): number {
  return Math.max(0, sumRawEffectiveDeltaMl(logs));
}
