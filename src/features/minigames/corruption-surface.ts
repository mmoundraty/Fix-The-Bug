// The dirt itself: a grid of crusty pixels that thins, glows and pops under the scrubber.
// Plain canvas and typed arrays; no React in here because it runs every frame.
import { CELLS_PER_LINE, CELL_PX, type CorruptionSpec, corruptionField } from '@/game/puzzles/corruption';

const ROT = ['#e88148', '#ab4a38', '#742f34', '#47202b', '#2b1522'];
const LIGHT = ['#ffb27a', '#d06a4c', '#97474a', '#653340', '#432535'];
const DARK = ['#b3582e', '#7c3029', '#521f27', '#30141f', '#190b14'];
/** Toughness at which ordinary crust looks one step thicker. */
const LEVELS = [0.2, 0.46, 0.8, 1.06];
/** A line of code counts as clean with this share of its cells left; the last crumbs fall off on their own. */
const LINE_CLEAN = 0.06;

export interface Stroke {
  /** Path in cells. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Toughness removed per second at the centre. */
  power: number;
  dt: number;
  /** Half extents in cells and the direction the head faces. A round head has equal extents. */
  rx: number;
  ry: number;
  angle: number;
}

export class CorruptionSurface {
  readonly cols: number;
  readonly rows: number;
  readonly hp: Float32Array;
  private readonly grain: Uint8Array;
  private readonly total: number;
  private readonly cells: number;
  /** Dirty cells per line of code: at the start, and now. */
  private readonly lineTotal: Uint16Array;
  private readonly lineLeft: Uint16Array;
  private readonly lineDone: Uint8Array;
  /** Cells falling off by themselves: remaining delay in seconds, or 0. */
  private readonly falling: Float32Array;
  private readonly lit: Uint8Array;
  private left: number;
  private cellsLeft: number;
  private ctx: CanvasRenderingContext2D;
  private size = 8;
  private readonly levels: readonly number[];
  sonar = 0;

  constructor(private canvas: HTMLCanvasElement, spec: CorruptionSpec) {
    this.cols = spec.cols;
    this.rows = spec.rows;
    this.hp = corruptionField(spec);
    const n = this.hp.length;
    // Cosmetic only, so a cheap hash is plenty.
    this.grain = Uint8Array.from({ length: n }, (_, i) => (Math.imul(i + 1, 2654435761) ^ Math.imul(i + 7, 40503)) >>> 24);
    this.falling = new Float32Array(n);
    this.lit = new Uint8Array(n);
    const lines = Math.ceil(this.rows / CELLS_PER_LINE);
    this.lineTotal = new Uint16Array(lines);
    this.lineDone = new Uint8Array(lines);
    for (let i = 0; i < n; i++) if (this.hp[i]! > 0) this.lineTotal[this.lineOf(i)]!++;
    this.lineLeft = this.lineTotal.slice();
    this.lineTotal.forEach((t, l) => (this.lineDone[l] = t ? 0 : 1));
    this.total = this.hp.reduce((a, b) => a + b, 0);
    this.left = this.total;
    this.cells = this.cellsLeft = this.lineTotal.reduce((a, b) => a + b, 0);
    this.ctx = canvas.getContext('2d')!;
    // Tougher dirt is darker, but never one flat slab: the steps stretch along with it.
    this.levels = LEVELS.map((l) => l * (0.45 + 0.55 * spec.thickness));
  }
  private lineOf = (i: number) => Math.floor(Math.floor(i / this.cols) / CELLS_PER_LINE);

  /** Backing store at whole device pixels per cell, so edges stay crisp at any zoom. */
  resize(cssCell: number): void {
    this.size = Math.max(3, Math.round(cssCell * Math.min(2, window.devicePixelRatio || 1)));
    this.canvas.width = this.cols * this.size;
    this.canvas.height = this.rows * this.size;
    this.draw();
  }

  /** Mostly what the eye sees (cells gone), partly how thin the rest has become, so every stroke counts for something. */
  get cleared(): number {
    if (this.cellsLeft === 0) return 1;
    return 1 - (0.75 * this.cellsLeft) / this.cells - (0.25 * Math.max(0, this.left)) / this.total;
  }
  has = (x: number, y: number) => x >= 0 && y >= 0 && x < this.cols && y < this.rows && this.hp[(y | 0) * this.cols + (x | 0)]! > 0;

  private damage(i: number, amount: number, popped: number[]): void {
    const was = this.hp[i]!;
    if (was <= 0) return;
    const now = Math.max(0, was - amount);
    this.hp[i] = now;
    this.left -= was - now;
    if (now > 0) return;
    this.cellsLeft--;
    this.lineLeft[this.lineOf(i)]!--;
    popped.push(i);
  }

  /** Wears cells down along a path. Returns the cells that popped and how much dirt was touched (0..1). */
  scrub(s: Stroke): { popped: number[]; contact: number } {
    const popped: number[] = [];
    const reach = Math.max(s.rx, s.ry);
    const distance = Math.hypot(s.x1 - s.x0, s.y1 - s.y0);
    const steps = Math.max(1, Math.ceil(distance / Math.max(0.5, Math.min(s.rx, s.ry) * 0.6)));
    const dose = (s.power * s.dt) / steps;
    const cos = Math.cos(s.angle);
    const sin = Math.sin(s.angle);
    let touched = 0;
    let looked = 0;
    for (let k = 1; k <= steps; k++) {
      const cx = s.x0 + ((s.x1 - s.x0) * k) / steps;
      const cy = s.y0 + ((s.y1 - s.y0) * k) / steps;
      const y1 = Math.min(this.rows - 1, Math.ceil(cy + reach));
      const x1 = Math.min(this.cols - 1, Math.ceil(cx + reach));
      for (let y = Math.max(0, Math.floor(cy - reach)); y <= y1; y++) {
        for (let x = Math.max(0, Math.floor(cx - reach)); x <= x1; x++) {
          const dx = x + 0.5 - cx;
          const dy = y + 0.5 - cy;
          const u = (dx * cos + dy * sin) / s.rx;
          const v = (dy * cos - dx * sin) / s.ry;
          const d = u * u + v * v;
          if (d > 1) continue;
          looked++;
          const i = y * this.cols + x;
          if (this.hp[i]! <= 0) continue;
          touched++;
          this.damage(i, dose * (1.15 - 0.55 * d), popped);
        }
      }
    }
    this.draw(Math.min(s.x0, s.x1) - reach, Math.min(s.y0, s.y1) - reach, Math.max(s.x0, s.x1) + reach, Math.max(s.y0, s.y1) + reach);
    return { popped, contact: looked ? touched / looked : 0 };
  }

  /** One hit everywhere within a radius. */
  blast(cx: number, cy: number, radius: number, power: number): number[] {
    const popped: number[] = [];
    for (let y = Math.max(0, Math.floor(cy - radius)); y <= Math.min(this.rows - 1, cy + radius); y++)
      for (let x = Math.max(0, Math.floor(cx - radius)); x <= Math.min(this.cols - 1, cx + radius); x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / radius;
        if (d <= 1) this.damage(y * this.cols + x, power * (1.2 - 0.7 * d * d), popped);
      }
    this.draw(cx - radius, cy - radius, cx + radius, cy + radius);
    return popped;
  }

  /** Lines that just became clean enough. Each is reported once and sheds what is left of it. */
  finishedLines(fromX: number): number[] {
    const out: number[] = [];
    this.lineLeft.forEach((left, l) => {
      if (this.lineDone[l] || left / this.lineTotal[l]! > LINE_CLEAN) return;
      this.lineDone[l] = 1;
      out.push(l);
      this.shed(l * CELLS_PER_LINE, (l + 1) * CELLS_PER_LINE, fromX, 0.1);
    });
    return out;
  }
  /** Lets every remaining cell between two rows fall, rippling outwards from a column. */
  shed(row0: number, row1: number, fromX: number, spread = 0.28, fromY?: number): void {
    for (let y = row0; y < Math.min(this.rows, row1); y++)
      for (let x = 0; x < this.cols; x++) {
        const i = y * this.cols + x;
        if (this.hp[i]! > 0 && !this.falling[i]) this.falling[i] = 0.01 + (Math.hypot(x - fromX, fromY === undefined ? 0 : y - fromY) / this.cols) * spread;
      }
  }
  /** Advances falling cells. Returns those that came off; `busy` stays true while more are on their way. */
  settle(dt: number): { popped: number[]; busy: boolean } {
    const popped: number[] = [];
    let busy = false;
    for (let i = 0; i < this.falling.length; i++) {
      if (!this.falling[i]) continue;
      this.falling[i]! -= dt;
      if (this.falling[i]! > 0) busy = true;
      else {
        this.falling[i] = 0;
        this.damage(i, Infinity, popped);
      }
    }
    if (popped.length) this.draw();
    return { popped, busy };
  }

  /** A few cells glimmer so the rot looks alive. Call a handful of times per second at most. */
  glimmer(count: number): void {
    const again: number[] = [];
    for (let i = 0; i < this.lit.length; i++) if (this.lit[i]) (this.lit[i] = 0), again.push(i);
    for (let k = 0; k < count; k++) {
      const i = (Math.random() * this.hp.length) | 0;
      if (this.hp[i]! > 0) (this.lit[i] = 1), again.push(i);
    }
    for (const i of again) this.cell(i % this.cols, (i / this.cols) | 0);
  }

  draw(x0 = 0, y0 = 0, x1 = this.cols, y1 = this.rows): void {
    const top = Math.max(0, Math.floor(y0) - 1);
    const bottom = Math.min(this.rows - 1, Math.ceil(y1) + 1);
    const from = Math.max(0, Math.floor(x0) - 1);
    const to = Math.min(this.cols - 1, Math.ceil(x1) + 1);
    for (let y = top; y <= bottom; y++) for (let x = from; x <= to; x++) this.cell(x, y);
  }
  private cell(x: number, y: number): void {
    const { ctx, size: s, cols, rows, hp } = this;
    const i = y * cols + x;
    const X = x * s;
    const Y = y * s;
    ctx.clearRect(X, Y, s, s);
    const h = hp[i]!;
    const up = y > 0 && hp[i - cols]! > 0;
    const leftward = x > 0 && hp[i - 1]! > 0;
    if (h <= 0) {
      // The crust casts a shadow on the code below it; that is what gives it thickness.
      if (up) {
        ctx.fillStyle = 'rgba(4,6,12,0.55)';
        ctx.fillRect(X, Y, s, Math.ceil(s * 0.4));
      }
      return;
    }
    const grain = this.grain[i]!;
    const fuzzy = h * (0.86 + (grain / 255) * 0.28);
    let level = 0;
    while (level < 4 && fuzzy > this.levels[level]!) level++;
    if (this.sonar > 0) {
      ctx.fillStyle = `rgba(122,215,255,${0.35 + 0.65 * this.sonar})`;
      ctx.fillRect(X, Y, s, s);
      return;
    }
    const edge = Math.max(1, Math.round(s / 7));
    ctx.fillStyle = this.lit[i] ? LIGHT[level]! : ROT[level]!;
    ctx.fillRect(X, Y, s, s);
    ctx.fillStyle = LIGHT[level]!;
    if (!up) ctx.fillRect(X, Y, s, edge);
    if (!leftward) ctx.fillRect(X, Y, edge, s);
    if (grain < 22) ctx.fillRect(X + edge * 2, Y + edge * 2, edge * 2, edge);
    ctx.fillStyle = DARK[level]!;
    if (y === rows - 1 || hp[i + cols]! <= 0) ctx.fillRect(X, Y + s - edge * 2, s, edge * 2);
    if (x === cols - 1 || hp[i + 1]! <= 0) ctx.fillRect(X + s - edge, Y, edge, s);
    if (grain > 214) ctx.fillRect(X + edge * 2, Y + edge * 3, edge * 2, edge * 2);
  }
  colorAt(i: number): string {
    return ROT[this.grain[i]! % 3]!;
  }
}

/** Converts a size from the equipment table (px at full font size) into cells. */
export const toCells = (px: number) => px / CELL_PX;
