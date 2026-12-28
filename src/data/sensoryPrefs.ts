import Storage from 'expo-sqlite/kv-store';

export interface SensoryPreferences {
  ambientSoundEnabled: boolean;
  soundEffectsEnabled: boolean;
}

export const DEFAULT_SENSORY_PREFERENCES: SensoryPreferences = {
  ambientSoundEnabled: false,
  soundEffectsEnabled: true,
};

const SENSORY_PREFS_KEY = 'hydrapace_sensory_preferences';

let cachedPrefs: SensoryPreferences | null = null;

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
  if (cachedPrefs) {
    return { ...cachedPrefs };
  }
  try {
    const raw = await Storage.getItem(SENSORY_PREFS_KEY);
    if (!raw) {
      return { ...DEFAULT_SENSORY_PREFERENCES };
    }
    const prefs = parseSensoryPreferences(raw);
    cachedPrefs = prefs;
    return { ...prefs };
  } catch {
    return { ...DEFAULT_SENSORY_PREFERENCES };
  }
}

export async function saveSensoryPreferences(prefs: SensoryPreferences): Promise<void> {
  const next: SensoryPreferences = {
    ambientSoundEnabled: Boolean(prefs.ambientSoundEnabled),
    soundEffectsEnabled: Boolean(prefs.soundEffectsEnabled),
  };
  cachedPrefs = next;
  try {
    await Storage.setItem(SENSORY_PREFS_KEY, JSON.stringify(next));
  } catch {
    // Keep updated in-memory preferences if kv-store write fails.
  }
}
