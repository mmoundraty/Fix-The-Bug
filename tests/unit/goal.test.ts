import { expect, it } from 'vitest';
import { nextGoal } from '@/features/progression/goal';
import { EQUIPMENT, EQUIPMENT_KEYS } from '@/game/config/equipment';
import { toSnapshot } from '@/game/engine/snapshot';
import { Table } from './helpers';

it('always names something worth reaching for', () => {
  const t = new Table();
  const goal = () => nextGoal(toSnapshot(t.world, 0));
  t.world.player.level = 2;
  t.world.player.money = 0;
  expect(goal()).toMatchObject({ progress: 0, go: 'shop' });
  t.world.player.money = 1_000;
  expect(goal()!.progress).toBe(1);

  // The very end: best of everything, every desk taken, no levels left.
  Object.assign(t.world.player, { level: 100, officeTier: 6, money: 1 });
  for (const key of EQUIPMENT_KEYS) t.world.equipment[key] = EQUIPMENT[key].tiers.length - 1;
  t.world.agents = Array.from({ length: 24 }, () => ({ type: 'senior', level: 1 })) as typeof t.world.agents;
  t.world.achievements = { team_24: 1 };
  expect(goal()).toMatchObject({ icon: 'trophy', go: 'career' });
});
