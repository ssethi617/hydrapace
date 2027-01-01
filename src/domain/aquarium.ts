import type {
  AquariumCreatureSpec,
  AquariumFishTier,
  AquariumNextUnlock,
  AquariumSpecies,
  AquariumState,
  AquariumStateInput,
  BeverageType,
  BeverageVisualEffect,
  SoundPack,
  TankTheme,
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

export const DAILY_FEATURED_POOL = [
  { species: 'cyan_gold_koi', label: 'Cyan-Gold Koi' },
  { species: 'coral_betta', label: 'Coral Betta' },
  { species: 'celestial_angelfish', label: 'Celestial Angelfish' },
  { species: 'sapphire_discus', label: 'Sapphire Discus' },
  { species: 'lantern_seahorse', label: 'Lantern Seahorse' },
  { species: 'emerald_manta', label: 'Emerald Manta' },
] as const satisfies ReadonlyArray<{ species: AquariumSpecies; label: string }>;

export const SLOSH_TILT_THRESHOLD_DEG = 15;
export const SLOSH_SPEED_THRESHOLD_DEG_PER_SEC = 22;
export const SHAKE_ACCEL_G_THRESHOLD = 1.35;
export const SLOSH_COOLDOWN_MS = 1200;

const MS_PER_UTC_DAY = 86_400_000;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function getDefaultSoundPackForTheme(theme: TankTheme): SoundPack {
  switch (theme) {
    case 'reef':
      return 'crystal_stream';
    case 'glacier':
      return 'glacier_ice';
    case 'zen':
      return 'raindrop';
  }
}

export function pickDailyFeaturedSpecies(dateKey: string): {
  species: AquariumSpecies;
  label: string;
} {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateKey.trim());
  if (!match) {
    return DAILY_FEATURED_POOL[0];
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcDayIndex = Math.floor(Date.UTC(year, month - 1, day) / MS_PER_UTC_DAY);
  const poolSize = DAILY_FEATURED_POOL.length;
  const idx = ((utcDayIndex % poolSize) + poolSize) % poolSize;
  switch (idx) {
    case 0:
      return DAILY_FEATURED_POOL[0];
    case 1:
      return DAILY_FEATURED_POOL[1];
    case 2:
      return DAILY_FEATURED_POOL[2];
    case 3:
      return DAILY_FEATURED_POOL[3];
    case 4:
      return DAILY_FEATURED_POOL[4];
    default:
      return DAILY_FEATURED_POOL[5];
  }
}

export function resolveFishTier(currentStreak: number): AquariumFishTier {
  if (currentStreak >= 30) return 'golden_koi';
  if (currentStreak >= 14) return 'jellyfish';
  if (currentStreak >= 7) return 'catfish';
  if (currentStreak >= 3) return 'tetras';
  return 'base';
}

export function buildAquariumCreatures(
  currentStreak: number,
  dateKey?: string
): AquariumCreatureSpec[] {
  const featured: { species: AquariumSpecies; label: string } =
    dateKey !== undefined ? pickDailyFeaturedSpecies(dateKey) : DAILY_FEATURED_POOL[0];

  const creatures: AquariumCreatureSpec[] = [
    {
      id: `featured-${featured.species}`,
      species: featured.species,
      label: featured.label,
      unlockStreakDay: 0,
      depthBand: [0.34, 0.64],
      baseSpeed: 0.75,
      scale: 1.04,
      depthLayer: 'foreground',
      laneYRatio: 0.48,
      waveAmplitudePx: 14,
      wavePeriodMs: 4200,
      phaseOffsetRad: 0,
      depthOpacity: 1,
    },
    {
      id: 'tetra-1',
      species: 'neon_tetra',
      label: 'Neon Tetra',
      unlockStreakDay: 0,
      depthBand: [0.22, 0.48],
      baseSpeed: 1.05,
      scale: 0.88,
      depthLayer: 'midground',
      laneYRatio: 0.34,
      waveAmplitudePx: 11,
      wavePeriodMs: 3600,
      phaseOffsetRad: 1.2,
      depthOpacity: 0.86,
    },
    {
      id: 'tetra-2',
      species: 'neon_tetra',
      label: 'Neon Tetra',
      unlockStreakDay: 0,
      depthBand: [0.5, 0.8],
      baseSpeed: 0.95,
      scale: 0.74,
      depthLayer: 'background',
      laneYRatio: 0.64,
      waveAmplitudePx: 9,
      wavePeriodMs: 4800,
      phaseOffsetRad: 2.5,
      depthOpacity: 0.56,
    },
  ];

  if (currentStreak >= 3) {
    creatures.push(
      {
        id: 'tetra-3',
        species: 'neon_tetra',
        label: 'Neon Tetra',
        unlockStreakDay: 3,
        depthBand: [0.16, 0.38],
        baseSpeed: 1.15,
        scale: 0.68,
        depthLayer: 'background',
        laneYRatio: 0.25,
        waveAmplitudePx: 10,
        wavePeriodMs: 3900,
        phaseOffsetRad: 0.8,
        depthOpacity: 0.56,
      },
      {
        id: 'tetra-4',
        species: 'neon_tetra',
        label: 'Neon Tetra',
        unlockStreakDay: 3,
        depthBand: [0.58, 0.86],
        baseSpeed: 1.0,
        scale: 0.84,
        depthLayer: 'midground',
        laneYRatio: 0.74,
        waveAmplitudePx: 12,
        wavePeriodMs: 4100,
        phaseOffsetRad: 3.1,
        depthOpacity: 0.86,
      }
    );
  }

  if (currentStreak >= 7) {
    creatures.push({
      id: 'catfish-glass',
      species: 'glass_catfish',
      label: 'Glass Catfish',
      unlockStreakDay: 7,
      depthBand: [0.68, 0.92],
      baseSpeed: 0.68,
      scale: 0.96,
      depthLayer: 'midground',
      laneYRatio: 0.83,
      waveAmplitudePx: 8,
      wavePeriodMs: 5200,
      phaseOffsetRad: 1.9,
      depthOpacity: 0.86,
    });
  }

  if (currentStreak >= 14) {
    creatures.push({
      id: 'jelly-moon',
      species: 'moon_jellyfish',
      label: 'Moon Jellyfish',
      unlockStreakDay: 14,
      depthBand: [0.12, 0.36],
      baseSpeed: 0.42,
      scale: 0.79,
      depthLayer: 'background',
      laneYRatio: 0.18,
      waveAmplitudePx: 20,
      wavePeriodMs: 6600,
      phaseOffsetRad: 4.2,
      depthOpacity: 0.56,
    });
  }

  if (currentStreak >= 30) {
    creatures.push({
      id: 'koi-golden',
      species: 'golden_koi',
      label: 'Golden Koi',
      unlockStreakDay: 30,
      depthBand: [0.42, 0.72],
      baseSpeed: 0.82,
      scale: 1.12,
      depthLayer: 'foreground',
      laneYRatio: 0.56,
      waveAmplitudePx: 16,
      wavePeriodMs: 4600,
      phaseOffsetRad: 2.1,
      depthOpacity: 1,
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

  const featured =
    input.dateKey !== undefined ? pickDailyFeaturedSpecies(input.dateKey) : DAILY_FEATURED_POOL[0];

  return {
    waterLevelRatio,
    percentComplete: Math.min(100, Math.round(rawRatio * 100)),
    swimBounds: { minYRatio, maxYRatio },
    activityEnergy,
    creatures: buildAquariumCreatures(safeStreak, input.dateKey),
    fishTier: resolveFishTier(safeStreak),
    nextUnlock: getNextStreakUnlock(safeStreak),
    isShadowed,
    luminanceScale,
    isSleepMode,
    lightingMode,
    lightBeamOpacity,
    fishSpeedMultiplier,
    depthBias,
    dailyFeaturedSpecies: featured.species,
    dailyFeaturedLabel: featured.label,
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

  const shakeAccelG =
    typeof input.shakeAccelG === 'number' && Number.isFinite(input.shakeAccelG)
      ? Math.max(0, input.shakeAccelG)
      : 0;
  const cooldownElapsed = input.nowMs - input.lastSloshAtMs >= SLOSH_COOLDOWN_MS;
  const tiltTriggered =
    Math.abs(tiltDegClamped) >= SLOSH_TILT_THRESHOLD_DEG &&
    Math.abs(input.angularSpeedDegPerSec) >= SLOSH_SPEED_THRESHOLD_DEG_PER_SEC;
  const shakeTriggered = shakeAccelG >= SHAKE_ACCEL_G_THRESHOLD;
  const shouldTriggerSloshSound = cooldownElapsed && (tiltTriggered || shakeTriggered);

  const tiltIntensity = tiltTriggered
    ? clamp((Math.abs(tiltDegClamped) - SLOSH_TILT_THRESHOLD_DEG) / 20, 0.25, 1)
    : 0;
  const shakeIntensity = shakeTriggered
    ? clamp((shakeAccelG - SHAKE_ACCEL_G_THRESHOLD) / 1.4 + 0.35, 0.35, 1)
    : 0;

  const sloshIntensity = shouldTriggerSloshSound
    ? round2(Math.max(tiltIntensity, shakeIntensity))
    : 0;

  return {
    tiltDegClamped,
    waterSlopeRad,
    currentDirection,
    shouldTriggerSloshSound,
    sloshIntensity,
  };
}
