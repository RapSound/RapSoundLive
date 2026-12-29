/** Horloge de lecture indépendante de React. */
export class Clock {
  time = 0;
  playing = false;
  design: boolean;
  duration = Infinity;
  onEnd?: () => void;
  private raf = 0;
  private last = 0;
  private subs = new Set<() => void>();

  constructor(design = false) { this.design = design; }

  subscribe = (fn: () => void) => {
    this.subs.add(fn);
    return () => { this.subs.delete(fn); };
  };
  private emit() { this.subs.forEach((f) => f()); }

  private tick = (now: number) => {
    if (!this.playing) return;
    this.time += Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (this.time >= this.duration) {
      this.time = this.duration;
      this.playing = false;
      this.emit();
      this.onEnd?.();
      return;
    }
    this.emit();
    this.raf = requestAnimationFrame(this.tick);
  };

  play() {
    if (this.playing) return;
    if (this.time >= this.duration) this.time = 0;
    this.playing = true;
    this.design = false;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
    this.emit();
  }
  pause() {
    this.playing = false;
    cancelAnimationFrame(this.raf);
    this.emit();
  }
  seek(t: number) {
    this.time = Math.max(0, Math.min(t, this.duration));
    this.design = false;
    this.last = performance.now();
    this.emit();
  }
  stop(design = true) {
    this.pause();
    this.time = 0;
    this.design = design;
    this.emit();
  }
}
