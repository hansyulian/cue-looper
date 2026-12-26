/**
 * Plays a decoded AudioBuffer through AudioBufferSourceNode instances.
 * The playhead is derived from AudioContext.currentTime, never from an <audio> element.
 */
export class AudioEngine {
  private ctx?: AudioContext;
  private buffer?: AudioBuffer;
  private source?: AudioBufferSourceNode;
  private startedAt = 0; // ctx time corresponding to buffer position 0
  private offset = 0; // buffer position while paused
  private playing = false;
  onEnded?: () => void;

  get duration(): number {
    return this.buffer?.duration ?? 0;
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  get position(): number {
    if (!this.buffer) return 0;
    if (!this.playing || !this.ctx) return this.offset;
    return Math.min(this.ctx.currentTime - this.startedAt, this.buffer.duration);
  }

  async load(file: File): Promise<void> {
    const ctx = this.getContext();
    const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
    this.stopSource();
    this.buffer = decoded;
    this.offset = 0;
    this.playing = false;
  }

  async play(): Promise<void> {
    const ctx = this.ctx;
    const buffer = this.buffer;
    if (!ctx || !buffer || this.playing) return;
    if (ctx.state === 'suspended') await ctx.resume();
    if (this.offset >= buffer.duration) this.offset = 0;
    this.startSource(this.offset);
  }

  pause(): void {
    if (!this.playing) return;
    this.offset = this.position;
    this.stopSource();
    this.playing = false;
  }

  seek(sec: number): void {
    if (!this.buffer) return;
    const target = Math.min(Math.max(sec, 0), this.buffer.duration);
    if (this.playing) {
      this.stopSource();
      this.startSource(target);
    } else {
      this.offset = target;
    }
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
    source.connect(ctx.destination);
    source.onended = () => {
      // Only fires for natural end: stopSource() detaches this handler first.
      this.source = undefined;
      this.playing = false;
      this.offset = 0;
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
