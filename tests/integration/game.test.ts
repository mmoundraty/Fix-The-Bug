import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, describe, expect, it, vi } from 'vitest';
import type { Command } from '@/game/engine/schema';
import { specFor } from '@/game/engine/project';
import { challengeReward } from '@/game/engine/rewards';
import { puzzleFor } from '@/game/puzzles';
import type { Bug, Contract, GameError, Snapshot } from '@/game/types';
import { db } from '@/server/db';
import { agentHistory, peek, runCommand } from '@/server/game';

afterAll(() => db.$disconnect());

// Commands take turns between three servers, so nothing but the database can keep them apart.
const servers = [runCommand];
while (servers.length < 3) {
  vi.resetModules();
  servers.push((await import('@/server/game')).runCommand);
}
let turn = 0;
const newUser = async () => (await db.user.create({ data: {} })).id;
const send = async (userId: string, command: Command) => servers[turn++ % servers.length]!(userId, command);
const sync = async (userId: string) => (await send(userId, { type: 'sync' })).snapshot;
const times = <T>(n: number, fn: (i: number) => Promise<T>) => Promise.allSettled(Array.from({ length: n }, (_, i) => fn(i)));
const accepted = (results: PromiseSettledResult<unknown>[]) => results.filter((r) => r.status === 'fulfilled').length;
const active = (s: Snapshot) => s.contracts.filter((c) => c.status === 'active');
const solutionFor = (c: Contract, b: Bug) => puzzleFor(b.type).solve(specFor(c, b));

/** A connection of its own, to hold something while the game wants it. */
async function holder() {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  await client.query('BEGIN');
  const release = async (how: 'COMMIT' | 'ROLLBACK') => (await client.query(how), client.end());
  return { query: client.query.bind(client) as (sql: string, values?: unknown[]) => Promise<pg.QueryResult>, release };
}
/** The database clock cannot be moved, so move everything recorded in it back instead. */
async function letTimePass(userId: string, ms: number) {
  const { id } = await db.playerProfile.findUniqueOrThrow({ where: { userId } });
  const by = `${ms} milliseconds`;
  await db.$executeRaw`UPDATE "PlayerProfile" SET "settledAt" = "settledAt" - ${by}::interval WHERE "id" = ${id}::uuid`;
  await db.$executeRaw`UPDATE "PlayerProgression" SET "lastFixAt" = "lastFixAt" - ${by}::interval WHERE "playerId" = ${id}::uuid`;
  await db.$executeRaw`UPDATE "PlayerContract" SET "acceptedAt" = "acceptedAt" - ${by}::interval, "critterAt" = "critterAt" - ${by}::interval WHERE "playerId" = ${id}::uuid`;
  await db.$executeRaw`UPDATE "BugInstance" b SET "claimedAt" = b."claimedAt" - ${by}::interval FROM "PlayerContract" c WHERE c."id" = b."contractId" AND c."playerId" = ${id}::uuid`;
  await db.$executeRaw`UPDATE "AgentAssignment" a SET "startedAt" = a."startedAt" - ${by}::interval, "endsAt" = a."endsAt" - ${by}::interval FROM "PlayerAgent" p WHERE p."id" = a."agentId" AND p."playerId" = ${id}::uuid AND a."status" = 'active'`;
}
async function fix(userId: string, contract: Contract, bug: Bug) {
  await send(userId, { type: 'claim', contractId: contract.id, bugId: bug.id });
  await letTimePass(userId, 9000);
  return send(userId, { type: 'repair', contractId: contract.id, bugId: bug.id, solution: solutionFor(contract, bug) });
}
async function promote(userId: string, level: number, money: number) {
  const { player } = await sync(userId);
  await db.playerProgression.update({ where: { playerId: player.id }, data: { level } });
  await db.playerWallet.update({ where: { playerId: player.id }, data: { money, tokens: 80 } });
  await db.playerContract.deleteMany({ where: { playerId: player.id } });
  return sync(userId);
}

describe('one player, many requests at once', () => {
  it('creates a single player when several tabs open together', async () => {
    const userId = await newUser();
    const results = await times(8, () => sync(userId));
    expect(accepted(results)).toBe(8);
    expect(await db.playerProfile.count({ where: { userId } })).toBe(1);
  });

  it('pays once for twenty identical repairs and twenty identical deliveries', async () => {
    const userId = await newUser();
    const [contract] = active(await sync(userId));
    const [first, second] = contract!.bugs as [Bug, Bug];
    await send(userId, { type: 'claim', contractId: contract!.id, bugId: first.id });
    await letTimePass(userId, 9000);
    await times(20, () => send(userId, { type: 'repair', contractId: contract!.id, bugId: first.id, solution: solutionFor(contract!, first) }));
    const afterRepair = await sync(userId);
    expect(afterRepair.player.stats.handFixes).toBe(1);
    expect(await db.bugRepair.count({ where: { bugId: first.id } })).toBe(1);

    await fix(userId, contract!, second);
    await send(userId, { type: 'run_tests', contractId: contract!.id });
    const beforeDelivery = await sync(userId);
    const deliveries = await times(20, () => send(userId, { type: 'deliver', contractId: contract!.id }));
    expect(accepted(deliveries)).toBe(20); // repeats are harmless, not errors
    const paid = deliveries.flatMap((r) => (r.status === 'fulfilled' ? r.value.events : [])).filter((e) => e.type === 'delivered');
    expect(paid).toHaveLength(1);
    const after = await sync(userId);
    expect(after.player.stats.contracts).toBe(1);
    expect(after.player.money).toBeGreaterThan(beforeDelivery.player.money);
  });

  it('keeps nobody else waiting', async () => {
    const [busy, other] = [await newUser(), await newUser()];
    await sync(busy);
    await sync(other);
    // Somebody holds the busy player's row, so all their commands have to wait.
    const { query, release } = await holder();
    await query('SELECT 1 FROM "PlayerProfile" WHERE "userId" = $1 FOR UPDATE', [busy]);
    const waiting = times(30, () => sync(busy));
    const answer = await Promise.race([sync(other).then(() => 'answered'), new Promise((r) => setTimeout(r, 3000, 'stuck'))]);
    await release('ROLLBACK');
    expect(answer).toBe('answered');
    expect(accepted(await waiting)).toBe(30);
  });

  it('shows a page that opens during a save one moment, not a mixture', async () => {
    const userId = await newUser();
    const { id, money } = (await sync(userId)).player;
    const { query, release } = await holder();
    await query('LOCK TABLE "OfficeUpgrade"');
    const page = peek(userId);
    // By now it has read the wallet and wants to know what was bought.
    while (!(await query(`SELECT 1 FROM pg_locks WHERE NOT granted AND relation = '"OfficeUpgrade"'::regclass`)).rowCount) await new Promise((r) => setTimeout(r, 20));
    await query('UPDATE "PlayerWallet" SET "money" = $2 WHERE "playerId" = $1', [id, money + 500]);
    await query('INSERT INTO "OfficeUpgrade" ("playerId", "key") VALUES ($1, $2)', [id, 'decor_cat']);
    await release('COMMIT');
    const { player, cosmetics } = (await page)!;
    expect([player.money, cosmetics.includes('decor_cat')]).toEqual([money, false]);
  });

  it('never overspends when purchases race', async () => {
    const userId = await newUser();
    await promote(userId, 10, 1000);
    // 60 + 110 + 150 + 260 + 340 = 920; every other combination would overdraw at some point.
    const wishes: Command[] = [
      { type: 'buy_equipment', key: 'keyboard', tier: 1 }, { type: 'buy_equipment', key: 'mouse', tier: 1 }, { type: 'buy_equipment', key: 'coffee', tier: 1 },
      { type: 'buy_equipment', key: 'workstation', tier: 1 }, { type: 'buy_equipment', key: 'scanner', tier: 1 }, { type: 'buy_equipment', key: 'monitor', tier: 1 },
      { type: 'buy_equipment', key: 'test_suite', tier: 1 }, { type: 'buy_equipment', key: 'server', tier: 1 },
    ];
    const results = await times(wishes.length * 3, (i) => send(userId, wishes[i % wishes.length]!));
    const refused = results.flatMap((r) => (r.status === 'rejected' ? [(r.reason as GameError).code] : []));
    expect(new Set(refused)).toEqual(new Set(['cannot_afford']));
    const { player } = await sync(userId);
    expect(player.money).toBeGreaterThanOrEqual(0);
    expect(player.money).toBeLessThan(1000);
  });

  it('fills no more desks than there are', async () => {
    const userId = await newUser();
    await promote(userId, 10, 1_000_000);
    const results = await times(10, () => send(userId, { type: 'hire', agentType: 'intern', agentId: randomUUID() }));
    expect(accepted(results)).toBe(2);
    expect((await sync(userId)).agents).toHaveLength(2);
    // The same request repeated (a retry after a lost response) hires one agent, not two.
    const other = await newUser();
    await promote(other, 10, 1_000_000);
    const agentId = randomUUID();
    expect(accepted(await times(5, () => send(other, { type: 'hire', agentType: 'intern', agentId })))).toBe(5);
    expect((await sync(other)).agents).toHaveLength(1);
    // Leaving is paid out once as well, and the agent stays gone.
    const { player } = await sync(other);
    expect(accepted(await times(5, () => send(other, { type: 'dismiss_agent', agentId })))).toBe(5);
    const after = await sync(other);
    expect(after.agents).toHaveLength(0);
    expect(after.player.money).toBe(player.money + 120);
  });
});

describe('time away', () => {
  it('is paid once, however many tabs come back', async () => {
    const userId = await newUser();
    const start = await promote(userId, 12, 1_000_000);
    await send(userId, { type: 'accept', contractId: start.contracts.find((c) => c.status === 'offered')!.id });
    for (const agentType of ['intern', 'debugger'] as const) await send(userId, { type: 'hire', agentType, agentId: randomUUID() });
    const before = await sync(userId);
    await letTimePass(userId, 3 * 3_600_000);
    const results = await times(6, () => send(userId, { type: 'sync' }));
    const reports = results.flatMap((r) => (r.status === 'fulfilled' ? r.value.events : [])).flatMap((e) => (e.type === 'away' ? [e.report] : []));
    expect(reports).toHaveLength(1);
    expect(reports[0]!.fixed).toBeGreaterThan(0);
    expect(reports[0]!.workedMs).toBe(2 * 3_600_000); // the default night shift
    const after = await sync(userId);
    expect(after.player.money - before.player.money).toBe(reports[0]!.money);
    const agent = after.agents.find((a) => a.fixed > 0)!;
    expect((await agentHistory(userId, agent.id)).length).toBeGreaterThan(0);
    expect(await agentHistory(await newUser(), agent.id)).toHaveLength(0);
  });
  it('gives nothing for a clock that is ahead', async () => {
    const userId = await newUser();
    await promote(userId, 12, 1000);
    await letTimePass(userId, -3_600_000);
    const events = (await send(userId, { type: 'sync' })).events;
    expect(events).toHaveLength(0);
    expect((await sync(userId)).player.money).toBe(1000);
  });
});

describe('persistence', () => {
  it('a long career survives every save exactly', async () => {
    const userId = await newUser();
    let snap = await promote(userId, 45, 50_000_000);
    const act = async (command: Command) => (snap = (await send(userId, command)).snapshot);
    await act({ type: 'buy_office', tier: 1 });
    await act({ type: 'buy_office', tier: 2 });
    for (const [key, tier] of [['monitor', 1], ['monitor', 2], ['server', 1], ['server', 2], ['server', 3], ['multi_fix', 1], ['test_suite', 1]] as const) await act({ type: 'buy_equipment', key, tier });
    for (const agentType of ['senior', 'tester', 'refactorer', 'ui'] as const) await act({ type: 'hire', agentType, agentId: randomUUID() });
    await act({ type: 'upgrade_agent', agentId: snap.agents[0]!.id, stat: 'speed', tier: 1 });
    await act({ type: 'buy_cosmetic', key: 'decor_plant' });
    await act({ type: 'settings', settings: { music: 0.2, motion: 'reduced' } });
    await act({ type: 'tutorial', step: 4, done: true, seen: 'syntax' });
    for (let i = 0; i < 3; i++) await act({ type: 'accept', contractId: snap.contracts.find((c) => c.status === 'offered')!.id });
    for (let i = 0; i < 10; i++) {
      await letTimePass(userId, 100_000);
      await act({ type: 'sync' });
      const review = snap.jobs.find((j) => j.status === 'review');
      if (review) await act({ type: 'review', jobId: review.id, approve: i % 2 === 0 });
      const contract = active(snap).find((c) => c.bugs.some((b) => b.status === 'open'));
      if (contract) snap = (await fix(userId, contract, contract.bugs.find((b) => b.status === 'open')!)).snapshot;
    }
    expect(snap.player.stats.agentFixes).toBeGreaterThan(3);
    const again = await sync(userId);
    const still = (s: Snapshot) => ({ ...s, now: 0, jobs: s.jobs.length, player: { ...s.player, settledAt: 0, tokens: 0 } });
    expect(still(again)).toEqual(still(snap));
    expect(again.settings).toMatchObject({ music: 0.2, motion: 'reduced' });
  });

  it('the ledger always adds up to the wallet', async () => {
    const userId = await newUser();
    let snap = await sync(userId);
    const [contract] = active(snap);
    for (const bug of contract!.bugs) await fix(userId, contract!, bug);
    await send(userId, { type: 'run_tests', contractId: contract!.id });
    await send(userId, { type: 'deliver', contractId: contract!.id });
    snap = (await send(userId, { type: 'buy_equipment', key: 'scrubber', tier: 1 })).snapshot;
    const ledger = await db.economyTransaction.aggregate({ where: { playerId: snap.player.id }, _sum: { money: true } });
    expect(Number(ledger._sum.money)).toBe(snap.player.money);
    const names = (await db.gameplayEvent.findMany({ where: { playerId: snap.player.id }, orderBy: { id: 'asc' } })).map((e) => e.name);
    expect(names).toEqual(['tutorial_started', 'first_bug_repaired', 'first_contract_completed', 'first_upgrade_purchased']);
  });
});

it('rewards from an earlier week are paid once, however many tabs come back', async () => {
  const user = await newUser();
  const { player, challenges } = await promote(user, 30, 0);
  const { key, goal, periodKey } = challenges[0]!;
  await db.weeklyChallenge.updateMany({ where: { playerId: player.id, periodKey }, data: { periodKey: '2020-W01' } });
  await db.weeklyChallenge.updateMany({ where: { playerId: player.id, key }, data: { progress: goal } });
  await times(8, () => send(user, { type: 'sync' }));
  const after = await sync(user);
  expect(after.player.money).toBe(challengeReward(30));
  expect(after.challenges.every((c) => c.periodKey === periodKey && c.claimedAt === null)).toBe(true);
});

describe('boundaries', () => {
  it('players cannot touch each other', async () => {
    const [alice, bob] = [await newUser(), await newUser()];
    const [contract] = active(await sync(alice));
    await sync(bob);
    const attempts = await times(3, (i) =>
      send(bob, [
        { type: 'claim', contractId: contract!.id, bugId: contract!.bugs[0]!.id } as const,
        { type: 'run_tests', contractId: contract!.id } as const,
        { type: 'repair', contractId: contract!.id, bugId: contract!.bugs[0]!.id, solution: { cleared: 1 } } as const,
      ][i]!));
    for (const a of attempts) expect(a.status === 'rejected' && (a.reason as GameError).code).toBe('not_found');
  });
  it('the database itself refuses impossible states', async () => {
    const userId = await newUser();
    const snap = await sync(userId);
    const [contract] = active(snap);
    const playerId = snap.player.id;
    await expect(db.playerWallet.update({ where: { playerId }, data: { money: -1 } })).rejects.toThrow();
    await expect(db.playerEquipment.create({ data: { playerId, definitionKey: 'jetpack', tier: 1 } })).rejects.toThrow();
    const bug = contract!.bugs[0]!;
    await fix(userId, contract!, bug);
    await expect(db.bugRepair.create({ data: { bugId: bug.id, playerId, createdAt: new Date() } })).rejects.toThrow();
  });
  it('a refused command changes nothing', async () => {
    const userId = await newUser();
    const before = await sync(userId);
    await expect(send(userId, { type: 'buy_equipment', key: 'scrubber', tier: 1 })).rejects.toMatchObject({ code: 'locked' });
    const after = await sync(userId);
    expect(after.player.money).toBe(before.player.money);
    expect(after.equipment).toEqual(before.equipment);
  });
});
