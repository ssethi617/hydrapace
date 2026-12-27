import { Bell, BellOff, Moon } from 'lucide-react-native';
import { Text, View } from 'react-native';

import {
  formatClockTime,
  formatIsoClockTime,
  formatVolumeCompact,
  parseTimeToMinutes,
  type BackoffState,
  type NextReminderPlan,
  type PacingEvaluation,
  type UnitPreference,
} from '@/domain';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';

interface PacingWindowStripProps {
  pacing: PacingEvaluation;
  nextPlan: NextReminderPlan | null;
  backoffState: BackoffState;
  unit: UnitPreference;
}

export function PacingWindowStrip({
  pacing,
  nextPlan,
  backoffState,
  unit,
}: PacingWindowStripProps) {
  const { colors } = useHydraTheme();

  const nextLabel = (() => {
    if (!nextPlan) return 'Calculating schedule';
    if (nextPlan.reason === 'goal_met') return 'Goal met · reminders paused';
    if (nextPlan.reason === 'cutoff_reached') return `Cutoff reached · resumes tomorrow`;
    if (nextPlan.reason === 'sleep_window') return 'Quiet hours · rest well';
    if (nextPlan.scheduledAt) {
      const clock = formatIsoClockTime(nextPlan.scheduledAt);
      if (nextPlan.reason === 'backoff_paused_until_next_window') {
        return `Paused until ${nextPlan.targetWindow ?? 'next window'} (${clock})`;
      }
      if (nextPlan.reason === 'window_target_met_wait_next') {
        return `Window met · next at ${clock}`;
      }
      if (nextPlan.reason === 'snoozed') {
        return `Snoozed · next at ${clock}`;
      }
      return `Next nudge ${clock}`;
    }
    return 'Reminders paused';
  })();

  const isMuted =
    !nextPlan?.scheduledAt || nextPlan.reason === 'backoff_paused_until_next_window';

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: 22,
        padding: 16,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 12,
        }}
      >
        <Text
          style={{
            fontFamily: FONT_FAMILY.bold,
            fontSize: 13,
            color: colors.ink,
          }}
        >
          Daily Pacing Windows
        </Text>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            backgroundColor: colors.surfaceMuted,
            paddingHorizontal: 8,
            paddingVertical: 4,
            borderRadius: 999,
          }}
        >
          <Moon size={11} color={colors.inkSecondary} />
          <Text
            style={{
              fontFamily: FONT_FAMILY.semibold,
              fontSize: 11,
              color: colors.inkSecondary,
              ...TABULAR_NUMS,
            }}
          >
            Cutoff {formatClockTime(parseTimeToMinutes(pacing.cutoffTime))}
          </Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {pacing.windows.map((win) => {
          const barColor =
            win.status === 'met'
              ? colors.accentTeal
              : win.status === 'missed'
              ? colors.warning
              : win.status === 'active'
              ? colors.primary
              : colors.border;

          return (
            <View
              key={win.name}
              style={{
                flex: win.share === 0.2 ? 0.85 : 1,
                backgroundColor:
                  win.status === 'active' ? colors.primarySoft : colors.surfaceMuted,
                borderRadius: 14,
                padding: 10,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text
                  style={{
                    fontFamily: FONT_FAMILY.semibold,
                    fontSize: 11,
                    color: win.status === 'active' ? colors.primary : colors.inkSecondary,
                  }}
                >
                  {win.label}
                </Text>
                <Text
                  style={{
                    fontFamily: FONT_FAMILY.medium,
                    fontSize: 10,
                    color: colors.inkTertiary,
                    ...TABULAR_NUMS,
                  }}
                >
                  {Math.round(win.share * 100)}%
                </Text>
              </View>

              <Text
                style={{
                  fontFamily: FONT_FAMILY.bold,
                  fontSize: 12,
                  color: colors.ink,
                  marginTop: 5,
                  ...TABULAR_NUMS,
                }}
              >
                {formatVolumeCompact(win.consumedMl, unit)}
                <Text style={{ fontFamily: FONT_FAMILY.medium, color: colors.inkTertiary }}>
                  {' '}/ {formatVolumeCompact(win.targetMl, unit)}
                </Text>
              </Text>

              <View
                style={{
                  height: 5,
                  borderRadius: 999,
                  backgroundColor: colors.surface,
                  marginTop: 7,
                  overflow: 'hidden',
                }}
              >
                <View
                  style={{
                    height: '100%',
                    width: `${Math.round(win.completionRatio * 100)}%`,
                    borderRadius: 999,
                    backgroundColor: barColor,
                  }}
                />
              </View>
            </View>
          );
        })}
      </View>

      <View
        style={{
          marginTop: 12,
          paddingTop: 10,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
          {isMuted ? (
            <BellOff size={13} color={colors.warning} />
          ) : (
            <Bell size={13} color={colors.primary} />
          )}
          <Text
            numberOfLines={1}
            style={{
              fontFamily: FONT_FAMILY.medium,
              fontSize: 12,
              color: colors.inkSecondary,
              flexShrink: 1,
              ...TABULAR_NUMS,
            }}
          >
            {nextLabel}
          </Text>
        </View>
        {backoffState.intervalMultiplier > 1 && (
          <View
            style={{
              backgroundColor: colors.warningSoft,
              paddingHorizontal: 8,
              paddingVertical: 3,
              borderRadius: 999,
            }}
          >
            <Text
              style={{
                fontFamily: FONT_FAMILY.semibold,
                fontSize: 10,
                color: colors.warning,
                ...TABULAR_NUMS,
              }}
            >
              Backoff {backoffState.intervalMultiplier}×
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}
