import type { SoundPack } from '@/domain';

type ActiveSoundPack = Exclude<SoundPack, 'quiet'>;
type SoundAssetKey = 'pour' | 'chime' | 'slosh' | 'ambient';
type FadeChannel = 'pour' | 'ambient' | 'slosh';

const QUICK_POUR_DURATION_MS = 480;
const AMBIENT_VOLUME = 0.22;
const POUR_VOLUME = 0.55;
const CHIME_VOLUME = 0.65;
const MAX_SLOSH_VOLUME = 0.45;

const FADE_IN_DURATION_MS = 120;
const FADE_IN_STEPS = 5;
const FADE_IN_INTERVAL_MS = Math.round(FADE_IN_DURATION_MS / FADE_IN_STEPS);

const FADE_OUT_DURATION_MS = 180;
const FADE_OUT_STEPS = 6;
const FADE_OUT_INTERVAL_MS = Math.round(FADE_OUT_DURATION_MS / FADE_OUT_STEPS);

const SLOSH_TAIL_START_MS = 420;

let currentSoundPack: SoundPack = 'crystal_stream';
let soundEffectsEnabled = true;
let ambientStreamEnabled = false;
let quickPourTimer: ReturnType<typeof setTimeout> | null = null;
let sloshTailTimer: ReturnType<typeof setTimeout> | null = null;

const fadeTimers: Partial<Record<FadeChannel, ReturnType<typeof setInterval>>> = {};

const packAudioCaches: Record<
  ActiveSoundPack,
  Partial<Record<SoundAssetKey, HTMLAudioElement | null>>
> = {
  crystal_stream: {},
  glacier_ice: {},
  raindrop: {},
};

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

function loadAssetUrl(pack: ActiveSoundPack, key: SoundAssetKey): string | null {
  try {
    let raw: unknown;
    switch (pack) {
      case 'crystal_stream':
        switch (key) {
          case 'pour':
            raw = require('../../assets/audio/crystal_pour.mp3');
            break;
          case 'chime':
            raw = require('../../assets/audio/crystal_chime.mp3');
            break;
          case 'slosh':
            raw = require('../../assets/audio/crystal_slosh.mp3');
            break;
          case 'ambient':
            raw = require('../../assets/audio/crystal_ambient.mp3');
            break;
        }
        break;
      case 'glacier_ice':
        switch (key) {
          case 'pour':
            raw = require('../../assets/audio/glacier_pour.mp3');
            break;
          case 'chime':
            raw = require('../../assets/audio/glacier_chime.mp3');
            break;
          case 'slosh':
            raw = require('../../assets/audio/glacier_slosh.mp3');
            break;
          case 'ambient':
            raw = require('../../assets/audio/glacier_ambient.mp3');
            break;
        }
        break;
      case 'raindrop':
        switch (key) {
          case 'pour':
            raw = require('../../assets/audio/raindrop_pour.mp3');
            break;
          case 'chime':
            raw = require('../../assets/audio/raindrop_chime.mp3');
            break;
          case 'slosh':
            raw = require('../../assets/audio/raindrop_slosh.mp3');
            break;
          case 'ambient':
            raw = require('../../assets/audio/raindrop_ambient.mp3');
            break;
        }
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
  pack: ActiveSoundPack,
  key: SoundAssetKey,
  loop: boolean,
  volume: number
): HTMLAudioElement | null {
  if (!canUseHtmlAudio()) {
    return null;
  }
  const cache = packAudioCaches[pack];
  const cached = cache[key];
  if (cached !== undefined) {
    return cached;
  }
  const url = loadAssetUrl(pack, key);
  if (!url) {
    cache[key] = null;
    return null;
  }
  try {
    const element = new Audio(url);
    element.preload = 'auto';
    element.loop = loop;
    element.volume = clamp(volume, 0, 1);
    cache[key] = element;
    return element;
  } catch {
    cache[key] = null;
    return null;
  }
}

function clearQuickPourTimer(): void {
  if (quickPourTimer !== null) {
    clearTimeout(quickPourTimer);
    quickPourTimer = null;
  }
}

function clearSloshTailTimer(): void {
  if (sloshTailTimer !== null) {
    clearTimeout(sloshTailTimer);
    sloshTailTimer = null;
  }
}

function clearFadeTimer(channel: FadeChannel): void {
  const timer = fadeTimers[channel];
  if (timer !== undefined) {
    clearInterval(timer);
    delete fadeTimers[channel];
  }
}

function clearAllTimers(): void {
  clearQuickPourTimer();
  clearSloshTailTimer();
  clearFadeTimer('pour');
  clearFadeTimer('ambient');
  clearFadeTimer('slosh');
}

function startFadeIn(channel: FadeChannel, element: HTMLAudioElement, targetVolume: number): void {
  clearFadeTimer(channel);
  const target = clamp(targetVolume, 0, 1);
  let step = 1;
  try {
    element.volume = target / FADE_IN_STEPS;
  } catch {
    return;
  }
  fadeTimers[channel] = setInterval(() => {
    step += 1;
    try {
      const nextVol = step >= FADE_IN_STEPS ? target : (target * step) / FADE_IN_STEPS;
      element.volume = clamp(nextVol, 0, 1);
    } catch {
      clearFadeTimer(channel);
      return;
    }
    if (step >= FADE_IN_STEPS) {
      clearFadeTimer(channel);
    }
  }, FADE_IN_INTERVAL_MS);
}

function startFadeOutAndPause(channel: FadeChannel, element: HTMLAudioElement): void {
  clearFadeTimer(channel);
  let startVol = 0;
  try {
    startVol = Number.isFinite(element.volume) ? clamp(element.volume, 0, 1) : 0;
  } catch {
    return;
  }
  if (startVol <= 0.005) {
    try {
      element.volume = 0;
      element.pause();
    } catch {
      // Silent fallback.
    }
    return;
  }
  let step = 0;
  fadeTimers[channel] = setInterval(() => {
    step += 1;
    const remainingRatio = Math.max(0, 1 - step / FADE_OUT_STEPS);
    try {
      element.volume = clamp(startVol * remainingRatio, 0, 1);
      if (step >= FADE_OUT_STEPS) {
        clearFadeTimer(channel);
        element.pause();
      }
    } catch {
      clearFadeTimer(channel);
    }
  }, FADE_OUT_INTERVAL_MS);
}

function pauseAllElements(): void {
  const packs: ActiveSoundPack[] = ['crystal_stream', 'glacier_ice', 'raindrop'];
  const keys: SoundAssetKey[] = ['pour', 'chime', 'slosh', 'ambient'];
  for (const pack of packs) {
    const cache = packAudioCaches[pack];
    for (const key of keys) {
      const element = cache[key];
      if (!element) {
        continue;
      }
      try {
        element.volume = 0;
        element.pause();
      } catch {
        // Silent fallback.
      }
    }
  }
}

function safePlayElement(
  element: HTMLAudioElement,
  volume: number,
  rewind: boolean,
  onStarted?: () => void
): void {
  try {
    element.volume = clamp(volume, 0, 1);
    if (rewind) {
      element.currentTime = 0;
    }
    const result = element.play();
    if (result && typeof result.then === 'function') {
      result
        .then(() => {
          onStarted?.();
        })
        .catch(() => {
          // Ignore browser autoplay policy rejections silently.
        });
    } else {
      onStarted?.();
    }
  } catch {
    // Silent fallback.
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

function getActivePack(): ActiveSoundPack | null {
  return currentSoundPack === 'quiet' ? null : currentSoundPack;
}

export function setSoundPack(pack: SoundPack): void {
  if (pack === currentSoundPack) {
    return;
  }
  clearAllTimers();
  pauseAllElements();
  currentSoundPack = pack;
  if (pack !== 'quiet' && ambientStreamEnabled) {
    void setAmbientStreamEnabled(true);
  }
}

export function setSoundEffectsEnabled(enabled: boolean): void {
  soundEffectsEnabled = enabled;
  if (!enabled) {
    stopPourSound();
    clearSloshTailTimer();
    const pack = getActivePack();
    if (pack) {
      const sloshElement = packAudioCaches[pack].slosh;
      if (sloshElement) {
        startFadeOutAndPause('slosh', sloshElement);
      }
    }
  }
}

export async function setAmbientStreamEnabled(enabled: boolean): Promise<void> {
  ambientStreamEnabled = enabled;
  if (!canUseHtmlAudio()) {
    return;
  }
  try {
    if (!enabled) {
      clearFadeTimer('ambient');
      const pack = getActivePack();
      const element = pack ? packAudioCaches[pack].ambient : undefined;
      if (element) {
        startFadeOutAndPause('ambient', element);
      }
      return;
    }
    const activePack = getActivePack();
    if (!activePack) {
      return;
    }
    const initialVol = AMBIENT_VOLUME / FADE_IN_STEPS;
    const element = getOrCreateElement(activePack, 'ambient', true, initialVol);
    if (!element || !ambientStreamEnabled || currentSoundPack !== activePack) {
      return;
    }
    element.loop = true;
    safePlayElement(element, initialVol, false, () => {
      if (ambientStreamEnabled && currentSoundPack === activePack) {
        startFadeIn('ambient', element, AMBIENT_VOLUME);
      }
    });
  } catch {
    // Silent fallback.
  }
}

export function startPourSound(): void {
  const activePack = getActivePack();
  if (!soundEffectsEnabled || !activePack) {
    return;
  }
  clearQuickPourTimer();
  clearFadeTimer('pour');
  const initialVol = POUR_VOLUME / FADE_IN_STEPS;
  const element = getOrCreateElement(activePack, 'pour', true, initialVol);
  if (!element) {
    return;
  }
  element.loop = true;
  safePlayElement(element, initialVol, true, () => {
    if (soundEffectsEnabled && currentSoundPack === activePack) {
      startFadeIn('pour', element, POUR_VOLUME);
    }
  });
}

export function stopPourSound(): void {
  clearQuickPourTimer();
  clearFadeTimer('pour');
  const activePack = getActivePack();
  if (!activePack) {
    return;
  }
  try {
    const element = packAudioCaches[activePack].pour;
    if (element) {
      startFadeOutAndPause('pour', element);
    }
  } catch {
    // Silent fallback.
  }
}

export function playChimeSound(): void {
  const activePack = getActivePack();
  if (!soundEffectsEnabled || !activePack) {
    return;
  }
  const element = getOrCreateElement(activePack, 'chime', false, CHIME_VOLUME);
  if (!element) {
    return;
  }
  element.loop = false;
  safePlayElement(element, CHIME_VOLUME, true);
}

export function playQuickPourAndChime(): void {
  if (!soundEffectsEnabled || currentSoundPack === 'quiet') {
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
  const activePack = getActivePack();
  if (!soundEffectsEnabled || !activePack || !Number.isFinite(intensity)) {
    return;
  }
  const clamped = clamp(intensity, 0, 1);
  if (clamped <= 0) {
    return;
  }
  clearSloshTailTimer();
  clearFadeTimer('slosh');
  const targetVol = Math.min(MAX_SLOSH_VOLUME, clamped * MAX_SLOSH_VOLUME);
  const element = getOrCreateElement(activePack, 'slosh', false, targetVol);
  if (!element) {
    return;
  }
  element.loop = false;
  safePlayElement(element, targetVol, true, () => {
    if (soundEffectsEnabled && currentSoundPack === activePack) {
      sloshTailTimer = setTimeout(() => {
        sloshTailTimer = null;
        startFadeOutAndPause('slosh', element);
      }, SLOSH_TAIL_START_MS);
    }
  });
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
