import {
  Coffee,
  CupSoda,
  Droplets,
  GlassWater,
  Leaf,
  Milk,
  Wine,
  Zap,
} from 'lucide-react-native';

import type { BeverageDefinition, BeverageType } from '@/domain';
import type { HydraColors } from '@/theme';

export function getBeverageAccentColors(
  accentKey: BeverageDefinition['accentKey'],
  colors: HydraColors
): { fg: string; bg: string } {
  switch (accentKey) {
    case 'seaglass':
      return { fg: colors.accentTeal, bg: colors.accentTealSoft };
    case 'amberpace':
      return { fg: colors.warning, bg: colors.warningSoft };
    case 'coraloffset':
      return { fg: colors.danger, bg: colors.dangerSoft };
    default:
      return { fg: colors.primary, bg: colors.primarySoft };
  }
}

export function BeverageIcon({
  type,
  size = 18,
  color,
}: {
  type: BeverageType;
  size?: number;
  color: string;
}) {
  switch (type) {
    case 'electrolytes':
      return <Zap size={size} color={color} strokeWidth={2.2} />;
    case 'milk':
      return <Milk size={size} color={color} strokeWidth={2.1} />;
    case 'tea':
      return <Leaf size={size} color={color} strokeWidth={2.1} />;
    case 'juice':
      return <GlassWater size={size} color={color} strokeWidth={2.1} />;
    case 'coffee':
      return <Coffee size={size} color={color} strokeWidth={2.1} />;
    case 'soda':
      return <CupSoda size={size} color={color} strokeWidth={2.1} />;
    case 'alcohol':
      return <Wine size={size} color={color} strokeWidth={2.1} />;
    default:
      return <Droplets size={size} color={color} strokeWidth={2.2} />;
  }
}
