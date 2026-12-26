import { describe, expect, it } from 'vitest';
import { DEFAULT_METRONOME_VOLUME, volumeToGain } from './Metronome';

describe('volumeToGain', () => {
  it('maps the ends to silence and full volume', () => {
    expect(volumeToGain(0)).toBe(0);
    expect(volumeToGain(1)).toBe(1);
  });
  it('rises smoothly and stays below the straight line in between', () => {
    expect(volumeToGain(0.5)).toBeLessThan(0.5);
    expect(volumeToGain(0.6)).toBeGreaterThan(volumeToGain(0.5));
  });
  it('clamps out-of-range input', () => {
    expect(volumeToGain(-1)).toBe(0);
    expect(volumeToGain(5)).toBe(1);
  });
  it('keeps the default near the previous fixed level (0.5)', () => {
    expect(volumeToGain(DEFAULT_METRONOME_VOLUME)).toBeCloseTo(0.5, 1);
  });
});
