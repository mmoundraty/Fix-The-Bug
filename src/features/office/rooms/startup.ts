// Tier 3. Midday on the ninth floor. There is a ping-pong table.
import { decorate, equip } from '../equip';
import { slab, trophyShelf } from '../furniture';
import { beanbag, curtainWall, lockers, mural, pingPong } from '../landmarks';
import { corkboard, whiteboard } from '../menu';
import { block, facade, land, strip } from '../outside';
import { seat, type SeatLook } from '../seats';
import { shell, tiles } from '../shell';
import { station } from '../station';
import type { RoomPlan } from './plan';

const WHITE = '#eef1f8';
const WOOD = { top: '#f4f6fb', body: '#dfe4f0', front: '#f4f6fb', knob: '#ff7f6e' };
const SEATS: SeatLook[] = ['#ff8a70', '#2fa596'].map((leg) => ({ top: '#ffffff', leg, base: 'frame', case: '#39456b', accent: leg }));
const [w, d, h] = [12.6, 9.4, 3.3];
const G = -9;

export const startup: RoomPlan = {
  light: { shade: '#2a3468', z: 0, y: 0.12, x: 0.3, shadow: 0.2 },
  line: '#2a3158',
  view: [-430, -192, 960, 600],
  phone: [-262, -192, 580, 600],
  agent: 0.62,
  build({ s, eq, has, agents }) {
    Object.assign(s.pins, { contracts: [0, 1.3, 2.5], shop: [11.6, 6.9, 2.05], team: [2.9, 4.8, 1.75], career: [8.45, 0.3, 2.1] });
    const g = s.ground;
    land(g, G, '#182644');
    strip(g, -60, -14, 120, 6, G, '#22345a');
    strip(g, 19, -60, 6, 120, G, '#22345a');
    const tower = { wall: '#2c4170', glass: '#21335c', lit: '#8fb8e8' };
    block(g, -17, -6, G, 7, 7, 8.4, tower, 2);
    block(g, -10, 7, G, 6, 7, 6.4, tower, 4);
    block(g, 3, -24, G, 9, 7, 7.6, tower, 1);
    block(g, 1.5, -13, G, 7, 6, 8, tower, 6);
    block(g, 15, -22, G, 7, 7, 9.6, tower, 5);
    block(g, 27, -9, G, 7, 9, 8, tower, 3);
    facade(g, w, d, -0.26, G, '#5a73a8', { band: '#7f98cb', glass: '#2b4070', lit: '#9cc6f2', lights: (f, i, j) => (i * 3 + j * 5 + (f === 'x' ? 2 : 0)) % 6 === 0, pane: [1.35, 1.7], gap: [1.55, 2.5] });

    shell(s, { w, d, h, floor: '#c9d0e2', left: WHITE, right: WHITE, cap: '#ffffff', skirting: '#aab6d2', edge: '#8a97bb', base: '#6d7fae' });
    tiles(s.floor, w, d, 1.05, '#b7c0d7', null);
    const f = s.floor.on('z', 0, 0, 0);
    // Work zone, play zone, and sun through nine panes.
    f.round(2.7, 2.55, 9.4, 4.75, 0.3, '#93a6d4').round(2.82, 2.67, 9.16, 4.51, 0.22, '#a3b4de');
    f.disc(1.5, 5.6, 1.35, '#ffd070');
    for (let i = 0; i < 5; i++) f.path(`M.9 ${3.3 + i * 1.2}L.9 ${4.3 + i * 1.2}L2.5 ${4.7 + i * 1.2}L2.5 ${3.7 + i * 1.2}Z`, '#ffffff', { op: 0.34 });

    const right = s.walls.on('y', 0, 0, 0);
    mural(right, 7.45, 5.15, h, ['#ffd070', '#ff8a70', '#fff3da', '#3fae9f']);
    s.walls.at(0, 0, 0, (p) => curtainWall(p, 2.55, 0, 6.85, 3.3, { sky: '#a9d8f5', glow: '#cdeafb', far: '#86b4de', near: '#5a8cc4', lit: '#d8f0ff', frame: '#4a5a8a', panes: [6, 3] }), true);

    s.put(corkboard(1.6, 1, '#4a5a8a', 6), 0, 0.5, { z: 1.35, flip: true, spot: 'contracts' });
    station(s, 2.95, 0.06, eq, { w: 2.5, desk: WOOD, chair: '#2fa596', lamp: '#ff7f6e', wall: 2.7 });
    equip(s, eq, { server: [0.12, 0.08], racks: 4, tower: [5.55, 0.1], gpu: [6.55, 0.08], coffee: [9.6, 0.06], scanner: [5.1, 8.5] });
    s.put(trophyShelf(1.4, 1.5, { body: '#f4f6fb', back: '#4a5a8a' }, [1.5, 2, 1.3], 3), 7.75, 0.05, { spot: 'career' });
    s.put(lockers('#e89a2c', '#ffc54a'), 10.75, 6.6, { spot: 'shop' });
    s.put(whiteboard(1.5, 0.9, true), 2.2, 4.6, { spot: 'team' });
    s.put(pingPong, 1.5, 7.2);
    s.put(beanbag('#ff7f6e'), 0.45, 4.6);
    s.put(beanbag('#2fa596'), 1.35, 5.5);
    s.put(beanbag('#6f86d6'), 0.4, 6.05);
    s.put(
      {
        size: [0.5, 0.5, 0.45],
        draw(p) {
          slab(p, 0, 0, 0, 0.5, 0.5, 0.4, '#f4f6fb');
        },
      },
      1.4,
      4.6,
    );
    [[3.2, 2.9], [5, 2.9], [6.8, 2.9], [8.6, 2.9], [10.4, 2.9], [4.1, 5.3], [5.9, 5.3], [7.7, 5.3]].forEach(([x, y], i) => seat(s, i, x!, y!, SEATS[i % 2]!, agents > i));
    decorate(s, has, { plant: [0.25, 8.6], plantSize: 1.3, rug: [2.7, 1.05, 3.4, 1.6], arcade: [11.7, 0.08], aquarium: [0.12, 2.9, true], neon: [5.25, 2.5, 0.31, WHITE], cat: [2.9, 7.6, 0.78] });
  },
};
