// Plays the opening minutes in a real browser and saves a screenshot at every beat.
//   npx tsx scripts/play.ts outDir [WxH]
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { fillGaps, scrub } from '../tests/e2e/driver';
import { withServer } from './server';

const [out = 'shots', size = '1440x900'] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
mkdirSync(out, { recursive: true });
await withServer(async (base) => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: width!, height: height! } });
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(`[${m.type()}]`, m.text().slice(0, 500)));
  page.on('pageerror', (e) => console.log('[pageerror]', e.stack?.slice(0, 700)));
  let n = 0;
  const shot = async (name: string) => {
    await page.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-${name}.png` });
    console.log('shot', name);
  };
  const started = Date.now();
  await page.goto(base, { waitUntil: 'load' });
  await page.locator('[data-target="corruption"]').waitFor();
  await page.waitForTimeout(700);
  await shot('start');
  await scrub(page, { share: 0.5 });
  await shot('half-scrubbed');
  await scrub(page);
  await page.waitForTimeout(140);
  await shot('scrubbed');
  await page.waitForTimeout(700);
  await shot('paid');
  await page.locator('[data-target="syntax-slot"]').waitFor();
  await page.waitForTimeout(500);
  await shot('syntax');
  await fillGaps(page);
  await page.waitForTimeout(120);
  await shot('snapped');
  await page.locator('[data-target="run-tests"]').click();
  await page.waitForTimeout(420);
  await shot('testing');
  await page.locator('[data-target="deliver"]').click({ timeout: 8000 });
  await page.waitForTimeout(900);
  await shot('delivered');
  await page.waitForTimeout(1900);
  await shot('receipt');
  console.log(`first contract took ${((Date.now() - started) / 1000).toFixed(1)}s including pauses`);
  await page.locator('[data-target="next-contract"]').click();
  await page.waitForTimeout(600);
  await shot('board');
  await page.locator('[data-target="accept"]').first().click();
  await page.waitForTimeout(1500);
  await shot('second-contract');
  await browser.close();
});
process.exit();
