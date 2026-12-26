import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Command } from '@/game/engine/schema';
import { toSnapshot } from '@/game/engine/snapshot';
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
