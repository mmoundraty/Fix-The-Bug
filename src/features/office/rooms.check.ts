// Run with: npx tsx src/features/office/rooms.check.ts
// Builds every room, empty and full, and checks what the eye misses: furniture standing inside other furniture or
// outside the room, and anything painted in front of something it stands behind.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { COSMETIC_KEYS, OFFICE_TIERS } from '@/game/config/office';
import { EQUIPMENT, EQUIPMENT_KEYS } from '@/game/config/equipment';
import { depthSort, Stage, type Box, type Item } from './stage';
import type { Gear } from './station';

registerHooks({ load: (url, context, next) => (url.endsWith('.css') ? { format: 'module', shortCircuit: true, source: 'export default {}' } : next(url, context)) });

const E = 0.02;
const AXES = [['x0', 'x1'], ['y0', 'y1'], ['z0', 'z1']] as const;
const hits = (a: Box, b: Box) => AXES.every(([lo, hi]) => a[lo] < b[hi] - E && b[lo] < a[hi] - E);
const behind = (a: Box, b: Box) => AXES.some(([lo, hi]) => a[hi] <= b[lo] + 0.001);
/** The cat sits on things. That is only a problem when it is painted first. */
const on = (a: Box, b: Box) => a.z0 > 0.3 && a.x0 >= b.x0 && a.x1 <= b.x1 && a.y0 >= b.y0 && a.y1 <= b.y1;
const say = ({ box, spot, seat }: Item) => `${spot ?? (seat === undefined ? 'prop' : `seat ${seat}`)} [${Object.values(box).map((n) => n.toFixed(2)).join(' ')}]`;

async function main() {
  const { ROOMS } = await import('./rooms');
  assert.equal(ROOMS.length, OFFICE_TIERS.length);
  let problems = 0;
  ROOMS.forEach((room, tier) => {
    for (const full of [false, true]) {
      const s = new Stage(room.light);
      const eq = Object.fromEntries(EQUIPMENT_KEYS.map((k) => [k, full ? EQUIPMENT[k].tiers.length - 1 : 0])) as Gear;
      const agents = full ? OFFICE_TIERS[tier]!.desks : 0;
      room.build({ s, eq, has: (k) => full && COSMETIC_KEYS.includes(k), agents });
      const bad: string[] = [];
      assert.equal(s.items.filter((i) => i.seat !== undefined && !i.frame).length, agents, `tier ${tier} seats`);
      const [w, d] = s.room;
      const order = depthSort(s.items);
      order.forEach((a, i) => {
        if (a.box.x0 < -E || a.box.y0 < -E || a.box.x1 > w + E || a.box.y1 > d + E) bad.push(`outside the room: ${say(a)}`);
        for (const b of order.slice(i + 1)) {
          if (hits(a.box, b.box) && !on(b.box, a.box)) bad.push(`collide: ${say(a)} and ${say(b)}`);
          if (behind(b.box, a.box) && !behind(a.box, b.box)) bad.push(`painted too early: ${say(a)} before ${say(b)}`);
        }
      });
      for (const line of bad) console.log(`tier ${tier} ${full ? 'full' : 'empty'}: ${line}`);
      problems += bad.length;
    }
  });
  assert.equal(problems, 0, `${problems} problems`);
  console.log('all rooms fine');
}
void main();
