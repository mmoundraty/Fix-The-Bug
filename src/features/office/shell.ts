// The building itself: floor slab, two back walls seen as a cutaway, windows, doors.
import type { Ink, Pen, V2 } from './kit';
import type { Stage } from './stage';

const T = 0.16; // wall thickness

export interface Shell {
  w: number;
  d: number;
  h: number;
  floor: string;
  /** Wall colours before shading: x = 0 (left on screen) and y = 0 (right on screen). */
  left: string;
  right: string;
  /** The cut face along the top and ends of the walls. */
  cap: string;
  skirting?: string;
  /** Edge of the floor covering, then the foundation below it. */
  edge: string;
  base: string;
  sink?: number;
}

export function shell(s: Stage, o: Shell) {
  const { w, d, h, sink = 0.26 } = o;
  s.room = [w, d];
  const f = s.floor;
  // Front faces of the slab, then the floor on top.
  f.box(-T, -T, -sink, w + T, d + T, sink, o.base, { top: o.floor });
  f.on('y', -T, d, -0.07).rect(0, 0, w + T, 0.07, o.edge);
  f.on('x', w, -T, -0.07).rect(0, 0, d + T, 0.07, o.edge);

  const p = s.walls;
  p.poly('x', [[0, 0, 0], [0, d, 0], [0, d, h], [0, 0, h]], o.left);
  p.poly('y', [[0, 0, 0], [w, 0, 0], [w, 0, h], [0, 0, h]], o.right);
  // Cut ends and top.
  p.poly('y', [[-T, d, -sink], [0, d, -sink], [0, d, h], [-T, d, h]], o.cap);
  p.poly('x', [[w, -T, -sink], [w, 0, -sink], [w, 0, h], [w, -T, h]], o.cap);
  p.poly('z', [[-T, -T, h], [w, -T, h], [w, 0, h], [0, 0, h], [0, d, h], [-T, d, h]], o.cap);
  if (o.skirting) {
    p.on('x', 0, 0, 0).rect(0, 0, d, 0.11, o.skirting);
    p.on('y', 0, 0, 0).rect(0, 0, w, 0.11, o.skirting);
  }
}

/** Floorboards running along x, with staggered joints and a few boards in a second tone. */
export function boards(p: Pen, w: number, d: number, line: string, alt: string, width = 0.3) {
  const f = p.on('z', 0, 0, 0);
  const lines: [V2, V2][] = [];
  for (let row = 0; row * width < d; row++) {
    const v = row * width;
    if (row) lines.push([[0, v], [w, v]]);
    const offset = ((row * 7) % 5) * 0.43;
    for (let u = offset, i = 0; u < w; u += 2.15, i++) {
      if (u > 0) lines.push([[u, v], [u, Math.min(d, v + width)]]);
      if ((row * 3 + i * 5) % 7 < 2) f.rect(Math.max(0, u), v, Math.min(w, u + 2.15) - Math.max(0, u), Math.min(width, d - v), alt);
    }
  }
  for (const l of lines) f.line(l, line, 0.6);
}

/** Square floor tiles: every other one tinted, or just the joints. */
export function tiles(p: Pen, w: number, d: number, size: number, line: string | null, alt: string | null) {
  const f = p.on('z', 0, 0, 0);
  if (alt) {
    for (let i = 0; i * size < w; i++) {
      for (let j = i % 2; j * size < d; j += 2) f.rect(i * size, j * size, Math.min(size, w - i * size), Math.min(size, d - j * size), alt);
    }
  }
  if (line) {
    for (let u = size; u < w; u += size) f.line([[u, 0], [u, d]], line, 0.6);
    for (let v = size; v < d; v += size) f.line([[0, v], [w, v]], line, 0.6);
  }
}

/**
 * An opening in the y = 0 wall (draw with flip for the other wall): whatever is outside, the visible reveals, and a frame.
 * `bars` counts the panes across and down.
 */
export function opening(
  p: Pen,
  u: number,
  v: number,
  w: number,
  h: number,
  o: { sky: string; frame: string; reveal: string; bars?: V2; bar?: number; outside?: (at: ReturnType<Pen['on']>) => void; sill?: string | false },
) {
  const f = p.on('y', u, 0, v);
  const glow: Ink = { raw: true };
  f.rect(0, 0, w, h, o.sky, glow);
  o.outside?.(f);
  p.poly('x', [[u, 0, v], [u, -T, v], [u, -T, v + h - 0.8 * T], [u, 0, v + h]], o.reveal, {}, false);
  p.poly('z', [[u, 0, v], [u + w, 0, v], [u + w - T, -T, v], [u, -T, v]], o.reveal, {}, false);
  const b = o.bar ?? 0.045;
  const [nx, ny] = o.bars ?? [2, 2];
  for (let i = 1; i < nx; i++) f.rect((w / nx) * i - b / 2, 0, b, h, o.frame);
  for (let i = 1; i < ny; i++) f.rect(0, (h / ny) * i - b / 2, w, b, o.frame);
  f.rect(-b, -b, w + 2 * b, b, o.frame).rect(-b, h, w + 2 * b, b, o.frame).rect(-b, 0, b, h, o.frame).rect(w, 0, b, h, o.frame);
  if (o.sill !== false) p.box(u - 0.08, 0, v - 0.07, w + 0.16, 0.12, 0.045, o.sill ?? o.frame);
}
