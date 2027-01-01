import { BEVERAGE_TYPES } from './beverage';
import type {
  BeverageType,
  ContainerPreset,
  DrinkLog,
  HydraBackupPayloadV1,
  HydraBackupReminderState,
  LogSource,
  PacingWindowName,
  ReminderReason,
  SoundPack,
  TankTheme,
  ThemeMode,
  UnitPreference,
  UserProfile,
} from './types';

const VALID_UNITS: readonly UnitPreference[] = ['ml', 'oz'];
const VALID_THEME_MODES: readonly ThemeMode[] = ['system', 'light', 'dark'];
const VALID_TANK_THEMES: readonly TankTheme[] = ['reef', 'glacier', 'zen'];
const VALID_SOUND_PACKS: readonly SoundPack[] = [
  'crystal_stream',
  'glacier_ice',
  'raindrop',
  'quiet',
];
const VALID_LOG_SOURCES: readonly LogSource[] = ['app', 'widget', 'notification', 'health_sync'];
const VALID_PACING_WINDOWS: readonly PacingWindowName[] = ['morning', 'afternoon', 'evening'];
const VALID_REMINDER_REASONS: readonly ReminderReason[] = [
  'window_pacing',
  'backoff_paused_until_next_window',
  'snoozed',
  'window_target_met_wait_next',
  'goal_met',
  'cutoff_reached',
  'sleep_window',
  'next_morning_wakeup',
];

const HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const ISO_DATE_PREFIX_REGEX = /^\d{4}-\d{2}-\d{2}T/;
const DATE_PREFIX_REGEX = /^\d{4}-\d{2}-\d{2}/;

const MIN_WEIGHT_KG = 20;
const MAX_WEIGHT_KG = 300;
const MIN_CUTOFF_MINUTES = 0;
const MAX_CUTOFF_MINUTES = 360;
const MIN_PRIMARY_CONTAINER_ML = 50;
const MAX_PRIMARY_CONTAINER_ML = 5000;
const MAX_LOG_VOLUME_ML = 10000;

export type BackupValidationResult =
  | { ok: true; payload: HydraBackupPayloadV1 }
  | { ok: false; error: string };

type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return isFiniteNumber(value) && Number.isInteger(value) && value >= 0;
}

function isPositiveInteger(value: unknown): value is number {
  return isNonNegativeInteger(value) && value >= 1;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isOneOf<T extends string>(allowed: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value);
}

function isValidIsoTimestamp(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    ISO_DATE_PREFIX_REGEX.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

function isValidDateTimestamp(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    DATE_PREFIX_REGEX.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

function isValidTimeHhMm(value: unknown): value is string {
  return typeof value === 'string' && HH_MM_REGEX.test(value);
}

function validateProfile(raw: unknown): ValidationResult<UserProfile> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Backup is missing a valid profile object.' };
  }

  const id = raw.id === undefined ? 1 : raw.id;
  if (!isPositiveInteger(id)) {
    return { ok: false, error: 'Invalid profile.id: expected a positive integer.' };
  }
  if (!isOneOf(VALID_UNITS, raw.unit)) {
    return { ok: false, error: 'Invalid profile.unit: expected "ml" or "oz".' };
  }
  if (!isFiniteNumber(raw.weightKg) || raw.weightKg < MIN_WEIGHT_KG || raw.weightKg > MAX_WEIGHT_KG) {
    return {
      ok: false,
      error: `Invalid profile.weightKg: expected a finite number between ${MIN_WEIGHT_KG} and ${MAX_WEIGHT_KG}.`,
    };
  }
  if (!isValidTimeHhMm(raw.wakeTime)) {
    return { ok: false, error: 'Invalid profile.wakeTime: expected HH:mm 24-hour format.' };
  }
  if (!isValidTimeHhMm(raw.bedtime)) {
    return { ok: false, error: 'Invalid profile.bedtime: expected HH:mm 24-hour format.' };
  }
  if (
    !isFiniteNumber(raw.cutoffMinutesBeforeBed) ||
    raw.cutoffMinutesBeforeBed < MIN_CUTOFF_MINUTES ||
    raw.cutoffMinutesBeforeBed > MAX_CUTOFF_MINUTES
  ) {
    return {
      ok: false,
      error: `Invalid profile.cutoffMinutesBeforeBed: expected a number between ${MIN_CUTOFF_MINUTES} and ${MAX_CUTOFF_MINUTES}.`,
    };
  }
  if (
    !isFiniteNumber(raw.primaryContainerMl) ||
    raw.primaryContainerMl < MIN_PRIMARY_CONTAINER_ML ||
    raw.primaryContainerMl > MAX_PRIMARY_CONTAINER_ML
  ) {
    return {
      ok: false,
      error: `Invalid profile.primaryContainerMl: expected a number between ${MIN_PRIMARY_CONTAINER_ML} and ${MAX_PRIMARY_CONTAINER_ML}.`,
    };
  }
  if (!isNonNegativeInteger(raw.streakFreezes)) {
    return { ok: false, error: 'Invalid profile.streakFreezes: expected a non-negative integer.' };
  }
  if (typeof raw.isPro !== 'boolean') {
    return { ok: false, error: 'Invalid profile.isPro: expected a boolean.' };
  }
  if (typeof raw.onboardingCompleted !== 'boolean') {
    return { ok: false, error: 'Invalid profile.onboardingCompleted: expected a boolean.' };
  }
  if (!isOneOf(VALID_THEME_MODES, raw.themeMode)) {
    return {
      ok: false,
      error: 'Invalid profile.themeMode: expected "system", "light", or "dark".',
    };
  }

  let tankTheme: TankTheme = 'reef';
  if (raw.tankTheme !== undefined) {
    if (!isOneOf(VALID_TANK_THEMES, raw.tankTheme)) {
      return {
        ok: false,
        error: 'Invalid profile.tankTheme: expected "reef", "glacier", or "zen".',
      };
    }
    tankTheme = raw.tankTheme;
  }

  if (!isOneOf(VALID_SOUND_PACKS, raw.soundPack)) {
    return {
      ok: false,
      error:
        'Invalid profile.soundPack: expected "crystal_stream", "glacier_ice", "raindrop", or "quiet".',
    };
  }
  if (typeof raw.reducedMotion !== 'boolean') {
    return { ok: false, error: 'Invalid profile.reducedMotion: expected a boolean.' };
  }

  return {
    ok: true,
    value: {
      id,
      unit: raw.unit,
      weightKg: raw.weightKg,
      wakeTime: raw.wakeTime,
      bedtime: raw.bedtime,
      cutoffMinutesBeforeBed: raw.cutoffMinutesBeforeBed,
      primaryContainerMl: raw.primaryContainerMl,
      streakFreezes: raw.streakFreezes,
      isPro: raw.isPro,
      onboardingCompleted: raw.onboardingCompleted,
      themeMode: raw.themeMode,
      tankTheme,
      soundPack: raw.soundPack,
      reducedMotion: raw.reducedMotion,
    },
  };
}

function validatePresets(raw: unknown): ValidationResult<ContainerPreset[]> {
  if (!Array.isArray(raw)) {
    return { ok: false, error: 'Backup is missing a valid presets array.' };
  }

  const seenIds = new Set<string>();
  const presets: ContainerPreset[] = [];

  for (const [index, entry] of raw.entries()) {
    if (!isPlainObject(entry)) {
      return { ok: false, error: `Invalid presets[${index}]: expected an object.` };
    }
    if (!isNonEmptyString(entry.id)) {
      return { ok: false, error: `Invalid presets[${index}].id: expected a non-empty string.` };
    }
    if (seenIds.has(entry.id)) {
      return { ok: false, error: `Duplicate preset id "${entry.id}" found in presets.` };
    }
    seenIds.add(entry.id);

    if (!isNonEmptyString(entry.label)) {
      return { ok: false, error: `Invalid presets[${index}].label: expected a non-empty string.` };
    }
    if (
      !isFiniteNumber(entry.volumeMl) ||
      entry.volumeMl <= 0 ||
      entry.volumeMl > MAX_LOG_VOLUME_ML
    ) {
      return {
        ok: false,
        error: `Invalid presets[${index}].volumeMl: expected a positive number up to ${MAX_LOG_VOLUME_ML}.`,
      };
    }
    if (!isOneOf(BEVERAGE_TYPES, entry.beverageType)) {
      return {
        ok: false,
        error: `Invalid presets[${index}].beverageType: unsupported beverage type.`,
      };
    }
    if (typeof entry.isPrimary !== 'boolean') {
      return { ok: false, error: `Invalid presets[${index}].isPrimary: expected a boolean.` };
    }
    if (!isNonNegativeInteger(entry.sortOrder)) {
      return {
        ok: false,
        error: `Invalid presets[${index}].sortOrder: expected a non-negative integer.`,
      };
    }

    presets.push({
      id: entry.id,
      label: entry.label,
      volumeMl: entry.volumeMl,
      beverageType: entry.beverageType as BeverageType,
      isPrimary: entry.isPrimary,
      sortOrder: entry.sortOrder,
    });
  }

  return { ok: true, value: presets };
}

function validateDrinkLogs(raw: unknown): ValidationResult<DrinkLog[]> {
  if (!Array.isArray(raw)) {
    return { ok: false, error: 'Backup is missing a valid drinkLogs array.' };
  }

  const seenIds = new Set<string>();
  const drinkLogs: DrinkLog[] = [];

  for (const [index, entry] of raw.entries()) {
    if (!isPlainObject(entry)) {
      return { ok: false, error: `Invalid drinkLogs[${index}]: expected an object.` };
    }
    if (!isNonEmptyString(entry.id)) {
      return { ok: false, error: `Invalid drinkLogs[${index}].id: expected a non-empty string.` };
    }
    if (seenIds.has(entry.id)) {
      return { ok: false, error: `Duplicate drink log id "${entry.id}" found in drinkLogs.` };
    }
    seenIds.add(entry.id);

    if (!isValidDateTimestamp(entry.timestamp)) {
      return {
        ok: false,
        error: `Invalid drinkLogs[${index}].timestamp: expected a valid date timestamp.`,
      };
    }
    if (!isOneOf(BEVERAGE_TYPES, entry.beverageType)) {
      return {
        ok: false,
        error: `Invalid drinkLogs[${index}].beverageType: unsupported beverage type.`,
      };
    }
    if (
      !isFiniteNumber(entry.rawVolumeMl) ||
      entry.rawVolumeMl <= 0 ||
      entry.rawVolumeMl > MAX_LOG_VOLUME_ML
    ) {
      return {
        ok: false,
        error: `Invalid drinkLogs[${index}].rawVolumeMl: expected a positive number up to ${MAX_LOG_VOLUME_ML}.`,
      };
    }
    if (!isFiniteNumber(entry.multiplier)) {
      return {
        ok: false,
        error: `Invalid drinkLogs[${index}].multiplier: expected a finite number.`,
      };
    }
    if (!isFiniteNumber(entry.effectiveVolumeMl) || !Number.isInteger(entry.effectiveVolumeMl)) {
      return {
        ok: false,
        error: `Invalid drinkLogs[${index}].effectiveVolumeMl: expected an integer.`,
      };
    }
    if (!isOneOf(VALID_LOG_SOURCES, entry.source)) {
      return { ok: false, error: `Invalid drinkLogs[${index}].source: unsupported log source.` };
    }
    if (entry.externalSyncId !== null && typeof entry.externalSyncId !== 'string') {
      return {
        ok: false,
        error: `Invalid drinkLogs[${index}].externalSyncId: expected a string or null.`,
      };
    }

    drinkLogs.push({
      id: entry.id,
      timestamp: entry.timestamp,
      beverageType: entry.beverageType as BeverageType,
      rawVolumeMl: entry.rawVolumeMl,
      multiplier: entry.multiplier,
      effectiveVolumeMl: entry.effectiveVolumeMl,
      source: entry.source,
      externalSyncId: entry.externalSyncId,
    });
  }

  return { ok: true, value: drinkLogs };
}

function validateReminderState(raw: unknown): ValidationResult<HydraBackupReminderState> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Backup is missing a valid reminderState object.' };
  }
  if (!isNonNegativeInteger(raw.consecutiveIgnores)) {
    return {
      ok: false,
      error: 'Invalid reminderState.consecutiveIgnores: expected a non-negative integer.',
    };
  }
  if (!isPositiveInteger(raw.intervalMultiplier)) {
    return {
      ok: false,
      error: 'Invalid reminderState.intervalMultiplier: expected a positive integer.',
    };
  }
  if (
    raw.pausedUntilWindow !== null &&
    !isOneOf(VALID_PACING_WINDOWS, raw.pausedUntilWindow)
  ) {
    return {
      ok: false,
      error: 'Invalid reminderState.pausedUntilWindow: expected a pacing window name or null.',
    };
  }
  if (raw.snoozeUntil !== null && !isValidIsoTimestamp(raw.snoozeUntil)) {
    return {
      ok: false,
      error: 'Invalid reminderState.snoozeUntil: expected a valid ISO timestamp or null.',
    };
  }
  if (raw.lastScheduledAt !== null && !isValidIsoTimestamp(raw.lastScheduledAt)) {
    return {
      ok: false,
      error: 'Invalid reminderState.lastScheduledAt: expected a valid ISO timestamp or null.',
    };
  }
  if (raw.lastReason !== null && !isOneOf(VALID_REMINDER_REASONS, raw.lastReason)) {
    return {
      ok: false,
      error: 'Invalid reminderState.lastReason: expected a valid reminder reason or null.',
    };
  }

  return {
    ok: true,
    value: {
      consecutiveIgnores: raw.consecutiveIgnores,
      intervalMultiplier: raw.intervalMultiplier,
      pausedUntilWindow: raw.pausedUntilWindow,
      snoozeUntil: raw.snoozeUntil,
      lastScheduledAt: raw.lastScheduledAt,
      lastReason: raw.lastReason,
    },
  };
}

export function serializeHydraBackup(params: {
  profile: UserProfile;
  presets: ContainerPreset[];
  drinkLogs: DrinkLog[];
  reminderState: HydraBackupReminderState;
  exportedAt?: Date;
}): string {
  const payload: HydraBackupPayloadV1 = {
    version: 1,
    exportedAt: (params.exportedAt ?? new Date()).toISOString(),
    profile: { ...params.profile },
    presets: params.presets.map((preset) => ({ ...preset })),
    drinkLogs: params.drinkLogs.map((log) => ({ ...log })),
    reminderState: { ...params.reminderState },
  };
  return JSON.stringify(payload, null, 2);
}

export function parseAndValidateHydraBackup(rawJson: string): BackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Backup file is not valid JSON.' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Backup file must contain a JSON object.' };
  }
  if (parsed.version !== 1) {
    return { ok: false, error: 'Unsupported backup version. Expected version 1.' };
  }
  if (!isValidIsoTimestamp(parsed.exportedAt)) {
    return { ok: false, error: 'Backup is missing a valid exportedAt ISO timestamp.' };
  }

  const profileResult = validateProfile(parsed.profile);
  if (!profileResult.ok) {
    return profileResult;
  }

  const presetsResult = validatePresets(parsed.presets);
  if (!presetsResult.ok) {
    return presetsResult;
  }

  const drinkLogsResult = validateDrinkLogs(parsed.drinkLogs);
  if (!drinkLogsResult.ok) {
    return drinkLogsResult;
  }

  const reminderResult = validateReminderState(parsed.reminderState);
  if (!reminderResult.ok) {
    return reminderResult;
  }

  return {
    ok: true,
    payload: {
      version: 1,
      exportedAt: parsed.exportedAt,
      profile: profileResult.value,
      presets: presetsResult.value,
      drinkLogs: drinkLogsResult.value,
      reminderState: reminderResult.value,
    },
  };
}
