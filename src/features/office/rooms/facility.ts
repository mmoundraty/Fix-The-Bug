// Tier 5. White rooms, teal lines, and one bug that will not be fixed until they have finished studying it.
import { decorate, equip } from '../equip';
import { armBench, cableTray, containment, gates, hazard, statusWall, vending } from '../hardware';
import { trophyShelf } from '../furniture';
import { corkboard, whiteboard } from '../menu';
import { block, facade, hedge, land, strip, tree } from '../outside';
import { seat, type SeatLook } from '../seats';
import { opening, shell, tiles } from '../shell';
import { station } from '../station';
import type { RoomPlan } from './plan';

const TEAL = '#2fb5ae';
const WHITE = '#f3f8fa';
const LAB = { top: '#ffffff', body: '#dbe7ec', front: '#f3f8fa', knob: TEAL };
const SEAT: SeatLook = { top: '#ffffff', leg: '#d5e3e9', base: 'pod', case: '#31506b', accent: TEAL };
const [w, d, h] = [17, 12.8, 3.9];
const G = -1.1;

export const facility: RoomPlan = {
  light: { shade: '#1c4866', z: 0, y: 0.1, x: 0.29, shadow: 0.2 },
  line: '#1b3f58',
  view: [-566, -222, 1264, 790],
  phone: [-176, -222, 690, 790],
  agent: 0.66,
  build({ s, eq, has, agents }) {
    Object.assign(s.pins, { contracts: [0, 1.6, 3], shop: [15.3, 12.1, 2.3], team: [2.6, 4.9, 2], career: [14.1, 0.3, 2.25] });
    const g = s.ground;
    land(g, G, '#0f2b35');
    strip(g, -60, -7, 120, 4, G, '#173843');
    for (let x = -30; x < 50; x += 2.6) strip(g, x, -5.1, 1.3, 0.16, G, '#3d6a72');
    strip(g, 19.4, -60, 4, 120, G, '#173843');
    strip(g, 12.2, 12.8, 3.6, 60, G, '#1f4550');
    const annex = { wall: '#1d4450', glass: '#143641', lit: '#8fe0da' };
    block(g, -14, -4, G, 7, 9, 3.4, annex, 2);
    block(g, -9, 8, G, 5, 8, 2.6, annex, 4);
    block(g, 6, -17, G, 10, 6, 3.6, annex, 1);
    block(g, 25, -6, G, 7, 12, 3.2, annex, 3);
    hedge(g, -4.5, -2.4, G, 23.6, 0.7, 0.7, '#1d5a52');
    for (const [x, y, k] of [[-3, 1.6, 1.1], [-3.4, 6, 1.3], [-2.6, 11.4, 1], [4, 16.4, 1.2], [9.6, 17.6, 1], [18.6, 16.6, 1.2]] as const) tree(g, x, y, G, k, '#2a7a68', '#0f2b35');
    facade(g, w, d, -0.26, G, '#c4d7de', {});

    shell(s, { w, d, h, floor: '#dde9ed', left: WHITE, right: WHITE, cap: TEAL, skirting: TEAL, edge: TEAL, base: '#a9c3cd' });
    tiles(s.floor, w, d, 1, '#c8dae0', null);
    const f = s.floor.on('z', 0, 0, 0);
    // Painted route from the gates to the tube, and cable runs that ignore it.
    f.rect(14.6, 8.62, 2.4, 0.12, TEAL).rect(14.6, 11.55, 2.4, 0.12, TEAL);
    f.disc(14.2, 5.6, 2.2, '#c3d9df').disc(14.2, 5.6, 1.9, '#dde9ed').disc(14.65, 5.35, 1.6, '#1c4866', { op: 0.2 });
    ([['#9d92ff', 0], ['#ffb640', 0.13], [TEAL, 0.26]] as const).forEach(([c, o]) => {
      f.line([[1 + o, 1], [1 + o, 5.3 + o], [12.6, 5.3 + o]], c, 1.6);
      f.line([[8.6 + o, 5.3 + o], [8.6 + o, 4]], c, 1.6);
    });

    const right = s.walls.on('y', 0, 0, 0);
    const left = s.walls.on('x', 0, 0, 0);
    for (let u = 1.7; u < w; u += 1.7) right.line([[u, 0.11], [u, h]], '#d3e2e8', 0.8);
    for (let u = 1.6; u < d; u += 1.6) left.line([[u, 0.11], [u, h]], '#d3e2e8', 0.8);
    right.rect(0, 3.3, w, 0.12, TEAL);
    left.rect(0, 3.3, d, 0.12, TEAL);
    s.walls.at(0, 0, 0, (p) =>
      opening(p, 3.6, 1.1, 7.6, 1.75, {
        sky: '#8fd6de',
        frame: '#ffffff',
        reveal: '#cfe0e6',
        bars: [6, 1],
        bar: 0.07,
        outside: (v) => {
          v.path('M0 0L7.6 0L7.6 .62C7 .9 6.6 .5 6 .7C5.4 1.05 4.9 .6 4.3 .74C3.7 .98 3.1 .5 2.5 .72C1.8 1.02 1.2 .56 .7 .7C.4 .8 .2 .7 0 .62Z', '#4fa08f', { raw: true });
          v.rect(1.6, 0.4, 1.4, 0.9, '#e6f3f5', { raw: true }).rect(4.6, 0.3, 1.1, 1.15, '#d5e8ec', { raw: true }).rect(4.75, 0.9, 0.8, 0.14, TEAL, { raw: true }).rect(1.75, 0.85, 1.1, 0.14, TEAL, { raw: true });
          v.path('M0 0L7.6 0L7.6 .3C6 .5 5 .2 3.6 .36C2.4 .5 1.2 .24 0 .34Z', '#3b8576', { raw: true });
        },
      }), true);
    statusWall(s.walls, 8.7, 1.25, 4.2, 1.75, '#31506b');

    s.put(corkboard(1.8, 1.1, '#31506b', 6), 0, 0.7, { z: 1.75, flip: true, spot: 'contracts' });
    station(s, 3.65, 0.06, eq, { w: 2.8, desk: LAB, chair: TEAL, lamp: '#31506b', wall: 2.85 });
    equip(s, eq, { server: [0.12, 0.08], racks: 5, tower: [6.55, 0.1], gpu: [7.55, 0.08], coffee: [0.1, 7.2, true], scanner: [15.75, 4.2] });
    s.put(cableTray(8.2, ['#9d92ff', '#ffb640', '#66dcd4']), 0.2, 0.1, { z: 3.5 });
    s.put(containment, 12.7, 4.1);
    s.put(trophyShelf(1.6, 1.7, { body: '#ffffff', back: '#31506b' }, [1.6, 2.1, 1.5], 3), 13.3, 0.05, { spot: 'career' });
    s.put(vending({ body: WHITE, trim: TEAL }), 14.4, 11.7, { spot: 'shop' });
    s.put(whiteboard(1.8, 1.05, true), 1.7, 4.7, { spot: 'team' });
    s.put(armBench, 7.7, 3.2);
    s.put(gates([true, false, true]), 15.7, 8.7, { flip: true });
    s.floor.at(16.72, 8.74, 0, (p) => hazard(p.on('z', 0, 0, 0), 0, 0, 2.8, 0.22), true);
    const rows = [[6, 1.9, 5.9], [5, 2.55, 8.25], [5, 3.2, 10.6]] as const;
    let i = 0;
    for (const [n, x, y] of rows) for (let k = 0; k < n; k++, i++) seat(s, i, x + k * 1.82, y, SEAT, agents > i);
    decorate(s, has, { plant: [15.4, 0.3], plantSize: 1.3, rug: [3.2, 1.15, 3.8, 1.75], arcade: [0.1, 10.6, true], aquarium: [0.12, 3.4, true], neon: [6.5, 2.44, 0.32, WHITE], cat: [16.1, 7.2] });
  },
};
