// Local PostgreSQL without Docker: real Postgres binaries from npm, data in .data/pg.
//   tsx scripts/db.ts start | stop | setup | reset | migrate [--name what_changed]
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import pg from 'pg';
import { LOCAL_PG_PORT, ROOT, localUrl, usesLocalDb } from './env';

const DATA = path.join(ROOT, '.data', 'pg');

async function binaries(): Promise<{ initdb: string; pg_ctl: string }> {
  const os = process.platform === 'win32' ? 'windows' : process.platform;
  return import(`@embedded-postgres/${os}-${process.arch}`);
}

async function canConnect(): Promise<boolean> {
  const client = new pg.Client({ connectionString: localUrl('postgres'), connectionTimeoutMillis: 1500 });
  try {
    await client.connect();
    await client.end();
    return true;
  } catch {
    return false;
  }
}

export async function startLocalDb(): Promise<void> {
  if (await canConnect()) return;
  const { initdb, pg_ctl } = await binaries();
  if (!existsSync(path.join(DATA, 'PG_VERSION'))) {
    mkdirSync(path.dirname(DATA), { recursive: true });
    execFileSync(initdb, ['-D', DATA, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C'], { stdio: 'ignore' });
  }
  // Loopback only: this database uses trust auth and must never be reachable from the network.
  spawnSync(pg_ctl, ['-D', DATA, '-l', path.join(DATA, 'server.log'), '-o', `-p ${LOCAL_PG_PORT} -h 127.0.0.1`, '-W', 'start'], {
    stdio: 'ignore',
  });
  // Usually a second. After a crash or a power cut it checks all its files first, which can take most of a minute.
  for (let i = 0; i < 360; i++) {
    if (await canConnect()) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Local Postgres did not start. See ${path.join(DATA, 'server.log')}`);
}

async function stopLocalDb(): Promise<void> {
  const { pg_ctl } = await binaries();
  spawnSync(pg_ctl, ['-D', DATA, '-m', 'fast', 'stop'], { stdio: 'ignore' });
}

export async function createDatabase(name: string, { drop = false } = {}): Promise<void> {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error(`Bad database name: ${name}`);
  const client = new pg.Client({ connectionString: localUrl('postgres') });
  await client.connect();
  try {
    if (drop) await client.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
    if (!rowCount) await client.query(`CREATE DATABASE ${name}`);
  } finally {
    await client.end();
  }
}

const PRISMA = path.join(ROOT, 'node_modules/prisma/build/index.js');
// Both variables: DIRECT_URL wins wherever Prisma connects by itself, and in a .env it may well be production.
const run = (args: string[], url: string) =>
  execFileSync(process.execPath, args, { cwd: ROOT, stdio: 'inherit', env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url } });

/** Applies migrations and seeds reference data. Safe to run repeatedly. */
export function migrateAndSeed(url: string): void {
  run([PRISMA, 'migrate', 'deploy'], url);
  run(['--import', 'tsx', path.join(ROOT, 'prisma/seed.ts')], url);
}

async function main(command?: string, ...args: string[]) {
  if (!usesLocalDb()) throw new Error('DATABASE_URL is not the local database; these commands only manage the local one.');
  const name = new URL(process.env.DATABASE_URL!).pathname.slice(1);
  switch (command) {
    case 'start':
      await startLocalDb();
      return console.log(`Postgres ready on 127.0.0.1:${LOCAL_PG_PORT}`);
    case 'stop':
      return stopLocalDb();
    case 'setup':
    case 'reset':
      await startLocalDb();
      await createDatabase(name, { drop: command === 'reset' });
      return migrateAndSeed(process.env.DATABASE_URL!);
    case 'migrate':
      await startLocalDb();
      return run([PRISMA, 'migrate', 'dev', ...args], process.env.DATABASE_URL!);
    default:
      throw new Error('Usage: tsx scripts/db.ts start|stop|setup|reset|migrate');
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main(...process.argv.slice(2)).catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
