import type { AudioLoop } from './AudioEngine';

/** Beats per bar. The offset marks the first beat of a bar, which gets the accent. */
export const BEATS_PER_BAR = 4;

export type MetronomeTempo = {
  bpm: number;
  /** Song time of the first beat of a bar; the grid extends both ways from it. */
  offsetSec: number;
};

export type PlannedClick = {
  /** Beat number on the song's grid; beat 0 is at `offsetSec`. */
  beat: number;
  /** AudioContext time to start the click. */
  ctxTime: number;
};

/** Beats whose song time falls in [from, to). */
export function beatsInRange(tempo: MetronomeTempo, from: number, to: number): number[] {
  const period = 60 / tempo.bpm;
  const beats: number[] = [];
  for (
    let beat = Math.ceil((from - tempo.offsetSec) / period - 1e-9) + 0; // + 0 turns -0 into 0
    tempo.offsetSec + beat * period < to;
    beat++
  ) {
    beats.push(beat);
  }
  return beats;
}

/**
 * Clicks to schedule for the next `lookaheadSec` of audio time, given where the song is
 * right now. Follows a loop: a window that crosses the loop end continues from its start.
 */
export function planClicks(options: {
  tempo: MetronomeTempo;
  ctxNow: number;
  position: number;
  duration: number;
  loop?: AudioLoop;
  lookaheadSec: number;
}): PlannedClick[] {
  const { tempo, ctxNow, position, duration, loop, lookaheadSec } = options;
  const clicks: PlannedClick[] = [];
  const period = 60 / tempo.bpm;

  const addWindow = (songFrom: number, songTo: number, ctxAtFrom: number) => {
    for (const beat of beatsInRange(tempo, songFrom, songTo)) {
      clicks.push({
        beat,
        ctxTime: ctxAtFrom + (tempo.offsetSec + beat * period - songFrom),
      });
    }
  };

  if (loop && position < loop.end) {
    const untilLoopEnd = loop.end - position;
    if (untilLoopEnd >= lookaheadSec) {
      addWindow(position, position + lookaheadSec, ctxNow);
    } else {
      addWindow(position, loop.end, ctxNow);
      // Past the loop end the song continues from the loop start (one wrap is enough
      // unless the loop is shorter than the lookahead, which MIN_LOOP_SEC rules out).
      const rest = Math.min(lookaheadSec - untilLoopEnd, loop.end - loop.start);
      addWindow(loop.start, loop.start + rest, ctxNow + untilLoopEnd);
    }
  } else {
    addWindow(position, Math.min(position + lookaheadSec, duration), ctxNow);
  }
  return clicks;
}
