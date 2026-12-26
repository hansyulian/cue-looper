import { describe, expect, it } from 'vitest';
import { matchesBinding, midiLabel, parseMidi } from './midi';

describe('parseMidi', () => {
  it('parses Note On with velocity', () => {
    expect(parseMidi(new Uint8Array([0x90, 60, 100]))).toEqual({
      type: 'noteon',
      number: 60,
      channel: 0,
    });
  });
  it('reads the channel from the status byte', () => {
    expect(parseMidi(new Uint8Array([0x93, 40, 1]))?.channel).toBe(3);
  });
  it('ignores Note On with velocity 0 (a Note Off) and real Note Off', () => {
    expect(parseMidi(new Uint8Array([0x90, 60, 0]))).toBeUndefined();
    expect(parseMidi(new Uint8Array([0x80, 60, 64]))).toBeUndefined();
  });
  it('triggers on CC press but not release', () => {
    expect(parseMidi(new Uint8Array([0xb0, 64, 127]))).toEqual({
      type: 'cc',
      number: 64,
      channel: 0,
    });
    expect(parseMidi(new Uint8Array([0xb0, 64, 0]))).toBeUndefined();
  });
  it('ignores other messages and empty data', () => {
    expect(parseMidi(new Uint8Array([0xe0, 0, 64]))).toBeUndefined();
    expect(parseMidi(new Uint8Array([]))).toBeUndefined();
    expect(parseMidi(null)).toBeUndefined();
  });
});

describe('matchesBinding', () => {
  const message = { type: 'noteon', number: 60, channel: 2 } as const;
  it('matches any channel when the binding has none', () => {
    expect(matchesBinding({ type: 'noteon', number: 60 }, message)).toBe(true);
  });
  it('requires the same channel when the binding has one', () => {
    expect(matchesBinding({ type: 'noteon', number: 60, channel: 2 }, message)).toBe(
      true,
    );
    expect(matchesBinding({ type: 'noteon', number: 60, channel: 1 }, message)).toBe(
      false,
    );
  });
  it('requires matching type and number', () => {
    expect(matchesBinding({ type: 'cc', number: 60 }, message)).toBe(false);
    expect(matchesBinding({ type: 'noteon', number: 61 }, message)).toBe(false);
  });
});

describe('midiLabel', () => {
  it('formats notes and CCs with 1-based channels', () => {
    expect(midiLabel({ type: 'noteon', number: 60 })).toBe('Note 60');
    expect(midiLabel({ type: 'cc', number: 64, channel: 0 })).toBe('CC 64 ch1');
  });
});
