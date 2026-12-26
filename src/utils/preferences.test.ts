import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readNumberPreference, writeNumberPreference } from './preferences';

beforeEach(() => localStorage.clear());

describe('number preferences', () => {
  it('returns the fallback when nothing is saved', () => {
    expect(readNumberPreference('x', 0.7)).toBe(0.7);
  });

  it('round-trips a value, including 0', () => {
    writeNumberPreference('x', 0.25);
    expect(readNumberPreference('x', 1)).toBe(0.25);
    writeNumberPreference('x', 0);
    expect(readNumberPreference('x', 1)).toBe(0);
  });

  it('ignores a saved value that is not a number', () => {
    localStorage.setItem('x', 'loud');
    expect(readNumberPreference('x', 0.7)).toBe(0.7);
  });

  it('survives blocked storage', () => {
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(readNumberPreference('x', 0.7)).toBe(0.7);
    expect(() => writeNumberPreference('x', 0.1)).not.toThrow();
    get.mockRestore();
    set.mockRestore();
  });
});
