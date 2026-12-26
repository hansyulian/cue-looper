import type { CueMarker, SongTempo } from '../types';
import type { MarkerED, TempoED } from './EfficientDataEncoder';

/** Times are stored to the millisecond; floats like 118.20000000000002 only waste space. */
const roundMs = (sec: number) => Math.round(sec * 1000) / 1000;

export function markersToED(markers: CueMarker[]): MarkerED[] {
  return markers.map((m) => ({
    label: m.label,
    key: m.keyBinding,
    midi: m.midiBinding,
    start: roundMs(m.startSec),
    end: m.endSec === undefined ? undefined : roundMs(m.endSec),
  }));
}

/** Ids aren't stored, so every load gets fresh ones. */
export function markersFromED(markers: MarkerED[]): CueMarker[] {
  return markers.map((m) => ({
    id: crypto.randomUUID(),
    label: m.label,
    startSec: m.start,
    endSec: m.end,
    keyBinding: m.key,
    midiBinding: m.midi,
  }));
}

export function tempoToED(tempo: SongTempo | undefined): TempoED | undefined {
  return tempo && { bpm: tempo.bpm, offset: tempo.offsetSec };
}

export function tempoFromED(tempo: TempoED | undefined): SongTempo | undefined {
  return tempo && { bpm: tempo.bpm, offsetSec: tempo.offset };
}
