// Hardware for the two places that need badges: the research facility and the data center.
import { slab } from './furniture';
import { mix, type Pen, type V2 } from './kit';
import { RACKS, racks } from './machines';
import type { Prop } from './stage';
import css from './office.module.css';

type Face = ReturnType<Pen['on']>;

/** Black and amber warning band, drawn on any surface. */
export function hazard(f: Face, u: number, v: number, w: number, h: number) {
  f.rect(u, v, w, h, '#ffb640');
  for (let k = 0; k < w - h; k += h * 2) f.path(`M${u + k} ${v}L${u + k + h} ${v}L${u + k + h * 2} ${v + h}L${u + k + h} ${v + h}Z`, '#22283f');
}

const SPECIMEN = ['..#.........#..', '...#.......#...', '...#########...', '..##.#####.##..', '.#############.', '#..#########..#', '#.###########.#', '..###########..', '.#############.', '#..#########..#', '#..#########..#', '....#.....#....', '...##.....##...'];

/** The last wild bug, held in a glass tube for study. */
export const containment: Prop = {
  size: [3, 3, 3.5],
  shadow: false,
  draw(p) {
    const c = 1.5;
    p.cyl(c, c, 0, 1.42, 0.16, '#dfe9ee');
    p.cyl(c, c, 0.16, 1.2, 0.3, '#2f4a63', { top: '#3f6480' });
    p.on('z', c, c, 0.46).disc(0, 0, 1, '#123a4a').disc(0, 0, 0.7, '#66dcd4', { op: 0.35 });
    // Back of the tube, specimen, front of the tube.
    const [x, y] = p.to(c, c, 0.46);
    const R = 1.02 * 32 * Math.SQRT2;
    const H = 2.3 * 40;
    const wall = (sweep: 0 | 1) => `M${(x - R).toFixed(1)} ${y.toFixed(1)}A${R.toFixed(1)} ${(R / 2).toFixed(1)} 0 0 ${sweep} ${(x + R).toFixed(1)} ${y.toFixed(1)}V${(y - H).toFixed(1)}A${R.toFixed(1)} ${(R / 2).toFixed(1)} 0 0 ${sweep ? 0 : 1} ${(x - R).toFixed(1)} ${(y - H).toFixed(1)}Z`;
    const box: [number, number, number, number] = [x - R, y - H - R / 2, x + R, y + R / 2];
    p.add(wall(1), box, '#1c5a68', { op: 0.55 }, false);
    p.group(css.hover!, (q) => {
      const art = (dx: number, color: string) => {
        let d = '';
        SPECIMEN.forEach((row, r) => {
          for (const run of row.matchAll(/#+/g)) d += `M${(run.index - 7.5) * 4 + dx} ${r * 4 - 60}h${run[0].length * 4}v4h${-run[0].length * 4}Z`;
        });
        q.add(d.replace(/M(-?[\d.]+) (-?[\d.]+)/g, (_, a: string, b: string) => `M${(Number(a) + x).toFixed(1)} ${(Number(b) + y).toFixed(1)}`), box, color, {}, false);
      };
      art(2, '#8f2f34');
      art(0, '#ff6358');
      q.add(`M${x - 11} ${y - 42}h6v6h-6ZM${x + 5} ${y - 42}h6v6h-6Z`, box, '#fff1c4', {}, false);
    });
    p.add(wall(0), box, '#9ff0ea', { op: 0.2 }, false);
    p.add(`M${(x - R * 0.72).toFixed(1)} ${(y - H + 14).toFixed(1)}V${(y - 8).toFixed(1)}M${(x - R * 0.55).toFixed(1)} ${(y - H + 22).toFixed(1)}V${(y - 34).toFixed(1)}`, box, '#ffffff', { w: 2.4, op: 0.5 }, false);
    p.cyl(c, c, 2.76, 1.16, 0.2, '#dfe9ee');
    p.cyl(c, c, 2.96, 0.85, 0.3, '#2f4a63', { r2: 0.5, top: '#3f6480' });
    p.cyl(c, c, 3.26, 0.3, 0.24, '#dfe9ee');
    for (const a of [-0.9, -0.3, 0.3, 0.9]) p.box(c + a - 0.06, c + Math.sqrt(1.44 - a * a) - 0.1, 0.24, 0.12, 0.12, 0.12, '#66dcd4', { raw: true, cls: a > 0 ? css.ledB : css.ledC });
  },
};

/** Supplies, one keypress away. */
export const vending = (c: { body: string; trim: string }): Prop => ({
  size: [1.75, 0.85, 2.15],
  draw(p) {
    slab(p, 0, 0, 0, 1.75, 0.85, 2.15, c.body);
    const f = p.on('y', 0, 0.85, 0);
    f.rect(0.1, 0.5, 1.12, 1.32, '#123a4a').rect(0.1, 1.9, 1.55, 0.16, c.trim).text(0.1, 1.9, 1.55, 0.16, 'SUPPLIES', 14, '#ffffff', { raw: true });
    const goods = ['#ffb640', '#58b0ff', '#ff7f6e', '#9d92ff', '#52dc8f'];
    for (let r = 0; r < 4; r++) {
      f.rect(0.1, 0.5 + r * 0.33, 1.12, 0.035, '#7fa0b4');
      for (let i = 0; i < 5; i++) f.rect(0.16 + i * 0.21, 0.54 + r * 0.33, 0.13, 0.14 + ((i * 3 + r * 5) % 3) * 0.04, goods[(i * 2 + r) % 5]!, { raw: true });
    }
    f.path('M.18 1.3L.5 1.82L.68 1.82L.18 1Z', '#ffffff', { raw: true, op: 0.2 });
    f.rect(1.32, 1.2, 0.32, 0.5, '#2f4a63').rect(1.36, 1.5, 0.24, 0.14, '#66dcd4', { raw: true });
    for (let i = 0; i < 6; i++) f.rect(1.37 + (i % 3) * 0.08, 1.26 + Math.floor(i / 3) * 0.1, 0.05, 0.06, '#dfe9ee');
    f.rect(0.2, 0.14, 0.92, 0.24, '#2f4a63').rect(0.36, 0.14, 0.4, 0.16, '#d8ae74');
    p.on('x', 1.75, 0, 0).rect(0.12, 0.2, 0.6, 1.7, mix(c.body, p.light.shade, 0.08));
  },
});

/** Badge gates in a row: posts, glass wings, and lights with an opinion. */
export const gates = (open: readonly boolean[]): Prop => ({
  size: [open.length * 0.89 + 0.26, 0.9, 1.05],
  draw(p) {
    for (let i = 0; i <= open.length; i++) {
      const x = i * 0.89;
      slab(p, x, 0, 0, 0.26, 0.9, 1, '#eef4f7');
      const f = p.on('y', x, 0.9, 0).rect(0.05, 0.1, 0.16, 0.06, '#2fb5ae');
      const go = open[i];
      if (go === undefined) break;
      f.rect(0.05, 0.62, 0.16, 0.22, go ? '#52dc8f' : '#ff6358', { raw: true });
      const end = x + (go ? 0.42 : 0.88);
      p.poly(null, [[x + 0.26, 0.45, 0.2], [end, 0.45, 0.2], [end, 0.45, 0.92], [x + 0.26, 0.45, 0.92]], '#8ff0e6', { op: 0.5 }, false);
    }
  },
});

/** Bench where an arm assembles something small, forever. */
export const armBench: Prop = {
  size: [2.4, 0.8, 1.9],
  draw(p) {
    p.box(0.05, 0.06, 0, 2.3, 0.68, 0.76, '#dfe9ee', { left: '#cfdde4' });
    p.on('y', 0.05, 0.74, 0).rect(0.08, 0.1, 0.66, 0.56, '#eef4f7').rect(0.82, 0.1, 0.66, 0.56, '#eef4f7').rect(1.56, 0.1, 0.66, 0.56, '#eef4f7').rect(0.36, 0.56, 0.12, 0.035, '#2fb5ae').rect(1.1, 0.56, 0.12, 0.035, '#2fb5ae').rect(1.84, 0.56, 0.12, 0.035, '#2fb5ae');
    slab(p, 0, 0, 0.76, 2.4, 0.8, 0.06, '#2f4a63');
    p.cyl(0.6, 0.4, 0.82, 0.2, 0.1, '#ffb640');
    const arm: [number, number, number][] = [[0.6, 0.4, 0.92], [0.5, 0.36, 1.5], [1.15, 0.42, 1.72], [1.35, 0.46, 1.26]];
    p.poly(null, arm, '#9a6a1c', { w: 7 }).poly(null, arm, '#ffb640', { w: 4.6 });
    p.cyl(0.5, 0.36, 1.46, 0.07, 0.1, '#2b3558').cyl(1.15, 0.42, 1.68, 0.07, 0.1, '#2b3558').cyl(1.35, 0.46, 1.14, 0.05, 0.12, '#2b3558');
    p.box(1.16, 0.28, 0.82, 0.4, 0.38, 0.06, '#1f6f62').box(1.28, 0.38, 0.88, 0.16, 0.16, 0.04, '#ffd35e');
    p.cyl(1.95, 0.24, 0.82, 0.09, 0.2, '#a8f0ea', { top: '#66dcd4' }).cyl(2.18, 0.34, 0.82, 0.07, 0.14, '#c9c3ff', { top: '#9d92ff' }).cyl(1.94, 0.56, 0.82, 0.06, 0.12, '#ffd6a0', { top: '#ffb640' });
  },
};

/** Wall-sized status display. Drawn on the walls pen. */
export function statusWall(p: Pen, x: number, z: number, w: number, h: number, frame: string) {
  p.box(x - 0.08, 0, z - 0.08, w + 0.16, 0.07, h + 0.16, frame);
  const f = p.on('y', x, 0.07, z).rect(0, 0, w, h, '#0e1d38', { raw: true });
  const cell = w / 3;
  for (let i = 1; i < 3; i++) f.line([[cell * i, 0.1], [cell * i, h - 0.1]], '#27406e', 0.8, { raw: true });
  // A net, a rising line, a column chart.
  const layers = [3, 4, 3, 2];
  const node = (l: number, i: number): V2 => [0.2 + (l * (cell - 0.4)) / 3, h * 0.5 + (i - (layers[l]! - 1) / 2) * (h * 0.22)];
  for (let l = 0; l < 3; l++) for (let i = 0; i < layers[l]!; i++) for (let j = 0; j < layers[l + 1]!; j++) f.line([node(l, i), node(l + 1, j)], '#3a5a96', 0.6, { raw: true });
  layers.forEach((n, l) => { for (let i = 0; i < n; i++) f.disc(...node(l, i), h * 0.045, (l + i) % 3 ? '#66dcd4' : '#9d92ff', { raw: true, cls: [css.ledA, css.ledB, css.ledC][(l * 2 + i) % 3] }); });
  f.line([[cell + 0.15, h * 0.2], [cell * 1.3, h * 0.3], [cell * 1.5, h * 0.26], [cell * 1.7, h * 0.62], [cell * 2 - 0.15, h * 0.82]], '#52dc8f', 2, { raw: true });
  f.line([[cell + 0.15, h * 0.12], [cell * 2 - 0.15, h * 0.12]], '#27406e', 1, { raw: true });
  for (let i = 0; i < 7; i++) f.rect(cell * 2 + 0.16 + i * ((cell - 0.3) / 7), h * 0.12, ((cell - 0.3) / 7) * 0.62, h * (0.18 + ((i * 5) % 7) * 0.085), i === 4 ? '#ffb640' : '#58b0ff', { raw: true });
}

const EARTH = [
  '....####.....####......###########..',
  '..########..####..#...#############.',
  '.##########..##..#####.###########..',
  '..#######.......####.#.#########.#..',
  '...######......###.#####.######.#...',
  '....####.......#####.####.####......',
  '.....###......#########.##..##.#....',
  '......##......########...#..#.#.....',
  '.......###.....#######......#.##....',
  '.......#####....#####........#..#...',
  '........####....####...........####.',
  '........###......###..#.......#####.',
  '........##.......##............###..',
  '........#.......................#...',
];

/** What the last office watches all day: every cabinet, the whole planet, and the bill. Drawn on the walls pen. */
export function operations(p: Pen, x: number, z: number, frame: string) {
  p.box(x - 0.08, 0, z - 0.08, 7.56, 0.07, 1.96, frame);
  const f = p.on('y', x, 0.07, z).rect(0, 0, 1.9, 1.8, '#0e1236', { raw: true }).rect(1.96, 0, 3.5, 1.8, '#0e1236', { raw: true }).rect(5.52, 0, 1.88, 1.8, '#0e1236', { raw: true });
  // One cell per cabinet. The amber ones are why there is always somebody on shift.
  const heat = ['#2f55b8', '#58b0ff', '#8f86f0', '#ffb640'];
  heat.forEach((c, n) => {
    for (let i = 0; i < 9; i++) for (let j = 0; j < 8; j++) {
      const k = (i * 7 + j * 5 + i * j) % 13;
      if ((k < 7 ? 0 : k < 10 ? 1 : k < 12 ? 2 : 3) === n) f.rect(0.14 + i * 0.185, 0.16 + j * 0.19, 0.14, 0.14, c, { raw: true });
    }
  });
  const px = 3.24 / 36;
  f.pixels(2.09, 0.28, px, EARTH, '#3f63c8', { raw: true });
  const sites = [[7, 10], [16, 11], [24, 9.5], [31, 3], [11, 4]] as const;
  const at = ([c, r]: readonly [number, number]): V2 => [2.09 + c * px, 0.28 + r * px];
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [0, 4]] as const) {
    const [[au, av], [bu, bv]] = [at(sites[a]!), at(sites[b]!)];
    f.path(`M${au} ${av}Q${(au + bu) / 2} ${Math.max(av, bv) + 0.32} ${bu} ${bv}`, '#ffb640', { raw: true, w: 1.1 });
  }
  sites.forEach((s, i) => { const [u, v] = at(s); f.rect(u - 0.05, v - 0.05, 0.1, 0.1, '#ffe9b0', { raw: true, cls: [css.ledA, css.ledB, css.ledC][i % 3] }); });
  for (let i = 0; i < 8; i++) f.rect(5.68, 0.2 + i * 0.19, 0.5 + ((i * 5) % 7) * 0.15, 0.1, i === 5 ? '#ffb640' : i % 2 ? '#8f86f0' : '#58b0ff', { raw: true });
}

/** Ladder tray full of coloured cable, hung from the ceiling. Runs along +x. */
export const cableTray = (w: number, cables: readonly string[]): Prop => ({
  size: [w, 0.42, 0.14],
  shadow: false,
  draw(p) {
    p.box(0, 0, 0, w, 0.42, 0.05, '#8fa3b8');
    cables.forEach((c, i) => p.box(0, 0.06 + i * 0.1, 0.05, w, 0.07, 0.06, c));
    p.box(0, 0.39, 0, w, 0.03, 0.13, '#8fa3b8');
  },
});

/** Cabinets shoulder to shoulder. The first `live` of them are powered; the rest wait for the next order. */
export const rackRow = (n: number, live: number, tier: number, seed: number): Prop => {
  const look = RACKS[Math.max(3, tier)]!;
  const P = 0.66;
  return {
    size: [n * P, 0.85, 2.22],
    draw(p) {
      racks(p, 0, live, P, 0.85, 2.15, look, seed, 0.23);
      racks(p, live * P, n - live, P, 0.85, 2.15, { body: '#29324f', bay: '#1a2138', unit: '#1f2844', led: '#3a4670', led2: '#3a4670' }, seed, 0.23);
      p.box(0, 0.26, 2.15, n * P, 0.3, 0.07, '#5a6a94');
      p.on('z', 0, 0.26, 2.22).rect(0.05, 0.05, n * P - 0.1, 0.06, '#ffb640').rect(0.05, 0.17, Math.max(0.1, live * P - 0.1), 0.06, look.bar ?? '#58b0ff');
    },
  };
};

/** Control balcony: machines behind glass below, a deck to stand on above. */
export const balcony = (w: number, d: number, h: number, c: { wall: string; deck: string; edge: string; led: string }): Prop => ({
  size: [w, d, h],
  draw(p) {
    p.box(0, 0, 0, w, d, h - 0.2, c.wall);
    const f = p.on('y', 0, d, 0);
    const step = (w - 0.2) / Math.round(w / 1.3);
    for (let u = 0.18; u < w - 0.5; u += step) {
      f.rect(u, 0.14, step - 0.16, h - 0.5, '#0d1034');
      for (let r = 0; r < 5; r++) f.line([[u + 0.1, 0.32 + r * 0.26], [u + step - 0.28, 0.32 + r * 0.26]], (Math.round(u * 7) + r) % 3 ? c.led : '#58b0ff', 1.8, { dash: '2 2.4', raw: true });
      f.path(`M${u + 0.1} .14L${u + 0.55} ${h - 0.36}L${u + 0.75} ${h - 0.36}L${u + 0.3} .14Z`, '#ffffff', { raw: true, op: 0.1 });
    }
    slab(p, 0, 0, h - 0.2, w, d, 0.2, c.deck);
    const top = p.on('z', 0, 0, h);
    for (let v = 0.34; v < d; v += 0.34) top.line([[0, v], [w, v]], mix(c.deck, p.light.shade, 0.3), 0.7);
    p.on('y', 0, d, h - 0.2).rect(0, 0.05, w, 0.06, c.edge);
    p.on('x', w, 0, h - 0.2).rect(0, 0.05, d, 0.06, c.edge);
  },
});

/** Steel handrail along +x, `w` metres long. */
export const rail = (w: number, color: string, h = 0.95): Prop => ({
  size: [w, 0.06, h],
  shadow: false,
  draw(p) {
    const n = Math.max(1, Math.round(w / 1.1));
    for (let i = 0; i <= n; i++) p.box((i * (w - 0.06)) / n, 0, 0, 0.06, 0.06, h, color);
    p.box(0, 0, h - 0.06, w, 0.06, 0.06, color).box(0, 0.01, h * 0.5, w, 0.04, 0.04, color);
  },
});

/** Straight flight coming down towards +y, with a handrail on the near side. */
export const stairs = (w: number, d: number, h: number, color: string, edge: string): Prop => ({
  size: [w, d, h],
  draw(p) {
    const n = Math.round(h / 0.2);
    for (let i = 0; i < n; i++) {
      const top = h - ((i + 1) * h) / (n + 1);
      p.box(0, (d / n) * i, 0, w, d / n, top, color);
      p.on('z', 0, (d / n) * i, top).rect(0, d / n - 0.06, w, 0.06, edge);
    }
  },
});

/** Self-driving trolley with this week's order on its back. */
export const agv: Prop = {
  size: [1.9, 1.15, 1.6],
  draw(p) {
    for (const x of [0.2, 1.4]) p.box(x, 0.08, 0, 0.3, 1, 0.12, '#141a2e');
    slab(p, 0, 0, 0.1, 1.9, 1.15, 0.26, '#ffb640');
    hazard(p.on('y', 0, 1.15, 0.1), 0.1, 0.06, 1.3, 0.12);
    p.on('y', 0, 1.15, 0.1).rect(1.56, 0.08, 0.2, 0.1, '#52dc8f', { raw: true, cls: css.ledB });
    p.on('x', 1.9, 0, 0.1).rect(0.25, 0.07, 0.65, 0.1, '#e6fff0', { raw: true });
    const box = (x: number, y: number, z: number, w: number, d: number, h: number, c: string, chip: string) => {
      slab(p, x, y, z, w, d, h, c);
      p.on('y', x, y + d, z).rect(w * 0.14, h * 0.24, h * 0.5, h * 0.5, chip, { raw: true }).rect(w * 0.62, h * 0.3, w * 0.24, 0.05, '#e8ebf5').rect(w * 0.62, h * 0.52, w * 0.16, 0.05, '#e8ebf5');
    };
    box(0.1, 0.1, 0.36, 0.8, 0.9, 0.52, '#3a4a7a', '#9d92ff');
    box(0.98, 0.1, 0.36, 0.8, 0.9, 0.42, '#3a4a7a', '#66dcd4');
    box(0.24, 0.16, 0.88, 0.9, 0.7, 0.44, '#4b5c90', '#ffd35e');
  },
};

/** Air handler: a tall box that is mostly fan. */
export const cooler = (body: string): Prop => ({
  size: [1.5, 0.9, 2.3],
  draw(p) {
    slab(p, 0, 0, 0, 1.5, 0.9, 2.3, body);
    const f = p.on('y', 0, 0.9, 0);
    for (const v of [0.62, 1.62]) f.disc(0.75, v, 0.44, '#141c36').disc(0.75, v, 0.4, '#24325c').line([[0.45, v - 0.2], [1.05, v + 0.2]], '#6f86c0', 2.2).line([[0.55, v + 0.27], [0.95, v - 0.27]], '#6f86c0', 2.2).disc(0.75, v, 0.1, '#8fa3d4');
  },
});
