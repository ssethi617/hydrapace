import type { DynamicGoalBreakdown, DynamicGoalInput } from './types';

export const ML_PER_KG_BASELINE = 33;
export const MIN_WEIGHT_KG = 30;
export const MAX_WEIGHT_KG = 220;
export const WORKOUT_BONUS_PER_30_MIN_ML = 350;
export const WARM_WEATHER_THRESHOLD_C = 27;
export const HOT_WEATHER_THRESHOLD_C = 32;
export const WARM_WEATHER_BONUS_ML = 250;
export const HOT_WEATHER_BONUS_ML = 500;

export function calculateBaselineGoalMl(weightKg: number): number {
  const safeWeight = Number.isFinite(weightKg) ? weightKg : 70;
  const clamped = Math.min(MAX_WEIGHT_KG, Math.max(MIN_WEIGHT_KG, safeWeight));
  return Math.round(clamped * ML_PER_KG_BASELINE);
}

export function calculateWeatherAdjustmentMl(dailyHighCelsius: number | null): number {
  if (dailyHighCelsius === null || !Number.isFinite(dailyHighCelsius)) {
    return 0;
  }
  if (dailyHighCelsius > HOT_WEATHER_THRESHOLD_C) {
    return HOT_WEATHER_BONUS_ML;
  }
  if (dailyHighCelsius > WARM_WEATHER_THRESHOLD_C) {
    return WARM_WEATHER_BONUS_ML;
  }
  return 0;
}

export function calculateWorkoutAdjustmentMl(workoutMinutes: number): number {
  if (!Number.isFinite(workoutMinutes) || workoutMinutes <= 0) {
    return 0;
  }
  return Math.round((workoutMinutes / 30) * WORKOUT_BONUS_PER_30_MIN_ML);
}

export function calculateDynamicGoal(input: DynamicGoalInput): DynamicGoalBreakdown {
  const baseMl = calculateBaselineGoalMl(input.weightKg);
  const potentialWeatherAdjustmentMl = calculateWeatherAdjustmentMl(input.dailyHighCelsius);
  const potentialWorkoutAdjustmentMl = calculateWorkoutAdjustmentMl(input.workoutMinutes);

  const weatherAdjustmentMl = input.isPro ? potentialWeatherAdjustmentMl : 0;
  const workoutAdjustmentMl = input.isPro ? potentialWorkoutAdjustmentMl : 0;

  return {
    baseMl,
    weatherAdjustmentMl,
    workoutAdjustmentMl,
    totalGoalMl: baseMl + weatherAdjustmentMl + workoutAdjustmentMl,
    potentialWeatherAdjustmentMl,
    potentialWorkoutAdjustmentMl,
    isDynamicApplied: input.isPro && (weatherAdjustmentMl > 0 || workoutAdjustmentMl > 0),
  };
}
