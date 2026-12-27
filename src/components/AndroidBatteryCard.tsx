import { CheckCircle2, ShieldAlert } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import type { AndroidAlarmDiagnostics } from '@/native';
import { FONT_FAMILY, useHydraTheme } from '@/theme';

export function AndroidBatteryCard({
  diagnostics,
  onFixExactAlarm,
  onFixBattery,
}: {
  diagnostics: AndroidAlarmDiagnostics | null;
  onFixExactAlarm: () => void;
  onFixBattery: () => void;
}) {
  const { colors } = useHydraTheme();

  const items = [
    {
      label: 'SCHEDULE_EXACT_ALARM permission',
      detail: 'Exact wake-time alarms instead of delayed polling',
      ok: diagnostics?.exactAlarmAllowed ?? true,
      action: onFixExactAlarm,
    },
    {
      label: 'Battery optimization exempted',
      detail: 'Prevents OEM task killers from silencing reminders',
      ok: diagnostics?.batteryOptimizationIgnored ?? true,
      action: onFixBattery,
    },
    {
      label: 'RECEIVE_BOOT_COMPLETED receiver',
      detail: 'Automatically restores alarms after device reboot',
      ok: diagnostics?.bootReceiverRegistered ?? true,
      action: undefined,
    },
  ];

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: 20,
        padding: 15,
        borderWidth: 1,
        borderColor: colors.border,
        gap: 10,
      }}
    >
      <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 13, color: colors.ink }}>
        Bulletproof Reminder Diagnostic (Android)
      </Text>
      {items.map((item) => (
        <View
          key={item.label}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            paddingVertical: 4,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            {item.ok ? (
              <CheckCircle2 size={18} color={colors.accentTeal} />
            ) : (
              <ShieldAlert size={18} color={colors.warning} />
            )}
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 12.5, color: colors.ink }}>
                {item.label}
              </Text>
              <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11, color: colors.inkSecondary }}>
                {item.detail}
              </Text>
            </View>
          </View>
          {!item.ok && item.action && (
            <Pressable
              accessibilityRole="button"
              onPress={item.action}
              style={{
                backgroundColor: colors.primarySoft,
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 10,
              }}
            >
              <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 11, color: colors.primary }}>
                Fix
              </Text>
            </Pressable>
          )}
        </View>
      ))}
    </View>
  );
}
