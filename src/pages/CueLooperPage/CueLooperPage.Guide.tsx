import type { ReactNode } from 'react';

type Shortcut = { keys: ReactNode; description: string };

function Kbd(props: { children: ReactNode }) {
  return (
    <kbd className="rounded border border-slate-600 bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-slate-200">
      {props.children}
    </kbd>
  );
}

const SHORTCUTS: Shortcut[] = [
  {
    keys: <Kbd>Space</Kbd>,
    description:
      'Play or pause. Works anywhere on the page except while typing in a field.',
  },
  {
    keys: <Kbd>Esc</Kbd>,
    description:
      'Clear the active cue and leave its loop. Playback keeps going from the current position, or stays paused.',
  },
  {
    keys: 'Cue key or MIDI',
    description:
      'Jump to that cue and play. If the cue has an end time it loops until you trigger another cue, press Esc or click the waveform.',
  },
  {
    keys: 'Metronome',
    description:
      'The tempo is detected from the audio when a song loads, and saved with it. Fix a wrong BPM with ÷2, ×2, Tap or by typing it. If the accented click (the first beat of each bar) is on the wrong beat, move it with −1 beat and +1 beat, or type the offset in milliseconds.',
  },
  {
    keys: 'Saved songs',
    description:
      'Every song you add markers to is saved in this browser. Open the list from the header to filter it, load a song (you pick its audio file again) or delete it.',
  },
  {
    keys: <Kbd>Backspace</Kbd>,
    description:
      'While a cue is waiting for a key or MIDI input, clear its bindings. Esc cancels.',
  },
];

export function CueLooperPageGuide() {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900 p-4">
      <h2 className="font-medium">Shortcuts</h2>
      <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[auto_1fr]">
        {SHORTCUTS.map((s, i) => (
          <div key={i} className="contents">
            <dt className="flex items-start gap-1 text-slate-300">{s.keys}</dt>
            <dd className="text-slate-400">{s.description}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
