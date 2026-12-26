// Plays one minigame in the lab with real pointer input and saves before / after screenshots.
//   npx tsx scripts/lab.ts duplicate outDir [difficulties=1,3,5] [seeds=1,2] [sizes=1440x900,390x844]
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import type { BugType } from '../src/game/config/bugs';
import { CONTRACTS } from '../src/game/config/contracts';
import { puzzleFor } from '../src/game/puzzles';
import { createRng } from '../src/game/rng';
import { SOLVERS } from '../tests/e2e/solvers';
import { withServer } from './server';

const [type = 'corruption', out = 'shots', ds = '1,3,5', seeds = '1,2', sizes = '1440x900,390x844'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
let bad = 0;
await withServer(async (base) => {
  const browser = await chromium.launch({ channel: 'chrome' });
  await Promise.all(
    sizes.split(',').map(async (size) => {
      const [width, height] = size.split('x').map(Number);
      const page = await browser.newPage({ viewport: { width: width!, height: height! } });
      page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(`[${m.type()}]`, m.text().slice(0, 400)));
      page.on('pageerror', (e) => console.log('[pageerror]', e.stack?.slice(0, 600)));
      for (const d of ds.split(',').map(Number))
        for (const seed of seeds.split(',').map(Number)) {
          await page.goto(`${base}/lab/minigames?type=${type}&d=${d}&seed=${seed}`);
          const root = page.locator('[data-lab]');
          await root.waitFor();
          await page.waitForTimeout(700);
          const name = `${out}/${type}-d${d}-s${seed}-${width}`;
          await page.screenshot({ path: `${name}-a.png` });
          const puzzle = puzzleFor(type as BugType);
          const spec = puzzle.generate(createRng(seed), d, CONTRACTS.todo.words);
          try {
            await SOLVERS[type as BugType](page, root, spec, puzzle.solve(spec));
          } catch (error) {
            console.log(name, 'solver failed:', (error as Error).message.slice(0, 300));
          }
          await page.waitForTimeout(450);
          await page.screenshot({ path: `${name}-b.png` });
          const verdict = (await page.locator('[data-verdict]').textContent()) ?? '';
          if (!verdict.includes(' valid')) bad++;
          console.log(`d${d} seed ${seed} ${size}: ${verdict}`);
        }
    }),
  );
  await browser.close();
});
process.exit(bad ? 1 : 0);
