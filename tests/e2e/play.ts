// Whole contracts, played with real pointer input. The page's own session is asked what is broken; the solvers act out the answer.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { type BrowserContext, type Page, expect } from '@playwright/test';
import { specFor } from '../../src/game/engine/project';
import type { Command } from '../../src/game/engine/schema';
import { puzzleFor } from '../../src/game/puzzles';
import type { Contract, Snapshot } from '../../src/game/types';
import { SOLVERS } from './solvers';

/** Collects everything the browser complains about. Lost connections are expected where a test cuts the network. */
export function complaints(page: Page): string[] {
  const list: string[] = [];
  page.on('console', (m) => m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED/.test(m.text()) && list.push(m.text()));
  page.on('pageerror', (e) => list.push(e.stack ?? e.message));
  return list;
}

/** Signs a context in as somebody further into the game. See scripts/stage.ts. */
export async function stage(context: BrowserContext, ...args: string[]): Promise<void> {
  const { stdout } = await promisify(execFile)(process.execPath, ['--import', 'tsx', 'scripts/stage.ts', ...args]);
  await context.addCookies([{ name: 'ftb_session', value: stdout.trim(), url: process.env.BASE_URL! }]);
}

export async function snapshot(page: Page): Promise<Snapshot> {
  const response = await page.request.post('/api/game', { data: { type: 'sync' } });
  expect(response.ok()).toBe(true);
  return ((await response.json()) as { snapshot: Snapshot }).snapshot;
}

/** Changes what the page is told about every contract. Which bugs somebody gets is luck, and some tests need a certain kind. */
export async function retell(page: Page, change: (snap: Snapshot) => void): Promise<void> {
  await page.route('**/api/game', async (route) => {
    const response = await route.fetch();
    const json = (await response.json()) as { snapshot?: Snapshot };
    if (json.snapshot) change(json.snapshot);
    await route.fulfill({ response, json });
  });
}

/** Sends a command past the page, and again for as long as the server finds it too early. */
async function order(page: Page, command: Command): Promise<void> {
  for (;;) {
    const response = await page.request.post('/api/game', { data: command });
    if (response.ok()) return;
    const { error } = (await response.json()) as { error: { message: string; retryMs?: number } };
    if (!error.retryMs) throw new Error(error.message);
    await page.waitForTimeout(error.retryMs + 30);
  }
}

/** Repairs the first contract on the desk past the page, as another tab would. */
export async function repairAll(page: Page): Promise<Contract> {
  const find = async () => (await snapshot(page)).contracts.find((c) => c.status === 'active')!;
  const contract = await find();
  for (const bug of contract.bugs) {
    const at = { contractId: contract.id, bugId: bug.id };
    await order(page, { type: 'claim', ...at });
    await order(page, { type: 'repair', ...at, solution: puzzleFor(bug.type).solve(specFor(contract, bug)) });
  }
  return find();
}

export const isKnown = async (page: Page) => (await page.context().cookies()).some((c) => c.name === 'ftb_session');
/** A newcomer does not exist on the server before their first touch, so there is nobody to ask about until then. */
async function arrive(page: Page): Promise<void> {
  if (await isKnown(page)) return;
  await page.locator('[data-bug]').first().waitFor();
  await page.mouse.click(5, 5);
  await expect.poll(() => isKnown(page)).toBe(true);
}

/** Repairs the open bug, or opens the next one. Returns the kind that was repaired. */
async function step(page: Page): Promise<string | null> {
  const open = page.locator('[data-bug][data-state="open"]').first();
  if (!(await open.count())) return null;
  const key = (await open.getAttribute('data-bug'))!;
  const [seed, index] = key.split(':').map(Number);
  const snap = await snapshot(page);
  const contract = snap.contracts.find((c) => c.seed === seed);
  const bug = contract?.bugs.find((b) => b.index === index);
  if (!contract || !bug || bug.status !== 'open') return null;
  const spec = specFor(contract, bug);
  const root = page.locator(`[data-bug="${key}"]`);
  // The bench folds open and scrolls into view; a hand waits for it to stand still.
  for (let before = '', now = '-'; before !== now; await page.waitForTimeout(250)) [before, now] = [now, JSON.stringify(await root.boundingBox())];
  await SOLVERS[bug.type](page, root, spec, puzzleFor(bug.type).solve(spec));
  // Repaired, or no longer on screen: after the last one in a file the game goes on to the next.
  await expect(page.locator(`[data-bug="${key}"][data-state="open"]`)).toHaveCount(0, { timeout: 12_000 });
  return bug.type;
}

/** Plays the contract on screen from wherever it is to the receipt. Returns the kinds of bugs repaired by hand. */
export async function playContract(page: Page): Promise<string[]> {
  const fixed: string[] = [];
  await arrive(page);
  for (let i = 0; i < 90; i++) {
    if (await page.locator('[data-target="next-contract"]').count()) return fixed;
    const done = await step(page);
    if (done) fixed.push(done);
    const go = page.locator('[data-target="deliver"], [data-target="run-tests"], [data-target="next-bug"]').first();
    if ((await go.count()) && (await go.isEnabled()) && !(await page.locator('[data-bug][data-state="open"]').count())) await go.click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(350);
  }
  throw new Error(`The contract never finished. Repaired: ${fixed.join(', ')}`);
}
