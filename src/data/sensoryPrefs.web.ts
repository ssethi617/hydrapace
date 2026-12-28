export interface SensoryPreferences {
  ambientSoundEnabled: boolean;
  soundEffectsEnabled: boolean;
}

export const DEFAULT_SENSORY_PREFERENCES: SensoryPreferences = {
  ambientSoundEnabled: false,
  soundEffectsEnabled: true,
};

const SENSORY_PREFS_KEY = 'hydrapace_sensory_preferences';

let memoryPrefs: SensoryPreferences | null = null;

function parseSensoryPreferences(raw: string): SensoryPreferences {
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== 'object' || parsed === null) {
    return { ...DEFAULT_SENSORY_PREFERENCES };
  }
  const ambientSoundEnabled =
    'ambientSoundEnabled' in parsed && typeof parsed.ambientSoundEnabled === 'boolean'
      ? parsed.ambientSoundEnabled
      : DEFAULT_SENSORY_PREFERENCES.ambientSoundEnabled;
  const soundEffectsEnabled =
    'soundEffectsEnabled' in parsed && typeof parsed.soundEffectsEnabled === 'boolean'
      ? parsed.soundEffectsEnabled
      : DEFAULT_SENSORY_PREFERENCES.soundEffectsEnabled;
  return { ambientSoundEnabled, soundEffectsEnabled };
}

export async function loadSensoryPreferences(): Promise<SensoryPreferences> {
  if (memoryPrefs) {
    return { ...memoryPrefs };
  }
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      const raw = globalThis.localStorage.getItem(SENSORY_PREFS_KEY);
      if (!raw) {
        return { ...DEFAULT_SENSORY_PREFERENCES };
      }
      const prefs = parseSensoryPreferences(raw);
      memoryPrefs = prefs;
      return { ...prefs };
    }
  } catch {
    return { ...DEFAULT_SENSORY_PREFERENCES };
  }
  return { ...DEFAULT_SENSORY_PREFERENCES };
}

export async function saveSensoryPreferences(prefs: SensoryPreferences): Promise<void> {
  const next: SensoryPreferences = {
    ambientSoundEnabled: Boolean(prefs.ambientSoundEnabled),
    soundEffectsEnabled: Boolean(prefs.soundEffectsEnabled),
  };
  memoryPrefs = next;
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      globalThis.localStorage.setItem(SENSORY_PREFS_KEY, JSON.stringify(next));
    }
  } catch {
    // Fallback to in-memory preferences.
  }
}
