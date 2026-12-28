export interface HydraColors {
  canvas: string;
  canvasOuter: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  ink: string;
  inkSecondary: string;
  inkTertiary: string;
  primary: string;
  primaryPressed: string;
  primarySoft: string;
  primaryContrast: string;
  accentTeal: string;
  accentTealSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  orbGlassTop: string;
  orbGlassBottom: string;
  orbWaveFrontStart: string;
  orbWaveFrontEnd: string;
  orbWaveBack: string;
  shadowColor: string;
  aquariumSkyTop: string;
  aquariumSkyBottom: string;
  aquariumWaterTop: string;
  aquariumWaterMid: string;
  aquariumWaterDeep: string;
  aquariumCrest: string;
  aquariumGlow: string;
  aquariumSleepTop: string;
  aquariumSleepDeep: string;
  glassSurface: string;
  glassBorder: string;
  glassTextMuted: string;
}

export const LIGHT_COLORS: HydraColors = {
  canvas: '#F4F7FA',
  canvasOuter: '#E5EDF5',
  surface: '#FFFFFF',
  surfaceMuted: '#EAF0F6',
  border: '#D7E2EC',
  ink: '#0C1E2E',
  inkSecondary: '#445C70',
  inkTertiary: '#647D92',
  primary: '#0284C7',
  primaryPressed: '#0369A1',
  primarySoft: '#E0F2FE',
  primaryContrast: '#FFFFFF',
  accentTeal: '#0D9488',
  accentTealSoft: '#CCFBF1',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  orbGlassTop: '#FBFDFF',
  orbGlassBottom: '#E6F1F9',
  orbWaveFrontStart: '#0EA5E9',
  orbWaveFrontEnd: '#0284C7',
  orbWaveBack: '#7DD3FC',
  shadowColor: '#0C1E2E',
  aquariumSkyTop: '#030914',
  aquariumSkyBottom: '#07172B',
  aquariumWaterTop: '#0891B2',
  aquariumWaterMid: '#0B4F6C',
  aquariumWaterDeep: '#041C32',
  aquariumCrest: '#67E8F9',
  aquariumGlow: '#22D3EE',
  aquariumSleepTop: '#050C1F',
  aquariumSleepDeep: '#020612',
  glassSurface: 'rgba(6, 20, 36, 0.56)',
  glassBorder: 'rgba(103, 232, 249, 0.24)',
  glassTextMuted: 'rgba(207, 250, 254, 0.72)',
};

export const DARK_COLORS: HydraColors = {
  canvas: '#06111D',
  canvasOuter: '#02060D',
  surface: '#0C1C2E',
  surfaceMuted: '#13283F',
  border: '#1C3954',
  ink: '#EFF6FC',
  inkSecondary: '#9BB4C9',
  inkTertiary: '#6B87A0',
  primary: '#22D3EE',
  primaryPressed: '#06B6D4',
  primarySoft: '#0B3345',
  primaryContrast: '#03131E',
  accentTeal: '#2DD4BF',
  accentTealSoft: '#0E3738',
  warning: '#FBBF24',
  warningSoft: '#3A2A0A',
  danger: '#F87171',
  dangerSoft: '#3B151A',
  orbGlassTop: '#112536',
  orbGlassBottom: '#0A1825',
  orbWaveFrontStart: '#22D3EE',
  orbWaveFrontEnd: '#0284C7',
  orbWaveBack: '#0D9488',
  shadowColor: '#000000',
  aquariumSkyTop: '#030914',
  aquariumSkyBottom: '#07172B',
  aquariumWaterTop: '#0891B2',
  aquariumWaterMid: '#0B4F6C',
  aquariumWaterDeep: '#041C32',
  aquariumCrest: '#67E8F9',
  aquariumGlow: '#22D3EE',
  aquariumSleepTop: '#050C1F',
  aquariumSleepDeep: '#020612',
  glassSurface: 'rgba(6, 20, 36, 0.56)',
  glassBorder: 'rgba(103, 232, 249, 0.24)',
  glassTextMuted: 'rgba(207, 250, 254, 0.72)',
};

export const FONT_FAMILY = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

export const TABULAR_NUMS = {
  fontVariant: ['tabular-nums' as const],
};
