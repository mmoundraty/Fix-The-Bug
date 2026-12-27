// Browser scripts bring their own server: it starts for the run, one run at a time, and is gone afterwards.
// Nothing is left behind to eat memory. A server that is already up (`npm run dev`) is used as it is.
import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { startLocalDb } from './db';
import { ROOT, usesLocalDb } from './env';

const LOCK = path.join(ROOT, '.data', 'browser.lock');
const base = process.env.BASE_URL ?? 'http://localhost:3000';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Something else may live at this address, too. */
const answers = () => fetch(`${base}/api/health`, { signal: AbortSignal.timeout(2500) }).then(async (r) => (await r.json()).ok === true).catch(() => false);
const alive = (pid: number) => {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
};
/** Process ids are used again. Before one from an old lock is waited for or stopped, this tells who has it now. */
const commandLine = (pid: number) =>
  String(
    (process.platform === 'win32'
      ? spawnSync('powershell', ['-NoProfile', '-Command', `(Get-CimInstance Win32_Process -Filter ProcessId=${pid}).CommandLine`])
      : spawnSync('ps', ['-o', 'args=', '-p', String(pid)])
    ).stdout,
  );
const stop = (pid: number) => (process.platform === 'win32' ? spawnSync('taskkill', ['/pid', String(pid), '/t', '/f']) : process.kill(pid));

/** Waits for whoever is using a browser right now. A lock whose owner died is cleaned up, along with its server. */
async function takeTurn(): Promise<void> {
  mkdirSync(path.dirname(LOCK), { recursive: true });
  for (let told = false; ; await sleep(400)) {
    try {
      return writeFileSync(LOCK, JSON.stringify({ owner: process.pid }), { flag: 'wx' });
    } catch {
      let held: { owner?: number; server?: number } = {};
      try {
        held = JSON.parse(readFileSync(LOCK, 'utf8'));
      } catch {
        continue; // being written or removed at this very moment
      }
      if (held.owner && alive(held.owner) && (told || commandLine(held.owner).includes('tsx'))) {
        if (!told) console.log('waiting for another script to finish');
        told = true;
        continue;
      }
      if (held.server && commandLine(held.server).includes('next')) stop(held.server);
      rmSync(LOCK, { force: true });
    }
  }
}

/** For other heavy work that should not run next to a browser. */
export async function oneAtATime(run: () => Promise<void>): Promise<void> {
  await takeTurn();
  try {
    await run();
  } finally {
    rmSync(LOCK, { force: true });
  }
}

/** `mode` start serves the last `npm run build`, with the lab pages open. */
export async function withServer<T>(run: (base: string) => Promise<T>, { mode = 'dev', limitMs = 8 * 60_000 }: { mode?: 'dev' | 'start'; limitMs?: number } = {}): Promise<T> {
  await takeTurn();
  let next: ChildProcess | undefined;
  const leave = () => {
    if (next?.pid) stop(next.pid);
    rmSync(LOCK, { force: true });
  };
  const limit = setTimeout(() => {
    console.error('gave up: the run took too long');
    leave();
    process.exit(2);
  }, limitMs);
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => (leave(), process.exit(130)));
  try {
    if (!(await answers())) {
      if (usesLocalDb()) await startLocalDb();
      next = spawn(process.execPath, [path.join(ROOT, 'node_modules/next/dist/bin/next'), mode, '--port', new URL(base).port || '3000'], {
        cwd: ROOT, stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, ALLOW_HTTP: '1', LAB: '1' },
      });
      next.stderr!.on('data', (d) => process.stderr.write(`[server] ${d}`));
      writeFileSync(LOCK, JSON.stringify({ owner: process.pid, server: next.pid }));
      while (!(await answers())) {
        if (next.exitCode !== null) throw new Error(`the server stopped with code ${next.exitCode}`);
        await sleep(250);
      }
    }
    return await run(base);
  } finally {
    clearTimeout(limit);
    leave();
  }
}
