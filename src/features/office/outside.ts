// What the building stands in. Always darker and flatter than the room, so the room stays the brightest thing on screen.
import { mix, type Pen } from './kit';

const T = 0.16;

/** A ground plane that reaches past every edge of the view. */
export const land = (p: Pen, z: number, color: string) => p.poly(null, [[-60, -60, z], [80, -60, z], [80, 80, z], [-60, 80, z]], color, {}, false);

/** A flat strip on the ground: roads, pavements, lawns, pools of light. */
export const strip = (p: Pen, x: number, y: number, w: number, d: number, z: number, color: string) => p.on('z', x, y, z).rect(0, 0, w, d, color, { raw: true });

/** The storeys below the room. Windows are [u, v, w, h] in metres from the lower left of each face. */
export function facade(
  p: Pen,
  w: number,
  d: number,
  top: number,
  bottom: number,
  color: string,
  o: { band?: string; siding?: string; frame?: string; glass?: string; lit?: string; pane?: [w: number, h: number]; gap?: [u: number, v: number]; lights?: (face: 'x' | 'y', i: number, j: number) => boolean } = {},
) {
  p.box(-T, -T, bottom, w + T, d + T, top - bottom, color);
  const [pw, ph] = o.pane ?? [0.9, 1.2];
  const [gu, gv] = o.gap ?? [1.8, 2.6];
  for (const [axis, len] of [['y', w], ['x', d]] as const) {
    const f = axis === 'y' ? p.on('y', 0, d, 0) : p.on('x', w, 0, 0);
    if (o.band) for (let v = top - 0.24; v > bottom; v -= gv) f.rect(-T, v, len + T, 0.1, o.band);
    if (o.siding) for (let v = top - 0.3; v > bottom; v -= 0.3) f.line([[-T, v], [len, v]], o.siding, 0.7);
    if (!o.glass) continue;
    const n = Math.floor((len - 0.3) / gu);
    const pad = (len - n * gu) / 2 + (gu - pw) / 2;
    for (let j = 0; top - (j + 1) * gv >= bottom - 0.1; j++) {
      const v = top - (j + 1) * gv + (gv - ph) / 2;
      for (let i = 0; i < n; i++) {
        const u = pad + i * gu;
        if (o.frame) f.rect(u - 0.07, v - 0.07, pw + 0.14, ph + 0.14, o.frame);
        f.rect(u, v, pw, ph, o.lights?.(axis, i, j) ? o.lit! : o.glass);
        if (o.frame) f.rect(u + pw / 2 - 0.02, v, 0.04, ph, o.frame).rect(u - 0.12, v - 0.13, pw + 0.24, 0.07, o.frame);
      }
    }
  }
}

/** House with a gable roof whose ridge runs along x. */
export function house(p: Pen, x: number, y: number, z: number, w: number, d: number, h: number, c: { wall: string; roof: string; lit?: string }) {
  p.box(x, y, z, w, d, h, c.wall);
  const [X, Y, r, e] = [x + w, y + d, d * 0.42, 0.3];
  p.poly('x', [[X, y, z + h], [X, Y, z + h], [X, y + d / 2, z + h + r]], c.wall);
  p.poly('z', [[x - e, Y + e, z + h - e * 0.8], [X + e, Y + e, z + h - e * 0.8], [X + e, y + d / 2, z + h + r], [x - e, y + d / 2, z + h + r]], c.roof);
  p.poly('x', [[X + e, Y + e, z + h - e * 0.8], [X + e, y + d / 2, z + h + r], [X + e, y + d / 2, z + h + r - 0.22], [X + e, Y + e, z + h - e * 0.8 - 0.22]], c.roof);
  if (c.lit) p.on('y', x, Y, z).rect(w * 0.2, h * 0.3, 0.7, 0.8, c.lit, { raw: true });
}

/** Block of flats or offices with a sprinkling of lit windows. */
export function block(p: Pen, x: number, y: number, z: number, w: number, d: number, h: number, c: { wall: string; glass: string; lit: string }, seed: number) {
  p.box(x, y, z, w, d, h, c.wall);
  p.on('z', x, y, z + h).rect(0.25, 0.25, w - 0.5, d - 0.5, mix(c.wall, p.light.shade, 0.35));
  for (const [f, len, k] of [[p.on('y', x, y + d, z), w, 1], [p.on('x', x + w, y, z), d, 3]] as const) {
    for (let v = 0.7, j = 0; v < h - 0.9; v += 1.3, j++) {
      for (let u = 0.45, i = 0; u < len - 0.7; u += 1, i++) f.rect(u, v, 0.55, 0.75, (i * 7 + j * 5 + seed * k) % 9 === 0 ? c.lit : c.glass);
    }
  }
}

/** Overlapping circles as one path: tree crowns, bushes, clouds. */
export const puff = (circles: readonly (readonly [x: number, y: number, r: number])[], k: number) =>
  circles
    .map(([cx, cy, r]) => {
      const [x, y, R, c] = [cx * k, cy * k, r * k, r * k * 0.5523];
      return `M${x - R} ${y}C${x - R} ${y - c} ${x - c} ${y - R} ${x} ${y - R}C${x + c} ${y - R} ${x + R} ${y - c} ${x + R} ${y}C${x + R} ${y + c} ${x + c} ${y + R} ${x} ${y + R}C${x - c} ${y + R} ${x - R} ${y + c} ${x - R} ${y}Z`;
    })
    .join('')
    .replace(/-?\d+\.\d+/g, (n) => Number(n).toFixed(1));

/** Leafy tree about 3 x `size` metres tall: a shaded crown, lit from the upper left. */
export function tree(p: Pen, x: number, y: number, z: number, size: number, color: string, ground: string) {
  p.on('z', x + 0.26 * size, y - 0.06 * size, z).disc(0, 0, 0.66 * size, mix(ground, '#05070f', 0.32), { raw: true });
  p.box(x - 0.08 * size, y - 0.08 * size, z, 0.16 * size, 0.16 * size, 0.9 * size, mix(color, '#3a2024', 0.6));
  const top = z + 1.62 * size;
  p.sprite(x, y, top, puff([[0, 5, 15], [-12, 7, 11], [13, 8, 10], [-4, -8, 13], [8, -6, 11]], 1.9 * size), mix(color, p.light.shade, 0.42));
  p.sprite(x, y, top, puff([[-4, 1, 11.5], [-13, 5, 7.5], [-6, -10, 9.5], [5, -8, 7.5]], 1.9 * size), color);
  p.sprite(x, y, top, puff([[-8, -11, 4.5], [-13, 1, 3.4]], 1.9 * size), mix(color, '#ffffff', 0.07));
}

/** Clipped hedge. */
export const hedge = (p: Pen, x: number, y: number, z: number, w: number, d: number, h: number, color: string) => p.box(x, y, z, w, d, h, color);

/** Street lamp with its cone and its pool, both flat. */
export function streetLamp(p: Pen, x: number, y: number, z: number, h: number, warm: string, pool: string) {
  p.on('z', x + 0.5, y, z).disc(0, 0, 2, pool, { raw: true }).disc(0, 0, 1.2, mix(pool, warm, 0.14), { raw: true });
  p.poly(null, [[x, y, z], [x, y, z + h], [x + 0.55, y, z + h]], '#39415f', { w: 1.6 });
  p.box(x + 0.35, y - 0.08, z + h - 0.08, 0.45, 0.16, 0.08, '#4a5578');
  p.on('z', x + 0.38, y - 0.05, z + h - 0.09).rect(0, 0, 0.4, 0.1, warm, { raw: true });
}

/** Parked car, nose towards +x. */
export function car(p: Pen, x: number, y: number, z: number, color: string) {
  for (const wx of [0.75, 3.05]) p.on('y', x + wx, y + 1.62, z).disc(0, 0.3, 0.3, '#070a13', { raw: true });
  p.box(x, y, z + 0.25, 3.8, 1.6, 0.5, color);
  p.box(x + 0.7, y + 0.12, z + 0.75, 2, 1.36, 0.48, mix(color, '#0a0d16', 0.35), { top: color });
  p.on('x', x + 3.8, y, z + 0.25).rect(0.12, 0.16, 0.3, 0.16, '#d9cfa8', { raw: true }).rect(1.18, 0.16, 0.3, 0.16, '#d9cfa8', { raw: true });
}
