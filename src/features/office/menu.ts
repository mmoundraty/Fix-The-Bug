// The objects that double as menu buttons: contract board, shop, team board, trophies.
import { slab } from './furniture';
import { mix, type Pen } from './kit';
import type { Prop } from './stage';

/** Pin board. Hangs on a wall; put it at the height of its lower edge. */
export const corkboard = (w: number, h: number, frame: string, notes = 5): Prop => ({
  size: [w, 0.06, h],
  shadow: false,
  draw(p) {
    p.box(0, 0, 0, w, 0.05, h, frame);
    const f = p.on('y', 0, 0.05, 0).rect(0.05, 0.05, w - 0.1, h - 0.1, '#c08a55');
    const papers = [
      [0.06, 0.52, 0.27, 0.36, '#f2ead6'],
      [0.4, 0.5, 0.24, 0.3, '#cfe3f2'],
      [0.7, 0.56, 0.22, 0.32, '#f2ead6'],
      [0.12, 0.1, 0.24, 0.3, '#ffd98a'],
      [0.48, 0.08, 0.3, 0.34, '#f2ead6'],
      [0.82, 0.12, 0.13, 0.3, '#f7c3bb'],
    ] as const;
    for (const [u, v, pw, ph, color] of papers.slice(0, notes)) {
      const [x, y, W, H] = [u * w, v * h, pw * w, ph * h];
      f.rect(x + 0.012, y - 0.014, W, H, '#8a5a34').rect(x, y, W, H, color);
      for (let i = 0; i < 3; i++) f.line([[x + W * 0.18, y + H * (0.62 - i * 0.18)], [x + W * (i === 2 ? 0.55 : 0.82), y + H * (0.62 - i * 0.18)]], mix(color, '#3a3040', 0.45), 0.7);
      f.disc(x + W * 0.5, y + H * 0.88, 0.022, '#ff6358', { raw: true });
    }
  },
});

/** A parcel, taped and labelled. */
export function parcel(p: Pen, x: number, y: number, z: number, w: number, d: number, h: number, color = '#c79a62') {
  slab(p, x, y, z, w, d, h, color);
  const tape = mix(color, '#fff3d6', 0.45);
  p.on('z', x, y, z + h).rect(w * 0.42, 0, w * 0.16, d, tape);
  p.on('y', x, y + d, z).rect(w * 0.42, h * 0.62, w * 0.16, h * 0.38, tape).rect(w * 0.08, h * 0.12, w * 0.26, h * 0.3, '#f2ead6');
}

export const delivery: Prop = {
  size: [0.95, 0.8, 0.95],
  draw(p) {
    parcel(p, 0, 0, 0, 0.62, 0.62, 0.5);
    parcel(p, 0.06, 0.04, 0.5, 0.42, 0.4, 0.3, '#d8ae74');
    parcel(p, 0.55, 0.42, 0, 0.38, 0.36, 0.28, '#b98a55');
  },
};

/** Whiteboard with an org chart: one founder, a growing number of violet boxes. */
export const whiteboard = (w: number, h: number, wheels = false): Prop => ({
  size: [w, wheels ? 0.45 : 0.06, h + (wheels ? 0.75 : 0)],
  shadow: wheels,
  draw(p) {
    const [y, z] = wheels ? [0.2, 0.75] : [0, 0];
    if (wheels) {
      for (const x of [0.08, w - 0.12]) {
        p.box(x, 0, 0.04, 0.04, 0.45, 0.04, '#5a6483');
        p.box(x, y, 0.08, 0.04, 0.04, 0.7, '#5a6483');
      }
    }
    p.box(0, y, z, w, 0.05, h, '#8f9abb');
    const f = p.on('y', 0, y + 0.05, z).rect(0.03, 0.03, w - 0.06, h - 0.06, '#eef1f8');
    const box = (u: number, v: number, color: string) => f.rect(u * w - 0.075, v * h - 0.045, 0.15, 0.09, color);
    f.line([[w * 0.5, h * 0.74], [w * 0.5, h * 0.52], [w * 0.2, h * 0.52], [w * 0.2, h * 0.34]], '#5a6483', 0.9);
    f.line([[w * 0.5, h * 0.52], [w * 0.5, h * 0.34]], '#5a6483', 0.9).line([[w * 0.5, h * 0.52], [w * 0.8, h * 0.52], [w * 0.8, h * 0.34]], '#5a6483', 0.9);
    box(0.5, 0.78, '#ffb640');
    box(0.2, 0.3, '#9d92ff');
    box(0.5, 0.3, '#9d92ff');
    box(0.8, 0.3, '#c9c3ff');
    p.box(w * 0.3, y + 0.05, z - 0.01, w * 0.4, 0.05, 0.02, '#8f9abb');
  },
});
