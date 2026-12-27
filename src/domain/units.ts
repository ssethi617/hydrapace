import type { UnitPreference } from './types';

export const ML_PER_OZ = 29.5735295625;
export const LB_PER_KG = 2.2046226218;

export function mlToOz(ml: number): number {
  return ml / ML_PER_OZ;
}

export function ozToMl(oz: number): number {
  return Math.round(oz * ML_PER_OZ);
}

export function kgToLb(kg: number): number {
  return Math.round(kg * LB_PER_KG);
}

export function lbToKg(lb: number): number {
  return Math.round((lb / LB_PER_KG) * 10) / 10;
}

export function formatVolume(volumeMl: number, unit: UnitPreference): string {
  if (unit === 'oz') {
    const rounded = Math.round(mlToOz(volumeMl));
    return `${rounded} oz`;
  }
  return `${Math.round(volumeMl).toLocaleString('en-US')} ml`;
}

export function formatVolumeCompact(volumeMl: number, unit: UnitPreference): string {
  if (unit === 'oz') {
    const rounded = Math.round(mlToOz(volumeMl));
    return `${rounded}oz`;
  }
  if (Math.abs(volumeMl) >= 1000) {
    const liters = volumeMl / 1000;
    const formatted = Number.isInteger(liters) ? liters.toFixed(0) : liters.toFixed(2).replace(/0$/, '');
    return `${formatted}L`;
  }
  return `${Math.round(volumeMl)}ml`;
}

export function formatSignedVolume(volumeMl: number, unit: UnitPreference): string {
  if (volumeMl < 0) {
    return `−${formatVolume(Math.abs(volumeMl), unit)}`;
  }
  return `+${formatVolume(volumeMl, unit)}`;
}

export function formatWeight(weightKg: number, unit: UnitPreference): string {
  if (unit === 'oz') {
    return `${kgToLb(weightKg)} lb`;
  }
  return `${Math.round(weightKg)} kg`;
}

export function formatClockTime(minutesFromMidnight: number): string {
  const normalized = ((Math.round(minutesFromMidnight) % 1440) + 1440) % 1440;
  const hours24 = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${mins.toString().padStart(2, '0')} ${period}`;
}

export function formatIsoClockTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  return formatClockTime(date.getHours() * 60 + date.getMinutes());
}
