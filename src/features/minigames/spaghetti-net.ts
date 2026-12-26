// The net itself: knots on springs, strands with a little weight, drawn on one canvas. Runs only while something moves.
import { BOARD, type Spot, type Strand } from '@/game/puzzles/spaghetti';
import { prefersReducedMotion } from '@/lib/motion';

const STEP = 1 / 240;
const SAUCE = { body: '#d9462f', dark: '#701c1c', light: '#ff9a72' };
const CLEAN = { body: '#58b0ff', dark: '#24548f', light: '#c9e6ff' };
/** Height of the waves in a tangled strand, in px. */
const WAVE = 6.5;
/** How long the wriggling goes on after the last touch, in seconds. */
const CALM_AFTER = 3;

class Knot {
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  goal: Spot;
  held = false;
  size = 1;
  grow = 0;
  constructor(readonly el: HTMLElement, at: Spot) {
    [this.x, this.y] = at;
    this.goal = at;
  }
}
/** A strand hangs from two knots and has one weight in the middle, so it bows when dragged and rings when plucked. */
class Line {
  tangled = true;
  wave = 1;
  /** Offset of the middle from where it would hang at rest, in px. */
  bx = 0;
  by = 0;
  vx = 0;
  vy = 0;
  midX = NaN;
  midY = NaN;
  constructor(readonly a: number, readonly b: number, readonly phase: number) {}
}

export class Net {
  readonly knots: Knot[];
  readonly lines: Line[];
  /** Knots glide rather than snap once everything is free, and data runs through the strands. */
  solved = false;
  private ctx: CanvasRenderingContext2D;
  private frame = 0;
  private last = 0;
  private spare = 0;
  private time = 0;
  /** 1 while someone is playing, then fades to 0 and lets the loop stop. */
  private life = 1;
  private idle = 0;
  private motion = 1;
  private scale = 1;
  private sx = 1;
  private sy = 1;

  constructor(private canvas: HTMLCanvasElement, els: HTMLElement[], at: readonly Spot[], strands: readonly Strand[]) {
    this.ctx = canvas.getContext('2d')!;
    this.knots = els.map((el, i) => new Knot(el, at[i]!));
    this.lines = strands.map(([a, b], i) => new Line(a, b, i * 2.4));
  }

  resize(width: number, height: number): void {
    this.scale = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(width * this.scale);
    this.canvas.height = Math.round(height * this.scale);
    this.sx = width / BOARD.width;
    this.sy = height / BOARD.height;
    for (const l of this.lines) l.midX = NaN;
    this.wake();
  }
  toPx = ([x, y]: Spot) => ({ x: x * this.sx, y: y * this.sy });
  toBoard = (x: number, y: number): Spot => [
    Math.round(Math.max(22 / this.sx, Math.min(BOARD.width - 22 / this.sx, x / this.sx))),
    Math.round(Math.max(22 / this.sy, Math.min(BOARD.height - 26 / this.sy, y / this.sy))),
  ];

  /** Colours a strand. One that comes free is plucked like a string. */
  setTangled(i: number, tangled: boolean): void {
    const line = this.lines[i]!;
    if (line.tangled === tangled) return;
    line.tangled = tangled;
    if (tangled) return;
    const a = this.toPx(this.knots[line.a]!.goal);
    const b = this.toPx(this.knots[line.b]!.goal);
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    line.vx -= ((b.y - a.y) / length) * 620;
    line.vy += ((b.x - a.x) / length) * 620;
  }
  wake(): void {
    this.life = this.motion = 1;
    this.idle = 0;
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }
  stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private tick = (now: number): void => {
    const calm = prefersReducedMotion();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.idle += dt;
    if (this.idle > CALM_AFTER || calm) this.life = Math.max(0, this.life - dt * 0.8);
    if (!calm) this.time += dt * this.life;
    for (this.spare += dt; this.spare >= STEP; this.spare -= STEP) this.motion = this.step(calm);
    for (const { el, x, y, size } of this.knots) el.style.transform = `translate(${(x * this.sx).toFixed(2)}px,${(y * this.sy).toFixed(2)}px) scale(${size.toFixed(3)})`;
    this.draw();
    const busy = this.motion > 0.004 || this.life > 0 || this.knots.some((k) => k.held);
    this.frame = busy ? requestAnimationFrame(this.tick) : 0;
  };

  private step(calm: boolean): number {
    let most = 0;
    const k = this.solved ? 90 : 420;
    const drag = 2 * Math.sqrt(k) * (calm ? 1 : 0.68);
    for (const n of this.knots) {
      if (!n.held) {
        n.vx += ((n.goal[0] - n.x) * k - n.vx * drag) * STEP;
        n.vy += ((n.goal[1] - n.y) * k - n.vy * drag) * STEP;
        n.x += n.vx * STEP;
        n.y += n.vy * STEP;
        most = Math.max(most, Math.hypot(n.vx, n.vy) * STEP);
      }
      n.grow += (((n.held ? 1.18 : 1) - n.size) * 1500 - n.grow * 40) * STEP;
      n.size += n.grow * STEP;
      most = Math.max(most, Math.abs(n.grow) * STEP);
    }
    for (const l of this.lines) {
      const a = this.knots[l.a]!;
      const b = this.knots[l.b]!;
      const midX = ((a.x + b.x) / 2) * this.sx;
      const midY = ((a.y + b.y) / 2) * this.sy;
      // The middle stays behind when the ends move, then springs back. Taut strands ring, slack ones flop.
      const [stiff, damp] = calm ? [900, 60] : l.tangled ? [150, 11] : [2600, 15];
      if (!Number.isNaN(l.midX)) {
        const lag = l.tangled ? 0.75 : 0.3;
        l.bx -= (midX - l.midX) * lag;
        l.by -= (midY - l.midY) * lag;
      }
      l.midX = midX;
      l.midY = midY;
      l.vx += (-l.bx * stiff - l.vx * damp) * STEP;
      l.vy += (-l.by * stiff - l.vy * damp) * STEP;
      l.bx += l.vx * STEP;
      l.by += l.vy * STEP;
      const goal = l.tangled ? 1 : 0;
      l.wave += (goal - l.wave) * Math.min(1, STEP * (l.tangled ? 9 : 26));
      most = Math.max(most, Math.hypot(l.vx, l.vy) * STEP, Math.abs(goal - l.wave) * 0.1);
    }
    return most;
  }

  private draw(): void {
    const { ctx, scale, sx, sy, time } = this;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // Free strands lie underneath, whatever is still tangled lies on top.
    for (const l of [...this.lines].sort((a, b) => +a.tangled - +b.tangled)) {
      const a = this.knots[l.a]!;
      const b = this.knots[l.b]!;
      const ax = a.x * sx;
      const ay = a.y * sy;
      const dx = b.x * sx - ax;
      const dy = b.y * sy - ay;
      const length = Math.hypot(dx, dy) || 1;
      const nx = -dy / length;
      const ny = dx / length;
      const pieces = Math.max(6, Math.ceil(length / 9));
      const at = (i: number) => {
        const s = i / pieces;
        const along = s * length;
        const ends = Math.min(1, along / 34, (length - along) / 34);
        const wave = l.wave * WAVE * ends * (Math.sin(along / 8.4 + l.phase + time * 2.4) + 0.4 * Math.sin(along / 14.5 - l.phase - time * 1.6));
        const bow = 4 * s * (1 - s);
        return [ax + dx * s + nx * wave + l.bx * bow, ay + dy * s + ny * wave + l.by * bow] as const;
      };
      const path = new Path2D();
      path.moveTo(ax, ay);
      for (let i = 1, [x, y] = at(1); i < pieces; i++) {
        const [nextX, nextY] = at(i + 1);
        path.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2);
        [x, y] = [nextX, nextY];
      }
      path.lineTo(ax + dx, ay + dy);
      const { body, dark, light } = l.tangled ? SAUCE : CLEAN;
      const line = (color: string, width: number, shift = 0) => {
        ctx.setTransform(scale, 0, 0, scale, 0, shift * scale);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke(path);
      };
      line('rgba(4,6,12,0.4)', 10, 6);
      line(dark, 12, 1.5);
      line(body, 8);
      line(light, 2.2, -1.8);
      if (this.solved) {
        ctx.setLineDash([8, 30]);
        ctx.lineDashOffset = -time * 280;
        line('#fff', 5);
        ctx.setLineDash([]);
      }
    }
  }
}
