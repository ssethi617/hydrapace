import { getBeverageDefinition, sumEffectiveVolumeMl, sumRawEffectiveDeltaMl } from './beverage';
import type {
  BeverageMixItem,
  BeverageType,
  DailyCheckin,
  DailySummary,
  DrinkLog,
  EnergyCorrelationRow,
  EnergyLevel,
} from './types';

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const ENERGY_ORDER: readonly EnergyLevel[] = ['high', 'ok', 'low'] as const;

export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function filterLogsForDate(
  logs: ReadonlyArray<DrinkLog>,
  dateKey: string
): DrinkLog[] {
  return logs.filter((log) => toLocalDateKey(new Date(log.timestamp)) === dateKey);
}

export function buildDailySummaries(params: {
  logs: ReadonlyArray<DrinkLog>;
  checkins: ReadonlyArray<DailyCheckin>;
  dailyGoalMl: number;
  endDate: Date;
  daysCount: number;
}): DailySummary[] {
  const { logs, checkins, dailyGoalMl, endDate, daysCount } = params;
  const safeGoal = Math.max(100, Math.round(dailyGoalMl));
  const safeDays = Math.max(1, Math.round(daysCount));

  const logsByDate = new Map<string, DrinkLog[]>();
  for (const log of logs) {
    const key = toLocalDateKey(new Date(log.timestamp));
    const bucket = logsByDate.get(key);
    if (bucket) {
      bucket.push(log);
    } else {
      logsByDate.set(key, [log]);
    }
  }

  const checkinByDate = new Map<string, EnergyLevel>();
  for (const item of checkins) {
    checkinByDate.set(item.date, item.energyLevel);
  }

  const summaries: DailySummary[] = [];
  for (let offset = safeDays - 1; offset >= 0; offset -= 1) {
    const d = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate() - offset);
    const key = toLocalDateKey(d);
    const dayLogs = logsByDate.get(key) ?? [];
    const effectiveVolumeMl = sumEffectiveVolumeMl(dayLogs);
    const rawSignedDeltaMl = sumRawEffectiveDeltaMl(dayLogs);
    const completionRatio = effectiveVolumeMl / safeGoal;

    summaries.push({
      date: key,
      label: SHORT_WEEKDAYS[d.getDay()] as string,
      effectiveVolumeMl,
      rawSignedDeltaMl,
      goalMl: safeGoal,
      completionRatio,
      met: effectiveVolumeMl >= safeGoal,
      energyLevel: checkinByDate.get(key) ?? null,
      logCount: dayLogs.length,
    });
  }

  return summaries;
}

export function computeEnergyHydrationCorrelation(
  summaries: ReadonlyArray<DailySummary>
): EnergyCorrelationRow[] {
  const buckets: Record<EnergyLevel, DailySummary[]> = {
    high: [],
    ok: [],
    low: [],
  };

  for (const day of summaries) {
    if (day.energyLevel !== null) {
      buckets[day.energyLevel].push(day);
    }
  }

  return ENERGY_ORDER.map((energyLevel) => {
    const rows = buckets[energyLevel];
    if (rows.length === 0) {
      return {
        energyLevel,
        daysCount: 0,
        averageCompletionPct: 0,
        averageVolumeMl: 0,
      };
    }
    const totalPct = rows.reduce((sum, r) => sum + r.completionRatio * 100, 0);
    const totalVol = rows.reduce((sum, r) => sum + r.effectiveVolumeMl, 0);
    return {
      energyLevel,
      daysCount: rows.length,
      averageCompletionPct: Math.round(totalPct / rows.length),
      averageVolumeMl: Math.round(totalVol / rows.length),
    };
  });
}

export function computeBeverageBreakdown(logs: ReadonlyArray<DrinkLog>): BeverageMixItem[] {
  const grouped = new Map<
    BeverageType,
    { rawVolumeMl: number; effectiveVolumeMl: number; count: number }
  >();
  let totalRaw = 0;

  for (const log of logs) {
    totalRaw += log.rawVolumeMl;
    const prev = grouped.get(log.beverageType);
    if (prev) {
      prev.rawVolumeMl += log.rawVolumeMl;
      prev.effectiveVolumeMl += log.effectiveVolumeMl;
      prev.count += 1;
    } else {
      grouped.set(log.beverageType, {
        rawVolumeMl: log.rawVolumeMl,
        effectiveVolumeMl: log.effectiveVolumeMl,
        count: 1,
      });
    }
  }

  if (totalRaw <= 0) {
    return [];
  }

  const items: BeverageMixItem[] = [];
  for (const [beverageType, stats] of grouped.entries()) {
    items.push({
      beverageType,
      label: getBeverageDefinition(beverageType).label,
      rawVolumeMl: stats.rawVolumeMl,
      effectiveVolumeMl: stats.effectiveVolumeMl,
      sharePct: Math.round((stats.rawVolumeMl / totalRaw) * 100),
      count: stats.count,
    });
  }

  return items.sort((a, b) => b.rawVolumeMl - a.rawVolumeMl);
}
