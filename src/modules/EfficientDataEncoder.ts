import type { MidiBinding } from '../types';

export const EfficientDataEncoder = {
  encode,
  decode,
  encodeMidi,
  decodeMidi,
};
// ED = Efficient Data
export type SongED = {
  title: string;
  markers: MarkerED[];
  tempo?: TempoED;
};

export type TempoED = { bpm: number; offset: number };

export type MarkerED = {
  label: string;
  midi?: MidiBinding;
  key?: string;
  start: number;
  end?: number;
};

export type EncodedSongED = [
  string, // title
  EncodedMarkerED[], // markers
  (number | null)?, // bpm, absent in data saved before tempo existed
  (number | null)?, // beat offset in seconds
];
export type EncodedMarkerED = [
  string,
  string | null,
  string | null,
  number,
  number | null,
]; // label, key, midi, start, end

function encode(songs: SongED[]): EncodedSongED[] {
  const result: EncodedSongED[] = [];
  for (const song of songs) {
    const markers: EncodedMarkerED[] = [];
    for (const marker of song.markers) {
      markers.push([
        marker.label,
        marker.key ?? null,
        marker.midi ? encodeMidi(marker.midi) : null,
        marker.start,
        marker.end ?? null,
      ]);
    }
    result.push([
      song.title,
      markers,
      song.tempo ? Math.round(song.tempo.bpm * 100) / 100 : null,
      song.tempo ? Math.round(song.tempo.offset * 1000) / 1000 : null,
    ]);
  }
  return result;
}

function decode(encodedSongs: EncodedSongED[]): SongED[] {
  const result: SongED[] = [];
  for (const song of encodedSongs) {
    const markers: MarkerED[] = [];
    for (const marker of song[1]) {
      markers.push({
        label: marker[0],
        key: marker[1] || undefined,
        midi: marker[2] ? decodeMidi(marker[2]) : undefined,
        start: marker[3],
        end: marker[4] || undefined,
      });
    }
    result.push({
      title: song[0],
      markers,
      tempo: decodeTempo(song[2], song[3]),
    });
  }
  return result;
}

/** "n60.2" = Note On 60 on channel 2 (0-based); "c64" = CC 64 on any channel. */
function encodeMidi(binding: MidiBinding): string {
  const kind = binding.type === 'noteon' ? 'n' : 'c';
  const channel = binding.channel === undefined ? '' : `.${binding.channel}`;
  return `${kind}${binding.number}${channel}`;
}

/** Throws on malformed input or out-of-range values, so corrupted data fails the decode. */
function decodeMidi(text: string): MidiBinding {
  const match = /^([nc])(\d{1,3})(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) throw new Error(`Invalid MIDI binding: "${text}"`);
  const number = Number(match[2]);
  const channel = match[3] === undefined ? undefined : Number(match[3]);
  if (number > 127 || (channel !== undefined && channel > 15)) {
    throw new Error(`MIDI binding out of range: "${text}"`);
  }
  return { type: match[1] === 'n' ? 'noteon' : 'cc', number, channel };
}

/** Both missing means no tempo. Anything else that isn't a sane pair is corrupted data. */
function decodeTempo(bpm: unknown, offset: unknown): TempoED | undefined {
  if (bpm == null && offset == null) return undefined;
  if (
    typeof bpm !== 'number' ||
    typeof offset !== 'number' ||
    !Number.isFinite(bpm) ||
    !Number.isFinite(offset) ||
    bpm <= 0 ||
    offset < 0
  ) {
    throw new Error('Invalid tempo');
  }
  return { bpm, offset };
}
