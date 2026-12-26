import { describe, expect, it } from 'vitest';
import { EfficientDataEncoder as ED, type SongED } from './EfficientDataEncoder';

describe('MIDI encoding', () => {
  it('encodes notes and CCs with n and c', () => {
    expect(ED.encodeMidi({ type: 'noteon', number: 60, channel: 2 })).toBe('n60.2');
    expect(ED.encodeMidi({ type: 'cc', number: 64 })).toBe('c64');
    expect(ED.encodeMidi({ type: 'cc', number: 0, channel: 0 })).toBe('c0.0');
  });
  it('decodes them back', () => {
    expect(ED.decodeMidi('n60.2')).toEqual({ type: 'noteon', number: 60, channel: 2 });
    expect(ED.decodeMidi('c64')).toEqual({ type: 'cc', number: 64, channel: undefined });
    expect(ED.decodeMidi('c0.0')).toEqual({ type: 'cc', number: 0, channel: 0 });
  });
  it('rejects malformed or out-of-range values', () => {
    for (const bad of [
      '',
      'x60',
      'n',
      'n60.',
      'n128',
      'n60.16',
      'n60.2.3',
      'N60',
      'n-1',
    ]) {
      expect(() => ED.decodeMidi(bad)).toThrow();
    }
  });
});

describe('song round trip', () => {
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
        { label: 'B', start: 10, end: 20, midi: { type: 'cc', number: 64 } },
        { label: 'C', start: 30 },
      ],
    },
  ];
  it('survives JSON serialization', () => {
    const back = ED.decode(JSON.parse(JSON.stringify(ED.encode(songs))));
    expect(back[0].markers[0]).toEqual({
      label: 'A',
      start: 1.5,
      key: 'KeyQ',
      midi: { type: 'noteon', number: 60, channel: 2 },
      end: undefined,
    });
    expect(back[0].markers[1].end).toBe(20);
    expect(back[0].markers[2].midi).toBeUndefined();
    expect(back[0].markers[2].end).toBeUndefined();
  });
  it('throws on a corrupted MIDI field', () => {
    expect(() => ED.decode([['t', [['x', null, 'zzz', 1, null]]]])).toThrow();
  });
});

describe('encode', () => {
  it('produces positional tuples: label, key, midi, start, end', () => {
    const encoded = ED.encode([
      {
        title: 'Song',
        markers: [
          {
            label: 'A',
            start: 1.5,
            key: 'KeyQ',
            midi: { type: 'cc', number: 64, channel: 1 },
            end: 9,
          },
        ],
      },
    ]);
    expect(encoded).toEqual([['Song', [['A', 'KeyQ', 'c64.1', 1.5, 9]], null, null]]);
  });

  it('fills missing optional fields with null so JSON keeps the tuple length', () => {
    const encoded = ED.encode([{ title: 'S', markers: [{ label: 'A', start: 2 }] }]);
    expect(encoded[0][1][0]).toEqual(['A', null, null, 2, null]);
    expect(JSON.parse(JSON.stringify(encoded))[0][1][0]).toHaveLength(5);
  });

  it('handles no songs and songs without markers', () => {
    expect(ED.encode([])).toEqual([]);
    expect(ED.encode([{ title: 'Empty', markers: [] }])).toEqual([
      ['Empty', [], null, null],
    ]);
  });

  it('does not mutate its input', () => {
    const songs: SongED[] = [
      {
        title: 'S',
        markers: [{ label: 'A', start: 1, midi: { type: 'noteon', number: 1 } }],
      },
    ];
    const copy = structuredClone(songs);
    ED.encode(songs);
    expect(songs).toEqual(copy);
  });
});

describe('decode', () => {
  it('returns [] for no songs', () => {
    expect(ED.decode([])).toEqual([]);
  });

  it('maps null optional fields to undefined', () => {
    const [song] = ED.decode([['S', [['A', null, null, 3, null]]]]);
    const marker = song.markers[0];
    expect(marker.key).toBeUndefined();
    expect(marker.midi).toBeUndefined();
    expect(marker.end).toBeUndefined();
    expect(marker.start).toBe(3);
  });

  it('keeps several songs and markers in order', () => {
    const decoded = ED.decode([
      [
        'One',
        [
          ['a', null, null, 1, null],
          ['b', 'KeyW', null, 2, 4],
        ],
      ],
      ['Two', []],
    ]);
    expect(decoded.map((s) => s.title)).toEqual(['One', 'Two']);
    expect(decoded[0].markers.map((m) => m.label)).toEqual(['a', 'b']);
    expect(decoded[0].markers[1]).toMatchObject({ key: 'KeyW', end: 4 });
  });

  it('throws on structurally invalid data', () => {
    expect(() => ED.decode([{ title: 'a' }] as never)).toThrow();
    expect(() => ED.decode(null as never)).toThrow();
    expect(() => ED.decode([['only title']] as never)).toThrow();
  });
});

describe('round trip', () => {
  it('preserves unicode and punctuation in titles and labels', () => {
    const songs: SongED[] = [
      { title: 'ギター "solo" \\ ✓', markers: [{ label: 'Intro, 1/2 😀', start: 0 }] },
    ];
    expect(ED.decode(JSON.parse(JSON.stringify(ED.encode(songs))))).toEqual([
      {
        title: 'ギター "solo" \\ ✓',
        markers: [
          {
            label: 'Intro, 1/2 😀',
            start: 0,
            key: undefined,
            midi: undefined,
            end: undefined,
          },
        ],
      },
    ]);
  });

  it('keeps start at 0 and fractional times exactly', () => {
    const songs: SongED[] = [
      { title: 'S', markers: [{ label: 'A', start: 0, end: 0.05 }] },
    ];
    const [back] = ED.decode(JSON.parse(JSON.stringify(ED.encode(songs))));
    expect(back.markers[0].start).toBe(0);
    expect(back.markers[0].end).toBe(0.05);
  });

  it('is smaller than the equivalent verbose JSON', () => {
    const songs: SongED[] = [
      { title: 'S', markers: [{ label: 'A', start: 1, key: 'KeyQ', end: 2 }] },
    ];
    const compact = JSON.stringify(ED.encode(songs)).length;
    const verbose = JSON.stringify(songs).length;
    expect(compact).toBeLessThan(verbose);
  });
});

describe('tempo', () => {
  const song = (tempo?: { bpm: number; offset: number }): SongED => ({
    title: 'S',
    markers: [],
    tempo,
  });

  it('encodes bpm and offset after the markers, rounded', () => {
    expect(ED.encode([song({ bpm: 120.123456, offset: 0.12345678 })])).toEqual([
      ['S', [], 120.12, 0.123],
    ]);
  });

  it('round-trips through JSON', () => {
    const back = ED.decode(
      JSON.parse(JSON.stringify(ED.encode([song({ bpm: 93.5, offset: 0.25 }), song()]))),
    );
    expect(back[0].tempo).toEqual({ bpm: 93.5, offset: 0.25 });
    expect(back[1].tempo).toBeUndefined();
  });

  it('reads data saved before tempo existed (two-item songs)', () => {
    const [old] = ED.decode([['Old', [['A', null, null, 1, null]]]]);
    expect(old.tempo).toBeUndefined();
    expect(old.markers).toHaveLength(1);
  });

  it('treats a broken tempo as corrupted data', () => {
    const bad: unknown[] = [
      ['S', [], 120, null],
      ['S', [], null, 0.5],
      ['S', [], 'fast', 0.5],
      ['S', [], 0, 0.5],
      ['S', [], 120, -1],
      ['S', [], Infinity, 0.5],
    ];
    for (const entry of bad) {
      expect(() => ED.decode([entry] as never)).toThrow();
    }
  });
});
