import type { Locator } from '@playwright/test';
import type { UiBugSolution, UiBugSpec } from '@/game/puzzles/ui_bug';
import { drag, middle } from '../driver';
import type { Solver } from './types';

/** A spot where the piece is not covered by another one. */
const bare = (piece: Locator) =>
  piece.evaluate((el) => {
    const b = el.getBoundingClientRect();
    for (const fy of [0.5, 0.7, 0.3, 0.85, 0.15]) {
      for (const fx of [0.5, 0.3, 0.7, 0.12, 0.88]) {
        const [x, y] = [b.left + b.width * fx, b.top + b.height * fy];
        if (document.elementFromPoint(x, y)?.closest('[data-piece]') === el) return { x, y };
      }
    }
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  });

/** Drags every loose piece onto its outline, then taps wrong colours until they are right. */
export const solve: Solver<UiBugSpec, UiBugSolution> = async (page, root, spec) => {
  for (const [i, { home }] of spec.pieces.entries()) {
    const piece = root.locator(`[data-piece="${i}"][data-loose]`);
    if (!(await piece.count())) continue;
    const [from, centre, to] = [await bare(piece), await middle(piece), await middle(root.locator(`[data-slot="${home}"]`))];
    await drag(page, from, { x: to.x + from.x - centre.x, y: to.y + from.y - centre.y }, 12);
    await page.waitForTimeout(240);
  }
  for (const i of spec.pieces.keys()) {
    const piece = root.locator(`[data-piece="${i}"][data-wrong]`);
    while (await piece.count()) {
      const { x, y } = await bare(piece);
      await page.mouse.click(x, y);
      await page.waitForTimeout(90);
    }
  }
};
