import { useEffect, useRef, useState } from 'react';
import { IconKeyboard, IconRepeat, IconTrash, IconX } from '@tabler/icons-react';
import { TimeInput } from '../../components/TimeInput';
import {
  midiLabel,
  sameBinding,
  useMidiMessages,
  useMidiStatus,
  type MidiBinding,
} from '../../audio/midi';
import { RESERVED_CODES, keyLabel } from '../../utils/keyboard';
import type { CueMarker } from '../../types';

type CueLooperPageMarkersProps = {
  markers: CueMarker[];
  activeMarker?: CueMarker;
  onChangeMarkers: (markers: CueMarker[]) => void;
  onSetActiveMarker: (marker: CueMarker) => void;
};

export function CueLooperPageMarkers(props: CueLooperPageMarkersProps) {
  const { markers, activeMarker, onChangeMarkers, onSetActiveMarker } = props;
  const midi = useMidiStatus();

  const updateMarker = (id: string, patch: Partial<CueMarker>) =>
    onChangeMarkers(markers.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  const removeMarker = (id: string) =>
    onChangeMarkers(markers.filter((m) => m.id !== id));

  // "Learn" mode: the next key press becomes the binding for that marker.
  const [learningId, setLearningId] = useState<string>();
  const [learnError, setLearnError] = useState<string>();
  const markersRef = useRef(markers);
  useEffect(() => {
    markersRef.current = markers;
  });

  useEffect(() => {
    if (!learningId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      // Capture phase + stopPropagation so Space/cue shortcuts don't also fire.
      e.preventDefault();
      e.stopPropagation();
      const current = markersRef.current;
      const apply = (keyBinding?: string) => {
        onChangeMarkers(
          current.map((m) => (m.id === learningId ? { ...m, keyBinding } : m)),
        );
        setLearningId(undefined);
        setLearnError(undefined);
      };
      if (e.code === 'Escape')
        return apply(current.find((m) => m.id === learningId)?.keyBinding);
      if (e.code === 'Backspace' || e.code === 'Delete') {
        onChangeMarkers(
          current.map((m) =>
            m.id === learningId
              ? { ...m, keyBinding: undefined, midiBinding: undefined }
              : m,
          ),
        );
        setLearningId(undefined);
        setLearnError(undefined);
        return;
      }
      if (e.repeat) return;
      if (RESERVED_CODES.has(e.code)) {
        setLearnError(
          e.code === 'Space'
            ? 'Space is reserved for play/pause. Pick another key.'
            : `${keyLabel(e.code)} can't be used as a cue key.`,
        );
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) {
        setLearnError('Use a single key without Ctrl, Alt or Cmd.');
        return;
      }
      const owner = current.find((m) => m.keyBinding === e.code && m.id !== learningId);
      if (owner) {
        setLearnError(`${keyLabel(e.code)} is already used by "${owner.label}".`);
        return;
      }
      apply(e.code);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [learningId, onChangeMarkers]);

  useMidiMessages(
    (message) => {
      if (!learningId) return;
      const current = markersRef.current;
      const binding: MidiBinding = {
        type: message.type,
        number: message.number,
        channel: message.channel,
      };
      const owner = current.find(
        (m) =>
          m.id !== learningId && m.midiBinding && sameBinding(m.midiBinding, binding),
      );
      if (owner) {
        setLearnError(`${midiLabel(binding)} is already used by "${owner.label}".`);
        return;
      }
      onChangeMarkers(
        current.map((m) => (m.id === learningId ? { ...m, midiBinding: binding } : m)),
      );
      setLearningId(undefined);
      setLearnError(undefined);
    },
    learningId !== undefined,
    true,
  );

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 p-4">
        <h2 className="font-medium">Cue markers</h2>
      </div>

      {markers.length === 0 ? (
        <p className="p-8 text-center text-sm text-slate-400">
          No markers yet. Add one, then set its time and key.
        </p>
      ) : (
        <ul className="divide-y divide-slate-800">
          {markers.map((m) => {
            const active = m.id === activeMarker?.id;
            return (
              <li
                key={m.id}
                className={`flex flex-wrap items-center gap-3 p-4 ${active ? 'bg-slate-800/60' : ''}`}
              >
                <button
                  type="button"
                  onClick={() => onSetActiveMarker(m)}
                  aria-label={`Activate ${m.label}`}
                  aria-pressed={active}
                  className="rounded-full p-1.5 hover:bg-slate-800"
                >
                  <span
                    className={`block size-2 rounded-full ${active ? 'bg-brand-green' : 'bg-slate-600'}`}
                  />
                </button>
                <input
                  value={m.label}
                  onChange={(e) => updateMarker(m.id, { label: e.target.value })}
                  aria-label="Marker label"
                  className="min-w-32 flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 hover:border-slate-700 focus:border-slate-600 focus:outline-none"
                />
                <span className="inline-flex items-center gap-1">
                  <TimeInput
                    value={m.startSec}
                    label={`${m.label} start time`}
                    onCommit={(startSec) => updateMarker(m.id, { startSec })}
                  />
                  {m.endSec !== undefined ? (
                    <>
                      <IconRepeat
                        size={14}
                        className="text-brand-green"
                        aria-label="Loop to"
                      />
                      <TimeInput
                        value={m.endSec}
                        label={`${m.label} end time`}
                        onCommit={(endSec) => updateMarker(m.id, { endSec })}
                      />
                      <button
                        type="button"
                        onClick={() => updateMarker(m.id, { endSec: undefined })}
                        aria-label={`Remove loop end of ${m.label}`}
                        className="rounded-md p-1 text-slate-500 hover:bg-slate-800 hover:text-brand-red"
                      >
                        <IconX size={14} />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => updateMarker(m.id, { endSec: m.startSec + 10 })}
                      className="inline-flex items-center gap-1 rounded-md border border-dashed border-slate-700 px-2 py-1 text-xs text-slate-400 hover:border-brand-green hover:text-brand-green"
                    >
                      <IconRepeat size={14} aria-hidden />
                      Loop end
                    </button>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setLearnError(undefined);
                    setLearningId(learningId === m.id ? undefined : m.id);
                  }}
                  aria-label={`Set cue key for ${m.label}`}
                  title="Click, then press a key or hit a MIDI note/pedal. Backspace clears, Esc cancels."
                  className={`inline-flex min-w-28 items-center justify-center gap-1 rounded-md border px-2 py-1 text-sm ${
                    learningId === m.id
                      ? 'border-brand-yellow text-brand-yellow'
                      : 'border-slate-700 hover:bg-slate-800'
                  }`}
                >
                  <IconKeyboard size={16} aria-hidden />
                  {learningId === m.id
                    ? 'Press a key or MIDI…'
                    : [keyLabel(m.keyBinding), m.midiBinding && midiLabel(m.midiBinding)]
                        .filter(Boolean)
                        .join(' · ') || 'Learn'}
                </button>
                <button
                  type="button"
                  onClick={() => removeMarker(m.id)}
                  aria-label={`Delete ${m.label}`}
                  className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-brand-red"
                >
                  <IconTrash size={18} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {learnError && (
        <p role="alert" className="border-t border-slate-800 p-3 text-sm text-brand-red">
          {learnError}
        </p>
      )}
      <p className="border-t border-slate-800 p-3 text-xs text-slate-500">
        {!midi.supported
          ? 'MIDI is not supported in this browser (use a Chromium-based browser). Keyboard cues still work.'
          : midi.state === 'denied'
            ? 'MIDI access was blocked. Allow it in the browser site settings to use MIDI cues.'
            : midi.state === 'ready'
              ? midi.inputs.length > 0
                ? `MIDI ready: ${midi.inputs.join(', ')}`
                : 'No MIDI device detected. Connect one and it will appear here.'
              : 'Waiting for MIDI permission…'}
      </p>
    </section>
  );
}
