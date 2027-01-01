import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  AlarmClock,
  Fish,
  HeartPulse,
  Moon,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react-native';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BeverageSheetModal,
  BioluminescentAquarium,
  GraphicalTimelineTracker,
  HoldToPourButton,
  ReefInfoSheet,
  UndoToast,
} from '@/components';
import {
  buildDailySummaries,
  buildTimelineLayout,
  calculateDynamicGoal,
  evaluateAquariumState,
  evaluatePacingStatus,
  evaluateStreakHistory,
  filterLogsForDate,
  formatClockTime,
  formatIsoClockTime,
  formatVolume,
  formatVolumeCompact,
  parseTimeToMinutes,
  toLocalDateKey,
  type BeverageType,
  type DrinkLog,
} from '@/domain';
import {
  playChimeSound,
  playQuickPourAndChime,
  playSloshSound,
  subscribeDeviceMotion,
} from '@/native';
import { useHydraStore } from '@/store/useHydraStore';
import { FONT_FAMILY, TABULAR_NUMS, useReducedMotion } from '@/theme';

function formatHealthSyncLabel(syncedAt: string | null | undefined, nowMs: number): string {
  if (!syncedAt) return 'Health · Sync';
  const parsedMs = new Date(syncedAt).getTime();
  if (Number.isNaN(parsedMs)) return 'Health synced · Just now';
  const diffMins = Math.max(0, Math.floor((nowMs - parsedMs) / 60_000));
  if (diffMins < 1) return 'Health synced · Just now';
  if (diffMins < 60) return `Health synced · ${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `Health synced · ${diffHours}h ago`;
  return `Health synced · ${Math.floor(diffHours / 24)}d ago`;
}

export default function TodayScreen() {
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();

  const profile = useHydraStore((s) => s.profile);
  const logs = useHydraStore((s) => s.logs);
  const weather = useHydraStore((s) => s.weather);
  const workoutMinutesToday = useHydraStore((s) => s.workoutMinutesToday);
  const lastNextPlan = useHydraStore((s) => s.lastNextPlan);
  const lastSyncSummary = useHydraStore((s) => s.lastSyncSummary);
  const isBusy = useHydraStore((s) => s.isBusy);
  const undoToast = useHydraStore((s) => s.undoToast);
  const statusBanner = useHydraStore((s) => s.statusBanner);
  const ambientSoundEnabled = useHydraStore((s) => s.ambientSoundEnabled);
  const lastAquariumEvent = useHydraStore((s) => s.lastAquariumEvent);
  const pendingDeepLinkPour = useHydraStore((s) => s.pendingDeepLinkPour);

  const logDrink = useHydraStore((s) => s.logDrink);
  const editDrink = useHydraStore((s) => s.editDrink);
  const deleteDrink = useHydraStore((s) => s.deleteDrink);
  const undoLastLog = useHydraStore((s) => s.undoLastLog);
  const dismissUndoToast = useHydraStore((s) => s.dismissUndoToast);
  const clearStatusBanner = useHydraStore((s) => s.clearStatusBanner);
  const toggleAmbientSound = useHydraStore((s) => s.toggleAmbientSound);
  const syncHealthNow = useHydraStore((s) => s.syncHealthNow);
  const consumeDeepLinkPour = useHydraStore((s) => s.consumeDeepLinkPour);

  const { reducedMotion } = useReducedMotion(profile.reducedMotion);

  const [viewport, setViewport] = useState({ width: 390, height: 844 });
  const [sheetVisible, setSheetVisible] = useState(false);
  const [reefSheetVisible, setReefSheetVisible] = useState(false);
  const [editingLog, setEditingLog] = useState<DrinkLog | null>(null);
  const [isHoldingPour, setIsHoldingPour] = useState(false);
  const [isQuickPouring, setIsQuickPouring] = useState(false);
  const [holdPreviewMl, setHoldPreviewMl] = useState(0);
  const [tiltSlopeRad, setTiltSlopeRad] = useState(0);
  const [currentDirection, setCurrentDirection] = useState<-1 | 0 | 1>(0);
  const [nowTickMs, setNowTickMs] = useState(() => Date.now());

  const quickPourTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastMotionUpdateRef = useRef(0);

  useEffect(() => {
    return () => {
      if (quickPourTimerRef.current) {
        clearTimeout(quickPourTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isFocused) return;
    setNowTickMs(Date.now());
    const intervalId = setInterval(() => {
      setNowTickMs(Date.now());
    }, 60_000);
    return () => {
      clearInterval(intervalId);
    };
  }, [isFocused]);

  useEffect(() => {
    if (!isFocused || reducedMotion) {
      setTiltSlopeRad(0);
      setCurrentDirection(0);
      return;
    }
    return subscribeDeviceMotion((physics) => {
      if (physics.shouldTriggerSloshSound) {
        playSloshSound(physics.sloshIntensity);
      }
      const nowMs = Date.now();
      if (nowMs - lastMotionUpdateRef.current >= 90) {
        lastMotionUpdateRef.current = nowMs;
        setTiltSlopeRad(physics.waterSlopeRad);
        setCurrentDirection(physics.currentDirection);
      }
    });
  }, [isFocused, reducedMotion]);

  const now = useMemo(() => new Date(nowTickMs), [logs.length, nowTickMs]);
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
  }, [goal.totalGoalMl, logs, now, profile.streakFreezes]);

  const hasPriorHistory = useMemo(
    () => logs.some((l) => toLocalDateKey(new Date(l.timestamp)) !== todayKey),
    [logs, todayKey]
  );

  const aquariumState = useMemo(
    () =>
      evaluateAquariumState({
        consumedEffectiveMl: pacing.consumedEffectiveMl,
        totalGoalMl: goal.totalGoalMl,
        phase: pacing.phase,
        currentStreak: streak.currentStreak,
        hasPriorHistory,
        dateKey: todayKey,
      }),
    [
      goal.totalGoalMl,
      hasPriorHistory,
      pacing.consumedEffectiveMl,
      pacing.phase,
      streak.currentStreak,
      todayKey,
    ]
  );

  const timelineLayout = useMemo(
    () =>
      buildTimelineLayout({
        profile,
        pacing,
        todayLogs,
      }),
    [pacing, profile, todayLogs]
  );

  const triggerQuickPourVisual = useCallback(() => {
    if (quickPourTimerRef.current) {
      clearTimeout(quickPourTimerRef.current);
    }
    setIsQuickPouring(true);
    quickPourTimerRef.current = setTimeout(() => {
      setIsQuickPouring(false);
    }, 850);
  }, []);

  useEffect(() => {
    if (!pendingDeepLinkPour || !profile.onboardingCompleted) return;
    const action = consumeDeepLinkPour();
    if (!action) return;
    const amountMl = action.amountMl ?? profile.primaryContainerMl;
    triggerQuickPourVisual();
    playQuickPourAndChime();
    logDrink({
      rawVolumeMl: amountMl,
      beverageType: action.beverageType,
      source: action.source,
    }).catch(() => {});
  }, [
    consumeDeepLinkPour,
    logDrink,
    pendingDeepLinkPour,
    profile.onboardingCompleted,
    profile.primaryContainerMl,
    triggerQuickPourVisual,
  ]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setViewport({ width, height });
    }
  };

  const handleQuickPour = useCallback(() => {
    triggerQuickPourVisual();
    playQuickPourAndChime();
    logDrink({
      rawVolumeMl: profile.primaryContainerMl,
      beverageType: 'water',
      source: 'app',
    }).catch(() => {});
  }, [logDrink, profile.primaryContainerMl, triggerQuickPourVisual]);

  const handleHoldStart = useCallback(() => {
    setIsHoldingPour(true);
    setHoldPreviewMl(0);
  }, []);

  const handleHoldProgress = useCallback((pouredMl: number) => {
    setHoldPreviewMl(pouredMl);
  }, []);

  const handleHoldEnd = useCallback(
    (pouredMl: number | null) => {
      setIsHoldingPour(false);
      setHoldPreviewMl(0);
      if (pouredMl && pouredMl > 0) {
        logDrink({
          rawVolumeMl: pouredMl,
          beverageType: 'water',
          source: 'app',
        }).catch(() => {});
      }
    },
    [logDrink]
  );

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
      triggerQuickPourVisual();
      playChimeSound();
      logDrink({
        rawVolumeMl: payload.rawVolumeMl,
        beverageType: payload.beverageType,
        timestamp: payload.timestamp,
        source: 'app',
      }).catch(() => {});
    }
  };

  const previewBoostRatio =
    isHoldingPour && holdPreviewMl > 0
      ? Math.min(0.42, (holdPreviewMl / Math.max(1, goal.totalGoalMl)) * 0.74)
      : 0;

  const isPouring = isHoldingPour || isQuickPouring;
  const displayedMl = pacing.consumedEffectiveMl + (isHoldingPour ? holdPreviewMl : 0);
  const displayedPct = Math.min(
    100,
    Math.round((displayedMl / Math.max(1, goal.totalGoalMl)) * 100)
  );
  const tabBarHeight = 68 + Math.max(12, insets.bottom);
  const dynamicDelta = goal.weatherAdjustmentMl + goal.workoutAdjustmentMl;

  const nextAlarmLabel = lastNextPlan?.scheduledAt
    ? `Next sip · ${formatIsoClockTime(lastNextPlan.scheduledAt)}`
    : lastNextPlan?.reason === 'goal_met'
      ? 'Goal met today'
      : lastNextPlan?.reason === 'cutoff_reached' || lastNextPlan?.reason === 'sleep_window'
        ? 'Quiet · Sleep'
        : null;

  const healthPillLabel = formatHealthSyncLabel(lastSyncSummary?.syncedAt, nowTickMs);

  return (
    <View style={styles.root} onLayout={handleLayout}>
      <StatusBar style="light" />

      {/* Edge-to-edge full-screen living aquarium */}
      <BioluminescentAquarium
        width={viewport.width}
        height={viewport.height}
        aquariumState={aquariumState}
        isPouring={isPouring}
        previewBoostRatio={previewBoostRatio}
        tiltSlopeRad={tiltSlopeRad}
        currentDirection={currentDirection}
        effectEvent={lastAquariumEvent}
        tankTheme={profile.tankTheme}
        reducedMotion={reducedMotion}
      />

      {/* Top 35% Midnight Space Readout Overlay */}
      <View
        pointerEvents="box-none"
        style={[
          styles.topOverlay,
          { paddingTop: Math.max(14, insets.top + 8) },
        ]}
      >
        <View style={styles.headerRow}>
          <Text allowFontScaling maxFontSizeMultiplier={1.4} style={styles.brandWordmark}>
            HydraPace
          </Text>

          <View style={styles.headerActions}>
            {goal.isDynamicApplied && dynamicDelta > 0 && (
              <View style={styles.dynamicPill}>
                <Sparkles size={12} color="#67E8F9" />
                <Text allowFontScaling maxFontSizeMultiplier={1.4} style={styles.dynamicPillText}>
                  +{formatVolumeCompact(dynamicDelta, profile.unit)}
                </Text>
              </View>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                ambientSoundEnabled
                  ? 'Mute ambient water sound'
                  : 'Play ambient water sound'
              }
              onPress={() => {
                toggleAmbientSound().catch(() => {});
              }}
              style={({ pressed }) => [
                styles.soundToggle,
                ambientSoundEnabled && styles.soundToggleActive,
                pressed && { opacity: 0.78 },
              ]}
            >
              {ambientSoundEnabled ? (
                <Volume2 size={18} color="#67E8F9" strokeWidth={2.2} />
              ) : (
                <VolumeX size={18} color="rgba(207,250,254,0.72)" strokeWidth={2.2} />
              )}
            </Pressable>
          </View>
        </View>

        <View pointerEvents="box-none" style={styles.heroReadout}>
          <Text allowFontScaling maxFontSizeMultiplier={1.4} style={styles.heroPercent}>
            {displayedPct}%
          </Text>
          <Text allowFontScaling maxFontSizeMultiplier={1.4} style={styles.heroVolume}>
            {formatVolume(displayedMl, profile.unit)} / {formatVolume(goal.totalGoalMl, profile.unit)}
          </Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${streak.currentStreak}-Day Streak, tap to view tank details and evening check-in`}
            onPress={() => setReefSheetVisible(true)}
            style={({ pressed }) => [
              styles.streakBadge,
              aquariumState.isSleepMode && styles.streakBadgeSleep,
              pressed && { transform: [{ scale: 0.97 }] },
            ]}
          >
            {aquariumState.isSleepMode ? (
              <Moon size={14} color="#A5B4FC" strokeWidth={2.3} />
            ) : (
              <Fish size={14} color="#67E8F9" strokeWidth={2.3} />
            )}
            <Text allowFontScaling maxFontSizeMultiplier={1.4} style={styles.streakText}>
              {streak.currentStreak}-Day Streak
            </Text>
            {aquariumState.isSleepMode ? (
              <Text allowFontScaling maxFontSizeMultiplier={1.4} style={styles.streakSub}>
                · Sleep Mode
              </Text>
            ) : aquariumState.isShadowed ? (
              <Text allowFontScaling maxFontSizeMultiplier={1.4} style={styles.streakSub}>
                · Pour to glow
              </Text>
            ) : streak.availableFreezes > 0 ? (
              <Text allowFontScaling maxFontSizeMultiplier={1.4} style={styles.streakSub}>
                · {streak.availableFreezes} freeze
              </Text>
            ) : null}
          </Pressable>

          {/* Compact frosted status pills: Next Alarm & Simplified Health Connect */}
          <View pointerEvents="box-none" style={styles.metaPillsRow}>
            {nextAlarmLabel && (
              <View style={styles.metaPill}>
                <AlarmClock size={11.5} color="#67E8F9" strokeWidth={2.2} />
                <Text
                  allowFontScaling
                  maxFontSizeMultiplier={1.4}
                  numberOfLines={1}
                  style={styles.metaPillText}
                >
                  {nextAlarmLabel}
                </Text>
              </View>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${healthPillLabel}. Tap to sync Health Connect`}
              disabled={isBusy}
              onPress={() => {
                syncHealthNow().catch(() => {});
              }}
              style={({ pressed }) => [
                styles.metaPill,
                pressed && { opacity: 0.78 },
                isBusy && { opacity: 0.65 },
              ]}
            >
              <HeartPulse size={11.5} color="#5EEAD4" strokeWidth={2.2} />
              <Text
                allowFontScaling
                maxFontSizeMultiplier={1.4}
                numberOfLines={1}
                style={styles.metaPillText}
              >
                {healthPillLabel}
              </Text>
            </Pressable>
          </View>

          {statusBanner && (
            <Pressable onPress={clearStatusBanner} style={styles.statusChip}>
              <Text
                allowFontScaling
                maxFontSizeMultiplier={1.4}
                numberOfLines={1}
                style={styles.statusChipText}
              >
                {statusBanner}
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* Lower Water Floating Controls Overlay */}
      <View
        pointerEvents="box-none"
        style={[
          styles.bottomOverlay,
          { paddingBottom: tabBarHeight + 14 },
        ]}
      >
        <HoldToPourButton
          primaryContainerMl={profile.primaryContainerMl}
          unit={profile.unit}
          onQuickPour={handleQuickPour}
          onHoldStart={handleHoldStart}
          onHoldProgress={handleHoldProgress}
          onHoldEnd={handleHoldEnd}
          onOpenBeverageSheet={handleOpenOther}
        />

        <GraphicalTimelineTracker
          layout={timelineLayout}
          unit={profile.unit}
          onPressLog={handleOpenEdit}
        />
      </View>

      <UndoToast
        toast={undoToast}
        bottomOffset={tabBarHeight + 230}
        onUndo={() => {
          undoLastLog().catch(() => {});
        }}
        onDismiss={dismissUndoToast}
      />

      <ReefInfoSheet
        visible={reefSheetVisible}
        onClose={() => setReefSheetVisible(false)}
        streak={streak}
        aquariumState={aquariumState}
        cutoffTimeLabel={formatClockTime(parseTimeToMinutes(pacing.cutoffTime))}
        tankTheme={profile.tankTheme}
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
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#030914',
    overflow: 'hidden',
  },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    zIndex: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandWordmark: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 22,
    color: '#ECFEFF',
    letterSpacing: -0.5,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dynamicPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(6, 20, 36, 0.56)',
    borderWidth: 1,
    borderColor: 'rgba(103, 232, 249, 0.28)',
  },
  dynamicPillText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11.5,
    color: '#67E8F9',
    ...TABULAR_NUMS,
  },
  soundToggle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(6, 20, 36, 0.52)',
    borderWidth: 1,
    borderColor: 'rgba(103, 232, 249, 0.20)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  soundToggleActive: {
    backgroundColor: 'rgba(8, 145, 178, 0.34)',
    borderColor: 'rgba(103, 232, 249, 0.58)',
  },
  heroReadout: {
    alignItems: 'center',
    marginTop: 12,
  },
  heroPercent: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 60,
    lineHeight: 64,
    color: '#FFFFFF',
    letterSpacing: -2,
    textShadowColor: 'rgba(34, 211, 238, 0.42)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 18,
    ...TABULAR_NUMS,
  },
  heroVolume: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 15,
    color: 'rgba(207, 250, 254, 0.86)',
    marginTop: 2,
    letterSpacing: 0.1,
    ...TABULAR_NUMS,
  },
  streakBadge: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(6, 20, 36, 0.58)',
    borderWidth: 1,
    borderColor: 'rgba(103, 232, 249, 0.30)',
  },
  streakBadgeSleep: {
    borderColor: 'rgba(165, 180, 252, 0.34)',
    backgroundColor: 'rgba(5, 12, 31, 0.72)',
  },
  streakText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12.5,
    color: '#ECFEFF',
    ...TABULAR_NUMS,
  },
  streakSub: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 11.5,
    color: 'rgba(207, 250, 254, 0.7)',
    ...TABULAR_NUMS,
  },
  metaPillsRow: {
    marginTop: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 7,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(6, 20, 36, 0.52)',
    borderWidth: 1,
    borderColor: 'rgba(103, 232, 249, 0.22)',
  },
  metaPillText: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 11,
    color: 'rgba(224, 242, 254, 0.88)',
    ...TABULAR_NUMS,
  },
  statusChip: {
    marginTop: 8,
    backgroundColor: 'rgba(8, 145, 178, 0.36)',
    borderWidth: 1,
    borderColor: 'rgba(103, 232, 249, 0.38)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    maxWidth: '90%',
  },
  statusChipText: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 11.5,
    color: '#ECFEFF',
  },
  bottomOverlay: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 0,
    gap: 12,
    zIndex: 12,
  },
});
