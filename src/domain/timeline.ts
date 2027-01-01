import { MINUTES_PER_DAY, parseTimeToMinutes } from './pacing';
import type {
  BeverageType,
  TimelineDropletNode,
  TimelineLayout,
  TimelineLayoutInput,
  TimelineMilestone,
} from './types';
import { formatClockTime } from './units';

export const BEVERAGE_DROPLET_COLORS: Record<BeverageType, string> = {
  water: '#22D3EE',
  electrolytes: '#2DD4BF',
  milk: '#E0F2FE',
  tea: '#F59E0B',
  coffee: '#D97706',
  juice: '#FB923C',
  soda: '#A78BFA',
  alcohol: '#FB7185',
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function formatCompactHourLabel(minutesOfDay: number): string {
  const normalized = ((Math.round(minutesOfDay) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  if (normalized % 60 === 0) {
    const h24 = Math.floor(normalized / 60);
    const period = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12} ${period}`;
  }
  return formatClockTime(normalized);
}

function computeDropletRadiusPx(rawVolumeMl: number): number {
  const normalized = clamp((rawVolumeMl - 150) / 850, 0, 1);
  return Math.round((10 + normalized * 10) * 10) / 10;
}

export function buildTimelineLayout(input: TimelineLayoutInput): TimelineLayout {
  const { profile, pacing, todayLogs } = input;
  const wakeMinutes = parseTimeToMinutes(profile.wakeTime);
  const cutoffMinutes = pacing.cutoffMinutes;
  const spanRaw = ((cutoffMinutes - wakeMinutes) % MINUTES_PER_DAY + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const activeSpan = spanRaw > 0 ? spanRaw : 900;

  const milestones: TimelineMilestone[] = pacing.windows.map((win) => ({
    key: win.name,
    label: win.label,
    clockLabel: formatCompactHourLabel(win.startMinutes),
    minutesOfDay: win.startMinutes,
    xRatio: win.name === 'morning' ? 0 : win.name === 'afternoon' ? 0.4 : 0.8,
    isCutoff: false,
    targetMl: win.targetMl,
    consumedMl: win.consumedMl,
    remainingMl: win.deficitMl,
    status: win.status,
    isActive: win.status === 'active',
  }));

  milestones.push({
    key: 'cutoff',
    label: 'Cutoff',
    clockLabel: formatCompactHourLabel(cutoffMinutes),
    minutesOfDay: cutoffMinutes,
    xRatio: 1,
    isCutoff: true,
  });

  const sorted = [...todayLogs].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const droplets: TimelineDropletNode[] = [];
  let clusterIndex = 0;

  for (const log of sorted) {
    const dt = new Date(log.timestamp);
    const mins = dt.getHours() * 60 + dt.getMinutes();
    const rel = ((mins - wakeMinutes) % MINUTES_PER_DAY + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    // If logged in the 2h before wake (early-morning spillover), anchor near start; otherwise map cleanly across wake->cutoff.
    const rawX = rel > activeSpan + 180 ? 0.03 : rel / activeSpan;
    const xRatio = Math.round(clamp(rawX, 0.03, 0.97) * 1000) / 1000;

    const prev = droplets[droplets.length - 1];
    let displayX = xRatio;
    if (prev && Math.abs(xRatio - prev.xRatio) < 0.065) {
      clusterIndex += 1;
      const offset = prev.xRatio >= 0.9 ? -0.068 : 0.068;
      displayX = Math.round(clamp(prev.xRatio + offset, 0.03, 0.97) * 1000) / 1000;
    } else {
      clusterIndex = 0;
    }

    const mod = clusterIndex % 3;
    const yOffsetPx = mod === 1 ? -10 : mod === 2 ? 10 : 0;

    droplets.push({
      log,
      xRatio: displayX,
      yOffsetPx,
      radiusPx: computeDropletRadiusPx(log.rawVolumeMl),
      colorHex: BEVERAGE_DROPLET_COLORS[log.beverageType],
      timeLabel: formatClockTime(mins),
    });
  }

  return {
    milestones,
    droplets,
    nowXRatio: clamp(pacing.dayProgressRatio, 0, 1),
  };
}
