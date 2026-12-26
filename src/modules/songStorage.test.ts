import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SongED } from './EfficientDataEncoder';
import { SONGS_STORAGE_KEY, loadSongs, saveSongs } from './songStorage';

const songs: SongED[] = [
  {
    title: 'Song',
    markers: [
      {
        label: 'A',
        start: 1.5,
        key: 'KeyQ',
        midi: { type: 'noteon', number: 60, channel: 2 },
      },
      { label: 'B', start: 10, end: 20 },
    ],
  },
];

beforeEach(() => localStorage.clear());

describe('songStorage', () => {
  it('returns [] when nothing is saved', () => {
    expect(loadSongs()).toEqual([]);
  });

  it('round-trips through localStorage', () => {
    expect(saveSongs(songs)).toBe(true);
    const loaded = loadSongs();
    expect(loaded[0].title).toBe('Song');
    expect(loaded[0].markers[0].midi).toEqual({ type: 'noteon', number: 60, channel: 2 });
    expect(loaded[0].markers[1].end).toBe(20);
  });

  it('treats unparseable JSON as lost data', () => {
    localStorage.setItem(SONGS_STORAGE_KEY, '{not json');
    expect(loadSongs()).toEqual([]);
  });

  it('treats a wrong structure as lost data', () => {
    localStorage.setItem(SONGS_STORAGE_KEY, JSON.stringify([{ title: 'a' }]));
    expect(loadSongs()).toEqual([]);
  });

  it('treats a bad MIDI field as lost data', () => {
    localStorage.setItem(
      SONGS_STORAGE_KEY,
      JSON.stringify([['t', [['x', null, 'zzz', 1, null]]]]),
    );
    expect(loadSongs()).toEqual([]);
  });

  it('reports a failed write instead of throwing', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(saveSongs(songs)).toBe(false);
    spy.mockRestore();
    error.mockRestore();
  });
});
