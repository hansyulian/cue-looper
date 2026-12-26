export type MidiBinding = {
  type: 'noteon' | 'cc';
  number: number;
  /** 0-15. When omitted, matches any channel. */
  channel?: number;
};

export type CueMarker = {
  id: string;
  label: string;
  startSec: number;
  endSec?: number;
  keyBinding?: string;
  midiBinding?: MidiBinding;
};
