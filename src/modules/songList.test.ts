import { describe, expect, it } from 'vitest';
import type { SongED } from './EfficientDataEncoder';
import { describeSong, listSongs } from './songList';

const song = (title: string, markers = 0, bpm?: number): SongED => ({
  title,
  markers: Array.from({ length: markers }, (_, i) => ({ label: `m${i}`, start: i })),
  tempo: bpm === undefined ? undefined : { bpm, offset: 0 },
});

const songs = [
  song('Zebra.mp3'),
  song('apple.wav'),
  song('Track 10.mp3'),
  song('Track 2.mp3'),
];

describe('listSongs', () => {
  it('sorts A to Z, ignoring case and reading numbers as numbers', () => {
    expect(listSongs(songs, '').map((s) => s.title)).toEqual([
      'apple.wav',
      'Track 2.mp3',
      'Track 10.mp3',
      'Zebra.mp3',
    ]);
  });

  it('filters by a case-insensitive substring', () => {
    expect(listSongs(songs, 'TRACK').map((s) => s.title)).toEqual([
      'Track 2.mp3',
      'Track 10.mp3',
    ]);
    expect(listSongs(songs, 'mp3').map((s) => s.title)).toHaveLength(3);
  });

  it('ignores spaces around the query and treats a blank query as everything', () => {
    expect(listSongs(songs, '  apple ').map((s) => s.title)).toEqual(['apple.wav']);
    expect(listSongs(songs, '   ')).toHaveLength(4);
  });

  it('returns nothing when no title matches, and does not reorder the input', () => {
    const input = [...songs];
    expect(listSongs(input, 'zzz')).toEqual([]);
    expect(input.map((s) => s.title)).toEqual(songs.map((s) => s.title));
  });
});

describe('describeSong', () => {
  it('counts markers, singular and plural', () => {
    expect(describeSong(song('a', 0))).toBe('0 markers');
    expect(describeSong(song('a', 1))).toBe('1 marker');
    expect(describeSong(song('a', 4))).toBe('4 markers');
  });

  it('adds the BPM when the song has a tempo', () => {
    expect(describeSong(song('a', 2, 93.456))).toBe('2 markers · 93.5 BPM');
  });
});
