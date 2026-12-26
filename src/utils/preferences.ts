/** Per-browser preferences. Storage can be blocked or full, so every access is guarded. */

export function readNumberPreference(key: string, fallback: number): number {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const value = Number(raw);
    return Number.isFinite(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

export function writeNumberPreference(key: string, value: number): void {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Not saving a preference is harmless.
  }
}
