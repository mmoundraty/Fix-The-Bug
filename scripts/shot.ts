// Screenshots of the running game. Each argument is one shot, its fields separated by "|":
//   npx tsx scripts/shot.ts "out=a.png" "route=lab/office|out=b.png|size=390x844" "stage=level=30|nav=team|click=css=.badge|out=c.png"
// Fields: out, route (default: the game), size (1440x900), wait in ms after everything else (900), crop (selector),
// stage (arguments for scripts/stage.ts: play as somebody further into the game), nav (menu items to press, comma separated),
// click (selectors to press, separated by " >> "), touch=1, scale (device pixels, 1), motion=reduce.
// Write routes without a leading slash: Git Bash rewrites "/lab" into a Windows path.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { withServer } from './server';

const jobs = process.argv.slice(2).map((arg) => Object.fromEntries(arg.split('|').map((field) => [field.slice(0, field.indexOf('=')), field.slice(field.indexOf('=') + 1)])) as Record<string, string | undefined>);
const players = new Map<string, string>();
/** The same stage description is one player, so later shots continue where earlier ones left off. */
const player = (stage: string) => {
  if (!players.has(stage)) players.set(stage, execFileSync('node', ['--import', 'tsx', 'scripts/stage.ts', ...stage.split(' ')], { encoding: 'utf8' }).trim());
  return players.get(stage)!;
};

await withServer(async (base) => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const { out = 'shot.png', route = '.', size = '1440x900', wait = '900', crop, stage, nav, click, touch, scale = '1', motion } of jobs) {
      const [width, height] = size.split('x').map(Number);
      const context = await browser.newContext({ viewport: { width: width!, height: height! }, deviceScaleFactor: Number(scale), hasTouch: Boolean(touch), reducedMotion: motion === 'reduce' ? 'reduce' : 'no-preference' });
      if (stage) await context.addCookies([{ name: 'ftb_session', value: player(stage), url: base }]);
      const page = await context.newPage();
      page.on('console', (m) => m.type() === 'error' && console.log('[console]', m.text().slice(0, 400)));
      page.on('pageerror', (e) => console.log('[pageerror]', (e.stack ?? e.message).slice(0, 500)));
      try {
        await page.goto(new URL(route, `${base}/`).href, { waitUntil: 'load', timeout: 90_000 });
        if (nav || click) await page.waitForTimeout(700);
        for (const item of nav?.split(',') ?? []) {
          await page.locator(`[data-nav="${item}"]:visible`).first().click();
          await page.waitForTimeout(400);
        }
        for (const target of click?.split(' >> ') ?? []) {
          await page.locator(target).first().click({ timeout: 8000 });
          await page.waitForTimeout(400);
        }
        await page.waitForTimeout(Number(wait));
      } catch (error) {
        console.log(`[${out}]`, (error as Error).message.slice(0, 300));
      }
      mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
      await (crop ? page.locator(crop).first() : page).screenshot({ path: out });
      console.log('saved', out);
      await context.close();
    }
  } finally {
    await browser.close();
  }
});
process.exit();
