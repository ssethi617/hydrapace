import * as Haptics from 'expo-haptics';
import { Moon, Sun } from 'lucide-react-native';
import { useMemo, useRef, type ComponentRef } from 'react';
import { PanResponder, Platform, Pressable, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient as SvgLinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

import {
  MINUTES_PER_DAY,
  calculateBaselineGoalMl,
  computeCutoffMinutes,
  computePacingWindows,
  formatClockTime,
  formatMinutesToTime,
  formatVolumeCompact,
  parseTimeToMinutes,
  type UnitPreference,
} from '@/domain';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';

export interface SleepWakeArcSliderProps {
  wakeTime: string;
  bedtime: string;
  onChangeWakeTime: (hhmm: string) => void;
  onChangeBedtime: (hhmm: string) => void;
  baseGoalMl?: number;
  unit?: UnitPreference;
}

const CLOCK_SIZE = 264;
const CENTER = CLOCK_SIZE / 2;
const ARC_RADIUS = 96;
const ARC_STROKE = 16;
const HANDLE_RADIUS = 19;

const WAKE_MIN_MINS = 240; // 04:00
const WAKE_MAX_MINS = 690; // 11:30
const BED_MIN_LINEAR = 1200; // 20:00
const BED_MAX_LINEAR = 1530; // 01:30 next day (24:00 + 1:30)

const WAKE_PRESETS = [
  { label: '6:00 AM', value: '06:00' },
  { label: '7:00 AM', value: '07:00' },
  { label: '8:00 AM', value: '08:00' },
] as const;

const BED_PRESETS = [
  { label: '10:00 PM', value: '22:00' },
  { label: '11:00 PM', value: '23:00' },
  { label: '12:00 AM', value: '00:00' },
] as const;

const HOUR_TICKS = Array.from({ length: 24 }, (_, hour) => hour);

function triggerSelectionHaptic(): void {
  if (Platform.OS === 'web') return;
  try {
    void Haptics.selectionAsync().catch(() => {});
  } catch {
    // Device may not support haptics.
  }
}

/** Noon (12:00) sits at top (0°), 6 AM left (270°), 6 PM right (90°), Midnight bottom (180°). */
function minutesToAngleDeg(minutes: number): number {
  const normalized = ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return ((normalized / MINUTES_PER_DAY) * 360 + 180) % 360;
}

function angleDegToMinutes(angleDeg: number): number {
  const raw = (((angleDeg - 180) % 360) + 360) % 360;
  return Math.round((raw / 360) * MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeClockwiseArc(
  cx: number,
  cy: number,
  radius: number,
  startAngleDeg: number,
  endAngleDeg: number
): string {
  const span = ((endAngleDeg - startAngleDeg) % 360 + 360) % 360;
  if (span <= 0.1) return '';
  const clampedSpan = Math.min(359.5, span);
  const start = polarToCartesian(cx, cy, radius, startAngleDeg);
  const end = polarToCartesian(cx, cy, radius, startAngleDeg + clampedSpan);
  const largeArc = clampedSpan > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function snapHalfHour(minutes: number): number {
  return (Math.round(minutes / 30) * 30 + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

function clampWakeMinutes(rawMinutes: number): number {
  const snapped = snapHalfHour(rawMinutes);
  // Treat 00:00..03:59 as past-midnight early side clamping to 04:00, and >11:30..23:59 as clamping to 11:30 or 04:00 by nearest bound.
  if (snapped < WAKE_MIN_MINS) {
    return WAKE_MIN_MINS;
  }
  if (snapped > WAKE_MAX_MINS) {
    const distToMax = snapped - WAKE_MAX_MINS;
    const distToMin = MINUTES_PER_DAY - snapped + WAKE_MIN_MINS;
    return distToMin < distToMax ? WAKE_MIN_MINS : WAKE_MAX_MINS;
  }
  return snapped;
}

function clampBedMinutes(rawMinutes: number): number {
  const snapped = snapHalfHour(rawMinutes);
  // Lift 00:00..06:00 into 1440..1800 so bedtime smoothly crosses midnight.
  const linear = snapped <= 360 ? snapped + MINUTES_PER_DAY : snapped;
  if (linear < BED_MIN_LINEAR) {
    return BED_MIN_LINEAR % MINUTES_PER_DAY;
  }
  if (linear > BED_MAX_LINEAR) {
    const distToMax = linear - BED_MAX_LINEAR;
    const distToMin = BED_MIN_LINEAR + MINUTES_PER_DAY - linear;
    const chosen = distToMin < distToMax ? BED_MIN_LINEAR : BED_MAX_LINEAR;
    return chosen % MINUTES_PER_DAY;
  }
  return linear % MINUTES_PER_DAY;
}

function formatWindowSpanShort(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function SleepWakeArcSlider({
  wakeTime,
  bedtime,
  onChangeWakeTime,
  onChangeBedtime,
  baseGoalMl = calculateBaselineGoalMl(70),
  unit = 'ml',
}: SleepWakeArcSliderProps) {
  const { colors } = useHydraTheme();
  const clockRef = useRef<ComponentRef<typeof View>>(null);
  const centerRef = useRef({ x: 0, y: 0 });
  const draggingHandleRef = useRef<'wake' | 'bed' | null>(null);

  const wakeMins = parseTimeToMinutes(wakeTime);
  const bedMins = parseTimeToMinutes(bedtime);
  const cutoffMins = computeCutoffMinutes(bedtime, 120);

  const wakeMinsRef = useRef(wakeMins);
  const bedMinsRef = useRef(bedMins);
  const onChangeWakeRef = useRef(onChangeWakeTime);
  const onChangeBedRef = useRef(onChangeBedtime);

  wakeMinsRef.current = wakeMins;
  bedMinsRef.current = bedMins;
  onChangeWakeRef.current = onChangeWakeTime;
  onChangeBedRef.current = onChangeBedtime;

  const windows = useMemo(
    () => computePacingWindows({ wakeTime, bedtime, cutoffMinutesBeforeBed: 120 }, baseGoalMl),
    [baseGoalMl, bedtime, wakeTime]
  );

  const activeDurationMins = ((cutoffMins - wakeMins) % MINUTES_PER_DAY + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const wakeAngle = minutesToAngleDeg(wakeMins);
  const bedAngle = minutesToAngleDeg(bedMins);
  const cutoffAngle = minutesToAngleDeg(cutoffMins);

  const wakePos = polarToCartesian(CENTER, CENTER, ARC_RADIUS, wakeAngle);
  const bedPos = polarToCartesian(CENTER, CENTER, ARC_RADIUS, bedAngle);
  const cutoffPos = polarToCartesian(CENTER, CENTER, ARC_RADIUS, cutoffAngle);

  const applyAngle = (target: 'wake' | 'bed', pageX: number, pageY: number) => {
    const dx = pageX - centerRef.current.x;
    const dy = pageY - centerRef.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 18) return;

    const angleDeg = (((Math.atan2(dy, dx) * 180) / Math.PI + 90) % 360 + 360) % 360;
    const rawMins = angleDegToMinutes(angleDeg);

    if (target === 'wake') {
      const next = clampWakeMinutes(rawMins);
      if (next !== wakeMinsRef.current) {
        wakeMinsRef.current = next;
        triggerSelectionHaptic();
        onChangeWakeRef.current(formatMinutesToTime(next));
      }
    } else {
      const next = clampBedMinutes(rawMins);
      if (next !== bedMinsRef.current) {
        bedMinsRef.current = next;
        triggerSelectionHaptic();
        onChangeBedRef.current(formatMinutesToTime(next));
      }
    }
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => draggingHandleRef.current !== null,
        onPanResponderTerminationRequest: () => draggingHandleRef.current === null,
        onPanResponderGrant: (evt) => {
          const { pageX, pageY, locationX, locationY } = evt.nativeEvent;
          const estimatedCenterX = pageX - locationX + CENTER;
          const estimatedCenterY = pageY - locationY + CENTER;
          centerRef.current = { x: estimatedCenterX, y: estimatedCenterY };

          clockRef.current?.measureInWindow((x: number, y: number, width: number, height: number) => {
            if (width > 0 && height > 0) {
              centerRef.current = { x: x + width / 2, y: y + height / 2 };
            }
          });

          const localWake = polarToCartesian(CENTER, CENTER, ARC_RADIUS, minutesToAngleDeg(wakeMinsRef.current));
          const localBed = polarToCartesian(CENTER, CENTER, ARC_RADIUS, minutesToAngleDeg(bedMinsRef.current));
          const tx = pageX - centerRef.current.x + CENTER;
          const ty = pageY - centerRef.current.y + CENTER;
          const dWake = Math.hypot(tx - localWake.x, ty - localWake.y);
          const dBed = Math.hypot(tx - localBed.x, ty - localBed.y);
          if (Math.min(dWake, dBed) > 56) {
            draggingHandleRef.current = null;
            return;
          }
          const nearest: 'wake' | 'bed' = dWake <= dBed ? 'wake' : 'bed';
          draggingHandleRef.current = nearest;
          applyAngle(nearest, pageX, pageY);
        },
        onPanResponderMove: (_evt, gestureState) => {
          const target = draggingHandleRef.current;
          if (!target) return;
          applyAngle(target, gestureState.moveX, gestureState.moveY);
        },
        onPanResponderRelease: () => {
          draggingHandleRef.current = null;
        },
        onPanResponderTerminate: () => {
          draggingHandleRef.current = null;
        },
      }),
    []
  );

  const morning = windows[0];
  const afternoon = windows[1];
  const evening = windows[2];

  const sleepArcPath = describeClockwiseArc(CENTER, CENTER, ARC_RADIUS, bedAngle, wakeAngle);
  const cutoffArcPath = describeClockwiseArc(CENTER, CENTER, ARC_RADIUS, cutoffAngle, bedAngle);
  const morningArcPath = morning
    ? describeClockwiseArc(
        CENTER,
        CENTER,
        ARC_RADIUS,
        minutesToAngleDeg(morning.startMinutes),
        minutesToAngleDeg(morning.endMinutes)
      )
    : '';
  const afternoonArcPath = afternoon
    ? describeClockwiseArc(
        CENTER,
        CENTER,
        ARC_RADIUS,
        minutesToAngleDeg(afternoon.startMinutes),
        minutesToAngleDeg(afternoon.endMinutes)
      )
    : '';
  const eveningArcPath = evening
    ? describeClockwiseArc(
        CENTER,
        CENTER,
        ARC_RADIUS,
        minutesToAngleDeg(evening.startMinutes),
        minutesToAngleDeg(evening.endMinutes)
      )
    : '';

  return (
    <View
      style={{
        backgroundColor: colors.glassSurface,
        borderRadius: 26,
        padding: 16,
        borderWidth: 1,
        borderColor: colors.glassBorder,
        gap: 14,
      }}
    >
      {/* Interactive 24-hour SVG circadian clock */}
      <View style={{ alignItems: 'center', justifyContent: 'center' }}>
        <View
          ref={clockRef}
          {...panResponder.panHandlers}
          style={{
            width: CLOCK_SIZE,
            height: CLOCK_SIZE,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Svg width={CLOCK_SIZE} height={CLOCK_SIZE} viewBox={`0 0 ${CLOCK_SIZE} ${CLOCK_SIZE}`}>
            <Defs>
              <SvgLinearGradient id="cutoffZoneGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#F59E0B" />
                <Stop offset="55%" stopColor="#D97706" />
                <Stop offset="100%" stopColor="#7C3AED" />
              </SvgLinearGradient>
            </Defs>

            {/* Ambient deep clock backdrop disc */}
            <Circle
              cx={CENTER}
              cy={CENTER}
              r={ARC_RADIUS + 20}
              fill="rgba(3, 12, 24, 0.72)"
              stroke="rgba(103, 232, 249, 0.14)"
              strokeWidth={1}
            />
            <Circle
              cx={CENTER}
              cy={CENTER}
              r={ARC_RADIUS - 22}
              fill="rgba(6, 20, 38, 0.65)"
              stroke="rgba(103, 232, 249, 0.1)"
              strokeWidth={1}
            />

            {/* 24-hour subtle tick ring */}
            {HOUR_TICKS.map((hour) => {
              const ang = minutesToAngleDeg(hour * 60);
              const isCardinal = hour % 6 === 0;
              const p1 = polarToCartesian(CENTER, CENTER, ARC_RADIUS - 16, ang);
              const p2 = polarToCartesian(CENTER, CENTER, ARC_RADIUS - (isCardinal ? 24 : 20), ang);
              return (
                <Path
                  key={hour}
                  d={`M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} L ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`}
                  stroke={isCardinal ? 'rgba(165, 243, 252, 0.5)' : 'rgba(125, 211, 252, 0.18)'}
                  strokeWidth={isCardinal ? 1.8 : 1}
                  strokeLinecap="round"
                />
              );
            })}

            {/* Cardinal clock labels */}
            <SvgText
              x={CENTER}
              y={CENTER - ARC_RADIUS + 34}
              fill="rgba(186, 230, 253, 0.55)"
              fontSize={9.5}
              fontWeight="700"
              textAnchor="middle"
            >
              12P
            </SvgText>
            <SvgText
              x={CENTER + ARC_RADIUS - 34}
              y={CENTER + 3}
              fill="rgba(186, 230, 253, 0.55)"
              fontSize={9.5}
              fontWeight="700"
              textAnchor="middle"
            >
              6P
            </SvgText>
            <SvgText
              x={CENTER}
              y={CENTER + ARC_RADIUS - 28}
              fill="rgba(186, 230, 253, 0.45)"
              fontSize={9.5}
              fontWeight="700"
              textAnchor="middle"
            >
              12A
            </SvgText>
            <SvgText
              x={CENTER - ARC_RADIUS + 34}
              y={CENTER + 3}
              fill="rgba(186, 230, 253, 0.55)"
              fontSize={9.5}
              fontWeight="700"
              textAnchor="middle"
            >
              6A
            </SvgText>

            {/* Full base slate track */}
            <Circle
              cx={CENTER}
              cy={CENTER}
              r={ARC_RADIUS}
              fill="none"
              stroke="rgba(15, 31, 52, 0.9)"
              strokeWidth={ARC_STROKE}
            />

            {/* Sleep span (muted midnight slate) */}
            {sleepArcPath.length > 0 && (
              <Path
                d={sleepArcPath}
                fill="none"
                stroke="#182741"
                strokeWidth={ARC_STROKE}
                strokeLinecap="butt"
              />
            )}

            {/* Glow halos for active hydration segments */}
            {morningArcPath.length > 0 && (
              <Path
                d={morningArcPath}
                fill="none"
                stroke="#67E8F9"
                strokeOpacity={0.22}
                strokeWidth={ARC_STROKE + 9}
                strokeLinecap="round"
              />
            )}
            {afternoonArcPath.length > 0 && (
              <Path
                d={afternoonArcPath}
                fill="none"
                stroke="#0EA5E9"
                strokeOpacity={0.22}
                strokeWidth={ARC_STROKE + 9}
                strokeLinecap="round"
              />
            )}
            {eveningArcPath.length > 0 && (
              <Path
                d={eveningArcPath}
                fill="none"
                stroke="#2DD4BF"
                strokeOpacity={0.2}
                strokeWidth={ARC_STROKE + 8}
                strokeLinecap="round"
              />
            )}

            {/* 2-hour bedtime cutoff zone halo */}
            {cutoffArcPath.length > 0 && (
              <Path
                d={cutoffArcPath}
                fill="none"
                stroke="#F59E0B"
                strokeOpacity={0.26}
                strokeWidth={ARC_STROKE + 10}
                strokeLinecap="round"
              />
            )}

            {/* Crisp active pacing arcs (40 / 40 / 20) */}
            {morningArcPath.length > 0 && (
              <Path
                d={morningArcPath}
                fill="none"
                stroke="#67E8F9"
                strokeWidth={ARC_STROKE}
                strokeLinecap="butt"
              />
            )}
            {afternoonArcPath.length > 0 && (
              <Path
                d={afternoonArcPath}
                fill="none"
                stroke="#06B6D4"
                strokeWidth={ARC_STROKE}
                strokeLinecap="butt"
              />
            )}
            {eveningArcPath.length > 0 && (
              <Path
                d={eveningArcPath}
                fill="none"
                stroke="#2DD4BF"
                strokeWidth={ARC_STROKE}
                strokeLinecap="butt"
              />
            )}

            {/* 2-hour amber-indigo cutoff arc */}
            {cutoffArcPath.length > 0 && (
              <Path
                d={cutoffArcPath}
                fill="none"
                stroke="url(#cutoffZoneGrad)"
                strokeWidth={ARC_STROKE}
                strokeLinecap="butt"
              />
            )}

            {/* Segment divider notches */}
            {afternoon && (
              <G>
                {(() => {
                  const pt = polarToCartesian(CENTER, CENTER, ARC_RADIUS, minutesToAngleDeg(afternoon.startMinutes));
                  return <Circle cx={pt.x} cy={pt.y} r={3} fill="#030914" fillOpacity={0.75} />;
                })()}
              </G>
            )}
            {evening && (
              <G>
                {(() => {
                  const pt = polarToCartesian(CENTER, CENTER, ARC_RADIUS, minutesToAngleDeg(evening.startMinutes));
                  return <Circle cx={pt.x} cy={pt.y} r={3} fill="#030914" fillOpacity={0.75} />;
                })()}
              </G>
            )}

            {/* Cutoff beacon badge marker */}
            <Circle
              cx={cutoffPos.x}
              cy={cutoffPos.y}
              r={8.5}
              fill="#F59E0B"
              stroke="#030914"
              strokeWidth={2}
            />
            <Circle cx={cutoffPos.x} cy={cutoffPos.y} r={3} fill="#FFFBEB" />
          </Svg>

          {/* Center readout */}
          <View pointerEvents="none" style={{ position: 'absolute', alignItems: 'center', gap: 2 }}>
            <Text
              style={{
                fontFamily: FONT_FAMILY.extrabold,
                fontSize: 22,
                color: '#F0F9FF',
                letterSpacing: -0.6,
                ...TABULAR_NUMS,
              }}
            >
              {formatWindowSpanShort(activeDurationMins)}
            </Text>
            <Text
              style={{
                fontFamily: FONT_FAMILY.semibold,
                fontSize: 10.5,
                color: colors.aquariumCrest,
                letterSpacing: 0.4,
                textTransform: 'uppercase',
              }}
            >
              Active window
            </Text>
            <Text
              style={{
                fontFamily: FONT_FAMILY.medium,
                fontSize: 10.5,
                color: 'rgba(186, 230, 253, 0.72)',
                marginTop: 2,
                ...TABULAR_NUMS,
              }}
            >
              {formatClockTime(wakeMins)} → {formatClockTime(bedMins)}
            </Text>
          </View>

          {/* Draggable Sun (Wake) handle */}
          <View
            pointerEvents="none"
            accessibilityLabel={`Wake time handle, ${formatClockTime(wakeMins)}`}
            style={{
              position: 'absolute',
              left: wakePos.x - HANDLE_RADIUS,
              top: wakePos.y - HANDLE_RADIUS,
              width: HANDLE_RADIUS * 2,
              height: HANDLE_RADIUS * 2,
              borderRadius: HANDLE_RADIUS,
              backgroundColor: '#06283D',
              borderWidth: 2.5,
              borderColor: '#67E8F9',
              alignItems: 'center',
              justifyContent: 'center',
              shadowColor: '#22D3EE',
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: 0.9,
              shadowRadius: 10,
            }}
          >
            <Sun size={18} color="#FDE047" strokeWidth={2.4} />
          </View>

          {/* Draggable Moon (Bedtime) handle */}
          <View
            pointerEvents="none"
            accessibilityLabel={`Bedtime handle, ${formatClockTime(bedMins)}`}
            style={{
              position: 'absolute',
              left: bedPos.x - HANDLE_RADIUS,
              top: bedPos.y - HANDLE_RADIUS,
              width: HANDLE_RADIUS * 2,
              height: HANDLE_RADIUS * 2,
              borderRadius: HANDLE_RADIUS,
              backgroundColor: '#231A4A',
              borderWidth: 2.5,
              borderColor: '#A78BFA',
              alignItems: 'center',
              justifyContent: 'center',
              shadowColor: '#8B5CF6',
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: 0.9,
              shadowRadius: 10,
            }}
          >
            <Moon size={17} color="#E9D5FF" strokeWidth={2.4} />
          </View>
        </View>

        <Text
          style={{
            fontFamily: FONT_FAMILY.medium,
            fontSize: 11,
            color: 'rgba(186, 230, 253, 0.6)',
            marginTop: 2,
          }}
        >
          Drag Sun & Moon handles in 30m steps · or pick presets below
        </Text>
      </View>

      {/* Quick preset pills */}
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, width: 52 }}>
            <Sun size={12} color="#FDE047" />
            <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 11, color: '#E0F2FE' }}>Wake</Text>
          </View>
          <View style={{ flexDirection: 'row', flex: 1, gap: 6 }}>
            {WAKE_PRESETS.map((preset) => {
              const active = wakeTime === preset.value;
              return (
                <Pressable
                  key={preset.value}
                  accessibilityRole="button"
                  accessibilityLabel={`Wake at ${preset.label}`}
                  onPress={() => {
                    triggerSelectionHaptic();
                    onChangeWakeTime(preset.value);
                  }}
                  style={{
                    flex: 1,
                    minHeight: 36,
                    borderRadius: 11,
                    backgroundColor: active ? 'rgba(34, 211, 238, 0.2)' : 'rgba(11, 31, 54, 0.7)',
                    borderWidth: 1,
                    borderColor: active ? colors.aquariumGlow : 'rgba(103, 232, 249, 0.18)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: FONT_FAMILY.bold,
                      fontSize: 11.5,
                      color: active ? colors.aquariumCrest : 'rgba(207, 250, 254, 0.78)',
                      ...TABULAR_NUMS,
                    }}
                  >
                    {preset.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, width: 52 }}>
            <Moon size={12} color="#C4B5FD" />
            <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 11, color: '#E0F2FE' }}>Bed</Text>
          </View>
          <View style={{ flexDirection: 'row', flex: 1, gap: 6 }}>
            {BED_PRESETS.map((preset) => {
              const active = bedtime === preset.value;
              return (
                <Pressable
                  key={preset.value}
                  accessibilityRole="button"
                  accessibilityLabel={`Bedtime at ${preset.label}`}
                  onPress={() => {
                    triggerSelectionHaptic();
                    onChangeBedtime(preset.value);
                  }}
                  style={{
                    flex: 1,
                    minHeight: 36,
                    borderRadius: 11,
                    backgroundColor: active ? 'rgba(139, 92, 246, 0.24)' : 'rgba(11, 31, 54, 0.7)',
                    borderWidth: 1,
                    borderColor: active ? '#A78BFA' : 'rgba(103, 232, 249, 0.18)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: FONT_FAMILY.bold,
                      fontSize: 11.5,
                      color: active ? '#EDE9FE' : 'rgba(207, 250, 254, 0.78)',
                      ...TABULAR_NUMS,
                    }}
                  >
                    {preset.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      {/* Soft cutoff badge */}
      <View
        style={{
          backgroundColor: 'rgba(120, 53, 15, 0.26)',
          borderRadius: 14,
          paddingHorizontal: 12,
          paddingVertical: 10,
          borderWidth: 1,
          borderColor: 'rgba(245, 158, 11, 0.42)',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}>
          <Moon size={15} color="#FCD34D" />
          <Text
            style={{
              fontFamily: FONT_FAMILY.bold,
              fontSize: 12.5,
              color: '#FEF3C7',
              ...TABULAR_NUMS,
            }}
          >
            Soft hydration cutoff: {formatClockTime(cutoffMins)}
          </Text>
        </View>
        <View
          style={{
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: 999,
            backgroundColor: 'rgba(139, 92, 246, 0.3)',
            borderWidth: 1,
            borderColor: 'rgba(167, 139, 250, 0.42)',
          }}
        >
          <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 10, color: '#EDE9FE' }}>
            2h before bed
          </Text>
        </View>
      </View>

      {/* 3 mini pacing window cards */}
      <View style={{ flexDirection: 'row', gap: 7 }}>
        {windows.map((win) => {
          const accent =
            win.name === 'morning' ? '#67E8F9' : win.name === 'afternoon' ? '#38BDF8' : '#2DD4BF';
          return (
            <View
              key={win.name}
              style={{
                flex: win.share === 0.2 ? 0.88 : 1,
                backgroundColor: 'rgba(4, 15, 30, 0.72)',
                borderRadius: 13,
                padding: 10,
                borderWidth: 1,
                borderColor: 'rgba(103, 232, 249, 0.16)',
                gap: 3,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: accent }} />
                <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 11, color: '#E0F2FE' }}>
                  {win.label}
                </Text>
              </View>
              <Text
                style={{
                  fontFamily: FONT_FAMILY.extrabold,
                  fontSize: 15,
                  color: accent,
                  ...TABULAR_NUMS,
                }}
              >
                {formatVolumeCompact(win.targetMl, unit)}
              </Text>
              <Text
                style={{
                  fontFamily: FONT_FAMILY.medium,
                  fontSize: 10,
                  color: 'rgba(186, 230, 253, 0.62)',
                  ...TABULAR_NUMS,
                }}
              >
                {Math.round(win.share * 100)}% share
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}
