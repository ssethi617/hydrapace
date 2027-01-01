import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';

import type {
  AquariumCreatureSpec,
  AquariumDepthLayer,
  AquariumSpecies,
  AquariumState,
} from '@/domain';
import type { WaterRippleEvent } from './WaterSurfaceCanvas';

export interface AquariumCreaturesProps {
  width: number;
  height: number;
  aquariumState: AquariumState;
  isPouring: boolean;
  currentDirection: -1 | 0 | 1;
  rippleEvent: WaterRippleEvent | null;
  reducedMotion?: boolean;
}

const SPECIES_SIZE: Record<AquariumSpecies, { width: number; height: number }> = {
  cyan_gold_koi: { width: 118, height: 64 },
  neon_tetra: { width: 58, height: 28 },
  glass_catfish: { width: 98, height: 42 },
  moon_jellyfish: { width: 78, height: 108 },
  golden_koi: { width: 132, height: 70 },
  coral_betta: { width: 96, height: 64 },
  celestial_angelfish: { width: 82, height: 96 },
  sapphire_discus: { width: 92, height: 84 },
  lantern_seahorse: { width: 54, height: 96 },
  emerald_manta: { width: 136, height: 74 },
};

const DEPTH_ORDER: Record<AquariumDepthLayer, number> = {
  background: 0,
  midground: 1,
  foreground: 2,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

export function CreatureArtwork({
  species,
  sizeWidth,
  sizeHeight,
  idSuffix,
}: {
  species: AquariumSpecies;
  sizeWidth: number;
  sizeHeight: number;
  idSuffix: string;
}) {
  switch (species) {
    case 'cyan_gold_koi':
      return (
        <Svg width={sizeWidth} height={sizeHeight} viewBox="0 0 120 64">
          <Defs>
            <RadialGradient id={`koiAura-${idSuffix}`} cx="52%" cy="50%" rx="48%" ry="46%">
              <Stop offset="0%" stopColor="#22D3EE" stopOpacity={0.34} />
              <Stop offset="58%" stopColor="#0891B2" stopOpacity={0.12} />
              <Stop offset="100%" stopColor="#0891B2" stopOpacity={0} />
            </RadialGradient>
            <LinearGradient id={`koiBody-${idSuffix}`} x1="0" y1="0" x2="1" y2="0.25">
              <Stop offset="0%" stopColor="#0E7490" stopOpacity={0.9} />
              <Stop offset="34%" stopColor="#22D3EE" stopOpacity={0.94} />
              <Stop offset="76%" stopColor="#E0F2FE" stopOpacity={0.96} />
              <Stop offset="100%" stopColor="#F0F9FF" stopOpacity={0.98} />
            </LinearGradient>
            <LinearGradient id={`koiFin-${idSuffix}`} x1="0" y1="0" x2="1" y2="0.8">
              <Stop offset="0%" stopColor="#A5F3FC" stopOpacity={0.22} />
              <Stop offset="60%" stopColor="#67E8F9" stopOpacity={0.62} />
              <Stop offset="100%" stopColor="#FDE68A" stopOpacity={0.48} />
            </LinearGradient>
            <LinearGradient id={`koiGold-${idSuffix}`} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#FDE68A" stopOpacity={0.96} />
              <Stop offset="55%" stopColor="#F59E0B" stopOpacity={0.92} />
              <Stop offset="100%" stopColor="#D97706" stopOpacity={0.85} />
            </LinearGradient>
          </Defs>

          <Ellipse cx={62} cy={32} rx={56} ry={28} fill={`url(#koiAura-${idSuffix})`} />
          <Path
            d="M 33 32 C 20 20, 8 10, 4 16 C 12 25, 16 28, 12 32 C 16 36, 12 39, 4 48 C 8 54, 20 44, 33 32 Z"
            fill={`url(#koiFin-${idSuffix})`}
            stroke="#A5F3FC"
            strokeOpacity={0.5}
            strokeWidth={0.8}
          />
          <Path d="M 30 30 L 12 19 M 29 32 L 13 32 M 30 34 L 12 45" stroke="#CFFAFE" strokeOpacity={0.48} strokeWidth={0.7} />
          <Path d="M 46 24 C 54 10, 74 11, 80 22 C 70 23, 56 23, 46 24 Z" fill={`url(#koiFin-${idSuffix})`} />
          <Path
            d="M 76 37 C 68 48, 54 54, 48 50 C 55 43, 64 38, 71 35 Z"
            fill={`url(#koiFin-${idSuffix})`}
            stroke="#67E8F9"
            strokeOpacity={0.42}
            strokeWidth={0.7}
          />
          <Path d="M 74 26 C 68 18, 56 15, 52 19 C 58 23, 66 25, 72 27 Z" fill={`url(#koiFin-${idSuffix})`} fillOpacity={0.62} />
          <Path
            d="M 31 32 C 42 20, 68 16, 92 23 C 102 26, 108 30, 108 32 C 108 34, 102 38, 92 41 C 68 48, 42 44, 31 32 Z"
            fill={`url(#koiBody-${idSuffix})`}
            stroke="#A5F3FC"
            strokeOpacity={0.65}
            strokeWidth={0.9}
          />
          <Path d="M 46 25 C 53 20, 65 21, 66 28 C 61 32, 50 31, 46 25 Z" fill={`url(#koiGold-${idSuffix})`} />
          <Path d="M 74 21 C 84 20, 96 24, 96 29 C 89 33, 77 30, 74 21 Z" fill={`url(#koiGold-${idSuffix})`} />
          <Ellipse cx={61} cy={35} rx={6} ry={3} fill="#FBBF24" fillOpacity={0.78} />
          <Path d="M 45 38 Q 70 43 96 36" fill="none" stroke="#ECFEFF" strokeOpacity={0.55} strokeWidth={1.6} strokeLinecap="round" />
          <Path d="M 106 34 Q 112 37 115 41 M 105 35 Q 110 40 111 45" fill="none" stroke="#FDE68A" strokeOpacity={0.8} strokeWidth={1} strokeLinecap="round" />
          <Circle cx={96} cy={29.5} r={2.8} fill="#082F49" />
          <Circle cx={96.8} cy={28.7} r={1.05} fill="#ECFEFF" />
        </Svg>
      );

    case 'neon_tetra':
      return (
        <Svg width={sizeWidth} height={sizeHeight} viewBox="0 0 60 28">
          <Defs>
            <RadialGradient id={`tetraAura-${idSuffix}`} cx="56%" cy="50%" rx="44%" ry="46%">
              <Stop offset="0%" stopColor="#38BDF8" stopOpacity={0.42} />
              <Stop offset="100%" stopColor="#0284C7" stopOpacity={0} />
            </RadialGradient>
            <LinearGradient id={`tetraStripe-${idSuffix}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#0EA5E9" stopOpacity={0.95} />
              <Stop offset="60%" stopColor="#22D3EE" stopOpacity={1} />
              <Stop offset="100%" stopColor="#A5F3FC" stopOpacity={1} />
            </LinearGradient>
            <LinearGradient id={`tetraTailRed-${idSuffix}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#FB7185" stopOpacity={0.92} />
              <Stop offset="100%" stopColor="#0C4A6E" stopOpacity={0.2} />
            </LinearGradient>
          </Defs>

          <Ellipse cx={34} cy={14} rx={24} ry={12} fill={`url(#tetraAura-${idSuffix})`} />
          <Circle cx={6} cy={13.5} r={1.2} fill="#67E8F9" fillOpacity={0.72} />
          <Circle cx={2.5} cy={16} r={0.85} fill="#A5F3FC" fillOpacity={0.5} />
          <Path d="M 19 14 L 11 7 C 13 11, 13.5 13, 13 14 C 13.5 15, 13 17, 11 21 Z" fill="#7DD3FC" fillOpacity={0.5} stroke="#BAE6FD" strokeOpacity={0.5} strokeWidth={0.6} />
          <Path d="M 31 9 L 36 4 L 40 9 Z" fill="#A5F3FC" fillOpacity={0.48} />
          <Path d="M 27 18 L 32 23 L 36 18 Z" fill="#7DD3FC" fillOpacity={0.38} />
          <Path d="M 18 14 C 24 8, 42 7, 53 14 C 42 21, 24 20, 18 14 Z" fill="#0C4A6E" fillOpacity={0.92} stroke="#7DD3FC" strokeOpacity={0.55} strokeWidth={0.7} />
          <Path d="M 19 14 C 23 18, 31 19, 36 17 L 35 14 Z" fill={`url(#tetraTailRed-${idSuffix})`} />
          <Path d="M 23 12.6 Q 37 10.6 50.5 13.2" fill="none" stroke={`url(#tetraStripe-${idSuffix})`} strokeWidth={2.7} strokeLinecap="round" />
          <Path d="M 26 12.3 Q 38 10.9 49 12.9" fill="none" stroke="#ECFEFF" strokeWidth={0.9} strokeLinecap="round" />
          <Circle cx={47.5} cy={13.4} r={1.85} fill="#082F49" />
          <Circle cx={48.1} cy={12.9} r={0.75} fill="#E0F2FE" />
        </Svg>
      );

    case 'glass_catfish':
      return (
        <Svg width={sizeWidth} height={sizeHeight} viewBox="0 0 100 44">
          <Defs>
            <RadialGradient id={`catAura-${idSuffix}`} cx="50%" cy="50%" rx="48%" ry="46%">
              <Stop offset="0%" stopColor="#67E8F9" stopOpacity={0.32} />
              <Stop offset="100%" stopColor="#0891B2" stopOpacity={0} />
            </RadialGradient>
            <LinearGradient id={`catGlass-${idSuffix}`} x1="0" y1="0" x2="1" y2="0.4">
              <Stop offset="0%" stopColor="#A5F3FC" stopOpacity={0.08} />
              <Stop offset="55%" stopColor="#CFFAFE" stopOpacity={0.28} />
              <Stop offset="100%" stopColor="#ECFEFF" stopOpacity={0.5} />
            </LinearGradient>
          </Defs>

          <Ellipse cx={52} cy={22} rx={45} ry={18} fill={`url(#catAura-${idSuffix})`} />
          <Path d="M 14 23 C 24 31, 48 33, 66 28 C 68 25, 68 23, 66 22 Z" fill="#67E8F9" fillOpacity={0.2} stroke="#A5F3FC" strokeOpacity={0.42} strokeWidth={0.65} />
          <Path d="M 15 21 L 5 11 C 9 17, 10 20, 9 21 C 10 22, 9 25, 5 31 Z" fill="#A5F3FC" fillOpacity={0.28} stroke="#CFFAFE" strokeOpacity={0.62} strokeWidth={0.7} />
          <Path d="M 13 21 C 28 14, 58 11, 78 16 C 84 17.5, 86 20, 86 21.5 C 86 23, 83 25, 76 26 C 58 29, 28 27, 13 21 Z" fill={`url(#catGlass-${idSuffix})`} stroke="#A5F3FC" strokeOpacity={0.72} strokeWidth={0.95} />
          <Path d="M 16 21 L 72 20.2" stroke="#ECFEFF" strokeOpacity={0.92} strokeWidth={1.35} strokeLinecap="round" />
          {[28, 34, 40, 46, 52, 58, 64].map((x) => (
            <Path key={x} d={`M ${x} 20.6 Q ${x - 2} 24.5 ${x - 4} 26.8`} fill="none" stroke="#67E8F9" strokeOpacity={0.68} strokeWidth={0.85} strokeLinecap="round" />
          ))}
          <Ellipse cx={74} cy={20.5} rx={5.2} ry={3.8} fill="#ECFEFF" fillOpacity={0.44} />
          <Path d="M 85 20.8 Q 92 17 98 14 M 85 22 Q 92 27 98 31" fill="none" stroke="#A5F3FC" strokeOpacity={0.86} strokeWidth={0.9} strokeLinecap="round" />
          <Circle cx={79.5} cy={19.6} r={1.8} fill="#082F49" />
          <Circle cx={80} cy={19.1} r={0.7} fill="#FFFFFF" />
        </Svg>
      );

    case 'moon_jellyfish':
      return (
        <Svg width={sizeWidth} height={sizeHeight} viewBox="0 0 80 110">
          <Defs>
            <RadialGradient id={`jellyAura-${idSuffix}`} cx="50%" cy="32%" rx="48%" ry="46%">
              <Stop offset="0%" stopColor="#A78BFA" stopOpacity={0.36} />
              <Stop offset="55%" stopColor="#22D3EE" stopOpacity={0.18} />
              <Stop offset="100%" stopColor="#0891B2" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id={`jellyBell-${idSuffix}`} cx="50%" cy="30%" rx="50%" ry="58%">
              <Stop offset="0%" stopColor="#ECFEFF" stopOpacity={0.78} />
              <Stop offset="48%" stopColor="#67E8F9" stopOpacity={0.46} />
              <Stop offset="88%" stopColor="#818CF8" stopOpacity={0.34} />
              <Stop offset="100%" stopColor="#C4B5FD" stopOpacity={0.62} />
            </RadialGradient>
            <LinearGradient id={`jellyTent-${idSuffix}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#67E8F9" stopOpacity={0.82} />
              <Stop offset="55%" stopColor="#A78BFA" stopOpacity={0.5} />
              <Stop offset="100%" stopColor="#22D3EE" stopOpacity={0} />
            </LinearGradient>
          </Defs>

          <Ellipse cx={40} cy={38} rx={38} ry={34} fill={`url(#jellyAura-${idSuffix})`} />
          <Path d="M 21 48 C 16 64, 24 76, 17 98" fill="none" stroke={`url(#jellyTent-${idSuffix})`} strokeWidth={1.3} strokeLinecap="round" />
          <Path d="M 29 50 C 33 66, 23 80, 28 104" fill="none" stroke={`url(#jellyTent-${idSuffix})`} strokeWidth={1.1} strokeLinecap="round" />
          <Path d="M 40 50 C 36 68, 45 84, 39 106" fill="none" stroke={`url(#jellyTent-${idSuffix})`} strokeWidth={1.4} strokeLinecap="round" />
          <Path d="M 51 50 C 46 66, 56 82, 50 103" fill="none" stroke={`url(#jellyTent-${idSuffix})`} strokeWidth={1.1} strokeLinecap="round" />
          <Path d="M 59 48 C 65 64, 56 76, 62 96" fill="none" stroke={`url(#jellyTent-${idSuffix})`} strokeWidth={1.3} strokeLinecap="round" />
          <Path d="M 35 48 C 31 58, 38 66, 33 78 C 38 74, 39 62, 39 48 Z" fill="#A5F3FC" fillOpacity={0.28} />
          <Path d="M 45 48 C 49 58, 42 66, 47 78 C 42 74, 41 62, 41 48 Z" fill="#C4B5FD" fillOpacity={0.28} />
          <Path d="M 14 44 C 14 19, 25 10, 40 10 C 55 10, 66 19, 66 44 C 58 49, 50 47, 40 49 C 30 47, 22 49, 14 44 Z" fill={`url(#jellyBell-${idSuffix})`} stroke="#CFFAFE" strokeOpacity={0.85} strokeWidth={1.25} />
          <Ellipse cx={34} cy={31} rx={5} ry={3.4} fill="none" stroke="#E0F2FE" strokeOpacity={0.78} strokeWidth={1.3} />
          <Ellipse cx={46} cy={31} rx={5} ry={3.4} fill="none" stroke="#E0F2FE" strokeOpacity={0.78} strokeWidth={1.3} />
          <Ellipse cx={40} cy={27} rx={4.5} ry={3} fill="none" stroke="#DDD6FE" strokeOpacity={0.72} strokeWidth={1.1} />
          <Path d="M 24 22 Q 40 13 56 22" fill="none" stroke="#FFFFFF" strokeOpacity={0.72} strokeWidth={1.6} strokeLinecap="round" />
        </Svg>
      );

    case 'golden_koi':
      return (
        <Svg width={sizeWidth} height={sizeHeight} viewBox="0 0 132 70">
          <Defs>
            <RadialGradient id={`goldAura-${idSuffix}`} cx="52%" cy="50%" rx="48%" ry="46%">
              <Stop offset="0%" stopColor="#FDE68A" stopOpacity={0.42} />
              <Stop offset="55%" stopColor="#F59E0B" stopOpacity={0.18} />
              <Stop offset="100%" stopColor="#D97706" stopOpacity={0} />
            </RadialGradient>
            <LinearGradient id={`goldBody-${idSuffix}`} x1="0" y1="0" x2="1" y2="0.25">
              <Stop offset="0%" stopColor="#F59E0B" stopOpacity={0.94} />
              <Stop offset="36%" stopColor="#FCD34D" stopOpacity={0.96} />
              <Stop offset="76%" stopColor="#FEF3C7" stopOpacity={0.98} />
              <Stop offset="100%" stopColor="#FFFBEB" stopOpacity={1} />
            </LinearGradient>
            <LinearGradient id={`goldFin-${idSuffix}`} x1="0" y1="0" x2="1" y2="0.9">
              <Stop offset="0%" stopColor="#FEF3C7" stopOpacity={0.22} />
              <Stop offset="55%" stopColor="#FDE68A" stopOpacity={0.68} />
              <Stop offset="100%" stopColor="#F59E0B" stopOpacity={0.55} />
            </LinearGradient>
          </Defs>

          <Ellipse cx={68} cy={35} rx={62} ry={31} fill={`url(#goldAura-${idSuffix})`} />
          <Path d="M 38 35 C 23 19, 9 7, 4 15 C 12 27, 17 31, 11 35 C 17 39, 12 43, 4 55 C 9 63, 23 51, 38 35 Z" fill={`url(#goldFin-${idSuffix})`} stroke="#FEF3C7" strokeOpacity={0.65} strokeWidth={0.9} />
          <Path d="M 34 33 L 12 18 M 34 35 L 13 35 M 34 37 L 12 52" stroke="#FFFBEB" strokeOpacity={0.6} strokeWidth={0.75} />
          <Path d="M 52 25 C 60 10, 82 10, 89 23 C 77 24, 62 24, 52 25 Z" fill={`url(#goldFin-${idSuffix})`} />
          <Path d="M 84 40 C 74 54, 56 61, 48 56 C 58 47, 68 41, 78 38 Z" fill={`url(#goldFin-${idSuffix})`} stroke="#FDE68A" strokeOpacity={0.55} strokeWidth={0.8} />
          <Path d="M 81 28 C 75 18, 62 14, 57 19 C 64 24, 72 26, 79 29 Z" fill={`url(#goldFin-${idSuffix})`} fillOpacity={0.65} />
          <Path d="M 35 35 C 47 21, 76 17, 102 25 C 113 28, 120 32.5, 120 35 C 120 37.5, 113 42, 102 45 C 76 53, 47 49, 35 35 Z" fill={`url(#goldBody-${idSuffix})`} stroke="#FFFBEB" strokeOpacity={0.82} strokeWidth={1} />
          <Path d="M 52 27 C 61 21, 74 22, 76 30 C 69 35, 57 34, 52 27 Z" fill="#EA580C" fillOpacity={0.62} />
          <Path d="M 84 22 C 95 21, 107 26, 106 31 C 98 35, 86 32, 84 22 Z" fill="#D97706" fillOpacity={0.78} />
          <Ellipse cx={69} cy={38} rx={7} ry={3.4} fill="#F59E0B" fillOpacity={0.74} />
          <Path d="M 50 42 Q 78 47 106 39" fill="none" stroke="#FFFBEB" strokeOpacity={0.75} strokeWidth={1.8} strokeLinecap="round" />
          <Path d="M 118 37 Q 124 41 128 45 M 116 38 Q 122 44 123 49" fill="none" stroke="#FEF3C7" strokeOpacity={0.9} strokeWidth={1.1} strokeLinecap="round" />
          <Circle cx={106.5} cy={32} r={3} fill="#451A03" />
          <Circle cx={107.4} cy={31.1} r={1.15} fill="#FFFBEB" />
        </Svg>
      );

    case 'coral_betta':
      return (
        <Svg width={sizeWidth} height={sizeHeight} viewBox="0 0 100 66">
          <Defs>
            <RadialGradient id={`bettaAura-${idSuffix}`} cx="48%" cy="50%" rx="48%" ry="46%">
              <Stop offset="0%" stopColor="#FB7185" stopOpacity={0.34} />
              <Stop offset="55%" stopColor="#F97316" stopOpacity={0.14} />
              <Stop offset="100%" stopColor="#F43F5E" stopOpacity={0} />
            </RadialGradient>
            <LinearGradient id={`bettaBody-${idSuffix}`} x1="0" y1="0" x2="1" y2="0.2">
              <Stop offset="0%" stopColor="#BE123C" stopOpacity={0.95} />
              <Stop offset="48%" stopColor="#FB7185" stopOpacity={0.96} />
              <Stop offset="100%" stopColor="#FFE4E6" stopOpacity={0.98} />
            </LinearGradient>
            <LinearGradient id={`bettaVeil-${idSuffix}`} x1="1" y1="0.4" x2="0" y2="0.6">
              <Stop offset="0%" stopColor="#FDA4AF" stopOpacity={0.72} />
              <Stop offset="55%" stopColor="#FB923C" stopOpacity={0.56} />
              <Stop offset="100%" stopColor="#FDE68A" stopOpacity={0.22} />
            </LinearGradient>
          </Defs>

          <Ellipse cx={48} cy={33} rx={46} ry={29} fill={`url(#bettaAura-${idSuffix})`} />
          {/* Sweeping halfmoon veil tail */}
          <Path
            d="M 48 33 C 34 10, 14 4, 6 16 C 12 24, 6 30, 4 33 C 6 37, 12 43, 6 51 C 14 63, 34 57, 48 33 Z"
            fill={`url(#bettaVeil-${idSuffix})`}
            stroke="#FECDD3"
            strokeOpacity={0.62}
            strokeWidth={0.9}
          />
          <Path d="M 44 30 L 14 15 M 42 32 L 10 27 M 42 34 L 10 39 M 44 36 L 14 51" stroke="#FFF1F2" strokeOpacity={0.5} strokeWidth={0.75} />
          {/* Lacy dorsal and anal sails */}
          <Path d="M 46 25 C 44 10, 58 6, 70 18 C 66 22, 58 24, 46 25 Z" fill={`url(#bettaVeil-${idSuffix})`} stroke="#FDBA74" strokeOpacity={0.5} strokeWidth={0.75} />
          <Path d="M 46 41 C 42 56, 56 62, 68 48 C 64 44, 56 42, 46 41 Z" fill={`url(#bettaVeil-${idSuffix})`} stroke="#FDA4AF" strokeOpacity={0.5} strokeWidth={0.75} />
          {/* Sleek betta body */}
          <Path
            d="M 42 33 C 50 22, 68 20, 84 26 C 90 29, 93 31.5, 93 33 C 93 34.5, 90 37, 84 40 C 68 46, 50 44, 42 33 Z"
            fill={`url(#bettaBody-${idSuffix})`}
            stroke="#FFE4E6"
            strokeOpacity={0.72}
            strokeWidth={0.95}
          />
          {/* Iridescent cyan-pearl scale glint */}
          <Path d="M 52 29 Q 68 25 82 30" fill="none" stroke="#CFFAFE" strokeOpacity={0.58} strokeWidth={1.3} strokeLinecap="round" />
          <Path d="M 70 36 C 64 44, 56 48, 52 46 C 58 41, 63 38, 67 35 Z" fill="#FDBA74" fillOpacity={0.62} />
          <Circle cx={84.5} cy={31.2} r={2.5} fill="#4C0519" />
          <Circle cx={85.2} cy={30.5} r={0.95} fill="#FFF1F2" />
        </Svg>
      );

    case 'celestial_angelfish':
      return (
        <Svg width={sizeWidth} height={sizeHeight} viewBox="0 0 84 98">
          <Defs>
            <RadialGradient id={`angelAura-${idSuffix}`} cx="50%" cy="50%" rx="48%" ry="46%">
              <Stop offset="0%" stopColor="#818CF8" stopOpacity={0.36} />
              <Stop offset="60%" stopColor="#38BDF8" stopOpacity={0.14} />
              <Stop offset="100%" stopColor="#0EA5E9" stopOpacity={0} />
            </RadialGradient>
            <LinearGradient id={`angelBody-${idSuffix}`} x1="0" y1="0" x2="1" y2="0.4">
              <Stop offset="0%" stopColor="#312E81" stopOpacity={0.94} />
              <Stop offset="52%" stopColor="#60A5FA" stopOpacity={0.95} />
              <Stop offset="100%" stopColor="#E0F2FE" stopOpacity={0.98} />
            </LinearGradient>
            <LinearGradient id={`angelFin-${idSuffix}`} x1="0.2" y1="0" x2="0.8" y2="1">
              <Stop offset="0%" stopColor="#C4B5FD" stopOpacity={0.78} />
              <Stop offset="55%" stopColor="#38BDF8" stopOpacity={0.5} />
              <Stop offset="100%" stopColor="#E0F2FE" stopOpacity={0.2} />
            </LinearGradient>
          </Defs>

          <Ellipse cx={44} cy={49} rx={38} ry={44} fill={`url(#angelAura-${idSuffix})`} />
          {/* Tall celestial ribbon dorsal & ventral fins */}
          <Path d="M 38 28 C 30 14, 18 6, 12 4 C 24 14, 40 24, 54 32 Z" fill={`url(#angelFin-${idSuffix})`} stroke="#E0E7FF" strokeOpacity={0.62} strokeWidth={0.85} />
          <Path d="M 38 70 C 30 84, 18 92, 12 94 C 24 84, 40 74, 54 66 Z" fill={`url(#angelFin-${idSuffix})`} stroke="#E0E7FF" strokeOpacity={0.62} strokeWidth={0.85} />
          {/* Delicate forked tail */}
          <Path d="M 24 49 L 10 38 C 14 44, 16 47, 14 49 C 16 51, 14 54, 10 60 Z" fill={`url(#angelFin-${idSuffix})`} stroke="#BAE6FD" strokeOpacity={0.55} strokeWidth={0.75} />
          {/* Diamond angelfish body */}
          <Path
            d="M 22 49 C 34 32, 52 28, 72 49 C 52 70, 34 66, 22 49 Z"
            fill={`url(#angelBody-${idSuffix})`}
            stroke="#E0F2FE"
            strokeOpacity={0.78}
            strokeWidth={1.0}
          />
          {/* Luminous vertical celestial bands */}
          <Path d="M 38 35 Q 34 49 38 63" fill="none" stroke="#1E1B4B" strokeOpacity={0.52} strokeWidth={4.2} strokeLinecap="round" />
          <Path d="M 50 32 Q 46 49 50 66" fill="none" stroke="#1E1B4B" strokeOpacity={0.48} strokeWidth={4.5} strokeLinecap="round" />
          <Path d="M 60 39 Q 57 49 60 59" fill="none" stroke="#CFFAFE" strokeOpacity={0.7} strokeWidth={1.8} strokeLinecap="round" />
          {/* Stardust speckles */}
          <Circle cx={44} cy={43} r={1.3} fill="#FEF3C7" fillOpacity={0.88} />
          <Circle cx={33} cy={51} r={1.1} fill="#E0F2FE" fillOpacity={0.85} />
          <Circle cx={54} cy={54} r={1.2} fill="#FEF3C7" fillOpacity={0.82} />
          <Circle cx={63} cy={47.5} r={2.4} fill="#1E1B4B" />
          <Circle cx={63.7} cy={46.8} r={0.9} fill="#ECFEFF" />
        </Svg>
      );

    case 'sapphire_discus':
      return (
        <Svg width={sizeWidth} height={sizeHeight} viewBox="0 0 94 86">
          <Defs>
            <RadialGradient id={`discusAura-${idSuffix}`} cx="50%" cy="50%" rx="48%" ry="46%">
              <Stop offset="0%" stopColor="#3B82F6" stopOpacity={0.36} />
              <Stop offset="62%" stopColor="#22D3EE" stopOpacity={0.14} />
              <Stop offset="100%" stopColor="#1D4ED8" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id={`discusBody-${idSuffix}`} cx="62%" cy="44%" rx="54%" ry="52%">
              <Stop offset="0%" stopColor="#38BDF8" stopOpacity={0.98} />
              <Stop offset="55%" stopColor="#2563EB" stopOpacity={0.96} />
              <Stop offset="100%" stopColor="#1E3A8A" stopOpacity={0.95} />
            </RadialGradient>
          </Defs>

          <Ellipse cx={48} cy={43} rx={44} ry={39} fill={`url(#discusAura-${idSuffix})`} />
          {/* Clear fan tail */}
          <Path d="M 21 43 L 6 30 C 10 38, 10 48, 6 56 Z" fill="#60A5FA" fillOpacity={0.38} stroke="#BAE6FD" strokeOpacity={0.62} strokeWidth={0.8} />
          {/* Warm amber dorsal/anal rim fins */}
          <Path d="M 26 26 C 36 10, 62 10, 74 28 C 60 18, 40 19, 26 26 Z" fill="#F59E0B" fillOpacity={0.58} stroke="#FDE68A" strokeOpacity={0.62} strokeWidth={0.8} />
          <Path d="M 26 60 C 36 76, 62 76, 74 58 C 60 68, 40 67, 26 60 Z" fill="#F59E0B" fillOpacity={0.52} stroke="#FDE68A" strokeOpacity={0.56} strokeWidth={0.8} />
          {/* Serene disc body */}
          <Path
            d="M 19 43 C 19 18, 44 13, 66 24 C 76 29, 82 36, 82 43 C 82 50, 76 57, 66 62 C 44 73, 19 68, 19 43 Z"
            fill={`url(#discusBody-${idSuffix})`}
            stroke="#93C5FD"
            strokeOpacity={0.82}
            strokeWidth={1.1}
          />
          {/* Electric-cyan flowing wave striations */}
          <Path d="M 26 30 Q 44 24 66 31" fill="none" stroke="#67E8F9" strokeOpacity={0.78} strokeWidth={1.6} strokeLinecap="round" />
          <Path d="M 23 39 Q 44 33 70 40" fill="none" stroke="#A5F3FC" strokeOpacity={0.82} strokeWidth={1.8} strokeLinecap="round" />
          <Path d="M 23 49 Q 44 43 70 50" fill="none" stroke="#67E8F9" strokeOpacity={0.78} strokeWidth={1.6} strokeLinecap="round" />
          <Path d="M 28 58 Q 45 53 64 59" fill="none" stroke="#38BDF8" strokeOpacity={0.72} strokeWidth={1.4} strokeLinecap="round" />
          {/* Ruby-gold discus eye */}
          <Circle cx={71.5} cy={38.5} r={3.6} fill="#F97316" fillOpacity={0.9} />
          <Circle cx={71.5} cy={38.5} r={2.1} fill="#0F172A" />
          <Circle cx={72.2} cy={37.8} r={0.85} fill="#ECFEFF" />
        </Svg>
      );

    case 'lantern_seahorse':
      return (
        <Svg width={sizeWidth} height={sizeHeight} viewBox="0 0 56 98">
          <Defs>
            <RadialGradient id={`seahorseAura-${idSuffix}`} cx="50%" cy="46%" rx="48%" ry="48%">
              <Stop offset="0%" stopColor="#FCD34D" stopOpacity={0.42} />
              <Stop offset="55%" stopColor="#22D3EE" stopOpacity={0.18} />
              <Stop offset="100%" stopColor="#0891B2" stopOpacity={0} />
            </RadialGradient>
            <LinearGradient id={`seahorseBody-${idSuffix}`} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#FDE68A" stopOpacity={0.96} />
              <Stop offset="48%" stopColor="#2DD4BF" stopOpacity={0.95} />
              <Stop offset="100%" stopColor="#0E7490" stopOpacity={0.94} />
            </LinearGradient>
          </Defs>

          <Ellipse cx={28} cy={48} rx={25} ry={44} fill={`url(#seahorseAura-${idSuffix})`} />
          {/* Delicate rear dorsal fin fan */}
          <Path d="M 18 42 C 6 40, 5 54, 17 56 Z" fill="#A5F3FC" fillOpacity={0.56} stroke="#ECFEFF" strokeOpacity={0.62} strokeWidth={0.75} />
          {/* Upright body, snout, crown & coiled tail */}
          <Path
            d="M 28 11 L 31 15 C 36 16, 40 20, 41 25 L 49 27 C 50 28, 49 30, 47 30 L 39 30 C 37 32, 34 33, 32 35 C 39 42, 40 56, 30 66 C 24 72, 23 80, 28 84 C 33 87, 37 82, 34 78 C 32 76, 29 77, 30 80 C 26 83, 21 80, 21 75 C 21 67, 26 60, 21 53 C 16 45, 18 35, 24 30 C 22 26, 20 20, 24 15 Z"
            fill={`url(#seahorseBody-${idSuffix})`}
            stroke="#FEF3C7"
            strokeOpacity={0.78}
            strokeWidth={0.95}
          />
          {/* Warm glowing lantern belly core */}
          <Ellipse cx={30} cy={49} rx={6.2} ry={9.5} fill="#FEF08A" fillOpacity={0.65} />
          <Ellipse cx={31} cy={49} rx={3.2} ry={5.4} fill="#FFFBEB" fillOpacity={0.85} />
          {/* Delicate ridge segments */}
          <Path d="M 21 40 Q 29 38 35 41 M 21 57 Q 28 56 33 58 M 22 65 Q 27 64 30 66" fill="none" stroke="#CFFAFE" strokeOpacity={0.65} strokeWidth={0.9} strokeLinecap="round" />
          <Circle cx={33.5} cy={23.5} r={2.2} fill="#082F49" />
          <Circle cx={34.2} cy={22.8} r={0.85} fill="#FEF3C7" />
        </Svg>
      );

    case 'emerald_manta':
      return (
        <Svg width={sizeWidth} height={sizeHeight} viewBox="0 0 140 76">
          <Defs>
            <RadialGradient id={`mantaAura-${idSuffix}`} cx="54%" cy="50%" rx="46%" ry="46%">
              <Stop offset="0%" stopColor="#34D399" stopOpacity={0.34} />
              <Stop offset="58%" stopColor="#0D9488" stopOpacity={0.14} />
              <Stop offset="100%" stopColor="#065F46" stopOpacity={0} />
            </RadialGradient>
            <LinearGradient id={`mantaWing-${idSuffix}`} x1="0" y1="0" x2="1" y2="0.6">
              <Stop offset="0%" stopColor="#065F46" stopOpacity={0.94} />
              <Stop offset="48%" stopColor="#10B981" stopOpacity={0.92} />
              <Stop offset="100%" stopColor="#99F6E4" stopOpacity={0.96} />
            </LinearGradient>
          </Defs>

          <Ellipse cx={74} cy={38} rx={62} ry={32} fill={`url(#mantaAura-${idSuffix})`} />
          {/* Slender whip tail */}
          <Path d="M 42 40 Q 22 44 6 48" fill="none" stroke="#6EE7B7" strokeOpacity={0.78} strokeWidth={2} strokeLinecap="round" />
          {/* Far soaring pectoral wing */}
          <Path d="M 52 34 C 66 16, 86 6, 98 10 C 92 22, 92 28, 102 33 Z" fill="#0F766E" fillOpacity={0.78} stroke="#5EEAD4" strokeOpacity={0.55} strokeWidth={0.85} />
          {/* Main gliding diamond wing & torso */}
          <Path
            d="M 40 39 C 56 26, 82 22, 114 31 L 128 29 C 122 34, 120 38, 126 42 L 114 44 C 86 49, 64 58, 46 66 C 50 56, 48 46, 40 39 Z"
            fill={`url(#mantaWing-${idSuffix})`}
            stroke="#CCFBF1"
            strokeOpacity={0.78}
            strokeWidth={1.0}
          />
          {/* Sweeping near wing edge highlight */}
          <Path d="M 52 61 Q 78 48 112 40" fill="none" stroke="#A7F3D0" strokeOpacity={0.78} strokeWidth={1.6} strokeLinecap="round" />
          {/* Bioluminescent dorsal speckles */}
          <Circle cx={76} cy={33} r={1.8} fill="#ECFEFF" fillOpacity={0.82} />
          <Circle cx={84} cy={36} r={1.4} fill="#CCFBF1" fillOpacity={0.78} />
          <Circle cx={94} cy={32} r={1.3} fill="#A7F3D0" fillOpacity={0.78} />
          <Circle cx={68} cy={38} r={1.5} fill="#CCFBF1" fillOpacity={0.7} />
          {/* Gentle gill arcs */}
          <Path d="M 96 42 Q 98 44 96 46 M 101 41 Q 103 43 101 45" fill="none" stroke="#064E3B" strokeOpacity={0.52} strokeWidth={1} strokeLinecap="round" />
          <Circle cx={113} cy={34.5} r={2.3} fill="#022C22" />
          <Circle cx={113.7} cy={33.8} r={0.9} fill="#ECFDF5" />
        </Svg>
      );
  }
}

function DepthShadowHalo({ width, height }: { width: number; height: number }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: width * 0.08,
        right: width * 0.08,
        bottom: -Math.round(height * 0.14),
        height: Math.max(10, Math.round(height * 0.28)),
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 100 24" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id="fishShadow" cx="50%" cy="50%" rx="48%" ry="46%">
            <Stop offset="0%" stopColor="#020617" stopOpacity={0.42} />
            <Stop offset="100%" stopColor="#020617" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={50} cy={12} rx={48} ry={10} fill="url(#fishShadow)" />
      </Svg>
    </View>
  );
}

function CausticTopRim({ width, height }: { width: number; height: number }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: width * 0.14,
        right: width * 0.14,
        top: 1,
        height: Math.max(8, Math.round(height * 0.22)),
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 100 18" preserveAspectRatio="none">
        <Path
          d="M 10 12 Q 50 1 90 11"
          fill="none"
          stroke="#ECFEFF"
          strokeOpacity={0.42}
          strokeWidth={1.6}
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
}

function SwimmingCreature({
  spec,
  index,
  width,
  height,
  aquariumState,
  isPouring,
  currentDirection,
  rippleEvent,
  reducedMotion,
}: {
  spec: AquariumCreatureSpec;
  index: number;
  width: number;
  height: number;
  aquariumState: AquariumState;
  isPouring: boolean;
  currentDirection: -1 | 0 | 1;
  rippleEvent: WaterRippleEvent | null;
  reducedMotion: boolean;
}) {
  const isJelly = spec.species === 'moon_jellyfish';
  const baseSize = SPECIES_SIZE[spec.species];
  const drawWidth = Math.round(baseSize.width * spec.scale);
  const drawHeight = Math.round(baseSize.height * spec.scale);

  const seedA = hashSeed(spec.id);

  // Clamp lane center strictly inside global underwater swim bounds.
  const globalMinY = aquariumState.swimBounds.minYRatio * height + drawHeight * 0.5 + 8;
  const globalMaxY = Math.max(
    globalMinY + 28,
    aquariumState.swimBounds.maxYRatio * height - drawHeight * 0.5 - 6
  );

  const restCenterY = clamp(spec.laneYRatio * height, globalMinY, globalMaxY);

  const minX = 10;
  const maxX = Math.max(minX + 60, width - drawWidth - 10);
  const startGoingRight = index % 2 === 0;
  const initialX = clamp(minX + (maxX - minX) * (0.14 + seedA * 0.72), minX, maxX);

  const xSV = useSharedValue(initialX);
  const ySV = useSharedValue(restCenterY);
  const facingSV = useSharedValue(startGoingRight ? 1 : -1);
  const wavePhaseSV = useSharedValue(0);
  const dartXSV = useSharedValue(0);
  const dartYSV = useSharedValue(0);
  const tiltSV = useSharedValue(0);
  const pulseSV = useSharedValue(0);
  const opacitySV = useSharedValue(aquariumState.luminanceScale * spec.depthOpacity);

  // Smoothly update resting Y & depth-scaled opacity when hydration / lighting / motion changes
  useEffect(() => {
    const modeOpacity = aquariumState.isSleepMode
      ? 0.52
      : aquariumState.isShadowed
      ? 0.45
      : 1;
    const targetOpacity = modeOpacity * spec.depthOpacity;

    const pourTargetY = clamp(
      globalMinY + 18 + (index % 3) * 32,
      globalMinY,
      globalMaxY
    );
    const targetY = isPouring && !reducedMotion ? pourTargetY : restCenterY;

    if (reducedMotion) {
      cancelAnimation(opacitySV);
      cancelAnimation(ySV);
      opacitySV.value = targetOpacity;
      ySV.value = targetY;
      return;
    }

    opacitySV.value = withTiming(targetOpacity, { duration: 900 });
    ySV.value = withSpring(targetY, {
      damping: 18,
      stiffness: 42,
      mass: 1.2,
    });
  }, [
    aquariumState.isShadowed,
    aquariumState.isSleepMode,
    globalMaxY,
    globalMinY,
    index,
    isPouring,
    opacitySV,
    reducedMotion,
    restCenterY,
    spec.depthOpacity,
    ySV,
  ]);

  // Independent sinusoidal vertical drift + subtle fin/bell breathing pulse
  useEffect(() => {
    cancelAnimation(wavePhaseSV);
    cancelAnimation(pulseSV);
    if (reducedMotion) {
      wavePhaseSV.value = 0;
      pulseSV.value = 0;
      return;
    }

    const speed = Math.max(0.28, aquariumState.fishSpeedMultiplier * spec.baseSpeed);
    const wavePeriod = Math.round(spec.wavePeriodMs / speed);
    const pulseDuration = Math.round((isJelly ? 2200 : 680 + seedA * 220) / speed);

    wavePhaseSV.value = 0;
    wavePhaseSV.value = withRepeat(
      withTiming(1, { duration: wavePeriod, easing: Easing.linear }),
      -1,
      false
    );

    pulseSV.value = 0;
    pulseSV.value = withRepeat(
      withSequence(
        withTiming(1, { duration: pulseDuration, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: pulseDuration, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );

    return () => {
      cancelAnimation(wavePhaseSV);
      cancelAnimation(pulseSV);
    };
  }, [
    aquariumState.fishSpeedMultiplier,
    isJelly,
    pulseSV,
    reducedMotion,
    seedA,
    spec.baseSpeed,
    spec.wavePeriodMs,
    wavePhaseSV,
  ]);

  // Horizontal patrol / pour attraction / sloshing current steering
  useEffect(() => {
    cancelAnimation(xSV);
    cancelAnimation(facingSV);

    if (reducedMotion) {
      xSV.value = initialX;
      facingSV.value = startGoingRight ? 1 : -1;
      dartXSV.value = 0;
      dartYSV.value = 0;
      tiltSV.value = 0;
      return;
    }

    const speed = Math.max(0.26, aquariumState.fishSpeedMultiplier * spec.baseSpeed);
    const span = Math.max(60, maxX - minX);

    if (isPouring) {
      const sideOffset = (index % 2 === 0 ? -1 : 1) * (24 + (index % 3) * 24);
      const streamCenterX = clamp(
        width * 0.5 - drawWidth * 0.5 + sideOffset,
        minX,
        maxX
      );
      const faceToStream = streamCenterX >= xSV.value ? 1 : -1;
      if (!isJelly) {
        facingSV.value = withTiming(faceToStream, { duration: 180 });
      }
      xSV.value = withSpring(streamCenterX, {
        damping: 14,
        stiffness: 38,
        mass: 1.0,
      });
      return;
    }

    if (currentDirection !== 0) {
      const driftTarget =
        currentDirection > 0
          ? clamp(maxX - seedA * span * 0.34, minX, maxX)
          : clamp(minX + seedA * span * 0.34, minX, maxX);
      if (!isJelly) {
        facingSV.value = withTiming(currentDirection, { duration: 180 });
      }
      xSV.value = withSpring(driftTarget, {
        damping: 16,
        stiffness: 36,
        mass: 1.1,
      });
      return;
    }

    const legDuration = Math.round((isJelly ? 11500 : 7600 + seedA * 2400) / speed);
    const currentX = clamp(xSV.value, minX, maxX);
    const firstTarget = startGoingRight ? maxX : minX;
    const firstDistRatio = clamp(Math.abs(firstTarget - currentX) / span, 0.25, 1);
    const firstDuration = Math.max(900, Math.round(legDuration * firstDistRatio));

    if (startGoingRight) {
      if (!isJelly) {
        facingSV.value = withSequence(
          withTiming(1, { duration: Math.max(200, firstDuration) }),
          withRepeat(
            withSequence(
              withTiming(-1, { duration: 220 }),
              withTiming(-1, { duration: Math.max(300, legDuration - 220) }),
              withTiming(1, { duration: 220 }),
              withTiming(1, { duration: Math.max(300, legDuration - 220) })
            ),
            -1,
            false
          )
        );
      }
      xSV.value = withSequence(
        withTiming(maxX, { duration: firstDuration, easing: Easing.inOut(Easing.sin) }),
        withRepeat(
          withSequence(
            withTiming(minX, { duration: legDuration, easing: Easing.inOut(Easing.sin) }),
            withTiming(maxX, { duration: legDuration, easing: Easing.inOut(Easing.sin) })
          ),
          -1,
          false
        )
      );
    } else {
      if (!isJelly) {
        facingSV.value = withSequence(
          withTiming(-1, { duration: Math.max(200, firstDuration) }),
          withRepeat(
            withSequence(
              withTiming(1, { duration: 220 }),
              withTiming(1, { duration: Math.max(300, legDuration - 220) }),
              withTiming(-1, { duration: 220 }),
              withTiming(-1, { duration: Math.max(300, legDuration - 220) })
            ),
            -1,
            false
          )
        );
      }
      xSV.value = withSequence(
        withTiming(minX, { duration: firstDuration, easing: Easing.inOut(Easing.sin) }),
        withRepeat(
          withSequence(
            withTiming(maxX, { duration: legDuration, easing: Easing.inOut(Easing.sin) }),
            withTiming(minX, { duration: legDuration, easing: Easing.inOut(Easing.sin) })
          ),
          -1,
          false
        )
      );
    }

    return () => {
      cancelAnimation(xSV);
      cancelAnimation(facingSV);
    };
  }, [
    aquariumState.fishSpeedMultiplier,
    currentDirection,
    dartXSV,
    dartYSV,
    drawWidth,
    facingSV,
    index,
    initialX,
    isJelly,
    isPouring,
    maxX,
    minX,
    reducedMotion,
    seedA,
    spec.baseSpeed,
    startGoingRight,
    tiltSV,
    width,
    xSV,
  ]);

  // Tap ripple curious dart / deflection impulse away from tap point
  useEffect(() => {
    if (!rippleEvent || reducedMotion) return;
    const centerX = xSV.value + drawWidth * 0.5;
    const centerY = ySV.value;
    const dx = centerX - rippleEvent.x;
    const dy = centerY - rippleEvent.y;
    const dist = Math.hypot(dx, dy);
    const maxRadius = Math.max(width, height) * 0.55;
    if (dist > maxRadius) return;

    const strength = clamp(1 - dist / maxRadius, 0.25, 1);
    const safeDist = Math.max(12, dist);
    const impulseX = (dx / safeDist) * 42 * strength;
    const impulseY = (dy / safeDist) * 24 * strength;
    const yawDeg = clamp((impulseY / 24) * 14, -14, 14);

    dartXSV.value = withSequence(
      withTiming(impulseX, { duration: 240, easing: Easing.out(Easing.cubic) }),
      withSpring(0, { damping: 14, stiffness: 55 })
    );
    dartYSV.value = withSequence(
      withTiming(impulseY, { duration: 240, easing: Easing.out(Easing.cubic) }),
      withSpring(0, { damping: 14, stiffness: 55 })
    );
    tiltSV.value = withSequence(
      withTiming(yawDeg, { duration: 210, easing: Easing.out(Easing.quad) }),
      withSpring(0, { damping: 12, stiffness: 65 })
    );
  }, [dartXSV, dartYSV, drawHeight, drawWidth, height, reducedMotion, rippleEvent, tiltSV, width, xSV, ySV]);

  const activeWaveAmp = reducedMotion
    ? 0
    : aquariumState.isSleepMode
    ? spec.waveAmplitudePx * 0.45
    : spec.waveAmplitudePx;

  const containerStyle = useAnimatedStyle(() => {
    const p = pulseSV.value;
    const waveY = Math.sin(wavePhaseSV.value * Math.PI * 2 + spec.phaseOffsetRad) * activeWaveAmp;
    const clampedCenterY = Math.min(
      globalMaxY,
      Math.max(globalMinY, ySV.value + waveY + dartYSV.value)
    );

    if (isJelly) {
      return {
        opacity: opacitySV.value,
        transform: [
          { translateX: xSV.value + dartXSV.value },
          { translateY: clampedCenterY - drawHeight * 0.5 },
          { rotate: `${(p - 0.5) * 6 + tiltSV.value}deg` },
          { scaleX: 0.94 + p * 0.1 },
          { scaleY: 1.05 - p * 0.08 },
        ],
      };
    }

    const finWaveScaleX = 0.97 + p * 0.05;
    return {
      opacity: opacitySV.value,
      transform: [
        { translateX: xSV.value + dartXSV.value },
        { translateY: clampedCenterY - drawHeight * 0.5 },
        { scaleX: facingSV.value * finWaveScaleX },
        { rotate: `${(p - 0.5) * 2.5 + tiltSV.value}deg` },
      ],
    };
  });

  const showShadow = spec.depthLayer === 'midground' || spec.depthLayer === 'foreground';
  const showCausticRim = spec.depthLayer === 'foreground' && !aquariumState.isSleepMode;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: 0,
          top: 0,
          width: drawWidth,
          height: drawHeight,
        },
        containerStyle,
      ]}
    >
      {showShadow ? <DepthShadowHalo width={drawWidth} height={drawHeight} /> : null}
      <CreatureArtwork
        species={spec.species}
        sizeWidth={drawWidth}
        sizeHeight={drawHeight}
        idSuffix={spec.id}
      />
      {showCausticRim ? <CausticTopRim width={drawWidth} height={drawHeight} /> : null}
    </Animated.View>
  );
}

export function AquariumCreatures({
  width,
  height,
  aquariumState,
  isPouring,
  currentDirection,
  rippleEvent,
  reducedMotion = false,
}: AquariumCreaturesProps) {
  const safeWidth = Math.max(width, 320);
  const safeHeight = Math.max(height, 480);

  const sortedCreatures = useMemo(
    () =>
      [...aquariumState.creatures].sort(
        (a, b) => DEPTH_ORDER[a.depthLayer] - DEPTH_ORDER[b.depthLayer]
      ),
    [aquariumState.creatures]
  );

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {sortedCreatures.map((spec, idx) => (
        <SwimmingCreature
          key={spec.id}
          spec={spec}
          index={idx}
          width={safeWidth}
          height={safeHeight}
          aquariumState={aquariumState}
          isPouring={isPouring}
          currentDirection={currentDirection}
          rippleEvent={rippleEvent}
          reducedMotion={reducedMotion}
        />
      ))}
    </View>
  );
}
