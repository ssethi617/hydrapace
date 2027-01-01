import {
  parseAndValidateHydraBackup,
  serializeHydraBackup,
} from '@/domain/backup';
import type {
  ContainerPreset,
  DrinkLog,
  HydraBackupReminderState,
  UserProfile,
} from '@/domain/types';

function createValidProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 1,
    unit: 'ml',
    weightKg: 72,
    wakeTime: '07:00',
    bedtime: '23:00',
    cutoffMinutesBeforeBed: 120,
    primaryContainerMl: 750,
    streakFreezes: 1,
    isPro: false,
    onboardingCompleted: true,
    themeMode: 'dark',
    tankTheme: 'reef',
    soundPack: 'crystal_stream',
    reducedMotion: false,
    ...overrides,
  };
}

function createValidPresets(): ContainerPreset[] {
  return [
    {
      id: 'preset-primary',
      label: 'My Bottle',
      volumeMl: 750,
      beverageType: 'water',
      isPrimary: true,
      sortOrder: 0,
    },
    {
      id: 'preset-coffee',
      label: 'Coffee',
      volumeMl: 250,
      beverageType: 'coffee',
      isPrimary: false,
      sortOrder: 1,
    },
  ];
}

function createValidDrinkLogs(): DrinkLog[] {
  return [
    {
      id: 'log-1',
      timestamp: '2027-01-01T08:15:00.000Z',
      beverageType: 'water',
      rawVolumeMl: 500,
      multiplier: 1,
      effectiveVolumeMl: 500,
      source: 'app',
      externalSyncId: null,
    },
    {
      id: 'log-2',
      timestamp: '2027-01-01T21:00:00+02:00',
      beverageType: 'alcohol',
      rawVolumeMl: 355,
      multiplier: -0.5,
      effectiveVolumeMl: -178,
      source: 'health_sync',
      externalSyncId: 'hc-123',
    },
  ];
}

function createValidReminderState(
  overrides: Partial<HydraBackupReminderState> = {}
): HydraBackupReminderState {
  return {
    consecutiveIgnores: 1,
    intervalMultiplier: 2,
    pausedUntilWindow: 'afternoon',
    snoozeUntil: '2027-01-01T10:30:00.000Z',
    lastScheduledAt: '2027-01-01T09:30:00.000Z',
    lastReason: 'window_pacing',
    ...overrides,
  };
}

function buildPayload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    version: 1,
    exportedAt: '2027-01-01T12:00:00.000Z',
    profile: createValidProfile(),
    presets: createValidPresets(),
    drinkLogs: createValidDrinkLogs(),
    reminderState: createValidReminderState(),
    ...overrides,
  };
}

describe('domain/backup', () => {
  it('serializes and round-trips a valid v1 backup payload with explicit exportedAt', () => {
    const exportedAt = new Date('2027-01-01T15:30:00.000Z');
    const json = serializeHydraBackup({
      profile: createValidProfile({ unit: 'oz', tankTheme: 'glacier', soundPack: 'raindrop' }),
      presets: createValidPresets(),
      drinkLogs: createValidDrinkLogs(),
      reminderState: createValidReminderState({
        pausedUntilWindow: null,
        snoozeUntil: null,
        lastScheduledAt: null,
        lastReason: null,
      }),
      exportedAt,
    });

    expect(json).toContain('\n  "version": 1,');
    const parsed = parseAndValidateHydraBackup(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.payload.version).toBe(1);
      expect(parsed.payload.exportedAt).toBe('2027-01-01T15:30:00.000Z');
      expect(parsed.payload.profile.unit).toBe('oz');
      expect(parsed.payload.profile.tankTheme).toBe('glacier');
      expect(parsed.payload.profile.soundPack).toBe('raindrop');
      expect(parsed.payload.drinkLogs).toHaveLength(2);
      expect(parsed.payload.drinkLogs[1]?.effectiveVolumeMl).toBe(-178);
      expect(parsed.payload.reminderState.pausedUntilWindow).toBeNull();
    }
  });

  it('defaults exportedAt to current time when omitted and defaults absent profile.id/tankTheme', () => {
    const raw = serializeHydraBackup({
      profile: createValidProfile(),
      presets: [],
      drinkLogs: [],
      reminderState: createValidReminderState(),
    });
    const obj = JSON.parse(raw) as Record<string, unknown>;
    const profileObj = { ...(obj.profile as Record<string, unknown>) };
    delete profileObj.id;
    delete profileObj.tankTheme;
    obj.profile = profileObj;

    const result = parseAndValidateHydraBackup(JSON.stringify(obj));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(Number.isFinite(Date.parse(result.payload.exportedAt))).toBe(true);
      expect(result.payload.profile.id).toBe(1);
      expect(result.payload.profile.tankTheme).toBe('reef');
    }
  });

  it('accepts zen tankTheme and date-only drink log timestamps', () => {
    const result = parseAndValidateHydraBackup(
      JSON.stringify(
        buildPayload({
          profile: createValidProfile({ tankTheme: 'zen' }),
          drinkLogs: [
            {
              id: 'log-date',
              timestamp: '2027-01-01',
              beverageType: 'tea',
              rawVolumeMl: 250,
              multiplier: 0.95,
              effectiveVolumeMl: 238,
              source: 'widget',
              externalSyncId: null,
            },
          ],
        })
      )
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.payload.profile.tankTheme).toBe('zen');
    }
  });

  it('rejects malformed JSON, non-object JSON, wrong version, and invalid exportedAt', () => {
    expect(parseAndValidateHydraBackup('{broken')).toEqual({
      ok: false,
      error: 'Backup file is not valid JSON.',
    });
    expect(parseAndValidateHydraBackup('[]')).toEqual({
      ok: false,
      error: 'Backup file must contain a JSON object.',
    });
    expect(parseAndValidateHydraBackup('null')).toEqual({
      ok: false,
      error: 'Backup file must contain a JSON object.',
    });
    expect(parseAndValidateHydraBackup(JSON.stringify(buildPayload({ version: 2 })))).toEqual({
      ok: false,
      error: 'Unsupported backup version. Expected version 1.',
    });
    expect(
      parseAndValidateHydraBackup(JSON.stringify(buildPayload({ exportedAt: '2027-01-01' })))
    ).toEqual({
      ok: false,
      error: 'Backup is missing a valid exportedAt ISO timestamp.',
    });
    expect(
      parseAndValidateHydraBackup(JSON.stringify(buildPayload({ exportedAt: '2027-99-99T00:00:00Z' })))
    ).toEqual({
      ok: false,
      error: 'Backup is missing a valid exportedAt ISO timestamp.',
    });
  });

  it('validates every profile field strictly', () => {
    expect(parseAndValidateHydraBackup(JSON.stringify(buildPayload({ profile: null })))).toEqual({
      ok: false,
      error: 'Backup is missing a valid profile object.',
    });

    const cases: Array<[Record<string, unknown>, string]> = [
      [{ id: 0 }, 'profile.id'],
      [{ id: 1.5 }, 'profile.id'],
      [{ unit: 'liters' }, 'profile.unit'],
      [{ weightKg: 19 }, 'profile.weightKg'],
      [{ weightKg: 301 }, 'profile.weightKg'],
      [{ weightKg: '70' }, 'profile.weightKg'],
      [{ wakeTime: '7:00' }, 'profile.wakeTime'],
      [{ wakeTime: '24:00' }, 'profile.wakeTime'],
      [{ bedtime: '23:60' }, 'profile.bedtime'],
      [{ cutoffMinutesBeforeBed: -1 }, 'profile.cutoffMinutesBeforeBed'],
      [{ cutoffMinutesBeforeBed: 361 }, 'profile.cutoffMinutesBeforeBed'],
      [{ primaryContainerMl: 49 }, 'profile.primaryContainerMl'],
      [{ primaryContainerMl: 5001 }, 'profile.primaryContainerMl'],
      [{ streakFreezes: -1 }, 'profile.streakFreezes'],
      [{ streakFreezes: 1.2 }, 'profile.streakFreezes'],
      [{ isPro: 'yes' }, 'profile.isPro'],
      [{ onboardingCompleted: 1 }, 'profile.onboardingCompleted'],
      [{ themeMode: 'midnight' }, 'profile.themeMode'],
      [{ tankTheme: 'lava' }, 'profile.tankTheme'],
      [{ soundPack: 'ocean_drum' }, 'profile.soundPack'],
      [{ reducedMotion: 'false' }, 'profile.reducedMotion'],
    ];

    for (const [override, fieldName] of cases) {
      const profile = { ...createValidProfile(), ...override };
      const res = parseAndValidateHydraBackup(JSON.stringify(buildPayload({ profile })));
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toContain(fieldName);
      }
    }
  });

  it('validates presets array and detects duplicate or invalid preset entries', () => {
    expect(parseAndValidateHydraBackup(JSON.stringify(buildPayload({ presets: {} })))).toEqual({
      ok: false,
      error: 'Backup is missing a valid presets array.',
    });

    const basePreset: ContainerPreset = {
      id: 'p1',
      label: 'Cup',
      volumeMl: 250,
      beverageType: 'water',
      isPrimary: false,
      sortOrder: 0,
    };

    const invalidCases: Array<[unknown, string]> = [
      [[null], 'presets[0]'],
      [[{ ...basePreset, id: '   ' }], 'presets[0].id'],
      [[basePreset, { ...basePreset }], 'Duplicate preset id'],
      [[{ ...basePreset, label: '' }], 'presets[0].label'],
      [[{ ...basePreset, volumeMl: 0 }], 'presets[0].volumeMl'],
      [[{ ...basePreset, volumeMl: 10001 }], 'presets[0].volumeMl'],
      [[{ ...basePreset, beverageType: 'wine' }], 'presets[0].beverageType'],
      [[{ ...basePreset, isPrimary: 'true' }], 'presets[0].isPrimary'],
      [[{ ...basePreset, sortOrder: -1 }], 'presets[0].sortOrder'],
      [[{ ...basePreset, sortOrder: 0.5 }], 'presets[0].sortOrder'],
    ];

    for (const [presets, expected] of invalidCases) {
      const res = parseAndValidateHydraBackup(JSON.stringify(buildPayload({ presets })));
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toContain(expected);
      }
    }
  });

  it('validates drinkLogs array and rejects duplicates, bad timestamps, volumes, multipliers, sources, and sync IDs', () => {
    expect(parseAndValidateHydraBackup(JSON.stringify(buildPayload({ drinkLogs: 'bad' })))).toEqual({
      ok: false,
      error: 'Backup is missing a valid drinkLogs array.',
    });

    const baseLog: DrinkLog = {
      id: 'l1',
      timestamp: '2027-01-01T10:00:00.000Z',
      beverageType: 'water',
      rawVolumeMl: 300,
      multiplier: 1,
      effectiveVolumeMl: 300,
      source: 'app',
      externalSyncId: null,
    };

    const invalidCases: Array<[unknown, string]> = [
      [[42], 'drinkLogs[0]'],
      [[{ ...baseLog, id: '' }], 'drinkLogs[0].id'],
      [[baseLog, { ...baseLog }], 'Duplicate drink log id'],
      [[{ ...baseLog, timestamp: 'not-a-date' }], 'drinkLogs[0].timestamp'],
      [[{ ...baseLog, timestamp: '1234' }], 'drinkLogs[0].timestamp'],
      [[{ ...baseLog, beverageType: 'energy' }], 'drinkLogs[0].beverageType'],
      [[{ ...baseLog, rawVolumeMl: 0 }], 'drinkLogs[0].rawVolumeMl'],
      [[{ ...baseLog, rawVolumeMl: 10001 }], 'drinkLogs[0].rawVolumeMl'],
      [[{ ...baseLog, multiplier: '1.0' }], 'drinkLogs[0].multiplier'],
      [[{ ...baseLog, effectiveVolumeMl: 300.5 }], 'drinkLogs[0].effectiveVolumeMl'],
      [[{ ...baseLog, source: 'watch' }], 'drinkLogs[0].source'],
      [[{ ...baseLog, externalSyncId: 123 }], 'drinkLogs[0].externalSyncId'],
    ];

    for (const [drinkLogs, expected] of invalidCases) {
      const res = parseAndValidateHydraBackup(JSON.stringify(buildPayload({ drinkLogs })));
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toContain(expected);
      }
    }
  });

  it('validates reminderState strictly including nullable fields', () => {
    expect(
      parseAndValidateHydraBackup(JSON.stringify(buildPayload({ reminderState: [] })))
    ).toEqual({
      ok: false,
      error: 'Backup is missing a valid reminderState object.',
    });

    const invalidCases: Array<[Record<string, unknown>, string]> = [
      [{ consecutiveIgnores: -1 }, 'reminderState.consecutiveIgnores'],
      [{ intervalMultiplier: 0 }, 'reminderState.intervalMultiplier'],
      [{ pausedUntilWindow: 'midnight' }, 'reminderState.pausedUntilWindow'],
      [{ snoozeUntil: 'bad-time' }, 'reminderState.snoozeUntil'],
      [{ lastScheduledAt: 12345 }, 'reminderState.lastScheduledAt'],
      [{ lastReason: 'unknown_reason' }, 'reminderState.lastReason'],
    ];

    for (const [override, expected] of invalidCases) {
      const reminderState = { ...createValidReminderState(), ...override };
      const res = parseAndValidateHydraBackup(JSON.stringify(buildPayload({ reminderState })));
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toContain(expected);
      }
    }
  });
});
