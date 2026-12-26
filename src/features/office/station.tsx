// The founder's desk. Everything the player has bought for their own hands and eyes sits here.
import type { EquipmentKey } from '@/game/config/equipment';
import { chair, deskBody, slab, type DeskLook } from './furniture';
import { mix, type Pen, type V3 } from './kit';
import { screen, type Art } from './screens';
import type { Stage } from './stage';
import css from './office.module.css';

export type Gear = Record<EquipmentKey, number>;

const CASE = '#2a3250';
const BEIGE = '#d6cbb0';

/** Flat panel on a foot, standing at (x, y) on a surface at z. */
export function monitor(p: Pen, x: number, y: number, z: number, w: number, h: number, art: Art, seed: number, body = CASE) {
  p.box(x + w / 2 - 0.11, y - 0.03, z, 0.22, 0.17, 0.015, body);
  p.box(x + w / 2 - 0.03, y + 0.02, z + 0.015, 0.06, 0.04, 0.1, body);
  p.box(x, y + 0.03, z + 0.1, w, 0.05, h, body);
  screen(p, x + 0.025, y + 0.08, z + 0.13, w - 0.05, h - 0.055, art, seed);
}

/** The small beige tube everybody starts with once the laptop has retired. */
function tube(p: Pen, x: number, y: number, z: number) {
  p.box(x + 0.1, y + 0.02, z, 0.32, 0.26, 0.04, BEIGE);
  p.box(x + 0.07, y - 0.04, z + 0.04, 0.38, 0.2, 0.34, BEIGE);
  slab(p, x, y + 0.14, z + 0.04, 0.52, 0.16, 0.42, BEIGE);
  p.on('y', x, y + 0.3, z + 0.04).round(0.04, 0.08, 0.44, 0.31, 0.04, '#3a3a46').rect(0.4, 0.03, 0.05, 0.02, '#52dc8f', { raw: true });
  screen(p, x + 0.075, y + 0.3, z + 0.15, 0.37, 0.25, 'code', 3);
}

function laptop(p: Pen, x: number, y: number, z: number) {
  p.poly(null, [[x, y, z + 0.02], [x + 0.56, y, z + 0.02], [x + 0.56, y - 0.02, z + 0.4], [x, y - 0.02, z + 0.4]], '#8b93ad');
  screen(p, x + 0.03, y, z + 0.055, 0.5, 0.32, 'code', 0);
  slab(p, x, y, z, 0.56, 0.36, 0.025, '#9aa2bd');
  const f = p.on('z', x, y, z + 0.025).rect(0.05, 0.04, 0.46, 0.17, '#5a627f').rect(0.2, 0.24, 0.16, 0.09, '#848ca8');
  for (const v of [0.075, 0.125, 0.175]) f.line([[0.07, v], [0.49, v]], '#aab2cc', 1, { dash: '1.4 .7' });
  // The sticker hides the crack.
  p.on('z', x, y, z + 0.025).rect(0.44, 0.25, 0.07, 0.07, '#ffb640');
}

function keyboard(p: Pen, x: number, y: number, z: number, tier: number) {
  const look = [
    { w: 0.44, body: BEIGE, keys: ['#a99f88', '#a99f88', '#a99f88'] },
    { w: 0.44, body: '#39415f', keys: ['#ebe5d6', '#ebe5d6', '#ff8a5c'] },
    { w: 0.46, body: '#1a2036', keys: ['#58b0ff', '#66dcd4', '#9d92ff'] },
    { w: 0.6, body: '#1a2036', keys: ['#ffd35e', '#66dcd4', '#58b0ff'] },
  ][tier]!;
  slab(p, x, y, z, look.w, 0.17, 0.03, look.body, 0.15);
  const f = p.on('z', x, y, z + 0.03);
  look.keys.forEach((c, i) => f.line([[0.025, 0.04 + i * 0.045], [look.w - (tier === 3 ? 0.17 : 0.03), 0.04 + i * 0.045]], c, 1.2, { dash: '1.5 .7', raw: true }));
  if (tier === 3) f.rect(0.46, 0.025, 0.11, 0.115, '#9d92ff', { raw: true }).line([[0.47, 0.06], [0.56, 0.06]], '#1a2036', 0.7).line([[0.47, 0.1], [0.56, 0.1]], '#1a2036', 0.7);
}

export function mug(p: Pen, x: number, y: number, z: number, color: string, steam = true) {
  p.cyl(x, y, z, 0.05, 0.11, color, { top: '#3b2420' });
  p.sprite(x, y, z + 0.055, 'M2.6 -1.6C5.4 -2.4 5.4 2 2.4 1.6', color, { w: 1 });
  if (steam) {
    p.group(css.steam!, (q) => {
      q.sprite(x, y, z + 0.13, 'M-1 0C-3 -3 1 -4 -1 -8', '#e8ebf5', { w: 0.8, op: 0.5 });
      q.sprite(x, y, z + 0.13, 'M1.4 -1C3 -4 0 -6 1.6 -10', '#e8ebf5', { w: 0.8, op: 0.35 });
    });
  }
}

/** The tool in the player's hand, resting on its spot. */
function scrubber(p: Pen, x: number, y: number, z: number, tier: number) {
  if (tier === 0) p.box(x, y, z, 0.12, 0.07, 0.04, '#f0a8c8');
  if (tier === 1) p.box(x, y, z, 0.09, 0.1, 0.06, '#58b0ff').box(x + 0.09, y, z, 0.1, 0.1, 0.06, '#ebe5d6');
  if (tier === 2) p.box(x + 0.08, y, z, 0.04, 0.1, 0.03, '#39415f').box(x, y + 0.1, z, 0.22, 0.05, 0.05, '#66dcd4');
  if (tier === 3) p.cyl(x + 0.1, y + 0.08, z, 0.09, 0.03, '#39415f').cyl(x + 0.1, y + 0.08, z + 0.03, 0.06, 0.05, '#ffb640');
  if (tier === 4) {
    p.box(x + 0.02, y + 0.04, z, 0.18, 0.05, 0.02, '#39415f');
    p.box(x, y + 0.03, z + 0.05, 0.26, 0.07, 0.06, '#ebe5d6').box(x + 0.26, y + 0.05, z + 0.065, 0.05, 0.03, 0.03, '#58b0ff', { raw: true });
  }
}

/** Test lamp: how the build is feeling. */
function testLamp(p: Pen, x: number, y: number, z: number, tier: number) {
  p.cyl(x, y, z, 0.055, 0.03, CASE).cyl(x, y, z + 0.03, 0.015, 0.08, CASE);
  const lights = tier === 1 ? ['#52dc8f'] : ['#52dc8f', '#7a5a2a', '#743436'];
  lights.forEach((c, i) => p.cyl(x, y, z + 0.11 + i * 0.075, 0.042, 0.07, c, { raw: i === 0 }));
  p.cyl(x, y, z + 0.11 + lights.length * 0.075, 0.042, 0.015, CASE);
}

export function deskLamp(p: Pen, x: number, y: number, z: number, color: string) {
  p.cyl(x, y, z, 0.075, 0.02, color);
  p.poly(null, [[x, y, z + 0.02], [x - 0.06, y - 0.04, z + 0.26], [x + 0.08, y + 0.08, z + 0.46]], color, { w: 1.6 });
  // Light, then the shade that makes it.
  p.poly(null, [[x + 0.03, y + 0.13, z + 0.4], [x + 0.15, y + 0.01, z + 0.4], [x + 0.36, y - 0.12, z], [x + 0.2, y + 0.42, z], [x - 0.12, y + 0.4, z]], '#ffd98a', { op: 0.34 }, false);
  p.cyl(x + 0.09, y + 0.09, z + 0.39, 0.1, 0.12, color, { r2: 0.035 });
}

const ART: Art[] = ['code', 'site', 'graph', 'tests', 'map', 'code'];

export interface StationLook {
  w: number;
  desk: DeskLook;
  chair: string;
  lamp?: string;
  /** How wide the screen wall may get before it runs into the neighbours. */
  wall?: number;
}

export function station(s: Stage, x: number, y: number, eq: Gear, o: StationLook, z = 0, flip = false) {
  const { w } = o;
  const H = 0.76;
  const many = eq.monitor >= 3;
  s.put(
    {
      size: [w, 0.78, many ? 2.1 : 1.4],
      draw(p) {
        deskBody(p, w, 0.78, H, o.desk);
        const cx = w * 0.5;
        if (many) {
          const cols = eq.monitor === 3 ? 2 : 3;
          const sw = Math.min(0.92, (o.wall ?? 2.8) / cols);
          const sh = sw * 0.58;
          const left = cx - (cols * sw) / 2;
          for (const at of [left + sw * 0.5, left + (cols - 0.5) * sw]) p.box(at - 0.04, 0.02, H, 0.08, 0.05, 0.2 + sh * 1.6, CASE);
          for (let r = 0; r < 2; r++) {
            for (let c = 0; c < cols; c++) {
              const [px, pz] = [left + c * sw, H + 0.2 + r * sh];
              p.box(px, 0.06, pz, sw - 0.015, 0.06, sh - 0.015, CASE);
              screen(p, px + 0.02, 0.12, pz + 0.02, sw - 0.055, sh - 0.055, ART[(r * cols + c) % ART.length]!, r * 3 + c);
            }
          }
        } else if (eq.workstation === 0) {
          const n = eq.monitor;
          laptop(p, cx - 0.28 - n * 0.32, 0.2, H);
          for (let i = 0; i < n; i++) monitor(p, cx - 0.28 - n * 0.32 + 0.62 + i * 0.66, 0.08, H, 0.62, 0.38, ART[i + 1]!, i + 4);
        } else if (eq.monitor === 0) {
          tube(p, cx - 0.26, 0.1, H);
        } else {
          const n = eq.monitor + 1;
          const sw = Math.min(0.68, (w - 0.1) / n);
          for (let i = 0; i < n; i++) monitor(p, cx - (n * sw) / 2 + i * sw, 0.08, H, sw - 0.03, sw * 0.62, ART[i]!, i + 2);
        }
        if (o.lamp) deskLamp(p, 0.13, 0.2, H, o.lamp);
        if (eq.test_suite > 0) testLamp(p, w - 0.12, 0.16, H, eq.test_suite);
        if (eq.workstation > 0 || many) keyboard(p, cx - 0.26, 0.5, H, eq.keyboard);
        const mouse = ['#d6cbb0', '#39415f', '#e8ebf5', '#9d92ff'][eq.mouse]!;
        p.on('z', cx + 0.42, 0.52, H).round(-0.05, -0.02, 0.16, 0.18, 0.03, mix(o.desk.top, '#1a2036', 0.55));
        p.box(cx + 0.44, 0.54, H, 0.05, 0.08, 0.03, mouse);
        scrubber(p, w - 0.3, 0.48, H, eq.scrubber);
        mug(p, 0.2, 0.6, H, eq.coffee > 1 ? '#e8ebf5' : '#c65a3c');
      },
    },
    x,
    y,
    { spot: 'desk', z, flip },
  );
  const above: V3 = [w * 0.5, 0.2, many ? 0.96 + Math.min(0.92, (o.wall ?? 2.8) / (eq.monitor - 1)) * 1.16 : 1.36];
  s.pins.desk = [x + above[flip ? 1 : 0], y + above[flip ? 0 : 1], z + above[2]];
  const [cx, cy] = [w * 0.5 - 0.66, 0.96];
  s.put(chair(o.chair), x + (flip ? cy : cx), y + (flip ? cx : cy), { spot: 'desk', z, flip });
}
