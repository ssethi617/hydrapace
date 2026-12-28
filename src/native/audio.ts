import type { AudioMode, AudioPlayer, AudioSource } from 'expo-audio';
import type * as HapticsModule from 'expo-haptics';

interface AudioModuleShape {
  createAudioPlayer: (source?: AudioSource) => AudioPlayer;
  setAudioModeAsync: (mode: Partial<AudioMode>) => Promise<void>;
}

type HapticsModuleShape = Pick<
  typeof HapticsModule,
  'impactAsync' | 'notificationAsync' | 'ImpactFeedbackStyle' | 'NotificationFeedbackType'
>;

type SoundAssetKey = 'pour' | 'chime' | 'slosh' | 'ambient';

const QUICK_POUR_DURATION_MS = 480;
const AMBIENT_VOLUME = 0.22;
const POUR_VOLUME = 0.55;
const CHIME_VOLUME = 0.65;
const MAX_SLOSH_VOLUME = 0.45;

let soundEffectsEnabled = true;
let ambientStreamEnabled = false;
let audioModeConfigured = false;
let quickPourTimer: ReturnType<typeof setTimeout> | null = null;

let cachedAudioModule: AudioModuleShape | null | undefined;
let cachedHapticsModule: HapticsModuleShape | null | undefined;

const playerCache: Partial<Record<SoundAssetKey, AudioPlayer | null>> = {};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function getAudioModule(): AudioModuleShape | null {
  if (cachedAudioModule !== undefined) {
    return cachedAudioModule;
  }
  try {
    const loaded: unknown = require('expo-audio');
    if (
      typeof loaded === 'object' &&
      loaded !== null &&
      'createAudioPlayer' in loaded &&
      typeof loaded.createAudioPlayer === 'function' &&
      'setAudioModeAsync' in loaded &&
      typeof loaded.setAudioModeAsync === 'function'
    ) {
      cachedAudioModule = loaded as AudioModuleShape;
      return cachedAudioModule;
    }
  } catch {
    // Native audio unavailable (e.g., Node/Jest or headless runtime).
  }
  cachedAudioModule = null;
  return null;
}

function getHapticsModule(): HapticsModuleShape | null {
  if (cachedHapticsModule !== undefined) {
    return cachedHapticsModule;
  }
  try {
    const loaded: unknown = require('expo-haptics');
    if (
      typeof loaded === 'object' &&
      loaded !== null &&
      'impactAsync' in loaded &&
      typeof loaded.impactAsync === 'function' &&
      'notificationAsync' in loaded &&
      typeof loaded.notificationAsync === 'function' &&
      'ImpactFeedbackStyle' in loaded &&
      'NotificationFeedbackType' in loaded
    ) {
      cachedHapticsModule = loaded as HapticsModuleShape;
      return cachedHapticsModule;
    }
  } catch {
    // Haptics unavailable.
  }
  cachedHapticsModule = null;
  return null;
}

function isAudioSource(value: unknown): value is Exclude<AudioSource, null> {
  return (
    typeof value === 'number' ||
    typeof value === 'string' ||
    (typeof value === 'object' && value !== null)
  );
}

function loadAssetSource(key: SoundAssetKey): Exclude<AudioSource, null> | null {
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
    return isAudioSource(raw) ? raw : null;
  } catch {
    return null;
  }
}

async function ensureAudioModeAsync(): Promise<void> {
  if (audioModeConfigured) {
    return;
  }
  const audioMod = getAudioModule();
  if (!audioMod) {
    return;
  }
  try {
    await audioMod.setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      interruptionMode: 'mixWithOthers',
      allowsRecording: false,
      shouldRouteThroughEarpiece: false,
    });
    audioModeConfigured = true;
  } catch {
    // Silent fallback when audio session configuration fails.
  }
}

function getOrCreatePlayer(key: SoundAssetKey, loop: boolean, volume: number): AudioPlayer | null {
  const existing = playerCache[key];
  if (existing !== undefined) {
    return existing;
  }
  const audioMod = getAudioModule();
  const source = loadAssetSource(key);
  if (!audioMod || source === null) {
    playerCache[key] = null;
    return null;
  }
  try {
    const player = audioMod.createAudioPlayer(source);
    player.loop = loop;
    player.volume = clamp(volume, 0, 1);
    playerCache[key] = player;
    return player;
  } catch {
    playerCache[key] = null;
    return null;
  }
}

function clearQuickPourTimer(): void {
  if (quickPourTimer !== null) {
    clearTimeout(quickPourTimer);
    quickPourTimer = null;
  }
}

function safeRewindAndPlay(player: AudioPlayer, volume: number): void {
  try {
    player.volume = clamp(volume, 0, 1);
    const maybePromise: unknown = player.seekTo(0);
    if (
      typeof maybePromise === 'object' &&
      maybePromise !== null &&
      'then' in maybePromise &&
      typeof maybePromise.then === 'function'
    ) {
      Promise.resolve(maybePromise)
        .then(() => {
          try {
            player.play();
          } catch {
            // Silent fallback.
          }
        })
        .catch(() => {
          try {
            player.play();
          } catch {
            // Silent fallback.
          }
        });
    } else {
      player.play();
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
  try {
    if (!enabled) {
      const player = playerCache.ambient;
      if (player) {
        player.pause();
      }
      return;
    }

    await ensureAudioModeAsync();
    // Re-check in case user toggled off while awaiting audio session configuration.
    if (!ambientStreamEnabled) {
      return;
    }
    const player = getOrCreatePlayer('ambient', true, AMBIENT_VOLUME);
    if (!player) {
      return;
    }
    player.loop = true;
    player.volume = AMBIENT_VOLUME;
    player.play();
  } catch {
    // Silent fallback if ambient playback fails.
  }
}

export function startPourSound(): void {
  if (!soundEffectsEnabled) {
    return;
  }
  clearQuickPourTimer();
  void ensureAudioModeAsync();
  const player = getOrCreatePlayer('pour', true, POUR_VOLUME);
  if (!player) {
    return;
  }
  try {
    player.loop = true;
    safeRewindAndPlay(player, POUR_VOLUME);
  } catch {
    // Silent fallback.
  }
}

export function stopPourSound(): void {
  clearQuickPourTimer();
  try {
    const player = playerCache.pour;
    if (player) {
      player.pause();
    }
  } catch {
    // Silent fallback.
  }
}

export function playChimeSound(): void {
  if (!soundEffectsEnabled) {
    return;
  }
  void ensureAudioModeAsync();
  const player = getOrCreatePlayer('chime', false, CHIME_VOLUME);
  if (!player) {
    return;
  }
  try {
    player.loop = false;
    safeRewindAndPlay(player, CHIME_VOLUME);
  } catch {
    // Silent fallback.
  }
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
  void ensureAudioModeAsync();
  const player = getOrCreatePlayer('slosh', false, clamped * MAX_SLOSH_VOLUME);
  if (!player) {
    return;
  }
  try {
    player.loop = false;
    safeRewindAndPlay(player, Math.min(MAX_SLOSH_VOLUME, clamped * MAX_SLOSH_VOLUME));
  } catch {
    // Silent fallback.
  }
}

export async function triggerPourHapticTick(progressRatio: number): Promise<void> {
  const haptics = getHapticsModule();
  if (!haptics || !Number.isFinite(progressRatio)) {
    return;
  }
  try {
    if (progressRatio >= 1.0) {
      await haptics.notificationAsync(haptics.NotificationFeedbackType.Success);
    } else if (progressRatio >= 0.85) {
      await haptics.impactAsync(haptics.ImpactFeedbackStyle.Heavy);
    } else if (progressRatio >= 0.45) {
      await haptics.impactAsync(haptics.ImpactFeedbackStyle.Medium);
    } else {
      await haptics.impactAsync(haptics.ImpactFeedbackStyle.Light);
    }
  } catch {
    // Silent fallback on devices without haptic engine.
  }
}

export async function triggerRippleHaptic(): Promise<void> {
  const haptics = getHapticsModule();
  if (!haptics) {
    return;
  }
  try {
    await haptics.impactAsync(haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Silent fallback.
  }
}
