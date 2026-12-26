import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { BEATS_PER_BAR } from '../audio/metronomePlan';

const COLORS = {
  played: 'rgb(48 111 199)', // brand blue
  unplayed: 'rgb(71 85 105)', // slate-600
  marker: 'rgb(246 194 74)', // brand yellow
  playhead: 'rgb(241 245 249)', // slate-100
  beat: 'rgb(148 163 184 / 0.25)', // slate-400, faint
  bar: 'rgb(246 194 74 / 0.45)', // brand yellow, the first beat of each bar
};
const MIN_BEAT_SPACING_PX = 6;
const BAR_WIDTH = 2;
const BAR_GAP = 1;
const KEY_SEEK_SEC = 5;

type WaveformProps = {
  peaks: Float32Array;
  positionSec: number;
  durationSec: number;
  markerTimes?: number[];
  /** Draws the beat grid when set. */
  beatGrid?: { bpm: number; offsetSec: number };
  onSeek: (sec: number) => void;
};

export function Waveform(props: WaveformProps) {
  const { peaks, positionSec, durationSec, markerTimes = [], beatGrid, onSeek } = props;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || size.width === 0 || durationSec <= 0) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(size.width * dpr);
    canvas.height = Math.round(size.height * dpr);
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size.width, size.height);

    const { width, height } = size;
    const step = BAR_WIDTH + BAR_GAP;
    const barCount = Math.max(1, Math.floor(width / step));
    const playedX = (positionSec / durationSec) * width;
    const mid = height / 2;

    for (let i = 0; i < barCount; i++) {
      const from = Math.floor((i / barCount) * peaks.length);
      const to = Math.max(from + 1, Math.floor(((i + 1) / barCount) * peaks.length));
      let peak = 0;
      for (let j = from; j < to; j++) peak = Math.max(peak, peaks[j]);
      const barHeight = Math.max(2, peak * (height - 8));
      const x = i * step;
      ctx.fillStyle = x + BAR_WIDTH <= playedX ? COLORS.played : COLORS.unplayed;
      ctx.fillRect(x, mid - barHeight / 2, BAR_WIDTH, barHeight);
    }

    if (beatGrid) {
      const period = 60 / beatGrid.bpm;
      if ((period / durationSec) * width >= MIN_BEAT_SPACING_PX) {
        const first = Math.ceil(-beatGrid.offsetSec / period);
        for (let beat = first; ; beat++) {
          const t = beatGrid.offsetSec + beat * period;
          if (t > durationSec) break;
          const isBarStart =
            ((beat % BEATS_PER_BAR) + BEATS_PER_BAR) % BEATS_PER_BAR === 0;
          ctx.fillStyle = isBarStart ? COLORS.bar : COLORS.beat;
          ctx.fillRect(Math.round((t / durationSec) * width), 0, 1, height);
        }
      }
    }

    ctx.fillStyle = COLORS.marker;
    for (const t of markerTimes) {
      ctx.fillRect((t / durationSec) * width - 1, 0, 2, height);
    }

    ctx.fillStyle = COLORS.playhead;
    ctx.fillRect(playedX - 1, 0, 2, height);
  }, [peaks, positionSec, durationSec, markerTimes, beatGrid, size]);

  const seekFromPointer = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
    onSeek(ratio * durationSec);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLCanvasElement>) => {
    if (e.key === 'ArrowLeft') onSeek(Math.max(0, positionSec - KEY_SEEK_SEC));
    else if (e.key === 'ArrowRight')
      onSeek(Math.min(durationSec, positionSec + KEY_SEEK_SEC));
    else if (e.key === 'Home') onSeek(0);
    else if (e.key === 'End') onSeek(durationSec);
    else return;
    e.preventDefault();
  };

  return (
    <canvas
      ref={canvasRef}
      role="slider"
      tabIndex={0}
      aria-label="Seek"
      aria-valuemin={0}
      aria-valuemax={Math.round(durationSec)}
      aria-valuenow={Math.round(positionSec)}
      onKeyDown={onKeyDown}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        seekFromPointer(e);
      }}
      onPointerMove={(e) => dragging && seekFromPointer(e)}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
      className="h-full w-full cursor-pointer touch-none rounded-lg bg-slate-950 focus-visible:outline-2 focus-visible:outline-brand-blue"
    />
  );
}
