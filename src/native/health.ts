import { Platform } from 'react-native';
import AppleHealthKit, { type HealthKitPermissions } from 'react-native-health';
import {
  initialize as initHealthConnect,
  insertRecords,
  readRecords,
  requestPermission,
} from 'react-native-health-connect';

import {
  APP_BUNDLE_ID,
  filterInboundHealthRecords,
  selectOutboundUnsyncedLogs,
  type DrinkLog,
  type InboundHealthRecord,
} from '@/domain';
import type { HydraRepository } from '@/data/repository.types';
import type { HealthSyncSummary } from './types';

function makeSyncLogId(): string {
  return `hs-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export async function requestHealthPermissions(): Promise<boolean> {
  if (Platform.OS === 'ios') {
    const permissions: HealthKitPermissions = {
      permissions: {
        read: [
          AppleHealthKit.Constants.Permissions.Water,
          AppleHealthKit.Constants.Permissions.Workout,
        ],
        write: [AppleHealthKit.Constants.Permissions.Water],
      },
    };
    return new Promise((resolve) => {
      AppleHealthKit.initHealthKit(permissions, (err) => {
        resolve(!err);
      });
    });
  }

  if (Platform.OS === 'android') {
    try {
      const ok = await initHealthConnect();
      if (!ok) return false;
      const granted = await requestPermission([
        { accessType: 'read', recordType: 'Hydration' },
        { accessType: 'write', recordType: 'Hydration' },
        { accessType: 'read', recordType: 'ExerciseSession' },
      ]);
      return granted.length > 0;
    } catch {
      return false;
    }
  }

  return false;
}

export async function runTwoWayHealthSync(
  repo: HydraRepository,
  existingLogs: ReadonlyArray<DrinkLog>,
  now = new Date()
): Promise<HealthSyncSummary> {
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const outbound = selectOutboundUnsyncedLogs(existingLogs);
  let uploadedCount = 0;
  const incoming: InboundHealthRecord[] = [];
  let workoutMinutesToday = 0;

  if (Platform.OS === 'android') {
    try {
      await initHealthConnect();
      if (outbound.length > 0) {
        const ids = await insertRecords(
          outbound.map((log) => ({
            recordType: 'Hydration' as const,
            startTime: log.timestamp,
            endTime: new Date(new Date(log.timestamp).getTime() + 60_000).toISOString(),
            volume: {
              value: log.effectiveVolumeMl / 1000,
              unit: 'liters' as const,
            },
          }))
        );
        for (let i = 0; i < outbound.length; i += 1) {
          const log = outbound[i];
          const extId = ids[i];
          if (log && extId) {
            await repo.setDrinkLogExternalSyncId(log.id, extId);
            uploadedCount += 1;
          }
        }
      }

      const hydrationResp = await readRecords('Hydration', {
        timeRangeFilter: {
          operator: 'between',
          startTime: startOfDay,
          endTime: now.toISOString(),
        },
      });
      for (const rec of hydrationResp.records) {
        const extId = rec.metadata?.id;
        if (!extId) continue;
        incoming.push({
          externalSyncId: extId,
          timestamp: rec.startTime,
          rawVolumeMl: Math.round(rec.volume.inLiters * 1000),
          sourceBundleId: rec.metadata?.dataOrigin ?? 'android.health.connect',
          beverageType: 'water',
        });
      }

      const exerciseResp = await readRecords('ExerciseSession', {
        timeRangeFilter: {
          operator: 'between',
          startTime: startOfDay,
          endTime: now.toISOString(),
        },
      });
      for (const session of exerciseResp.records) {
        const startMs = new Date(session.startTime).getTime();
        const endMs = new Date(session.endTime).getTime();
        if (endMs > startMs) {
          workoutMinutesToday += Math.round((endMs - startMs) / 60_000);
        }
      }
    } catch {
      // Offline or missing Health Connect permission degrades cleanly without throwing.
    }

    const filtered = filterInboundHealthRecords(incoming, existingLogs, APP_BUNDLE_ID);
    for (const item of filtered.toInsert) {
      await repo.insertDrinkLog({ id: makeSyncLogId(), ...item });
    }
    return {
      syncedAt: now.toISOString(),
      provider: 'Health Connect',
      uploadedCount,
      importedCount: filtered.toInsert.length,
      skippedOwnSource: filtered.skippedOwnSource,
      skippedDuplicate: filtered.skippedDuplicate,
      workoutMinutesToday,
    };
  }

  // iOS HealthKit path
  try {
    for (const log of outbound) {
      const savedId = await new Promise<string | null>((resolve) => {
        AppleHealthKit.saveWater(
          {
            value: log.effectiveVolumeMl / 1000,
            startDate: log.timestamp,
            endDate: new Date(new Date(log.timestamp).getTime() + 60_000).toISOString(),
          },
          (err, result) => {
            if (err) {
              resolve(null);
              return;
            }
            resolve(String(result?.id ?? `${APP_BUNDLE_ID}:${log.id}`));
          }
        );
      });
      if (savedId) {
        await repo.setDrinkLogExternalSyncId(log.id, savedId);
        uploadedCount += 1;
      }
    }

    const samples = await new Promise<InboundHealthRecord[]>((resolve) => {
      AppleHealthKit.getWaterSamples(
        {
          startDate: startOfDay,
          endDate: now.toISOString(),
        },
        (err, results) => {
          if (err || !Array.isArray(results)) {
            resolve([]);
            return;
          }
          resolve(
            results.map((r) => {
              const recordWithSource = r as unknown as { sourceId?: string };
              return {
                externalSyncId: r.id ?? `${r.startDate}-${r.value}`,
                timestamp: r.startDate,
                rawVolumeMl: Math.round(r.value * 1000),
                sourceBundleId: recordWithSource.sourceId ?? 'com.apple.Health',
                beverageType: 'water' as const,
              };
            })
          );
        }
      );
    });
    incoming.push(...samples);

    workoutMinutesToday = await new Promise<number>((resolve) => {
      AppleHealthKit.getAnchoredWorkouts(
        {
          startDate: startOfDay,
          endDate: now.toISOString(),
        },
        (err, results) => {
          if (err || !results?.data) {
            resolve(0);
            return;
          }
          const totalSec = results.data.reduce((sum, w) => sum + (w.duration ?? 0), 0);
          resolve(Math.round(totalSec / 60));
        }
      );
    });
  } catch {
    // Graceful no-op if HealthKit unavailable on simulator.
  }

  const filtered = filterInboundHealthRecords(incoming, existingLogs, APP_BUNDLE_ID);
  for (const item of filtered.toInsert) {
    await repo.insertDrinkLog({ id: makeSyncLogId(), ...item });
  }
  return {
    syncedAt: now.toISOString(),
    provider: 'HealthKit',
    uploadedCount,
    importedCount: filtered.toInsert.length,
    skippedOwnSource: filtered.skippedOwnSource,
    skippedDuplicate: filtered.skippedDuplicate,
    workoutMinutesToday,
  };
}
