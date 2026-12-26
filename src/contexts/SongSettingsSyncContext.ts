import { createContext, useContext } from 'react';
import type { SongED } from '../modules/EfficientDataEncoder';

export type SongSettingsSyncContextValue = {
  /** All saved songs. */
  songs: SongED[];
  /** Saves a song (matched by title) to localStorage right away. Defer in the caller. */
  onSongChange: (song: SongED) => void;
  /** Reads a saved song by title. Always current, even right after `onSongChange`. */
  findSong: (title: string) => SongED | undefined;
};

export const SongSettingsSyncContext = createContext<
  SongSettingsSyncContextValue | undefined
>(undefined);

export function useSongSettingsSync(): SongSettingsSyncContextValue {
  const value = useContext(SongSettingsSyncContext);
  if (!value) {
    throw new Error('useSongSettingsSync must be used inside <SongSettingsSyncProvider>');
  }
  return value;
}
