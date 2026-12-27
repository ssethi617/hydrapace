import { Pressable, Text, View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';

import type { DailySummary, EvaluatedStreakDay } from '@/domain';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';

interface HydrationBarChartProps {
  summaries: DailySummary[];
  streakDays: EvaluatedStreakDay[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
}

const CHART_HEIGHT = 152;
const TARGET_Y = 34;
const BOTTOM_Y = CHART_HEIGHT - 8;
const MAX_BAR_HEIGHT = BOTTOM_Y - 12;

export function HydrationBarChart({
  summaries,
  streakDays,
  selectedDate,
  onSelectDate,
}: HydrationBarChartProps) {
  const { colors, isDark } = useHydraTheme();
  const isCompact = summaries.length > 10;
  const frozenSet = new Set(streakDays.filter((d) => d.frozen).map((d) => d.date));

  return (
    <View style={{ gap: 8 }}>
      <View style={{ position: 'relative', height: CHART_HEIGHT, width: '100%' }}>
        <Svg
          width="100%"
          height={CHART_HEIGHT}
          viewBox={`0 0 340 ${CHART_HEIGHT}`}
          preserveAspectRatio="none"
        >
          <Line
            x1={0}
            y1={TARGET_Y}
            x2={340}
            y2={TARGET_Y}
            stroke={isDark ? '#2B4C66' : '#B6C9DA'}
            strokeWidth={1.25}
            strokeDasharray="4 4"
          />
          <Line
            x1={0}
            y1={BOTTOM_Y}
            x2={340}
            y2={BOTTOM_Y}
            stroke={colors.border}
            strokeWidth={1}
          />
          {summaries.map((day, idx) => {
            const slotWidth = 340 / summaries.length;
            const barWidth = isCompact ? Math.max(5, slotWidth * 0.68) : Math.min(28, slotWidth * 0.58);
            const x = idx * slotWidth + (slotWidth - barWidth) / 2;
            const cappedRatio = Math.min(1.22, Math.max(0, day.completionRatio));
            const height = day.effectiveVolumeMl > 0
              ? Math.max(6, Math.min(MAX_BAR_HEIGHT, (cappedRatio / 1.22) * MAX_BAR_HEIGHT))
              : 4;
            const y = BOTTOM_Y - height;
            const isSelected = day.date === selectedDate;
            const isFrozen = frozenSet.has(day.date);

            const fill = day.effectiveVolumeMl <= 0
              ? colors.surfaceMuted
              : day.met
              ? colors.accentTeal
              : isFrozen
              ? colors.warning
              : colors.primary;

            return (
              <Rect
                key={day.date}
                x={x}
                y={y}
                width={barWidth}
                height={height}
                rx={isCompact ? 2.5 : 7}
                fill={fill}
                fillOpacity={isSelected ? 1 : day.effectiveVolumeMl > 0 ? 0.78 : 1}
                stroke={isSelected ? colors.ink : 'none'}
                strokeWidth={isSelected ? 1.5 : 0}
              />
            );
          })}
        </Svg>

        {/* Transparent overlay buttons for accessible tap-to-inspect day selection */}
        <View
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            flexDirection: 'row',
          }}
        >
          {summaries.map((day) => (
            <Pressable
              key={`tap-${day.date}`}
              accessibilityRole="button"
              accessibilityLabel={`Inspect ${day.date} (${Math.round(day.completionRatio * 100)}%)`}
              onPress={() => onSelectDate(day.date)}
              style={{ flex: 1, height: '100%' }}
            />
          ))}
        </View>
      </View>

      {/* X-axis labels */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 2 }}>
        {isCompact ? (
          <>
            <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11, color: colors.inkTertiary, ...TABULAR_NUMS }}>
              {summaries[0]?.date.slice(5)}
            </Text>
            <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11, color: colors.inkTertiary, ...TABULAR_NUMS }}>
              {summaries[Math.floor(summaries.length / 2)]?.date.slice(5)}
            </Text>
            <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11, color: colors.inkTertiary }}>
              Today
            </Text>
          </>
        ) : (
          summaries.map((day) => {
            const isSelected = day.date === selectedDate;
            const isFrozen = frozenSet.has(day.date);
            return (
              <Pressable
                key={`lbl-${day.date}`}
                onPress={() => onSelectDate(day.date)}
                style={{ flex: 1, alignItems: 'center', gap: 2 }}
              >
                <Text
                  style={{
                    fontFamily: isSelected ? FONT_FAMILY.bold : FONT_FAMILY.medium,
                    fontSize: 11,
                    color: isSelected ? colors.ink : colors.inkTertiary,
                  }}
                >
                  {day.label}
                </Text>
                <View
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: 999,
                    backgroundColor: isFrozen
                      ? colors.warning
                      : day.met
                      ? colors.accentTeal
                      : 'transparent',
                  }}
                />
              </Pressable>
            );
          })
        )}
      </View>
    </View>
  );
}
