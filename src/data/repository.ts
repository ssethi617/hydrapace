import { asc, desc, eq, gte } from 'drizzle-orm';
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type {
  BeverageType,
  ContainerPreset,
  DrinkLog,
  HydraBackupPayloadV1,
  LogSource,
  PacingWindowName,
  ReminderReason,
  SoundPack,
  TankTheme,
  ThemeMode,
  UnitPreference,
  UserProfile,
} from '@/domain';
import { DEFAULT_REMINDER_STATE, DEFAULT_USER_PROFILE, createDefaultPresets } from './defaults';
import type { HydraRepository, ReminderStateRecord } from './repository.types';
import {
  containerPresetsTable,
  drinkLogsTable,
  reminderStateTable,
  userProfileTable,
} from './schema';
import type * as schema from './schema';

export type DrizzleSqliteDb = BaseSQLiteDatabase<'sync' | 'async', unknown, typeof schema>;

function isUnit(value: string): value is UnitPreference {
  return value === 'ml' || value === 'oz';
}

function isThemeMode(value: string): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

function isTankTheme(value: string): value is TankTheme {
  return value === 'reef' || value === 'glacier' || value === 'zen';
}

function isSoundPack(value: string): value is SoundPack {
  return (
    value === 'crystal_stream' ||
    value === 'glacier_ice' ||
    value === 'raindrop' ||
    value === 'quiet'
  );
}

function isBeverageType(value: string): value is BeverageType {
  return (
    value === 'water' ||
    value === 'electrolytes' ||
    value === 'milk' ||
    value === 'tea' ||
    value === 'coffee' ||
    value === 'juice' ||
    value === 'soda' ||
    value === 'alcohol'
  );
}

function isLogSource(value: string): value is LogSource {
  return value === 'app' || value === 'widget' || value === 'notification' || value === 'health_sync';
}

function isPausedWindow(value: string | null): value is PacingWindowName | null {
  return value === null || value === 'morning' || value === 'afternoon' || value === 'evening';
}

function isReminderReason(value: string | null): value is ReminderReason | null {
  return (
    value === null ||
    value === 'window_pacing' ||
    value === 'backoff_paused_until_next_window' ||
    value === 'snoozed' ||
    value === 'window_target_met_wait_next' ||
    value === 'goal_met' ||
    value === 'cutoff_reached' ||
    value === 'sleep_window' ||
    value === 'next_morning_wakeup'
  );
}

function mapProfileRow(row: typeof userProfileTable.$inferSelect): UserProfile {
  return {
    id: row.id,
    unit: isUnit(row.unit) ? row.unit : 'ml',
    weightKg: row.weightKg,
    wakeTime: row.wakeTime,
    bedtime: row.bedtime,
    cutoffMinutesBeforeBed: row.cutoffMinutesBeforeBed,
    primaryContainerMl: row.primaryContainerMl,
    streakFreezes: row.streakFreezes,
    isPro: row.isPro,
    onboardingCompleted: row.onboardingCompleted,
    themeMode: isThemeMode(row.themeMode) ? row.themeMode : 'dark',
    tankTheme: isTankTheme(row.tankTheme) ? row.tankTheme : 'reef',
    soundPack: isSoundPack(row.soundPack) ? row.soundPack : 'crystal_stream',
    reducedMotion: Boolean(row.reducedMotion),
  };
}

function mapDrinkLogRow(row: typeof drinkLogsTable.$inferSelect): DrinkLog {
  return {
    id: row.id,
    timestamp: row.timestamp,
    beverageType: isBeverageType(row.beverageType) ? row.beverageType : 'water',
    rawVolumeMl: row.rawVolumeMl,
    multiplier: row.multiplier,
    effectiveVolumeMl: row.effectiveVolumeMl,
    source: isLogSource(row.source) ? row.source : 'app',
    externalSyncId: row.externalSyncId ?? null,
  };
}

function mapPresetRow(row: typeof containerPresetsTable.$inferSelect): ContainerPreset {
  return {
    id: row.id,
    label: row.label,
    volumeMl: row.volumeMl,
    beverageType: isBeverageType(row.beverageType) ? row.beverageType : 'water',
    isPrimary: row.isPrimary,
    sortOrder: row.sortOrder,
  };
}

function mapReminderStateRow(row: typeof reminderStateTable.$inferSelect): ReminderStateRecord {
  return {
    consecutiveIgnores: row.consecutiveIgnores,
    intervalMultiplier: row.intervalMultiplier,
    pausedUntilWindow: isPausedWindow(row.pausedUntilWindow) ? row.pausedUntilWindow : null,
    snoozeUntil: row.snoozeUntil ?? null,
    lastScheduledAt: row.lastScheduledAt ?? null,
    lastReason: isReminderReason(row.lastReason) ? row.lastReason : null,
  };
}

export function createDrizzleRepository(db: DrizzleSqliteDb): HydraRepository {
  return {
    async getProfile(): Promise<UserProfile> {
      const rows = await db.select().from(userProfileTable).where(eq(userProfileTable.id, 1));
      const existing = rows[0];
      if (existing) {
        return mapProfileRow(existing);
      }
      await db.insert(userProfileTable).values(DEFAULT_USER_PROFILE).onConflictDoNothing();
      return { ...DEFAULT_USER_PROFILE };
    },

    async saveProfile(profile: UserProfile): Promise<UserProfile> {
      const values = { ...profile, id: 1 };
      await db
        .insert(userProfileTable)
        .values(values)
        .onConflictDoUpdate({
          target: userProfileTable.id,
          set: {
            unit: values.unit,
            weightKg: values.weightKg,
            wakeTime: values.wakeTime,
            bedtime: values.bedtime,
            cutoffMinutesBeforeBed: values.cutoffMinutesBeforeBed,
            primaryContainerMl: values.primaryContainerMl,
            streakFreezes: values.streakFreezes,
            isPro: values.isPro,
            onboardingCompleted: values.onboardingCompleted,
            themeMode: values.themeMode,
            tankTheme: values.tankTheme,
            soundPack: values.soundPack,
            reducedMotion: values.reducedMotion,
          },
        });
      return values;
    },

    async getPresets(): Promise<ContainerPreset[]> {
      const rows = await db
        .select()
        .from(containerPresetsTable)
        .orderBy(asc(containerPresetsTable.sortOrder));
      if (rows.length > 0) {
        return rows.map(mapPresetRow);
      }
      const seeded = createDefaultPresets(DEFAULT_USER_PROFILE.primaryContainerMl);
      for (const preset of seeded) {
        await db.insert(containerPresetsTable).values(preset).onConflictDoNothing();
      }
      return seeded;
    },

    async savePresets(presets: ContainerPreset[]): Promise<ContainerPreset[]> {
      await db.delete(containerPresetsTable);
      for (let i = 0; i < presets.length; i += 1) {
        const preset = presets[i];
        if (!preset) continue;
        await db.insert(containerPresetsTable).values({ ...preset, sortOrder: i });
      }
      return presets.map((preset, idx) => ({ ...preset, sortOrder: idx }));
    },

    async listDrinkLogs(sinceIso?: string): Promise<DrinkLog[]> {
      const rows = sinceIso
        ? await db
            .select()
            .from(drinkLogsTable)
            .where(gte(drinkLogsTable.timestamp, sinceIso))
            .orderBy(desc(drinkLogsTable.timestamp))
        : await db.select().from(drinkLogsTable).orderBy(desc(drinkLogsTable.timestamp));
      return rows.map(mapDrinkLogRow);
    },

    async insertDrinkLog(log: DrinkLog): Promise<DrinkLog> {
      await db.insert(drinkLogsTable).values(log).onConflictDoNothing();
      return log;
    },

    async updateDrinkLog(log: DrinkLog): Promise<DrinkLog> {
      await db
        .update(drinkLogsTable)
        .set({
          timestamp: log.timestamp,
          beverageType: log.beverageType,
          rawVolumeMl: log.rawVolumeMl,
          multiplier: log.multiplier,
          effectiveVolumeMl: log.effectiveVolumeMl,
          source: log.source,
          externalSyncId: log.externalSyncId,
        })
        .where(eq(drinkLogsTable.id, log.id));
      return log;
    },

    async deleteDrinkLog(id: string): Promise<void> {
      await db.delete(drinkLogsTable).where(eq(drinkLogsTable.id, id));
    },

    async setDrinkLogExternalSyncId(id: string, externalSyncId: string): Promise<void> {
      await db
        .update(drinkLogsTable)
        .set({ externalSyncId })
        .where(eq(drinkLogsTable.id, id));
    },

    async getReminderState(): Promise<ReminderStateRecord> {
      const rows = await db.select().from(reminderStateTable).where(eq(reminderStateTable.id, 1));
      const existing = rows[0];
      if (existing) {
        return mapReminderStateRow(existing);
      }
      await db
        .insert(reminderStateTable)
        .values({ id: 1, ...DEFAULT_REMINDER_STATE })
        .onConflictDoNothing();
      return { ...DEFAULT_REMINDER_STATE };
    },

    async saveReminderState(state: ReminderStateRecord): Promise<ReminderStateRecord> {
      await db
        .insert(reminderStateTable)
        .values({ id: 1, ...state })
        .onConflictDoUpdate({
          target: reminderStateTable.id,
          set: {
            consecutiveIgnores: state.consecutiveIgnores,
            intervalMultiplier: state.intervalMultiplier,
            pausedUntilWindow: state.pausedUntilWindow,
            snoozeUntil: state.snoozeUntil,
            lastScheduledAt: state.lastScheduledAt,
            lastReason: state.lastReason,
          },
        });
      return state;
    },

    async replaceAllFromBackup(payload: HydraBackupPayloadV1): Promise<void> {
      const profileValues = {
        ...payload.profile,
        id: 1,
        onboardingCompleted: true,
      };
      const prevProfiles = await db.select().from(userProfileTable).where(eq(userProfileTable.id, 1));
      const prevPresets = await db
        .select()
        .from(containerPresetsTable)
        .orderBy(asc(containerPresetsTable.sortOrder));
      const prevLogs = await db
        .select()
        .from(drinkLogsTable)
        .orderBy(desc(drinkLogsTable.timestamp));
      const prevReminders = await db
        .select()
        .from(reminderStateTable)
        .where(eq(reminderStateTable.id, 1));

      try {
        await db.delete(drinkLogsTable);
        await db.delete(containerPresetsTable);
        await db.delete(reminderStateTable);
        await db.delete(userProfileTable);

        await db.insert(userProfileTable).values(profileValues);
        const nextPresets =
          payload.presets.length > 0
            ? payload.presets
            : createDefaultPresets(profileValues.primaryContainerMl);
        for (let i = 0; i < nextPresets.length; i += 1) {
          const preset = nextPresets[i];
          if (!preset) continue;
          await db.insert(containerPresetsTable).values({ ...preset, sortOrder: i });
        }
        for (const log of payload.drinkLogs) {
          await db.insert(drinkLogsTable).values(log).onConflictDoNothing();
        }
        await db.insert(reminderStateTable).values({ id: 1, ...payload.reminderState });
      } catch (err) {
        // Best-effort rollback to previous state if any insert fails.
        await db.delete(drinkLogsTable);
        await db.delete(containerPresetsTable);
        await db.delete(reminderStateTable);
        await db.delete(userProfileTable);
        if (prevProfiles[0]) {
          await db.insert(userProfileTable).values(prevProfiles[0]).onConflictDoNothing();
        }
        for (const preset of prevPresets) {
          await db.insert(containerPresetsTable).values(preset).onConflictDoNothing();
        }
        for (const log of prevLogs) {
          await db.insert(drinkLogsTable).values(log).onConflictDoNothing();
        }
        if (prevReminders[0]) {
          await db.insert(reminderStateTable).values(prevReminders[0]).onConflictDoNothing();
        }
        throw err;
      }
    },

    async clearAllData(): Promise<void> {
      await db.delete(drinkLogsTable);
      await db.delete(containerPresetsTable);
      await db.delete(reminderStateTable);
      await db.delete(userProfileTable);
    },
  };
}
