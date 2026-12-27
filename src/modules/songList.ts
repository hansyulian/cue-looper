import type { SongED } from './EfficientDataEncoder';

/** Songs whose title contains `query` (ignoring case and surrounding spaces), A to Z. */
export function listSongs(songs: SongED[], query: string): SongED[] {
  const needle = query.trim().toLowerCase();
  return songs
    .filter((song) => song.title.toLowerCase().includes(needle))
    .sort((a, b) =>
      a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }),
    );
}

/** One-line summary for a list row, e.g. "4 markers · 100 BPM". */
export function describeSong(song: SongED): string {
  const count = song.markers.length;
  const parts = [`${count} ${count === 1 ? 'marker' : 'markers'}`];
  if (song.tempo) parts.push(`${Math.round(song.tempo.bpm * 10) / 10} BPM`);
  return parts.join(' · ');
}
