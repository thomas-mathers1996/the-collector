/**
 * The player's settings (Phase 6 plan): sound and animation speed. They are
 * kept apart from the profile, so resetting the save keeps them. Like the
 * save, they are versioned JSON, and a bad field falls back to its default
 * on its own.
 */
export interface Settings {
  /** Sound effect volume, 0 to 1 in steps of 1 / VOLUME_STEPS. */
  volume: number;
  muted: boolean;
  /** Duels start with fast animations (F still toggles them during a duel). */
  fastAnimations: boolean;
}

export const SETTINGS_VERSION = 1;
export const VOLUME_STEPS = 10;

export const DEFAULT_SETTINGS: Settings = { volume: 0.7, muted: false, fastAnimations: false };

/** Clamps to 0–1 and rounds to the nearest volume step. */
export function withVolume(settings: Settings, volume: number): Settings {
  const clamped = Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : DEFAULT_SETTINGS.volume;
  return { ...settings, volume: Math.round(clamped * VOLUME_STEPS) / VOLUME_STEPS };
}

export function serializeSettings(settings: Settings): string {
  return JSON.stringify({ version: SETTINGS_VERSION, settings });
}

/** Reads saved settings. Missing or unreadable text gives the defaults; each bad field falls back alone. */
export function loadSettings(text: string | null): Settings {
  if (text === null) return { ...DEFAULT_SETTINGS };
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
  const raw = isRecord(parsed) && isRecord(parsed.settings) ? parsed.settings : {};
  const volume = typeof raw.volume === 'number' ? withVolume(DEFAULT_SETTINGS, raw.volume).volume : DEFAULT_SETTINGS.volume;
  return {
    volume,
    muted: typeof raw.muted === 'boolean' ? raw.muted : DEFAULT_SETTINGS.muted,
    fastAnimations: typeof raw.fastAnimations === 'boolean' ? raw.fastAnimations : DEFAULT_SETTINGS.fastAnimations,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
