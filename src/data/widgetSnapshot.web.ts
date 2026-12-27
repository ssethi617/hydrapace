import type { WidgetSnapshot } from '@/domain';
import { WIDGET_SNAPSHOT_KEY } from './widgetSnapshotBuilder';

export { IOS_APP_GROUP_ID, WIDGET_SNAPSHOT_KEY, buildWidgetSnapshot } from './widgetSnapshotBuilder';

let memorySnapshot: WidgetSnapshot | null = null;

export async function persistWidgetSnapshot(snapshot: WidgetSnapshot): Promise<void> {
  memorySnapshot = snapshot;
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      globalThis.localStorage.setItem(WIDGET_SNAPSHOT_KEY, JSON.stringify(snapshot));
    }
  } catch {
    // Fallback to in-memory snapshot.
  }
}

export async function readWidgetSnapshot(): Promise<WidgetSnapshot | null> {
  if (memorySnapshot) {
    return memorySnapshot;
  }
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      const raw = globalThis.localStorage.getItem(WIDGET_SNAPSHOT_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as WidgetSnapshot;
    }
  } catch {
    return null;
  }
  return null;
}
