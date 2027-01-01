import { BEVERAGE_TYPES, type BeverageType, type WidgetSnapshot } from '@/domain';

export interface PendingWidgetLog {
  id: string;
  timestamp: string;
  rawVolumeMl: number;
  beverageType: BeverageType;
}

interface HydraPaceWidgetBridgeNative {
  syncSnapshot?: (snapshotJson: string) => Promise<void> | void;
  consumePendingLogs?: () => Promise<unknown> | unknown;
  requestPinWidget?: () => Promise<boolean> | boolean;
}

const BEVERAGE_TYPE_SET: ReadonlySet<string> = new Set(BEVERAGE_TYPES);

function isBeverageType(value: string): value is BeverageType {
  return BEVERAGE_TYPE_SET.has(value);
}

function isPendingWidgetLog(value: unknown): value is PendingWidgetLog {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  if (
    !('id' in value) ||
    !('timestamp' in value) ||
    !('rawVolumeMl' in value) ||
    !('beverageType' in value)
  ) {
    return false;
  }
  const { id, timestamp, rawVolumeMl, beverageType } = value;
  return (
    typeof id === 'string' &&
    id.length > 0 &&
    typeof timestamp === 'string' &&
    timestamp.length > 0 &&
    typeof rawVolumeMl === 'number' &&
    Number.isFinite(rawVolumeMl) &&
    rawVolumeMl > 0 &&
    typeof beverageType === 'string' &&
    isBeverageType(beverageType)
  );
}

function getWidgetBridge(): HydraPaceWidgetBridgeNative | null {
  try {
    const reactNative: unknown = require('react-native');
    if (
      typeof reactNative === 'object' &&
      reactNative !== null &&
      'NativeModules' in reactNative &&
      typeof reactNative.NativeModules === 'object' &&
      reactNative.NativeModules !== null &&
      'HydraPaceWidgetBridge' in reactNative.NativeModules
    ) {
      const bridge = reactNative.NativeModules.HydraPaceWidgetBridge;
      if (typeof bridge === 'object' && bridge !== null) {
        return bridge as HydraPaceWidgetBridgeNative;
      }
    }
  } catch {
    // NativeModules unavailable in Node/Jest or headless runtimes.
  }
  return null;
}

export async function syncNativeWidgetSnapshot(snapshot: WidgetSnapshot): Promise<void> {
  const bridge = getWidgetBridge();
  if (!bridge || typeof bridge.syncSnapshot !== 'function') {
    return;
  }
  try {
    await bridge.syncSnapshot(JSON.stringify(snapshot));
  } catch {
    // Ignore bridge failures; next foreground/log event will retry sync.
  }
}

export async function consumePendingWidgetLogs(): Promise<PendingWidgetLog[]> {
  const bridge = getWidgetBridge();
  if (!bridge || typeof bridge.consumePendingLogs !== 'function') {
    return [];
  }
  try {
    const raw = await bridge.consumePendingLogs();
    if (typeof raw !== 'string' || raw.length === 0) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    const valid: PendingWidgetLog[] = [];
    for (const item of parsed) {
      if (isPendingWidgetLog(item)) {
        valid.push(item);
      }
    }
    return valid;
  } catch {
    return [];
  }
}

export async function requestPinAndroidWidget(): Promise<boolean> {
  const bridge = getWidgetBridge();
  if (!bridge || typeof bridge.requestPinWidget !== 'function') {
    return false;
  }
  try {
    const result = await bridge.requestPinWidget();
    return result === true;
  } catch {
    return false;
  }
}
