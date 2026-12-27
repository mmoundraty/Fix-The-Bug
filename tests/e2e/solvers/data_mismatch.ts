import type { DataMismatchSolution, DataMismatchSpec } from '../../../src/game/puzzles/data_mismatch';
import { drag, middle } from '../driver';
import type { Solver } from './types';

/** Carries every record into its column. */
export const solve: Solver<DataMismatchSpec, DataMismatchSolution> = async (page, root, { columns }, answer) => {
  await root.locator('[data-column]').first().waitFor();
  for (const [i, c] of answer.entries()) {
    const chip = root.locator(`[data-record="${i}"]`);
    // Refactoring tools may have filed this one already.
    if (!(await chip.count())) continue;
    await drag(page, await middle(chip), await middle(root.locator(`[data-column="${columns[c]}"]`)), 8);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(250);
};
