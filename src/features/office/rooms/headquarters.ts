// Tier 4. Marble, brass and a wall with your name on it.
import { decorate, equip } from '../equip';
import { slab } from '../furniture';
import { boutique, column, counter, curtainWall, glassPane, hallOfFame, logoWall, planter, pool } from '../landmarks';
import { corkboard, whiteboard } from '../menu';
import { block, facade, land, strip } from '../outside';
import { seat, type SeatLook } from '../seats';
import { shell, tiles } from '../shell';
import { station } from '../station';
import type { RoomPlan } from './plan';

const WALL = '#2f3f72';
const BRASS = '#e0b25a';
const STONE = '#3f4f80';
const EXEC = { top: '#8a5638', body: '#5a3828', front: '#704632', knob: BRASS };
const SEAT: SeatLook = { top: '#a86c46', leg: '#c79a4a', base: 'frame', case: '#1f294c', accent: BRASS };
const [w, d, h] = [15, 11.4, 4.3];
const STAGE = 0.32;
const G = -13;

export const headquarters: RoomPlan = {
  light: { shade: '#0c1232', z: 0, y: 0.18, x: 0.42, shadow: 0.42 },
  line: '#0a0f26',
  view: [-512, -232, 1136, 710],
  phone: [-232, -232, 640, 710],
  agent: 0.64,
  build({ s, eq, has, agents }) {
    Object.assign(s.pins, { contracts: [0, 1.6, 3.1], shop: [14.2, 8.2, 2.5], team: [2.1, 5.1, 1.95], career: [13.5, 4.05, 2.25] });
    const g = s.ground;
    land(g, G, '#0c1226');
    strip(g, -60, -18, 120, 7, G, '#131b36');
    strip(g, 23, -60, 7, 120, G, '#131b36');
    const tower = { wall: '#18224a', glass: '#10183a', lit: '#e0a95a' };
    block(g, -19, -8, G, 7.5, 8, 11.6, tower, 2);
    block(g, -11, 9, G, 6, 8, 9.4, tower, 4);
    block(g, 2, -13, G, 8, 6, 11.4, tower, 6);
    block(g, 26, -8, G, 8, 9, 10, tower, 1);
    block(g, 13, -26, G, 8, 8, 13, tower, 3);
    facade(g, w, d, -0.26, G, '#233066', { band: '#c79a4a', glass: '#141d44', lit: '#b98d50', lights: (f, i, j) => (i * 3 + j * 4 + (f === 'x' ? 3 : 0)) % 5 === 1, pane: [1.3, 2], gap: [1.5, 3] });

    shell(s, { w, d, h, floor: '#2f3d6c', left: WALL, right: WALL, cap: BRASS, skirting: '#4a5c94', edge: BRASS, base: '#1c264e' });
    tiles(s.floor, w, d, 1.25, null, '#354577');
    const f = s.floor.on('z', 0, 0, 0);
    // Brass inlay, and a runner from the street door to the front desk.
    f.line([[0.4, 3.75], [w - 0.4, 3.75]], BRASS, 1).line([[0.4, d - 0.4], [w - 0.4, d - 0.4], [w - 0.4, 0.4]], BRASS, 1);
    f.rect(10.2, 2.4, 1.7, d - 2.4, '#8f3b48').rect(10.3, 2.4, 0.06, d - 2.4, BRASS).rect(11.74, 2.4, 0.06, d - 2.4, BRASS);
    for (let i = 0; i < 6; i++) f.path(`M1 ${4.2 + i * 1.15}L1 ${5.1 + i * 1.15}L2.7 ${5.5 + i * 1.15}L2.7 ${4.6 + i * 1.15}Z`, '#8ea6ea', { op: 0.13 });
    pool(s.floor, 11.7, 1.9, 2.4, '#ffc774', 0.13);
    pool(s.floor, 5.2, 1.6, 2.3, '#ffc774', 0.1);

    s.walls.at(0, 0, 0, (p) => curtainWall(p, 3.4, 0, 8, h, { sky: '#1c2a62', glow: '#39407e', far: '#16204a', near: '#0f1736', lit: '#ffcf7a', frame: BRASS, panes: [6, 3], seed: 3 }), true);
    const right = s.walls.on('y', 0, 0, 0);
    for (let u = 0.9; u < w; u += 1.8) if (u < 8 || u > 13) right.rect(u, 0.5, 1.2, h - 1, '#36477f');

    // The corner office: one step up, glass on two sides.
    s.put(
      {
        size: [5.5, 3.3, STAGE],
        draw(p) {
          slab(p, 0, 0, 0, 5.5, 3.3, STAGE, '#6e4632');
          p.on('y', 0, 3.3, 0).rect(0, STAGE - 0.07, 5.5, 0.07, BRASS);
          p.on('x', 5.5, 0, 0).rect(0, STAGE - 0.07, 3.3, 0.07, BRASS);
          for (let v = 0.4; v < 3.3; v += 0.4) p.on('z', 0, 0, STAGE).line([[0, v], [5.5, v]], '#5d3a2a', 0.6);
        },
      },
      3.45,
      0,
    );
    s.put(glassPane(2.1, 1.5, BRASS), 6.8, 3.18, { z: STAGE });
    s.put(glassPane(1.9, 1.5, BRASS), 8.85, 1.3, { z: STAGE, flip: true });

    s.put(corkboard(1.9, 1.2, BRASS, 6), 0, 0.65, { z: 1.75, flip: true, spot: 'contracts' });
    station(s, 3.6, 0.06, eq, { w: 2.9, desk: EXEC, chair: '#8f3b48', lamp: BRASS, wall: 2.85 }, STAGE);
    equip(s, eq, { server: [0.12, 0.08], racks: 5, tower: [6.6, 0.1], gpu: [7.65, 0.1], coffee: [0.1, 5.7, true], scanner: [13.75, 6.4], z: STAGE });
    for (const x of [8.98, 13.98]) s.put(column(h, STONE, BRASS), x, 0);
    s.put(logoWall(4.3, 3.5, { panel: '#6e4632', slat: '#5a3828', metal: BRASS }), 9.62, 0.01);
    s.put(counter(3, { stone: STONE, top: '#eef1f8', metal: BRASS }), 10.1, 1.45);
    s.put(hallOfFame({ stone: '#eef1f8', metal: BRASS }), 12.35, 3.7, { spot: 'career' });
    s.put(boutique({ body: '#6e4632', back: '#3a2a3a', stripe: '#e8a63c', metal: BRASS }), 12.3, 8.1, { spot: 'shop' });
    s.put(whiteboard(1.7, 1, true), 1.27, 4.9, { spot: 'team' });
    s.put(planter(STONE, '#4f9a62'), 0.35, 8.1);
    for (let i = 0; i < 12; i++) seat(s, i, 3 + (i % 4) * 1.75 - Math.floor(i / 4) * 0.15 + (Math.floor(i / 4) % 2) * 0.8, 4.4 + Math.floor(i / 4) * 2.3, SEAT, agents > i);
    decorate(s, has, { plant: [0.5, 10.3], plantSize: 1.3, rug: [3.9, 1.1, 3.6, 1.9, STAGE], arcade: [14.24, 1.1], aquarium: [12.6, 10.6], neon: [6.2, 3.25, 0.34, WALL], cat: [10.6, 1.7, 1.09] });
  },
};
