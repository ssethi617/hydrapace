import { BEVERAGE_TYPES } from './beverage';
import type { BeverageType, HydraDeepLinkAction, LogSource } from './types';

const VALID_SOURCES: readonly LogSource[] = ['app', 'widget', 'notification', 'health_sync'] as const;
const MIN_DEEP_LINK_ML = 50;
const MAX_DEEP_LINK_ML = 3000;

function isBeverageType(value: string): value is BeverageType {
  return (BEVERAGE_TYPES as readonly string[]).includes(value);
}

function isLogSource(value: string): value is LogSource {
  return (VALID_SOURCES as readonly string[]).includes(value);
}

function parseQueryParams(queryString: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!queryString) return result;
  const pairs = queryString.split('&');
  for (const pair of pairs) {
    if (!pair) continue;
    const eqIndex = pair.indexOf('=');
    if (eqIndex < 0) continue;
    const key = decodeURIComponent(pair.slice(0, eqIndex)).trim().toLowerCase();
    const rawVal = decodeURIComponent(pair.slice(eqIndex + 1)).trim().toLowerCase();
    if (key) {
      result[key] = rawVal;
    }
  }
  return result;
}

export function parseHydraDeepLink(url: string): HydraDeepLinkAction | null {
  const trimmed = url.trim();
  if (!trimmed) return null;

  const hashIdx = trimmed.indexOf('#');
  const beforeHash = hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed;
  const questionIdx = beforeHash.indexOf('?');
  const pathPart = questionIdx >= 0 ? beforeHash.slice(0, questionIdx) : beforeHash;
  const queryPart = questionIdx >= 0 ? beforeHash.slice(questionIdx + 1) : '';
  const normalizedPath = pathPart.toLowerCase().replace(/\/+$/, '');

  const isCustomSchemeHistory =
    normalizedPath === 'hydrapace://history' || normalizedPath.startsWith('hydrapace://history/');
  const isExpoPathHistory =
    normalizedPath.endsWith('/history') &&
    (normalizedPath.startsWith('exp://') ||
      normalizedPath.startsWith('exps://') ||
      normalizedPath.startsWith('http://') ||
      normalizedPath.startsWith('https://'));

  if (isCustomSchemeHistory || isExpoPathHistory) {
    return { type: 'history' };
  }

  const isCustomSchemeLog =
    normalizedPath === 'hydrapace://log' || normalizedPath.startsWith('hydrapace://log/');
  const isExpoPathLog =
    normalizedPath.endsWith('/log') &&
    (normalizedPath.startsWith('exp://') ||
      normalizedPath.startsWith('exps://') ||
      normalizedPath.startsWith('http://') ||
      normalizedPath.startsWith('https://'));

  if (!isCustomSchemeLog && !isExpoPathLog) {
    return null;
  }

  const params = parseQueryParams(queryPart);
  const amountRaw = params.amount;
  let amountMl: number | null = null;
  if (amountRaw !== undefined && /^\d+$/.test(amountRaw)) {
    const parsed = Number(amountRaw);
    if (parsed >= MIN_DEEP_LINK_ML && parsed <= MAX_DEEP_LINK_ML) {
      amountMl = parsed;
    }
  }

  const beverageRaw = params.beverage;
  const beverageType: BeverageType =
    beverageRaw && isBeverageType(beverageRaw) ? beverageRaw : 'water';

  const sourceRaw = params.source;
  const source: LogSource = sourceRaw && isLogSource(sourceRaw) ? sourceRaw : 'notification';

  return {
    type: 'log',
    amountMl,
    beverageType,
    source,
  };
}
