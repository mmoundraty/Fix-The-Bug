// Tier 1. Morning, a garden, and a door that closes.
import { decorate, equip } from '../equip';
import { clock, curtain, door, picture, trophyShelf } from '../furniture';
import { corkboard, delivery, whiteboard } from '../menu';
import { facade, hedge, house, land, strip, tree } from '../outside';
import { seat, type SeatLook } from '../seats';
import { boards, opening, shell } from '../shell';
import { station } from '../station';
import type { RoomPlan } from './plan';

const WALL = '#c9d6b8';
const TRIM = '#f4f3e6';
const WOOD = { top: '#e9bd84', body: '#e6e6d6', front: '#f7f6ea', knob: '#a9764f' };
const SEAT: SeatLook = { top: '#e3b680', leg: '#a9764f', base: 'trestle', case: '#4a5678', accent: '#d9604a' };
const [w, d, h] = [8.4, 6, 2.7];
const G = -0.5;

export const home: RoomPlan = {
  light: { shade: '#26345e', z: 0, y: 0.13, x: 0.34, shadow: 0.26 },
  line: '#2a2f4a',
  view: [-300, -150, 688, 430],
  phone: [-218, -150, 486, 430],
  agent: 0.62,
  build({ s, eq, has, agents }) {
    Object.assign(s.pins, { contracts: [0, 1.75, 2.15], shop: [7.4, 5.15, 1], team: [0, 5.2, 2.05], career: [6.4, 0.3, 1.75] });
    const g = s.ground;
    land(g, G, '#17303a');
    strip(g, -40, -8.4, 90, 3.6, G, '#1c2b42');
    for (let x = -14; x < 24; x += 2.2) strip(g, x, -6.7, 1.1, 0.12, G, '#3a4c6c');
    strip(g, -40, -4.8, 90, 0.8, G, '#2a3d55');
    strip(g, 7.2, -4, 1.1, 4, G, '#2a3d55');
    house(g, -15.5, -5, G, 6, 4.6, 2.6, { wall: '#22384e', roof: '#2c4560' });
    for (const [x, y, k] of [[-5, -0.6, 1.15], [-3.4, 3, 0.85], [-1.8, 7.4, 1.2], [11.6, -1.6, 0.9], [12.8, 3.4, 1.15], [2.2, 9.8, 0.9], [11.6, 10.6, 1.05]] as const) tree(g, x, y, G, k, '#2f6350', '#17303a');
    hedge(g, -40, -3.8, G, 46.6, 0.5, 0.6, '#285548');
    hedge(g, 9, -3.8, G, 40, 0.5, 0.6, '#285548');
    facade(g, w, d, -0.26, G, '#5d6b86', {});

    shell(s, { w, d, h, floor: '#dcae78', left: WALL, right: WALL, cap: '#eef0dd', skirting: TRIM, edge: '#b98552', base: '#8a93a8' });
    boards(s.floor, w, d, '#c4945f', '#e4b984');
    const sun = s.floor.on('z', 0, 0, 0);
    for (let i = 0; i < 3; i++) sun.path(`M1.4 ${2.95 + i * 0.66}L1.4 ${3.53 + i * 0.66}L3.3 ${3.98 + i * 0.66}L3.3 ${3.4 + i * 0.66}Z`, '#fbe0ab');

    s.walls.at(0, 0, 0, (p) => {
      opening(p, 2.55, 0.95, 1.9, 1.3, {
        sky: '#bfe3f2',
        frame: TRIM,
        reveal: '#e4e8d8',
        bars: [3, 2],
        outside: (f) => {
          f.path('M.2 .98C.2 .86 .7 .86 .78 .96C.92 1.02 .8 1.12 .66 1.08C.56 1.2 .34 1.18 .32 1.06C.24 1.08 .2 1.04 .2 .98Z', '#f2fbff', { raw: true });
          f.path('M0 0L1.9 0L1.9 .5C1.7 .7 1.5 .62 1.4 .46C1.2 .74 .9 .66 .8 .42C.6 .6 .3 .6 0 .36Z', '#5f9a74', { raw: true }).path('M0 0L1.9 0L1.9 .22C1.4 .4 1 .16 .6 .26C.3 .34 .1 .2 0 .18Z', '#7fb884', { raw: true });
        },
      });
      const f = p.on('y', 0, 0.03, 0);
      f.line([[2.2, 2.42], [4.8, 2.42]], '#a9764f', 2);
      curtain(f, 2.22, 0.8, 0.32, 1.6, '#e88a6a', p.light.shade);
      curtain(f, 4.46, 0.8, 0.32, 1.6, '#e88a6a', p.light.shade);
    }, true);
    const f = s.walls.on('y', 0, 0, 0);
    door(s.walls, 7.25, '#f7f6ea', TRIM);
    if (!has('decor_neon')) {
      picture(f, 4.15, 1.35, 0.6, 0.78, '#a9764f', '#f7f4ea').path('M4.25 1.45L4.45 1.8L4.55 1.62L4.65 1.45Z', '#4f7f8f').disc(4.56, 1.95, 0.06, '#ffb640');
      clock(f, 5.15, 1.95, 0.2, '#a9764f');
    }

    s.put(corkboard(1.35, 0.85, '#a9764f', 5), 0, 0.85, { z: 1.2, flip: true, spot: 'contracts' });
    s.put(whiteboard(1.05, 0.7), 0, 4.88, { z: 1.32, flip: true, spot: 'team' });
    station(s, 1.55, 0.06, eq, { w: 2.1, desk: WOOD, chair: '#d9604a', lamp: '#4f7f8f', wall: 2.3 });
    equip(s, eq, { server: [0.12, 0.08], racks: 2, tower: [3.74, 0.1], gpu: [4.75, 0.08], coffee: [0.08, 2.7, true], scanner: [6.75, 1.5] });
    s.put(trophyShelf(1.05, 1.2, { body: '#b07a4e', back: '#7a5140' }, [1.2, 1.7], 3), 5.88, 0.05, { spot: 'career' });
    s.put(delivery, 6.95, 4.75, { spot: 'shop' });
    s.floor.on('z', 7.2, 0.15, 0).rect(0, 0, 1, 0.6, '#5a6b8c').rect(0.07, 0.07, 0.86, 0.46, '#7283a6');
    seat(s, 0, 4.25, 2.05, SEAT, agents > 0);
    seat(s, 1, 2.1, 2.9, SEAT, agents > 1);
    seat(s, 2, 4.4, 4.1, SEAT, agents > 2);
    decorate(s, has, { plant: [0.25, 5.4], rug: [2.6, 3.2, 3.2, 2.1], arcade: [7.6, 3.1], aquarium: [1.2, 5.45], neon: [3.95, 2.1, 0.26, '#cfdcc0'], cat: [1.5, 3.6] });
  },
};
