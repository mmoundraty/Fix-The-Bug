import type { RaceConditionSolution, RaceConditionSpec } from '../../../src/game/puzzles/race_condition';
import { drag, middle } from '../driver';
import type { Solver } from './types';

/** Slides every task to its slot in the finished schedule, in an order in which none has to push another. */
export const solve: Solver<RaceConditionSpec, RaceConditionSolution> = async (page, root, { deadline }, goals) => {
  const surface = root.locator('[data-target="race_condition"]');
  const slot = (await root.locator('[data-yard]').boundingBox())!.width / deadline;
  const task = (i: number) => root.locator(`[data-task="${i}"]`);
  const moves: number[] = [];
  for (const [i, goal] of goals.entries()) moves.push(goal - Number(await task(i).getAttribute('aria-valuenow')));
  const order = [...moves.keys()];
  for (const i of [...order.filter((k) => moves[k]! < 0), ...order.filter((k) => moves[k]! > 0).reverse()]) {
    // Another schedule may work before this one is complete.
    if ((await surface.getAttribute('data-solved')) !== null) return;
    const from = await middle(task(i));
    await drag(page, from, { x: from.x + moves[i]! * slot, y: from.y + 2 }, 8);
    await page.waitForTimeout(210);
  }
};
