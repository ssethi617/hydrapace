import {
  formatClockTime,
  formatIsoClockTime,
  formatSignedVolume,
  formatVolume,
  formatVolumeCompact,
  formatWeight,
  kgToLb,
  lbToKg,
  mlToOz,
  ozToMl,
} from '@/domain/units';

describe('units domain', () => {
  it('converts ml/oz and kg/lb accurately', () => {
    expect(Math.round(mlToOz(500))).toBe(17);
    expect(ozToMl(16)).toBe(473);
    expect(kgToLb(70)).toBe(154);
    expect(lbToKg(154)).toBeCloseTo(69.9, 1);
  });

  it('formats volumes, signed deltas, weights, and clock times', () => {
    expect(formatVolume(2500, 'ml')).toBe('2,500 ml');
    expect(formatVolume(500, 'oz')).toBe('17 oz');
    expect(formatVolumeCompact(1000, 'ml')).toBe('1L');
    expect(formatVolumeCompact(1250, 'ml')).toBe('1.25L');
    expect(formatVolumeCompact(1500, 'ml')).toBe('1.5L');
    expect(formatVolumeCompact(750, 'ml')).toBe('750ml');
    expect(formatVolumeCompact(500, 'oz')).toBe('17oz');
    expect(formatSignedVolume(500, 'ml')).toBe('+500 ml');
    expect(formatSignedVolume(-175, 'ml')).toBe('−175 ml');
    expect(formatWeight(70, 'ml')).toBe('70 kg');
    expect(formatWeight(70, 'oz')).toBe('154 lb');
    expect(formatClockTime(0)).toBe('12:00 AM');
    expect(formatClockTime(720)).toBe('12:00 PM');
    expect(formatClockTime(15 * 60 + 5)).toBe('3:05 PM');
    expect(formatIsoClockTime(new Date(2026, 11, 27, 9, 45).toISOString())).toBe('9:45 AM');
  });
});
