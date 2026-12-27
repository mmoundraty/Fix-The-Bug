import { type Page, expect, test } from '@playwright/test';
import { BUG_TYPES } from '../../src/game/config/bugs';
import { CONTRACTS } from '../../src/game/config/contracts';
import { puzzleFor } from '../../src/game/puzzles';
import type { DataMismatchSpec } from '../../src/game/puzzles/data_mismatch';
import type { RuntimeSpec } from '../../src/game/puzzles/runtime';
import type { SecuritySpec } from '../../src/game/puzzles/security';
import { createRng } from '../../src/game/rng';
import { middle } from './driver';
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

/** Like that, but seen through a pane lower than the puzzle: the finger only takes hold of what is in sight, and carries it to the edge until the rest shows up. */
async function throughPane(page: Page) {
  await touchInstead(page);
  const { move, down, up } = page.mouse;
  const pane = page.locator('[data-single]');
  const look = () => pane.evaluate((el) => ({ top: el.getBoundingClientRect().top, bottom: el.getBoundingClientRect().bottom, scrolled: el.scrollTop }));
  let at = { x: 0, y: 0 };
  let held = false;
  page.mouse.move = async (x, y, options) => {
    if (!held) return void (at = { x, y });
    for (;;) {
      const { top, bottom, scrolled } = await look();
      const goal = y - scrolled;
      await move(x, goal < top ? top - 20 : goal > bottom ? bottom + 20 : goal, options);
      await page.waitForTimeout(16);
      if (goal >= top && goal <= bottom && scrolled === (await look()).scrolled) return;
    }
  };
  page.mouse.down = async () => {
    await pane.evaluate((el, y) => el.scrollTo({ top: y - el.getBoundingClientRect().top - el.clientHeight / 2, behavior: 'instant' }), at.y);
    await move(at.x, at.y - (await look()).scrolled);
    await down();
    held = true;
  };
  page.mouse.up = async () => {
    held = false;
    await up();
    // The solvers measure with the pane at its top.
    await pane.evaluate((el) => el.scrollTo({ top: 0, behavior: 'instant' }));
  };
}

async function solveAll(page: Page, type: (typeof BUG_TYPES)[number], levels: number[], more = '') {
  const errors = complaints(page);
  for (const d of levels) {
    await page.goto(`/lab/minigames?type=${type}&d=${d}&seed=${d + 3}${more}`);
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
// The four in which a hand has the longest way to go. Held sideways, a phone shows less than half of them.
for (const type of ['broken_function', 'data_mismatch', 'dependency', 'security'] as const)
  test(`${type} by touch through a pane lower than the puzzle`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 540, height: 900 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await throughPane(page);
    await solveAll(page, type, [5], '&room=190');
    await context.close();
  });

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

test('two hands do not get in each other’s way', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 844, height: 900 }, hasTouch: true });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  type Finger = { x: number; y: number; id: number };
  // `touchEnd` lifts exactly the fingers it lists.
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...touchPoints: Finger[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });

  await lab(page, 'type=memory_leak&d=1&seed=1');
  const leaks = page.locator('[data-joint][data-state="leaking"]');
  const left = { ...(await middle(leaks.nth(0).locator('[data-hit]'))), id: 1 };
  const right = { ...(await middle(leaks.nth(1).locator('[data-hit]'))), id: 2 };
  await touch('touchStart', left);
  await touch('touchStart', left, right);
  await touch('touchEnd', left);
  await expect(page.locator('[data-joint][data-held]')).toHaveCount(1);
  await touch('touchEnd', right);
  await expect(page.locator('[data-joint][data-held]')).toHaveCount(0);

  // Two thumbs on one joint: it is let go when the last one leaves.
  await lab(page, 'type=memory_leak&d=1&seed=1');
  const thumb = { ...left, x: left.x + 8, id: 2 };
  await touch('touchStart', left);
  await touch('touchStart', left, thumb);
  await touch('touchEnd', left);
  await expect(page.locator('[data-joint][data-held]')).toHaveCount(1);
  await touch('touchEnd', thumb);
  await expect(page.locator('[data-joint][data-held]')).toHaveCount(0);

  // Two fingers carry one cartridge: it goes in once, and does not come out again with the second.
  await lab(page, 'type=runtime&d=1&seed=2');
  const runtime = puzzleFor('runtime');
  const machine = runtime.generate(createRng(2), 1, CONTRACTS.todo.words) as RuntimeSpec;
  const wanted = runtime.solve(machine) as number[];
  const step = wanted.findIndex((id, i) => machine.machine[i] !== id);
  const [from, to] = [await middle(page.locator(`[data-part="${wanted[step]}"]`)), await middle(page.locator(`[data-place="${step}"]`))];
  const carry = (share: number) => [1, 2].map((id) => ({ x: from.x + id * 6 - 9 + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, id }));
  await touch('touchStart', carry(0)[0]!);
  await touch('touchStart', ...carry(0));
  for (const share of [0.25, 0.5, 0.75, 1]) await touch('touchMove', ...carry(share));
  await touch('touchEnd', carry(1)[0]!);
  await expect(page.locator('[data-verdict]')).toContainText(' valid');
  await touch('touchEnd', carry(1)[1]!);
  await page.waitForTimeout(900);
  await expect(page.locator(`[data-place="${step}"]`)).toHaveAttribute('data-part', String(wanted[step]));

  await lab(page, 'type=corruption&d=2&seed=1');
  const b = (await page.locator('[data-target="corruption"]').boundingBox())!;
  const brush = () => page.locator('[data-target="corruption"] > div').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).e);
  const one = { x: b.x + 40, y: b.y + 20, id: 1 };
  const two = { x: b.x + b.width - 40, y: b.y + 20, id: 2 };
  await touch('touchStart', one);
  await touch('touchStart', one, two);
  await touch('touchMove', one, { ...two, x: two.x - 20 });
  await page.waitForTimeout(100);
  expect(await brush()).toBeLessThan(b.width / 2);
  await context.close();
});

test('a piece goes home when its button is let go out of the page’s sight', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  for (const [query, piece] of [['type=syntax&d=3&seed=1', '[data-key]'], ['type=runtime&d=3&seed=1', '[data-place]']] as const) {
    await lab(page, query);
    const held = page.locator(piece).first();
    const from = await middle(held);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 40, from.y - 60, { steps: 4 });
    await expect(held).toHaveCSS('transform', /, -(?!0)\d+(\.\d+)?\)$/);
    // No release arrives. The mouse just comes back with nothing pressed.
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: from.x + 200, y: from.y - 80, buttons: 0 });
    await expect(held).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
    await expect(page.locator('[data-held]')).toHaveCount(0);
    await page.mouse.up();
  }
});

test('a piece parked at the edge is still within reach on a narrower screen', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 700 });
  await lab(page, 'type=ui_bug&d=1&seed=1');
  const piece = page.locator('[data-piece][data-loose]').first();
  const from = await middle(piece);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(838, from.y + 30, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  expect((await middle(piece)).x).toBeGreaterThan(700);
  await page.setViewportSize({ width: 390, height: 700 });
  await expect.poll(async () => (await middle(piece)).x).toBeLessThan(390);
});

test('a chip that is held and also called by its key is filed once', async ({ page }) => {
  await lab(page, 'type=data_mismatch&d=1&seed=5');
  const puzzle = puzzleFor('data_mismatch');
  const spec = puzzle.generate(createRng(5), 1, CONTRACTS.todo.words) as DataMismatchSpec;
  const { columns } = spec;
  const answer = puzzle.solve(spec) as number[];
  // Whoever shares the first one's column comes last: a chip filed twice would have taken the last free cell by then.
  const order = [...answer.entries()].sort(([a, x], [b, y]) => (a && x === answer[0] ? 1 : 0) - (b && y === answer[0] ? 1 : 0));
  for (const [i, c] of order) {
    const chip = page.locator(`[data-record="${i}"]`);
    const [from, to] = [await middle(chip), await middle(page.locator(`[data-column="${columns[c]}"]`))];
    await chip.focus();
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 6 });
    if (i === 0) await page.keyboard.press(String(c + 1));
    await page.mouse.up();
    // Until it has landed.
    await page.waitForTimeout(300);
  }
  await expect(page.locator('[data-verdict]')).toContainText(' valid');
});

test('a piece that is held and also moved by a key is fitted once', async ({ page }) => {
  await lab(page, 'type=ui_bug&d=2&seed=5');
  const piece = page.locator('[data-piece][data-loose]').first();
  const loose = await page.locator('[data-piece][data-loose]').count();
  const verdict = page.locator('[data-verdict]');
  const off = await piece.evaluate((el) => (({ e, f }) => ({ x: e, y: f }))(new DOMMatrix(getComputedStyle(el).transform)));
  const at = await middle(piece);
  await piece.focus();
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  // One arrow key short of its outline.
  await page.mouse.move(at.x - off.x + 46, at.y - off.y, { steps: 8 });
  await page.waitForTimeout(100);
  const before = await verdict.textContent();
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(400);
  await expect(verdict).toHaveText(before!);
  await page.mouse.move(at.x - off.x, at.y - off.y, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('[data-piece][data-loose]')).toHaveCount(loose - 1);
});

test('the page can scroll under a hand in mid-stroke', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 560 });
  await lab(page, 'type=security&d=3&seed=3');
  const puzzle = puzzleFor('security');
  const spec = puzzle.generate(createRng(3), 3, CONTRACTS.todo.words) as SecuritySpec;
  const field = page.locator('[data-field]');
  const top = (await field.boundingBox())!.y;
  const done = await page.locator('[data-lock][data-on]').count();
  for (const [i, c] of (puzzle.solve(spec) as number[]).slice(done - 1).entries()) {
    const b = (await field.boundingBox())!;
    await page.mouse.move(b.x + (((c % spec.cols) + 0.5) * b.width) / spec.cols, b.y + ((Math.floor(c / spec.cols) + 0.5) * b.height) / spec.rows, { steps: i ? 5 : 1 });
    if (i === 0) await page.mouse.down();
    if (i === 3) await page.mouse.wheel(0, 60);
    await page.waitForTimeout(60);
  }
  await page.mouse.up();
  expect((await field.boundingBox())!.y).toBeLessThan(top - 20);
  await expect(page.locator('[data-verdict]')).toContainText(' valid');
});

test('three quick presses move three workers', async ({ page }) => {
  await lab(page, 'type=performance&d=5&seed=9');
  const spare = () => page.locator('[data-bench]').getAttribute('data-bench').then(Number);
  const before = await spare();
  const crews = await page.locator('[data-stage]').evaluateAll((els) => els.map((el) => Number((el as HTMLElement).dataset.crew)));
  const from = crews.findIndex((n) => n >= 3);
  const less = page.locator(`[data-stage="${from}"] button`);
  await less.focus();
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
  }
  await expect.poll(spare).toBe(before + 3);
});

test('a stroke that ends where it began is not a tap', async ({ page }) => {
  await lab(page, 'type=infinite_loop&d=1&seed=2');
  const dial = (await page.locator('[data-target="loop-dial"]').boundingBox())!;
  const rings = () => page.locator('[data-ring]').evaluateAll((els) => els.map((el) => el.getAttribute('aria-valuenow')).join());
  const reach = Number(await page.locator('[data-ring]').first().getAttribute('data-reach')) * dial.width;
  const [x, y] = [dial.x + dial.width / 2, dial.y + dial.height / 2 - reach];
  const before = await rings();
  await page.mouse.move(x, y);
  await page.mouse.down();
  // Straight out and back again, so that nothing turns on the way.
  await page.mouse.move(x, y - 60, { steps: 5 });
  await page.mouse.move(x, y, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(150);
  expect(await rings()).toBe(before);
  await page.mouse.click(x, y);
  await expect.poll(rings).not.toBe(before);
});
