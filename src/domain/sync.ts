import { calculateEffectiveVolumeMl, getBeverageMultiplier } from './beverage';
import type { DrinkLog, HealthSyncFilterResult, InboundHealthRecord } from './types';

export const APP_BUNDLE_ID = 'com.hydrapace.app';

export function filterInboundHealthRecords(
  incoming: ReadonlyArray<InboundHealthRecord>,
  existingLogs: ReadonlyArray<Pick<DrinkLog, 'externalSyncId'>>,
  appBundleId = APP_BUNDLE_ID
): HealthSyncFilterResult {
  const knownSyncIds = new Set<string>();
  for (const existing of existingLogs) {
    if (existing.externalSyncId) {
      knownSyncIds.add(existing.externalSyncId);
    }
  }

  const seenBatchIds = new Set<string>();
  const toInsert: Array<Omit<DrinkLog, 'id'>> = [];
  let skippedOwnSource = 0;
  let skippedDuplicate = 0;
  let skippedInvalid = 0;

  for (const record of incoming) {
    if (record.sourceBundleId === appBundleId) {
      skippedOwnSource += 1;
      continue;
    }

    if (
      !record.externalSyncId ||
      !Number.isFinite(record.rawVolumeMl) ||
      record.rawVolumeMl <= 0
    ) {
      skippedInvalid += 1;
      continue;
    }

    if (knownSyncIds.has(record.externalSyncId) || seenBatchIds.has(record.externalSyncId)) {
      skippedDuplicate += 1;
      continue;
    }

    seenBatchIds.add(record.externalSyncId);
    const beverageType = record.beverageType ?? 'water';
    const rawVolumeMl = Math.round(record.rawVolumeMl);

    toInsert.push({
      timestamp: record.timestamp,
      beverageType,
      rawVolumeMl,
      multiplier: getBeverageMultiplier(beverageType),
      effectiveVolumeMl: calculateEffectiveVolumeMl(rawVolumeMl, beverageType),
      source: 'health_sync',
      externalSyncId: record.externalSyncId,
    });
  }

  return {
    toInsert,
    skippedOwnSource,
    skippedDuplicate,
    skippedInvalid,
  };
}

export function selectOutboundUnsyncedLogs(logs: ReadonlyArray<DrinkLog>): DrinkLog[] {
  return logs.filter(
    (log) =>
      log.source !== 'health_sync' &&
      log.externalSyncId === null &&
      log.effectiveVolumeMl > 0
  );
}
