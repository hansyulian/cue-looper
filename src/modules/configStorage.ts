import { DEFAULT_METRONOME_VOLUME } from '../audio/Metronome';

export const CONFIG_STORAGE_KEY = 'cue-looper:config';

/** Per-browser settings, as opposed to per-song data (see songStorage). */
export type AppConfig = {
  /** Metronome volume, 0 (silent) to 1 (full). */
  metronomeVolume: number;
};

export const DEFAULT_CONFIG: AppConfig = {
  metronomeVolume: DEFAULT_METRONOME_VOLUME,
};

const isUnitNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;

/**
 * Always returns a complete config. Missing, unreadable or invalid fields fall back to
 * their defaults one by one, so one bad value doesn't reset the rest.
 */
export function loadConfig(): AppConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONFIG };
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return { ...DEFAULT_CONFIG };
    }
    const stored = parsed as Partial<Record<keyof AppConfig, unknown>>;
    return {
      metronomeVolume: isUnitNumber(stored.metronomeVolume)
        ? stored.metronomeVolume
        : DEFAULT_CONFIG.metronomeVolume,
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

/** Returns false when the write failed (storage blocked or full). Losing a setting is harmless. */
export function saveConfig(config: AppConfig): boolean {
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    return true;
  } catch {
    return false;
  }
}

/** Changes some settings and keeps the others as they are. */
export function updateConfig(patch: Partial<AppConfig>): AppConfig {
  const next = { ...loadConfig(), ...patch };
  saveConfig(next);
  return next;
}
