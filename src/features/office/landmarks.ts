// The big pieces that give the studio, the startup and the headquarters their character.
import { slab, trophy } from './furniture';
import { mix, turn, type Pen, type V2, type V3 } from './kit';
import { glassCase } from './machines';
import { puff } from './outside';
import type { Prop } from './stage';

type Face = ReturnType<Pen['on']>;

/** Loose bricks over a flat wall: enough to read as masonry, not enough to flicker. */
export function bricks(f: Face, w: number, h: number, light: string, dark: string) {
  const [bw, bh] = [0.4, 0.14];
  for (let r = 1; r * bh < h - bh; r++) {
    for (let c = 0; c * bw < w; c++) {
      const u = c * bw + (r % 2 ? bw / 2 : 0);
      const roll = (r * 37 + c * 61 + r * c * 13) % 23;
      if (roll > 5 || u + bw > w) continue;
      f.rect(u + 0.015, r * bh + 0.015, bw - 0.03, bh - 0.03, roll < 3 ? light : dark);
    }
  }
}

/** Leather sofa, w metres wide. */
export const sofa = (w: number, color: string): Prop => ({
  size: [w, 0.9, 0.82],
  draw(p) {
    for (const x of [0.06, w - 0.12]) for (const y of [0.06, 0.78]) p.box(x, y, 0, 0.06, 0.06, 0.12, '#2a2026');
    slab(p, 0, 0, 0.12, w, 0.26, 0.7, color);
    p.box(0.16, 0.24, 0.12, w - 0.32, 0.64, 0.2, mix(color, p.light.shade, 0.18));
    const n = Math.round((w - 0.32) / 0.75);
    const cw = (w - 0.32) / n;
    for (let i = 0; i < n; i++) slab(p, 0.16 + i * cw, 0.26, 0.32, cw - 0.015, 0.62, 0.13, color);
    slab(p, 0, 0, 0.12, 0.17, 0.9, 0.48, color);
    slab(p, w - 0.17, 0, 0.12, 0.17, 0.9, 0.48, color);
  },
});

export const coffeeTable = (top: string, leg: string): Prop => ({
  size: [1, 0.55, 0.45],
  draw(p) {
    for (const [x, y] of [[0.04, 0.04], [0.9, 0.04], [0.04, 0.45], [0.9, 0.45]] as const) p.box(x, y, 0, 0.06, 0.06, 0.36, leg);
    slab(p, 0, 0, 0.36, 1, 0.55, 0.05, top);
    p.box(0.2, 0.14, 0.41, 0.3, 0.22, 0.02, '#4f7f8f').box(0.24, 0.16, 0.43, 0.28, 0.2, 0.02, '#ffd98a');
  },
});

/** Ventilation pipe along the y = 0 wall, just under the ceiling. */
export function duct(p: Pen, x: number, z: number, w: number, color: string) {
  p.on('y', 0, 0, 0).rect(x, z - 0.3, w, 0.3, mix(p.tone('y', '#8d4a3c'), p.light.shade, 0.4), { raw: true });
  slab(p, x, 0.04, z, w, 0.34, 0.34, color);
  for (let u = x + 0.8; u < x + w - 0.2; u += 1.6) p.box(u, 0.02, z - 0.02, 0.07, 0.38, 0.38, mix(color, '#ffffff', 0.12));
}

/** Roller door in the y = 0 wall, pulled up to `gap` above the floor. */
export function rollerDoor(p: Pen, x: number, w: number, h: number, gap: number, color: string) {
  const f = p.on('y', x, 0, 0);
  f.rect(-0.1, 0, w + 0.2, h + 0.1, mix(color, '#1a1626', 0.5)).rect(0, 0, w, h, '#1b2038');
  // Night outside, and the back of a delivery van.
  f.rect(0, 0, w, 0.22, '#262c49').rect(w * 0.2, 0.16, w * 0.6, gap - 0.16, '#d9dfee').rect(w * 0.24, 0.24, w * 0.52, gap - 0.24, '#aab4cf').rect(w * 0.495, 0.24, 0.02, gap - 0.24, '#6f7b9c');
  f.rect(w * 0.205, 0.3, 0.1, 0.16, '#ff6358', { raw: true }).rect(w * 0.795 - 0.1, 0.3, 0.1, 0.16, '#ff6358', { raw: true });
  f.rect(0, gap, w, h - gap, color);
  for (let v = gap + 0.14; v < h; v += 0.14) f.line([[0, v], [w, v]], mix(color, p.light.shade, 0.35), 0.9);
  p.box(x - 0.06, 0, gap - 0.06, w + 0.12, 0.05, 0.08, mix(color, '#ffffff', 0.25));
  p.box(x - 0.1, 0, h, w + 0.2, 0.26, 0.26, mix(color, '#ffffff', 0.1));
}

/** Crates on a pallet, for people who buy in bulk. */
export const pallet: Prop = {
  size: [1.5, 1.05, 1.3],
  draw(p) {
    for (const y of [0, 0.45, 0.9]) p.box(0, y, 0, 1.5, 0.12, 0.08, '#8a6242');
    slab(p, 0, 0, 0.08, 1.5, 1.05, 0.05, '#b08258');
    const crate = (x: number, y: number, z: number, w: number, d: number, h: number, c: string) => {
      slab(p, x, y, z, w, d, h, c);
      const dark = mix(c, p.light.shade, 0.3);
      p.on('y', x, y + d, z).rect(0.04, 0.04, w - 0.08, 0.06, dark).rect(0.04, h - 0.1, w - 0.08, 0.06, dark).line([[0.06, 0.1], [w - 0.06, h - 0.1]], dark, 1.6);
      p.on('x', x + w, y, z).rect(0.04, 0.04, d - 0.08, 0.06, dark).rect(0.04, h - 0.1, d - 0.08, 0.06, dark);
    };
    crate(0.06, 0.06, 0.13, 0.66, 0.6, 0.58, '#d0a066');
    crate(0.8, 0.1, 0.13, 0.62, 0.62, 0.5, '#c2905a');
    crate(0.14, 0.1, 0.71, 0.5, 0.46, 0.44, '#e0b478');
    p.box(0.92, 0.2, 0.63, 0.4, 0.36, 0.26, '#5f86b8');
    p.on('y', 0.92, 0.56, 0.63).rect(0.08, 0.07, 0.14, 0.1, '#f2ead6');
  },
};

/** Bulbs on a cable between two points, hanging a little. */
export function stringLights(p: Pen, a: V3, b: V3, count: number, sag: number, bulb = '#ffd98a') {
  const at = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - sag * 4 * t * (1 - t)];
  p.poly(null, Array.from({ length: 13 }, (_, i) => at(i / 12)), '#2a2230', { w: 0.9 }, false);
  for (let i = 0; i < count; i++) {
    const [x, y, z] = at((i + 0.5) / count);
    p.sprite(x, y, z, 'M-0.9 0L0.9 0L0.9 2L-0.9 2Z', '#2a2230');
    p.sprite(x, y, z, 'M-0.9 2C-3.2 3.4 -2.6 7.4 0 7.4C2.6 7.4 3.2 3.4 0.9 2Z', bulb);
    p.sprite(x, y, z, 'M-1.4 4C-1.4 3 -0.6 3 -0.6 4L-0.6 5.4C-0.6 6 -1.4 6 -1.4 5Z', '#fff6dc');
  }
}

export const pingPong: Prop = {
  size: [2.5, 1.4, 1.02],
  draw(p) {
    for (const [x, y] of [[0.2, 0.15], [2.2, 0.15], [0.2, 1.15], [2.2, 1.15]] as const) p.box(x, y, 0, 0.08, 0.08, 0.72, '#39415f');
    slab(p, 0, 0, 0.72, 2.5, 1.4, 0.06, '#2b8a78');
    const f = p.on('z', 0, 0, 0.78);
    f.rect(0, 0, 2.5, 0.035, '#f2f7ff').rect(0, 1.365, 2.5, 0.035, '#f2f7ff').rect(0, 0, 0.035, 1.4, '#f2f7ff').rect(2.465, 0, 0.035, 1.4, '#f2f7ff').rect(0, 0.69, 2.5, 0.02, '#f2f7ff');
    // Net.
    p.poly('x', [[1.25, -0.06, 0.78], [1.25, 1.46, 0.78], [1.25, 1.46, 0.95], [1.25, -0.06, 0.95]], '#e8ebf5', { op: 0.55 }, false);
    p.poly(null, [[1.25, -0.06, 0.95], [1.25, 1.46, 0.95], [1.25, 1.46, 0.78]], '#ffffff', { w: 1 }, false);
    const bat = (x: number, y: number, a: number, c: string) =>
      p.sprite(x, y, 0.79, turn('M-0.8 2L0.8 2L0.8 7L-0.8 7Z', a), '#c79a62').sprite(x, y, 0.79, turn('M-4 -1C-4 -6 4 -6 4 -1C4 2 2 3 0 3C-2 3 -4 2 -4 -1Z', a, 1, 0.8), c);
    bat(0.5, 0.9, 40, '#d9604a');
    bat(2, 0.5, -60, '#2f3e63');
    p.sprite(1.7, 0.95, 0.8, 'M-1.3 -1C-1.3 -2.8 1.3 -2.8 1.3 -1C1.3 0.8 -1.3 0.8 -1.3 -1Z', '#ffb640');
  },
};

export const beanbag = (color: string): Prop => ({
  size: [0.8, 0.8, 0.62],
  draw(p) {
    p.sprite(0.4, 0.4, 0, 'M-19 0C-23 -10 -15 -17 -10 -24C-5 -31 5 -30 9 -22C14 -15 22 -10 19 0C14 9 -14 9 -19 0Z', mix(color, p.light.shade, p.light.y));
    p.sprite(0.4, 0.4, 0, 'M4 6.6C10 -2 8 -14 1 -28C5 -28.4 7.4 -25.4 9 -22C14 -15 22 -10 19 0C16 4.6 10 6.4 4 6.6Z', mix(color, p.light.shade, p.light.x + 0.06));
    p.sprite(0.4, 0.4, 0, 'M-11 -13C-9 -20 -4 -25 0 -25C5 -24 7 -18 8 -13C3 -7 -6 -7 -11 -13Z', mix(color, '#ffffff', 0.1));
  },
});

/** A wall of glass: panes with a skyline behind, steel in front. Draw on the walls pen, flipped for the left wall. */
export function curtainWall(p: Pen, x: number, z: number, w: number, h: number, o: { sky: string; glow?: string; far: string; near: string; lit: string; frame: string; panes: V2; seed?: number }) {
  const f = p.on('y', x, 0, z);
  f.rect(0, 0, w, h, o.sky, { raw: true });
  if (o.glow) f.rect(0, 0, w, h * 0.42, o.glow, { raw: true });
  const row = (color: string, tall: number, step: number, seed: number, windows: boolean) => {
    for (let u = 0, i = 0; u < w; i++) {
      const bw = Math.min(step * (0.7 + (((i * 7 + seed) % 5) / 5) * 0.8), w - u);
      const bh = h * tall * (0.55 + (((i * 11 + seed * 3) % 7) / 7) * 0.6);
      f.rect(u, 0, bw, bh, color, { raw: true });
      if (windows) for (let v = 0.16; v < bh - 0.14; v += 0.2) for (let k = 0.1; k < bw - 0.1; k += 0.18) if ((i * 5 + Math.round(v * 31) + Math.round(k * 17)) % 5 < 2) f.rect(u + k, v, 0.075, 0.1, o.lit, { raw: true });
      u += bw + (i % 3 === 2 ? step * 0.25 : 0);
    }
  };
  row(o.far, 0.74, 0.8, 2 + (o.seed ?? 0), false);
  row(o.near, 0.46, 0.95, 5 + (o.seed ?? 0), true);
  const [nx, ny] = o.panes;
  for (let i = 0; i <= nx; i++) p.box(x + (w / nx) * i - 0.035, 0, z, 0.07, 0.07, h, o.frame);
  for (let i = 0; i <= ny; i++) p.box(x, 0, z + (h / ny) * i - 0.03, w, 0.05, 0.06, o.frame);
}

/** Flat pool of light on the floor under a lamp. */
export function pool(p: Pen, x: number, y: number, r: number, color: string, op = 0.18) {
  p.on('z', x, y, 0).disc(0, 0, r, color, { op }).disc(0, 0, r * 0.6, color, { op });
}

/** Parcel lockers: the shop, once deliveries stop fitting through the letterbox. */
export const lockers = (body: string, doorColor: string): Prop => ({
  size: [1.7, 0.6, 1.95],
  draw(p) {
    slab(p, 0, 0, 0, 1.7, 0.6, 1.95, body);
    const f = p.on('y', 0, 0.6, 0);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 3; r++) {
        if (c === 1 && r === 1) continue;
        const [u, v] = [0.06 + c * 0.4, 0.1 + r * 0.5];
        f.rect(u, v, 0.37, 0.46, doorColor).rect(u + 0.29, v + 0.2, 0.035, 0.08, body);
        f.line([[u + 0.07, v + 0.38], [u + 0.2, v + 0.38]], body, 0.9);
      }
    }
    // One is open, and somebody's parcel is in it.
    f.rect(0.46, 0.6, 0.37, 0.46, mix(body, '#141a2e', 0.7)).rect(0.51, 0.6, 0.26, 0.27, '#d8ae74').rect(0.61, 0.73, 0.06, 0.14, '#f2ead6');
    f.rect(0.06, 1.63, 1.57, 0.24, '#1b2340').text(0.06, 1.63, 1.57, 0.24, 'PARCELS', 17, '#ffd35e', { raw: true });
  },
});

/** Mural for a wall that used to be somebody's budget. */
export function mural(f: Face, x: number, w: number, h: number, c: readonly [string, string, string, string]) {
  f.rect(x, 0, w, h, c[0]);
  f.path(`M${x} 0L${x + w * 0.62} 0L${x + w * 0.3} ${h}L${x} ${h}Z`, c[1]);
  f.disc(x + w * 0.56, h * 0.62, h * 0.27, c[2]);
  f.path(`M${x + w * 0.4} 0L${x + w} 0L${x + w} ${h * 0.55}C${x + w * 0.86} ${h * 0.72} ${x + w * 0.8} ${h * 0.24} ${x + w * 0.66} ${h * 0.32}C${x + w * 0.54} ${h * 0.4} ${x + w * 0.5} ${h * 0.18} ${x + w * 0.4} 0Z`, c[3]);
}

/** Free-standing glass sheet between two posts. */
export const glassPane = (w: number, h: number, frame: string): Prop => ({
  size: [w, 0.08, h],
  shadow: false,
  draw(p) {
    p.poly(null, [[0, 0.04, 0.06], [w, 0.04, 0.06], [w, 0.04, h], [0, 0.04, h]], '#cfe6ff', { op: 0.2 }, false);
    p.on('y', 0, 0.04, 0).path(`M${w * 0.15} ${h * 0.35}L${w * 0.4} ${h * 0.92}L${w * 0.52} ${h * 0.92}L${w * 0.2} ${h * 0.2}Z`, '#ffffff', { raw: true, op: 0.18 });
    p.box(0, 0, 0, w, 0.08, 0.06, frame).box(0, 0, h - 0.05, w, 0.08, 0.05, frame);
    p.box(0, 0, 0, 0.06, 0.08, h, frame).box(w - 0.06, 0, 0, 0.06, 0.08, h, frame);
  },
});

/** The company mark: a bug with a tick through it. In pixels, like everything the company makes. */
const MARK = ['.#.......#.', '..#.....#..', '...#####...', '#.#######.#', '.##.###.##.', '..#######..', '###.....###', '..#######..', '.#########.', '#..#####..#', '..#.....#..'];
export function mark(f: Face, u: number, v: number, px: number, color: string, tick: string) {
  f.pixels(u, v, px, MARK, color, { raw: true });
  f.line([[u + px * 6.2, v + px * 3.4], [u + px * 8.4, v + px * 1], [u + px * 13, v + px * 7]], tick, px * 62, { raw: true });
}

/** Slatted panel with the mark on it, lit from below. */
export const logoWall = (w: number, h: number, c: { panel: string; slat: string; metal: string }): Prop => ({
  size: [w, 0.2, h],
  shadow: false,
  draw(p) {
    slab(p, 0, 0, 0, w, 0.12, h, c.panel);
    const f = p.on('y', 0, 0.12, 0);
    for (let u = 0.12; u < w - 0.1; u += 0.24) f.rect(u, 0.08, 0.05, h - 0.16, c.slat);
    f.rect(0, 0, w, 0.08, c.metal).rect(0, h - 0.08, w, 0.08, c.metal);
    f.path(`M${w * 0.5 - 1.5} .08L${w * 0.5 + 1.5} .08L${w * 0.5 + 1.05} ${h * 0.96}L${w * 0.5 - 1.05} ${h * 0.96}Z`, '#ffd98a', { raw: true, op: 0.13 });
    mark(f, w * 0.5 - 1.08, h * 0.24, 0.18, c.metal, '#52dc8f');
  },
});

/** Long marble counter with a metal kick plate. */
export const counter = (w: number, c: { stone: string; top: string; metal: string }): Prop => ({
  size: [w, 0.75, 1.1],
  draw(p) {
    slab(p, 0, 0, 0, w, 0.75, 1.02, c.stone);
    const f = p.on('y', 0, 0.75, 0).rect(0, 0, w, 0.09, c.metal).rect(0, 0.72, w, 0.04, c.metal);
    f.path(`M${w * 0.12} .12L${w * 0.2} .4L${w * 0.17} .7M${w * 0.62} .1L${w * 0.7} .34L${w * 0.66} .5L${w * 0.74} .7`, mix(c.stone, '#ffffff', 0.18), { w: 0.8 });
    slab(p, -0.06, -0.04, 1.02, w + 0.12, 0.85, 0.06, c.top);
    p.cyl(w * 0.82, 0.4, 1.08, 0.07, 0.16, '#d9dfee', { r2: 0.05 }).sprite(w * 0.82, 0.4, 1.24, 'M0 0C-6 -3 -6 -8 -4 -11C-1 -9 0 -6 0 -13C3 -10 3 -6 5 -10C7 -6 4 -2 0 0Z', '#5fae74');
    p.box(w * 0.2, 0.2, 1.08, 0.4, 0.05, 0.28, '#2b3558').on('y', w * 0.2, 0.25, 1.08).rect(0.03, 0.04, 0.34, 0.2, '#58b0ff', { raw: true });
  },
});

export const column = (h: number, stone: string, metal: string): Prop => ({
  size: [0.62, 0.62, h],
  draw(p) {
    p.box(0, 0, 0, 0.62, 0.62, 0.14, metal);
    p.box(0.06, 0.06, 0.14, 0.5, 0.5, h - 0.28, stone);
    p.box(0, 0, h - 0.14, 0.62, 0.62, 0.14, metal);
  },
});

/** A tree that signed a lease: stone trough, real shade. */
export const planter = (stone: string, leaf: string, size = 1): Prop => ({
  size: [0.95, 0.95, 2.6 * size],
  draw(p) {
    slab(p, 0, 0, 0, 0.95, 0.95, 0.42, stone);
    p.on('z', 0, 0, 0.42).rect(0.08, 0.08, 0.79, 0.79, '#3a2a30');
    p.box(0.42, 0.42, 0.42, 0.11, 0.11, 0.9 * size, '#6a4a3c');
    const at = [0.475, 0.475, 0.42 + 1.4 * size] as const;
    const ball = (list: readonly (readonly [number, number, number])[], color: string) => p.sprite(...at, puff(list, size), color);
    ball([[0, 6, 17], [-13, 6, 12], [13, 8, 12], [-6, -9, 14], [9, -8, 13]], mix(leaf, p.light.shade, 0.42));
    ball([[-4, 1, 13], [-14, 4, 8.5], [-8, -11, 10.5], [5, -10, 9]], leaf);
    ball([[-10, -12, 5], [-15, 1, 4]], mix(leaf, '#ffffff', 0.12));
  },
});

/** Trophies behind glass, each on its own plinth. */
export const hallOfFame = (c: { stone: string; metal: string }): Prop => ({
  size: [2.4, 0.7, 2.1],
  draw(p) {
    [0.95, 1.2, 0.8].forEach((h, i) => {
      const x = i * 0.82;
      slab(p, x, 0, 0, 0.7, 0.7, h, c.stone);
      p.on('y', x, 0.7, 0).rect(0.17, h - 0.32, 0.36, 0.16, c.metal);
      trophy(p, x + 0.35, 0.35, h, [1.7, 2.1, 1.4][i]!, i === 2 ? '#d9dfee' : '#ffd35e');
      glassCase(p, x + 0.06, 0.06, h, 0.58, 0.58, i === 1 ? 0.86 : 0.72);
    });
  },
});

/** Company shop: counter, shelves, striped awning, sign. */
export const boutique = (c: { body: string; back: string; stripe: string; metal: string }): Prop => ({
  size: [2.3, 1.15, 2.5],
  draw(p) {
    p.box(0, 0, 0, 2.3, 0.1, 2.2, c.back);
    for (const z of [1.15, 1.6]) p.box(0.12, 0.1, z, 2.06, 0.16, 0.04, c.metal);
    const goods = ['#ff8a70', '#58b0ff', '#ffd35e', '#66dcd4', '#f0a8c8', '#9d92ff'];
    for (let i = 0; i < 8; i++) p.box(0.18 + i * 0.25, 0.11, 1.19, 0.16, 0.12, 0.16 + ((i * 3) % 4) * 0.05, goods[i % 6]!).box(0.18 + i * 0.25, 0.11, 1.64, 0.14, 0.12, 0.14 + ((i * 5) % 3) * 0.06, goods[(i + 3) % 6]!);
    slab(p, 0, 0.55, 0, 2.3, 0.6, 0.98, c.body);
    const g = p.on('y', 0, 1.15, 0).rect(0.1, 0.12, 2.1, 0.72, mix(c.body, p.light.shade, 0.25));
    g.path('M.95 .3L1.35 .3L1.31 .58L.99 .58Z', c.metal).line([[1.06, 0.58], [1.06, 0.66], [1.24, 0.66], [1.24, 0.58]], c.metal, 1.4);
    p.box(1.5, 0.75, 0.98, 0.3, 0.24, 0.16, '#2b3558').box(0.3, 0.72, 0.98, 0.36, 0.3, 0.2, '#d8ae74');
    for (const x of [0, 2.22]) p.box(x, 1.02, 0.98, 0.08, 0.08, 1.05, c.metal);
    const n = 8;
    for (let i = 0; i < n; i++) {
      const [a, b] = [(2.3 / n) * i, (2.3 / n) * (i + 1)];
      const color = i % 2 ? '#f7f1e2' : c.stripe;
      p.poly('z', [[a, 0.08, 2.48], [b, 0.08, 2.48], [b, 1.22, 2.08], [a, 1.22, 2.08]], color);
      p.poly('y', [[a, 1.22, 2.08], [b, 1.22, 2.08], [b, 1.22, 1.96], [(a + b) / 2, 1.22, 1.9], [a, 1.22, 1.96]], color);
    }
  },
});
