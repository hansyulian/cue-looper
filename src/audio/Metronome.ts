import type { AudioEngine } from './AudioEngine';
import { BEATS_PER_BAR, planClicks, type MetronomeTempo } from './metronomePlan';

const TICK_MS = 25;
const LOOKAHEAD_SEC = 0.2;
export const DEFAULT_METRONOME_VOLUME = 0.7;

/** Slider position (0..1) to gain. Squared so the slider feels even to the ear. */
export function volumeToGain(volume: number): number {
  const clamped = Math.min(Math.max(volume, 0), 1);
  return clamped * clamped;
}
const CLICK_SEC = 0.05;
/** Two plans for the same beat closer than this are the same click. */
const DEDUPE_SEC = 0.03;

/**
 * Click track locked to the playing song. A short timer looks a little way ahead and
 * schedules clicks on the audio clock, so timing doesn't depend on the timer's jitter.
 */
export class Metronome {
  private tempo?: MetronomeTempo;
  private timer?: ReturnType<typeof setInterval>;
  private active = new Set<{ osc: OscillatorNode; gain: GainNode }>();
  private scheduled: { beat: number; ctxTime: number }[] = [];
  private master?: GainNode;
  private masterCtx?: AudioContext;
  private volume = DEFAULT_METRONOME_VOLUME;

  private engine: AudioEngine;

  constructor(engine: AudioEngine) {
    this.engine = engine;
  }

  setTempo(tempo: MetronomeTempo | undefined): void {
    const changed =
      tempo?.bpm !== this.tempo?.bpm || tempo?.offsetSec !== this.tempo?.offsetSec;
    this.tempo = tempo;
    if (changed) this.reset();
    if (tempo && !this.timer) {
      this.timer = setInterval(() => this.tick(), TICK_MS);
    } else if (!tempo && this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  /** 0 (silent) to 1 (full). Applies right away, including to clicks already queued. */
  setVolume(volume: number): void {
    this.volume = volume;
    if (this.master && this.masterCtx) {
      this.master.gain.setTargetAtTime(
        volumeToGain(volume),
        this.masterCtx.currentTime,
        0.01,
      );
    }
  }

  /** Cancels clicks already queued, e.g. after a seek makes them wrong. */
  reset(): void {
    for (const { osc, gain } of this.active) {
      try {
        osc.stop();
      } catch {
        // already stopped
      }
      osc.disconnect();
      gain.disconnect();
    }
    this.active.clear();
    this.scheduled = [];
  }

  dispose(): void {
    this.setTempo(undefined);
    this.reset();
    this.master?.disconnect();
    this.master = undefined;
  }

  private tick(): void {
    const tempo = this.tempo;
    const info = this.engine.getPlaybackInfo();
    if (!tempo || !info) return;

    const planned = planClicks({
      tempo,
      ctxNow: info.ctxNow,
      position: info.position,
      duration: info.duration,
      loop: info.loop,
      lookaheadSec: LOOKAHEAD_SEC,
    });
    this.scheduled = this.scheduled.filter((s) => s.ctxTime > info.ctxNow - 1);
    for (const click of planned) {
      if (click.ctxTime < info.ctxNow) continue;
      const duplicate = this.scheduled.some(
        (s) => s.beat === click.beat && Math.abs(s.ctxTime - click.ctxTime) < DEDUPE_SEC,
      );
      if (duplicate) continue;
      this.scheduled.push(click);
      const bar = ((click.beat % BEATS_PER_BAR) + BEATS_PER_BAR) % BEATS_PER_BAR;
      this.click(info.ctx, click.ctxTime, bar === 0);
    }
  }

  private getMaster(ctx: AudioContext): GainNode {
    if (!this.master || this.masterCtx !== ctx) {
      this.master = ctx.createGain();
      this.master.gain.value = volumeToGain(this.volume);
      this.master.connect(ctx.destination);
      this.masterCtx = ctx;
    }
    return this.master;
  }

  private click(ctx: AudioContext, time: number, accent: boolean): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = accent ? 1600 : 1000;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(accent ? 1 : 0.7, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + CLICK_SEC);
    osc.connect(gain).connect(this.getMaster(ctx));
    const entry = { osc, gain };
    this.active.add(entry);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
      this.active.delete(entry);
    };
    osc.start(time);
    osc.stop(time + CLICK_SEC + 0.01);
  }
}
