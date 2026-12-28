import Storage from 'expo-sqlite/kv-store';

import type { WidgetSnapshot } from '@/domain';
import { syncNativeWidgetSnapshot } from '@/native/widgetBridge';
import { WIDGET_SNAPSHOT_KEY } from './widgetSnapshotBuilder';

export { IOS_APP_GROUP_ID, WIDGET_SNAPSHOT_KEY, buildWidgetSnapshot } from './widgetSnapshotBuilder';

let cachedSnapshot: WidgetSnapshot | null = null;

export async function persistWidgetSnapshot(snapshot: WidgetSnapshot): Promise<void> {
  cachedSnapshot = snapshot;
  try {
    await Storage.setItem(WIDGET_SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    // Shared native extension sync will retry on next foreground/log event.
  }
  try {
    await syncNativeWidgetSnapshot(snapshot);
  } catch {
    // Native widget bridge is optional (unavailable on web/tests/older shells).
  }
}

export async function readWidgetSnapshot(): Promise<WidgetSnapshot | null> {
  if (cachedSnapshot) {
    return cachedSnapshot;
  }
  try {
    const raw = await Storage.getItem(WIDGET_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    return parsed as WidgetSnapshot;
  } catch {
    return null;
  }
}
