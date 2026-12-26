import type { MemoryLeakSolution, MemoryLeakSpec } from '@/game/puzzles/memory_leak';
import { middle } from '../driver';
import type { Solver } from './types';

/** Holds the torch on one joint after another until it seals. */
export const solve: Solver<MemoryLeakSpec, MemoryLeakSolution> = async (page, root, _spec, order) => {
  for (const j of order) {
    const joint = root.locator(`[data-joint="${j}"]`);
    if ((await joint.getAttribute('data-state')) === 'sealed') continue;
    const { x, y } = await middle(joint.locator('[data-hit]'));
    await page.mouse.move(x, y, { steps: 4 });
    await page.mouse.down();
    await root.locator(`[data-joint="${j}"][data-state="sealed"]`).waitFor({ timeout: 8000 });
    await page.mouse.up();
  }
};
