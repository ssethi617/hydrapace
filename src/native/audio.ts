import type { AudioMode, AudioPlayer, AudioSource } from 'expo-audio';
import type * as HapticsModule from 'expo-haptics';

import type { SoundPack } from '@/domain';

interface AudioModuleShape {
  createAudioPlayer: (source?: AudioSource) => AudioPlayer;
  setAudioModeAsync: (mode: Partial<AudioMode>) => Promise<void>;
}

type HapticsModuleShape = Pick<
  typeof HapticsModule,
  'impactAsync' | 'notificationAsync' | 'ImpactFeedbackStyle' | 'NotificationFeedbackType'
>;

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
let audioModeConfigured = false;
let ambientRequestSeq = 0;

let quickPourTimer: ReturnType<typeof setTimeout> | null = null;
let sloshTailTimer: ReturnType<typeof setTimeout> | null = null;

const fadeTimers: Partial<Record<FadeChannel, ReturnType<typeof setInterval>>> = {};

let cachedAudioModule: AudioModuleShape | null | undefined;
let cachedHapticsModule: HapticsModuleShape | null | undefined;

const packPlayerCaches: Record<
  ActiveSoundPack,
  Partial<Record<SoundAssetKey, AudioPlayer | null>>
> = {
  crystal_stream: {},
  glacier_ice: {},
  raindrop: {},
};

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

function loadAssetSource(
  pack: ActiveSoundPack,
  key: SoundAssetKey
): Exclude<AudioSource, null> | null {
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

function getOrCreatePlayer(
  pack: ActiveSoundPack,
  key: SoundAssetKey,
  loop: boolean,
  volume: number
): AudioPlayer | null {
  const cache = packPlayerCaches[pack];
  const existing = cache[key];
  if (existing !== undefined) {
    return existing;
  }
  const audioMod = getAudioModule();
  const source = loadAssetSource(pack, key);
  if (!audioMod || source === null) {
    cache[key] = null;
    return null;
  }
  try {
    const player = audioMod.createAudioPlayer(source);
    player.loop = loop;
    player.volume = clamp(volume, 0, 1);
    cache[key] = player;
    return player;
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

function startFadeIn(channel: FadeChannel, player: AudioPlayer, targetVolume: number): void {
  clearFadeTimer(channel);
  const target = clamp(targetVolume, 0, 1);
  let step = 1;
  try {
    player.volume = target / FADE_IN_STEPS;
  } catch {
    return;
  }
  fadeTimers[channel] = setInterval(() => {
    step += 1;
    try {
      const nextVol = step >= FADE_IN_STEPS ? target : (target * step) / FADE_IN_STEPS;
      player.volume = clamp(nextVol, 0, 1);
    } catch {
      clearFadeTimer(channel);
      return;
    }
    if (step >= FADE_IN_STEPS) {
      clearFadeTimer(channel);
    }
  }, FADE_IN_INTERVAL_MS);
}

function startFadeOutAndPause(channel: FadeChannel, player: AudioPlayer): void {
  clearFadeTimer(channel);
  let startVol = 0;
  try {
    startVol = Number.isFinite(player.volume) ? clamp(player.volume, 0, 1) : 0;
  } catch {
    return;
  }
  if (startVol <= 0.005) {
    try {
      player.volume = 0;
      player.pause();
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
      player.volume = clamp(startVol * remainingRatio, 0, 1);
      if (step >= FADE_OUT_STEPS) {
        clearFadeTimer(channel);
        player.pause();
      }
    } catch {
      clearFadeTimer(channel);
    }
  }, FADE_OUT_INTERVAL_MS);
}

function pauseAllPlayers(): void {
  const packs: ActiveSoundPack[] = ['crystal_stream', 'glacier_ice', 'raindrop'];
  const keys: SoundAssetKey[] = ['pour', 'chime', 'slosh', 'ambient'];
  for (const pack of packs) {
    const cache = packPlayerCaches[pack];
    for (const key of keys) {
      const player = cache[key];
      if (!player) {
        continue;
      }
      try {
        player.volume = 0;
        player.pause();
      } catch {
        // Silent fallback.
      }
    }
  }
}

function safeRewindAndPlay(
  player: AudioPlayer,
  initialVolume: number,
  onStarted?: () => void
): void {
  try {
    player.volume = clamp(initialVolume, 0, 1);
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
            onStarted?.();
          } catch {
            // Silent fallback.
          }
        })
        .catch(() => {
          try {
            player.play();
            onStarted?.();
          } catch {
            // Silent fallback.
          }
        });
    } else {
      player.play();
      onStarted?.();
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
  ambientRequestSeq += 1;
  clearAllTimers();
  pauseAllPlayers();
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
      const sloshPlayer = packPlayerCaches[pack].slosh;
      if (sloshPlayer) {
        startFadeOutAndPause('slosh', sloshPlayer);
      }
    }
  }
}

export async function setAmbientStreamEnabled(enabled: boolean): Promise<void> {
  ambientStreamEnabled = enabled;
  const seq = ++ambientRequestSeq;
  try {
    if (!enabled) {
      clearFadeTimer('ambient');
      const pack = getActivePack();
      const player = pack ? packPlayerCaches[pack].ambient : undefined;
      if (player) {
        startFadeOutAndPause('ambient', player);
      }
      return;
    }

    const activePack = getActivePack();
    if (!activePack) {
      return;
    }

    await ensureAudioModeAsync();
    if (seq !== ambientRequestSeq || !ambientStreamEnabled || currentSoundPack !== activePack) {
      return;
    }
    const player = getOrCreatePlayer(activePack, 'ambient', true, AMBIENT_VOLUME / FADE_IN_STEPS);
    if (!player) {
      return;
    }
    player.loop = true;
    player.volume = AMBIENT_VOLUME / FADE_IN_STEPS;
    player.play();
    startFadeIn('ambient', player, AMBIENT_VOLUME);
  } catch {
    // Silent fallback if ambient playback fails.
  }
}

export function startPourSound(): void {
  const activePack = getActivePack();
  if (!soundEffectsEnabled || !activePack) {
    return;
  }
  clearQuickPourTimer();
  clearFadeTimer('pour');
  void ensureAudioModeAsync();
  const initialVol = POUR_VOLUME / FADE_IN_STEPS;
  const player = getOrCreatePlayer(activePack, 'pour', true, initialVol);
  if (!player) {
    return;
  }
  try {
    player.loop = true;
    safeRewindAndPlay(player, initialVol, () => {
      if (soundEffectsEnabled && currentSoundPack === activePack) {
        startFadeIn('pour', player, POUR_VOLUME);
      }
    });
  } catch {
    // Silent fallback.
  }
}

export function stopPourSound(): void {
  clearQuickPourTimer();
  clearFadeTimer('pour');
  const activePack = getActivePack();
  if (!activePack) {
    return;
  }
  try {
    const player = packPlayerCaches[activePack].pour;
    if (player) {
      startFadeOutAndPause('pour', player);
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
  void ensureAudioModeAsync();
  const player = getOrCreatePlayer(activePack, 'chime', false, CHIME_VOLUME);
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
  void ensureAudioModeAsync();
  const targetVol = Math.min(MAX_SLOSH_VOLUME, clamped * MAX_SLOSH_VOLUME);
  const player = getOrCreatePlayer(activePack, 'slosh', false, targetVol);
  if (!player) {
    return;
  }
  try {
    player.loop = false;
    safeRewindAndPlay(player, targetVol, () => {
      if (soundEffectsEnabled && currentSoundPack === activePack) {
        sloshTailTimer = setTimeout(() => {
          sloshTailTimer = null;
          startFadeOutAndPause('slosh', player);
        }, SLOSH_TAIL_START_MS);
      }
    });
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
