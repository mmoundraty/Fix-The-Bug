// Tier 2. Old warehouse, dusk outside, bulbs on a string.
import { decorate, equip } from '../equip';
import { trophyShelf } from '../furniture';
import { bricks, coffeeTable, duct, pallet, pool, rollerDoor, sofa, stringLights } from '../landmarks';
import { corkboard, whiteboard } from '../menu';
import { block, facade, land, streetLamp, strip } from '../outside';
import { seat, type SeatLook } from '../seats';
import { boards, opening, shell } from '../shell';
import { station } from '../station';
import type { RoomPlan } from './plan';

const BRICK = '#b05a42';
const STEEL = '#3a3446';
const WOOD = { top: '#c98d5c', body: '#40394c', front: '#544a60', knob: '#c98d5c' };
const SEAT: SeatLook = { top: '#b87d50', leg: '#4a4258', base: 'frame', case: '#2f2a3c', accent: '#ffb640' };
const [w, d, h] = [11, 7.6, 3.3];
const G = -4.4;
const POOLS = [[4.4, 3.4], [7.6, 5.7]] as const;

export const studio: RoomPlan = {
  light: { shade: '#1a1130', z: 0.04, y: 0.2, x: 0.44, shadow: 0.42 },
  line: '#140d1e',
  view: [-352, -178, 816, 510],
  phone: [-262, -178, 560, 510],
  agent: 0.62,
  build({ s, eq, has, agents }) {
    Object.assign(s.pins, { contracts: [0, 1.65, 2.4], shop: [9.6, 1.6, 1.45], team: [3.05, 6.6, 1.7], career: [7.6, 0.3, 2.05] });
    const g = s.ground;
    land(g, G, '#141226');
    strip(g, -40, -9, 90, 5, G, '#1b1830');
    strip(g, -40, -4, 90, 1, G, '#262142');
    for (let x = -14; x < 30; x += 2.4) strip(g, x, -6.6, 1.2, 0.14, G, '#3a3258');
    strip(g, 14, -40, 5, 90, G, '#1b1830');
    const flats = { wall: '#241d3c', glass: '#1a1530', lit: '#c98048' };
    block(g, -9, -3, G, 5.4, 6, 5.5, flats, 2);
    block(g, -7, 5, G, 4, 6, 3.2, flats, 5);
    block(g, 3, -16, G, 7, 5, 4.5, flats, 3);
    streetLamp(g, 12.4, -3.4, G, 3.4, '#ffc774', '#2f2536');
    streetLamp(g, 12.8, 5.4, G, 3.4, '#ffc774', '#2f2536');
    facade(g, w, d, -0.26, G, '#6a3a38', { band: '#83504a', glass: '#1d1730', frame: '#2c2238', lit: '#e09a50', lights: (f, i) => (f === 'y' ? i === 3 : i === 1), pane: [1.1, 2], gap: [2, 4] });

    shell(s, { w, d, h, floor: '#76503e', left: BRICK, right: BRICK, cap: '#d8b9a4', skirting: '#4a3038', edge: '#94694c', base: '#4a3038' });
    boards(s.floor, w, d, '#5e3e34', '#815a45', 0.36);
    const lit = s.floor.on('z', 0, 0, 0);
    for (const y of [2.5, 4.7]) for (let i = 0; i < 3; i++) lit.path(`M0.9 ${y + i * 0.5}L0.9 ${y + 0.4 + i * 0.5}L2.7 ${y + 0.85 + i * 0.5}L2.7 ${y + 0.45 + i * 0.5}Z`, '#e8874e', { op: 0.34 });
    for (const [x, y] of POOLS) pool(s.floor, x, y, 2, '#ffb45c', 0.13);

    bricks(s.walls.on('x', 0, 0, 0), d, h, '#c06a4e', '#93473a');
    bricks(s.walls.on('y', 0, 0, 0), w, h, '#c47052', '#97493a');
    s.walls.at(0, 0, 0, (p) => {
      for (const u of [2.9, 5.1]) {
        opening(p, u, 0.95, 1.7, 1.9, {
          sky: '#7a4d8c',
          frame: STEEL,
          reveal: '#8a4a3c',
          bars: [4, 5],
          bar: 0.04,
          outside: (f) => {
            f.rect(0, 0, 1.7, 1.25, '#c25f74', { raw: true }).rect(0, 0, 1.7, 0.8, '#f0985a', { raw: true });
            f.path(u < 3 ? 'M0 0L1.7 0L1.7 .5L1.3 .5L1.3 .8L.95 .8L.95 .4L.6 .4L.6 .62L.3 .62L.3 .3L0 .3Z' : 'M0 0L1.7 0L1.7 .3L1.4 .3L1.4 .7L1.1 .95L.8 .7L.8 .36L.4 .36L.4 .55L0 .55Z', '#4a2f58', { raw: true });
          },
        });
      }
    }, true);
    rollerDoor(s.walls, 8.55, 2, 2.35, 1.15, '#5f7a8c');
    duct(s.walls, 0, 2.78, w, '#8d8a9c');

    s.put(corkboard(1.55, 0.95, '#5a4038', 6), 0, 0.9, { z: 1.35, flip: true, spot: 'contracts' });
    station(s, 2.25, 0.06, eq, { w: 2.4, desk: WOOD, chair: '#c98d5c', lamp: '#ffb640', wall: 2.6 });
    equip(s, eq, { server: [0.12, 0.08], racks: 3, tower: [4.75, 0.1], gpu: [5.75, 0.08], coffee: [0.08, 5.45, true], scanner: [7.9, 2.6] });
    s.put(trophyShelf(1.25, 1.45, { body: '#4a4258', back: '#2c2638' }, [1.4, 1.9, 1.2], 3), 6.95, 0.05, { spot: 'career' });
    s.put(pallet, 8.8, 1.1, { spot: 'shop' });
    s.put(sofa(2.1, '#a85a3c'), 0.12, 3.1, { flip: true });
    s.put(coffeeTable('#c98d5c', STEEL), 1.45, 3.65, { flip: true });
    s.put(whiteboard(1.35, 0.85, true), 2.4, 6.4, { spot: 'team' });
    [[3.3, 2.5], [5.4, 2.5], [4.3, 4.9], [6.4, 4.9], [8.5, 4.9]].forEach(([x, y], i) => seat(s, i, x!, y!, SEAT, agents > i));
    decorate(s, has, { plant: [0.35, 2.48], plantSize: 1.15, rug: [4, 4.65, 4.4, 2.4], arcade: [10.22, 3.3], aquarium: [4.7, 7.1], neon: [4.85, 2.2, 0.28], cat: [0.42, 4, 0.45] });

    stringLights(s.air, [0, 7.4, 3.2], [6.2, 0, 3.2], 11, 0.55);
    stringLights(s.air, [6.2, 0, 3.2], [11, 0.2, 3.2], 6, 0.4);
  },
};
