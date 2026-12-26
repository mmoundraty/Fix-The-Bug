import { type InfiniteLoopSolution, type InfiniteLoopSpec, inOrder } from '../../../src/game/puzzles/infinite_loop';
import type { Solver } from './types';

/** Turns every ring the short way round until its gap faces the exit, rings that drag others first. */
export const solve: Solver<InfiniteLoopSpec, InfiniteLoopSolution> = async (page, root, spec) => {
  const dial = (await root.locator('[data-target="loop-dial"]').boundingBox())!;
  const [cx, cy] = [dial.x + dial.width / 2, dial.y + dial.height / 2];
  for (const i of inOrder(spec)) {
    const ring = root.locator(`[data-ring="${i}"]`);
    const past = Number(await ring.getAttribute('data-away'));
    if (!past) continue;
    const r = Number(await ring.getAttribute('data-reach')) * dial.width;
    const turn = ((past > spec.notches / 2 ? spec.notches - past : -past) * 2 * Math.PI) / spec.notches;
    // Held at the bottom left, clear of the exit, like a hand would.
    const at = (share: number) => [cx + Math.cos(2.4 + turn * share) * r, cy + Math.sin(2.4 + turn * share) * r] as const;
    await page.mouse.move(...at(0), { steps: 4 });
    await page.mouse.down();
    for (let k = 1; k <= 16; k++) {
      await page.mouse.move(...at(k / 16));
      await page.waitForTimeout(16);
    }
    await page.mouse.up();
    await page.waitForTimeout(140);
  }
};
