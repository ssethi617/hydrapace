import { CheckCircle2, ShieldAlert } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import type { AndroidAlarmDiagnostics } from '@/native';
import { FONT_FAMILY, useHydraTheme } from '@/theme';

export interface AndroidBatteryCardProps {
  diagnostics: AndroidAlarmDiagnostics | null;
  onGrantExactAlarm: () => void;
  onGrantBattery: () => void;
}

export function AndroidBatteryCard({
  diagnostics,
  onGrantExactAlarm,
  onGrantBattery,
}: AndroidBatteryCardProps) {
  const { colors } = useHydraTheme();

  const items = [
    {
      label: 'Exact Alarms',
      detail: 'Delivers sips on time instead of delaying them',
      ok: diagnostics?.exactAlarmAllowed ?? true,
      actionLabel: 'Grant',
      action: onGrantExactAlarm,
    },
    {
      label: 'Battery Optimization',
      detail: 'Stops Android from silencing reminders in sleep',
      ok: diagnostics?.batteryOptimizationIgnored ?? true,
      actionLabel: 'Enable',
      action: onGrantBattery,
    },
    {
      label: 'Reboot Recovery',
      detail: 'Restores your schedule after restarting your phone',
      ok: diagnostics?.bootReceiverRegistered ?? true,
      actionLabel: 'Enable',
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
        gap: 11,
      }}
    >
      <Text
        maxFontSizeMultiplier={1.3}
        style={{ fontFamily: FONT_FAMILY.bold, fontSize: 13.5, color: colors.ink }}
      >
        Reminder Reliability (Android)
      </Text>
      {items.map((item) => (
        <View
          key={item.label}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            paddingVertical: 3,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            {item.ok ? (
              <CheckCircle2 size={18} color={colors.accentTeal} />
            ) : (
              <ShieldAlert size={18} color={colors.warning} />
            )}
            <View style={{ flex: 1, gap: 1 }}>
              <Text
                maxFontSizeMultiplier={1.3}
                style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 12.5, color: colors.ink }}
              >
                {item.label}
              </Text>
              <Text
                maxFontSizeMultiplier={1.3}
                style={{ fontFamily: FONT_FAMILY.medium, fontSize: 11.5, color: colors.inkSecondary }}
              >
                {item.detail}
              </Text>
            </View>
          </View>
          {item.ok ? (
            <View
              style={{
                backgroundColor: colors.accentTealSoft,
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: 'rgba(45, 212, 191, 0.35)',
              }}
            >
              <Text
                maxFontSizeMultiplier={1.25}
                style={{ fontFamily: FONT_FAMILY.bold, fontSize: 11, color: colors.accentTeal }}
              >
                Granted
              </Text>
            </View>
          ) : (
            item.action && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${item.actionLabel} ${item.label}`}
                onPress={item.action}
                style={({ pressed }) => ({
                  backgroundColor: pressed ? 'rgba(34, 211, 238, 0.28)' : colors.primarySoft,
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 10,
                  minHeight: 34,
                  justifyContent: 'center',
                  borderWidth: 1,
                  borderColor: 'rgba(34, 211, 238, 0.32)',
                })}
              >
                <Text
                  maxFontSizeMultiplier={1.25}
                  style={{ fontFamily: FONT_FAMILY.bold, fontSize: 11.5, color: colors.primary }}
                >
                  {item.actionLabel}
                </Text>
              </Pressable>
            )
          )}
        </View>
      ))}
    </View>
  );
}
