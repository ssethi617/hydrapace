import {
  APP_BUNDLE_ID,
  filterInboundHealthRecords,
  selectOutboundUnsyncedLogs,
} from '@/domain/sync';
import { createDrinkLogRecord } from '@/domain/beverage';

describe('health sync deduplication domain', () => {
  it('filters out own-source, invalid, already-known, and batch-duplicate records', () => {
    const existing = [
      createDrinkLogRecord({
        id: 'local-1',
        timestamp: '2026-12-27T08:00:00.000Z',
        beverageType: 'water',
        rawVolumeMl: 500,
        source: 'app',
        externalSyncId: 'ext-existing',
      }),
    ];

    const result = filterInboundHealthRecords(
      [
        {
          externalSyncId: 'own-1',
          timestamp: '2026-12-27T09:00:00.000Z',
          rawVolumeMl: 500,
          sourceBundleId: APP_BUNDLE_ID,
        },
        {
          externalSyncId: '',
          timestamp: '2026-12-27T09:05:00.000Z',
          rawVolumeMl: 250,
          sourceBundleId: 'com.apple.Health',
        },
        {
          externalSyncId: 'bad-vol',
          timestamp: '2026-12-27T09:06:00.000Z',
          rawVolumeMl: 0,
          sourceBundleId: 'com.apple.Health',
        },
        {
          externalSyncId: 'ext-existing',
          timestamp: '2026-12-27T08:00:00.000Z',
          rawVolumeMl: 500,
          sourceBundleId: 'com.apple.Health',
        },
        {
          externalSyncId: 'ext-new-1',
          timestamp: '2026-12-27T10:00:00.000Z',
          rawVolumeMl: 350.4,
          sourceBundleId: 'com.strava.app',
          beverageType: 'electrolytes',
        },
        {
          externalSyncId: 'ext-new-1',
          timestamp: '2026-12-27T10:00:00.000Z',
          rawVolumeMl: 350,
          sourceBundleId: 'com.strava.app',
        },
        {
          externalSyncId: 'ext-new-2',
          timestamp: '2026-12-27T11:00:00.000Z',
          rawVolumeMl: 250,
          sourceBundleId: 'com.google.android.apps.fitness',
        },
      ],
      existing
    );

    expect(result.skippedOwnSource).toBe(1);
    expect(result.skippedInvalid).toBe(2);
    expect(result.skippedDuplicate).toBe(2);
    expect(result.toInsert).toHaveLength(2);
    expect(result.toInsert[0]?.beverageType).toBe('electrolytes');
    expect(result.toInsert[0]?.effectiveVolumeMl).toBe(403);
    expect(result.toInsert[0]?.source).toBe('health_sync');
    expect(result.toInsert[1]?.beverageType).toBe('water');
    expect(result.toInsert[1]?.rawVolumeMl).toBe(250);
  });

  it('selects only unsynced positive non-health_sync logs for outbound export', () => {
    const logs = [
      createDrinkLogRecord({
        id: '1',
        timestamp: '2026-12-27T08:00:00.000Z',
        beverageType: 'water',
        rawVolumeMl: 500,
        source: 'app',
      }),
      createDrinkLogRecord({
        id: '2',
        timestamp: '2026-12-27T09:00:00.000Z',
        beverageType: 'water',
        rawVolumeMl: 500,
        source: 'app',
        externalSyncId: 'already-synced',
      }),
      createDrinkLogRecord({
        id: '3',
        timestamp: '2026-12-27T10:00:00.000Z',
        beverageType: 'water',
        rawVolumeMl: 500,
        source: 'health_sync',
      }),
      createDrinkLogRecord({
        id: '4',
        timestamp: '2026-12-27T18:00:00.000Z',
        beverageType: 'alcohol',
        rawVolumeMl: 350,
        source: 'app',
      }),
    ];

    const outbound = selectOutboundUnsyncedLogs(logs);
    expect(outbound.map((l) => l.id)).toEqual(['1']);
  });
});
