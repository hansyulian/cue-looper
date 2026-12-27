import { useCallback, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import {
  SongSettingsSyncContext,
  type SongSettingsSyncContextValue,
} from './SongSettingsSyncContext';
import type { SongED } from '../modules/EfficientDataEncoder';
import { loadSongs, saveSongs } from '../modules/songStorage';

type SongSettingsSyncProviderProps = PropsWithChildren;

function upsertSong(songs: SongED[], song: SongED): SongED[] {
  const exists = songs.some((s) => s.title === song.title);
  return exists
    ? songs.map((s) => (s.title === song.title ? song : s))
    : [...songs, song];
}

export function SongSettingsSyncProvider(props: SongSettingsSyncProviderProps) {
  const { children } = props;
  // Loaded synchronously on first render so consumers never see a false "empty" state.
  const [songs, setSongs] = useState<SongED[]>(loadSongs);
  const songsRef = useRef(songs);

  const onSongChange = useCallback((song: SongED) => {
    const next = upsertSong(songsRef.current, song);
    songsRef.current = next;
    saveSongs(next);
    setSongs(next);
  }, []);

  const onSongDelete = useCallback((title: string) => {
    const next = songsRef.current.filter((s) => s.title !== title);
    if (next.length === songsRef.current.length) return;
    songsRef.current = next;
    saveSongs(next);
    setSongs(next);
  }, []);

  const findSong = useCallback(
    (title: string) => songsRef.current.find((s) => s.title === title),
    [],
  );

  const value = useMemo<SongSettingsSyncContextValue>(
    () => ({
      onSongChange,
      onSongDelete,
      findSong,
      songs,
    }),
    [songs, onSongChange, onSongDelete, findSong],
  );

  return <SongSettingsSyncContext value={value}>{children}</SongSettingsSyncContext>;
}
