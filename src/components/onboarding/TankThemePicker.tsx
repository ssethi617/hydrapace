import { Check } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient as SvgLinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
} from 'react-native-svg';

import type { TankTheme } from '@/domain';
import { FONT_FAMILY, useHydraTheme } from '@/theme';

export interface TankThemePickerProps {
  selectedTheme: TankTheme;
  onSelectTheme: (theme: TankTheme) => void;
}

interface TankThemeOption {
  value: TankTheme;
  title: string;
  subtitle: string;
  accentHex: string;
}

const TANK_THEME_OPTIONS: readonly TankThemeOption[] = [
  {
    value: 'reef',
    title: 'Bioluminescent Reef',
    subtitle: 'Glowing fish · Crystal Stream',
    accentHex: '#22D3EE',
  },
  {
    value: 'glacier',
    title: 'Glacier Glass',
    subtitle: 'Floating ice cubes · Glacier Ice',
    accentHex: '#7DD3FC',
  },
  {
    value: 'zen',
    title: 'Pure Zen',
    subtitle: 'Water, caustics & ripples · Raindrop',
    accentHex: '#5EEAD4',
  },
] as const;

function ThemeThumbnail({ theme }: { theme: TankTheme }) {
  if (theme === 'reef') {
    return (
      <Svg width={68} height={54} viewBox="0 0 68 54">
        <Defs>
          <SvgLinearGradient id="tp-reef-bg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#07223B" />
            <Stop offset="100%" stopColor="#031224" />
          </SvgLinearGradient>
        </Defs>
        <Rect x={0} y={0} width={68} height={54} rx={12} fill="url(#tp-reef-bg)" />
        <Path
          d="M 0 22 Q 17 18 34 22 T 68 20 L 68 54 L 0 54 Z"
          fill="#0891B2"
          fillOpacity={0.38}
        />
        <Path
          d="M 0 22 Q 17 18 34 22 T 68 20"
          fill="none"
          stroke="#67E8F9"
          strokeWidth={1.5}
          strokeOpacity={0.85}
        />
        <Ellipse cx={38} cy={36} rx={10} ry={4.6} fill="#22D3EE" fillOpacity={0.9} />
        <Polygon points="28,36 22,31 22,41" fill="#FBBF24" fillOpacity={0.9} />
        <Circle cx={44} cy={35} r={1.2} fill="#03131E" />
        <Circle cx={17} cy={43} r={2} fill="#A5F3FC" fillOpacity={0.55} />
        <Circle cx={53} cy={29} r={1.6} fill="#67E8F9" fillOpacity={0.62} />
      </Svg>
    );
  }

  if (theme === 'glacier') {
    return (
      <Svg width={68} height={54} viewBox="0 0 68 54">
        <Defs>
          <SvgLinearGradient id="tp-glacier-bg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#0A2236" />
            <Stop offset="100%" stopColor="#071C2E" />
          </SvgLinearGradient>
        </Defs>
        <Rect x={0} y={0} width={68} height={54} rx={12} fill="url(#tp-glacier-bg)" />
        <Path
          d="M 0 20 Q 18 16 36 21 T 68 19 L 68 54 L 0 54 Z"
          fill="#38BDF8"
          fillOpacity={0.32}
        />
        <Path
          d="M 0 20 Q 18 16 36 21 T 68 19"
          fill="none"
          stroke="#E0F2FE"
          strokeWidth={1.4}
          strokeOpacity={0.8}
        />
        <Rect
          x={14}
          y={20}
          width={14}
          height={13}
          rx={3}
          transform="rotate(-10 21 26)"
          fill="#E0F2FE"
          fillOpacity={0.42}
          stroke="#BAE6FD"
          strokeWidth={1}
        />
        <Rect
          x={38}
          y={24}
          width={15}
          height={13}
          rx={3}
          transform="rotate(11 45 30)"
          fill="#BAE6FD"
          fillOpacity={0.35}
          stroke="#E0F2FE"
          strokeWidth={1}
        />
        <Circle cx={30} cy={43} r={1.8} fill="#E0F2FE" fillOpacity={0.55} />
      </Svg>
    );
  }

  return (
    <Svg width={68} height={54} viewBox="0 0 68 54">
      <Defs>
        <SvgLinearGradient id="tp-zen-bg" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#051324" />
          <Stop offset="100%" stopColor="#041926" />
        </SvgLinearGradient>
      </Defs>
      <Rect x={0} y={0} width={68} height={54} rx={12} fill="url(#tp-zen-bg)" />
      <Path
        d="M 0 21 Q 20 19 36 21 T 68 20 L 68 54 L 0 54 Z"
        fill="#0D9488"
        fillOpacity={0.28}
      />
      <Path
        d="M 0 21 Q 20 19 36 21 T 68 20"
        fill="none"
        stroke="#5EEAD4"
        strokeWidth={1.3}
        strokeOpacity={0.78}
      />
      <Ellipse
        cx={34}
        cy={37}
        rx={19}
        ry={6.5}
        fill="none"
        stroke="#5EEAD4"
        strokeWidth={1.1}
        strokeOpacity={0.38}
      />
      <Ellipse
        cx={34}
        cy={37}
        rx={10}
        ry={3.5}
        fill="none"
        stroke="#99F6E4"
        strokeWidth={1.2}
        strokeOpacity={0.72}
      />
      <Circle cx={34} cy={37} r={1.9} fill="#CCFBF1" fillOpacity={0.9} />
    </Svg>
  );
}

export function TankThemePicker({ selectedTheme, onSelectTheme }: TankThemePickerProps) {
  const { colors } = useHydraTheme();

  return (
    <View style={{ gap: 10 }}>
      {TANK_THEME_OPTIONS.map((option) => {
        const selected = option.value === selectedTheme;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`${option.title}. ${option.subtitle}`}
            onPress={() => onSelectTheme(option.value)}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              padding: 12,
              borderRadius: 20,
              backgroundColor: selected ? 'rgba(8, 46, 70, 0.72)' : colors.glassSurface,
              borderWidth: selected ? 1.5 : 1,
              borderColor: selected
                ? option.accentHex
                : pressed
                  ? 'rgba(103, 232, 249, 0.42)'
                  : colors.glassBorder,
              shadowColor: selected ? option.accentHex : '#000000',
              shadowOffset: { width: 0, height: selected ? 0 : 6 },
              shadowOpacity: selected ? 0.36 : 0.2,
              shadowRadius: selected ? 14 : 10,
            })}
          >
            <ThemeThumbnail theme={option.value} />

            <View style={{ flex: 1, gap: 3 }}>
              <Text
                maxFontSizeMultiplier={1.3}
                style={{
                  fontFamily: FONT_FAMILY.bold,
                  fontSize: 14.5,
                  color: '#F0F9FF',
                }}
              >
                {option.title}
              </Text>
              <Text
                maxFontSizeMultiplier={1.3}
                style={{
                  fontFamily: FONT_FAMILY.medium,
                  fontSize: 12,
                  color: selected ? 'rgba(207, 250, 254, 0.88)' : colors.glassTextMuted,
                }}
              >
                {option.subtitle}
              </Text>
            </View>

            <View
              style={{
                width: 24,
                height: 24,
                borderRadius: 12,
                backgroundColor: selected ? option.accentHex : 'rgba(14, 41, 68, 0.65)',
                borderWidth: 1,
                borderColor: selected ? '#E0F2FE' : 'rgba(103, 232, 249, 0.24)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {selected && <Check size={14} color="#03131E" strokeWidth={3} />}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
