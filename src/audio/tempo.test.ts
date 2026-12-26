import { describe, expect, it } from 'vitest';
import { estimateTempo } from './tempo';

const SAMPLE_RATE = 22050;

/** Click track: short decaying noise bursts, with optional quieter off-beat clicks. */
function clickTrack(options: {
  bpm: number;
  offsetSec: number;
  seconds?: number;
  offbeatGain?: number;
  noise?: number;
}): Float32Array {
  const { bpm, offsetSec, seconds = 30, offbeatGain = 0, noise = 0 } = options;
  const data = new Float32Array(Math.floor(SAMPLE_RATE * seconds));
  let seed = 12345;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff - 0.5;
  };
  const period = 60 / bpm;
  const click = (time: number, gain: number) => {
    const start = Math.round(time * SAMPLE_RATE);
    for (let i = 0; i < 0.012 * SAMPLE_RATE; i++) {
      if (start + i >= data.length) break;
      data[start + i] += random() * 2 * gain * Math.exp(-i / (0.003 * SAMPLE_RATE));
    }
  };
  for (let t = offsetSec; t < seconds; t += period) {
    click(t, 1);
    if (offbeatGain > 0) click(t + period / 2, offbeatGain);
  }
  if (noise > 0) for (let i = 0; i < data.length; i++) data[i] += random() * noise;
  return data;
}

/** Distance between two beat phases on a circle of `period`. */
function phaseError(a: number, b: number, period: number): number {
  const d = Math.abs(a - b) % period;
  return Math.min(d, period - d);
}

describe('estimateTempo', () => {
  it.each([
    [120, 0.13],
    [93, 0.31],
    [150, 0.05],
    [75, 0.4],
  ])('finds %d BPM and the beat phase', (bpm, offsetSec) => {
    const result = estimateTempo([clickTrack({ bpm, offsetSec })], SAMPLE_RATE);
    expect(result).toBeDefined();
    expect(Math.abs(result!.bpm - bpm)).toBeLessThan(0.1);
    expect(phaseError(result!.offsetSec, offsetSec, 60 / bpm)).toBeLessThan(0.012);
    expect(result!.offsetSec).toBeGreaterThanOrEqual(0);
    expect(result!.offsetSec).toBeLessThan(60 / bpm);
  });

  it('is not fooled by quieter off-beat clicks (reports the beat, not double time)', () => {
    const result = estimateTempo(
      [clickTrack({ bpm: 100, offsetSec: 0.2, offbeatGain: 0.4 })],
      SAMPLE_RATE,
    );
    expect(Math.abs(result!.bpm - 100)).toBeLessThan(0.8);
  });

  it('still finds the tempo with background noise', () => {
    const result = estimateTempo(
      [clickTrack({ bpm: 110, offsetSec: 0.1, noise: 0.15 })],
      SAMPLE_RATE,
    );
    expect(Math.abs(result!.bpm - 110)).toBeLessThan(0.8);
  });

  it('stays aligned over a long song (no cumulative drift)', () => {
    const bpm = 87;
    const offsetSec = 0.2;
    const seconds = 240;
    const result = estimateTempo([clickTrack({ bpm, offsetSec, seconds })], SAMPLE_RATE)!;
    // Predicted beat time near the end of the song versus the real one.
    const period = 60 / bpm;
    const last = Math.floor((seconds - 2 - offsetSec) / period);
    const real = offsetSec + last * period;
    const predicted = result.offsetSec + last * (60 / result.bpm);
    expect(Math.abs(predicted - real)).toBeLessThan(0.05);
  });

  it('combines channels', () => {
    const left = clickTrack({ bpm: 128, offsetSec: 0.2 });
    const right = new Float32Array(left.length);
    const result = estimateTempo([left, right], SAMPLE_RATE);
    expect(Math.abs(result!.bpm - 128)).toBeLessThan(0.6);
  });

  it('returns undefined for silence and for audio that is too short', () => {
    expect(
      estimateTempo([new Float32Array(SAMPLE_RATE * 20)], SAMPLE_RATE),
    ).toBeUndefined();
    expect(
      estimateTempo([clickTrack({ bpm: 120, offsetSec: 0, seconds: 1 })], SAMPLE_RATE),
    ).toBeUndefined();
    expect(estimateTempo([], SAMPLE_RATE)).toBeUndefined();
  });

  it('reports higher confidence for a clear pulse than for noise', () => {
    const clear = estimateTempo([clickTrack({ bpm: 120, offsetSec: 0 })], SAMPLE_RATE);
    const noise = new Float32Array(SAMPLE_RATE * 30);
    let seed = 7;
    for (let i = 0; i < noise.length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      noise[i] = (seed / 0xffffffff - 0.5) * 0.3;
    }
    const messy = estimateTempo([noise], SAMPLE_RATE);
    expect(clear!.confidence).toBeGreaterThan(messy?.confidence ?? 0);
  });
});
