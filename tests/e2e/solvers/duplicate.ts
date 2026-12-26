import type { DuplicateSolution, DuplicateSpec } from '../../../src/game/puzzles/duplicate';
import { drag, middle } from '../driver';
import type { Solver } from './types';

/** Flings every copy off the bench, alternating sides. */
export const solve: Solver<DuplicateSpec, DuplicateSolution> = async (page, root, _spec, copies) => {
  for (const [k, i] of copies.entries()) {
    const slab = root.locator(`[data-slab="${i}"]`);
    // Refactoring tools may have thrown this one out already.
    if (!(await slab.count())) continue;
    const from = await middle(slab);
    await drag(page, from, { x: from.x + (k % 2 ? -170 : 170), y: from.y - 6 }, 6);
    // The stack is still falling; a hand would need this long to reach the next slab.
    await page.waitForTimeout(380);
  }
};
