import { describe, expect, it } from 'vitest';
import { beatsInRange, planClicks } from './metronomePlan';

const tempo = { bpm: 120, offsetSec: 0.25 }; // beats at 0.25, 0.75, 1.25, ...

describe('beatsInRange', () => {
  it('lists the beats inside [from, to)', () => {
    expect(beatsInRange(tempo, 0, 2)).toEqual([0, 1, 2, 3]);
    expect(beatsInRange(tempo, 0.25, 0.75)).toEqual([0]); // start inclusive, end exclusive
  });
  it('extends the grid backwards before the offset', () => {
    expect(beatsInRange({ bpm: 120, offsetSec: 1 }, 0, 1)).toEqual([-2, -1]);
  });
  it('is empty when no beat falls in the range', () => {
    expect(beatsInRange(tempo, 0.3, 0.7)).toEqual([]);
  });
});

describe('planClicks', () => {
  it('maps song time to audio time', () => {
    const clicks = planClicks({
      tempo,
      ctxNow: 100,
      position: 0.2,
      duration: 60,
      lookaheadSec: 0.7,
    });
    // Beats at song 0.25 and 0.75 -> 0.05 s and 0.55 s from now.
    expect(clicks.map((c) => c.beat)).toEqual([0, 1]);
    expect(clicks[0].ctxTime).toBeCloseTo(100.05);
    expect(clicks[1].ctxTime).toBeCloseTo(100.55);
  });

  it('does not plan past the end of the song', () => {
    const clicks = planClicks({
      tempo,
      ctxNow: 0,
      position: 9.6,
      duration: 10,
      lookaheadSec: 2,
    });
    expect(clicks.every((c) => 0.25 + c.beat * 0.5 < 10)).toBe(true);
  });

  it('follows a loop: clicks after the loop end come from the loop start', () => {
    // Loop [2, 3]. 0.1 s before the end, the next 0.4 s wraps to the start.
    const clicks = planClicks({
      tempo,
      ctxNow: 50,
      position: 2.9,
      duration: 60,
      loop: { start: 2, end: 3 },
      lookaheadSec: 0.4,
    });
    // Song beats in [2.9, 3): none (2.75, 3.25). Wrapped window [2, 2.3): beat at 2.25.
    expect(clicks).toHaveLength(1);
    expect(clicks[0].beat).toBe(4);
    expect(clicks[0].ctxTime).toBeCloseTo(50 + 0.1 + 0.25);
  });

  it('plans a plain window when the loop end is far enough away', () => {
    const clicks = planClicks({
      tempo,
      ctxNow: 0,
      position: 2,
      duration: 60,
      loop: { start: 2, end: 10 },
      lookaheadSec: 1,
    });
    expect(clicks.map((c) => c.beat)).toEqual([4, 5]);
  });
});
