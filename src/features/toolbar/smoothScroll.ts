/** Time constant of the glide: smaller feels snappier, larger feels floatier. */
const EASE_MS = 95;
/** How far (in ms of travel) a flick keeps coasting after release. */
const INERTIA_MS = 220;
const MIN_FLICK_SPEED = 0.06; // px per ms

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/**
 * Eases an element's scroll position towards a target instead of jumping, and adds
 * momentum to drag-scrolling. One instance drives one scroll container.
 */
export class SmoothScroller {
  private element: HTMLElement | null = null;
  private vertical = false;
  private current = 0;
  private target = 0;
  private frame: number | null = null;
  private lastTime = 0;
  private samples: { time: number; position: number }[] = [];

  attach(element: HTMLElement, vertical: boolean): void {
    this.stop();
    this.element = element;
    this.vertical = vertical;
    this.current = this.read();
    this.target = this.current;
  }

  detach(): void {
    this.stop();
    this.element = null;
  }

  /** Eased scroll by a distance (mouse wheel). Repeated calls accumulate. */
  scrollBy(delta: number): void {
    if (!this.element) return;
    const base = this.frame !== null ? this.target : this.read();
    this.target = clamp(base + delta, 0, this.max());
    this.run();
  }

  /** Eased scroll to an absolute position. */
  scrollTo(position: number): void {
    if (!this.element) return;
    this.target = clamp(position, 0, this.max());
    this.run();
  }

  /** Immediate scroll that follows the pointer 1:1 while dragging. */
  dragBy(delta: number): void {
    if (!this.element) return;
    this.cancelFrame();
    this.current = clamp(this.read() + delta, 0, this.max());
    this.target = this.current;
    this.write(this.current);
    this.samples.push({ time: performance.now(), position: this.current });
    if (this.samples.length > 6) this.samples.shift();
  }

  /** Ends a drag; a quick flick keeps gliding for a moment. */
  release(): void {
    const samples = this.samples;
    this.samples = [];
    if (!this.element || samples.length < 2) return;
    const first = samples[0];
    const last = samples[samples.length - 1];
    const elapsed = last.time - first.time;
    // A pause before release means no flick.
    if (elapsed <= 0 || performance.now() - last.time > 80) return;
    const speed = (last.position - first.position) / elapsed;
    if (Math.abs(speed) < MIN_FLICK_SPEED) return;
    this.target = clamp(this.current + speed * INERTIA_MS, 0, this.max());
    this.run();
  }

  stop(): void {
    this.cancelFrame();
    this.samples = [];
  }

  private run(): void {
    if (this.frame !== null) return;
    this.current = this.read();
    this.lastTime = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number): void => {
    this.frame = null;
    if (!this.element) return;
    const dt = Math.min(now - this.lastTime, 50);
    this.lastTime = now;
    const remaining = this.target - this.current;
    if (Math.abs(remaining) < 0.5) {
      this.current = this.target;
      this.write(this.current);
      return;
    }
    this.current += remaining * (1 - Math.exp(-dt / EASE_MS));
    this.write(this.current);
    this.frame = requestAnimationFrame(this.tick);
  };

  private cancelFrame(): void {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
  }

  private read(): number {
    if (!this.element) return 0;
    return this.vertical ? this.element.scrollTop : this.element.scrollLeft;
  }

  private write(position: number): void {
    if (!this.element) return;
    if (this.vertical) this.element.scrollTop = position;
    else this.element.scrollLeft = position;
  }

  private max(): number {
    if (!this.element) return 0;
    return this.vertical
      ? this.element.scrollHeight - this.element.clientHeight
      : this.element.scrollWidth - this.element.clientWidth;
  }
}
