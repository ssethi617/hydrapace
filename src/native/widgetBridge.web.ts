import type { BeverageType, WidgetSnapshot } from '@/domain';

export interface PendingWidgetLog {
  id: string;
  timestamp: string;
  rawVolumeMl: number;
  beverageType: BeverageType;
}

export async function syncNativeWidgetSnapshot(_snapshot: WidgetSnapshot): Promise<void> {
  // No native home-screen widget extension on web.
}

export async function consumePendingWidgetLogs(): Promise<PendingWidgetLog[]> {
  return [];
}

export async function requestPinAndroidWidget(): Promise<boolean> {
  return false;
}
