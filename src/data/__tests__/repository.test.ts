import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';

import { createDrinkLogRecord } from '@/domain/beverage';
import { createDrizzleRepository, type DrizzleSqliteDb } from '@/data/repository';
import * as schema from '@/data/schema';

function createTestRepo() {
  const sqlite = new Database(':memory:');
  const drizzleDir = path.resolve(__dirname, '../../../drizzle');
  const sqlFiles = fs
    .readdirSync(drizzleDir)
    .filter((file) => file.endsWith('.sql'))
    .sort();
  for (const file of sqlFiles) {
    const migrationSql = fs.readFileSync(path.join(drizzleDir, file), 'utf8');
    const statements = migrationSql.split('--> statement-breakpoint');
    for (const stmt of statements) {
      const trimmed = stmt.trim();
      if (trimmed) {
        sqlite.exec(trimmed);
      }
    }
  }
  const db = drizzle(sqlite, { schema });
  const repo = createDrizzleRepository(db as unknown as DrizzleSqliteDb);
  return { sqlite, repo };
}

describe('Drizzle SQLite repository', () => {
  it('seeds and updates user profile and container presets', async () => {
    const { sqlite, repo } = createTestRepo();
    try {
      const profile = await repo.getProfile();
      expect(profile.unit).toBe('ml');
      expect(profile.primaryContainerMl).toBe(750);

      const saved = await repo.saveProfile({
        ...profile,
        unit: 'oz',
        weightKg: 80,
        primaryContainerMl: 900,
        isPro: true,
        onboardingCompleted: true,
        themeMode: 'dark',
      });
      expect(saved.isPro).toBe(true);
      const reloaded = await repo.getProfile();
      expect(reloaded.unit).toBe('oz');
      expect(reloaded.weightKg).toBe(80);
      expect(reloaded.onboardingCompleted).toBe(true);
      expect(reloaded.themeMode).toBe('dark');

      const presets = await repo.getPresets();
      expect(presets.length).toBeGreaterThanOrEqual(4);
      const updated = await repo.savePresets([
        {
          id: 'p1',
          label: 'Hydro Flask',
          volumeMl: 950,
          beverageType: 'water',
          isPrimary: true,
          sortOrder: 0,
        },
      ]);
      expect(updated[0]?.label).toBe('Hydro Flask');
      expect((await repo.getPresets())[0]?.volumeMl).toBe(950);
    } finally {
      sqlite.close();
    }
  });

  it('persists drink logs, deduplicates externalSyncId, updates back-dated entries, and deletes', async () => {
    const { sqlite, repo } = createTestRepo();
    try {
      const morningLog = createDrinkLogRecord({
        id: 'log-1',
        timestamp: '2026-12-27T08:00:00.000Z',
        beverageType: 'water',
        rawVolumeMl: 750,
        source: 'app',
      });
      const coffeeLog = createDrinkLogRecord({
        id: 'log-2',
        timestamp: '2026-12-27T09:30:00.000Z',
        beverageType: 'coffee',
        rawVolumeMl: 250,
        source: 'notification',
        externalSyncId: 'ext-123',
      });
      const dupLog = createDrinkLogRecord({
        id: 'log-3',
        timestamp: '2026-12-27T09:31:00.000Z',
        beverageType: 'water',
        rawVolumeMl: 250,
        source: 'health_sync',
        externalSyncId: 'ext-123',
      });

      await repo.insertDrinkLog(morningLog);
      await repo.insertDrinkLog(coffeeLog);
      await repo.insertDrinkLog(dupLog);

      const all = await repo.listDrinkLogs();
      expect(all).toHaveLength(2);
      expect(all[0]?.id).toBe('log-2');

      const filtered = await repo.listDrinkLogs('2026-12-27T09:00:00.000Z');
      expect(filtered).toHaveLength(1);

      const backDated = createDrinkLogRecord({
        id: 'log-1',
        timestamp: '2026-12-27T07:15:00.000Z',
        beverageType: 'electrolytes',
        rawVolumeMl: 500,
        source: 'app',
      });
      await repo.updateDrinkLog(backDated);
      await repo.setDrinkLogExternalSyncId('log-1', 'ext-out-1');

      const reloaded = await repo.listDrinkLogs();
      const updated = reloaded.find((l) => l.id === 'log-1');
      expect(updated?.effectiveVolumeMl).toBe(575);
      expect(updated?.externalSyncId).toBe('ext-out-1');

      await repo.deleteDrinkLog('log-2');
      expect(await repo.listDrinkLogs()).toHaveLength(1);
    } finally {
      sqlite.close();
    }
  });

  it('persists reminder state, replaces all data from backup, and clears cleanly', async () => {
    const { sqlite, repo } = createTestRepo();
    try {
      const initialState = await repo.getReminderState();
      expect(initialState.consecutiveIgnores).toBe(0);

      await repo.saveReminderState({
        consecutiveIgnores: 2,
        intervalMultiplier: 2,
        pausedUntilWindow: 'afternoon',
        snoozeUntil: null,
        lastScheduledAt: '2026-12-27T13:05:00.000Z',
        lastReason: 'backoff_paused_until_next_window',
      });
      const reloadedState = await repo.getReminderState();
      expect(reloadedState.intervalMultiplier).toBe(2);
      expect(reloadedState.pausedUntilWindow).toBe('afternoon');

      await repo.replaceAllFromBackup({
        version: 1,
        exportedAt: '2027-01-01T12:00:00.000Z',
        profile: {
          id: 1,
          unit: 'oz',
          weightKg: 75,
          wakeTime: '06:30',
          bedtime: '22:30',
          cutoffMinutesBeforeBed: 120,
          primaryContainerMl: 500,
          streakFreezes: 2,
          isPro: true,
          onboardingCompleted: false,
          themeMode: 'dark',
          tankTheme: 'glacier',
          soundPack: 'glacier_ice',
          reducedMotion: true,
        },
        presets: [
          {
            id: 'preset-b1',
            label: 'Tumbler',
            volumeMl: 500,
            beverageType: 'water',
            isPrimary: true,
            sortOrder: 0,
          },
        ],
        drinkLogs: [
          createDrinkLogRecord({
            id: 'backup-log-1',
            timestamp: '2027-01-01T08:00:00.000Z',
            beverageType: 'water',
            rawVolumeMl: 500,
            source: 'app',
          }),
        ],
        reminderState: {
          consecutiveIgnores: 0,
          intervalMultiplier: 1,
          pausedUntilWindow: null,
          snoozeUntil: null,
          lastScheduledAt: null,
          lastReason: null,
        },
      });

      const restoredProfile = await repo.getProfile();
      expect(restoredProfile.onboardingCompleted).toBe(true);
      expect(restoredProfile.tankTheme).toBe('glacier');
      expect(restoredProfile.soundPack).toBe('glacier_ice');
      expect(restoredProfile.reducedMotion).toBe(true);
      expect(await repo.listDrinkLogs()).toHaveLength(1);

      await repo.clearAllData();
      expect(await repo.listDrinkLogs()).toEqual([]);
    } finally {
      sqlite.close();
    }
  });

  it('upgrades a v2.0.0 SQLite database non-destructively to v2.1.0 without losing logs or onboarding state', async () => {
    const sqlite = new Database(':memory:');
    try {
      const drizzleDir = path.resolve(__dirname, '../../../drizzle');
      const sqlFiles = fs
        .readdirSync(drizzleDir)
        .filter((file) => file.endsWith('.sql'))
        .sort();
      expect(sqlFiles.length).toBeGreaterThanOrEqual(2);

      // Apply only 0000 (v2.0.0 schema).
      const v20Sql = fs.readFileSync(path.join(drizzleDir, sqlFiles[0]!), 'utf8');
      for (const stmt of v20Sql.split('--> statement-breakpoint')) {
        const trimmed = stmt.trim();
        if (trimmed) sqlite.exec(trimmed);
      }

      // Seed existing v2.0.0 user data.
      sqlite.exec(`
        INSERT INTO user_profile (id, unit, weight_kg, wake_time, bedtime, cutoff_minutes_before_bed, primary_container_ml, streak_freezes, is_pro, onboarding_completed, theme_mode)
        VALUES (1, 'ml', 78, '07:00', '23:00', 120, 750, 2, 1, 1, 'dark');
        INSERT INTO drink_logs (id, timestamp, beverage_type, raw_volume_ml, multiplier, effective_volume_ml, source, external_sync_id)
        VALUES
          ('existing-1', '2026-12-30T08:00:00.000Z', 'water', 750, 1.0, 750, 'app', NULL),
          ('existing-2', '2026-12-31T09:15:00.000Z', 'electrolytes', 500, 1.15, 575, 'app', NULL);
        INSERT INTO daily_checkins (date, energy_level)
        VALUES ('2026-12-31', 'high');
      `);

      // Apply 0001+ migrations (v2.1.0 schema).
      for (const file of sqlFiles.slice(1)) {
        const upgradeSql = fs.readFileSync(path.join(drizzleDir, file), 'utf8');
        for (const stmt of upgradeSql.split('--> statement-breakpoint')) {
          const trimmed = stmt.trim();
          if (trimmed) sqlite.exec(trimmed);
        }
      }

      const db = drizzle(sqlite, { schema });
      const repo = createDrizzleRepository(db as unknown as DrizzleSqliteDb);

      const profile = await repo.getProfile();
      expect(profile.onboardingCompleted).toBe(true);
      expect(profile.streakFreezes).toBe(2);
      expect(profile.isPro).toBe(true);
      expect(profile.tankTheme).toBe('reef');
      expect(profile.soundPack).toBe('crystal_stream');
      expect(profile.reducedMotion).toBe(false);

      const logs = await repo.listDrinkLogs();
      expect(logs).toHaveLength(2);
      expect(logs.map((l) => l.id).sort()).toEqual(['existing-1', 'existing-2']);

      const tables = sqlite
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'daily_checkins'")
        .all();
      expect(tables).toHaveLength(0);
    } finally {
      sqlite.close();
    }
  });
});
