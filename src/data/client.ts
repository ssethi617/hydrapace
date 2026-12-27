import { drizzle } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { openDatabaseSync } from 'expo-sqlite';

import migrations from '../../drizzle/migrations';
import { createDrizzleRepository, type DrizzleSqliteDb } from './repository';
import type { HydraRepository } from './repository.types';
import * as schema from './schema';

let cachedRepoPromise: Promise<HydraRepository> | null = null;

export async function getHydraRepository(): Promise<HydraRepository> {
  if (!cachedRepoPromise) {
    cachedRepoPromise = (async () => {
      const expoDb = openDatabaseSync('hydrapace.db', { enableChangeListener: true });
      const db = drizzle(expoDb, { schema });
      await migrate(db, migrations);
      return createDrizzleRepository(db as unknown as DrizzleSqliteDb);
    })();
  }
  return cachedRepoPromise;
}
