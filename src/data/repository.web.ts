import type { ContainerPreset, DailyCheckin, DrinkLog, UserProfile } from '@/domain';
import { DEFAULT_REMINDER_STATE, DEFAULT_USER_PROFILE, createDefaultPresets } from './defaults';
import type { HydraRepository, ReminderStateRecord } from './repository.types';

const STORAGE_KEY = 'hydrapace_local_store_v1';

interface WebStoreShape {
  profile: UserProfile;
  presets: ContainerPreset[];
  logs: DrinkLog[];
  checkins: DailyCheckin[];
  reminderState: ReminderStateRecord;
}

function createEmptyStore(): WebStoreShape {
  return {
    profile: { ...DEFAULT_USER_PROFILE },
    presets: createDefaultPresets(DEFAULT_USER_PROFILE.primaryContainerMl),
    logs: [],
    checkins: [],
    reminderState: { ...DEFAULT_REMINDER_STATE },
  };
}

function canUseStorage(): boolean {
  return typeof globalThis !== 'undefined' && 'localStorage' in globalThis && Boolean(globalThis.localStorage);
}

let memoryFallback: WebStoreShape = createEmptyStore();

function readStore(): WebStoreShape {
  if (!canUseStorage()) {
    return memoryFallback;
  }
  try {
    const raw = globalThis.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createEmptyStore();
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return createEmptyStore();
    }
    const candidate = parsed as Partial<WebStoreShape>;
    return {
      profile: candidate.profile ?? { ...DEFAULT_USER_PROFILE },
      presets: Array.isArray(candidate.presets) && candidate.presets.length > 0
        ? candidate.presets
        : createDefaultPresets(DEFAULT_USER_PROFILE.primaryContainerMl),
      logs: Array.isArray(candidate.logs) ? candidate.logs : [],
      checkins: Array.isArray(candidate.checkins) ? candidate.checkins : [],
      reminderState: candidate.reminderState ?? { ...DEFAULT_REMINDER_STATE },
    };
  } catch {
    return createEmptyStore();
  }
}

function writeStore(next: WebStoreShape): void {
  memoryFallback = next;
  if (!canUseStorage()) {
    return;
  }
  try {
    globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Quota or private mode failure falls back to in-memory copy cleanly.
  }
}

export function createWebRepository(): HydraRepository {
  return {
    async getProfile(): Promise<UserProfile> {
      return { ...readStore().profile };
    },
    async saveProfile(profile: UserProfile): Promise<UserProfile> {
      const store = readStore();
      const updated = { ...profile, id: 1 };
      writeStore({ ...store, profile: updated });
      return updated;
    },
    async getPresets(): Promise<ContainerPreset[]> {
      return [...readStore().presets].sort((a, b) => a.sortOrder - b.sortOrder);
    },
    async savePresets(presets: ContainerPreset[]): Promise<ContainerPreset[]> {
      const store = readStore();
      const normalized = presets.map((p, idx) => ({ ...p, sortOrder: idx }));
      writeStore({ ...store, presets: normalized });
      return normalized;
    },
    async listDrinkLogs(sinceIso?: string): Promise<DrinkLog[]> {
      const logs = readStore().logs;
      const filtered = sinceIso ? logs.filter((l) => l.timestamp >= sinceIso) : logs;
      return [...filtered].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    },
    async insertDrinkLog(log: DrinkLog): Promise<DrinkLog> {
      const store = readStore();
      const exists = store.logs.some(
        (item) =>
          item.id === log.id ||
          (log.externalSyncId !== null && item.externalSyncId === log.externalSyncId)
      );
      if (!exists) {
        writeStore({ ...store, logs: [log, ...store.logs] });
      }
      return log;
    },
    async updateDrinkLog(log: DrinkLog): Promise<DrinkLog> {
      const store = readStore();
      writeStore({
        ...store,
        logs: store.logs.map((item) => (item.id === log.id ? log : item)),
      });
      return log;
    },
    async deleteDrinkLog(id: string): Promise<void> {
      const store = readStore();
      writeStore({
        ...store,
        logs: store.logs.filter((item) => item.id !== id),
      });
    },
    async setDrinkLogExternalSyncId(id: string, externalSyncId: string): Promise<void> {
      const store = readStore();
      writeStore({
        ...store,
        logs: store.logs.map((item) => (item.id === id ? { ...item, externalSyncId } : item)),
      });
    },
    async listDailyCheckins(sinceDate?: string): Promise<DailyCheckin[]> {
      const checkins = readStore().checkins;
      const filtered = sinceDate ? checkins.filter((c) => c.date >= sinceDate) : checkins;
      return [...filtered].sort((a, b) => a.date.localeCompare(b.date));
    },
    async upsertDailyCheckin(checkin: DailyCheckin): Promise<DailyCheckin> {
      const store = readStore();
      const existingIdx = store.checkins.findIndex((c) => c.date === checkin.date);
      const nextCheckins =
        existingIdx >= 0
          ? store.checkins.map((c, i) => (i === existingIdx ? checkin : c))
          : [...store.checkins, checkin];
      writeStore({ ...store, checkins: nextCheckins });
      return checkin;
    },
    async getReminderState(): Promise<ReminderStateRecord> {
      return { ...readStore().reminderState };
    },
    async saveReminderState(state: ReminderStateRecord): Promise<ReminderStateRecord> {
      const store = readStore();
      writeStore({ ...store, reminderState: { ...state } });
      return { ...state };
    },
    async clearAllData(): Promise<void> {
      writeStore(createEmptyStore());
    },
  };
}
