// Cables as ropes of small weights, drawn on one canvas. Owns where every peg is; React only hears what got connected.
import { prefersReducedMotion, unseen } from '@/lib/motion';

export interface Paint {
  body: string;
  dark: string;
  light: string;
  /** Body colour while no current flows. */
  dull: string;
}
interface Point {
  x: number;
  y: number;
}

const NODES = 15;
/** Fine enough to look smooth on fast screens. */
const STEP = 1 / 240;
const GRAVITY = 1700;
/** Spring constants for a peg on its way: into a socket (180 ms, 8% overshoot) or home (loose and swingy). */
const SNAP = { k: 960, c: 39 };
const LOOSE = { k: 150, c: 10 };
/** The bright band that runs through every cable at the end: how long it takes, and how long it is. */
const SURGE = { ms: 340, length: 74 };
/** A held or plugged cable has rope to spare and sags; a loose one droops from its block. */
const slackFor = (c: Cable, reach: number) => (c.held || c.seated ? 26 + reach * 0.09 : 20);

export class Cable {
  /** Where it leaves its block, where the peg is, and where the peg wants to be. */
  readonly from: Point = { x: 0, y: 0 };
  readonly at: Point = { x: 0, y: 0 };
  readonly goal: Point = { x: 0, y: 0 };
  readonly v: Point = { x: 0, y: 0 };
  /** The hand decides where the peg is. */
  held = false;
  seated = false;
  live = false;
  /** Called once, when the peg reaches its goal. */
  onArrive: (() => void) | undefined;
  tilt = 0;
  /** How firmly a socket has hold of it, 0..1. It straightens out on the way in. */
  pull = 0;
  /** Lifted in the hand, squashed for a moment when it lands. */
  size = 1;
  grow = 0;
  length = 0;
  /** x, y, previous x, previous y per node. */
  readonly rope = new Float32Array(NODES * 4);

  constructor(readonly el: HTMLElement, readonly paint: Paint, readonly restTilt: number) {}

}

export class CableRig {
  readonly cables: Cable[];
  private ctx: CanvasRenderingContext2D;
  private frame = 0;
  private last = 0;
  private spare = 0;
  private flow = 0;
  private surgeAt = 0;
  /** How far things moved in the last step, in px. A fast screen draws several frames between steps. */
  private motion = 0;
  private scale = 1;

  constructor(private canvas: HTMLCanvasElement, cables: Cable[]) {
    this.cables = cables;
    this.ctx = canvas.getContext('2d')!;
  }

  resize(width: number, height: number): void {
    this.scale = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(width * this.scale);
    this.canvas.height = Math.round(height * this.scale);
    this.wake();
  }
  /** Puts everything where it belongs, already hanging still. */
  settle(): void {
    for (const c of this.cables) {
      const { from, at, goal, rope } = c;
      Object.assign(at, goal);
      c.v.x = c.v.y = c.grow = 0;
      c.size = 1;
      const reach = Math.hypot(at.x - from.x, at.y - from.y);
      c.length = reach + slackFor(c, reach);
      c.tilt = c.seated ? 0 : c.restTilt;
      for (let n = 0; n < NODES; n++) {
        const t = n / (NODES - 1);
        const x = from.x + (at.x - from.x) * t;
        const y = from.y + (at.y - from.y) * t;
        rope.set([x, y, x, y], n * 4);
      }
      for (let i = 0; i < 160; i++) this.step(c, true);
    }
    this.wake();
  }
  wake(): void {
    this.motion = 1;
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }
  stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }
  /** Everything is connected: a bright front runs through all cables. */
  surge(): void {
    this.surgeAt = performance.now();
    this.wake();
  }

  private tick = (now: number): void => {
    if (unseen(this.canvas)) return void (this.frame = requestAnimationFrame(this.tick));
    const calm = prefersReducedMotion();
    this.spare += Math.min(0.05, (now - this.last) / 1000);
    this.flow += Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    for (; this.spare >= STEP; this.spare -= STEP) this.motion = Math.max(...this.cables.map((c) => this.step(c, calm)));
    for (const c of this.cables) {
      const { el, at, tilt, size } = c;
      el.style.transform = `translate(${at.x}px,${at.y}px) rotate(${tilt.toFixed(2)}deg) scale(${size.toFixed(3)})`;
    }
    this.draw(now, calm);
    const busy = this.motion > 0.006 || this.cables.some((c) => c.held || (c.live && !calm));
    this.frame = busy ? requestAnimationFrame(this.tick) : 0;
  };

  /** Advances one cable. Returns how far anything moved. */
  private step(c: Cable, calm: boolean): number {
    const { at, v, goal, from, rope } = c;
    let moved = 0;
    if (!c.held) {
      const { k, c: drag } = c.seated ? SNAP : LOOSE;
      const damping = calm ? 2 * Math.sqrt(k) : drag;
      v.x += ((goal.x - at.x) * k - v.x * damping) * STEP;
      v.y += ((goal.y - at.y) * k - v.y * damping) * STEP;
      at.x += v.x * STEP;
      at.y += v.y * STEP;
      moved = Math.hypot(v.x, v.y) * STEP;
      if (c.onArrive && Math.hypot(goal.x - at.x, goal.y - at.y) < 3) {
        const arrive = c.onArrive;
        c.onArrive = undefined;
        c.grow = -9;
        arrive();
      }
    }
    const lean = c.held ? Math.max(-14, Math.min(14, v.x * 0.018)) * (1 - c.pull) : c.seated ? 0 : c.restTilt + v.y * 0.03;
    c.tilt += (lean - c.tilt) * Math.min(1, STEP * (c.seated || c.pull ? 30 : 14));
    c.grow += (((c.held ? 1.16 : 1) - c.size) * 1500 - c.grow * 42) * STEP;
    c.size += c.grow * STEP;

    const reach = Math.hypot(at.x - from.x, at.y - from.y);
    c.length += (reach + slackFor(c, reach) - c.length) * Math.min(1, STEP * 16);
    const link = c.length / (NODES - 1);
    const drag = calm ? 0.94 : 0.993;
    for (let n = 2; n < NODES - 2; n++) {
      const i = n * 4;
      const x = rope[i]!;
      const y = rope[i + 1]!;
      const dx = (x - rope[i + 2]!) * drag;
      const dy = (y - rope[i + 3]!) * drag + GRAVITY * STEP * STEP;
      rope[i] = x + dx;
      rope[i + 1] = y + dy;
      rope[i + 2] = x;
      rope[i + 3] = y;
    }
    // Both ends are stiff, like the sleeve on a real plug.
    this.pin(rope, 0, from.x, from.y);
    this.pin(rope, 1, from.x + 9, from.y + 1);
    this.pin(rope, NODES - 2, at.x - 13, at.y + 3);
    this.pin(rope, NODES - 1, at.x, at.y + 2);
    for (let pass = 0; pass < 6; pass++) {
      for (let n = 1; n < NODES - 2; n++) {
        const a = n * 4;
        const b = a + 4;
        const dx = rope[b]! - rope[a]!;
        const dy = rope[b + 1]! - rope[a + 1]!;
        const d = Math.hypot(dx, dy) || 0.001;
        const pull = (d - link) / d;
        const wa = n === 1 ? 0 : n + 1 === NODES - 2 ? 1 : 0.5;
        const wb = n + 1 === NODES - 2 ? 0 : 1 - wa;
        rope[a] = rope[a]! + dx * pull * wa;
        rope[a + 1] = rope[a + 1]! + dy * pull * wa;
        rope[b] = rope[b]! - dx * pull * wb;
        rope[b + 1] = rope[b + 1]! - dy * pull * wb;
      }
    }
    const mid = (NODES >> 1) * 4;
    return Math.max(moved, Math.hypot(rope[mid]! - rope[mid + 2]!, rope[mid + 1]! - rope[mid + 3]!));
  }
  private pin(rope: Float32Array, n: number, x: number, y: number): void {
    rope[n * 4] = rope[n * 4 + 2] = x;
    rope[n * 4 + 1] = rope[n * 4 + 3] = y;
  }

  private draw(now: number, calm: boolean): void {
    const { ctx, scale } = this;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.lineJoin = 'round';
    // Whatever is in the hand belongs on top.
    const order = [...this.cables].sort((a, b) => +a.held - +b.held);
    order.forEach((c, i) => {
      const { rope, paint } = c;
      const path = new Path2D();
      path.moveTo(rope[0]!, rope[1]!);
      for (let n = 1; n < NODES - 1; n++) {
        const k = n * 4;
        path.quadraticCurveTo(rope[k]!, rope[k + 1]!, (rope[k]! + rope[k + 4]!) / 2, (rope[k + 1]! + rope[k + 5]!) / 2);
      }
      path.lineTo(rope[NODES * 4 - 4]!, rope[NODES * 4 - 3]!);
      const line = (color: string, width: number, dy = 0, dash: number[] = [], offset = 0) => {
        ctx.setTransform(scale, 0, 0, scale, 0, dy * scale);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.setLineDash(dash);
        ctx.lineDashOffset = offset;
        ctx.stroke(path);
      };
      ctx.lineCap = 'round';
      line('rgba(4,6,12,0.45)', 9, c.held ? 13 : 6);
      line(paint.dark, 12, 1);
      line(c.live ? paint.body : paint.dull, 8);
      ctx.lineCap = 'butt';
      line(paint.light, 2, -2);
      if (c.live) line('#fff', 5, 0, calm ? [] : [7, 33], -this.flow * (this.surgeAt ? 320 : 130));
      const front = this.surgeAt ? (now - this.surgeAt - i * 45) / SURGE.ms : 0;
      if (front > 0 && front < 1 && !calm) line('#fff', 10, 0, [SURGE.length, 9999], SURGE.length - front * (c.length + SURGE.length));
    });
  }
}
