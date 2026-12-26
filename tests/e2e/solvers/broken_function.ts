import type { BrokenFunctionSolution, BrokenFunctionSpec } from '../../../src/game/puzzles/broken_function';
import { drag, middle } from '../driver';
import type { Solver } from './types';

/** Pulls every cable that is still loose into its socket. */
export const solve: Solver<BrokenFunctionSpec, BrokenFunctionSolution> = async (page, root, _spec, solution) => {
  for (const [i, k] of solution.entries()) {
    const peg = root.locator(`[data-out="${i}"]:not([data-in-place])`);
    if (!(await peg.count())) continue;
    await drag(page, await middle(peg), await middle(root.locator(`[data-in="${k}"]`)), 14);
    await page.waitForTimeout(160);
  }
};
