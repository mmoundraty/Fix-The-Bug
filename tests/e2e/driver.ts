// Plays the game the way a person does: with a pointer, on the real page.
import { type Locator, type Page, expect } from '@playwright/test';

const box = async (l: Locator) => {
  const b = await l.boundingBox();
  if (!b) throw new Error(`Not on screen: ${l}`);
  return b;
};

/** Scrubs back and forth over the first dirty block at the pace of a hand. `share` stops early, for looking at half-cleaned code. */
export async function scrub(page: Page, { share = 1, rowGap = 0, budgetMs = 40_000 } = {}) {
  const surface = await page.locator('[data-target="corruption"]:not([data-solved])').first().elementHandle();
  const b = (await surface!.boundingBox())!;
  const gap = rowGap || Math.max(14, b.height / Math.ceil(b.height / 30));
  const rows = Math.max(1, Math.round(b.height / gap));
  const isSolved = () => surface!.evaluate((el) => !el.isConnected || (el as HTMLElement).dataset.solved === 'true');
  const until = Date.now() + budgetMs;
  await page.mouse.move(b.x + 6, b.y + 6);
  await page.mouse.down();
  for (let r = 0; Date.now() < until; r++) {
    const y = b.y + Math.min(b.height - 3, (r % (rows + 1)) * gap + 3);
    const [from, to] = r % 2 ? [b.width - 4, 4] : [4, b.width - 4];
    await page.mouse.move(b.x + from, y);
    for (let i = 1; i <= 12; i++) {
      await page.mouse.move(b.x + from + ((to - from) * i) / 12, y);
      await page.waitForTimeout(16);
    }
    if ((share < 1 && (r + 1) / (rows + 1) >= share) || (await isSolved())) break;
  }
  await page.mouse.up();
}

export async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, steps = 10) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps });
  await page.mouse.up();
}
export const middle = async (l: Locator) => {
  const b = await box(l);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

/** Drags the right keycap into every gap of the open syntax puzzle. */
export async function fillGaps(page: Page) {
  const slots = page.locator('[data-target="syntax-slot"]');
  for (let left = await slots.count(); left; left = await slots.count()) {
    const char = await slots.first().getAttribute('data-char');
    const key = page.locator(`[data-key="${char}"]:not([data-used])`).first();
    await drag(page, await middle(key), await middle(slots.first()));
    // The gap closes when the keycap has landed, however long that takes on a busy computer.
    await expect(slots).not.toHaveCount(left);
  }
}
