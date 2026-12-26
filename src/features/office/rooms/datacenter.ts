// Tier 6. The building is the computer. The founder gets a balcony and a wooden desk, for morale.
import { decorate, equip } from '../equip';
import { agv, balcony, cooler, hazard, operations, rackRow, rail, stairs } from '../hardware';
import { trophyShelf } from '../furniture';
import { compute } from '../machines';
import { corkboard, whiteboard } from '../menu';
import { block, facade, land, strip } from '../outside';
import { seat, type SeatLook } from '../seats';
import { opening, shell, tiles } from '../shell';
import { station } from '../station';
import type { RoomPlan } from './plan';

const STEEL = '#7482c4';
const PANEL = '#2b3268';
const OAK = { top: '#a9704a', body: '#6e4632', front: '#8a5638', knob: '#ffd35e' };
const SEAT: SeatLook = { top: '#5664ac', leg: '#343e7c', base: 'pod', case: '#151a3c', accent: '#9d92ff' };
const [w, d, h] = [20, 15, 5];
const DECK = 1.9;
const AISLES = [5.95, 3.2, 0.45];
const PER_ROW = 13;
const G = -2.4;

export const datacenter: RoomPlan = {
  light: { shade: '#0b0c2c', z: 0, y: 0.14, x: 0.38, shadow: 0.42 },
  line: '#0a0b22',
  view: [-622, -262, 1408, 880],
  phone: [-190, -262, 720, 880],
  agent: 0.7,
  build({ s, eq, has, agents }) {
    Object.assign(s.pins, { contracts: [0, 1.7, DECK + 2.55], shop: [17.6, 9.9, 1.75], team: [3.6, 5.5, 2.15], career: [9.35, 0.3, DECK + 2.25] });
    const g = s.ground;
    land(g, G, '#0d0c24');
    strip(g, -60, 19.5, 120, 5, G, '#17163a');
    strip(g, 24.5, -60, 5, 120, G, '#17163a');
    for (let x = -30; x < 40; x += 3) strip(g, x, 21.9, 1.5, 0.18, G, '#3a3870');
    const yard = { wall: '#1b1b46', glass: '#121235', lit: '#6d74d8' };
    block(g, -17, -6, G, 9, 11, 4.4, yard, 2);
    block(g, 4, -17, G, 13, 7, 4.8, yard, 4);
    block(g, 31, -4, G, 8, 13, 3.8, yard, 3);
    strip(g, -5.9, 5.6, 2.5, 9.4, G, '#1c1b42');
    for (const y of [6.3, 9.2, 12.1]) g.at(-5.2, y, G, cooler('#30366f').draw, true);
    facade(g, w, d, -0.26, G, '#2c3272', { siding: '#232860' });
    for (const [u, axis] of [[3, 'y'], [7, 'y'], [11, 'y']] as const) g.on(axis, u, d, G).rect(0, 0, 2.6, 1.75, '#161a40').rect(0, 1.75, 2.6, 0.12, '#ffb640');

    shell(s, { w, d, h, floor: '#232a5a', left: PANEL, right: PANEL, cap: STEEL, skirting: '#4a56a0', edge: '#5b68b4', base: '#1b2050' });
    tiles(s.floor, w, d, 1, '#2f3870', null);
    const f = s.floor.on('z', 0, 0, 0);
    // Cold air comes up through the lit tiles. The yellow line belongs to the trolley.
    for (const y of AISLES) for (let x = 11; x < 19.6; x += 2) f.rect(x + 0.05, y + 1.6, 0.9, 0.9, '#3d5fd2', { raw: true }).line([[x + 0.17, y + 1.82], [x + 0.83, y + 1.82]], '#a9c4ff', 1.6, { dash: '1.2 2', raw: true }).line([[x + 0.17, y + 2.05], [x + 0.83, y + 2.05]], '#a9c4ff', 1.6, { dash: '1.2 2', raw: true }).line([[x + 0.17, y + 2.28], [x + 0.83, y + 2.28]], '#a9c4ff', 1.6, { dash: '1.2 2', raw: true });
    f.line([[17.6, d], [17.6, 7.9], [9.8, 7.9], [9.8, 5.7]], '#ffb640', 1.6, { dash: '7 4' });
    hazard(f, 15.9, 14.62, 3.4, 0.26);

    // Next door is more of the same, which is the point.
    s.walls.at(0, 0, 0, (p) => opening(p, 4.1, 1.25, 10, 2.35, {
      sky: '#0d1034',
      frame: STEEL,
      reveal: '#3a4482',
      bars: [5, 1],
      bar: 0.08,
      outside: (v) => {
        for (const [n, top, unit, led] of [[17, 1.75, '#191f52', '#4a5cc0'], [11, 1.4, '#262e6e', '#8f86f0']] as const) {
          const step = 10 / n;
          for (let i = 0; i < n; i++) v.rect(i * step + 0.04, 0, step - 0.08, top, unit, { raw: true });
          for (let r = 0; r < 5; r++) for (let i = 0; i < n; i++) if ((i * 3 + r) % 4) v.line([[i * step + 0.14, 0.2 + r * (top / 5.4)], [(i + 1) * step - 0.16, 0.2 + r * (top / 5.4)]], (i + r) % 3 ? led : '#58b0ff', 1.3, { dash: '1.6 1.8', raw: true });
        }
      },
    }), true);
    for (const [z, c] of [[4.28, '#4f86e8'], [4.58, '#e88a4a']] as const) s.walls.box(0, 0, z, 0.22, d, 0.2, c).box(0, 0, z, w, 0.22, 0.2, c);

    operations(s.walls, 11.4, 2.3, '#151a3c');

    s.put(balcony(10.6, 3.1, DECK, { wall: '#343c7a', deck: '#6e4632', edge: '#ffb640', led: '#9d92ff' }), 0, 0);
    s.put(rail(8.9, STEEL), 0, 3.02, { z: DECK });
    s.put(rail(3, STEEL), 10.52, 0, { z: DECK, flip: true });
    s.put(stairs(1.4, 2.4, DECK, '#4a5598', '#ffb640'), 9, 3.1);

    s.put(corkboard(2, 1.2, STEEL, 6), 0, 0.7, { z: DECK + 1.2, flip: true, spot: 'contracts' });
    if (eq.server < 2) s.put(compute(eq.server, 1), 1.6, 0.1, { z: DECK });
    station(s, 2.7, 0.06, eq, { w: 2.9, desk: OAK, chair: '#c65a3c', lamp: '#ffd35e', wall: 2.85 }, DECK);
    equip(s, eq, { tower: [5.75, 0.1], gpu: [6.75, 0.08], coffee: [0.1, 6.4, true], scanner: [18, 12.4], z: DECK });
    s.put(trophyShelf(1.5, 1.6, { body: OAK.body, back: '#1b2050' }, [1.6, 2.1, 1.5], 3), 8.6, 0.05, { z: DECK, spot: 'career' });

    // Cabinets come alive front row first, as fast as the server budget allows.
    const live = Math.round((AISLES.length * PER_ROW * Math.max(0, eq.server - 1)) / 6);
    AISLES.forEach((y, i) => s.put(rackRow(PER_ROW, Math.max(0, Math.min(PER_ROW, live - i * PER_ROW)), eq.server, i * 2), 11.1, y));

    s.put(whiteboard(2, 1.15, true), 2.6, 5.3, { spot: 'team' });
    s.put(agv, 16.65, 9.4, { spot: 'shop' });
    for (let i = 0; i < 24; i++) {
      const row = Math.floor(i / 8);
      seat(s, i, [1.9, 2.29, 1.76][row]! + (i % 8) * 1.82, 8.5 + row * 2.2, SEAT, agents > i);
    }
    decorate(s, has, { plant: [0.35, 0.9, DECK], plantSize: 1.2, rug: [2.6, 1, 4, 1.8, DECK], arcade: [0.1, 4, true], aquarium: [6.2, 4.4], neon: [5.75, 3.95, 0.28, PANEL], cat: [12.6, 6.1, 2.3] });
  },
};
