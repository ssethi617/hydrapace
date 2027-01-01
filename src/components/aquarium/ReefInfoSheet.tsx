import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import {
  CheckCircle2,
  Clock,
  Droplets,
  Flame,
  Lock,
  Shield,
  Snowflake,
  Sparkles,
  Waves,
  X,
} from 'lucide-react-native';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type {
  AquariumSpecies,
  AquariumState,
  StreakEvaluation,
  TankTheme,
} from '@/domain';
import { FONT_FAMILY, TABULAR_NUMS, useHydraTheme } from '@/theme';
import { CreatureArtwork } from './AquariumCreatures';
import { computeGlacierCubeCount } from './GlacierCubesLayer';

export interface ReefInfoSheetProps {
  visible: boolean;
  onClose: () => void;
  streak: StreakEvaluation;
  aquariumState: AquariumState;
  cutoffTimeLabel: string;
  tankTheme?: TankTheme;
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

interface MilestoneRowSpec {
  key: string;
  title: string;
  subtitle: string;
  unlockDay: number;
  icon: 'snowflake' | 'sparkles' | 'droplets' | 'waves';
}

const VISITOR_COLLECTION: ReadonlyArray<VisitorRowSpec> = [
  {
    key: 'base-koi-tetras',
    title: 'Base Koi & Tetras',
    subtitle: 'Your daily featured visitor and two neon tetras drift with your day',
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

const GLACIER_MILESTONES: ReadonlyArray<MilestoneRowSpec> = [
  {
    key: 'glacier-base',
    title: 'Base Trio · 3 Ice Cubes',
    subtitle: 'Three frosted glass cubes buoy gently at the chilled waterline',
    unlockDay: 0,
    icon: 'snowflake',
  },
  {
    key: 'glacier-day-3',
    title: 'Day 3 · Hydration Prism',
    subtitle: 'Extra crystal facets catch specular glints as your water rises',
    unlockDay: 3,
    icon: 'sparkles',
  },
  {
    key: 'glacier-day-7',
    title: 'Day 7 · Frost Drift Cube',
    subtitle: 'A deeper background prism widens the floating glacial cluster',
    unlockDay: 7,
    icon: 'snowflake',
  },
  {
    key: 'glacier-day-14',
    title: 'Day 14 · Arctic Cluster',
    subtitle: 'Six translucent cubes chime and bob smoothly with each pour',
    unlockDay: 14,
    icon: 'sparkles',
  },
  {
    key: 'glacier-day-30',
    title: 'Day 30 · Crown Glacier',
    subtitle: 'The full seven-cube frosted glass formation crowns your tank',
    unlockDay: 30,
    icon: 'snowflake',
  },
];

const ZEN_MILESTONES: ReadonlyArray<MilestoneRowSpec> = [
  {
    key: 'zen-base',
    title: 'Pure Still Surface',
    subtitle: 'Calm jade-teal water, soft light shafts, and responsive ripples',
    unlockDay: 0,
    icon: 'waves',
  },
  {
    key: 'zen-day-3',
    title: 'Day 3 · Steady Rhythm',
    subtitle: 'Consistent pours keep your morning, afternoon, and evening balanced',
    unlockDay: 3,
    icon: 'droplets',
  },
  {
    key: 'zen-day-7',
    title: 'Day 7 · First Shield Earned',
    subtitle: 'Earn a streak freeze to protect your calm pace on busy days',
    unlockDay: 7,
    icon: 'sparkles',
  },
  {
    key: 'zen-day-14',
    title: 'Day 14 · Deep Jade Clarity',
    subtitle: 'Two weeks of mindful, pressure-free hydration rhythm',
    unlockDay: 14,
    icon: 'waves',
  },
  {
    key: 'zen-day-30',
    title: 'Day 30 · Serene Balance',
    subtitle: 'A full month of quiet consistency anchored by gentle ripples',
    unlockDay: 30,
    icon: 'droplets',
  },
];

function renderMilestoneIcon(icon: MilestoneRowSpec['icon'], color: string) {
  switch (icon) {
    case 'snowflake':
      return <Snowflake size={19} color={color} />;
    case 'sparkles':
      return <Sparkles size={19} color={color} />;
    case 'droplets':
      return <Droplets size={19} color={color} />;
    case 'waves':
      return <Waves size={19} color={color} />;
  }
}

export function ReefInfoSheet({
  visible,
  onClose,
  streak,
  aquariumState,
  tankTheme = 'reef',
}: ReefInfoSheetProps) {
  const { colors } = useHydraTheme();

  const cubeCount = computeGlacierCubeCount(streak.currentStreak, aquariumState.percentComplete);

  const sheetTitle =
    tankTheme === 'glacier'
      ? 'Glacier Glass'
      : tankTheme === 'zen'
      ? 'Pure Zen'
      : 'Bioluminescent Reef';

  const sheetSubtitle = aquariumState.isSleepMode
    ? 'Resting softly in bedtime twilight'
    : aquariumState.isShadowed
    ? 'Quiet shadow mode — ready to brighten on your next pour'
    : tankTheme === 'glacier'
    ? `${cubeCount} frosted ice cubes drifting at the waterline`
    : tankTheme === 'zen'
    ? 'Pure living water, calm caustics & gentle ripples'
    : `${aquariumState.creatures.length} luminous visitors swimming today`;

  const sectionTitle =
    tankTheme === 'glacier'
      ? 'Ice Cube Streak Milestones'
      : tankTheme === 'zen'
      ? 'Calm Streak & Ripple Milestones'
      : 'Bioluminescent Visitor Collection';

  const accentBorder =
    tankTheme === 'glacier'
      ? 'rgba(186, 230, 253, 0.3)'
      : tankTheme === 'zen'
      ? 'rgba(94, 234, 212, 0.28)'
      : 'rgba(103, 232, 249, 0.28)';

  const accentColor =
    tankTheme === 'glacier'
      ? '#BAE6FD'
      : tankTheme === 'zen'
      ? '#5EEAD4'
      : colors.aquariumCrest;

  const philosophyText =
    tankTheme === 'glacier'
      ? 'If a streak pauses, your frost never breaks — the glass dims peacefully and sparkles back the moment you pour again.'
      : tankTheme === 'zen'
      ? 'If a streak pauses, the water simply rests in quiet mist and brightens gently with your very next sip.'
      : 'If a streak pauses, your fish never die — they rest in deeper shadows and brighten the moment you pour again.';

  const milestones = tankTheme === 'glacier' ? GLACIER_MILESTONES : ZEN_MILESTONES;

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
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Dismiss tank sheet" />

        <View
          style={{
            width: '100%',
            maxWidth: 430,
            maxHeight: '90%',
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            borderWidth: 1,
            borderColor: accentBorder,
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
                {sheetTitle}
              </Text>
              <Text
                style={{
                  fontFamily: FONT_FAMILY.medium,
                  fontSize: 12,
                  color: colors.glassTextMuted,
                  marginTop: 2,
                }}
              >
                {sheetSubtitle}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close tank details"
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
                  <Shield size={14} color={accentColor} />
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

            {/* Today's Featured Visitor (Reef only) */}
            {tankTheme === 'reef' ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  borderRadius: 18,
                  padding: 12,
                  backgroundColor: 'rgba(12, 48, 72, 0.62)',
                  borderWidth: 1,
                  borderColor: 'rgba(103, 232, 249, 0.36)',
                  gap: 12,
                }}
              >
                <View
                  style={{
                    width: 68,
                    height: 52,
                    borderRadius: 14,
                    backgroundColor: 'rgba(4, 18, 32, 0.78)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <CreatureArtwork
                    species={aquariumState.dailyFeaturedSpecies}
                    sizeWidth={56}
                    sizeHeight={40}
                    idSuffix="sheet-featured-today"
                  />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    style={{
                      fontFamily: FONT_FAMILY.semibold,
                      fontSize: 10.5,
                      letterSpacing: 0.5,
                      color: accentColor,
                    }}
                  >
                    TODAY&apos;S FEATURED VISITOR
                  </Text>
                  <Text
                    style={{
                      fontFamily: FONT_FAMILY.bold,
                      fontSize: 15,
                      color: '#ECFEFF',
                    }}
                  >
                    {aquariumState.dailyFeaturedLabel}
                  </Text>
                  <Text
                    style={{
                      fontFamily: FONT_FAMILY.medium,
                      fontSize: 11,
                      color: colors.glassTextMuted,
                    }}
                  >
                    Rotates automatically each UTC calendar day
                  </Text>
                </View>
              </View>
            ) : null}

            {/* Collection / Milestones Section */}
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Sparkles size={14} color={accentColor} />
                <Text
                  style={{
                    fontFamily: FONT_FAMILY.bold,
                    fontSize: 13.5,
                    color: '#ECFEFF',
                  }}
                >
                  {sectionTitle}
                </Text>
              </View>

              {tankTheme === 'reef'
                ? VISITOR_COLLECTION.map((visitor) => {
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
                            <CheckCircle2 size={12} color={accentColor} />
                            <Text
                              style={{
                                fontFamily: FONT_FAMILY.semibold,
                                fontSize: 10.5,
                                color: accentColor,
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
                  })
                : milestones.map((item) => {
                    const unlocked = streak.currentStreak >= item.unlockDay;
                    const daysLeft = Math.max(0, item.unlockDay - streak.currentStreak);
                    return (
                      <View
                        key={item.key}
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
                            ? accentBorder
                            : 'rgba(148, 163, 184, 0.16)',
                          gap: 10,
                        }}
                      >
                        <View
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 12,
                            backgroundColor: unlocked
                              ? 'rgba(6, 20, 36, 0.72)'
                              : 'rgba(4, 12, 22, 0.65)',
                            alignItems: 'center',
                            justifyContent: 'center',
                            opacity: unlocked ? 1 : 0.4,
                          }}
                        >
                          {renderMilestoneIcon(item.icon, unlocked ? accentColor : colors.glassTextMuted)}
                        </View>

                        <View style={{ flex: 1, gap: 2 }}>
                          <Text
                            style={{
                              fontFamily: FONT_FAMILY.bold,
                              fontSize: 13,
                              color: unlocked ? '#ECFEFF' : 'rgba(207, 250, 254, 0.62)',
                            }}
                          >
                            {item.title}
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
                            {item.subtitle}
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
                              borderColor: accentBorder,
                            }}
                          >
                            <CheckCircle2 size={12} color={accentColor} />
                            <Text
                              style={{
                                fontFamily: FONT_FAMILY.semibold,
                                fontSize: 10.5,
                                color: accentColor,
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
                {philosophyText}
              </Text>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
