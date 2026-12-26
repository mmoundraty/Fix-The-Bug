// Type check, showing only the files you name. Waits its turn: it is as heavy as a browser run.
//   npx tsx scripts/typecheck.ts puzzles/spaghetti minigames/spaghetti
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { ROOT } from './env';
import { oneAtATime } from './server';

const parts = process.argv.slice(2);
await oneAtATime(async () => {
  const { stdout } = spawnSync(process.execPath, [path.join(ROOT, 'node_modules/typescript/bin/tsc'), '--noEmit'], { cwd: ROOT, encoding: 'utf8' });
  const mine = stdout.split('\n').filter((line) => /error TS/.test(line) && (!parts.length || parts.some((p) => line.includes(p))));
  console.log(mine.length ? mine.join('\n') : 'types are fine');
  process.exitCode = mine.length ? 1 : 0;
});
