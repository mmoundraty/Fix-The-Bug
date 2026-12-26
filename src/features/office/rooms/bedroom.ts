// Tier 0. One lamp, one laptop, everyone else asleep.
import { decorate, equip } from '../equip';
import { bed, pizza, trophyShelf } from '../furniture';
import { corkboard, delivery, whiteboard } from '../menu';
import { car, facade, house, land, streetLamp, strip, tree } from '../outside';
import { seat, type SeatLook } from '../seats';
import { boards, opening, shell } from '../shell';
import { station } from '../station';
import type { RoomPlan } from './plan';

const WALL = '#3a4480';
const WOOD = { top: '#d2905a', body: '#9a6242', front: '#b0744c', knob: '#ffd98a' };
const SEAT: SeatLook = { top: '#c79a62', leg: '#b98a55', base: 'box', case: '#d6cbb0', accent: '#c65a3c' };
const [w, d, h] = [6, 5, 2.45];
const G = -2.9;

export const bedroom: RoomPlan = {
  light: { shade: '#0d1130', z: 0.06, y: 0.26, x: 0.5, shadow: 0.42 },
  line: '#0c0f22',
  view: [-262, -138, 556, 348],
  phone: [-182, -138, 396, 348],
  agent: 0.62,
  build({ s, eq, has, agents }) {
    Object.assign(s.pins, { contracts: [0, 1, 2], shop: [4.3, 4.1, 1], team: [0, 4.3, 1.9], career: [5.5, 0.3, 1.4] });
    const g = s.ground;
    land(g, G, '#0f1728');
    strip(g, -40, -7.4, 90, 4, G, '#141b2e');
    strip(g, -40, -3.4, 90, 0.9, G, '#1b253c');
    for (let x = -14; x < 24; x += 2.2) strip(g, x, -5.5, 1.1, 0.12, G, '#2a3350');
    house(g, -14, -6.6, G, 5.4, 4.4, 2.6, { wall: '#1a2240', roof: '#222c50', lit: '#c98f4a' });
    car(g, 0.8, -6.5, G, '#2f3e63');
    streetLamp(g, 4.7, -2.9, G, 3.3, '#ffc774', '#262338');
    strip(g, 4.1, 5, 1, 30, G, '#1b253c');
    for (const [x, y, k] of [[-6.4, 0, 0.9], [-3.6, 3.7, 1.15], [9.4, 3.4, 1], [1.6, 9.8, 0.95], [7.6, 9.4, 1.2]] as const) tree(g, x, y, G, k, '#1f3d4a', '#0f1728');
    facade(g, w, d, -0.26, G, '#2f3862', { glass: '#161d3a', siding: '#262e54', frame: '#4a5690', lit: '#c98f4a', pane: [0.8, 1.05], gap: [2.4, 2.6] });

    shell(s, { w, d, h, floor: '#5e4356', left: WALL, right: WALL, cap: '#7280c2', skirting: '#4a5594', edge: '#8a6a6c', base: '#332c4c' });
    boards(s.floor, w, d, '#4a3549', '#67495f');

    // Moonlight on the floor, lamplight around the desk.
    const floor = s.floor.on('z', 0, 0, 0);
    floor.disc(2, 1.45, 2, '#7c5058', {}, 1.3).disc(1.95, 1.3, 1.4, '#966150', {}, 0.95);
    floor.path('M1.28 2.05L1.28 2.62L2.6 2.95L2.6 2.38ZM1.28 2.74L1.28 3.3L2.6 3.63L2.6 3.07Z', '#7f8fd0', { op: 0.32 });

    const right = s.walls.on('y', 0, 0, 0);
    right.disc(1.55, 1.15, 1.1, '#55488a', {}, 1).disc(1.55, 1.1, 0.7, '#745a8c', {}, 0.64);
    s.walls.at(0, 0, 0, (p) =>
      opening(p, 1.95, 1.05, 1.4, 1.05, {
        sky: '#1a2960',
        frame: '#8a97d6',
        reveal: '#5a66a4',
        outside: (f) => {
          f.disc(0.44, 0.74, 0.16, '#fbf1cf', { raw: true }).disc(0.51, 0.79, 0.14, '#1a2960', { raw: true });
          for (const [u, v] of [[0.9, 0.86], [1.2, 0.62], [0.78, 0.56], [1.3, 0.92], [0.18, 0.5], [0.98, 0.7]] as const) f.rect(u, v, 0.025, 0.02, '#dfe5ff', { raw: true });
          f.path('M0 0L1.4 0L1.4 .3L1.05 .3L.88 .44L.66 .24L.42 .24L.42 .34L.36 .34L.36 .24L0 .24Z', '#101a40', { raw: true });
        },
      }), true);
    // Know your enemy.
    right.rect(3.62, 0.98, 0.62, 0.86, '#e6dcc4').rect(3.66, 1.02, 0.54, 0.78, '#c65a3c').disc(3.93, 1.48, 0.2, '#ffd98a').rect(3.66, 1.02, 0.54, 0.16, '#39305c');
    right.pixels(3.832, 1.36, 0.028, ['#.....#', '.#...#.', '.#####.', '##.#.##', '#######', '.#####.', '#.#.#.#'], '#39305c');

    s.put(corkboard(1.2, 0.8, '#8a5c4c', 4), 0, 0.42, { z: 1.12, flip: true, spot: 'contracts' });
    s.put(whiteboard(0.95, 0.62), 0, 3.85, { z: 1.2, flip: true, spot: 'team' });
    station(s, 1.3, 0.06, eq, { w: 1.95, desk: WOOD, chair: '#4f7f8f', lamp: '#d9604a', wall: 1.95 });
    equip(s, eq, { server: [0.12, 0.1], tower: [3.32, 0.1], gpu: [eq.workstation > 4 ? 4.3 : 3.9, 0.08], coffee: [0.06, 1, true], scanner: [4.7, 1.3] });
    s.put(bed({ wood: '#84584c', sheet: '#d8dcf0', blanket: '#3f7384', fold: '#8fc1c4' }), 0.06, 2.62);
    s.put(trophyShelf(0.85, 0.86, { body: '#84584c', back: '#3d2836' }, [1.5]), 5.08, 0.05, { spot: 'career' });
    s.put(delivery, 3.8, 3.7, { spot: 'shop' });
    if (agents > 0) seat(s, 0, 3.4, 2, SEAT, true);
    if (agents > 1) seat(s, 1, 1.75, 3, SEAT, true);
    else s.put(pizza, 2, 3.2);
    decorate(s, has, { plant: [5.4, 4.4], plantSize: 0.9, rug: [2, 2.7, 2.7, 1.7], arcade: [5.3, 2.4], aquarium: [1.5, 4.45], neon: [3.75, 2.02, 0.24], cat: [0.5, 3.75, 0.52] });
  },
};
