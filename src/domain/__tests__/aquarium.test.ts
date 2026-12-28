import {
  buildAquariumCreatures,
  computeTiltSloshPhysics,
  evaluateAquariumState,
  getNextStreakUnlock,
  resolveBeverageAquariumEffect,
  resolveFishTier,
} from '@/domain/aquarium';

describe('aquarium domain engine', () => {
  it('computes water level, swim bounds, and activity energy proportionally', () => {
    const empty = evaluateAquariumState({
      consumedEffectiveMl: 0,
      totalGoalMl: 2000,
      phase: 'morning',
      currentStreak: 0,
      hasPriorHistory: false,
    });
    expect(empty.waterLevelRatio).toBe(0.36);
    expect(empty.percentComplete).toBe(0);
    expect(empty.activityEnergy).toBe(0.25);
    expect(empty.isShadowed).toBe(false);
    expect(empty.lightingMode).toBe('bioluminescent');
    expect(empty.swimBounds.minYRatio).toBeCloseTo(0.7, 2);

    const mid = evaluateAquariumState({
      consumedEffectiveMl: 1000,
      totalGoalMl: 2000,
      phase: 'afternoon',
      currentStreak: 2,
      hasPriorHistory: true,
    });
    expect(mid.waterLevelRatio).toBe(0.58);
    expect(mid.percentComplete).toBe(50);
    expect(mid.activityEnergy).toBe(0.63);
    expect(mid.fishSpeedMultiplier).toBe(0.93);

    const full = evaluateAquariumState({
      consumedEffectiveMl: 2500,
      totalGoalMl: 2000,
      phase: 'evening',
      currentStreak: 10,
      hasPriorHistory: true,
    });
    expect(full.waterLevelRatio).toBe(0.8);
    expect(full.percentComplete).toBe(100);
    expect(full.activityEnergy).toBe(1);
    expect(full.swimBounds.minYRatio).toBe(0.26);
  });

  it('unlocks bioluminescent species by streak without ever removing base fish', () => {
    expect(resolveFishTier(0)).toBe('base');
    expect(buildAquariumCreatures(0)).toHaveLength(3);
    expect(getNextStreakUnlock(0)).toEqual({
      species: 'neon_tetra',
      label: 'Extra Neon Tetras',
      targetStreakDays: 3,
      daysRemaining: 3,
    });

    expect(resolveFishTier(3)).toBe('tetras');
    expect(buildAquariumCreatures(3)).toHaveLength(5);
    expect(getNextStreakUnlock(4)?.targetStreakDays).toBe(7);

    expect(resolveFishTier(7)).toBe('catfish');
    expect(buildAquariumCreatures(7)).toHaveLength(6);
    expect(getNextStreakUnlock(7)?.targetStreakDays).toBe(14);

    expect(resolveFishTier(14)).toBe('jellyfish');
    expect(buildAquariumCreatures(14)).toHaveLength(7);
    expect(getNextStreakUnlock(20)?.targetStreakDays).toBe(30);

    expect(resolveFishTier(30)).toBe('golden_koi');
    expect(buildAquariumCreatures(30)).toHaveLength(8);
    expect(getNextStreakUnlock(30)).toBeNull();
  });

  it('applies zero-guilt shadow mode and bedtime sleep mode accurately', () => {
    const shadowed = evaluateAquariumState({
      consumedEffectiveMl: 0,
      totalGoalMl: 2000,
      phase: 'morning',
      currentStreak: 0,
      hasPriorHistory: true,
    });
    expect(shadowed.isShadowed).toBe(true);
    expect(shadowed.lightingMode).toBe('shadowed');
    expect(shadowed.luminanceScale).toBe(0.45);
    expect(shadowed.lightBeamOpacity).toBe(0.18);
    expect(shadowed.fishSpeedMultiplier).toBe(0.55);
    expect(shadowed.depthBias).toBe(0.78);
    expect(shadowed.creatures.length).toBe(3);

    const brightened = evaluateAquariumState({
      consumedEffectiveMl: 250,
      totalGoalMl: 2000,
      phase: 'morning',
      currentStreak: 0,
      hasPriorHistory: true,
    });
    expect(brightened.isShadowed).toBe(false);
    expect(brightened.luminanceScale).toBe(1);

    const cutoffSleep = evaluateAquariumState({
      consumedEffectiveMl: 1800,
      totalGoalMl: 2000,
      phase: 'cutoff',
      currentStreak: 5,
      hasPriorHistory: true,
    });
    expect(cutoffSleep.isSleepMode).toBe(true);
    expect(cutoffSleep.isShadowed).toBe(false);
    expect(cutoffSleep.lightingMode).toBe('sleep');
    expect(cutoffSleep.lightBeamOpacity).toBe(0.08);
    expect(cutoffSleep.fishSpeedMultiplier).toBe(0.32);
    expect(cutoffSleep.depthBias).toBe(0.85);

    const nightSleep = evaluateAquariumState({
      consumedEffectiveMl: 0,
      totalGoalMl: 0,
      phase: 'sleep',
      currentStreak: -2,
      hasPriorHistory: true,
    });
    expect(nightSleep.isSleepMode).toBe(true);
    expect(nightSleep.isShadowed).toBe(false);
    expect(nightSleep.creatures.length).toBe(3);
  });

  it('maps beverage science effects', () => {
    expect(resolveBeverageAquariumEffect('water')).toBe('crystal_cyan');
    expect(resolveBeverageAquariumEffect('electrolytes')).toBe('mineral_shimmer');
    expect(resolveBeverageAquariumEffect('coffee')).toBe('amber_swirl');
    expect(resolveBeverageAquariumEffect('tea')).toBe('amber_swirl');
    expect(resolveBeverageAquariumEffect('alcohol')).toBe('offset_ripple');
    expect(resolveBeverageAquariumEffect('milk')).toBe('soft_tint');
    expect(resolveBeverageAquariumEffect('juice')).toBe('soft_tint');
    expect(resolveBeverageAquariumEffect('soda')).toBe('soft_tint');
  });

  it('computes gyroscope tilt slope, current direction, and throttled slosh sound', () => {
    const neutral = computeTiltSloshPhysics({
      tiltDeg: 3,
      angularSpeedDegPerSec: 10,
      nowMs: 5000,
      lastSloshAtMs: 0,
    });
    expect(neutral.currentDirection).toBe(0);
    expect(neutral.shouldTriggerSloshSound).toBe(false);
    expect(neutral.sloshIntensity).toBe(0);

    const rightTiltSlosh = computeTiltSloshPhysics({
      tiltDeg: 25,
      angularSpeedDegPerSec: 30,
      nowMs: 5000,
      lastSloshAtMs: 1000,
    });
    expect(rightTiltSlosh.tiltDegClamped).toBe(25);
    expect(rightTiltSlosh.currentDirection).toBe(-1);
    expect(rightTiltSlosh.shouldTriggerSloshSound).toBe(true);
    expect(rightTiltSlosh.sloshIntensity).toBe(0.5);

    const leftTiltClamped = computeTiltSloshPhysics({
      tiltDeg: -60,
      angularSpeedDegPerSec: -40,
      nowMs: 5000,
      lastSloshAtMs: 4500,
    });
    expect(leftTiltClamped.tiltDegClamped).toBe(-35);
    expect(leftTiltClamped.currentDirection).toBe(1);
    expect(leftTiltClamped.shouldTriggerSloshSound).toBe(false);
  });
});
