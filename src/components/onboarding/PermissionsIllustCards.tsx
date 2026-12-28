import { BatteryCharging, Bell, Check, HeartPulse, ShieldCheck } from 'lucide-react-native';
import { useEffect } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient as SvgLinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

import { AndroidBatteryCard } from '@/components';
import { formatVolumeCompact, type UnitPreference } from '@/domain';
import type { AndroidAlarmDiagnostics } from '@/native';
import { DARK_COLORS, FONT_FAMILY, HydraThemeProvider, LIGHT_COLORS, TABULAR_NUMS, useHydraTheme } from '@/theme';

export interface PermissionsIllustCardsProps {
  primaryContainerMl: number;
  unit: UnitPreference;
  notifGranted: boolean;
  healthGranted: boolean;
  onRequestPermissions: () => void;
  alarmDiagnostics: AndroidAlarmDiagnostics | null;
  onFixExactAlarm: () => void;
  onFixBattery: () => void;
}

function StatusPill({ active, activeLabel, idleLabel }: { active: boolean; activeLabel: string; idleLabel: string }) {
  return (
    <View
      style={{
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 999,
        backgroundColor: active ? 'rgba(45, 212, 191, 0.2)' : 'rgba(14, 41, 68, 0.72)',
        borderWidth: 1,
        borderColor: active ? 'rgba(45, 212, 191, 0.55)' : 'rgba(103, 232, 249, 0.2)',
      }}
    >
      <Text
        style={{
          fontFamily: FONT_FAMILY.bold,
          fontSize: 10.5,
          color: active ? '#5EEAD4' : 'rgba(207, 250, 254, 0.72)',
        }}
      >
        {active ? activeLabel : idleLabel}
      </Text>
    </View>
  );
}

/** Ensures nested HydraThemeProvider themeMode="dark" does not leave light-mode web root styled dark on unmount. */
function DarkBatteryCardWrapper({
  diagnostics,
  onFixExactAlarm,
  onFixBattery,
}: {
  diagnostics: AndroidAlarmDiagnostics | null;
  onFixExactAlarm: () => void;
  onFixBattery: () => void;
}) {
  const outerTheme = useHydraTheme();

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined' || outerTheme.isDark) {
      return;
    }
    return () => {
      const root = document.documentElement;
      root.classList.remove('dark');
      root.style.backgroundColor = LIGHT_COLORS.canvasOuter;
    };
  }, [outerTheme.isDark]);

  return (
    <HydraThemeProvider themeMode="dark">
      <View
        style={{
          borderRadius: 20,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: DARK_COLORS.glassBorder,
        }}
      >
        <AndroidBatteryCard
          diagnostics={diagnostics}
          onFixExactAlarm={onFixExactAlarm}
          onFixBattery={onFixBattery}
        />
      </View>
    </HydraThemeProvider>
  );
}

export function PermissionsIllustCards({
  primaryContainerMl,
  unit,
  notifGranted,
  healthGranted,
  onRequestPermissions,
  alarmDiagnostics,
  onFixExactAlarm,
  onFixBattery,
}: PermissionsIllustCardsProps) {
  const { colors } = useHydraTheme();
  const bothGranted = notifGranted && healthGranted;
  const volLabel = formatVolumeCompact(primaryContainerMl, unit);

  return (
    <View style={{ gap: 12 }}>
      {/* Card 1: Interactive Aquarium Nudges */}
      <View
        style={{
          backgroundColor: colors.glassSurface,
          borderRadius: 22,
          padding: 15,
          borderWidth: 1,
          borderColor: notifGranted ? 'rgba(45, 212, 191, 0.45)' : colors.glassBorder,
          gap: 11,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <View
              style={{
                width: 30,
                height: 30,
                borderRadius: 10,
                backgroundColor: 'rgba(34, 211, 238, 0.16)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Bell size={16} color={colors.aquariumCrest} />
            </View>
            <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 13.5, color: '#F0F9FF' }}>
              Interactive Aquarium Nudges
            </Text>
          </View>
          <StatusPill active={notifGranted} activeLabel="Allowed" idleLabel="Recommended" />
        </View>

        {/* Mini lock-screen banner SVG illustration */}
        <View
          style={{
            borderRadius: 16,
            backgroundColor: 'rgba(2, 10, 22, 0.78)',
            borderWidth: 1,
            borderColor: 'rgba(103, 232, 249, 0.16)',
            padding: 8,
            alignItems: 'center',
          }}
        >
          <Svg width="100%" height={78} viewBox="0 0 320 78">
            <Defs>
              <SvgLinearGradient id="notifBannerGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#0C243D" stopOpacity={0.96} />
                <Stop offset="100%" stopColor="#07192E" stopOpacity={0.92} />
              </SvgLinearGradient>
            </Defs>
            <Rect
              x={4}
              y={4}
              width={312}
              height={70}
              rx={16}
              fill="url(#notifBannerGrad)"
              stroke="rgba(103, 232, 249, 0.32)"
              strokeWidth={1}
            />
            {/* Droplet app badge */}
            <Rect x={14} y={14} width={28} height={28} rx={9} fill="rgba(34, 211, 238, 0.2)" />
            <Path
              d="M 28 20 C 28 20 22 27.5 22 31.2 A 6 6 0 0 0 34 31.2 C 34 27.5 28 20 28 20 Z"
              fill="#67E8F9"
            />
            <SvgText x={52} y={25} fill="#E0F2FE" fontSize={11} fontWeight="700">
              HydraPace · Pacing Check
            </SvgText>
            <SvgText x={52} y={39} fill="rgba(186, 230, 253, 0.72)" fontSize={9.5} fontWeight="500">
              Smooth sip keeps your reef glowing
            </SvgText>
            <SvgText x={302} y={25} fill="rgba(186, 230, 253, 0.52)" fontSize={9} fontWeight="600" textAnchor="end">
              now
            </SvgText>

            {/* + volume pill */}
            <Rect x={14} y={48} width={86} height={19} rx={9.5} fill="#22D3EE" />
            <SvgText x={57} y={61} fill="#03131E" fontSize={9.5} fontWeight="800" textAnchor="middle">
              + {volLabel}
            </SvgText>

            {/* Snooze 30m pill */}
            <Rect
              x={108}
              y={48}
              width={90}
              height={19}
              rx={9.5}
              fill="rgba(14, 41, 68, 0.9)"
              stroke="rgba(103, 232, 249, 0.35)"
              strokeWidth={1}
            />
            <SvgText x={153} y={61} fill="#E0F2FE" fontSize={9.5} fontWeight="700" textAnchor="middle">
              Snooze 30m
            </SvgText>
          </Svg>
        </View>

        <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 12, color: colors.glassTextMuted, lineHeight: 17 }}>
          Exact reminders let you log straight from the lock screen without opening the app — and automatically double their interval if ignored twice.
        </Text>
      </View>

      {/* Card 2: Battery & Exact Alarm Check */}
      <View
        style={{
          backgroundColor: colors.glassSurface,
          borderRadius: 22,
          padding: 15,
          borderWidth: 1,
          borderColor: colors.glassBorder,
          gap: 11,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {/* Compact inline SVG shield/alarm pulse illustration */}
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              backgroundColor: 'rgba(245, 158, 11, 0.14)',
              borderWidth: 1,
              borderColor: 'rgba(251, 191, 36, 0.34)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Svg width={30} height={30} viewBox="0 0 32 32">
              <Path
                d="M 16 4 L 26 8.5 L 26 16 C 26 22 21.5 26.5 16 28.5 C 10.5 26.5 6 22 6 16 L 6 8.5 Z"
                fill="rgba(245, 158, 11, 0.2)"
                stroke="#FBBF24"
                strokeWidth={1.6}
                strokeLinejoin="round"
              />
              <Path
                d="M 17.5 10 L 12 17 L 16 17 L 14.5 22.5 L 20.5 15 L 16.5 15 Z"
                fill="#FDE68A"
              />
            </Svg>
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <BatteryCharging size={14} color="#FCD34D" />
              <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 13.5, color: '#F0F9FF' }}>
                Battery & Exact Alarm Check
              </Text>
            </View>
            <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11.5, color: colors.glassTextMuted, marginTop: 2, lineHeight: 16 }}>
              Exemptions prevent Android Doze and OEM task killers from batching or delaying your daytime reminders.
            </Text>
          </View>
        </View>

        <DarkBatteryCardWrapper
          diagnostics={alarmDiagnostics}
          onFixExactAlarm={onFixExactAlarm}
          onFixBattery={onFixBattery}
        />
      </View>

      {/* Card 3: Two-Way Health Sync */}
      <View
        style={{
          backgroundColor: colors.glassSurface,
          borderRadius: 22,
          padding: 15,
          borderWidth: 1,
          borderColor: healthGranted ? 'rgba(45, 212, 191, 0.45)' : colors.glassBorder,
          gap: 10,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <View
              style={{
                width: 30,
                height: 30,
                borderRadius: 10,
                backgroundColor: 'rgba(45, 212, 191, 0.16)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <HeartPulse size={16} color="#5EEAD4" />
            </View>
            <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 13.5, color: '#F0F9FF' }}>
              Two-Way Health Sync
            </Text>
          </View>
          <StatusPill active={healthGranted} activeLabel="Ready" idleLabel="Optional" />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Svg width={94} height={46} viewBox="0 0 94 46">
            <Defs>
              <SvgLinearGradient id="syncArcGrad" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0%" stopColor="#22D3EE" />
                <Stop offset="100%" stopColor="#2DD4BF" />
              </SvgLinearGradient>
            </Defs>
            {/* Left drop node */}
            <Circle cx={18} cy={23} r={14} fill="rgba(34, 211, 238, 0.18)" stroke="#67E8F9" strokeWidth={1.3} />
            <Path
              d="M 18 15 C 18 15 13 21.2 13 24.4 A 5 5 0 0 0 23 24.4 C 23 21.2 18 15 18 15 Z"
              fill="#67E8F9"
            />
            {/* Bidirectional sync curves */}
            <Path
              d="M 35 16 Q 47 7 59 16"
              fill="none"
              stroke="url(#syncArcGrad)"
              strokeWidth={1.8}
              strokeLinecap="round"
            />
            <Path d="M 55 12 L 59 16 L 54 17.5" fill="none" stroke="#2DD4BF" strokeWidth={1.6} strokeLinecap="round" />
            <Path
              d="M 59 30 Q 47 39 35 30"
              fill="none"
              stroke="url(#syncArcGrad)"
              strokeWidth={1.8}
              strokeLinecap="round"
            />
            <Path d="M 39 34 L 35 30 L 40 28.5" fill="none" stroke="#22D3EE" strokeWidth={1.6} strokeLinecap="round" />
            {/* Central dedupe shield */}
            <G>
              <Circle cx={47} cy={23} r={7.5} fill="#072235" stroke="#5EEAD4" strokeWidth={1.2} />
              <Path d="M 43.8 23.2 L 46.1 25.4 L 50.4 20.6" fill="none" stroke="#5EEAD4" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
            </G>
            {/* Right health node */}
            <Circle cx={76} cy={23} r={14} fill="rgba(45, 212, 191, 0.16)" stroke="#5EEAD4" strokeWidth={1.3} />
            <Path
              d="M 76 29 C 76 29 69 24.6 69 20.4 A 3.6 3.6 0 0 1 76 19 A 3.6 3.6 0 0 1 83 20.4 C 83 24.6 76 29 76 29 Z"
              fill="#5EEAD4"
            />
          </Svg>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 12, color: '#E0F2FE' }}>
              HealthKit & Health Connect
            </Text>
            <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11.5, color: colors.glassTextMuted, lineHeight: 16 }}>
              Source-tagged entries guarantee duplicate protection across two-way sync.
            </Text>
          </View>
        </View>
      </View>

      {/* Prominent glowing permissions CTA */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={bothGranted ? 'Permissions Ready' : 'Enable Notifications & Health Sync'}
        onPress={onRequestPermissions}
        style={({ pressed }) => ({
          minHeight: 52,
          borderRadius: 16,
          backgroundColor: bothGranted
            ? 'rgba(45, 212, 191, 0.2)'
            : pressed
              ? '#06B6D4'
              : colors.aquariumGlow,
          borderWidth: 1.5,
          borderColor: bothGranted ? '#2DD4BF' : '#A5F3FC',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          shadowColor: bothGranted ? '#2DD4BF' : colors.aquariumGlow,
          shadowOffset: { width: 0, height: 0 },
          shadowOpacity: pressed ? 0.4 : 0.65,
          shadowRadius: 16,
        })}
      >
        {bothGranted ? (
          <Check size={18} color="#5EEAD4" strokeWidth={2.8} />
        ) : (
          <ShieldCheck size={18} color="#03131E" strokeWidth={2.4} />
        )}
        <Text
          style={{
            fontFamily: FONT_FAMILY.extrabold,
            fontSize: 14,
            color: bothGranted ? '#5EEAD4' : '#03131E',
            ...TABULAR_NUMS,
          }}
        >
          {bothGranted ? 'Permissions Ready' : 'Enable Notifications & Health Sync'}
        </Text>
      </Pressable>
    </View>
  );
}
