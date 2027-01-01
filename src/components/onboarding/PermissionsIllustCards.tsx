import {
  AlarmClock,
  BatteryCharging,
  Bell,
  Check,
  HeartPulse,
  MapPin,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

import { formatVolumeCompact, type UnitPreference } from '@/domain';
import type { AndroidAlarmDiagnostics } from '@/native';
import { FONT_FAMILY, useHydraTheme } from '@/theme';

export interface PermissionsIllustCardsProps {
  primaryContainerMl: number;
  unit: UnitPreference;
  notifGranted: boolean;
  locationGranted: boolean;
  healthGranted: boolean;
  alarmDiagnostics: AndroidAlarmDiagnostics | null;
  onRequestNotifications: () => void;
  onGrantExactAlarm: () => void;
  onGrantBattery: () => void;
  onRequestLocation: () => void;
  onRequestHealth: () => void;
}

interface PermissionRowItemProps {
  icon: ReactNode;
  iconBg: string;
  iconBorder: string;
  title: string;
  caption: string;
  granted: boolean;
  actionLabel: 'Grant' | 'Enable';
  onPress: () => void;
}

function PermissionRowItem({
  icon,
  iconBg,
  iconBorder,
  title,
  caption,
  granted,
  actionLabel,
  onPress,
}: PermissionRowItemProps) {
  const { colors } = useHydraTheme();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        backgroundColor: granted ? 'rgba(8, 48, 66, 0.56)' : colors.glassSurface,
        borderRadius: 18,
        paddingHorizontal: 13,
        paddingVertical: 12,
        borderWidth: 1,
        borderColor: granted ? 'rgba(45, 212, 191, 0.44)' : colors.glassBorder,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1 }}>
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 12,
            backgroundColor: iconBg,
            borderWidth: 1,
            borderColor: iconBorder,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {icon}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            maxFontSizeMultiplier={1.3}
            style={{ fontFamily: FONT_FAMILY.bold, fontSize: 13.5, color: '#F0F9FF' }}
          >
            {title}
          </Text>
          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              fontFamily: FONT_FAMILY.medium,
              fontSize: 11.5,
              color: colors.glassTextMuted,
              lineHeight: 15.5,
            }}
          >
            {caption}
          </Text>
        </View>
      </View>

      {granted ? (
        <View
          accessibilityLabel={`${title} granted`}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor: 'rgba(45, 212, 191, 0.18)',
            borderWidth: 1,
            borderColor: 'rgba(45, 212, 191, 0.5)',
          }}
        >
          <Check size={12} color="#5EEAD4" strokeWidth={2.8} />
          <Text
            maxFontSizeMultiplier={1.25}
            style={{ fontFamily: FONT_FAMILY.bold, fontSize: 11, color: '#5EEAD4' }}
          >
            Granted
          </Text>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${actionLabel} ${title}`}
          onPress={onPress}
          style={({ pressed }) => ({
            minHeight: 36,
            paddingHorizontal: 13,
            paddingVertical: 7,
            borderRadius: 11,
            backgroundColor: pressed ? '#06B6D4' : colors.aquariumGlow,
            borderWidth: 1,
            borderColor: '#A5F3FC',
            alignItems: 'center',
            justifyContent: 'center',
          })}
        >
          <Text
            maxFontSizeMultiplier={1.25}
            style={{ fontFamily: FONT_FAMILY.extrabold, fontSize: 12, color: '#03131E' }}
          >
            {actionLabel}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

export function PermissionsIllustCards({
  primaryContainerMl,
  unit,
  notifGranted,
  locationGranted,
  healthGranted,
  alarmDiagnostics,
  onRequestNotifications,
  onGrantExactAlarm,
  onGrantBattery,
  onRequestLocation,
  onRequestHealth,
}: PermissionsIllustCardsProps) {
  const { colors } = useHydraTheme();
  const volLabel = formatVolumeCompact(primaryContainerMl, unit);
  const exactAlarmGranted = alarmDiagnostics?.exactAlarmAllowed ?? false;
  const batteryExempted = alarmDiagnostics?.batteryOptimizationIgnored ?? false;

  return (
    <View style={{ gap: 11 }}>
      {/* Compact illustrated lock-screen alert preview */}
      <View
        style={{
          borderRadius: 18,
          backgroundColor: 'rgba(2, 10, 22, 0.78)',
          borderWidth: 1,
          borderColor: colors.glassBorder,
          padding: 8,
          alignItems: 'center',
        }}
      >
        <Svg width="100%" height={74} viewBox="0 0 320 74">
          <Defs>
            <SvgLinearGradient id="notifBannerGrad" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#0C243D" stopOpacity={0.96} />
              <Stop offset="100%" stopColor="#07192E" stopOpacity={0.92} />
            </SvgLinearGradient>
          </Defs>
          <Rect
            x={4}
            y={3}
            width={312}
            height={68}
            rx={15}
            fill="url(#notifBannerGrad)"
            stroke="rgba(103, 232, 249, 0.32)"
            strokeWidth={1}
          />
          <Rect x={14} y={12} width={28} height={28} rx={9} fill="rgba(34, 211, 238, 0.2)" />
          <Path
            d="M 28 18 C 28 18 22 25.5 22 29.2 A 6 6 0 0 0 34 29.2 C 34 25.5 28 18 28 18 Z"
            fill="#67E8F9"
          />
          <SvgText x={52} y={23} fill="#E0F2FE" fontSize={11} fontWeight="700">
            HydraPace · Sip Check
          </SvgText>
          <SvgText x={52} y={37} fill="rgba(186, 230, 253, 0.72)" fontSize={9.5} fontWeight="500">
            Log right from the lock screen
          </SvgText>
          <SvgText
            x={302}
            y={23}
            fill="rgba(186, 230, 253, 0.52)"
            fontSize={9}
            fontWeight="600"
            textAnchor="end"
          >
            now
          </SvgText>
          <Rect x={14} y={46} width={86} height={18} rx={9} fill="#22D3EE" />
          <SvgText x={57} y={58.5} fill="#03131E" fontSize={9.5} fontWeight="800" textAnchor="middle">
            + {volLabel}
          </SvgText>
          <Rect
            x={108}
            y={46}
            width={90}
            height={18}
            rx={9}
            fill="rgba(14, 41, 68, 0.9)"
            stroke="rgba(103, 232, 249, 0.35)"
            strokeWidth={1}
          />
          <SvgText x={153} y={58.5} fill="#E0F2FE" fontSize={9.5} fontWeight="700" textAnchor="middle">
            Snooze 30m
          </SvgText>
        </Svg>
      </View>

      <PermissionRowItem
        icon={<Bell size={17} color={colors.aquariumCrest} />}
        iconBg="rgba(34, 211, 238, 0.16)"
        iconBorder="rgba(103, 232, 249, 0.34)"
        title="Notifications"
        caption="Lets you log drinks and snooze straight from alerts"
        granted={notifGranted}
        actionLabel="Grant"
        onPress={onRequestNotifications}
      />

      <PermissionRowItem
        icon={<AlarmClock size={17} color="#38BDF8" />}
        iconBg="rgba(56, 189, 248, 0.16)"
        iconBorder="rgba(56, 189, 248, 0.34)"
        title="Exact Alarms"
        caption="Delivers reminders right on schedule, never batched"
        granted={exactAlarmGranted}
        actionLabel="Grant"
        onPress={onGrantExactAlarm}
      />

      <PermissionRowItem
        icon={<BatteryCharging size={17} color="#FCD34D" />}
        iconBg="rgba(245, 158, 11, 0.16)"
        iconBorder="rgba(251, 191, 36, 0.34)"
        title="Battery Optimization"
        caption="Keeps reminders reliable while your phone sleeps"
        granted={batteryExempted}
        actionLabel="Enable"
        onPress={onGrantBattery}
      />

      <PermissionRowItem
        icon={<MapPin size={17} color="#7DD3FC" />}
        iconBg="rgba(125, 211, 252, 0.16)"
        iconBorder="rgba(125, 211, 252, 0.34)"
        title="Location for Weather"
        caption="Adjusts your daily goal automatically on hot days"
        granted={locationGranted}
        actionLabel="Grant"
        onPress={onRequestLocation}
      />

      <PermissionRowItem
        icon={<HeartPulse size={17} color="#5EEAD4" />}
        iconBg="rgba(45, 212, 191, 0.16)"
        iconBorder="rgba(45, 212, 191, 0.34)"
        title="Health Connect"
        caption="Syncs workouts and water logs without duplicates"
        granted={healthGranted}
        actionLabel="Grant"
        onPress={onRequestHealth}
      />
    </View>
  );
}
