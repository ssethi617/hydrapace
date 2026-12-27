import { useMemo, useState } from 'react';
import { Flame, ShieldCheck, Sun, Wind } from 'lucide-react-native';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  BeverageSheetModal,
  DrinkLogRow,
  EveningCheckinCard,
  HydrationOrbRing,
  PacingWindowStrip,
  QuickLogDock,
  UndoToast,
} from '@/components';
import {
  buildDailySummaries,
  calculateDynamicGoal,
  evaluatePacingStatus,
  evaluateStreakHistory,
  filterLogsForDate,
  formatClockTime,
  formatVolumeCompact,
  parseTimeToMinutes,
  toLocalDateKey,
  type BeverageType,
  type ContainerPreset,
  type DrinkLog,
} from '@/domain';
import { useHydraStore } from '@/store/useHydraStore';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';

function getGreeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function TodayScreen() {
  const { colors } = useHydraTheme();
  const profile = useHydraStore((s) => s.profile);
  const presets = useHydraStore((s) => s.presets);
  const logs = useHydraStore((s) => s.logs);
  const checkins = useHydraStore((s) => s.checkins);
  const backoffState = useHydraStore((s) => s.backoffState);
  const weather = useHydraStore((s) => s.weather);
  const workoutMinutesToday = useHydraStore((s) => s.workoutMinutesToday);
  const lastNextPlan = useHydraStore((s) => s.lastNextPlan);
  const undoToast = useHydraStore((s) => s.undoToast);
  const statusBanner = useHydraStore((s) => s.statusBanner);

  const logDrink = useHydraStore((s) => s.logDrink);
  const editDrink = useHydraStore((s) => s.editDrink);
  const deleteDrink = useHydraStore((s) => s.deleteDrink);
  const undoLastLog = useHydraStore((s) => s.undoLastLog);
  const dismissUndoToast = useHydraStore((s) => s.dismissUndoToast);
  const clearStatusBanner = useHydraStore((s) => s.clearStatusBanner);
  const saveCheckin = useHydraStore((s) => s.saveCheckin);

  const [sheetVisible, setSheetVisible] = useState(false);
  const [editingLog, setEditingLog] = useState<DrinkLog | null>(null);

  const now = useMemo(() => new Date(), [logs.length]);
  const todayKey = toLocalDateKey(now);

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

  const todayLogs = useMemo(() => filterLogsForDate(logs, todayKey), [logs, todayKey]);

  const pacing = useMemo(
    () =>
      evaluatePacingStatus({
        now,
        profile,
        totalGoalMl: goal.totalGoalMl,
        todayLogs,
      }),
    [goal.totalGoalMl, now, profile, todayLogs]
  );

  const streak = useMemo(() => {
    const summaries = buildDailySummaries({
      logs,
      checkins,
      dailyGoalMl: goal.totalGoalMl,
      endDate: now,
      daysCount: 30,
    });
    return evaluateStreakHistory(
      summaries.map((s) => ({
        date: s.date,
        effectiveVolumeMl: s.effectiveVolumeMl,
        goalMl: s.goalMl,
      })),
      profile.streakFreezes
    );
  }, [checkins, goal.totalGoalMl, logs, now, profile.streakFreezes]);

  const todayCheckin = checkins.find((c) => c.date === todayKey)?.energyLevel ?? null;
  const dynamicDelta = goal.weatherAdjustmentMl + goal.workoutAdjustmentMl;

  const handleLogPreset = (preset: ContainerPreset) => {
    logDrink({
      rawVolumeMl: preset.volumeMl,
      beverageType: preset.beverageType,
      source: 'app',
    }).catch(() => {});
  };

  const handleOpenOther = () => {
    setEditingLog(null);
    setSheetVisible(true);
  };

  const handleOpenEdit = (log: DrinkLog) => {
    setEditingLog(log);
    setSheetVisible(true);
  };

  const handleSheetSave = (payload: {
    beverageType: BeverageType;
    rawVolumeMl: number;
    timestamp: Date;
    editingId?: string;
  }) => {
    if (payload.editingId) {
      editDrink({
        id: payload.editingId,
        rawVolumeMl: payload.rawVolumeMl,
        beverageType: payload.beverageType,
        timestamp: payload.timestamp,
      }).catch(() => {});
    } else {
      logDrink({
        rawVolumeMl: payload.rawVolumeMl,
        beverageType: payload.beverageType,
        timestamp: payload.timestamp,
        source: 'app',
      }).catch(() => {});
    }
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.canvas }}>
      <View style={{ flex: 1 }}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 18,
            paddingTop: 10,
            paddingBottom: 92,
            gap: 15,
          }}
        >
          {/* Header */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <View>
              <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 12.5, color: colors.inkSecondary }}>
                {getGreeting(now)} · {now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
              </Text>
              <Text style={{ fontFamily: FONT_FAMILY.extrabold, fontSize: 25, color: colors.ink, letterSpacing: -0.6 }}>
                HydraPace
              </Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.border,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 999,
                }}
              >
                <Flame size={14} color={streak.currentStreak > 0 ? colors.warning : colors.inkTertiary} />
                <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: colors.ink, ...TABULAR_NUMS }}>
                  {streak.currentStreak}d
                </Text>
              </View>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  backgroundColor: colors.accentTealSoft,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 999,
                }}
              >
                <ShieldCheck size={14} color={colors.accentTeal} />
                <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: colors.accentTeal, ...TABULAR_NUMS }}>
                  {streak.availableFreezes}
                </Text>
              </View>
            </View>
          </View>

          {statusBanner && (
            <Pressable
              onPress={clearStatusBanner}
              style={{
                backgroundColor: colors.primarySoft,
                borderRadius: 14,
                paddingHorizontal: 13,
                paddingVertical: 10,
              }}
            >
              <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 12, color: colors.primary }}>
                {statusBanner}
              </Text>
            </Pressable>
          )}

          {/* Optional Dynamic Goal Strip when Pro active */}
          {goal.isDynamicApplied && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                backgroundColor: colors.surface,
                borderRadius: 14,
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              {goal.weatherAdjustmentMl > 0 && <Sun size={14} color={colors.warning} />}
              {goal.workoutAdjustmentMl > 0 && <Wind size={14} color={colors.accentTeal} />}
              <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 12, color: colors.inkSecondary, ...TABULAR_NUMS }}>
                Dynamic target active: base {formatVolumeCompact(goal.baseMl, profile.unit)}
                {goal.weatherAdjustmentMl > 0 ? ` + ${formatVolumeCompact(goal.weatherAdjustmentMl, profile.unit)} heat` : ''}
                {goal.workoutAdjustmentMl > 0 ? ` + ${formatVolumeCompact(goal.workoutAdjustmentMl, profile.unit)} workout` : ''}
              </Text>
            </View>
          )}

          {/* Hero Living Liquid Orb */}
          <HydrationOrbRing
            pacing={pacing}
            unit={profile.unit}
            isDynamicGoal={goal.isDynamicApplied}
            goalDeltaLabel={dynamicDelta > 0 ? `+${formatVolumeCompact(dynamicDelta, profile.unit)}` : null}
          />

          {/* 3-window pacing strip */}
          <PacingWindowStrip
            pacing={pacing}
            nextPlan={lastNextPlan}
            backoffState={backoffState}
            unit={profile.unit}
          />

          {/* 1-tap primary bottle + secondary presets + back-date */}
          <QuickLogDock
            presets={presets}
            unit={profile.unit}
            onLogPreset={handleLogPreset}
            onOpenOtherDrink={handleOpenOther}
          />

          {/* 1-tap evening energy check-in */}
          <EveningCheckinCard
            selectedEnergy={todayCheckin}
            cutoffTimeLabel={formatClockTime(parseTimeToMinutes(pacing.cutoffTime))}
            onSelectEnergy={(level) => {
              saveCheckin(level, todayKey).catch(() => {});
            }}
          />

          {/* Today's drink timeline */}
          <View style={{ gap: 9 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 15, color: colors.ink }}>
                Today’s Log
              </Text>
              <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 12, color: colors.inkTertiary, ...TABULAR_NUMS }}>
                {todayLogs.length} {todayLogs.length === 1 ? 'entry' : 'entries'} · tap to edit
              </Text>
            </View>

            {todayLogs.length === 0 ? (
              <View
                style={{
                  backgroundColor: colors.surface,
                  borderRadius: 18,
                  padding: 20,
                  borderWidth: 1,
                  borderColor: colors.border,
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 14, color: colors.ink }}>
                  Ready for your first glass
                </Text>
                <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 12.5, color: colors.inkSecondary, textAlign: 'center' }}>
                  Tap +{formatVolumeCompact(profile.primaryContainerMl, profile.unit)} above or log a morning coffee with automatic multipliers.
                </Text>
              </View>
            ) : (
              todayLogs.map((log) => (
                <DrinkLogRow
                  key={log.id}
                  log={log}
                  unit={profile.unit}
                  onPressEdit={handleOpenEdit}
                  onDelete={(id) => {
                    deleteDrink(id).catch(() => {});
                  }}
                />
              ))
            )}
          </View>
        </ScrollView>

        <UndoToast
          toast={undoToast}
          onUndo={() => {
            undoLastLog().catch(() => {});
          }}
          onDismiss={dismissUndoToast}
        />

        <BeverageSheetModal
          visible={sheetVisible}
          unit={profile.unit}
          editingLog={editingLog}
          onClose={() => setSheetVisible(false)}
          onSave={handleSheetSave}
          onDelete={(id) => {
            deleteDrink(id).catch(() => {});
          }}
        />
      </View>
    </SafeAreaView>
  );
}
