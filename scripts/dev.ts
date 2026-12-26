// `npm run dev`: one command from a fresh clone to a running game.
//   tsx scripts/dev.ts            development server
//   tsx scripts/dev.ts preview    production build served locally (run `npm run build` first)
import { spawn } from 'node:child_process';
import path from 'node:path';
import { createDatabase, migrateAndSeed, startLocalDb } from './db';
import { ROOT, usesLocalDb } from './env';

const preview = process.argv[2] === 'preview';
if (usesLocalDb()) {
  console.log('Starting the local database...');
  await startLocalDb();
  await createDatabase(new URL(process.env.DATABASE_URL!).pathname.slice(1));
  migrateAndSeed(process.env.DATABASE_URL!);
}
const next = spawn(process.execPath, [path.join(ROOT, 'node_modules/next/dist/bin/next'), preview ? 'start' : 'dev'], {
  cwd: ROOT,
  stdio: 'inherit',
  // A local preview is plain http, where browsers drop `secure` cookies.
  env: { ...process.env, ...(preview ? { ALLOW_HTTP: '1' } : {}) },
});
next.on('exit', (code) => process.exit(code ?? 0));
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => next.kill(signal));
