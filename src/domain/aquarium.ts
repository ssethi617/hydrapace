import type {
  AquariumCreatureSpec,
  AquariumFishTier,
  AquariumNextUnlock,
  AquariumState,
  AquariumStateInput,
  BeverageType,
  BeverageVisualEffect,
  TiltSloshInput,
  TiltSloshOutput,
} from './types';

export const STREAK_UNLOCK_MILESTONES: ReadonlyArray<{
  days: number;
  tier: AquariumFishTier;
  species: AquariumCreatureSpec['species'];
  label: string;
}> = [
  { days: 3, tier: 'tetras', species: 'neon_tetra', label: 'Extra Neon Tetras' },
  { days: 7, tier: 'catfish', species: 'glass_catfish', label: 'Glowing Glass Catfish' },
  { days: 14, tier: 'jellyfish', species: 'moon_jellyfish', label: 'Bioluminescent Jellyfish' },
  { days: 30, tier: 'golden_koi', species: 'golden_koi', label: 'Golden Koi' },
] as const;

export const SLOSH_TILT_THRESHOLD_DEG = 15;
export const SLOSH_SPEED_THRESHOLD_DEG_PER_SEC = 22;
export const SLOSH_COOLDOWN_MS = 1200;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function resolveFishTier(currentStreak: number): AquariumFishTier {
  if (currentStreak >= 30) return 'golden_koi';
  if (currentStreak >= 14) return 'jellyfish';
  if (currentStreak >= 7) return 'catfish';
  if (currentStreak >= 3) return 'tetras';
  return 'base';
}

export function buildAquariumCreatures(currentStreak: number): AquariumCreatureSpec[] {
  const creatures: AquariumCreatureSpec[] = [
    {
      id: 'koi-cyan-gold',
      species: 'cyan_gold_koi',
      label: 'Cyan-Gold Koi',
      unlockStreakDay: 0,
      depthBand: [0.22, 0.72],
      baseSpeed: 0.75,
      scale: 1.0,
    },
    {
      id: 'tetra-1',
      species: 'neon_tetra',
      label: 'Neon Tetra',
      unlockStreakDay: 0,
      depthBand: [0.28, 0.82],
      baseSpeed: 1.05,
      scale: 0.85,
    },
    {
      id: 'tetra-2',
      species: 'neon_tetra',
      label: 'Neon Tetra',
      unlockStreakDay: 0,
      depthBand: [0.38, 0.88],
      baseSpeed: 0.95,
      scale: 0.78,
    },
  ];

  if (currentStreak >= 3) {
    creatures.push(
      {
        id: 'tetra-3',
        species: 'neon_tetra',
        label: 'Neon Tetra',
        unlockStreakDay: 3,
        depthBand: [0.18, 0.65],
        baseSpeed: 1.15,
        scale: 0.72,
      },
      {
        id: 'tetra-4',
        species: 'neon_tetra',
        label: 'Neon Tetra',
        unlockStreakDay: 3,
        depthBand: [0.44, 0.86],
        baseSpeed: 1.0,
        scale: 0.8,
      }
    );
  }

  if (currentStreak >= 7) {
    creatures.push({
      id: 'catfish-glass',
      species: 'glass_catfish',
      label: 'Glass Catfish',
      unlockStreakDay: 7,
      depthBand: [0.48, 0.9],
      baseSpeed: 0.68,
      scale: 0.96,
    });
  }

  if (currentStreak >= 14) {
    creatures.push({
      id: 'jelly-moon',
      species: 'moon_jellyfish',
      label: 'Moon Jellyfish',
      unlockStreakDay: 14,
      depthBand: [0.16, 0.68],
      baseSpeed: 0.42,
      scale: 0.92,
    });
  }

  if (currentStreak >= 30) {
    creatures.push({
      id: 'koi-golden',
      species: 'golden_koi',
      label: 'Golden Koi',
      unlockStreakDay: 30,
      depthBand: [0.18, 0.62],
      baseSpeed: 0.82,
      scale: 1.08,
    });
  }

  return creatures;
}

export function getNextStreakUnlock(currentStreak: number): AquariumNextUnlock | null {
  const safeStreak = Math.max(0, Math.floor(currentStreak));
  const next = STREAK_UNLOCK_MILESTONES.find((m) => safeStreak < m.days);
  if (!next) {
    return null;
  }
  return {
    species: next.species,
    label: next.label,
    targetStreakDays: next.days,
    daysRemaining: next.days - safeStreak,
  };
}

export function evaluateAquariumState(input: AquariumStateInput): AquariumState {
  const safeGoal = Math.max(1, input.totalGoalMl);
  const safeConsumed = Math.max(0, input.consumedEffectiveMl);
  const rawRatio = clamp(safeConsumed / safeGoal, 0, 1);
  const safeStreak = Math.max(0, Math.floor(input.currentStreak));

  const waterLevelRatio = round2(0.36 + rawRatio * 0.44);
  const minYRatio = round2(Math.max(0.08, 1 - waterLevelRatio + 0.06));
  const maxYRatio = 0.94;
  const activityEnergy = round2(0.25 + rawRatio * 0.75);

  const isSleepMode = input.phase === 'cutoff' || input.phase === 'sleep';
  const isShadowed = !isSleepMode && safeStreak === 0 && input.hasPriorHistory && safeConsumed <= 0;

  const lightingMode = isSleepMode ? 'sleep' : isShadowed ? 'shadowed' : 'bioluminescent';
  const luminanceScale = isSleepMode ? 0.55 : isShadowed ? 0.45 : 1;
  const lightBeamOpacity = isSleepMode ? 0.08 : isShadowed ? 0.18 : 0.36;
  const fishSpeedMultiplier = isSleepMode ? 0.32 : isShadowed ? 0.55 : round2(0.65 + rawRatio * 0.55);
  const depthBias = isSleepMode ? 0.85 : isShadowed ? 0.78 : round2(0.75 - rawRatio * 0.35);

  return {
    waterLevelRatio,
    percentComplete: Math.min(100, Math.round(rawRatio * 100)),
    swimBounds: { minYRatio, maxYRatio },
    activityEnergy,
    creatures: buildAquariumCreatures(safeStreak),
    fishTier: resolveFishTier(safeStreak),
    nextUnlock: getNextStreakUnlock(safeStreak),
    isShadowed,
    luminanceScale,
    isSleepMode,
    lightingMode,
    lightBeamOpacity,
    fishSpeedMultiplier,
    depthBias,
  };
}

export function resolveBeverageAquariumEffect(beverageType: BeverageType): BeverageVisualEffect {
  switch (beverageType) {
    case 'water':
      return 'crystal_cyan';
    case 'electrolytes':
      return 'mineral_shimmer';
    case 'coffee':
    case 'tea':
      return 'amber_swirl';
    case 'alcohol':
      return 'offset_ripple';
    case 'milk':
    case 'juice':
    case 'soda':
      return 'soft_tint';
  }
}

export function computeTiltSloshPhysics(input: TiltSloshInput): TiltSloshOutput {
  const tiltDegClamped = clamp(input.tiltDeg, -35, 35);
  const waterSlopeRad = round2(((tiltDegClamped * Math.PI) / 180) * 0.45);

  let currentDirection: -1 | 0 | 1 = 0;
  if (Math.abs(tiltDegClamped) >= 6) {
    currentDirection = tiltDegClamped > 0 ? -1 : 1;
  }

  const shouldTriggerSloshSound =
    Math.abs(tiltDegClamped) >= SLOSH_TILT_THRESHOLD_DEG &&
    Math.abs(input.angularSpeedDegPerSec) >= SLOSH_SPEED_THRESHOLD_DEG_PER_SEC &&
    input.nowMs - input.lastSloshAtMs >= SLOSH_COOLDOWN_MS;

  const sloshIntensity = shouldTriggerSloshSound
    ? round2(clamp((Math.abs(tiltDegClamped) - SLOSH_TILT_THRESHOLD_DEG) / 20, 0.25, 1))
    : 0;

  return {
    tiltDegClamped,
    waterSlopeRad,
    currentDirection,
    shouldTriggerSloshSound,
    sloshIntensity,
  };
}
