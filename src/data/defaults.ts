import type { ContainerPreset, UserProfile } from '@/domain';
import type { ReminderStateRecord } from './repository.types';

export const DEFAULT_USER_PROFILE: UserProfile = {
  id: 1,
  unit: 'ml',
  weightKg: 70,
  wakeTime: '07:00',
  bedtime: '23:00',
  cutoffMinutesBeforeBed: 120,
  primaryContainerMl: 750,
  streakFreezes: 1,
  isPro: false,
  onboardingCompleted: false,
  themeMode: 'dark',
  tankTheme: 'reef',
  soundPack: 'crystal_stream',
  reducedMotion: false,
};

export function createDefaultPresets(primaryVolumeMl = 750): ContainerPreset[] {
  return [
    {
      id: 'preset-primary',
      label: 'My Bottle',
      volumeMl: primaryVolumeMl,
      beverageType: 'water',
      isPrimary: true,
      sortOrder: 0,
    },
    {
      id: 'preset-glass',
      label: 'Glass',
      volumeMl: 250,
      beverageType: 'water',
      isPrimary: false,
      sortOrder: 1,
    },
    {
      id: 'preset-electrolytes',
      label: 'Electrolytes',
      volumeMl: 500,
      beverageType: 'electrolytes',
      isPrimary: false,
      sortOrder: 2,
    },
    {
      id: 'preset-coffee',
      label: 'Coffee',
      volumeMl: 250,
      beverageType: 'coffee',
      isPrimary: false,
      sortOrder: 3,
    },
  ];
}

export const DEFAULT_REMINDER_STATE: ReminderStateRecord = {
  consecutiveIgnores: 0,
  intervalMultiplier: 1,
  pausedUntilWindow: null,
  snoozeUntil: null,
  lastScheduledAt: null,
  lastReason: null,
};
