import type { CueMarker } from '../types';
import type { MarkerED } from './EfficientDataEncoder';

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
