import { useSyncExternalStore, useEffect, useRef } from 'react';
import type { MidiBinding } from '../types';

export type { MidiBinding };

export type MidiMessage = {
  type: 'noteon' | 'cc';
  number: number;
  channel: number;
};

/** Note On (0x90, velocity > 0) and Control Change (0xB0, value > 0) only. */
export function parseMidi(data: Uint8Array | null | undefined): MidiMessage | undefined {
  if (!data || data.length < 2) return undefined;
  const status = data[0];
  const value = data[2] ?? 0;
  const kind = status & 0xf0;
  const channel = status & 0x0f;
  if (kind === 0x90 && value > 0) return { type: 'noteon', number: data[1], channel };
  // Foot switches send CC 127 on press and 0 on release: only the press triggers.
  if (kind === 0xb0 && value > 0) return { type: 'cc', number: data[1], channel };
  return undefined;
}

export function matchesBinding(binding: MidiBinding, message: MidiMessage): boolean {
  return (
    binding.type === message.type &&
    binding.number === message.number &&
    (binding.channel === undefined || binding.channel === message.channel)
  );
}

export function sameBinding(a: MidiBinding, b: MidiBinding): boolean {
  return a.type === b.type && a.number === b.number && a.channel === b.channel;
}

export function midiLabel(binding: MidiBinding): string {
  const kind = binding.type === 'noteon' ? 'Note' : 'CC';
  const channel = binding.channel === undefined ? '' : ` ch${binding.channel + 1}`;
  return `${kind} ${binding.number}${channel}`;
}

// ---- Shared MIDIAccess + subscriptions -------------------------------------------------

export type MidiStatus = {
  supported: boolean;
  state: 'idle' | 'requesting' | 'ready' | 'denied';
  inputs: string[];
};

type Handler = (message: MidiMessage) => void;
type Subscription = { handler: Handler; exclusive: boolean };

const supported = typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator;
let status: MidiStatus = { supported, state: 'idle', inputs: [] };
const statusListeners = new Set<() => void>();
const subscriptions = new Set<Subscription>();
const attached = new Set<string>();
let requested = false;

function setStatus(next: Partial<MidiStatus>) {
  status = { ...status, ...next };
  statusListeners.forEach((l) => l());
}

function dispatch(message: MidiMessage) {
  const all = [...subscriptions];
  // A learning UI registers an exclusive handler so cues don't fire while binding.
  const targets = all.some((s) => s.exclusive) ? all.filter((s) => s.exclusive) : all;
  targets.forEach((s) => s.handler(message));
}

function syncInputs(access: MIDIAccess) {
  const names: string[] = [];
  access.inputs.forEach((input) => {
    if (input.state === 'connected') names.push(input.name ?? input.id);
    if (!attached.has(input.id)) {
      attached.add(input.id);
      input.addEventListener('midimessage', (e) => {
        const message = parseMidi(e.data);
        if (message) dispatch(message);
      });
    }
  });
  setStatus({ state: 'ready', inputs: names });
}

function ensureAccess() {
  if (!supported || requested) return;
  requested = true;
  setStatus({ state: 'requesting' });
  navigator
    .requestMIDIAccess()
    .then((access) => {
      syncInputs(access);
      access.onstatechange = () => syncInputs(access);
    })
    .catch(() => setStatus({ state: 'denied' }));
}

function subscribeMidi(handler: Handler, exclusive: boolean): () => void {
  const subscription = { handler, exclusive };
  subscriptions.add(subscription);
  ensureAccess();
  return () => {
    subscriptions.delete(subscription);
  };
}

export function useMidiStatus(): MidiStatus {
  return useSyncExternalStore(
    (listener) => {
      statusListeners.add(listener);
      return () => statusListeners.delete(listener);
    },
    () => status,
  );
}

/** Receives MIDI cue messages. The first subscriber triggers the browser's permission prompt. */
export function useMidiMessages(handler: Handler, enabled = true, exclusive = false) {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });
  useEffect(() => {
    if (!enabled) return;
    return subscribeMidi((m) => handlerRef.current(m), exclusive);
  }, [enabled, exclusive]);
}
