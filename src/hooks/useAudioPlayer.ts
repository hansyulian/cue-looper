import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioEngine, type AudioLoop } from '../audio/AudioEngine';

const PEAK_COUNT = 2000;

export function useAudioPlayer() {
  const engineRef = useRef<AudioEngine>(null);
  const rafRef = useRef(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [positionSec, setPositionSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [peaks, setPeaks] = useState<Float32Array>();
  const [loop, setLoop] = useState<AudioLoop>();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>();

  const getEngine = useCallback(() => {
    if (!engineRef.current) {
      const engine = new AudioEngine();
      engine.onEnded = () => {
        setIsPlaying(false);
        setPositionSec(0);
      };
      engineRef.current = engine;
    }
    return engineRef.current;
  }, []);

  // Drive the playhead display from the audio clock while playing.
  useEffect(() => {
    if (!isPlaying) return;
    const tick = () => {
      setPositionSec(getEngine().position);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [isPlaying, getEngine]);

  useEffect(() => {
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const load = useCallback(
    async (file: File): Promise<boolean> => {
      const engine = getEngine();
      setIsLoading(true);
      setError(undefined);
      try {
        await engine.load(file);
        setDurationSec(engine.duration);
        setPeaks(engine.getPeaks(PEAK_COUNT));
        setPositionSec(0);
        setIsPlaying(false);
        setLoop(undefined);
        return true;
      } catch {
        setError(`Could not decode "${file.name}". Try another audio file.`);
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [getEngine],
  );

  const togglePlay = useCallback(async () => {
    const engine = getEngine();
    if (engine.isPlaying) {
      engine.pause();
      setPositionSec(engine.position);
      setIsPlaying(false);
    } else {
      await engine.play();
      setIsPlaying(engine.isPlaying);
    }
  }, [getEngine]);

  const seek = useCallback(
    (sec: number) => {
      const engine = getEngine();
      engine.seek(sec);
      setLoop(undefined);
      setPositionSec(engine.position);
    },
    [getEngine],
  );

  const jumpTo = useCallback(
    async (startSec: number, endSec?: number) => {
      const engine = getEngine();
      await engine.jump(startSec, endSec);
      setIsPlaying(engine.isPlaying);
      setPositionSec(engine.position);
      setLoop(engine.activeLoop);
    },
    [getEngine],
  );

  const clearLoop = useCallback(() => {
    const engine = getEngine();
    engine.clearLoop();
    setLoop(undefined);
  }, [getEngine]);

  const detectTempo = useCallback(() => getEngine().detectTempo(), [getEngine]);

  return {
    getEngine,
    detectTempo,
    isPlaying,
    positionSec,
    durationSec,
    peaks,
    isLoading,
    error,
    load,
    togglePlay,
    seek,
    jumpTo,
    clearLoop,
    loop,
  };
}
