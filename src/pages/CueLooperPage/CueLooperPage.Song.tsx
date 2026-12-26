import { useImperativeHandle, useMemo, type Ref } from 'react';
import {
  IconLoader2,
  IconMusic,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlus,
  IconRepeat,
  IconUpload,
} from '@tabler/icons-react';
import { useAudioPlayer } from '../../hooks/useAudioPlayer';
import { useMediaSession } from '../../hooks/useMediaSession';
import { useSpaceToggle } from '../../hooks/useSpaceToggle';
import { Waveform } from '../../components/Waveform';
import { formatTime } from '../../utils/time';
import type { CueMarker } from '../../types';

export type CueLooperPageSongHandle = {
  /** Jumps to the marker and plays; loops when the marker has an end time. */
  playMarker: (marker: CueMarker) => void;
  /** Stops looping but keeps playing or paused as is. */
  clearLoop: () => void;
};

type CueLooperPageSongProps = {
  ref?: Ref<CueLooperPageSongHandle>;
  songTitle?: string;
  markers: CueMarker[];
  activeMarker?: CueMarker;
  onSongLoaded: (title: string) => void;
  onAddMarker: (positionSec: number) => void;
};

export function CueLooperPageSong(props: CueLooperPageSongProps) {
  const { ref, songTitle, markers, activeMarker, onSongLoaded, onAddMarker } = props;
  const player = useAudioPlayer();
  const {
    isPlaying,
    positionSec,
    durationSec,
    peaks,
    isLoading,
    error,
    togglePlay: onTogglePlay,
    seek: onSeek,
    jumpTo,
    clearLoop,
  } = player;
  const hasSong = songTitle !== undefined;

  useSpaceToggle(onTogglePlay, hasSong);
  useMediaSession({
    enabled: hasSong,
    title: songTitle,
    isPlaying,
    onPlay: onTogglePlay,
    onPause: onTogglePlay,
  });

  const onLoadSong = async (file: File) => {
    if (await player.load(file)) onSongLoaded(file.name);
  };
  useImperativeHandle(
    ref,
    () => ({
      playMarker: (marker) => void jumpTo(marker.startSec, marker.endSec),
      clearLoop,
    }),
    [jumpTo, clearLoop],
  );
  const markerTimes = useMemo(() => markers.map((m) => m.startSec), [markers]);

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <IconMusic className="shrink-0 text-brand-yellow" aria-hidden />
          <h2 className="truncate text-base font-medium">
            {songTitle ?? 'No song loaded'}
          </h2>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-brand-blue px-3 py-2 text-sm font-medium hover:brightness-110 has-disabled:cursor-wait has-disabled:opacity-60">
          {isLoading ? (
            <IconLoader2 size={18} className="animate-spin" aria-hidden />
          ) : (
            <IconUpload size={18} aria-hidden />
          )}
          {isLoading ? 'Decoding…' : 'Load audio file'}
          <input
            type="file"
            accept="audio/*"
            className="sr-only"
            disabled={isLoading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onLoadSong(file);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm text-brand-red">
          {error}
        </p>
      )}

      {hasSong && (
        <>
          <div className="mt-6 flex items-center gap-4">
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-blue hover:brightness-110"
            >
              {isPlaying ? <IconPlayerPause /> : <IconPlayerPlay />}
            </button>
            <div className="flex-1">
              {peaks && (
                <div className="h-50">
                  <Waveform
                    peaks={peaks}
                    positionSec={positionSec}
                    durationSec={durationSec}
                    markerTimes={markerTimes}
                    onSeek={onSeek}
                  />
                </div>
              )}
              <div className="mt-2 flex justify-between font-mono text-xs text-slate-400">
                <span>{formatTime(positionSec)}</span>
                <span>{formatTime(durationSec)}</span>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm text-slate-400">
              {activeMarker ? (
                <>
                  <IconRepeat size={16} className="text-brand-green" aria-hidden />
                  <span className="text-slate-100">{activeMarker.label}</span>
                  <span className="font-mono">{formatTime(activeMarker.startSec)}</span>
                  {player.loop && (
                    <span className="rounded bg-brand-green/20 px-1.5 py-0.5 text-xs text-brand-green">
                      Looping to {formatTime(player.loop.end)}
                    </span>
                  )}
                </>
              ) : (
                `${markers.length} ${markers.length === 1 ? 'marker' : 'markers'} · no cue active`
              )}
            </p>
            <button
              type="button"
              onClick={() => onAddMarker(positionSec)}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-yellow px-3 py-2 text-sm font-medium text-slate-900 hover:brightness-110"
            >
              <IconPlus size={18} aria-hidden />
              Add marker at playhead
            </button>
          </div>
        </>
      )}
    </section>
  );
}
