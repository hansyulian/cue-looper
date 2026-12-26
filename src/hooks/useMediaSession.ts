import { useEffect, useRef } from 'react';

type MediaSessionOptions = {
  enabled: boolean;
  title?: string;
  isPlaying: boolean;
  onPlay: () => void;
  onPause: () => void;
};

/**
 * Ten seconds of 8-bit mono silence, as a WAV object URL.
 * Chromium ignores very short media (under ~5s) when routing media keys, so keep it long.
 */
function createSilentWavUrl(): string {
  const rate = 8000;
  const size = rate * 10;
  const bytes = new Uint8Array(44 + size).fill(128);
  const view = new DataView(bytes.buffer);
  const text = (offset: number, value: string) =>
    [...value].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + size, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, rate, true);
  view.setUint32(28, rate, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  text(36, 'data');
  view.setUint32(40, size, true);
  return URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
}

/**
 * Hooks play/pause into the OS media keys and browser media controls.
 * Web Audio alone usually doesn't register with the browser's media session, so a silent
 * looping <audio> element plays alongside to claim it.
 */
export function useMediaSession(options: MediaSessionOptions) {
  const { enabled, title, isPlaying, onPlay, onPause } = options;
  const playRef = useRef(onPlay);
  const pauseRef = useRef(onPause);
  const isPlayingRef = useRef(isPlaying);
  const keepAliveRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    playRef.current = onPlay;
    pauseRef.current = onPause;
    isPlayingRef.current = isPlaying;
  });

  useEffect(() => {
    if (!enabled || !('mediaSession' in navigator)) return;
    const session = navigator.mediaSession;
    // Handlers are idempotent so a duplicate OS event can't flip the state back.
    session.setActionHandler('play', () => {
      if (!isPlayingRef.current) playRef.current();
    });
    session.setActionHandler('pause', () => {
      if (isPlayingRef.current) pauseRef.current();
    });
    return () => {
      session.setActionHandler('play', null);
      session.setActionHandler('pause', null);
      session.metadata = null;
      session.playbackState = 'none';
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: title ?? 'Cue Looper',
      artist: 'Cue Looper',
    });
  }, [enabled, title]);

  useEffect(() => {
    if (!enabled || !('mediaSession' in navigator)) return;
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';

    if (!keepAliveRef.current) {
      const audio = new Audio(createSilentWavUrl());
      audio.loop = true;
      keepAliveRef.current = audio;
    }
    const audio = keepAliveRef.current;
    if (isPlaying) {
      audio.play().catch((error: unknown) => {
        console.warn('Media key support unavailable: silent audio was blocked.', error);
      });
    } else audio.pause();
  }, [enabled, isPlaying]);

  useEffect(() => {
    return () => {
      const audio = keepAliveRef.current;
      if (!audio) return;
      audio.pause();
      URL.revokeObjectURL(audio.src);
      keepAliveRef.current = null;
    };
  }, []);
}
