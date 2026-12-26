import { BOARD, type SpaghettiSolution, type SpaghettiSpec } from '../../../src/game/puzzles/spaghetti';
import { drag, middle } from '../driver';
import type { Solver } from './types';

/** Carries every knot to its place in the tidy layout. The net usually comes free before the last one. */
export const solve: Solver<SpaghettiSpec, SpaghettiSolution> = async (page, root, _spec, solution) => {
  const board = (await root.locator('[data-board]').boundingBox())!;
  for (const [k, [x, y]] of solution.entries()) {
    if (await root.locator('[data-solved]').count()) return;
    await drag(page, await middle(root.locator(`[data-knot="${k}"]`)), { x: board.x + (x / BOARD.width) * board.width, y: board.y + (y / BOARD.height) * board.height }, 12);
    await page.waitForTimeout(120);
  }
};
