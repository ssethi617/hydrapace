/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas: {
          DEFAULT: '#F4F7FA',
          dark: '#08131D',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          dark: '#0F1F2E',
          muted: '#EAF0F6',
          'muted-dark': '#162A3C',
        },
        mineral: {
          border: '#D7E2EC',
          'border-dark': '#1F364B',
        },
        ink: {
          DEFAULT: '#0C1E2E',
          dark: '#EFF6FC',
          secondary: '#445C70',
          'secondary-dark': '#9BB4C9',
          tertiary: '#647D92',
          'tertiary-dark': '#6B87A0',
        },
        cerulean: {
          DEFAULT: '#0284C7',
          dark: '#38BDF8',
          soft: '#E0F2FE',
          'soft-dark': '#0C334D',
        },
        seaglass: {
          DEFAULT: '#0D9488',
          dark: '#2DD4BF',
          soft: '#CCFBF1',
          'soft-dark': '#113836',
        },
        amberpace: {
          DEFAULT: '#D97706',
          dark: '#FBBF24',
          soft: '#FEF3C7',
          'soft-dark': '#3A2A0A',
        },
        coraloffset: {
          DEFAULT: '#DC2626',
          dark: '#F87171',
          soft: '#FEE2E2',
          'soft-dark': '#3B151A',
        },
      },
      fontFamily: {
        sans: ['PlusJakartaSans_400Regular', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        medium: ['PlusJakartaSans_500Medium', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        semibold: ['PlusJakartaSans_600SemiBold', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        bold: ['PlusJakartaSans_700Bold', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        extrabold: ['PlusJakartaSans_800ExtraBold', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
