import { useEffect, useState } from 'react';
import { Clock, Trash2, X } from 'lucide-react-native';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BEVERAGE_TYPES,
  calculateEffectiveVolumeMl,
  formatMultiplierBadge,
  formatSignedVolume,
  formatVolume,
  getBeverageDefinition,
  mlToOz,
  ozToMl,
  type BeverageType,
  type DrinkLog,
  type UnitPreference,
} from '@/domain';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';
import { BeverageIcon, getBeverageAccentColors } from './BeverageIcon';

interface BeverageSheetModalProps {
  visible: boolean;
  unit: UnitPreference;
  editingLog: DrinkLog | null;
  onClose: () => void;
  onSave: (payload: {
    beverageType: BeverageType;
    rawVolumeMl: number;
    timestamp: Date;
    editingId?: string;
  }) => void;
  onDelete?: (id: string) => void;
}

const VOLUME_PRESETS_ML = [150, 250, 355, 500, 750, 1000] as const;

const OFFSET_OPTIONS = [
  { label: 'Now', minutesAgo: 0 },
  { label: '30m ago', minutesAgo: 30 },
  { label: '1h ago', minutesAgo: 60 },
  { label: '2h ago', minutesAgo: 120 },
  { label: '4h ago', minutesAgo: 240 },
] as const;

function toTimeInput(date: Date): string {
  const h = date.getHours().toString().padStart(2, '0');
  const m = date.getMinutes().toString().padStart(2, '0');
  return `${h}:${m}`;
}

export function BeverageSheetModal({
  visible,
  unit,
  editingLog,
  onClose,
  onSave,
  onDelete,
}: BeverageSheetModalProps) {
  const { colors } = useHydraTheme();
  const insets = useSafeAreaInsets();
  const [beverageType, setBeverageType] = useState<BeverageType>('water');
  const [volumeInput, setVolumeInput] = useState('250');
  const [minutesAgo, setMinutesAgo] = useState<number>(0);
  const [customTime, setCustomTime] = useState<string>(toTimeInput(new Date()));

  useEffect(() => {
    if (!visible) return;
    if (editingLog) {
      setBeverageType(editingLog.beverageType);
      setVolumeInput(
        unit === 'oz'
          ? String(Math.round(mlToOz(editingLog.rawVolumeMl)))
          : String(editingLog.rawVolumeMl)
      );
      const dt = new Date(editingLog.timestamp);
      const diffMins = Math.max(0, Math.round((Date.now() - dt.getTime()) / 60_000));
      setMinutesAgo(diffMins);
      setCustomTime(toTimeInput(dt));
    } else {
      setBeverageType('coffee');
      setVolumeInput(unit === 'oz' ? '8' : '250');
      setMinutesAgo(0);
      setCustomTime(toTimeInput(new Date()));
    }
  }, [editingLog, unit, visible]);

  const parsedNumber = Number(volumeInput.replace(/[^0-9.]/g, ''));
  const rawVolumeMl = Number.isFinite(parsedNumber) && parsedNumber > 0
    ? unit === 'oz'
      ? ozToMl(parsedNumber)
      : Math.round(parsedNumber)
    : 0;
  const effectiveMl = calculateEffectiveVolumeMl(rawVolumeMl, beverageType);
  const activeDef = getBeverageDefinition(beverageType);

  const handleSelectBeverage = (type: BeverageType) => {
    setBeverageType(type);
    if (!editingLog) {
      const def = getBeverageDefinition(type);
      setVolumeInput(
        unit === 'oz' ? String(Math.round(mlToOz(def.defaultVolumeMl))) : String(def.defaultVolumeMl)
      );
    }
  };

  const handleOffsetPress = (mins: number) => {
    setMinutesAgo(mins);
    setCustomTime(toTimeInput(new Date(Date.now() - mins * 60_000)));
  };

  const handleSubmit = () => {
    if (rawVolumeMl <= 0) return;
    const match = /^(\d{1,2}):(\d{2})$/.exec(customTime.trim());
    const baseDate = editingLog ? new Date(editingLog.timestamp) : new Date();
    if (match) {
      const h = Math.min(23, Math.max(0, Number(match[1])));
      const m = Math.min(59, Math.max(0, Number(match[2])));
      baseDate.setHours(h, m, 0, 0);
    } else {
      baseDate.setTime(Date.now() - minutesAgo * 60_000);
    }
    onSave({
      beverageType,
      rawVolumeMl,
      timestamp: baseDate,
      editingId: editingLog?.id,
    });
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{
          flex: 1,
          backgroundColor: 'rgba(4,12,20,0.62)',
          justifyContent: 'flex-end',
          alignItems: 'center',
        }}
      >
        <View
          style={{
            width: '100%',
            maxWidth: 430,
            maxHeight: '94%',
            backgroundColor: colors.surface,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            paddingTop: 12,
            paddingBottom: Math.max(18, insets.bottom + 10),
            paddingHorizontal: 18,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <View
            style={{
              width: 40,
              height: 4,
              borderRadius: 999,
              backgroundColor: colors.border,
              alignSelf: 'center',
              marginBottom: 10,
            }}
          />

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 10,
            }}
          >
            <View>
              <Text
                style={{
                  fontFamily: FONT_FAMILY.bold,
                  fontSize: 17,
                  color: colors.ink,
                }}
              >
                {editingLog ? 'Edit Drink Log' : 'Log Drink & Back-Date'}
              </Text>
              <Text
                style={{
                  fontFamily: FONT_FAMILY.medium,
                  fontSize: 11.5,
                  color: colors.inkSecondary,
                }}
              >
                Hydration multipliers recalculate net fluid automatically
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close drink sheet"
              onPress={onClose}
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                backgroundColor: colors.surfaceMuted,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X size={18} color={colors.ink} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 12, paddingBottom: 10 }}
          >
            {/* Beverage grid */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
              {BEVERAGE_TYPES.map((type) => {
                const def = getBeverageDefinition(type);
                const selected = type === beverageType;
                const accent = getBeverageAccentColors(def.accentKey, colors);
                return (
                  <Pressable
                    key={type}
                    accessibilityRole="button"
                    accessibilityLabel={`${def.label} ${formatMultiplierBadge(def.multiplier)}`}
                    onPress={() => handleSelectBeverage(type)}
                    style={{
                      width: '48.8%',
                      minHeight: 44,
                      borderRadius: 14,
                      paddingHorizontal: 10,
                      paddingVertical: 7,
                      backgroundColor: selected ? accent.bg : colors.surfaceMuted,
                      borderWidth: 1.5,
                      borderColor: selected ? accent.fg : 'transparent',
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
                      <BeverageIcon type={type} size={17} color={accent.fg} />
                      <Text
                        numberOfLines={1}
                        style={{
                          fontFamily: FONT_FAMILY.semibold,
                          fontSize: 13,
                          color: colors.ink,
                        }}
                      >
                        {def.shortLabel}
                      </Text>
                    </View>
                    <Text
                      style={{
                        fontFamily: FONT_FAMILY.bold,
                        fontSize: 11,
                        color: accent.fg,
                        ...TABULAR_NUMS,
                      }}
                    >
                      {formatMultiplierBadge(def.multiplier)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Volume selector */}
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 13, color: colors.ink }}>
                  Volume ({unit})
                </Text>
                <Text
                  style={{
                    fontFamily: FONT_FAMILY.semibold,
                    fontSize: 12,
                    color: effectiveMl < 0 ? colors.danger : colors.accentTeal,
                    ...TABULAR_NUMS,
                  }}
                >
                  {formatVolume(rawVolumeMl, unit)} {activeDef.shortLabel} → {formatSignedVolume(effectiveMl, unit)} net
                </Text>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TextInput
                  accessibilityLabel="Drink volume"
                  keyboardType="numeric"
                  value={volumeInput}
                  onChangeText={setVolumeInput}
                  style={{
                    flex: 1,
                    minHeight: 46,
                    borderRadius: 14,
                    paddingHorizontal: 14,
                    backgroundColor: colors.surfaceMuted,
                    color: colors.ink,
                    fontFamily: FONT_FAMILY.bold,
                    fontSize: 16,
                    borderWidth: 1,
                    borderColor: colors.border,
                    ...TABULAR_NUMS,
                  }}
                />
                <Text style={{ fontFamily: FONT_FAMILY.semibold, fontSize: 14, color: colors.inkSecondary }}>
                  {unit}
                </Text>
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {VOLUME_PRESETS_ML.map((ml) => {
                  const display = unit === 'oz' ? `${Math.round(mlToOz(ml))}oz` : `${ml}ml`;
                  return (
                    <Pressable
                      key={ml}
                      accessibilityRole="button"
                      onPress={() => setVolumeInput(unit === 'oz' ? String(Math.round(mlToOz(ml))) : String(ml))}
                      style={{
                        minHeight: 38,
                        paddingHorizontal: 12,
                        borderRadius: 999,
                        backgroundColor: colors.surfaceMuted,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: FONT_FAMILY.semibold,
                          fontSize: 12,
                          color: colors.inkSecondary,
                          ...TABULAR_NUMS,
                        }}
                      >
                        {display}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Back-date time picker */}
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Clock size={14} color={colors.primary} />
                <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 13, color: colors.ink }}>
                  When did you drink it?
                </Text>
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {OFFSET_OPTIONS.map((opt) => {
                  const selected = Math.abs(minutesAgo - opt.minutesAgo) <= 3;
                  return (
                    <Pressable
                      key={opt.label}
                      accessibilityRole="button"
                      onPress={() => handleOffsetPress(opt.minutesAgo)}
                      style={{
                        minHeight: 40,
                        paddingHorizontal: 13,
                        borderRadius: 999,
                        backgroundColor: selected ? colors.primarySoft : colors.surfaceMuted,
                        borderWidth: 1,
                        borderColor: selected ? colors.primary : 'transparent',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: FONT_FAMILY.semibold,
                          fontSize: 12,
                          color: selected ? colors.primary : colors.inkSecondary,
                        }}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <TextInput
                  accessibilityLabel="Exact drink time HH:mm"
                  value={customTime}
                  onChangeText={setCustomTime}
                  placeholder="HH:mm"
                  placeholderTextColor={colors.inkTertiary}
                  style={{
                    width: 112,
                    minHeight: 42,
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    backgroundColor: colors.surfaceMuted,
                    color: colors.ink,
                    fontFamily: FONT_FAMILY.semibold,
                    fontSize: 14,
                    borderWidth: 1,
                    borderColor: colors.border,
                    ...TABULAR_NUMS,
                  }}
                />
                <Text style={{ fontFamily: FONT_FAMILY.medium, fontSize: 12, color: colors.inkSecondary, flex: 1 }}>
                  Back-dating immediately recalculates your active window and next reminder.
                </Text>
              </View>
            </View>
          </ScrollView>

          <View style={{ flexDirection: 'row', gap: 10, paddingTop: 8 }}>
            {editingLog && onDelete && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Delete drink log"
                onPress={() => {
                  onDelete(editingLog.id);
                  onClose();
                }}
                style={{
                  minHeight: 50,
                  width: 50,
                  borderRadius: 16,
                  backgroundColor: colors.dangerSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Trash2 size={18} color={colors.danger} />
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={editingLog ? 'Save changes' : 'Log drink'}
              disabled={rawVolumeMl <= 0}
              onPress={handleSubmit}
              style={{
                flex: 1,
                minHeight: 50,
                borderRadius: 16,
                backgroundColor: rawVolumeMl > 0 ? colors.primary : colors.surfaceMuted,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  fontFamily: FONT_FAMILY.bold,
                  fontSize: 15,
                  color: rawVolumeMl > 0 ? colors.primaryContrast : colors.inkTertiary,
                  ...TABULAR_NUMS,
                }}
              >
                {editingLog
                  ? `Update (${formatSignedVolume(effectiveMl, unit)})`
                  : `Log ${activeDef.shortLabel} (${formatSignedVolume(effectiveMl, unit)})`}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
