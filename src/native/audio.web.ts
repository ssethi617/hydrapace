type SoundAssetKey = 'pour' | 'chime' | 'slosh' | 'ambient';

const QUICK_POUR_DURATION_MS = 480;
const AMBIENT_VOLUME = 0.22;
const POUR_VOLUME = 0.55;
const CHIME_VOLUME = 0.65;
const MAX_SLOSH_VOLUME = 0.45;

let soundEffectsEnabled = true;
let ambientStreamEnabled = false;
let quickPourTimer: ReturnType<typeof setTimeout> | null = null;
const audioCache: Partial<Record<SoundAssetKey, HTMLAudioElement | null>> = {};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function resolveWebAssetUrl(raw: unknown): string | null {
  if (typeof raw === 'string' && raw.length > 0) {
    return raw;
  }
  if (typeof raw === 'object' && raw !== null) {
    if ('default' in raw && typeof raw.default === 'string' && raw.default.length > 0) {
      return raw.default;
    }
    if ('uri' in raw && typeof raw.uri === 'string' && raw.uri.length > 0) {
      return raw.uri;
    }
  }
  return null;
}

function loadAssetUrl(key: SoundAssetKey): string | null {
  try {
    let raw: unknown;
    switch (key) {
      case 'pour':
        raw = require('../../assets/audio/pour.mp3');
        break;
      case 'chime':
        raw = require('../../assets/audio/chime.mp3');
        break;
      case 'slosh':
        raw = require('../../assets/audio/slosh.mp3');
        break;
      case 'ambient':
        raw = require('../../assets/audio/ambient_stream.mp3');
        break;
    }
    return resolveWebAssetUrl(raw);
  } catch {
    return null;
  }
}

function canUseHtmlAudio(): boolean {
  return typeof window !== 'undefined' && typeof Audio !== 'undefined';
}

function getOrCreateElement(
  key: SoundAssetKey,
  loop: boolean,
  volume: number
): HTMLAudioElement | null {
  if (!canUseHtmlAudio()) {
    return null;
  }
  const cached = audioCache[key];
  if (cached !== undefined) {
    return cached;
  }
  const url = loadAssetUrl(key);
  if (!url) {
    audioCache[key] = null;
    return null;
  }
  try {
    const element = new Audio(url);
    element.preload = 'auto';
    element.loop = loop;
    element.volume = clamp(volume, 0, 1);
    audioCache[key] = element;
    return element;
  } catch {
    audioCache[key] = null;
    return null;
  }
}

function safePlayElement(element: HTMLAudioElement, volume: number, rewind: boolean): void {
  try {
    element.volume = clamp(volume, 0, 1);
    if (rewind) {
      element.currentTime = 0;
    }
    const result = element.play();
    if (result && typeof result.catch === 'function') {
      result.catch(() => {
        // Ignore browser autoplay policy rejections silently.
      });
    }
  } catch {
    // Silent fallback.
  }
}

function clearQuickPourTimer(): void {
  if (quickPourTimer !== null) {
    clearTimeout(quickPourTimer);
    quickPourTimer = null;
  }
}

function tryVibrate(durationMs: number | number[]): void {
  try {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    ) {
      navigator.vibrate(durationMs);
    }
  } catch {
    // Silent fallback.
  }
}

export function setSoundEffectsEnabled(enabled: boolean): void {
  soundEffectsEnabled = enabled;
  if (!enabled) {
    stopPourSound();
  }
}

export async function setAmbientStreamEnabled(enabled: boolean): Promise<void> {
  ambientStreamEnabled = enabled;
  if (!canUseHtmlAudio()) {
    return;
  }
  try {
    if (!enabled) {
      const element = audioCache.ambient;
      if (element) {
        element.pause();
      }
      return;
    }
    const element = getOrCreateElement('ambient', true, AMBIENT_VOLUME);
    if (!element || !ambientStreamEnabled) {
      return;
    }
    element.loop = true;
    safePlayElement(element, AMBIENT_VOLUME, false);
  } catch {
    // Silent fallback.
  }
}

export function startPourSound(): void {
  if (!soundEffectsEnabled) {
    return;
  }
  clearQuickPourTimer();
  const element = getOrCreateElement('pour', true, POUR_VOLUME);
  if (!element) {
    return;
  }
  element.loop = true;
  safePlayElement(element, POUR_VOLUME, true);
}

export function stopPourSound(): void {
  clearQuickPourTimer();
  try {
    const element = audioCache.pour;
    if (element) {
      element.pause();
    }
  } catch {
    // Silent fallback.
  }
}

export function playChimeSound(): void {
  if (!soundEffectsEnabled) {
    return;
  }
  const element = getOrCreateElement('chime', false, CHIME_VOLUME);
  if (!element) {
    return;
  }
  element.loop = false;
  safePlayElement(element, CHIME_VOLUME, true);
}

export function playQuickPourAndChime(): void {
  if (!soundEffectsEnabled) {
    return;
  }
  startPourSound();
  quickPourTimer = setTimeout(() => {
    quickPourTimer = null;
    stopPourSound();
    playChimeSound();
  }, QUICK_POUR_DURATION_MS);
}

export function playSloshSound(intensity: number): void {
  if (!soundEffectsEnabled || !Number.isFinite(intensity)) {
    return;
  }
  const clamped = clamp(intensity, 0, 1);
  if (clamped <= 0) {
    return;
  }
  const element = getOrCreateElement('slosh', false, clamped * MAX_SLOSH_VOLUME);
  if (!element) {
    return;
  }
  element.loop = false;
  safePlayElement(element, Math.min(MAX_SLOSH_VOLUME, clamped * MAX_SLOSH_VOLUME), true);
}

export async function triggerPourHapticTick(progressRatio: number): Promise<void> {
  if (!Number.isFinite(progressRatio)) {
    return;
  }
  if (progressRatio >= 1.0) {
    tryVibrate([16, 28, 22]);
  } else if (progressRatio >= 0.85) {
    tryVibrate(24);
  } else if (progressRatio >= 0.45) {
    tryVibrate(14);
  } else {
    tryVibrate(8);
  }
}

export async function triggerRippleHaptic(): Promise<void> {
  tryVibrate(10);
}
