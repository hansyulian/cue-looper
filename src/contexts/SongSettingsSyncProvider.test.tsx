import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SongED } from '../modules/EfficientDataEncoder';
import { SONGS_STORAGE_KEY, loadSongs, saveSongs } from '../modules/songStorage';
import { useSongSettingsSync } from './SongSettingsSyncContext';
import { SongSettingsSyncProvider } from './SongSettingsSyncProvider';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const song = (title: string, start = 1): SongED => ({
  title,
  markers: [{ label: 'A', start }],
});

let root: Root;
const holder: { value?: ReturnType<typeof useSongSettingsSync> } = {};
const latest = () => holder.value!;

function Probe() {
  const value = useSongSettingsSync();
  useEffect(() => {
    holder.value = value;
  });
  return null;
}

function mount() {
  act(() => {
    root = createRoot(document.createElement('div'));
    root.render(
      <SongSettingsSyncProvider>
        <Probe />
      </SongSettingsSyncProvider>,
    );
  });
}

beforeEach(() => localStorage.clear());
afterEach(() => act(() => root.unmount()));

describe('SongSettingsSyncProvider', () => {
  it('loads saved songs on first render', () => {
    saveSongs([song('Saved')]);
    mount();
    expect(latest().songs.map((s) => s.title)).toEqual(['Saved']);
  });

  it('starts empty when saved data is corrupted', () => {
    localStorage.setItem(SONGS_STORAGE_KEY, 'garbage');
    mount();
    expect(latest().songs).toEqual([]);
  });

  it('writes to localStorage and updates songs immediately', () => {
    mount();
    act(() => latest().onSongChange(song('New')));
    expect(latest().songs.map((s) => s.title)).toEqual(['New']);
    expect(loadSongs().map((s) => s.title)).toEqual(['New']);
  });

  it('replaces an existing song instead of duplicating it', () => {
    saveSongs([song('A', 1), song('B', 2)]);
    mount();
    act(() => latest().onSongChange(song('A', 9)));
    expect(latest().songs.map((s) => s.title)).toEqual(['A', 'B']);
    expect(latest().songs[0].markers[0].start).toBe(9);
    expect(loadSongs()[0].markers[0].start).toBe(9);
  });

  it('findSong returns the current song right after a change', () => {
    mount();
    let found: SongED | undefined;
    act(() => {
      latest().onSongChange(song('A', 4));
      found = latest().findSong('A');
    });
    expect(found?.markers[0].start).toBe(4);
    expect(latest().findSong('missing')).toBeUndefined();
  });

  it('deletes a song from state and from localStorage', () => {
    saveSongs([song('A'), song('B')]);
    mount();
    act(() => latest().onSongDelete('A'));
    expect(latest().songs.map((s) => s.title)).toEqual(['B']);
    expect(loadSongs().map((s) => s.title)).toEqual(['B']);
    expect(latest().findSong('A')).toBeUndefined();
  });

  it('ignores deleting a song that does not exist', () => {
    saveSongs([song('A')]);
    mount();
    const before = latest().songs;
    act(() => latest().onSongDelete('nope'));
    expect(latest().songs).toBe(before);
  });
});
