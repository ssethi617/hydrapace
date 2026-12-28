import { useMemo, useState } from 'react';
import { Flame, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react-native';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BeverageIcon, DrinkLogRow, HydrationBarChart, getBeverageAccentColors } from '@/components';
import {
  buildDailySummaries,
  calculateDynamicGoal,
  computeBeverageBreakdown,
  computeEnergyHydrationCorrelation,
  evaluateStreakHistory,
  filterLogsForDate,
  formatVolume,
  getBeverageDefinition,
  toLocalDateKey,
} from '@/domain';
import { useHydraStore } from '@/store/useHydraStore';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';

export default function HistoryScreen() {
  const { colors } = useHydraTheme();
  const profile = useHydraStore((s) => s.profile);
  const logs = useHydraStore((s) => s.logs);
  const checkins = useHydraStore((s) => s.checkins);
  const weather = useHydraStore((s) => s.weather);
  const workoutMinutesToday = useHydraStore((s) => s.workoutMinutesToday);
  const loadSampleHistory = useHydraStore((s) => s.loadSampleHistory);

  const [range, setRange] = useState<7 | 30>(7);
  const now = useMemo(() => new Date(), [logs.length]);
  const [selectedDate, setSelectedDate] = useState<string>(toLocalDateKey(now));

  const goal = useMemo(
    () =>
      calculateDynamicGoal({
        weightKg: profile.weightKg,
        isPro: profile.isPro,
        dailyHighCelsius: weather?.highCelsius ?? null,
        workoutMinutes: workoutMinutesToday,
      }),
    [profile.isPro, profile.weightKg, weather?.highCelsius, workoutMinutesToday]
  );

  const summaries = useMemo(
    () =>
      buildDailySummaries({
        logs,
        checkins,
        dailyGoalMl: goal.totalGoalMl,
        endDate: now,
        daysCount: range,
      }),
    [checkins, goal.totalGoalMl, logs, now, range]
  );

  const streak = useMemo(
    () =>
      evaluateStreakHistory(
        summaries.map((s) => ({
          date: s.date,
          effectiveVolumeMl: s.effectiveVolumeMl,
          goalMl: s.goalMl,
        })),
        profile.streakFreezes
      ),
    [profile.streakFreezes, summaries]
  );

  const correlation = useMemo(() => computeEnergyHydrationCorrelation(summaries), [summaries]);
  const beverageMix = useMemo(() => computeBeverageBreakdown(logs), [logs]);
  const activeDateKey = summaries.some((s) => s.date === selectedDate)
    ? selectedDate
    : (summaries[summaries.length - 1]?.date ?? toLocalDateKey(now));
  const activeSummary = summaries.find((s) => s.date === activeDateKey);
  const activeLogs = useMemo(() => filterLogsForDate(logs, activeDateKey), [activeDateKey, logs]);

  const metDaysCount = summaries.filter((d) => d.met).length;
  const avgPct = Math.round(
    summaries.reduce((sum, d) => sum + Math.min(130, d.completionRatio * 100), 0) / summaries.length
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingTop: 10,
          paddingBottom: 112,
          gap: 15,
        }}
      >
        {/* Header & 7D / 30D toggle */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View>
            <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 12.5, color: colors.inkSecondary }}>
              Consistency & payoff
            </Text>
            <Text style={{ fontFamily: FONT_FAMILY.extrabold, fontSize: 25, color: colors.ink, letterSpacing: -0.6 }}>
              History
            </Text>
          </View>

          <View
            style={{
              flexDirection: 'row',
              backgroundColor: colors.surfaceMuted,
              borderRadius: 12,
              padding: 3,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            {([7, 30] as const).map((days) => {
              const active = range === days;
              return (
                <Pressable
                  key={days}
                  accessibilityRole="button"
                  onPress={() => setRange(days)}
                  style={{
                    minHeight: 36,
                    paddingHorizontal: 13,
                    borderRadius: 9,
                    backgroundColor: active ? colors.surface : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: FONT_FAMILY.bold,
                      fontSize: 12.5,
                      color: active ? colors.ink : colors.inkSecondary,
                      ...TABULAR_NUMS,
                    }}
                  >
                    {days}D
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Anti-fragile streak & freezes card */}
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 22,
            padding: 16,
            borderWidth: 1,
            borderColor: colors.border,
            flexDirection: 'row',
            gap: 10,
          }}
        >
          <View style={{ flex: 1, gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Flame size={14} color={colors.warning} />
              <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 11.5, color: colors.inkSecondary }}>
                Active streak
              </Text>
            </View>
            <Text style={{ fontFamily: FONT_FAMILY.extrabold, fontSize: 22, color: colors.ink, ...TABULAR_NUMS }}>
              {streak.currentStreak} days
            </Text>
            <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11, color: colors.inkTertiary, ...TABULAR_NUMS }}>
              Best: {streak.longestStreak}d · {avgPct}% avg
            </Text>
          </View>

          <View style={{ width: 1, backgroundColor: colors.border }} />

          <View style={{ flex: 1, gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <ShieldCheck size={14} color={colors.accentTeal} />
              <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 11.5, color: colors.inkSecondary }}>
                Streak Freezes
              </Text>
            </View>
            <Text style={{ fontFamily: FONT_FAMILY.extrabold, fontSize: 22, color: colors.accentTeal, ...TABULAR_NUMS }}>
              {streak.availableFreezes} / 2
            </Text>
            <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11, color: colors.inkTertiary, ...TABULAR_NUMS }}>
              Next earned in {streak.daysUntilNextFreeze}d
            </Text>
          </View>
        </View>

        {/* Interactive Bar Chart card */}
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 22,
            padding: 16,
            borderWidth: 1,
            borderColor: colors.border,
            gap: 12,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View>
              <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14, color: colors.ink }}>
                Daily Completion vs. Target
              </Text>
              <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11.5, color: colors.inkSecondary, ...TABULAR_NUMS }}>
                {metDaysCount} of {range} days met · dashed line = {formatVolume(goal.totalGoalMl, profile.unit)}
              </Text>
            </View>
          </View>

          <HydrationBarChart
            summaries={summaries}
            streakDays={streak.days}
            selectedDate={activeDateKey}
            onSelectDate={setSelectedDate}
          />

          {logs.length < 3 && (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                loadSampleHistory().catch(() => {});
              }}
              style={{
                minHeight: 42,
                borderRadius: 12,
                backgroundColor: colors.primarySoft,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                marginTop: 2,
              }}
            >
              <Sparkles size={14} color={colors.primary} />
              <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12.5, color: colors.primary }}>
                Load 10-Day Sample History to Explore Insights
              </Text>
            </Pressable>
          )}
        </View>

        {/* Selected day glass-by-glass breakdown */}
        <View style={{ gap: 9 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14.5, color: colors.ink, ...TABULAR_NUMS }}>
              {activeDateKey} Breakdown
            </Text>
            <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 12, color: colors.primary, ...TABULAR_NUMS }}>
              {activeSummary ? formatVolume(activeSummary.effectiveVolumeMl, profile.unit) : '0 ml'}
              {activeSummary?.energyLevel ? ` · Energy: ${activeSummary.energyLevel.toUpperCase()}` : ''}
            </Text>
          </View>

          {activeLogs.length === 0 ? (
            <View
              style={{
                backgroundColor: colors.surface,
                borderRadius: 16,
                padding: 16,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 12.5, color: colors.inkSecondary }}>
                No drinks logged on {activeDateKey}. Tap another bar above to inspect past days.
              </Text>
            </View>
          ) : (
            activeLogs.map((log) => (
              <DrinkLogRow key={log.id} log={log} unit={profile.unit} />
            ))
          )}
        </View>

        {/* Hydration x Energy outcome correlation */}
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 22,
            padding: 16,
            borderWidth: 1,
            borderColor: colors.border,
            gap: 11,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <TrendingUp size={16} color={colors.accentTeal} />
            <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14, color: colors.ink }}>
              Hydration × Energy Correlation
            </Text>
          </View>

          {correlation.map((row) => {
            const label = row.energyLevel === 'high' ? 'High Energy' : row.energyLevel === 'ok' ? 'OK Energy' : 'Low Energy';
            const barColor =
              row.energyLevel === 'high'
                ? colors.accentTeal
                : row.energyLevel === 'ok'
                ? colors.primary
                : colors.warning;
            return (
              <View key={row.energyLevel} style={{ gap: 5 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 12.5, color: colors.ink }}>
                    {label}{' '}
                    <Text style={{ color: colors.inkTertiary, fontFamily: FONT_FAMILY.medium }}>
                      ({row.daysCount} {row.daysCount === 1 ? 'day' : 'days'})
                    </Text>
                  </Text>
                  <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12.5, color: barColor, ...TABULAR_NUMS }}>
                    {row.daysCount > 0 ? `${row.averageCompletionPct}% avg` : '—'}
                  </Text>
                </View>
                <View style={{ height: 7, borderRadius: 999, backgroundColor: colors.surfaceMuted, overflow: 'hidden' }}>
                  <View
                    style={{
                      height: '100%',
                      width: `${Math.min(100, row.averageCompletionPct)}%`,
                      borderRadius: 999,
                      backgroundColor: barColor,
                    }}
                  />
                </View>
              </View>
            );
          })}
        </View>

        {/* Beverage mix */}
        {beverageMix.length > 0 && (
          <View
            style={{
              backgroundColor: colors.surface,
              borderRadius: 22,
              padding: 16,
              borderWidth: 1,
              borderColor: colors.border,
              gap: 10,
            }}
          >
            <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14, color: colors.ink }}>
              Beverage Science Mix
            </Text>
            {beverageMix.map((item) => {
              const def = getBeverageDefinition(item.beverageType);
              const accent = getBeverageAccentColors(def.accentKey, colors);
              return (
                <View
                  key={item.beverageType}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                    <View
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 9,
                        backgroundColor: accent.bg,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <BeverageIcon type={item.beverageType} size={15} color={accent.fg} />
                    </View>
                    <View>
                      <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 13, color: colors.ink }}>
                        {item.label}
                      </Text>
                      <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11, color: colors.inkTertiary, ...TABULAR_NUMS }}>
                        {item.count}× · {formatVolume(item.rawVolumeMl, profile.unit)} raw
                      </Text>
                    </View>
                  </View>
                  <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 13, color: accent.fg, ...TABULAR_NUMS }}>
                    {item.sharePct}%
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
