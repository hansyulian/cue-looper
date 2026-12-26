export type CueMarker = {
  id: string;
  label: string;
  startSec: number;
  endSec?: number;
  keyBinding?: string;
  midiBinding?: string;
};
