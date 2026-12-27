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
};

export const DARK_COLORS: HydraColors = {
  canvas: '#08131D',
  canvasOuter: '#040A10',
  surface: '#0F1F2E',
  surfaceMuted: '#162A3C',
  border: '#1F364B',
  ink: '#EFF6FC',
  inkSecondary: '#9BB4C9',
  inkTertiary: '#6B87A0',
  primary: '#38BDF8',
  primaryPressed: '#0EA5E9',
  primarySoft: '#0C334D',
  primaryContrast: '#061522',
  accentTeal: '#2DD4BF',
  accentTealSoft: '#113836',
  warning: '#FBBF24',
  warningSoft: '#3A2A0A',
  danger: '#F87171',
  dangerSoft: '#3B151A',
  orbGlassTop: '#112536',
  orbGlassBottom: '#0A1825',
  orbWaveFrontStart: '#38BDF8',
  orbWaveFrontEnd: '#0284C7',
  orbWaveBack: '#0D9488',
  shadowColor: '#000000',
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
