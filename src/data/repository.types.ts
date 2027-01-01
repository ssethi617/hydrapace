import type {
  BackoffState,
  ContainerPreset,
  DrinkLog,
  HydraBackupPayloadV1,
  PacingWindowName,
  ReminderReason,
  UserProfile,
} from '@/domain';

export interface ReminderStateRecord extends BackoffState {
  snoozeUntil: string | null;
  lastScheduledAt: string | null;
  lastReason: ReminderReason | null;
}

export interface HydraRepository {
  getProfile(): Promise<UserProfile>;
  saveProfile(profile: UserProfile): Promise<UserProfile>;
  getPresets(): Promise<ContainerPreset[]>;
  savePresets(presets: ContainerPreset[]): Promise<ContainerPreset[]>;
  listDrinkLogs(sinceIso?: string): Promise<DrinkLog[]>;
  insertDrinkLog(log: DrinkLog): Promise<DrinkLog>;
  updateDrinkLog(log: DrinkLog): Promise<DrinkLog>;
  deleteDrinkLog(id: string): Promise<void>;
  setDrinkLogExternalSyncId(id: string, externalSyncId: string): Promise<void>;
  getReminderState(): Promise<ReminderStateRecord>;
  saveReminderState(state: ReminderStateRecord): Promise<ReminderStateRecord>;
  replaceAllFromBackup(payload: HydraBackupPayloadV1): Promise<void>;
  clearAllData(): Promise<void>;
}

export type ValidPausedWindow = PacingWindowName | null;
