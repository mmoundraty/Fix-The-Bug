// The browser tests, against a production build and an empty database of their own.
//   npm run test:e2e                      build, then everything
//   npm run test:e2e -- --no-build lab    reuse the last build, only files matching "lab"
import { spawnSync } from 'node:child_process';
import path from 'node:path';

process.env.DATABASE_URL = `postgresql://postgres@127.0.0.1:${process.env.LOCAL_PG_PORT ?? 54329}/fixthebug_e2e`;
process.env.BASE_URL = 'http://localhost:3100';
const { ROOT } = await import('./env');
const { createDatabase, migrateAndSeed, startLocalDb } = await import('./db');
const { oneAtATime, withServer } = await import('./server');

const args = process.argv.slice(2);
const node = (file: string, ...rest: string[]) => spawnSync(process.execPath, [path.join(ROOT, 'node_modules', file), ...rest], { cwd: ROOT, stdio: 'inherit' }).status ?? 1;
if (!args.includes('--no-build'))
  await oneAtATime(async () => {
    if (node('next/dist/bin/next', 'build')) process.exitCode = 1;
  });
if (process.exitCode) process.exit();
await startLocalDb();
await createDatabase('fixthebug_e2e', { drop: true });
migrateAndSeed(process.env.DATABASE_URL);
const { spawn } = await import('node:child_process');
const code = await withServer(
  () => new Promise<number>((done) => spawn(process.execPath, [path.join(ROOT, 'node_modules/@playwright/test/cli.js'), 'test', ...args.filter((a) => a !== '--no-build')], { cwd: ROOT, stdio: 'inherit' }).on('exit', (c) => done(c ?? 1))),
  { mode: 'start', limitMs: 15 * 60_000 },
);
process.exit(code);
