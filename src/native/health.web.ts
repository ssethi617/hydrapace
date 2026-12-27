import {
  APP_BUNDLE_ID,
  filterInboundHealthRecords,
  selectOutboundUnsyncedLogs,
  type DrinkLog,
  type InboundHealthRecord,
} from '@/domain';
import type { HydraRepository } from '@/data/repository.types';
import type { HealthSyncSummary } from './types';

export async function requestHealthPermissions(): Promise<boolean> {
  return true;
}

export async function runTwoWayHealthSync(
  repo: HydraRepository,
  existingLogs: ReadonlyArray<DrinkLog>,
  now = new Date()
): Promise<HealthSyncSummary> {
  const outbound = selectOutboundUnsyncedLogs(existingLogs);
  let uploadedCount = 0;

  for (const log of outbound) {
    const extId = `sim-hc-${log.id}`;
    await repo.setDrinkLogExternalSyncId(log.id, extId);
    uploadedCount += 1;
  }

  // Demonstrates real src/domain/sync.ts deduplication:
  // 1 own-source echo (skipped), 1 duplicate external record (skipped on re-sync), 1 genuine external watch log.
  const simulatedInbound: InboundHealthRecord[] = [
    {
      externalSyncId: 'echo-own-record',
      timestamp: now.toISOString(),
      rawVolumeMl: 750,
      sourceBundleId: APP_BUNDLE_ID,
    },
    {
      externalSyncId: 'ext-watch-morning-350',
      timestamp: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9, 15).toISOString(),
      rawVolumeMl: 350,
      sourceBundleId: 'com.apple.Health',
      beverageType: 'water',
    },
  ];

  const updatedLogs = await repo.listDrinkLogs();
  const filtered = filterInboundHealthRecords(simulatedInbound, updatedLogs, APP_BUNDLE_ID);
  for (const entry of filtered.toInsert) {
    await repo.insertDrinkLog({
      id: `hs-${entry.externalSyncId}`,
      ...entry,
    });
  }

  return {
    syncedAt: now.toISOString(),
    provider: 'Health Sync Simulator',
    uploadedCount,
    importedCount: filtered.toInsert.length,
    skippedOwnSource: filtered.skippedOwnSource,
    skippedDuplicate: filtered.skippedDuplicate,
    workoutMinutesToday: 30,
  };
}
