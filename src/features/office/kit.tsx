// The isometric drawing kit. Every object in the office is drawn with this pen.
//
// World units are metres: x runs down-right, y runs down-left, z is up. The camera sits at (+, +, +), so a box shows
// its top, its +y side (left on screen) and its +x side (right on screen). Light always comes from the upper left:
// tops are brightest, +y sides are in half shade, +x sides are darkest.
import { Fragment, type CSSProperties, type ReactNode } from 'react';

export type V2 = readonly [number, number];
export type V3 = readonly [number, number, number];
export type Axis = 'x' | 'y' | 'z';

const TX = 32;
const TY = 16;
const TZ = 40;
export const project = (x: number, y: number, z = 0): V2 => [(x - y) * TX, (x + y) * TY - z * TZ];

const num = (n: number) => String(Math.round(n * 10) / 10);
const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
/** Blend two #rrggbb colours. */
export function mix(a: string, b: string, t: number): string {
  let out = '#';
  for (let i = 0; i < 3; i++) {
    out += Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * t)
      .toString(16)
      .padStart(2, '0');
  }
  return out;
}

export interface Light {
  /** Shaded faces lean towards this colour, never towards black. */
  shade: string;
  /** How far tops, +y faces and +x faces lean towards it, 0..1. */
  z: number;
  y: number;
  x: number;
  /** Strength of shadows on the floor. */
  shadow: number;
}

export interface Ink {
  /** Use the colour as given, without face shading. For screens and anything that gives off light. */
  raw?: boolean;
  op?: number;
  cls?: string;
  dash?: string;
  /** Stroke width. Turns a filled shape into a line. */
  w?: number;
}

type Rect = [x0: number, y0: number, x1: number, y1: number];

export interface Shape {
  d: string;
  /** Shapes with the same key can share one <path>. */
  key: string;
  color: string;
  ink: Ink;
  rect: Rect;
  /** Part of the silhouette, as opposed to a detail drawn on a surface. */
  solid: boolean;
  kids?: Shape[];
  style?: CSSProperties;
  node?: ReactNode;
}

const EVERYWHERE: Rect = [-1e6, -1e6, 1e6, 1e6];
const apart = (a: Rect, b: Rect) => a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1];
const bounds = (pts: readonly V2[], pad = 0): Rect => {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad];
};
const PAIR = /(-?\d*\.?\d+)[ ,]+(-?\d*\.?\d+)/g;

export class Pen {
  shapes: Shape[] = [];
  private ox = 0;
  private oy = 0;
  private oz = 0;
  private swap = false;

  constructor(readonly light: Light) {}

  /** Draw with the origin at (x, y, z). `flip` swaps x and y, which mirrors the drawing on screen. */
  at(x: number, y: number, z: number, draw: (p: Pen) => void, flip = false): this {
    const { ox, oy, oz, swap } = this;
    this.ox += swap ? y : x;
    this.oy += swap ? x : y;
    this.oz += z;
    this.swap = swap !== flip;
    draw(this);
    Object.assign(this, { ox, oy, oz, swap });
    return this;
  }

  /** Screen position of a local point. */
  to(x: number, y: number, z = 0): V2 {
    return project(this.ox + (this.swap ? y : x), this.oy + (this.swap ? x : y), this.oz + z);
  }

  /** The axis a local face points along once flips are applied. */
  axis(a: Axis): Axis {
    return a === 'z' || !this.swap ? a : a === 'x' ? 'y' : 'x';
  }

  tone(a: Axis, color: string): string {
    return mix(color, this.light.shade, this.light[this.axis(a)]);
  }

  /** Adds a shape, folding it into an earlier path with the same paint when nothing in between would be repainted. */
  add(d: string, rect: Rect, color: string, ink: Ink, solid: boolean): this {
    const key = `${color}|${ink.op ?? ''}|${ink.cls ?? ''}|${ink.w ?? ''}|${ink.dash ?? ''}|${solid}`;
    for (let i = this.shapes.length - 1; i >= 0; i--) {
      const s = this.shapes[i]!;
      if (s.key === key) {
        s.d += d;
        s.rect = [
          Math.min(s.rect[0], rect[0]),
          Math.min(s.rect[1], rect[1]),
          Math.max(s.rect[2], rect[2]),
          Math.max(s.rect[3], rect[3]),
        ];
        return this;
      }
      if (!apart(s.rect, rect)) break;
    }
    this.shapes.push({ d, key, color, ink, rect, solid });
    return this;
  }

  poly(axis: Axis | null, pts: readonly V3[], color: string, ink: Ink = {}, solid = true): this {
    const s = pts.map((p) => this.to(...p));
    const d = `M${s.map(([a, b]) => `${num(a)} ${num(b)}`).join(' ')}${ink.w ? '' : 'Z'}`;
    return this.add(d, bounds(s, ink.w), axis && !ink.raw ? this.tone(axis, color) : color, ink, solid);
  }

  /** A path string (absolute M L C Q Z) pushed through any point mapping. */
  trace(d: string, map: (u: number, v: number) => V2, color: string, ink: Ink = {}, solid = false): this {
    const pts: V2[] = [];
    const out = d.replace(PAIR, (_, u: string, v: string) => {
      const p = map(Number(u), Number(v));
      pts.push(p);
      return `${num(p[0])} ${num(p[1])}`;
    });
    return this.add(out, bounds(pts, ink.w), color, ink, solid);
  }

  box(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    color: string,
    o: Ink & { top?: string; left?: string; right?: string } = {},
  ): this {
    const [X, Y, Z] = [x + w, y + d, z + h];
    this.poly('x', [[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]], o.right ?? color, o);
    this.poly('y', [[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], o.left ?? color, o);
    return this.poly('z', [[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], o.top ?? color, o);
  }

  /** Upright cylinder or cone centred on (x, y). The two halves of its side are lit like the two sides of a box. */
  cyl(x: number, y: number, z: number, r: number, h: number, color: string, o: Ink & { r2?: number; top?: string } = {}): this {
    const [cx, cy] = this.to(x, y, z);
    const [tx, ty] = this.to(x, y, z + h);
    const R = r * TX * Math.SQRT2;
    const T = (o.r2 ?? r) * TX * Math.SQRT2;
    const rect: Rect = [cx - Math.max(R, T), ty - T / 2, cx + Math.max(R, T), cy + R / 2];
    const tint = (c: string, a: Axis) => (o.raw ? c : mix(c, this.light.shade, this.light[a]));
    const half = (s: 1 | -1) =>
      `M${num(cx + s * R)} ${num(cy)}A${num(R)} ${num(R / 2)} 0 0 ${s > 0 ? 1 : 0} ${num(cx)} ${num(cy + R / 2)}` +
      `L${num(tx)} ${num(ty + T / 2)}A${num(T)} ${num(T / 2)} 0 0 ${s > 0 ? 0 : 1} ${num(tx + s * T)} ${num(ty)}Z`;
    this.add(half(1), rect, tint(color, 'x'), o, true);
    this.add(half(-1), rect, tint(color, 'y'), o, true);
    const lid = `M${num(tx - T)} ${num(ty)}a${num(T)} ${num(T / 2)} 0 1 0 ${num(T * 2)} 0a${num(T)} ${num(T / 2)} 0 1 0 ${num(-T * 2)} 0Z`;
    return T ? this.add(lid, rect, tint(o.top ?? color, 'z'), o, true) : this;
  }

  /** Free-hand artwork in screen units, standing on a point. Mirrored along with flipped furniture. */
  sprite(x: number, y: number, z: number, d: string, color: string, ink: Ink = {}, scale = 1): this {
    const [cx, cy] = this.to(x, y, z);
    const sx = this.swap ? -scale : scale;
    return this.trace(d, (u, v) => [cx + u * sx, cy + v * scale], color, ink, !ink.w);
  }

  /** A flat surface to draw on. On x faces u runs along y, on y faces along x; v runs up (along y on the floor). */
  on(axis: Axis, x: number, y: number, z: number): Face {
    return new Face(this, axis, (u, v) => (axis === 'x' ? this.to(x, y + u, z + v) : axis === 'y' ? this.to(x + u, y, z + v) : this.to(x + u, y + v, z)));
  }

  /** Shapes that move or blink together. */
  group(cls: string, draw: (p: Pen) => void, style?: CSSProperties): this {
    const outer = this.shapes;
    this.shapes = [];
    draw(this);
    outer.push({ d: '', key: '', color: '', ink: { cls }, rect: EVERYWHERE, solid: false, kids: this.shapes, style });
    this.shapes = outer;
    return this;
  }

  node(node: ReactNode): this {
    this.shapes.push({ d: '', key: '', color: '', ink: {}, rect: EVERYWHERE, solid: false, node });
    return this;
  }
}

class Face {
  constructor(
    private pen: Pen,
    private axis: Axis,
    private map: (u: number, v: number) => V2,
  ) {}

  path(d: string, color: string, ink: Ink = {}): this {
    this.pen.trace(d, this.map, ink.raw ? color : this.pen.tone(this.axis, color), ink);
    return this;
  }
  rect(u: number, v: number, w: number, h: number, color: string, ink?: Ink): this {
    return this.path(rectPath(u, v, w, h), color, ink);
  }
  /** Rectangle with rounded corners. */
  round(u: number, v: number, w: number, h: number, r: number, color: string, ink?: Ink): this {
    const [U, V, k] = [u + w, v + h, r * 0.45];
    return this.path(
      `M${n4(u + r)} ${n4(v)}L${n4(U - r)} ${n4(v)}C${n4(U - k)} ${n4(v)} ${n4(U)} ${n4(v + k)} ${n4(U)} ${n4(v + r)}` +
        `L${n4(U)} ${n4(V - r)}C${n4(U)} ${n4(V - k)} ${n4(U - k)} ${n4(V)} ${n4(U - r)} ${n4(V)}` +
        `L${n4(u + r)} ${n4(V)}C${n4(u + k)} ${n4(V)} ${n4(u)} ${n4(V - k)} ${n4(u)} ${n4(V - r)}` +
        `L${n4(u)} ${n4(v + r)}C${n4(u)} ${n4(v + k)} ${n4(u + k)} ${n4(v)} ${n4(u + r)} ${n4(v)}Z`,
      color,
      ink,
    );
  }
  disc(u: number, v: number, r: number, color: string, ink?: Ink, rv = r): this {
    const [k, l] = [r * 0.5523, rv * 0.5523];
    return this.path(
      `M${n4(u - r)} ${n4(v)}C${n4(u - r)} ${n4(v + l)} ${n4(u - k)} ${n4(v + rv)} ${n4(u)} ${n4(v + rv)}` +
        `C${n4(u + k)} ${n4(v + rv)} ${n4(u + r)} ${n4(v + l)} ${n4(u + r)} ${n4(v)}` +
        `C${n4(u + r)} ${n4(v - l)} ${n4(u + k)} ${n4(v - rv)} ${n4(u)} ${n4(v - rv)}` +
        `C${n4(u - k)} ${n4(v - rv)} ${n4(u - r)} ${n4(v - l)} ${n4(u - r)} ${n4(v)}Z`,
      color,
      ink,
    );
  }
  line(pts: readonly V2[], color: string, w: number, ink: Ink = {}): this {
    return this.path(`M${pts.map(([u, v]) => `${n4(u)} ${n4(v)}`).join(' ')}`, color, { ...ink, w });
  }
  /** Pixel art. One square per '#', rows from top to bottom, reading left to right on screen. */
  pixels(u: number, v: number, px: number, rows: readonly string[], color: string, ink?: Ink): this {
    const mirror = this.pen.axis(this.axis) === 'x';
    let d = '';
    rows.forEach((row, r) => {
      for (const run of row.matchAll(/#+/g)) {
        const from = mirror ? row.length - run.index - run[0].length : run.index;
        d += rectPath(u + from * px, v + (rows.length - 1 - r) * px, run[0].length * px, px);
      }
    });
    return this.path(d, color, ink);
  }
  /** SVG transform that maps a plain drawing (100 units per metre, y down) onto the rectangle at (u, v, w, h). */
  frame(u: number, v: number, w: number, h: number): string {
    if (this.axis === 'z') {
      const [x, y] = this.map(u, v);
      return `matrix(.32 .16 -.32 .16 ${num(x)} ${num(y)})`;
    }
    const mirror = this.pen.axis(this.axis) === 'x';
    const [x, y] = this.map(mirror ? u + w : u, v + h);
    return `matrix(.32 ${mirror ? -0.16 : 0.16} 0 .4 ${num(x)} ${num(y)})`;
  }
  text(u: number, v: number, w: number, h: number, label: string, size: number, color: string, ink: Ink = {}): this {
    this.pen.node(
      <text
        transform={this.frame(u, v, w, h)}
        x={w * 50}
        y={h * 50 + size * 0.34}
        textAnchor="middle"
        fontSize={size}
        fontFamily="var(--ff-hud)"
        fill={ink.raw ? color : this.pen.tone(this.axis, color)}
        className={ink.cls}
      >
        {label}
      </text>,
    );
    return this;
  }
}

const n4 = (n: number) => String(Math.round(n * 1e4) / 1e4);
const rectPath = (u: number, v: number, w: number, h: number) =>
  `M${n4(u)} ${n4(v)} ${n4(u + w)} ${n4(v)} ${n4(u + w)} ${n4(v + h)} ${n4(u)} ${n4(v + h)}Z`;

/** Shapes to SVG. Solid faces get a hairline of their own colour so neighbours meet without a gap. */
export function paint(shapes: readonly Shape[]): ReactNode {
  return shapes.map((s, i) => {
    if (s.node) return <Fragment key={i}>{s.node}</Fragment>;
    if (s.kids) {
      return (
        <g key={i} className={s.ink.cls} style={s.style}>
          {paint(s.kids)}
        </g>
      );
    }
    const line = s.ink.w ? s.color : s.solid && !s.ink.op ? s.color : undefined;
    return (
      <path
        key={i}
        d={s.d}
        fill={s.ink.w ? 'none' : s.color}
        stroke={line}
        strokeWidth={line && (s.ink.w ?? 0.5)}
        strokeDasharray={s.ink.dash}
        opacity={s.ink.op}
        className={s.ink.cls}
      />
    );
  });
}

/** The outline of everything solid, as one path to draw behind the object. */
export const hull = (shapes: readonly Shape[]): string =>
  shapes.map((s) => (s.kids ? hull(s.kids) : s.solid && !s.ink.op && !s.ink.w ? s.d : '')).join('');

/** Rotate (clockwise, degrees) and scale a path string around its origin. */
export function turn(d: string, deg: number, sx = 1, sy = sx): string {
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  return d.replace(PAIR, (_, a: string, b: string) => {
    const [x, y] = [Number(a) * sx, Number(b) * sy];
    return `${num(x * c - y * s)} ${num(x * s + y * c)}`;
  });
}

/** Screen box around everything drawn, moving parts included. Null when nothing was. */
export function extent(shapes: readonly Shape[]): Rect | null {
  return shapes.reduce<Rect | null>((all, s) => {
    const r = s.kids ? extent(s.kids) : s.node ? null : s.rect;
    if (!all || !r) return all ?? r;
    return [Math.min(all[0], r[0]), Math.min(all[1], r[1]), Math.max(all[2], r[2]), Math.max(all[3], r[3])];
  }, null);
}
