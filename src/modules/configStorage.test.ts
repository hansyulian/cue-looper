import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CONFIG_STORAGE_KEY,
  DEFAULT_CONFIG,
  loadConfig,
  saveConfig,
  updateConfig,
} from './configStorage';

beforeEach(() => localStorage.clear());

describe('loadConfig', () => {
  it('returns the defaults when nothing is saved', () => {
    expect(loadConfig()).toEqual(DEFAULT_CONFIG);
  });

  it('returns a copy, so callers cannot change the defaults', () => {
    loadConfig().metronomeVolume = 0;
    expect(loadConfig()).toEqual(DEFAULT_CONFIG);
  });

  it('reads saved values, including 0', () => {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify({ metronomeVolume: 0 }));
    expect(loadConfig().metronomeVolume).toBe(0);
  });

  it.each([
    ['unparseable JSON', '{nope'],
    ['null', 'null'],
    ['an array', '[0.2]'],
    ['a number', '0.2'],
    ['an empty object', '{}'],
    ['a string volume', '{"metronomeVolume":"loud"}'],
    ['a volume above 1', '{"metronomeVolume":3}'],
    ['a negative volume', '{"metronomeVolume":-0.1}'],
    ['a null volume', '{"metronomeVolume":null}'],
  ])('falls back to the defaults for %s', (_name, raw) => {
    localStorage.setItem(CONFIG_STORAGE_KEY, raw);
    expect(loadConfig()).toEqual(DEFAULT_CONFIG);
  });

  it('ignores unknown fields', () => {
    localStorage.setItem(
      CONFIG_STORAGE_KEY,
      JSON.stringify({ metronomeVolume: 0.4, somethingNew: true }),
    );
    expect(loadConfig()).toEqual({ metronomeVolume: 0.4 });
  });

  it('survives blocked storage', () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    expect(loadConfig()).toEqual(DEFAULT_CONFIG);
    spy.mockRestore();
  });
});

describe('saveConfig and updateConfig', () => {
  it('stores everything under one key', () => {
    expect(saveConfig({ metronomeVolume: 0.25 })).toBe(true);
    expect(JSON.parse(localStorage.getItem(CONFIG_STORAGE_KEY)!)).toEqual({
      metronomeVolume: 0.25,
    });
    expect(localStorage.length).toBe(1);
  });

  it('updateConfig merges into the saved config and returns it', () => {
    saveConfig({ metronomeVolume: 0.25 });
    expect(updateConfig({ metronomeVolume: 0.9 })).toEqual({ metronomeVolume: 0.9 });
    expect(loadConfig().metronomeVolume).toBe(0.9);
  });

  it('updateConfig works with nothing saved yet', () => {
    expect(updateConfig({ metronomeVolume: 0.1 }).metronomeVolume).toBe(0.1);
    expect(loadConfig().metronomeVolume).toBe(0.1);
  });

  it('reports a failed write instead of throwing', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(saveConfig({ metronomeVolume: 0.5 })).toBe(false);
    expect(() => updateConfig({ metronomeVolume: 0.5 })).not.toThrow();
    spy.mockRestore();
  });
});
