import {
  IconLoader2,
  IconMusic,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlus,
  IconRepeat,
  IconUpload,
} from '@tabler/icons-react';
import { formatTime } from '../../utils/time';
import type { CueMarkerView } from './CueLooperPage.Markers';

type CueLooperPageSongProps = {
  songTitle?: string;
  markers: CueMarkerView[];
  activeMarker?: CueMarkerView;
  isPlaying: boolean;
  positionSec: number;
  durationSec: number;
  isLoading: boolean;
  error?: string;
  onLoadSong: (file: File) => void;
  onTogglePlay: () => void;
  onSeek: (sec: number) => void;
  onAddMarker: (positionSec: number) => void;
};

export function CueLooperPageSong(props: CueLooperPageSongProps) {
  const {
    songTitle,
    markers,
    activeMarker,
    isPlaying,
    positionSec,
    durationSec,
    isLoading,
    error,
    onLoadSong,
    onTogglePlay,
    onSeek,
    onAddMarker,
  } = props;
  const hasSong = songTitle !== undefined;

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
              <input
                type="range"
                aria-label="Seek"
                min={0}
                max={durationSec}
                step={0.01}
                value={positionSec}
                onChange={(e) => onSeek(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-brand-blue"
              />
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
