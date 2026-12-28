export type UnitPreference = 'ml' | 'oz';

export type ThemeMode = 'system' | 'light' | 'dark';

export type BeverageType =
  | 'water'
  | 'electrolytes'
  | 'milk'
  | 'tea'
  | 'coffee'
  | 'juice'
  | 'soda'
  | 'alcohol';

export type LogSource = 'app' | 'widget' | 'notification' | 'health_sync';

export type EnergyLevel = 'low' | 'ok' | 'high';

export type PacingWindowName = 'morning' | 'afternoon' | 'evening';

export type SchedulePhase = PacingWindowName | 'cutoff' | 'sleep';

export type PaceState = 'ahead' | 'on_track' | 'behind' | 'complete' | 'cutoff';

export interface BeverageDefinition {
  type: BeverageType;
  label: string;
  shortLabel: string;
  description: string;
  multiplier: number;
  category: 'optimal' | 'hydrating' | 'offset' | 'dehydrating';
  defaultVolumeMl: number;
  accentKey: 'cerulean' | 'seaglass' | 'amberpace' | 'coraloffset';
}

export interface DrinkLog {
  id: string;
  timestamp: string;
  beverageType: BeverageType;
  rawVolumeMl: number;
  multiplier: number;
  effectiveVolumeMl: number;
  source: LogSource;
  externalSyncId: string | null;
}

export interface ContainerPreset {
  id: string;
  label: string;
  volumeMl: number;
  beverageType: BeverageType;
  isPrimary: boolean;
  sortOrder: number;
}

export interface UserProfile {
  id: number;
  unit: UnitPreference;
  weightKg: number;
  wakeTime: string;
  bedtime: string;
  cutoffMinutesBeforeBed: number;
  primaryContainerMl: number;
  streakFreezes: number;
  isPro: boolean;
  onboardingCompleted: boolean;
  themeMode: ThemeMode;
}

export interface DailyCheckin {
  date: string;
  energyLevel: EnergyLevel;
}

export interface BackoffState {
  consecutiveIgnores: number;
  intervalMultiplier: number;
  pausedUntilWindow: PacingWindowName | null;
}

export type BackoffEvent =
  | { type: 'NOTIFICATION_IGNORED'; nextWindow: PacingWindowName | null }
  | { type: 'DRINK_LOGGED' }
  | { type: 'NOTIFICATION_SNOOZED' }
  | { type: 'WINDOW_CHANGED'; currentWindow: PacingWindowName };

export interface DynamicGoalInput {
  weightKg: number;
  isPro: boolean;
  dailyHighCelsius: number | null;
  workoutMinutes: number;
}

export interface DynamicGoalBreakdown {
  baseMl: number;
  weatherAdjustmentMl: number;
  workoutAdjustmentMl: number;
  totalGoalMl: number;
  potentialWeatherAdjustmentMl: number;
  potentialWorkoutAdjustmentMl: number;
  isDynamicApplied: boolean;
}

export interface WindowSchedule {
  name: PacingWindowName;
  label: string;
  share: number;
  startMinutes: number;
  endMinutes: number;
  startTime: string;
  endTime: string;
  targetMl: number;
}

export interface WindowProgress extends WindowSchedule {
  consumedMl: number;
  deficitMl: number;
  completionRatio: number;
  status: 'upcoming' | 'active' | 'met' | 'missed';
}

export interface PacingEvaluation {
  phase: SchedulePhase;
  activeWindow: PacingWindowName | null;
  cutoffMinutes: number;
  cutoffTime: string;
  totalGoalMl: number;
  consumedEffectiveMl: number;
  rawSignedDeltaMl: number;
  remainingGoalMl: number;
  expectedByNowMl: number;
  paceState: PaceState;
  dayProgressRatio: number;
  windows: WindowProgress[];
  nextWindowName: PacingWindowName | null;
}

export type ReminderReason =
  | 'window_pacing'
  | 'backoff_paused_until_next_window'
  | 'snoozed'
  | 'window_target_met_wait_next'
  | 'goal_met'
  | 'cutoff_reached'
  | 'sleep_window';

export interface NextReminderPlan {
  scheduledAt: string | null;
  delayMinutes: number | null;
  targetWindow: PacingWindowName | null;
  reason: ReminderReason;
  intervalMinutes: number | null;
}

export interface StreakDayInput {
  date: string;
  effectiveVolumeMl: number;
  goalMl: number;
}

export interface EvaluatedStreakDay extends StreakDayInput {
  met: boolean;
  frozen: boolean;
}

export interface StreakEvaluation {
  currentStreak: number;
  longestStreak: number;
  availableFreezes: number;
  daysUntilNextFreeze: number;
  days: EvaluatedStreakDay[];
}

export interface InboundHealthRecord {
  externalSyncId: string;
  timestamp: string;
  rawVolumeMl: number;
  sourceBundleId: string;
  beverageType?: BeverageType;
}

export interface HealthSyncFilterResult {
  toInsert: Array<Omit<DrinkLog, 'id'>>;
  skippedOwnSource: number;
  skippedDuplicate: number;
  skippedInvalid: number;
}

export interface DailySummary {
  date: string;
  label: string;
  effectiveVolumeMl: number;
  rawSignedDeltaMl: number;
  goalMl: number;
  completionRatio: number;
  met: boolean;
  energyLevel: EnergyLevel | null;
  logCount: number;
}

export interface EnergyCorrelationRow {
  energyLevel: EnergyLevel;
  daysCount: number;
  averageCompletionPct: number;
  averageVolumeMl: number;
}

export interface BeverageMixItem {
  beverageType: BeverageType;
  label: string;
  rawVolumeMl: number;
  effectiveVolumeMl: number;
  sharePct: number;
  count: number;
}

export type AquariumSpecies =
  | 'cyan_gold_koi'
  | 'neon_tetra'
  | 'glass_catfish'
  | 'moon_jellyfish'
  | 'golden_koi';

export type AquariumFishTier = 'base' | 'tetras' | 'catfish' | 'jellyfish' | 'golden_koi';

export type AquariumLightingMode = 'bioluminescent' | 'shadowed' | 'sleep';

export type BeverageVisualEffect =
  | 'crystal_cyan'
  | 'mineral_shimmer'
  | 'amber_swirl'
  | 'soft_tint'
  | 'offset_ripple';

export interface AquariumCreatureSpec {
  id: string;
  species: AquariumSpecies;
  label: string;
  unlockStreakDay: number;
  depthBand: readonly [number, number];
  baseSpeed: number;
  scale: number;
}

export interface AquariumNextUnlock {
  species: AquariumSpecies;
  label: string;
  targetStreakDays: number;
  daysRemaining: number;
}

export interface AquariumStateInput {
  consumedEffectiveMl: number;
  totalGoalMl: number;
  phase: SchedulePhase;
  currentStreak: number;
  hasPriorHistory: boolean;
}

export interface AquariumState {
  waterLevelRatio: number;
  percentComplete: number;
  swimBounds: {
    minYRatio: number;
    maxYRatio: number;
  };
  activityEnergy: number;
  creatures: AquariumCreatureSpec[];
  fishTier: AquariumFishTier;
  nextUnlock: AquariumNextUnlock | null;
  isShadowed: boolean;
  luminanceScale: number;
  isSleepMode: boolean;
  lightingMode: AquariumLightingMode;
  lightBeamOpacity: number;
  fishSpeedMultiplier: number;
  depthBias: number;
}

export interface TiltSloshInput {
  tiltDeg: number;
  angularSpeedDegPerSec: number;
  nowMs: number;
  lastSloshAtMs: number;
}

export interface TiltSloshOutput {
  tiltDegClamped: number;
  waterSlopeRad: number;
  currentDirection: -1 | 0 | 1;
  shouldTriggerSloshSound: boolean;
  sloshIntensity: number;
}

export interface TimelineMilestone {
  key: PacingWindowName | 'cutoff';
  label: string;
  clockLabel: string;
  minutesOfDay: number;
  xRatio: number;
  isCutoff: boolean;
}

export interface TimelineDropletNode {
  log: DrinkLog;
  xRatio: number;
  yOffsetPx: number;
  radiusPx: number;
  colorHex: string;
  timeLabel: string;
}

export interface TimelineLayoutInput {
  profile: Pick<UserProfile, 'wakeTime' | 'bedtime' | 'cutoffMinutesBeforeBed'>;
  pacing: Pick<PacingEvaluation, 'windows' | 'cutoffMinutes' | 'dayProgressRatio'>;
  todayLogs: ReadonlyArray<DrinkLog>;
}

export interface TimelineLayout {
  milestones: TimelineMilestone[];
  droplets: TimelineDropletNode[];
  nowXRatio: number;
}

export interface NotificationCopyInput {
  window: PacingWindowName | null;
  primaryContainerMl: number;
  remainingWindowMl: number;
  unit: UnitPreference;
  cutoffTime: string;
}

export interface NotificationCopyResult {
  title: string;
  body: string;
}

export interface HydraDeepLinkAction {
  type: 'log';
  amountMl: number | null;
  beverageType: BeverageType;
  source: LogSource;
}

export interface WidgetSnapshot {
  updatedAt: string;
  effectiveVolumeMl: number;
  goalMl: number;
  percentComplete: number;
  primaryContainerMl: number;
  unit: UnitPreference;
  activeWindowLabel: string;
  activeWindowRemainingMl: number;
  nextReminderTime: string | null;
  cutoffTime: string;
  paceState: PaceState;
  streakDays: number;
  isSleepMode: boolean;
  fishTier: AquariumFishTier;
}
