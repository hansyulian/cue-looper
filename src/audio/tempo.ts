/**
 * Offline tempo (BPM) and beat-phase estimation from decoded audio.
 *
 * 1. Reduce the audio to an onset-strength envelope (how sharply the signal "attacks"),
 *    one value per 10 ms hop.
 * 2. Autocorrelate the envelope to find the dominant repeat interval, nudged toward
 *    typical practice tempos so a song isn't reported at half or double speed.
 * 3. Refine with a comb filter: score a grid of evenly spaced beats against the
 *    envelope for fine BPM steps and every phase, keeping the best.
 */

export type TempoEstimate = {
  bpm: number;
  /** Time of a beat in seconds, within the first beat period (0 <= offset < 60/bpm). */
  offsetSec: number;
  /** Peak sharpness of the winning beat grid; roughly > 1.5 means a clear pulse. */
  confidence: number;
};

export const MIN_BPM = 60;
export const MAX_BPM = 200;

const HOP_SEC = 0.01;
const PRIOR_CENTER_BPM = 115;
const PRIOR_SPREAD_OCTAVES = 0.8;
const REFINE_RANGE_BPM = 4;
const REFINE_STEP_BPM = 0.05;
const PHASE_STEP_FRAMES = 0.5;

/** Onset strength per hop: rising edges of the (log) energy of the differenced signal. */
export type OnsetEnvelope = { onset: Float32Array; hopSec: number };

export function onsetEnvelope(
  channels: Float32Array[],
  sampleRate: number,
): OnsetEnvelope {
  const hop = Math.max(1, Math.round(sampleRate * HOP_SEC));
  const length = channels[0]?.length ?? 0;
  const frames = Math.floor(length / hop);
  const hopSec = hop / sampleRate; // the hop is rounded to whole samples
  if (frames < 3) return { onset: new Float32Array(0), hopSec };

  const energy = new Float32Array(frames);
  for (const data of channels) {
    let prev = 0;
    for (let n = 0; n < frames * hop; n++) {
      const d = data[n] - prev;
      prev = data[n];
      energy[(n / hop) | 0] += d * d;
    }
  }

  // Log-compress so quiet attacks count as much as loud ones.
  const level = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    level[i] = Math.log1p(Math.sqrt(energy[i] / (hop * channels.length)) * 200);
  }

  const novelty = new Float32Array(frames);
  for (let i = 1; i < frames; i++) novelty[i] = Math.max(0, level[i] - level[i - 1]);

  // Subtract a local average (about 1 s) so only distinct peaks remain.
  const prefix = new Float64Array(frames + 1);
  for (let i = 0; i < frames; i++) prefix[i + 1] = prefix[i] + novelty[i];
  const half = Math.round(0.5 / HOP_SEC);
  const onset = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    const from = Math.max(0, i - half);
    const to = Math.min(frames, i + half + 1);
    const mean = (prefix[to] - prefix[from]) / (to - from);
    onset[i] = Math.max(0, novelty[i] - mean);
  }
  return { onset, hopSec };
}

function prior(bpm: number): number {
  const octaves = Math.log2(bpm / PRIOR_CENTER_BPM) / PRIOR_SPREAD_OCTAVES;
  return Math.exp(-0.5 * octaves * octaves);
}

function sampleAt(values: Float32Array, x: number): number {
  const i = Math.floor(x);
  if (i < 0 || i >= values.length - 1) return 0;
  const f = x - i;
  return values[i] * (1 - f) + values[i + 1] * f;
}

/**
 * Snap each predicted beat to the nearest onset peak, then fit a straight line through
 * (beat number, onset time). The slope is the true beat period, accurate to far less than
 * one hop, which keeps a metronome aligned across a whole song.
 */
function refineByRegression(
  onset: Float32Array,
  hopSec: number,
  bpm: number,
  phase: number,
): { bpm: number; phase: number } {
  let period = 60 / bpm / hopSec;
  let origin = phase;
  for (let pass = 0; pass < 3; pass++) {
    const reach = pass === 0 ? 3 : 2;
    const points: { k: number; t: number }[] = [];
    for (let k = 0; ; k++) {
      const x = origin + k * period;
      if (x > onset.length - reach - 2) break;
      let peak = -1;
      for (let i = Math.max(1, Math.round(x) - reach); i <= Math.round(x) + reach; i++) {
        if (onset[i] > (peak < 0 ? 0 : onset[peak])) peak = i;
      }
      if (peak < 1) continue;
      // Parabolic interpolation gives the peak position to a fraction of a hop.
      const a = onset[peak - 1];
      const b = onset[peak];
      const c = onset[peak + 1];
      const denom = a - 2 * b + c;
      const shift = denom === 0 ? 0 : (0.5 * (a - c)) / denom;
      points.push({ k, t: peak + Math.max(-0.5, Math.min(0.5, shift)) });
    }
    if (points.length < 8) break;
    const n = points.length;
    const meanK = points.reduce((sum, p) => sum + p.k, 0) / n;
    const meanT = points.reduce((sum, p) => sum + p.t, 0) / n;
    let num = 0;
    let den = 0;
    for (const p of points) {
      num += (p.k - meanK) * (p.t - meanT);
      den += (p.k - meanK) ** 2;
    }
    if (den === 0) break;
    const slope = num / den;
    const intercept = meanT - slope * meanK;
    // Reject fits that wander far from the comb result (a different pulse got picked).
    if (Math.abs(slope - period) > period * 0.03) break;
    period = slope;
    origin = intercept;
  }
  return { bpm: 60 / (period * hopSec), phase: origin };
}

function combScore(onset: Float32Array, periodFrames: number, phase: number): number {
  let sum = 0;
  let count = 0;
  for (let x = phase; x < onset.length - 1; x += periodFrames) {
    sum += sampleAt(onset, x);
    count++;
  }
  return count > 0 ? sum / count : 0;
}

export function estimateTempoFromOnsets(
  envelope: OnsetEnvelope,
): TempoEstimate | undefined {
  const { onset, hopSec } = envelope;
  const frames = onset.length;
  const minLag = Math.floor(60 / MAX_BPM / hopSec);
  const maxLag = Math.ceil(60 / MIN_BPM / hopSec);
  if (frames < maxLag * 3) return undefined;

  let total = 0;
  for (const v of onset) total += v;
  if (total === 0) return undefined;

  // Coarse: autocorrelation weighted by the tempo prior.
  const autocorr = (lag: number) => {
    let sum = 0;
    for (let i = 0; i + lag < frames; i++) sum += onset[i] * onset[i + lag];
    return sum / (frames - lag);
  };
  let bestLag = 0;
  let bestScore = -1;
  for (let lag = minLag; lag <= maxLag; lag++) {
    const bpm = 60 / (lag * hopSec);
    const support = lag * 2 <= frames / 2 ? 0.5 * autocorr(lag * 2) : 0;
    const score = (autocorr(lag) + support) * prior(bpm);
    if (score > bestScore) {
      bestScore = score;
      bestLag = lag;
    }
  }
  if (bestLag === 0) return undefined;

  // Fine: comb filter around the coarse tempo, over every phase.
  const coarseBpm = 60 / (bestLag * hopSec);
  let best = { bpm: coarseBpm, phase: 0, score: -1 };
  let phaseScoreSum = 0;
  let phaseScoreCount = 0;
  for (
    let bpm = Math.max(MIN_BPM, coarseBpm - REFINE_RANGE_BPM);
    bpm <= Math.min(MAX_BPM, coarseBpm + REFINE_RANGE_BPM);
    bpm += REFINE_STEP_BPM
  ) {
    const period = 60 / bpm / hopSec;
    for (let phase = 0; phase < period; phase += PHASE_STEP_FRAMES) {
      const score = combScore(onset, period, phase);
      if (score > best.score) best = { bpm, phase, score };
    }
  }
  // Sharpness: best phase versus the average phase at the winning tempo.
  const period = 60 / best.bpm / hopSec;
  for (let phase = 0; phase < period; phase += PHASE_STEP_FRAMES) {
    phaseScoreSum += combScore(onset, period, phase);
    phaseScoreCount++;
  }
  const average = phaseScoreSum / phaseScoreCount;

  const fitted = refineByRegression(onset, hopSec, best.bpm, best.phase);
  const fittedPeriod = 60 / fitted.bpm / hopSec;
  let phase = fitted.phase % fittedPeriod;
  if (phase < 0) phase += fittedPeriod;

  return {
    bpm: Math.round(fitted.bpm * 100) / 100,
    // An attack that first shows in hop i happened somewhere inside that hop.
    offsetSec: Math.round((phase + 0.5) * hopSec * 1000) / 1000,
    confidence: average > 0 ? best.score / average : 0,
  };
}

export function estimateTempo(
  channels: Float32Array[],
  sampleRate: number,
): TempoEstimate | undefined {
  return estimateTempoFromOnsets(onsetEnvelope(channels, sampleRate));
}
