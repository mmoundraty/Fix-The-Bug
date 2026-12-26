// General furniture. Every function returns a Prop drawn with its front towards +y.
import { mix, type Pen } from './kit';
import type { Prop } from './stage';

/** A box whose front top edges catch the light. */
export function slab(p: Pen, x: number, y: number, z: number, w: number, d: number, h: number, color: string, lift = 0.22) {
  p.box(x, y, z, w, d, h, color);
  p.poly(null, [[x, y + d, z + h], [x + w, y + d, z + h], [x + w, y, z + h]], mix(color, '#ffffff', lift), { w: 0.7 }, false);
}

export interface DeskLook {
  top: string;
  body: string;
  front: string;
  knob: string;
}
/** Writing desk with a drawer unit on the right. */
export function deskBody(p: Pen, w: number, d: number, h: number, c: DeskLook) {
  p.box(0.05, 0.04, 0.12, w - 0.1, 0.04, h - 0.2, mix(c.body, p.light.shade, 0.35));
  p.box(0.04, 0.05, 0, 0.06, d - 0.1, h - 0.05, c.body);
  p.box(w - 0.5, 0.05, 0, 0.46, d - 0.1, h - 0.05, c.body);
  const f = p.on('y', w - 0.5, d - 0.05, 0);
  for (const v of [0.05, 0.27, 0.49]) f.rect(0.035, v, 0.39, 0.18, c.front);
  for (const v of [0.05, 0.27, 0.49]) f.rect(0.18, v + 0.1, 0.1, 0.03, c.knob);
  slab(p, 0, 0, h - 0.05, w, d, 0.05, c.top);
}

/** Swivel chair, turned side-on so the seat stays readable. */
export const chair = (color: string, frame = '#232a45'): Prop => ({
  size: [0.56, 0.56, 1],
  draw(p) {
    for (const [x, y] of [[0.06, 0.28], [0.5, 0.28], [0.28, 0.06], [0.28, 0.5]] as const) {
      p.poly(null, [[0.28, 0.28, 0.1], [x, y, 0.05]], frame, { w: 2.2 });
      p.cyl(x, y, 0, 0.035, 0.05, frame);
    }
    p.cyl(0.28, 0.28, 0.08, 0.035, 0.32, frame);
    slab(p, 0.05, 0.05, 0.4, 0.46, 0.46, 0.09, color);
    p.box(0.03, 0.24, 0.46, 0.03, 0.08, 0.14, frame);
    slab(p, 0.01, 0.07, 0.56, 0.08, 0.42, 0.42, color);
  },
});

export const bed = (c: { wood: string; sheet: string; blanket: string; fold: string }): Prop => ({
  size: [1.2, 2.2, 0.95],
  draw(p) {
    p.box(0.02, 0.1, 0, 0.08, 0.08, 0.2, c.wood).box(1.1, 0.1, 0, 0.08, 0.08, 0.2, c.wood);
    p.box(0.02, 2.06, 0, 0.08, 0.08, 0.2, c.wood).box(1.1, 2.06, 0, 0.08, 0.08, 0.2, c.wood);
    slab(p, 0, 0, 0, 1.2, 0.09, 0.95, c.wood);
    p.on('y', 0, 0.09, 0).round(0.1, 0.5, 1, 0.34, 0.05, mix(c.wood, p.light.shade, 0.25));
    slab(p, 0, 0.09, 0.16, 1.2, 2.09, 0.16, c.wood);
    p.box(0.05, 0.12, 0.32, 1.1, 2, 0.14, c.sheet);
    // Pillow with a dent in it.
    p.box(0.18, 0.18, 0.46, 0.84, 0.42, 0.1, mix(c.sheet, '#ffffff', 0.35));
    p.on('z', 0.18, 0.18, 0.56).disc(0.44, 0.22, 0.2, mix(c.sheet, p.light.shade, 0.12), {}, 0.1);
    // Blanket hangs over both sides, pushed back at the top.
    p.box(0.02, 0.86, 0.2, 1.16, 1.3, 0.3, c.blanket);
    p.box(0.01, 0.76, 0.2, 1.18, 0.2, 0.32, c.fold);
    const crease = mix(c.blanket, '#ffffff', 0.1);
    p.on('z', 0, 0, 0.5).path('M.1 1.02C.4 1.2 .5 1.5 .42 2.1C.34 1.6 .3 1.3 .1 1.14Z', crease).path('M1.1 1C.8 1.3 .74 1.6 .86 2.12C.66 1.6 .74 1.2 1.1 1Z', crease);
    p.on('x', 1.18, 0.86, 0.2).path('M.22 0C.3 .1 .3 .2 .26 .3L.36 .3C.38 .2 .38 .1 .36 0Z', crease).path('M.86 0C.92 .12 .9 .2 .84 .3L.94 .3C1 .2 1 .1 .98 0Z', crease);
  },
});

/** Low open bookcase. */
export function books(p: Pen, x: number, y: number, z: number, count: number, seed: number) {
  const colors = ['#c65a3c', '#d9b25f', '#4f7f8f', '#e6dcc4', '#6a5b8f', '#7d9a5a'];
  const row: [u: number, w: number, h: number][] = [];
  for (let i = 0, u = 0; i < count; i++) {
    const w = 0.045 + ((i * 5 + seed) % 3) * 0.015;
    row.push([u, w, 0.2 + ((i * 7 + seed) % 4) * 0.025]);
    u += w + 0.004;
  }
  // Covers, pages, then spines: every pass is one path per colour.
  const f = p.on('y', x, y + 0.16, z);
  for (const [u, w, h] of row) p.poly('x', [[x + u + w, y, z], [x + u + w, y + 0.16, z], [x + u + w, y + 0.16, z + h], [x + u + w, y, z + h]], '#3a3350', {}, false);
  for (const [u, w, h] of row) p.poly('z', [[x + u, y, z + h], [x + u + w, y, z + h], [x + u + w, y + 0.16, z + h], [x + u, y + 0.16, z + h]], '#a89f8c', {}, false);
  colors.forEach((c, n) => row.forEach(([u, w, h], i) => (i * 3 + seed) % colors.length === n && f.rect(u, 0, w, h, c)));
}
/** Dinner. */
export const pizza: Prop = {
  size: [0.62, 0.5, 0.2],
  draw(p) {
    slab(p, 0, 0.02, 0, 0.46, 0.46, 0.05, '#d8ae74');
    p.poly(null, [[0, 0.02, 0.05], [0.46, 0.02, 0.05], [0.46, -0.08, 0.42], [0, -0.08, 0.42]], '#c79a62');
    p.on('z', 0, 0.02, 0.05).disc(0.23, 0.23, 0.2, '#e8a04a').disc(0.23, 0.23, 0.165, '#f4cf74').path('M.23 .23L.5 .1L.5 .34Z', '#d8ae74').disc(0.16, 0.16, 0.03, '#c84a3a').disc(0.14, 0.3, 0.03, '#c84a3a').disc(0.27, 0.35, 0.03, '#c84a3a').disc(0.27, 0.1, 0.03, '#c84a3a');
    p.cyl(0.57, 0.36, 0, 0.04, 0.14, '#4f7f8f', { top: '#d9dfee' });
  },
};

export function trophy(p: Pen, x: number, y: number, z: number, scale = 1, gold = '#ffd35e') {
  const dark = mix(gold, '#7a4a1a', 0.45);
  p.box(x - 0.055 * scale, y - 0.055 * scale, z, 0.11 * scale, 0.11 * scale, 0.05 * scale, '#4a3340');
  p.sprite(x, y, z + 0.05 * scale, 'M-1 0L-1 -3L1 -3L1 0Z', dark, {}, scale);
  p.sprite(x, y, z + 0.05 * scale, 'M-3 -10C-6 -10 -5.5 -5 -1.5 -5M3 -10C6 -10 5.5 -5 1.5 -5', gold, { w: 0.9 * scale }, scale);
  p.sprite(x, y, z + 0.05 * scale, 'M-3.4 -11L3.4 -11C3.4 -6 2.4 -3 0 -2.6C-2.4 -3 -3.4 -6 -3.4 -11Z', gold, {}, scale);
  p.sprite(x, y, z + 0.05 * scale, 'M0.6 -11L3.4 -11C3.4 -6 2.4 -3 0.6 -2.7Z', dark, {}, scale);
}

/** Shelves with books at the bottom and trophies on top. `cups` are trophy sizes, left to right. */
export const trophyShelf = (w: number, h: number, c: { body: string; back: string; gold?: string }, cups: readonly number[], shelves = 2): Prop => ({
  size: [w, 0.42, h + 0.6],
  draw(p) {
    slab(p, 0, 0, 0, w, 0.42, h, c.body);
    const f = p.on('y', 0, 0.42, 0);
    const gap = (h - 0.06) / shelves;
    for (let i = 0; i < shelves; i++) {
      f.rect(0.05, 0.05 + i * gap, w - 0.1, gap - 0.05, c.back);
      const n = Math.floor((w - 0.2) / 0.075);
      books(p, 0.08, 0.22, 0.06 + i * gap, Math.max(3, n - 2 - ((i * 3) % 4)), i * 2 + 1);
    }
    cups.forEach((size, i) => trophy(p, (w / cups.length) * (i + 0.5), 0.2, h, size, c.gold));
  },
});

/** Panelled door in the y = 0 wall. */
export function door(p: Pen, x: number, color: string, frame: string) {
  const f = p.on('y', x, 0, 0);
  f.rect(-0.08, 0, 1.06, 2.13, frame).rect(0, 0, 0.9, 2.05, color);
  const line = mix(color, p.light.shade, 0.22);
  f.rect(0.12, 1.1, 0.28, 0.78, line).rect(0.5, 1.1, 0.28, 0.78, line).rect(0.12, 0.2, 0.28, 0.72, line).rect(0.5, 0.2, 0.28, 0.72, line);
  f.rect(0.145, 1.1, 0.255, 0.75, color).rect(0.525, 1.1, 0.255, 0.75, color).rect(0.145, 0.2, 0.255, 0.69, color).rect(0.525, 0.2, 0.255, 0.69, color);
  f.disc(0.82, 1, 0.045, '#d9a441');
}

/** Curtain drawn to one side, from the rail down. */
export function curtain(f: ReturnType<Pen['on']>, u: number, v: number, w: number, h: number, color: string, shade: string) {
  f.rect(u, v, w, h, color);
  for (let i = 0; i < 3; i++) f.path(`M${u + w * (0.18 + i * 0.3)} ${v}L${u + w * (0.3 + i * 0.3)} ${v}L${u + w * (0.26 + i * 0.3)} ${v + h}L${u + w * (0.2 + i * 0.3)} ${v + h}Z`, mix(color, shade, 0.25));
}

export function picture(f: ReturnType<Pen['on']>, u: number, v: number, w: number, h: number, frame: string, paper: string) {
  return f.rect(u, v, w, h, frame).rect(u + 0.05, v + 0.05, w - 0.1, h - 0.1, paper);
}

export function clock(f: ReturnType<Pen['on']>, u: number, v: number, r: number, rim: string, face = '#f7f4ea') {
  f.disc(u, v, r, rim).disc(u, v, r * 0.82, face).line([[u, v + r * 0.55], [u, v], [u + r * 0.4, v - r * 0.15]], '#2a3250', 1);
}
