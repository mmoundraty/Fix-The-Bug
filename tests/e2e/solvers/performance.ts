import type { PerformanceSolution, PerformanceSpec } from '@/game/puzzles/performance';
import { drag, middle } from '../driver';
import type { Solver } from './types';

/** Drags workers from stages that have too many to stages that have too few. */
export const solve: Solver<PerformanceSpec, PerformanceSolution> = async (page, root, spec, want) => {
  const stage = (i: number) => root.locator(`[data-stage="${i}"]`);
  for (let guard = 0; guard < 30 && !(await root.locator('[data-solved]').count()); guard++) {
    const crew = await Promise.all(spec.stages.map(async (_, i) => Number(await stage(i).getAttribute('data-crew'))));
    const from = crew.findIndex((n, i) => n > want[i]!);
    const to = crew.findIndex((n, i) => n < want[i]!);
    if (from < 0 || to < 0) return;
    await drag(page, await middle(stage(from).locator('button')), await middle(stage(to)), 12);
    await page.waitForTimeout(260);
  }
};
