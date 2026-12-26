// Bought for looks. None of it changes a number, all of it is a reason to look at the room.
import { slab } from './furniture';
import { glassCase } from './machines';
import { mix, turn, type Pen, type V2 } from './kit';
import type { Prop } from './stage';
import css from './office.module.css';

const LEAF = 'M0 0C-5 -3 -7 -11 0 -18C7 -11 5 -3 0 0Z';
const LEAF_SHADE = 'M0 0C5 -3 7 -11 0 -18Z';
/** One leaf on a stem: lit half and shaded half. */
function leaf(p: Pen, x: number, y: number, z: number, deg: number, size: number, color: string) {
  p.sprite(x, y, z, turn(LEAF, deg, size), color);
  p.sprite(x, y, z, turn(LEAF_SHADE, deg, size), mix(color, '#0d2436', 0.28));
}

/** Broad-leaved plant in a pot. */
export const plant = (size = 1, pot = '#d9dfee', green = '#4f9a62'): Prop => ({
  size: [0.5 * size, 0.5 * size, 1.25 * size],
  draw(p) {
    const c = 0.25 * size;
    p.cyl(c, c, 0, 0.15 * size, 0.34 * size, pot, { r2: 0.2 * size, top: '#3a2a30' });
    const at = (dx: number, h: number): [number, number, number] => [c + dx * size, c - dx * size, h * size];
    const deep = mix(green, '#0d2436', 0.35);
    const lit = mix(green, '#d8f0a0', 0.25);
    for (const [dx, h] of [[-0.09, 0.62], [0.1, 0.66], [0, 0.8]] as const) p.poly(null, [[c, c, 0.34 * size], at(dx, h)], deep, { w: 1.2 * size });
    leaf(p, ...at(0.02, 0.66), 8, 1.1 * size, deep);
    leaf(p, ...at(-0.1, 0.52), -52, 1.05 * size, deep);
    leaf(p, ...at(0.11, 0.54), 56, 1.05 * size, deep);
    leaf(p, ...at(-0.07, 0.62), -26, 1.05 * size, green);
    leaf(p, ...at(0.08, 0.58), 34, 1 * size, green);
    leaf(p, ...at(-0.08, 0.44), -84, 0.9 * size, green);
    leaf(p, ...at(0.09, 0.42), 88, 0.9 * size, lit);
    leaf(p, ...at(-0.02, 0.44), -14, 0.85 * size, lit);
  },
});

/** The good rug. Drawn straight onto the floor. */
export function rug(p: Pen, x: number, y: number, w: number, d: number, c = { base: '#8f3b3b', band: '#e6d3a8', core: '#2f4a6b', dot: '#d98a4a' }) {
  const f = p.on('z', x, y, 0);
  for (let v = 0.06; v < d; v += 0.12) f.line([[-0.09, v], [w + 0.09, v]], c.band, 0.9);
  f.rect(0, 0, w, d, c.base).rect(0.12, 0.12, w - 0.24, d - 0.24, c.band).rect(0.17, 0.17, w - 0.34, d - 0.34, c.base);
  f.rect(0.36, 0.36, w - 0.72, d - 0.72, c.core);
  const n = Math.max(2, Math.round((w - 0.72) / 0.7));
  const step = (w - 0.72) / n;
  for (let i = 0; i < n; i++) {
    const [u, v, r, q] = [0.36 + step * (i + 0.5), d / 2, step * 0.42, (d - 0.72) * 0.4];
    f.path(`M${u - r} ${v} ${u} ${v - q} ${u + r} ${v} ${u} ${v + q}Z`, c.band);
    f.path(`M${u - r * 0.72} ${v} ${u} ${v - q * 0.72} ${u + r * 0.72} ${v} ${u} ${v + q * 0.72}Z`, c.base);
    f.path(`M${u - r * 0.32} ${v} ${u} ${v - q * 0.32} ${u + r * 0.32} ${v} ${u} ${v + q * 0.32}Z`, c.dot);
  }
  for (let u = 0.265; u < w - 0.2; u += 0.21) for (const v of [0.265, d - 0.265]) f.disc(u, v, 0.03, c.dot);
}

const INVADER = ['..#..#..', '.######.', '##.##.##', '########', '.#.##.#.', '#......#'];

export const arcade: Prop = {
  size: [0.72, 0.82, 1.9],
  draw(p) {
    const body = '#3b3f8f';
    const w = 0.72;
    // Front, control deck, screen, marquee; the side panel closes the profile.
    p.poly('y', [[0, 0.72, 0], [w, 0.72, 0], [w, 0.72, 0.8], [0, 0.72, 0.8]], body);
    p.on('y', 0, 0.72, 0).rect(0.17, 0.14, 0.38, 0.44, '#232a55').rect(0.22, 0.38, 0.12, 0.1, '#aab4cf').rect(0.38, 0.38, 0.12, 0.1, '#aab4cf').rect(0.265, 0.41, 0.03, 0.05, '#ff6358', { raw: true }).rect(0.425, 0.41, 0.03, 0.05, '#ff6358', { raw: true });
    p.poly('y', [[0, 0.82, 0.8], [w, 0.82, 0.8], [w, 0.82, 0.88], [0, 0.82, 0.88]], '#ffb640');
    p.poly(null, [[0, 0.82, 0.88], [w, 0.82, 0.88], [w, 0.5, 0.98], [0, 0.5, 0.98]], '#5a5fc4');
    p.poly('y', [[0, 0.5, 0.98], [w, 0.5, 0.98], [w, 0.4, 1.56], [0, 0.4, 1.56]], '#171b3d');
    const [sx, sy] = [0.09, 0.47];
    const f = p.on('y', sx, sy, 1.03);
    f.rect(0, 0, w - 0.18, 0.46, '#0c1030', { raw: true });
    f.pixels(0.05, 0.28, 0.02, INVADER, '#52dc8f', { raw: true, cls: css.frameA }).pixels(0.33, 0.28, 0.02, INVADER, '#ff9ecb', { raw: true, cls: css.frameA });
    f.pixels(0.09, 0.26, 0.02, INVADER, '#52dc8f', { raw: true, cls: css.frameB }).pixels(0.37, 0.26, 0.02, INVADER, '#ff9ecb', { raw: true, cls: css.frameB });
    f.rect(0.25, 0.05, 0.1, 0.035, '#ffd35e', { raw: true }).rect(0.285, 0.08, 0.03, 0.03, '#ffd35e', { raw: true }).rect(0.292, 0.14, 0.015, 0.06, '#ffffff', { raw: true, cls: css.frameB });
    p.poly('y', [[0, 0.62, 1.6], [w, 0.62, 1.6], [w, 0.62, 1.9], [0, 0.62, 1.9]], '#ffd98a', { raw: true });
    p.on('y', 0, 0.62, 1.6).rect(0.04, 0.04, w - 0.08, 0.22, '#c84a3a', { raw: true }).text(0.04, 0.04, w - 0.08, 0.22, 'BUGS!', 20, '#fff1c4', { raw: true });
    p.poly('z', [[0, 0, 1.9], [w, 0, 1.9], [w, 0.62, 1.9], [0, 0.62, 1.9]], body);
    p.poly('x', [[w, 0, 0], [w, 0.72, 0], [w, 0.72, 0.8], [w, 0.82, 0.8], [w, 0.82, 0.88], [w, 0.5, 0.98], [w, 0.4, 1.56], [w, 0.62, 1.6], [w, 0.62, 1.9], [w, 0, 1.9]], body);
    p.on('x', w, 0, 0).path('M0 .2L.72 .62L.72 .74L0 .32Z', '#ffb640').path('M0 .4L.72 .82L.72 .88L0 .46Z', '#ff9ecb');
    // Stick and buttons.
    p.poly(null, [[0.2, 0.66, 0.93], [0.2, 0.66, 1.04]], '#d9dfee', { w: 1.2 });
    p.cyl(0.2, 0.66, 1.03, 0.035, 0.05, '#ff6358');
    p.cyl(0.42, 0.68, 0.92, 0.03, 0.02, '#ffd35e').cyl(0.55, 0.62, 0.935, 0.03, 0.02, '#52dc8f');
  },
};

const FISH = 'M-4.5 0C-3 -2.8 1 -2.8 3 -0.4L5.6 -2.4L5.6 2.4L3 0.4C1 2.8 -3 2.8 -4.5 0Z';

export const aquarium: Prop = {
  size: [1.15, 0.48, 1.5],
  draw(p) {
    const [w, d] = [1.15, 0.48];
    slab(p, 0, 0, 0, w, d, 0.62, '#5d4354');
    p.on('y', 0, d, 0).rect(0.05, 0.07, 0.5, 0.48, '#4a3446').rect(0.6, 0.07, 0.5, 0.48, '#4a3446').rect(0.49, 0.27, 0.025, 0.12, '#ffd98a').rect(0.635, 0.27, 0.025, 0.12, '#ffd98a');
    p.box(0.02, 0.02, 0.62, w - 0.04, d - 0.04, 0.08, '#e3c88f');
    p.box(0.02, 0.02, 0.7, w - 0.04, d - 0.04, 0.5, '#2f86ad', { top: '#7cc8e0' });
    const f = p.on('y', 0.02, d - 0.02, 0.7);
    f.path('M0 0L.2 0C.16 .12 .2 .2 .14 .34C.1 .2 .06 .16 .1 .08C.04 .1 .03 .2 .02 .26C.01 .2 0 .1 0 0Z', '#4f9a62').path('M.86 0C.82 .12 .9 .16 .86 .28C.96 .2 .92 .1 .94 0Z', '#4f9a62').path('M.96 0C.94 .1 1 .2 .98 .4C1.08 .26 1.04 .12 1.06 0Z', '#66b878');
    p.group(css.swimA!, (q) => q.sprite(0.5, d - 0.02, 1.02, FISH, '#ffb640').sprite(0.5, d - 0.02, 1.02, 'M-2.8 -0.9L-1.8 -0.9L-1.8 0.1L-2.8 0.1Z', '#2a1c20'));
    p.group(css.swimB!, (q) => q.sprite(0.72, d - 0.02, 0.86, turn(FISH, 0, -0.85, 0.85), '#ff7f6e').sprite(0.72, d - 0.02, 0.86, 'M2.4 -0.8L1.5 -0.8L1.5 0.1L2.4 0.1Z', '#2a1c20'));
    // The rubber duck, on duty.
    const duck = (q: Pen) =>
      q
        .sprite(0.42, 0.26, 1.2, 'M-5 -1C-6.4 -3.4 -6 -5 -5.6 -5C-4 -3.2 -2 -3.6 -1 -3.8C-2 -8 5 -8.4 4.6 -4C6.4 -0.6 3 1.6 0 1.6C-3 1.6 -4.4 0.4 -5 -1Z', '#ffd35e')
        .sprite(0.42, 0.26, 1.2, 'M4.2 -5L7.4 -4.2L4.4 -3Z', '#ff8a3c')
        .sprite(0.42, 0.26, 1.2, 'M2 -6L3.2 -6L3.2 -4.8L2 -4.8Z', '#2a1c20');
    p.group(css.bob!, duck);
    glassCase(p, 0, 0, 0.62, w, d, 0.64);
  },
};

/** IT WORKS, bent from one length of green tube. Runs along +x on the y = 0 wall. */
export function neon(p: Pen, x: number, z: number, size = 0.3, wall = '#39427c') {
  const glyphs: Record<string, [number, V2[][]]> = {
    I: [0.12, [[[0.06, 0], [0.06, 1]]]],
    T: [0.6, [[[0, 1], [0.6, 1]], [[0.3, 1], [0.3, 0]]]],
    W: [0.82, [[[0, 1], [0.2, 0], [0.41, 0.66], [0.62, 0], [0.82, 1]]]],
    O: [0.62, [[[0.14, 0], [0.48, 0], [0.62, 0.18], [0.62, 0.82], [0.48, 1], [0.14, 1], [0, 0.82], [0, 0.18], [0.14, 0]]]],
    R: [0.58, [[[0, 0], [0, 1], [0.42, 1], [0.56, 0.86], [0.56, 0.62], [0.42, 0.48], [0, 0.48]], [[0.3, 0.48], [0.58, 0]]]],
    K: [0.56, [[[0, 0], [0, 1]], [[0.54, 1], [0, 0.4]], [[0.17, 0.58], [0.56, 0]]]],
    S: [0.56, [[[0.54, 0.86], [0.42, 1], [0.14, 1], [0.02, 0.86], [0.02, 0.64], [0.14, 0.52], [0.42, 0.48], [0.54, 0.36], [0.54, 0.14], [0.42, 0], [0.14, 0], [0, 0.14]]]],
  };
  const word = 'IT WORKS';
  const width = [...word].reduce((sum, ch) => sum + (glyphs[ch]?.[0] ?? 0.3) + 0.22, 0) * size;
  p.on('y', x, 0, z).round(-0.32, -0.28, width + 0.6, size + 0.56, 0.2, mix(p.tone('y', wall), '#52dc8f', 0.2), { raw: true });
  slab(p, x - 0.12, 0, z - 0.1, width + 0.2, 0.04, size + 0.2, '#1c2340');
  const f = p.on('y', x, 0.07, z);
  for (const [color, w] of [['#2fae6b', 3.6], ['#e6fff0', 1.5]] as const) {
    let u = 0;
    for (const ch of word) {
      const g = glyphs[ch];
      if (g) for (const line of g[1]) f.line(line.map(([a, b]) => [u + a * size, b * size]), color, w * (size / 0.3), { raw: true });
      u += ((g?.[0] ?? 0.3) + 0.22) * size;
    }
  }
}

/** Ginger, sitting, unimpressed. */
export const cat: Prop = {
  size: [0.4, 0.4, 0.55],
  shadow: false,
  draw(p) {
    const at = [0.2, 0.2, 0] as const;
    const [fur, dark, cream] = ['#e8924e', '#bf6536', '#fbe6cb'];
    p.group(css.tail!, (q) => {
      q.sprite(...at, 'M4 -1.6C9 -0.6 11.6 -3.4 10 -8.6', dark, { w: 2.6 }).sprite(...at, 'M10.4 -6.4C10.6 -7.4 10.4 -8 10 -8.6', cream, { w: 2.6 });
    });
    p.sprite(...at, 'M-5.4 0.4C-7 -5 -4.6 -11 0 -11.6C4.6 -11 7 -5 5.4 0.4C3 1.8 -3 1.8 -5.4 0.4Z', fur);
    p.sprite(...at, 'M1.6 -11.4C5 -10.4 7 -5 5.4 0.4C4.4 1 3 1.3 1.6 1.4C4 -3 3.4 -8 1.6 -11.4Z', dark);
    p.sprite(...at, 'M-2.8 1.2C-3.6 -3 -2 -8 0 -8.4C2 -8 3.2 -3 2.4 1.2C1 1.6 -1.4 1.6 -2.8 1.2Z', cream);
    p.sprite(...at, 'M-4.7 -16L-4.8 -21L-1.4 -18.6Z', fur).sprite(...at, 'M4.7 -16L4.8 -21L1.4 -18.6Z', dark);
    p.sprite(...at, 'M-5.4 -14.4C-5.4 -17.4 -3 -19 0 -19C3 -19 5.4 -17.4 5.4 -14.4C5.4 -11.4 3 -9.8 0 -9.8C-3 -9.8 -5.4 -11.4 -5.4 -14.4Z', fur);
    p.sprite(...at, 'M-3 -11.4C-3 -13.2 -1.6 -13.6 0 -13.6C1.6 -13.6 3 -13.2 3 -11.4C2 -10 -2 -10 -3 -11.4Z', cream);
    p.sprite(...at, 'M0 -18.8L0 -17M-1.8 -18.4L-1.6 -17M1.8 -18.4L1.6 -17', dark, { w: 0.8 });
    p.sprite(...at, 'M-3.4 -14.8L-1.6 -14.8M1.6 -14.8L3.4 -14.8', '#2a1c20', { w: 1.1 });
    p.sprite(...at, 'M-0.7 -13.2L0.7 -13.2L0 -12.3Z', '#d9626a');
  },
};
