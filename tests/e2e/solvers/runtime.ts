import type { RuntimeSolution, RuntimeSpec } from '@/game/puzzles/runtime';
import { drag, middle } from '../driver';
import type { Solver } from './types';

/** Drags the right cartridge from the tray into every step that has the wrong one. */
export const solve: Solver<RuntimeSpec, RuntimeSolution> = async (page, root, _spec, ids) => {
  for (const [step, id] of ids.entries()) {
    const socket = root.locator(`[data-place="${step}"]`);
    if ((await socket.getAttribute('data-part')) === String(id)) continue;
    await drag(page, await middle(root.locator(`[data-part="${id}"]`)), await middle(socket), 12);
    await page.waitForTimeout(420);
  }
};
