import { useEffect } from 'react';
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

import type { AquariumCreatureSpec, AquariumSpecies, AquariumState } from '@/domain';
import type { WaterRippleEvent } from './WaterSurfaceCanvas';

export interface AquariumCreaturesProps {
  width: number;
  height: number;
  aquariumState: AquariumState;
  isPouring: boolean;
  currentDirection: -1 | 0 | 1;
  rippleEvent: WaterRippleEvent | null;
}

const SPECIES_SIZE: Record<AquariumSpecies, { width: number; height: number }> = {
  cyan_gold_koi: { width: 118, height: 64 },
  neon_tetra: { width: 58, height: 28 },
  glass_catfish: { width: 98, height: 42 },
  moon_jellyfish: { width: 78, height: 108 },
  golden_koi: { width: 132, height: 70 },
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

          {/* Ambient bioluminescent halo */}
          <Ellipse cx={62} cy={32} rx={56} ry={28} fill={`url(#koiAura-${idSuffix})`} />

          {/* Flowing caudal veil tail */}
          <Path
            d="M 33 32 C 20 20, 8 10, 4 16 C 12 25, 16 28, 12 32 C 16 36, 12 39, 4 48 C 8 54, 20 44, 33 32 Z"
            fill={`url(#koiFin-${idSuffix})`}
            stroke="#A5F3FC"
            strokeOpacity={0.5}
            strokeWidth={0.8}
          />
          <Path d="M 30 30 L 12 19 M 29 32 L 13 32 M 30 34 L 12 45" stroke="#CFFAFE" strokeOpacity={0.48} strokeWidth={0.7} />

          {/* Upper dorsal sail fin */}
          <Path
            d="M 46 24 C 54 10, 74 11, 80 22 C 70 23, 56 23, 46 24 Z"
            fill={`url(#koiFin-${idSuffix})`}
          />

          {/* Gossamer pectoral fins */}
          <Path
            d="M 76 37 C 68 48, 54 54, 48 50 C 55 43, 64 38, 71 35 Z"
            fill={`url(#koiFin-${idSuffix})`}
            stroke="#67E8F9"
            strokeOpacity={0.42}
            strokeWidth={0.7}
          />
          <Path
            d="M 74 26 C 68 18, 56 15, 52 19 C 58 23, 66 25, 72 27 Z"
            fill={`url(#koiFin-${idSuffix})`}
            fillOpacity={0.62}
          />

          {/* Graceful koi torso */}
          <Path
            d="M 31 32 C 42 20, 68 16, 92 23 C 102 26, 108 30, 108 32 C 108 34, 102 38, 92 41 C 68 48, 42 44, 31 32 Z"
            fill={`url(#koiBody-${idSuffix})`}
            stroke="#A5F3FC"
            strokeOpacity={0.65}
            strokeWidth={0.9}
          />

          {/* Luminous warm gold dorsal kohaku patches */}
          <Path
            d="M 46 25 C 53 20, 65 21, 66 28 C 61 32, 50 31, 46 25 Z"
            fill={`url(#koiGold-${idSuffix})`}
          />
          <Path
            d="M 74 21 C 84 20, 96 24, 96 29 C 89 33, 77 30, 74 21 Z"
            fill={`url(#koiGold-${idSuffix})`}
          />
          <Ellipse cx={61} cy={35} rx={6} ry={3} fill="#FBBF24" fillOpacity={0.78} />

          {/* Belly sheen highlight */}
          <Path
            d="M 45 38 Q 70 43 96 36"
            fill="none"
            stroke="#ECFEFF"
            strokeOpacity={0.55}
            strokeWidth={1.6}
            strokeLinecap="round"
          />

          {/* Delicate koi barbels (whiskers) */}
          <Path
            d="M 106 34 Q 112 37 115 41 M 105 35 Q 110 40 111 45"
            fill="none"
            stroke="#FDE68A"
            strokeOpacity={0.8}
            strokeWidth={1}
            strokeLinecap="round"
          />

          {/* Jewel eye */}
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

          {/* Soft glow aura + trailing shimmer dot particles */}
          <Ellipse cx={34} cy={14} rx={24} ry={12} fill={`url(#tetraAura-${idSuffix})`} />
          <Circle cx={6} cy={13.5} r={1.2} fill="#67E8F9" fillOpacity={0.72} />
          <Circle cx={2.5} cy={16} r={0.85} fill="#A5F3FC" fillOpacity={0.5} />

          {/* Forked translucent tail fin */}
          <Path
            d="M 19 14 L 11 7 C 13 11, 13.5 13, 13 14 C 13.5 15, 13 17, 11 21 Z"
            fill="#7DD3FC"
            fillOpacity={0.5}
            stroke="#BAE6FD"
            strokeOpacity={0.5}
            strokeWidth={0.6}
          />

          {/* Tiny dorsal & ventral fins */}
          <Path d="M 31 9 L 36 4 L 40 9 Z" fill="#A5F3FC" fillOpacity={0.48} />
          <Path d="M 27 18 L 32 23 L 36 18 Z" fill="#7DD3FC" fillOpacity={0.38} />

          {/* Sleek body */}
          <Path
            d="M 18 14 C 24 8, 42 7, 53 14 C 42 21, 24 20, 18 14 Z"
            fill="#0C4A6E"
            fillOpacity={0.92}
            stroke="#7DD3FC"
            strokeOpacity={0.55}
            strokeWidth={0.7}
          />

          {/* Subtle rose-cyan lower rear glow */}
          <Path d="M 19 14 C 23 18, 31 19, 36 17 L 35 14 Z" fill={`url(#tetraTailRed-${idSuffix})`} />

          {/* Iconic electric neon cyan lateral stripe */}
          <Path
            d="M 23 12.6 Q 37 10.6 50.5 13.2"
            fill="none"
            stroke={`url(#tetraStripe-${idSuffix})`}
            strokeWidth={2.7}
            strokeLinecap="round"
          />
          <Path
            d="M 26 12.3 Q 38 10.9 49 12.9"
            fill="none"
            stroke="#ECFEFF"
            strokeWidth={0.9}
            strokeLinecap="round"
          />

          {/* Eye */}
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

          {/* Flowing ribbon anal fin */}
          <Path
            d="M 14 23 C 24 31, 48 33, 66 28 C 68 25, 68 23, 66 22 Z"
            fill="#67E8F9"
            fillOpacity={0.2}
            stroke="#A5F3FC"
            strokeOpacity={0.42}
            strokeWidth={0.65}
          />

          {/* Forked crystalline tail */}
          <Path
            d="M 15 21 L 5 11 C 9 17, 10 20, 9 21 C 10 22, 9 25, 5 31 Z"
            fill="#A5F3FC"
            fillOpacity={0.28}
            stroke="#CFFAFE"
            strokeOpacity={0.62}
            strokeWidth={0.7}
          />

          {/* Translucent crystalline body */}
          <Path
            d="M 13 21 C 28 14, 58 11, 78 16 C 84 17.5, 86 20, 86 21.5 C 86 23, 83 25, 76 26 C 58 29, 28 27, 13 21 Z"
            fill={`url(#catGlass-${idSuffix})`}
            stroke="#A5F3FC"
            strokeOpacity={0.72}
            strokeWidth={0.95}
          />

          {/* Luminous inner cyan spine & rib cage */}
          <Path
            d="M 16 21 L 72 20.2"
            stroke="#ECFEFF"
            strokeOpacity={0.92}
            strokeWidth={1.35}
            strokeLinecap="round"
          />
          {[28, 34, 40, 46, 52, 58, 64].map((x) => (
            <Path
              key={x}
              d={`M ${x} 20.6 Q ${x - 2} 24.5 ${x - 4} 26.8`}
              fill="none"
              stroke="#67E8F9"
              strokeOpacity={0.68}
              strokeWidth={0.85}
              strokeLinecap="round"
            />
          ))}

          {/* Iridescent silvery head organ glow */}
          <Ellipse cx={74} cy={20.5} rx={5.2} ry={3.8} fill="#ECFEFF" fillOpacity={0.44} />

          {/* Sweeping catfish barbels (long delicate whiskers) */}
          <Path
            d="M 85 20.8 Q 92 17 98 14 M 85 22 Q 92 27 98 31"
            fill="none"
            stroke="#A5F3FC"
            strokeOpacity={0.86}
            strokeWidth={0.9}
            strokeLinecap="round"
          />

          {/* Eye */}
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

          {/* Radiant ambient halo */}
          <Ellipse cx={40} cy={38} rx={38} ry={34} fill={`url(#jellyAura-${idSuffix})`} />

          {/* Flowing glowing tentacles */}
          <Path d="M 21 48 C 16 64, 24 76, 17 98" fill="none" stroke={`url(#jellyTent-${idSuffix})`} strokeWidth={1.3} strokeLinecap="round" />
          <Path d="M 29 50 C 33 66, 23 80, 28 104" fill="none" stroke={`url(#jellyTent-${idSuffix})`} strokeWidth={1.1} strokeLinecap="round" />
          <Path d="M 40 50 C 36 68, 45 84, 39 106" fill="none" stroke={`url(#jellyTent-${idSuffix})`} strokeWidth={1.4} strokeLinecap="round" />
          <Path d="M 51 50 C 46 66, 56 82, 50 103" fill="none" stroke={`url(#jellyTent-${idSuffix})`} strokeWidth={1.1} strokeLinecap="round" />
          <Path d="M 59 48 C 65 64, 56 76, 62 96" fill="none" stroke={`url(#jellyTent-${idSuffix})`} strokeWidth={1.3} strokeLinecap="round" />

          {/* Frilled translucent oral arms */}
          <Path
            d="M 35 48 C 31 58, 38 66, 33 78 C 38 74, 39 62, 39 48 Z"
            fill="#A5F3FC"
            fillOpacity={0.28}
          />
          <Path
            d="M 45 48 C 49 58, 42 66, 47 78 C 42 74, 41 62, 41 48 Z"
            fill="#C4B5FD"
            fillOpacity={0.28}
          />

          {/* Translucent moon jellyfish dome/bell */}
          <Path
            d="M 14 44 C 14 19, 25 10, 40 10 C 55 10, 66 19, 66 44 C 58 49, 50 47, 40 49 C 30 47, 22 49, 14 44 Z"
            fill={`url(#jellyBell-${idSuffix})`}
            stroke="#CFFAFE"
            strokeOpacity={0.85}
            strokeWidth={1.25}
          />

          {/* Inner glowing clover ring motif */}
          <Ellipse cx={34} cy={31} rx={5} ry={3.4} fill="none" stroke="#E0F2FE" strokeOpacity={0.78} strokeWidth={1.3} />
          <Ellipse cx={46} cy={31} rx={5} ry={3.4} fill="none" stroke="#E0F2FE" strokeOpacity={0.78} strokeWidth={1.3} />
          <Ellipse cx={40} cy={27} rx={4.5} ry={3} fill="none" stroke="#DDD6FE" strokeOpacity={0.72} strokeWidth={1.1} />

          {/* Top dome specular rim */}
          <Path
            d="M 24 22 Q 40 13 56 22"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity={0.72}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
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

          {/* Radiant amber-gold aura */}
          <Ellipse cx={68} cy={35} rx={62} ry={31} fill={`url(#goldAura-${idSuffix})`} />

          {/* Sweeping royal butterfly veil tail */}
          <Path
            d="M 38 35 C 23 19, 9 7, 4 15 C 12 27, 17 31, 11 35 C 17 39, 12 43, 4 55 C 9 63, 23 51, 38 35 Z"
            fill={`url(#goldFin-${idSuffix})`}
            stroke="#FEF3C7"
            strokeOpacity={0.65}
            strokeWidth={0.9}
          />
          <Path d="M 34 33 L 12 18 M 34 35 L 13 35 M 34 37 L 12 52" stroke="#FFFBEB" strokeOpacity={0.6} strokeWidth={0.75} />

          {/* Dorsal & flowing golden pectoral fins */}
          <Path
            d="M 52 25 C 60 10, 82 10, 89 23 C 77 24, 62 24, 52 25 Z"
            fill={`url(#goldFin-${idSuffix})`}
          />
          <Path
            d="M 84 40 C 74 54, 56 61, 48 56 C 58 47, 68 41, 78 38 Z"
            fill={`url(#goldFin-${idSuffix})`}
            stroke="#FDE68A"
            strokeOpacity={0.55}
            strokeWidth={0.8}
          />
          <Path
            d="M 81 28 C 75 18, 62 14, 57 19 C 64 24, 72 26, 79 29 Z"
            fill={`url(#goldFin-${idSuffix})`}
            fillOpacity={0.65}
          />

          {/* Sculpted pearl-and-gold torso */}
          <Path
            d="M 35 35 C 47 21, 76 17, 102 25 C 113 28, 120 32.5, 120 35 C 120 37.5, 113 42, 102 45 C 76 53, 47 49, 35 35 Z"
            fill={`url(#goldBody-${idSuffix})`}
            stroke="#FFFBEB"
            strokeOpacity={0.82}
            strokeWidth={1}
          />

          {/* Molten amber dorsal markings */}
          <Path
            d="M 52 27 C 61 21, 74 22, 76 30 C 69 35, 57 34, 52 27 Z"
            fill="#EA580C"
            fillOpacity={0.62}
          />
          <Path
            d="M 84 22 C 95 21, 107 26, 106 31 C 98 35, 86 32, 84 22 Z"
            fill="#D97706"
            fillOpacity={0.78}
          />
          <Ellipse cx={69} cy={38} rx={7} ry={3.4} fill="#F59E0B" fillOpacity={0.74} />

          {/* Pearlescent lower belly highlight */}
          <Path
            d="M 50 42 Q 78 47 106 39"
            fill="none"
            stroke="#FFFBEB"
            strokeOpacity={0.75}
            strokeWidth={1.8}
            strokeLinecap="round"
          />

          {/* Flowing golden whiskers */}
          <Path
            d="M 118 37 Q 124 41 128 45 M 116 38 Q 122 44 123 49"
            fill="none"
            stroke="#FEF3C7"
            strokeOpacity={0.9}
            strokeWidth={1.1}
            strokeLinecap="round"
          />

          {/* Jewel eye */}
          <Circle cx={106.5} cy={32} r={3} fill="#451A03" />
          <Circle cx={107.4} cy={31.1} r={1.15} fill="#FFFBEB" />
        </Svg>
      );
  }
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
}: {
  spec: AquariumCreatureSpec;
  index: number;
  width: number;
  height: number;
  aquariumState: AquariumState;
  isPouring: boolean;
  currentDirection: -1 | 0 | 1;
  rippleEvent: WaterRippleEvent | null;
}) {
  const isJelly = spec.species === 'moon_jellyfish';
  const baseSize = SPECIES_SIZE[spec.species];
  const drawWidth = Math.round(baseSize.width * spec.scale);
  const drawHeight = Math.round(baseSize.height * spec.scale);

  const seedA = hashSeed(spec.id);
  const seedB = hashSeed(`${spec.id}-lane`);

  // Compute safe living-space bounds intersecting global swimBounds & species depthBand
  const globalMinY = aquariumState.swimBounds.minYRatio * height + drawHeight * 0.5 + 8;
  const globalMaxY = Math.max(
    globalMinY + 28,
    aquariumState.swimBounds.maxYRatio * height - drawHeight * 0.5 - 6
  );

  const bandTop = clamp(spec.depthBand[0] * height, globalMinY, globalMaxY);
  const bandBottom = clamp(spec.depthBand[1] * height, bandTop, globalMaxY);
  const depthAdjustedRatio = clamp(
    aquariumState.depthBias * 0.55 + seedB * 0.45,
    0,
    1
  );
  const restCenterY = bandTop + (bandBottom - bandTop) * depthAdjustedRatio;

  const minX = 10;
  const maxX = Math.max(minX + 60, width - drawWidth - 10);
  const startGoingRight = index % 2 === 0;
  const initialX = clamp(minX + (maxX - minX) * (0.15 + seedA * 0.7), minX, maxX);

  const xSV = useSharedValue(initialX);
  const ySV = useSharedValue(restCenterY);
  const facingSV = useSharedValue(startGoingRight ? 1 : -1);
  const bobSV = useSharedValue(0);
  const dartXSV = useSharedValue(0);
  const dartYSV = useSharedValue(0);
  const tiltSV = useSharedValue(0);
  const pulseSV = useSharedValue(0);
  const opacitySV = useSharedValue(aquariumState.luminanceScale);

  // Smoothly update resting Y & luminance opacity when hydration / shadow / sleep changes
  useEffect(() => {
    const targetOpacity = aquariumState.isSleepMode
      ? 0.52
      : aquariumState.isShadowed
      ? 0.45
      : 1;
    opacitySV.value = withTiming(targetOpacity, { duration: 900 });

    const pourTargetY = clamp(
      globalMinY + 18 + (index % 3) * 32,
      globalMinY,
      globalMaxY
    );
    const targetY = isPouring ? pourTargetY : restCenterY;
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
    restCenterY,
    ySV,
  ]);

  // Ambient vertical bobbing + subtle fin/bell breathing pulse (scaled by fishSpeedMultiplier)
  useEffect(() => {
    const speed = Math.max(0.28, aquariumState.fishSpeedMultiplier * spec.baseSpeed);
    const bobDuration = Math.round((isJelly ? 3400 : 2100 + seedB * 800) / speed);
    const pulseDuration = Math.round((isJelly ? 2200 : 680 + seedA * 220) / speed);
    const bobAmp = aquariumState.isSleepMode ? 4 : isJelly ? 16 : 9;

    cancelAnimation(bobSV);
    cancelAnimation(pulseSV);

    bobSV.value = -bobAmp;
    bobSV.value = withRepeat(
      withSequence(
        withTiming(bobAmp, { duration: bobDuration, easing: Easing.inOut(Easing.sin) }),
        withTiming(-bobAmp, { duration: bobDuration, easing: Easing.inOut(Easing.sin) })
      ),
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
      cancelAnimation(bobSV);
      cancelAnimation(pulseSV);
    };
  }, [
    aquariumState.fishSpeedMultiplier,
    aquariumState.isSleepMode,
    bobSV,
    isJelly,
    pulseSV,
    seedA,
    seedB,
    spec.baseSpeed,
  ]);

  // Horizontal patrol / pour attraction / sloshing current steering
  useEffect(() => {
    cancelAnimation(xSV);
    cancelAnimation(facingSV);

    const speed = Math.max(0.26, aquariumState.fishSpeedMultiplier * spec.baseSpeed);
    const span = Math.max(60, maxX - minX);

    if (isPouring) {
      // Swim playfully toward the center pour stream bubble column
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
      // Drift cleanly with the sloshing current and orient facing vector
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

    // Autonomous smooth back-and-forth swimming loop on UI thread
    const legDuration = Math.round((isJelly ? 11500 : 7600 + seedB * 2400) / speed);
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
    drawWidth,
    facingSV,
    index,
    isJelly,
    isPouring,
    maxX,
    minX,
    seedA,
    seedB,
    spec.baseSpeed,
    startGoingRight,
    width,
    xSV,
  ]);

  // Tap ripple curious dart / deflection impulse away from tap point
  useEffect(() => {
    if (!rippleEvent) return;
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
  }, [dartXSV, dartYSV, drawHeight, drawWidth, height, rippleEvent, tiltSV, width, xSV, ySV]);

  const containerStyle = useAnimatedStyle(() => {
    const p = pulseSV.value;
    if (isJelly) {
      return {
        opacity: opacitySV.value,
        transform: [
          { translateX: xSV.value + dartXSV.value },
          { translateY: ySV.value - drawHeight * 0.5 + bobSV.value + dartYSV.value },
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
        { translateY: ySV.value - drawHeight * 0.5 + bobSV.value + dartYSV.value },
        { scaleX: facingSV.value * finWaveScaleX },
        { rotate: `${(p - 0.5) * 2.5 + tiltSV.value}deg` },
      ],
    };
  });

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
      <CreatureArtwork
        species={spec.species}
        sizeWidth={drawWidth}
        sizeHeight={drawHeight}
        idSuffix={spec.id}
      />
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
}: AquariumCreaturesProps) {
  const safeWidth = Math.max(width, 320);
  const safeHeight = Math.max(height, 480);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {aquariumState.creatures.map((spec, idx) => (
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
        />
      ))}
    </View>
  );
}
