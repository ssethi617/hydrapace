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
}
