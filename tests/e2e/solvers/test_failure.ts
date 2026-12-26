import type { TestFailureSolution, TestFailureSpec } from '../../../src/game/puzzles/test_failure';
import { middle } from '../driver';
import type { Solver } from './types';

/** Px per number, as in the dial itself. */
const STEP = 24;

/** Turns every dial to its number, a few notches at a time. */
export const solve: Solver<TestFailureSpec, TestFailureSolution> = async (page, root, { dials }, answer) => {
  for (const [i, goal] of answer.entries()) {
    const dial = root.locator(`[data-dial="${dials[i]!.name}"]`);
    for (;;) {
      const left = goal - Number(await dial.getAttribute('aria-valuenow'));
      if (!left) break;
      const from = await middle(dial);
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(from.x + Math.max(-4, Math.min(4, left)) * STEP, from.y, { steps: 8 });
      // Rest before letting go, otherwise the drum rolls on.
      await page.waitForTimeout(120);
      await page.mouse.up();
      await page.waitForTimeout(160);
    }
  }
};
