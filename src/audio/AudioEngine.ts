import { estimateTempo, type TempoEstimate } from './tempo';

/**
 * Plays a decoded AudioBuffer through AudioBufferSourceNode instances.
 * The playhead is derived from AudioContext.currentTime, never from an <audio> element.
 */
const MIN_LOOP_SEC = 0.05;

export type AudioLoop = { start: number; end: number };

export type PlaybackInfo = {
  ctx: AudioContext;
  /** `ctx.currentTime` and `position` are read together so they describe the same instant. */
  ctxNow: number;
  position: number;
  loop?: AudioLoop;
  duration: number;
};

export class AudioEngine {
  private ctx?: AudioContext;
  private buffer?: AudioBuffer;
  private source?: AudioBufferSourceNode;
  private startedAt = 0; // ctx time corresponding to buffer position 0
  private offset = 0; // buffer position while paused
  private playing = false;
  private loop?: AudioLoop;
  onEnded?: () => void;
  private transportListeners = new Set<() => void>();

  /** Called after any play, pause, seek, jump, loop change or load. Returns an unsubscribe. */
  addTransportListener(listener: () => void): () => void {
    this.transportListeners.add(listener);
    return () => this.transportListeners.delete(listener);
  }

  private notifyTransport(): void {
    this.transportListeners.forEach((listener) => listener());
  }

  /** Snapshot for schedulers, or undefined unless audio is currently playing. */
  getPlaybackInfo(): PlaybackInfo | undefined {
    if (!this.playing || !this.ctx || !this.buffer) return undefined;
    const ctxNow = this.ctx.currentTime;
    return {
      ctx: this.ctx,
      ctxNow,
      position: this.position,
      loop: this.loop,
      duration: this.buffer.duration,
    };
  }

  /** Estimates BPM and beat phase of the loaded song; undefined if no clear pulse. */
  detectTempo(): TempoEstimate | undefined {
    const buffer = this.buffer;
    if (!buffer) return undefined;
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) =>
      buffer.getChannelData(c),
    );
    return estimateTempo(channels, buffer.sampleRate);
  }

  get duration(): number {
    return this.buffer?.duration ?? 0;
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  get position(): number {
    if (!this.buffer) return 0;
    if (!this.playing || !this.ctx) return this.offset;
    let raw = this.ctx.currentTime - this.startedAt;
    const loop = this.loop;
    if (loop && raw >= loop.end) {
      raw = loop.start + ((raw - loop.start) % (loop.end - loop.start));
    }
    return Math.min(raw, this.buffer.duration);
  }

  get activeLoop(): AudioLoop | undefined {
    return this.loop;
  }

  /** Reduces the buffer to `count` normalized (0..1) peak amplitudes across all channels. */
  getPeaks(count: number): Float32Array {
    const peaks = new Float32Array(count);
    const buffer = this.buffer;
    if (!buffer) return peaks;
    const samplesPerPeak = Math.max(1, Math.floor(buffer.length / count));
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < count; i++) {
        const end = Math.min(data.length, (i + 1) * samplesPerPeak);
        let max = peaks[i];
        for (let j = i * samplesPerPeak; j < end; j++) {
          const v = Math.abs(data[j]);
          if (v > max) max = v;
        }
        peaks[i] = max;
      }
    }
    const overall = peaks.reduce((a, b) => Math.max(a, b), 0);
    if (overall > 0) for (let i = 0; i < count; i++) peaks[i] /= overall;
    return peaks;
  }

  async load(file: File): Promise<void> {
    const ctx = this.getContext();
    const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
    this.stopSource();
    this.buffer = decoded;
    this.offset = 0;
    this.loop = undefined;
    this.playing = false;
    this.notifyTransport();
  }

  async play(): Promise<void> {
    const ctx = this.ctx;
    const buffer = this.buffer;
    if (!ctx || !buffer || this.playing) return;
    if (ctx.state === 'suspended') await ctx.resume();
    if (this.offset >= buffer.duration) this.offset = 0;
    this.startSource(this.offset);
    this.notifyTransport();
  }

  pause(): void {
    if (!this.playing) return;
    this.offset = this.position;
    this.stopSource();
    this.playing = false;
    this.notifyTransport();
  }

  /**
   * Jumps to `startSec` and plays (starting playback if paused). With `endSec` it loops
   * [startSec, endSec] until another jump or seek.
   */
  async jump(startSec: number, endSec?: number): Promise<void> {
    const buffer = this.buffer;
    if (!buffer) return;
    const start = Math.min(Math.max(startSec, 0), buffer.duration);
    const end = endSec === undefined ? undefined : Math.min(endSec, buffer.duration);
    this.loop =
      end !== undefined && end - start >= MIN_LOOP_SEC ? { start, end } : undefined;
    if (this.playing) {
      this.stopSource();
      this.startSource(start);
    } else {
      this.offset = start;
      await this.play();
    }
    this.notifyTransport();
  }

  /** Leaves the loop but keeps the playhead and the play/pause state as they are. */
  clearLoop(): void {
    if (!this.loop) return;
    const position = this.position;
    this.loop = undefined;
    if (this.playing) {
      this.stopSource();
      this.startSource(position);
    } else {
      this.offset = position;
    }
    this.notifyTransport();
  }

  /** Manual seek; leaves any active loop. */
  seek(sec: number): void {
    if (!this.buffer) return;
    this.loop = undefined;
    const target = Math.min(Math.max(sec, 0), this.buffer.duration);
    if (this.playing) {
      this.stopSource();
      this.startSource(target);
    } else {
      this.offset = target;
    }
    this.notifyTransport();
  }

  dispose(): void {
    this.stopSource();
    this.playing = false;
    void this.ctx?.close();
    this.ctx = undefined;
    this.buffer = undefined;
  }

  private getContext(): AudioContext {
    this.ctx ??= new AudioContext();
    return this.ctx;
  }

  private startSource(offsetSec: number): void {
    const ctx = this.ctx!;
    const source = ctx.createBufferSource();
    source.buffer = this.buffer!;
    if (this.loop) {
      source.loop = true;
      source.loopStart = this.loop.start;
      source.loopEnd = this.loop.end;
    }
    source.connect(ctx.destination);
    source.onended = () => {
      // Only fires for natural end: stopSource() detaches this handler first.
      this.source = undefined;
      this.playing = false;
      this.offset = 0;
      this.notifyTransport();
      this.onEnded?.();
    };
    source.start(0, offsetSec);
    this.startedAt = ctx.currentTime - offsetSec;
    this.source = source;
    this.playing = true;
  }

  private stopSource(): void {
    const source = this.source;
    if (!source) return;
    source.onended = null;
    try {
      source.stop();
    } catch {
      // already stopped
    }
    source.disconnect();
    this.source = undefined;
  }
}
