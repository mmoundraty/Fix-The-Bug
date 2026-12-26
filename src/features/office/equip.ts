// Puts purchases where a room keeps them. Rooms only say where; what appears depends on the tiers owned.
import type { CosmeticKey } from '@/game/config/office';
import { aquarium, arcade, cat, neon, plant, rug } from './decor';
import { coffee, compute, gpuRig, scanner, tower } from './machines';
import type { Prop, Stage } from './stage';
import type { Gear } from './station';

/** x, y, and whether it stands along the left wall instead of the right one. */
type Place = readonly [x: number, y: number, flip?: boolean];

/** `z` is the height of the platform the founder's desk, tower and graphics cards share, if there is one. */
export function equip(s: Stage, eq: Gear, at: { server?: Place; racks?: number; tower: Place; gpu: Place; coffee: Place; scanner: Place; z?: number }) {
  const put = (prop: Prop | null, [x, y, flip]: Place, z = 0, desk = false) => prop && s.put(prop, x, y, { z, flip, spot: desk ? 'desk' : undefined });
  if (at.server) put(compute(eq.server, at.racks ?? 1), at.server);
  put(tower(eq.workstation), at.tower, at.z, true);
  put(gpuRig(eq.gpu), at.gpu, at.z);
  put(coffee(eq.coffee), at.coffee);
  put(scanner(eq.scanner), at.scanner);
}

export interface DecorPlan {
  plant: readonly [x: number, y: number, z?: number];
  plantSize?: number;
  rug: readonly [x: number, y: number, w: number, d: number, z?: number];
  arcade: Place;
  aquarium: Place;
  /** Along the right wall, whose colour it lights up. */
  neon: readonly [x: number, z: number, size: number, wall?: string];
  cat: readonly [x: number, y: number, z?: number];
}
export function decorate(s: Stage, has: (key: CosmeticKey) => boolean, at: DecorPlan) {
  if (has('decor_plant')) s.put(plant(at.plantSize), at.plant[0], at.plant[1], { z: at.plant[2] });
  if (has('decor_rug')) {
    const [x, y, w, d, z] = at.rug;
    if (z) s.put({ size: [w, d, 0], draw: (p) => rug(p, 0, 0, w, d), shadow: false }, x, y, { z });
    else rug(s.floor, x, y, w, d);
  }
  if (has('decor_arcade')) s.put(arcade, at.arcade[0], at.arcade[1], { flip: at.arcade[2] });
  if (has('decor_aquarium')) s.put(aquarium, at.aquarium[0], at.aquarium[1], { flip: at.aquarium[2] });
  if (has('decor_neon')) neon(s.walls, ...at.neon);
  if (has('decor_cat')) s.put(cat, at.cat[0], at.cat[1], { z: at.cat[2] });
}
