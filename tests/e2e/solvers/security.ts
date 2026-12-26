import type { SecuritySolution, SecuritySpec } from '../../../src/game/puzzles/security';
import type { Solver } from './types';

/** Picks the cable up where it ends and pulls it through the rest of the locks in one stroke. */
export const solve: Solver<SecuritySpec, SecuritySolution> = async (page, root, { cols, rows }, solution) => {
  const box = (await root.locator('[data-field]').boundingBox())!;
  const done = await root.locator('[data-lock][data-on]').count();
  for (const [i, c] of solution.slice(done - 1).entries()) {
    const x = box.x + (((c % cols) + 0.5) * box.width) / cols;
    const y = box.y + ((Math.floor(c / cols) + 0.5) * box.height) / rows;
    await page.mouse.move(x, y, { steps: i ? 5 : 1 });
    if (!i) await page.mouse.down();
    await page.waitForTimeout(45);
  }
  await page.mouse.up();
};
