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

  it('stores daily check-ins, reminder state, and clears all data cleanly', async () => {
    const { sqlite, repo } = createTestRepo();
    try {
      await repo.upsertDailyCheckin({ date: '2026-12-26', energyLevel: 'ok' });
      await repo.upsertDailyCheckin({ date: '2026-12-27', energyLevel: 'high' });
      await repo.upsertDailyCheckin({ date: '2026-12-27', energyLevel: 'low' });

      const checkins = await repo.listDailyCheckins('2026-12-27');
      expect(checkins).toEqual([{ date: '2026-12-27', energyLevel: 'low' }]);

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

      await repo.clearAllData();
      expect(await repo.listDrinkLogs()).toEqual([]);
      expect(await repo.listDailyCheckins()).toEqual([]);
    } finally {
      sqlite.close();
    }
  });
});
