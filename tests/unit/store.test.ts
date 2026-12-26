import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { specFor } from '@/game/engine/project';
import type { Command } from '@/game/engine/schema';
import { toSnapshot } from '@/game/engine/snapshot';
import { puzzleFor } from '@/game/puzzles';
import { GameError } from '@/game/types';
import { Table } from './helpers';

type Store = typeof import('@/stores/game');

/** The browser's store talking to the real engine, over a network the test controls. */
async function browser(table = new Table()) {
  vi.resetModules();
  const sent: string[] = [];
  /** Set to hold back or replace the answer to one kind of command. */
  const net: { slow: Record<string, number>; fail: Set<string> } = { slow: {}, fail: new Set() };
  vi.stubGlobal('document', { hidden: false });
  vi.stubGlobal('fetch', async (url: string, init: { body: string }) => {
    const command = JSON.parse(init.body) as Command | { type: 'guest' };
    sent.push(command.type);
    let answer: Response;
    if (command.type === 'guest') answer = Response.json({ account: { email: null, isGuest: true } });
    else if (net.fail.has(command.type)) answer = Response.json({ error: { code: 'server', message: 'Broken.' } }, { status: 500 });
    else {
      try {
        const events = table.do(command);
        answer = Response.json({ snapshot: toSnapshot(table.world, table.now), events });
      } catch (error) {
        if (!(error instanceof GameError)) throw error;
        answer = Response.json({ error: { code: error.code, message: error.message } }, { status: 409 });
      }
    }
    const wait = net.slow[command.type];
    delete net.slow[command.type];
    if (wait) await new Promise((r) => setTimeout(r, wait));
    return answer;
  });
  const store: Store = await import('@/stores/game');
  const money = () => store.useGame.getState().snap.player.money;
  /** Lets `ms` pass for the browser and for the server. */
  const pass = async (ms: number) => {
    table.wait(ms);
    await vi.advanceTimersByTimeAsync(ms);
  };
  return { store, table, sent, net, money, pass };
}
/** Somebody further into the game, whose page has just loaded. */
async function veteran(level: number) {
  const table = new Table().promote(level, 1e6);
  const b = await browser(table);
  b.store.hydrate(toSnapshot(table.world, table.now), null);
  return b;
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('a first visit', () => {
  it('sends nothing until the player touches something, then everything in order', async () => {
    const { store, sent, pass } = await browser();
    const contract = store.currentContract(store.useGame.getState())!;
    // The first bug opens by itself, before anybody is there.
    store.openBugAt(contract, contract.bugs[0]!);
    await pass(60_000);
    expect(sent).toEqual([]);
    expect(store.useGame.getState().live).toBe(false);

    store.touch();
    await pass(100);
    expect(sent).toEqual(['guest', 'sync', 'claim']);
    expect(store.useGame.getState().live).toBe(true);
    expect(store.useGame.getState().openBug).toBe(0);
  });
});

it('counts a repair even when the bug was put back while it was being finished', async () => {
  const { store, table, sent, pass } = await browser();
  store.touch();
  await pass(100);
  const contract = store.currentContract(store.useGame.getState())!;
  const bug = contract.bugs[0]!;
  store.openBugAt(contract, bug);
  await pass(5000);
  // Escape in mid-stroke, another tab, a second finger: the last piece still lands.
  store.closeBug();
  void store.repairBug(contract, bug, puzzleFor(bug.type).solve(specFor(contract, bug)));
  await pass(100);
  await pass(5000);
  expect(sent.slice(0, 6)).toEqual(['guest', 'sync', 'claim', 'release', 'claim', 'repair']);
  expect(table.world.player.stats.handFixes).toBe(1);
  expect(store.useGame.getState().toasts).toEqual([]);
});

describe('talking to the server', () => {
  it('never lets an old answer replace a newer one', async () => {
    const { store, net, money, pass } = await veteran(20);
    // Refused, so the page asks for the truth. That answer is on its way for a long time.
    net.slow.sync = 5000;
    void store.send({ type: 'buy_equipment', key: 'coffee', tier: 3 }, { quiet: true });
    await pass(10);
    void store.send({ type: 'buy_equipment', key: 'coffee', tier: 1 });
    await pass(10_000);
    expect(store.useGame.getState().snap.equipment.coffee).toBe(1);
    expect(money()).toBeLessThan(1e6);
  });

  it('keeps checking in after the server had a bad moment', async () => {
    const { store, sent, net, pass } = await veteran(5);
    net.fail.add('sync');
    void store.send({ type: 'sync' }, { quiet: true });
    await pass(100);
    net.fail.clear();
    sent.length = 0;
    await pass(30_000);
    expect(sent).toContain('sync');
  });

  it('waits for a call to run out instead of asking all the time', async () => {
    const { store, table, sent, pass } = await veteran(20);
    table.world.player.nextHotfixAt = table.now;
    void store.send({ type: 'sync' }, { quiet: true });
    await pass(100);
    const call = store.useGame.getState().snap.player.hotfix!;
    expect(call).not.toBeNull();
    sent.length = 0;
    // On offer: the usual check-in every 25 seconds.
    await pass(60_000);
    expect(sent.length).toBeLessThanOrEqual(3);
    // Taken: still nothing to hurry for.
    void store.send({ type: 'take_hotfix', id: call.id });
    await pass(100);
    sent.length = 0;
    await pass(60_000);
    expect(sent.length).toBeLessThanOrEqual(3);
    // Nobody fixed it: it is gone soon after it ran out.
    await pass(125_000);
    expect(store.useGame.getState().snap.player.hotfix).toBeNull();
  });
});

it('shows a streak for exactly as long as the server keeps it', async () => {
  const { store, table } = await veteran(60);
  const { id } = table.world.contracts.find((c) => c.status === 'offered')!;
  table.do({ type: 'accept', contractId: id });
  const open = () => table.contract(id).bugs.filter((b) => b.status === 'open');
  for (let i = 0; i < 2; i++) table.fix(table.contract(id), open()[0]!);
  const { world, now } = table;
  const kinds = [...new Map(open().map((b) => [b.type, b])).values()];
  expect(kinds.length).toBeGreaterThan(1);
  for (const bug of kinds) {
    const state = { snap: toSnapshot(world, now), contractId: id, openBug: bug.index };
    const ends = store.comboEnds(state);
    for (const [at, combo] of [[ends - 1, 3], [ends + 1, 1]] as const) {
      expect(store.comboNow(state, at), `${bug.type} on screen`).toBe(combo === 3 ? 2 : 0);
      Object.assign(table, { world, now });
      table.fix(table.contract(id), bug, at - now);
      expect(table.world.player.combo, `${bug.type} on the server`).toBe(combo);
    }
  }
});
