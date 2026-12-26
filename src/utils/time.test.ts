import { describe, expect, it } from 'vitest';
import { formatTime, parseTime } from './time';

describe('parseTime', () => {
  it('parses m:ss.s, m:ss and plain seconds', () => {
    expect(parseTime('1:05.5')).toBe(65.5);
    expect(parseTime('2:00')).toBe(120);
    expect(parseTime('75.5')).toBe(75.5);
  });
  it('rejects invalid input', () => {
    expect(parseTime('abc')).toBeUndefined();
    expect(parseTime('1:75')).toBeUndefined();
    expect(parseTime('')).toBeUndefined();
  });
  it('round-trips with formatTime', () => {
    expect(parseTime(formatTime(118.2))).toBeCloseTo(118.2);
  });
});
