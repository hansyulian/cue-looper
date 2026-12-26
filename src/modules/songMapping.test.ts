import { describe, expect, it } from 'vitest';
import type { CueMarker } from '../types';
import { EfficientDataEncoder } from './EfficientDataEncoder';
import { markersFromED, markersToED } from './songMapping';

const markers: CueMarker[] = [
  {
    id: 'a',
    label: 'Intro',
    startSec: 1.5,
    keyBinding: 'KeyQ',
    midiBinding: { type: 'noteon', number: 60, channel: 2 },
  },
  { id: 'b', label: 'Solo', startSec: 118.20000000000002, endSec: 150.8 },
];

describe('songMapping', () => {
  it('maps field names to the storage shape and rounds times to ms', () => {
    expect(markersToED(markers)).toEqual([
      {
        label: 'Intro',
        key: 'KeyQ',
        midi: { type: 'noteon', number: 60, channel: 2 },
        start: 1.5,
        end: undefined,
      },
      { label: 'Solo', key: undefined, midi: undefined, start: 118.2, end: 150.8 },
    ]);
  });

  it('maps back with fresh unique ids', () => {
    const back = markersFromED(markersToED(markers));
    expect(back).toHaveLength(2);
    expect(back[0]).toMatchObject({
      label: 'Intro',
      startSec: 1.5,
      keyBinding: 'KeyQ',
      midiBinding: { type: 'noteon', number: 60, channel: 2 },
    });
    expect(back[1]).toMatchObject({ label: 'Solo', startSec: 118.2, endSec: 150.8 });
    expect(back[0].id).not.toBe(back[1].id);
    expect(back[0].id).not.toBe('a');
  });

  it('survives encode + JSON + decode', () => {
    const stored = JSON.stringify(
      EfficientDataEncoder.encode([{ title: 'S', markers: markersToED(markers) }]),
    );
    const [song] = EfficientDataEncoder.decode(JSON.parse(stored));
    const back = markersFromED(song.markers);
    expect(back[1].endSec).toBe(150.8);
    expect(back[0].endSec).toBeUndefined();
    expect(back[0].midiBinding).toEqual({ type: 'noteon', number: 60, channel: 2 });
  });

  it('handles an empty list', () => {
    expect(markersToED([])).toEqual([]);
    expect(markersFromED([])).toEqual([]);
  });
});
