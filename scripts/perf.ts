// Measures the production build in Chrome: first load, scrubbing, and what the game costs while nothing is touched.
//   npm run build && npx tsx scripts/perf.ts
import { execFileSync } from 'node:child_process';
import { chromium, type CDPSession, type Page } from '@playwright/test';
import { withServer } from './server';

const frames = (page: Page) => page.evaluate(`window.__f = []; (() => { let last = performance.now(); const step = (t) => { window.__f.push(t - last); last = t; window.__raf = requestAnimationFrame(step); }; requestAnimationFrame(step); })()`);
const report = async (page: Page) => {
  const f = ((await page.evaluate('cancelAnimationFrame(window.__raf), window.__f')) as number[]).slice(2).sort((a, b) => a - b);
  return `median ${f[f.length >> 1]!.toFixed(1)} ms, 95% under ${f[Math.floor(f.length * 0.95)]!.toFixed(1)} ms, worst ${f.at(-1)!.toFixed(1)} ms (${f.length} frames)`;
};
/** Share of the main thread in use over a few seconds. */
async function busy(cdp: CDPSession, page: Page, ms = 5000) {
  const read = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  const a = await read();
  await page.waitForTimeout(ms);
  const b = await read();
  return `${(((b.TaskDuration! - a.TaskDuration!) / (ms / 1000)) * 100).toFixed(1)}% of the main thread, heap ${(b.JSHeapUsedSize! / 1e6).toFixed(0)} MB`;
}

await withServer(async (base) => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const visit = async (slow: number, stage?: string) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    if (stage) await context.addCookies([{ name: 'ftb_session', value: execFileSync('node', ['--import', 'tsx', 'scripts/stage.ts', stage], { encoding: 'utf8' }).trim(), url: base }]);
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Performance.enable');
    await cdp.send('Network.enable');
    if (slow > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
    let bytes = 0;
    cdp.on('Network.loadingFinished', (e) => (bytes += e.encodedDataLength));
    return { page, cdp, context, bytes: () => `${(bytes / 1000).toFixed(0)} KB` };
  };
  for (const slow of [1, 4]) {
    const { page, context, bytes } = await visit(slow);
    const start = Date.now();
    await page.goto(base);
    const block = page.locator('[data-target="corruption"]');
    await block.waitFor();
    console.log(`first visit, CPU ${slow}x slower: playable after ${Date.now() - start} ms, ${bytes()} so far`);
    await page.waitForTimeout(1500);
    console.log(`  everything loaded: ${bytes()}`);
    const b = (await block.boundingBox())!;
    await page.mouse.move(b.x + 5, b.y + 20);
    await page.mouse.down();
    await frames(page);
    for (let i = 0; i < 90; i++) {
      await page.mouse.move(b.x + (b.width * (i % 30)) / 30, b.y + 15 + Math.floor(i / 30) * 25);
      await page.waitForTimeout(12);
    }
    console.log(`  scrubbing: ${await report(page)}`);
    await context.close();
  }
  for (const stage of ['level=30', 'level=95']) {
    const { page, cdp, context } = await visit(1, stage);
    await page.goto(base);
    await page.locator('[data-nav="office"]:visible').waitFor();
    await page.waitForTimeout(2500);
    console.log(`${stage}, code screen untouched: ${await busy(cdp, page)}`);
    await page.locator('[data-nav="office"]:visible').click();
    await page.waitForTimeout(1500);
    console.log(`${stage}, office untouched: ${await busy(cdp, page)}`);
    await context.close();
  }
  await browser.close();
}, { mode: 'start' });
process.exit();
