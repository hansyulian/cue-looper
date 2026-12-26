import { useEffect, useRef } from 'react';
import type { AudioEngine } from '../audio/AudioEngine';
import { Metronome } from '../audio/Metronome';
import type { SongTempo } from '../types';

/** Clicks along with the song on the beat grid while `enabled`. */
export function useMetronome(
  getEngine: () => AudioEngine,
  tempo: SongTempo | undefined,
  enabled: boolean,
  volume: number,
) {
  const metronomeRef = useRef<Metronome>(null);

  useEffect(() => {
    const engine = getEngine();
    const metronome = new Metronome(engine);
    metronomeRef.current = metronome;
    // Clicks queued before a seek, jump or pause are no longer on the beat.
    const unsubscribe = engine.addTransportListener(() => metronome.reset());
    return () => {
      unsubscribe();
      metronome.dispose();
      metronomeRef.current = null;
    };
  }, [getEngine]);

  useEffect(() => {
    metronomeRef.current?.setVolume(volume);
  }, [volume]);

  const bpm = tempo?.bpm;
  const offsetSec = tempo?.offsetSec;
  useEffect(() => {
    const metronome = metronomeRef.current;
    if (!metronome) return;
    metronome.setTempo(
      enabled && bpm !== undefined && offsetSec !== undefined
        ? { bpm, offsetSec }
        : undefined,
    );
  }, [enabled, bpm, offsetSec]);
}
