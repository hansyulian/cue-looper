import { useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';
import {
  IconLoader2,
  IconHandFinger,
  IconMetronome,
  IconMusic,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlus,
  IconRepeat,
  IconUpload,
  IconWaveSine,
} from '@tabler/icons-react';
import { useAudioPlayer } from '../../hooks/useAudioPlayer';
import { useMediaSession } from '../../hooks/useMediaSession';
import { useMetronome } from '../../hooks/useMetronome';
import { useSpaceToggle } from '../../hooks/useSpaceToggle';
import { MAX_BPM, MIN_BPM } from '../../audio/tempo';
import { BEATS_PER_BAR } from '../../audio/metronomePlan';
import { NumberInput } from '../../components/NumberInput';
import { Waveform } from '../../components/Waveform';
import { loadConfig, updateConfig } from '../../modules/configStorage';
import { formatTime } from '../../utils/time';
import type { SongED } from '../../modules/EfficientDataEncoder';
import type { CueMarker, SongTempo } from '../../types';

const TAP_RESET_MS = 2000;
const TAP_WINDOW = 6;

const smallButton =
  'inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-1 text-xs hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent';

/**
 * Keeps the offset inside one bar (not one beat), so moving it by a whole beat still
 * changes which beat is the first of the bar.
 */
function wrapOffset(offsetSec: number, bpm: number): number {
  const bar = (60 / bpm) * BEATS_PER_BAR;
  return Math.round((((offsetSec % bar) + bar) % bar) * 1000) / 1000;
}

/** Where the settings (markers, tempo) of a newly loaded file come from. */
export type SongLoadSource =
  /** Look the file name up in the saved songs. This is the default. */
  | { kind: 'saved' }
  /** Start from a copy of another saved song's settings. */
  | { kind: 'copy'; from: SongED }
  /** Start with nothing, ignoring any saved settings. */
  | { kind: 'fresh' };

export type CueLooperPageSongHandle = {
  /** Loads an audio file as the current song. Resolves true once it decoded. */
  loadFile: (file: File, source?: SongLoadSource) => Promise<boolean>;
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
  tempo?: SongTempo;
  /** Returns true when saved tempo was restored, so detection can be skipped. */
  onSongLoaded: (title: string, source?: SongLoadSource) => boolean;
  onChangeTempo: (tempo: SongTempo) => void;
  onAddMarker: (positionSec: number) => void;
};

export function CueLooperPageSong(props: CueLooperPageSongProps) {
  const {
    ref,
    songTitle,
    markers,
    activeMarker,
    tempo,
    onSongLoaded,
    onChangeTempo,
    onAddMarker,
  } = props;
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
    getEngine,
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

  const [metronomeOn, setMetronomeOn] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [tempoNotice, setTempoNotice] = useState<string>();
  const tapsRef = useRef<number[]>([]);
  const [volume, setVolume] = useState(() => loadConfig().metronomeVolume);
  useMetronome(getEngine, tempo, metronomeOn, volume);
  const beatGrid = useMemo(
    () => (tempo ? { bpm: tempo.bpm, offsetSec: tempo.offsetSec } : undefined),
    [tempo],
  );

  const detectTempo = async () => {
    setIsDetecting(true);
    setTempoNotice(undefined);
    // Let the "Detecting…" state paint before the analysis blocks the thread.
    await new Promise((resolve) => setTimeout(resolve, 0));
    const estimate = player.detectTempo();
    setIsDetecting(false);
    if (estimate) {
      onChangeTempo({ bpm: estimate.bpm, offsetSec: estimate.offsetSec });
    } else {
      setTempoNotice('No clear beat found. Type the BPM or tap it in.');
    }
  };

  const loadFile = async (file: File, source?: SongLoadSource): Promise<boolean> => {
    if (!(await player.load(file))) return false;
    setTempoNotice(undefined);
    tapsRef.current = [];
    const restored = onSongLoaded(file.name, source);
    if (!restored) void detectTempo();
    return true;
  };

  const changeBpm = (bpm: number) => {
    const rounded = Math.round(bpm * 100) / 100;
    onChangeTempo({
      bpm: rounded,
      offsetSec: tempo ? wrapOffset(tempo.offsetSec, rounded) : 0,
    });
  };

  const tap = () => {
    const now = performance.now();
    const taps = tapsRef.current;
    if (taps.length > 0 && now - taps[taps.length - 1] > TAP_RESET_MS) taps.length = 0;
    taps.push(now);
    if (taps.length > TAP_WINDOW + 1) taps.shift();
    if (taps.length >= 2) {
      const average = (taps[taps.length - 1] - taps[0]) / (taps.length - 1);
      changeBpm(Math.round((60000 / average) * 10) / 10);
    }
  };

  const changeOffset = (offsetSec: number) => {
    if (!tempo) return;
    onChangeTempo({ bpm: tempo.bpm, offsetSec: wrapOffset(offsetSec, tempo.bpm) });
  };
  const shiftBeats = (beats: number) => {
    if (tempo) changeOffset(tempo.offsetSec + beats * (60 / tempo.bpm));
  };

  // No dependency list on purpose: `loadFile` closes over this render's props, and the page
  // must always call the latest one.
  useImperativeHandle(ref, () => ({
    loadFile,
    playMarker: (marker) => void jumpTo(marker.startSec, marker.endSec),
    clearLoop,
  }));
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
              if (file) void loadFile(file);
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
                    beatGrid={beatGrid}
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

          <div
            role="group"
            aria-label="Tempo and metronome"
            className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/50 p-2"
          >
            <button
              type="button"
              onClick={() => setMetronomeOn((on) => !on)}
              disabled={!tempo}
              aria-pressed={metronomeOn}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-sm disabled:cursor-not-allowed disabled:opacity-40 ${
                metronomeOn
                  ? 'border-brand-green bg-brand-green/20 text-brand-green'
                  : 'border-slate-700 hover:bg-slate-800'
              }`}
            >
              <IconMetronome size={16} aria-hidden />
              Metronome
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => {
                const next = Number(e.target.value);
                setVolume(next);
                updateConfig({ metronomeVolume: next });
              }}
              aria-label="Metronome volume"
              title={`Metronome volume ${Math.round(volume * 100)}%`}
              className="h-1.5 w-20 cursor-pointer accent-brand-blue"
            />
            <NumberInput
              value={tempo?.bpm}
              onCommit={changeBpm}
              label="BPM"
              placeholder="BPM"
              min={MIN_BPM / 2}
              max={MAX_BPM * 2}
              decimals={1}
            />
            <span className="text-xs text-slate-400">BPM</span>
            {tempo && (
              <>
                <button
                  type="button"
                  className={smallButton}
                  onClick={() => changeBpm(tempo.bpm / 2)}
                  title="Half time"
                >
                  ÷2
                </button>
                <button
                  type="button"
                  className={smallButton}
                  onClick={() => changeBpm(tempo.bpm * 2)}
                  title="Double time"
                >
                  ×2
                </button>
              </>
            )}
            <button
              type="button"
              className={smallButton}
              onClick={tap}
              title="Tap along to set the BPM"
            >
              <IconHandFinger size={14} aria-hidden />
              Tap
            </button>
            {tempo && (
              <>
                <NumberInput
                  value={tempo.offsetSec * 1000}
                  onCommit={(ms) => changeOffset(ms / 1000)}
                  label="First beat offset in milliseconds"
                  min={-600000}
                  max={600000}
                  className="w-20"
                />
                <span className="text-xs text-slate-400">ms</span>
                <button
                  type="button"
                  className={smallButton}
                  onClick={() => shiftBeats(-1)}
                  title="Move the first beat one beat earlier"
                  aria-label="Move the first beat one beat earlier"
                >
                  −1 beat
                </button>
                <button
                  type="button"
                  className={smallButton}
                  onClick={() => shiftBeats(1)}
                  title="Move the first beat one beat later"
                  aria-label="Move the first beat one beat later"
                >
                  +1 beat
                </button>
              </>
            )}
            <button
              type="button"
              className={smallButton}
              onClick={() => void detectTempo()}
              disabled={isDetecting}
              title="Detect BPM and beat position from the audio"
            >
              {isDetecting ? (
                <IconLoader2 size={14} className="animate-spin" aria-hidden />
              ) : (
                <IconWaveSine size={14} aria-hidden />
              )}
              {isDetecting ? 'Detecting…' : 'Detect'}
            </button>
            {!tempo && !isDetecting && (
              <span className="text-xs text-slate-500">No tempo set.</span>
            )}
            {tempoNotice && (
              <span role="status" className="text-xs text-brand-yellow">
                {tempoNotice}
              </span>
            )}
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
