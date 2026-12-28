import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Battery,
  BatteryCharging,
  BatteryLow,
  CheckCircle2,
  Clock,
  Flame,
  Lock,
  Shield,
  Sparkles,
  X,
} from 'lucide-react-native';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type {
  AquariumSpecies,
  AquariumState,
  EnergyLevel,
  StreakEvaluation,
} from '@/domain';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';
import { CreatureArtwork } from './AquariumCreatures';

export interface ReefInfoSheetProps {
  visible: boolean;
  onClose: () => void;
  streak: StreakEvaluation;
  aquariumState: AquariumState;
  selectedEnergy: EnergyLevel | null;
  cutoffTimeLabel: string;
  onSelectEnergy: (level: EnergyLevel) => void;
}

interface VisitorRowSpec {
  key: string;
  title: string;
  subtitle: string;
  unlockDay: number;
  species: AquariumSpecies;
  previewWidth: number;
  previewHeight: number;
}

const VISITOR_COLLECTION: ReadonlyArray<VisitorRowSpec> = [
  {
    key: 'base-koi-tetras',
    title: 'Base Koi & Tetras',
    subtitle: 'Cyan-Gold Koi and two neon tetras drift with your day',
    unlockDay: 0,
    species: 'cyan_gold_koi',
    previewWidth: 52,
    previewHeight: 28,
  },
  {
    key: 'day-3-tetras',
    title: 'Day 3 · Extra Tetras',
    subtitle: 'A brighter school of shimmering neon tetras joins the stream',
    unlockDay: 3,
    species: 'neon_tetra',
    previewWidth: 48,
    previewHeight: 24,
  },
  {
    key: 'day-7-catfish',
    title: 'Day 7 · Glass Catfish',
    subtitle: 'Translucent crystalline visitor glowing along the deep reef',
    unlockDay: 7,
    species: 'glass_catfish',
    previewWidth: 52,
    previewHeight: 24,
  },
  {
    key: 'day-14-jellyfish',
    title: 'Day 14 · Moon Jellyfish',
    subtitle: 'Pulsing violet-cyan bell floating gently near the surface glow',
    unlockDay: 14,
    species: 'moon_jellyfish',
    previewWidth: 36,
    previewHeight: 42,
  },
  {
    key: 'day-30-golden-koi',
    title: 'Day 30 · Golden Koi',
    subtitle: 'Radiant pearl-and-amber guardian crowning your reef',
    unlockDay: 30,
    species: 'golden_koi',
    previewWidth: 54,
    previewHeight: 28,
  },
];

const ENERGY_OPTIONS: ReadonlyArray<{ value: EnergyLevel; label: string }> = [
  { value: 'low', label: 'Low' },
  { value: 'ok', label: 'OK' },
  { value: 'high', label: 'High' },
];

export function ReefInfoSheet({
  visible,
  onClose,
  streak,
  aquariumState,
  selectedEnergy,
  cutoffTimeLabel,
  onSelectEnergy,
}: ReefInfoSheetProps) {
  const { colors } = useHydraTheme();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(2, 6, 18, 0.68)',
          justifyContent: 'flex-end',
          alignItems: 'center',
        }}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Dismiss reef sheet" />

        <View
          style={{
            width: '100%',
            maxWidth: 430,
            maxHeight: '90%',
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            borderWidth: 1,
            borderColor: 'rgba(103, 232, 249, 0.28)',
            backgroundColor: 'rgba(5, 16, 30, 0.94)',
            paddingTop: 12,
            paddingBottom: 20,
            paddingHorizontal: 18,
            overflow: 'hidden',
          }}
        >
          <BlurView pointerEvents="none" intensity={34} tint="dark" style={StyleSheet.absoluteFill} />
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(34, 211, 238, 0.12)', 'rgba(6, 20, 36, 0)', 'rgba(2, 6, 18, 0.4)']}
            style={StyleSheet.absoluteFill}
          />

          {/* Handle bar */}
          <View
            style={{
              width: 40,
              height: 4,
              borderRadius: 999,
              backgroundColor: 'rgba(103, 232, 249, 0.35)',
              alignSelf: 'center',
              marginBottom: 12,
            }}
          />

          {/* Sheet Header */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 14,
            }}
          >
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text
                style={{
                  fontFamily: FONT_FAMILY.bold,
                  fontSize: 18,
                  color: '#ECFEFF',
                }}
              >
                Bioluminescent Reef
              </Text>
              <Text
                style={{
                  fontFamily: FONT_FAMILY.medium,
                  fontSize: 12,
                  color: colors.glassTextMuted,
                  marginTop: 2,
                }}
              >
                {aquariumState.isSleepMode
                  ? 'Resting softly in bedtime twilight'
                  : aquariumState.isShadowed
                  ? 'Quiet shadow mode — ready to brighten on your next pour'
                  : `${aquariumState.creatures.length} luminous visitors swimming today`}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close reef details"
              onPress={onClose}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: 'rgba(14, 41, 66, 0.72)',
                borderWidth: 1,
                borderColor: colors.glassBorder,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X size={18} color="#CFFAFE" />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ gap: 14, paddingBottom: 8 }}
          >
            {/* Streak & Freeze Metrics */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View
                style={{
                  flex: 1,
                  borderRadius: 16,
                  padding: 11,
                  backgroundColor: 'rgba(10, 32, 54, 0.7)',
                  borderWidth: 1,
                  borderColor: 'rgba(103, 232, 249, 0.22)',
                  gap: 4,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Flame size={14} color="#FBBF24" />
                  <Text
                    style={{
                      fontFamily: FONT_FAMILY.semibold,
                      fontSize: 10.5,
                      color: colors.glassTextMuted,
                    }}
                  >
                    STREAK
                  </Text>
                </View>
                <Text
                  style={{
                    fontFamily: FONT_FAMILY.extrabold,
                    fontSize: 20,
                    color: '#ECFEFF',
                    ...TABULAR_NUMS,
                  }}
                >
                  {streak.currentStreak}d
                </Text>
                <Text
                  style={{
                    fontFamily: FONT_FAMILY.medium,
                    fontSize: 10.5,
                    color: colors.glassTextMuted,
                    ...TABULAR_NUMS,
                  }}
                >
                  Best {streak.longestStreak}d
                </Text>
              </View>

              <View
                style={{
                  flex: 1,
                  borderRadius: 16,
                  padding: 11,
                  backgroundColor: 'rgba(10, 32, 54, 0.7)',
                  borderWidth: 1,
                  borderColor: 'rgba(103, 232, 249, 0.22)',
                  gap: 4,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Shield size={14} color={colors.aquariumCrest} />
                  <Text
                    style={{
                      fontFamily: FONT_FAMILY.semibold,
                      fontSize: 10.5,
                      color: colors.glassTextMuted,
                    }}
                  >
                    FREEZES
                  </Text>
                </View>
                <Text
                  style={{
                    fontFamily: FONT_FAMILY.extrabold,
                    fontSize: 20,
                    color: '#ECFEFF',
                    ...TABULAR_NUMS,
                  }}
                >
                  {streak.availableFreezes}
                </Text>
                <Text
                  style={{
                    fontFamily: FONT_FAMILY.medium,
                    fontSize: 10.5,
                    color: colors.glassTextMuted,
                  }}
                >
                  Shields ready
                </Text>
              </View>

              <View
                style={{
                  flex: 1,
                  borderRadius: 16,
                  padding: 11,
                  backgroundColor: 'rgba(10, 32, 54, 0.7)',
                  borderWidth: 1,
                  borderColor: 'rgba(103, 232, 249, 0.22)',
                  gap: 4,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Clock size={14} color="#2DD4BF" />
                  <Text
                    style={{
                      fontFamily: FONT_FAMILY.semibold,
                      fontSize: 10.5,
                      color: colors.glassTextMuted,
                    }}
                  >
                    NEXT SHIELD
                  </Text>
                </View>
                <Text
                  style={{
                    fontFamily: FONT_FAMILY.extrabold,
                    fontSize: 20,
                    color: '#ECFEFF',
                    ...TABULAR_NUMS,
                  }}
                >
                  {streak.daysUntilNextFreeze}d
                </Text>
                <Text
                  style={{
                    fontFamily: FONT_FAMILY.medium,
                    fontSize: 10.5,
                    color: colors.glassTextMuted,
                  }}
                >
                  Until earned
                </Text>
              </View>
            </View>

            {/* Bioluminescent Visitor Collection */}
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Sparkles size={14} color={colors.aquariumCrest} />
                <Text
                  style={{
                    fontFamily: FONT_FAMILY.bold,
                    fontSize: 13.5,
                    color: '#ECFEFF',
                  }}
                >
                  Bioluminescent Visitor Collection
                </Text>
              </View>

              {VISITOR_COLLECTION.map((visitor) => {
                const unlocked = streak.currentStreak >= visitor.unlockDay;
                const daysLeft = Math.max(0, visitor.unlockDay - streak.currentStreak);
                return (
                  <View
                    key={visitor.key}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      borderRadius: 16,
                      paddingVertical: 10,
                      paddingHorizontal: 12,
                      backgroundColor: unlocked
                        ? 'rgba(11, 51, 69, 0.56)'
                        : 'rgba(8, 22, 38, 0.48)',
                      borderWidth: 1,
                      borderColor: unlocked
                        ? 'rgba(103, 232, 249, 0.34)'
                        : 'rgba(148, 163, 184, 0.16)',
                      gap: 10,
                    }}
                  >
                    <View
                      style={{
                        width: 58,
                        height: 44,
                        borderRadius: 12,
                        backgroundColor: unlocked
                          ? 'rgba(6, 20, 36, 0.72)'
                          : 'rgba(4, 12, 22, 0.65)',
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: unlocked ? 1 : 0.34,
                      }}
                    >
                      <CreatureArtwork
                        species={visitor.species}
                        sizeWidth={visitor.previewWidth}
                        sizeHeight={visitor.previewHeight}
                        idSuffix={`sheet-${visitor.key}`}
                      />
                    </View>

                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        style={{
                          fontFamily: FONT_FAMILY.bold,
                          fontSize: 13,
                          color: unlocked ? '#ECFEFF' : 'rgba(207, 250, 254, 0.62)',
                        }}
                      >
                        {visitor.title}
                      </Text>
                      <Text
                        numberOfLines={2}
                        style={{
                          fontFamily: FONT_FAMILY.medium,
                          fontSize: 11,
                          lineHeight: 15,
                          color: colors.glassTextMuted,
                        }}
                      >
                        {visitor.subtitle}
                      </Text>
                    </View>

                    {unlocked ? (
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 4,
                          paddingHorizontal: 8,
                          paddingVertical: 4,
                          borderRadius: 999,
                          backgroundColor: 'rgba(34, 211, 238, 0.16)',
                          borderWidth: 1,
                          borderColor: 'rgba(103, 232, 249, 0.36)',
                        }}
                      >
                        <CheckCircle2 size={12} color={colors.aquariumCrest} />
                        <Text
                          style={{
                            fontFamily: FONT_FAMILY.semibold,
                            fontSize: 10.5,
                            color: colors.aquariumCrest,
                          }}
                        >
                          Active
                        </Text>
                      </View>
                    ) : (
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 4,
                          paddingHorizontal: 8,
                          paddingVertical: 4,
                          borderRadius: 999,
                          backgroundColor: 'rgba(15, 23, 42, 0.72)',
                          borderWidth: 1,
                          borderColor: 'rgba(148, 163, 184, 0.22)',
                        }}
                      >
                        <Lock size={11} color={colors.glassTextMuted} />
                        <Text
                          style={{
                            fontFamily: FONT_FAMILY.semibold,
                            fontSize: 10.5,
                            color: colors.glassTextMuted,
                            ...TABULAR_NUMS,
                          }}
                        >
                          {daysLeft}d left
                        </Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>

            {/* Zero-guilt philosophy card */}
            <View
              style={{
                borderRadius: 16,
                padding: 13,
                backgroundColor: 'rgba(8, 51, 68, 0.42)',
                borderWidth: 1,
                borderColor: 'rgba(45, 212, 191, 0.26)',
              }}
            >
              <Text
                style={{
                  fontFamily: FONT_FAMILY.medium,
                  fontSize: 12,
                  lineHeight: 18,
                  color: '#CCFBF1',
                }}
              >
                If a streak pauses, your fish never die — they rest in deeper shadows and brighten the moment you pour again.
              </Text>
            </View>

            {/* Integrated 1-tap Evening Energy Check-In */}
            <View
              style={{
                borderRadius: 18,
                padding: 13,
                backgroundColor: 'rgba(8, 28, 48, 0.68)',
                borderWidth: 1,
                borderColor: colors.glassBorder,
                gap: 10,
              }}
            >
              <View>
                <Text
                  style={{
                    fontFamily: FONT_FAMILY.bold,
                    fontSize: 13,
                    color: '#ECFEFF',
                  }}
                >
                  Evening Energy Check-In
                </Text>
                <Text
                  style={{
                    fontFamily: FONT_FAMILY.medium,
                    fontSize: 11,
                    color: colors.glassTextMuted,
                    marginTop: 2,
                  }}
                >
                  1-tap reflection before {cutoffTimeLabel} cutoff
                </Text>
              </View>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                {ENERGY_OPTIONS.map((opt) => {
                  const active = selectedEnergy === opt.value;
                  const accentColor =
                    opt.value === 'high'
                      ? '#2DD4BF'
                      : opt.value === 'ok'
                      ? colors.aquariumCrest
                      : '#FBBF24';
                  const activeBg =
                    opt.value === 'high'
                      ? 'rgba(45, 212, 191, 0.2)'
                      : opt.value === 'ok'
                      ? 'rgba(34, 211, 238, 0.2)'
                      : 'rgba(251, 191, 36, 0.18)';
                  const Icon =
                    opt.value === 'high'
                      ? BatteryCharging
                      : opt.value === 'ok'
                      ? Battery
                      : BatteryLow;

                  return (
                    <Pressable
                      key={opt.value}
                      accessibilityRole="button"
                      accessibilityLabel={`Set daily energy to ${opt.label}`}
                      onPress={() => onSelectEnergy(opt.value)}
                      style={{
                        flex: 1,
                        minHeight: 44,
                        borderRadius: 13,
                        backgroundColor: active ? activeBg : 'rgba(6, 20, 36, 0.62)',
                        borderWidth: 1.5,
                        borderColor: active ? accentColor : 'rgba(103, 232, 249, 0.16)',
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                      }}
                    >
                      <Icon size={16} color={active ? accentColor : colors.glassTextMuted} />
                      <Text
                        style={{
                          fontFamily: FONT_FAMILY.semibold,
                          fontSize: 13,
                          color: active ? accentColor : '#CFFAFE',
                        }}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
