import type { Locator, Page } from '@playwright/test';

/**
 * Plays one minigame with real pointer input. `root` is the element holding it; `spec` and `solution` come from the
 * puzzle module (`generate` and `solve`), so a solver knows the answer and only has to act it out.
 */
export type Solver<Spec = never, Solution = never> = (page: Page, root: Locator, spec: Spec, solution: Solution) => Promise<void>;
