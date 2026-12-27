import type { DependencySolution, DependencySpec } from '../../../src/game/puzzles/dependency';
import { drag, middle } from '../driver';
import type { Solver } from './types';

/** Drags the right package into every hole that does not have it yet. */
export const solve: Solver<DependencySpec, DependencySolution> = async (page, root, _spec, solution) => {
  await root.locator('[data-pack]').first().waitFor();
  for (const [h, i] of solution.entries()) {
    const pack = root.locator(`[data-pack="${i}"]:not([data-in="${h}"])`);
    if (!(await pack.count())) continue;
    await drag(page, await middle(pack), await middle(root.locator(`[data-hole="${h}"]`)), 14);
    await page.waitForTimeout(260);
  }
};
