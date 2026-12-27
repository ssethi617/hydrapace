import {
  calculateBaselineGoalMl,
  calculateDynamicGoal,
  calculateWeatherAdjustmentMl,
  calculateWorkoutAdjustmentMl,
} from '@/domain/goal';

describe('goal domain', () => {
  it('calculates weight-based baseline goal clamped to safe bounds', () => {
    expect(calculateBaselineGoalMl(75)).toBe(2475);
    expect(calculateBaselineGoalMl(10)).toBe(30 * 33);
    expect(calculateBaselineGoalMl(300)).toBe(220 * 33);
    expect(calculateBaselineGoalMl(Number.NaN)).toBe(70 * 33);
  });

  it('calculates weather adjustments accurately', () => {
    expect(calculateWeatherAdjustmentMl(null)).toBe(0);
    expect(calculateWeatherAdjustmentMl(Number.NaN)).toBe(0);
    expect(calculateWeatherAdjustmentMl(27)).toBe(0);
    expect(calculateWeatherAdjustmentMl(28)).toBe(250);
    expect(calculateWeatherAdjustmentMl(32)).toBe(250);
    expect(calculateWeatherAdjustmentMl(33)).toBe(500);
  });

  it('calculates workout bonus at +350ml per 30 minutes', () => {
    expect(calculateWorkoutAdjustmentMl(0)).toBe(0);
    expect(calculateWorkoutAdjustmentMl(-15)).toBe(0);
    expect(calculateWorkoutAdjustmentMl(Number.POSITIVE_INFINITY)).toBe(0);
    expect(calculateWorkoutAdjustmentMl(30)).toBe(350);
    expect(calculateWorkoutAdjustmentMl(45)).toBe(525);
  });

  it('applies dynamic adjustments only for Pro users while exposing potential bonuses', () => {
    const freeResult = calculateDynamicGoal({
      weightKg: 70,
      isPro: false,
      dailyHighCelsius: 34,
      workoutMinutes: 60,
    });
    expect(freeResult.baseMl).toBe(2310);
    expect(freeResult.weatherAdjustmentMl).toBe(0);
    expect(freeResult.workoutAdjustmentMl).toBe(0);
    expect(freeResult.totalGoalMl).toBe(2310);
    expect(freeResult.potentialWeatherAdjustmentMl).toBe(500);
    expect(freeResult.potentialWorkoutAdjustmentMl).toBe(700);
    expect(freeResult.isDynamicApplied).toBe(false);

    const proResult = calculateDynamicGoal({
      weightKg: 70,
      isPro: true,
      dailyHighCelsius: 34,
      workoutMinutes: 60,
    });
    expect(proResult.weatherAdjustmentMl).toBe(500);
    expect(proResult.workoutAdjustmentMl).toBe(700);
    expect(proResult.totalGoalMl).toBe(3510);
    expect(proResult.isDynamicApplied).toBe(true);

    const proCalm = calculateDynamicGoal({
      weightKg: 70,
      isPro: true,
      dailyHighCelsius: 22,
      workoutMinutes: 0,
    });
    expect(proCalm.isDynamicApplied).toBe(false);
    expect(proCalm.totalGoalMl).toBe(2310);
  });
});
