import { type Page, expect, test } from '@playwright/test';
import { BUG_TYPES } from '../../src/game/config/bugs';
import { CONTRACTS } from '../../src/game/config/contracts';
import { puzzleFor } from '../../src/game/puzzles';
import { createRng } from '../../src/game/rng';
import { complaints } from './play';
import { SOLVERS } from './solvers';

/** Turns the page's mouse into a finger, so the same solvers play by touch. */
async function touchInstead(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  let at = { x: 0, y: 0 };
  let down = false;
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd') => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [at] });
  page.mouse.move = async (x, y, { steps = 1 } = {}) => {
    const from = at;
    for (let i = 1; i <= steps; i++) {
      at = { x: from.x + ((x - from.x) * i) / steps, y: from.y + ((y - from.y) * i) / steps };
      if (down) await send('touchMove');
    }
  };
  page.mouse.down = async () => ((down = true), void (await send('touchStart')));
  page.mouse.up = async () => ((down = false), void (await send('touchEnd')));
  page.mouse.click = async (x, y) => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.up();
  };
}

async function solveAll(page: Page, type: (typeof BUG_TYPES)[number], levels: number[]) {
  const errors = complaints(page);
  for (const d of levels) {
    await page.goto(`/lab/minigames?type=${type}&d=${d}&seed=${d + 3}`);
    const root = page.locator('[data-lab]');
    await root.waitFor();
    await page.waitForTimeout(600);
    const puzzle = puzzleFor(type);
    const spec = puzzle.generate(createRng(d + 3), d, CONTRACTS.todo.words);
    await SOLVERS[type](page, root, spec, puzzle.solve(spec));
    await expect(page.locator('[data-verdict]'), `difficulty ${d}`).toContainText(' valid', { timeout: 10_000 });
  }
  expect(errors).toEqual([]);
}

for (const type of BUG_TYPES) {
  test(`${type} by mouse, easy to hard`, async ({ page }) => solveAll(page, type, [1, 3, 5]));
  test(`${type} by touch on a phone`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await touchInstead(page);
    await solveAll(page, type, [2, 4]);
    await context.close();
  });
}

async function lab(page: Page, query: string) {
  await page.goto(`/lab/minigames?${query}`);
  await page.locator('[data-lab]').waitFor();
  await page.waitForTimeout(600);
}

test('corruption by keyboard alone', async ({ page }) => {
  await lab(page, 'type=corruption&d=1&seed=1');
  const dirt = page.locator('[data-target="corruption"]');
  const { width, height } = (await dirt.boundingBox())!;
  const press = async (key: string, ms: number) => {
    await page.keyboard.down(key);
    await page.waitForTimeout(ms);
    await page.keyboard.up(key);
  };
  await dirt.focus();
  // Along the lines like a lawn mower, down and up again, until it is clean.
  const rows = Math.round(height / 24);
  for (let i = 0; i < 60 && (await dirt.count()) && !(await dirt.getAttribute('data-solved')); i++) {
    await press(i % 2 ? 'ArrowLeft' : 'ArrowRight', width / 0.65 + 30);
    await press(Math.floor(i / rows) % 2 ? 'ArrowUp' : 'ArrowDown', 40);
  }
  await expect(page.locator('[data-verdict]')).toContainText(' valid');
});

test('syntax keeps up with fast typing', async ({ page }) => {
  await lab(page, 'type=syntax&d=5&seed=3');
  const missing = await page.locator('[data-target="syntax-slot"]').evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.char!));
  expect(missing.length).toBeGreaterThan(1);
  for (const key of missing) await page.keyboard.press(key);
  await expect(page.locator('[data-verdict]')).toContainText(' valid');
});
