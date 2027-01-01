import {
  DAILY_FEATURED_POOL,
  SHAKE_ACCEL_G_THRESHOLD,
  buildAquariumCreatures,
  computeTiltSloshPhysics,
  evaluateAquariumState,
  getDefaultSoundPackForTheme,
  getNextStreakUnlock,
  pickDailyFeaturedSpecies,
  resolveBeverageAquariumEffect,
  resolveFishTier,
} from '@/domain/aquarium';

describe('aquarium domain engine', () => {
  it('maps each tank theme to its matched default sound pack', () => {
    expect(getDefaultSoundPackForTheme('reef')).toBe('crystal_stream');
    expect(getDefaultSoundPackForTheme('glacier')).toBe('glacier_ice');
    expect(getDefaultSoundPackForTheme('zen')).toBe('raindrop');
  });

  it('rotates daily featured species strictly by UTC day without repeating consecutive days', () => {
    expect(DAILY_FEATURED_POOL).toHaveLength(6);
    const seen = new Set<string>();
    let previousSpecies = '';

    for (let day = 1; day <= 12; day += 1) {
      const key = `2027-01-${String(day).padStart(2, '0')}`;
      const picked = pickDailyFeaturedSpecies(key);
      expect(picked.species).not.toBe(previousSpecies);
      previousSpecies = picked.species;
      seen.add(picked.species);
    }

    expect(seen.size).toBe(6);

    // Month boundary should also never repeat.
    const jan31 = pickDailyFeaturedSpecies('2027-01-31');
    const feb01 = pickDailyFeaturedSpecies('2027-02-01');
    expect(feb01.species).not.toBe(jan31.species);

    // Malformed date keys safely fall back to the first pool entry.
    expect(pickDailyFeaturedSpecies('not-a-date')).toEqual(DAILY_FEATURED_POOL[0]);
    expect(pickDailyFeaturedSpecies('')).toEqual(DAILY_FEATURED_POOL[0]);
  });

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
    expect(empty.dailyFeaturedSpecies).toBe('cyan_gold_koi');
    expect(empty.dailyFeaturedLabel).toBe('Cyan-Gold Koi');

    const mid = evaluateAquariumState({
      consumedEffectiveMl: 1000,
      totalGoalMl: 2000,
      phase: 'afternoon',
      currentStreak: 2,
      hasPriorHistory: true,
      dateKey: '2027-01-02',
    });
    const expectedMidFeatured = pickDailyFeaturedSpecies('2027-01-02');
    expect(mid.waterLevelRatio).toBe(0.58);
    expect(mid.percentComplete).toBe(50);
    expect(mid.activityEnergy).toBe(0.63);
    expect(mid.fishSpeedMultiplier).toBe(0.93);
    expect(mid.dailyFeaturedSpecies).toBe(expectedMidFeatured.species);
    expect(mid.dailyFeaturedLabel).toBe(expectedMidFeatured.label);
    expect(mid.creatures[0]?.species).toBe(expectedMidFeatured.species);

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

  it('unlocks bioluminescent species by streak with distinct 3D depth lanes and layers', () => {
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
    const maxCreatures = buildAquariumCreatures(30, '2027-01-04');
    expect(maxCreatures).toHaveLength(8);
    expect(getNextStreakUnlock(30)).toBeNull();

    // Verify all 3 depth layers are present and every fish swims on its own distinct lane.
    const layers = new Set(maxCreatures.map((c) => c.depthLayer));
    expect(layers).toEqual(new Set(['background', 'midground', 'foreground']));

    const lanes = new Set(maxCreatures.map((c) => c.laneYRatio));
    expect(lanes.size).toBe(maxCreatures.length);

    for (const creature of maxCreatures) {
      expect(creature.waveAmplitudePx).toBeGreaterThanOrEqual(8);
      expect(creature.waveAmplitudePx).toBeLessThanOrEqual(22);
      expect(creature.wavePeriodMs).toBeGreaterThanOrEqual(3200);
      expect(creature.wavePeriodMs).toBeLessThanOrEqual(6800);
      if (creature.depthLayer === 'background') {
        expect(creature.depthOpacity).toBe(0.56);
        expect(creature.scale).toBeGreaterThanOrEqual(0.68);
        expect(creature.scale).toBeLessThanOrEqual(0.8);
      } else if (creature.depthLayer === 'midground') {
        expect(creature.depthOpacity).toBe(0.86);
        expect(creature.scale).toBeGreaterThanOrEqual(0.84);
        expect(creature.scale).toBeLessThanOrEqual(0.96);
      } else {
        expect(creature.depthOpacity).toBe(1);
        expect(creature.scale).toBeGreaterThanOrEqual(1);
        expect(creature.scale).toBeLessThanOrEqual(1.12);
      }
    }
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

  it('computes tilt slope, shake-impulse slosh, strongest stimulus scaling, and cooldown', () => {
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

    const shakeOnly = computeTiltSloshPhysics({
      tiltDeg: 2,
      angularSpeedDegPerSec: 4,
      nowMs: 5000,
      lastSloshAtMs: 1000,
      shakeAccelG: SHAKE_ACCEL_G_THRESHOLD + 0.7,
    });
    expect(shakeOnly.shouldTriggerSloshSound).toBe(true);
    expect(shakeOnly.sloshIntensity).toBe(0.85);

    const tiltAndStrongerShake = computeTiltSloshPhysics({
      tiltDeg: 18,
      angularSpeedDegPerSec: 25,
      nowMs: 5000,
      lastSloshAtMs: 1000,
      shakeAccelG: 3.5,
    });
    expect(tiltAndStrongerShake.shouldTriggerSloshSound).toBe(true);
    expect(tiltAndStrongerShake.sloshIntensity).toBe(1);

    const leftTiltCooldown = computeTiltSloshPhysics({
      tiltDeg: -60,
      angularSpeedDegPerSec: -40,
      nowMs: 5000,
      lastSloshAtMs: 4500,
      shakeAccelG: 2.2,
    });
    expect(leftTiltCooldown.tiltDegClamped).toBe(-35);
    expect(leftTiltCooldown.currentDirection).toBe(1);
    expect(leftTiltCooldown.shouldTriggerSloshSound).toBe(false);
    expect(leftTiltCooldown.sloshIntensity).toBe(0);

    const invalidShake = computeTiltSloshPhysics({
      tiltDeg: 0,
      angularSpeedDegPerSec: 0,
      nowMs: 5000,
      lastSloshAtMs: 0,
      shakeAccelG: Number.NaN,
    });
    expect(invalidShake.shouldTriggerSloshSound).toBe(false);
  });
});
