import { EfficientDataEncoder, type SongED } from './EfficientDataEncoder';

export const SONGS_STORAGE_KEY = 'cue-looper:songs:v1';

/** Returns [] when nothing is saved, storage is unavailable, or the data is corrupted. */
export function loadSongs(): SongED[] {
  try {
    const raw = localStorage.getItem(SONGS_STORAGE_KEY);
    if (!raw) return [];
    return EfficientDataEncoder.decode(JSON.parse(raw));
  } catch {
    // Corrupted or unreadable data counts as lost: start empty.
    return [];
  }
}

/** Returns false when the write failed (quota exceeded, storage blocked). */
export function saveSongs(songs: SongED[]): boolean {
  try {
    localStorage.setItem(
      SONGS_STORAGE_KEY,
      JSON.stringify(EfficientDataEncoder.encode(songs)),
    );
    return true;
  } catch (error) {
    console.error('Could not save songs to localStorage', error);
    return false;
  }
}
