import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EQUIPMENT } from '@/game/config/equipment';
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
  /** Set to hold back or replace the answer to one kind of command. `lose` and `cut` happen once, after the server has done its work. */
  const net = { slow: {} as Record<string, number>, fail: new Set<string>(), lose: new Set<string>(), cut: new Set<string>() };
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
    if (net.lose.delete(command.type)) throw new TypeError('Failed to fetch');
    return net.cut.delete(command.type) ? new Response('{"snap') : answer;
  });
  const store: Store = await import('@/stores/game');
  const flow = await import('@/features/debugging/flow');
  const money = () => store.useGame.getState().snap.player.money;
  /** Lets `ms` pass for the browser and for the server. */
  const pass = async (ms: number) => {
    table.wait(ms);
    await vi.advanceTimersByTimeAsync(ms);
  };
  return { store, flow, table, sent, net, money, pass };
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

describe('finding the way around', () => {
  /** Two contracts on the desk, the first one open. */
  async function twoJobs() {
    const b = await veteran(30);
    b.table.world.equipment.monitor = 1;
    const offers = b.table.world.contracts.filter((c) => c.status === 'offered' && c.kind === 'standard').slice(0, 2);
    for (const { id } of offers) await Promise.all([b.store.send({ type: 'accept', contractId: id }), b.pass(50)]);
    const [first, second] = offers.map((c) => c.id) as [string, string];
    b.store.openContract(first);
    const state = () => b.store.useGame.getState();
    return { ...b, first, second, state };
  }

  it('goes on with the other contract once the open one is gone', async () => {
    const { store, first, second, state, pass } = await twoJobs();
    void store.send({ type: 'abandon', contractId: first });
    await pass(100);
    expect(state()).toMatchObject({ contractId: null, screen: 'office' });
    store.goTo('workspace');
    expect(state()).toMatchObject({ contractId: second, screen: 'workspace' });
  });

  it('keeps the puzzle in hand when the player goes where they already are', async () => {
    const { store, first, second, state, sent, pass } = await twoJobs();
    const bug = store.currentContract(state())!.bugs[0]!;
    store.openBugAt(store.currentContract(state())!, bug);
    await pass(100);
    sent.length = 0;
    store.openOverlay('shop');
    store.goTo('workspace');
    store.openOverlay('contracts');
    store.openContract(first);
    expect(state()).toMatchObject({ openBug: bug.index, overlay: null });
    await pass(100);
    expect(sent).toEqual([]);
    store.openContract(second);
    expect(state().openBug).toBeNull();
    await pass(100);
    expect(sent).toEqual(['release']);
  });

  it('puts away what lies on top when the player goes somewhere else', async () => {
    const { store, first, state } = await twoJobs();
    for (const leave of [() => store.goTo('office'), () => store.goTo('workspace'), () => store.openContract(first)]) {
      store.useGame.setState({ urgent: {} as never, receipt: { contract: store.currentContract(state())!, result: null, levels: [] }, away: {} as never });
      leave();
      expect(state()).toMatchObject({ urgent: null, receipt: null, away: null });
    }
  });

  it('does not move on by itself once the player has moved on', async () => {
    const { store, flow, first, second, state, pass } = await twoJobs();
    const contract = store.currentContract(state())!;
    const elsewhere = contract.bugs.find((b) => b.fileIndex !== 0) ?? contract.bugs[1]!;
    for (const [leave, back] of [
      [() => store.openContract(second), () => store.openContract(first)],
      [() => store.goTo('office'), () => store.goTo('workspace')],
      [() => store.openOverlay('shop'), () => store.openOverlay(null)],
    ] as const) {
      store.openFile(0);
      flow.goLater(contract, elsewhere, 500);
      leave();
      await pass(600);
      expect(state().openBug).toBeNull();
      back();
    }
    store.openFile(0);
    flow.goLater(contract, elsewhere, 500);
    await pass(600);
    expect(state().openBug).toBe(elsewhere.index);
  });

  it('never picks a bug whose patch waits for a verdict, nor one an agent is on', async () => {
    const { store, flow, state } = await twoJobs();
    const contract = store.currentContract(state())!;
    const [a, b, ...rest] = contract.bugs;
    const job = (bugId: string, status: 'active' | 'review') => ({ bugId, status, contractId: contract.id }) as never;
    store.useGame.setState((s) => ({ snap: { ...s.snap, jobs: [job(a!.id, 'review'), job(b!.id, 'active')] } }));
    const picked = flow.nextBug(contract, { fileIndex: 0, index: -1 })!;
    expect(rest.map((x) => x.index)).toContain(picked.index);
  });

  it('lets go of a bug that an agent has finished in the meantime', async () => {
    const { store, table, first, state, pass } = await twoJobs();
    const bug = store.currentContract(state())!.bugs[0]!;
    store.openBugAt(store.currentContract(state())!, bug);
    await pass(100);
    Object.assign(table.contract(first).bugs.find((b) => b.id === bug.id)!, { status: 'fixed', fixedBy: 'an agent' });
    void store.send({ type: 'sync' });
    await pass(100);
    expect(state().openBug).toBeNull();
  });
});

describe('a delivery', () => {
  /** The opening contract, repaired and tested. One more command and it is delivered. */
  async function finished() {
    const table = new Table();
    const { id } = table.active[0]!;
    for (const bug of table.active[0]!.bugs) table.fix(table.contract(id), bug);
    table.do({ type: 'run_tests', contractId: id });
    const b = await browser(table);
    b.store.hydrate(toSnapshot(table.world, table.now), null);
    const state = () => b.store.useGame.getState();
    return { ...b, contract: b.store.currentContract(state())!, state };
  }

  it('is on the receipt with the levels it brought', async () => {
    const { store, contract, state, pass } = await finished();
    store.deliver(contract);
    expect(state().receipt).toMatchObject({ contract: { id: contract.id }, result: null });
    await pass(100);
    expect(state().receipt).toMatchObject({ result: { contractId: contract.id, by: 'player' }, levels: [2] });
    expect(state()).toMatchObject({ contractId: null, screen: 'office' });
  });

  it('leaves no empty receipt behind when its answer got lost', async () => {
    const { store, contract, state, table, net, pass } = await finished();
    net.lose.add('deliver');
    store.deliver(contract);
    await pass(5000);
    expect(table.world.player.stats.contracts).toBe(1);
    expect(state().snap.player.stats.contracts).toBe(1);
    expect(state().receipt).toBeNull();
  });

  it('does not come back when the player has already left the receipt', async () => {
    const { store, contract, state, net, pass } = await finished();
    net.slow.deliver = 2000;
    store.deliver(contract);
    await pass(100);
    store.goTo('office', 'contracts');
    await pass(5000);
    expect(state()).toMatchObject({ receipt: null, screen: 'office', overlay: 'contracts' });
    expect(state().snap.player.stats.contracts).toBe(1);
  });

  it('by the team opens a receipt only for the contract on screen', async () => {
    for (const watching of [true, false]) {
      const b = await veteran(60);
      const { id } = b.table.world.contracts.find((c) => c.status === 'offered')!;
      await Promise.all([b.store.send({ type: 'accept', contractId: id }), b.pass(50)]);
      b.store.openContract(id);
      if (!watching) b.store.openOverlay('shop');
      // The conductor sends off whatever is green.
      b.table.world.player.money = 1e12;
      b.table.do({ type: 'hire', agentType: 'orchestrator', agentId: b.table.uuid() });
      const contract = b.table.contract(id);
      for (const bug of contract.bugs) bug.status = 'fixed';
      contract.green = true;
      void b.store.send({ type: 'sync' });
      await b.pass(100);
      expect(b.table.world.player.stats.contracts).toBe(1);
      const { receipt } = b.store.useGame.getState();
      if (watching) expect(receipt).toMatchObject({ contract: { id }, result: { contractId: id } });
      else expect(receipt).toBeNull();
    }
  });
});

it('repeats a command whose answer was cut off', async () => {
  const { store, net, money, sent, pass } = await veteran(20);
  net.cut.add('buy_equipment');
  const before = money();
  const answer = store.send({ type: 'buy_equipment', key: 'coffee', tier: 1 });
  await pass(5000);
  expect(await answer).not.toBeNull();
  expect(sent.filter((type) => type === 'buy_equipment')).toHaveLength(2);
  expect(store.useGame.getState()).toMatchObject({ link: 'ok', snap: { equipment: { coffee: 1 } } });
  // Paid once.
  expect(before - money()).toBe(EQUIPMENT.coffee.tiers[1]!.cost);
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
