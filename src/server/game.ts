// The imperative shell around the game engine. One command = one transaction:
// lock the player, load the world, run the engine, write the difference, record what happened.
import 'server-only';
import { randomInt, randomUUID } from 'node:crypto';
import { execute } from '@/game/engine/commands';
import type { Command } from '@/game/engine/schema';
import { toSnapshot } from '@/game/engine/snapshot';
import { newWorld } from '@/game/engine/world';
import type { GameEvent, Snapshot, World } from '@/game/types';
import { type Tx, db } from './db';
import { createWorld, loadWorld, saveWorld } from './persist';

export interface CommandResult {
  snapshot: Snapshot;
  events: GameEvent[];
}

/** Holds the player's row until the transaction ends, so commands from any tab or server run one at a time. */
async function lockPlayer(tx: Tx, userId: string): Promise<{ id: string; now: number } | undefined> {
  // The database's clock is the only clock: it is shared by all servers and unreachable for players.
  const rows = await tx.$queryRaw<{ id: string; now: number }[]>`
    SELECT "id", (extract(epoch from clock_timestamp()) * 1000)::float8 AS "now" FROM "PlayerProfile" WHERE "userId" = ${userId}::uuid FOR UPDATE`;
  const row = rows[0];
  return row && { id: row.id, now: Math.floor(row.now) };
}

async function ensurePlayer(userId: string): Promise<void> {
  if (await db.playerProfile.findUnique({ where: { userId }, select: { id: true } })) return;
  try {
    await db.$transaction(async (tx) => {
      const [clock] = await tx.$queryRaw<{ now: number }[]>`SELECT (extract(epoch from clock_timestamp()) * 1000)::float8 AS "now"`;
      const world = newWorld({ now: Math.floor(clock!.now), uuid: randomUUID }, { id: randomUUID(), seed: randomInt(1, 2 ** 31 - 1) });
      await createWorld(tx, userId, world);
      await tx.gameplayEvent.create({ data: { playerId: world.player.id, name: 'tutorial_started', level: 1 } });
    });
  } catch (error) {
    // Two tabs opening at once: the unique userId let only one of them create the player.
    if (!(await db.playerProfile.findUnique({ where: { userId }, select: { id: true } }))) throw error;
  }
}

/** Whoever sends a lot at once queues here, one line per player, and not on the few connections everybody shares. */
const lines = new Map<string, Promise<unknown>>();
export function runCommand(userId: string, command: Command): Promise<CommandResult> {
  const run = () => transact(userId, command);
  const turn = (lines.get(userId) ?? Promise.resolve()).then(run, run);
  lines.set(userId, turn);
  const leave = () => void (lines.get(userId) === turn && lines.delete(userId));
  turn.then(leave, leave);
  return turn;
}

async function transact(userId: string, command: Command): Promise<CommandResult> {
  await ensurePlayer(userId);
  return db.$transaction(
    async (tx) => {
      const player = (await lockPlayer(tx, userId))!;
      const world = await loadWorld(tx, player.id, player.now);
      const before = structuredClone(world);
      const events = execute(world, { now: player.now, uuid: randomUUID }, command);
      await saveWorld(tx, before, world);
      await record(tx, before, world, command, events, player.now);
      return { snapshot: toSnapshot(world, player.now), events };
    },
    { maxWait: 10_000, timeout: 20_000 },
  );
}

/** The last saved state, untouched. Rendering a page must never consume time away; the first command settles it. */
export async function peek(userId: string): Promise<Snapshot | null> {
  const player = await db.playerProfile.findUnique({ where: { userId }, select: { id: true } });
  if (!player) return null;
  return db.$transaction(async (tx) => {
    const [clock] = await tx.$queryRaw<{ now: number }[]>`SELECT (extract(epoch from clock_timestamp()) * 1000)::float8 AS "now"`;
    const now = Math.floor(clock!.now);
    return toSnapshot(await loadWorld(tx, player.id, now), now);
    // Nothing is locked here, so without this a command saved in the meantime would be half in and half out of what is read.
  }, { isolationLevel: 'RepeatableRead' });
}

/** Ledger and analytics. Everything here is derived from the change itself, so it cannot disagree with it. */
async function record(tx: Tx, before: World, after: World, command: Command, events: GameEvent[], now: number): Promise<void> {
  const { player } = after;
  const createdAt = new Date(now);
  const money = player.money - before.player.money;
  const byAgents = events.reduce((sum, e) => sum + ((e.type === 'repaired' || e.type === 'delivered') && e.by !== 'player' ? e.money : e.type === 'away' ? e.report.money : 0), 0);
  const xp = events.reduce((sum, e) => sum + (e.type === 'repaired' || e.type === 'delivered' ? e.xp : e.type === 'away' ? e.report.xp : 0), 0);
  const ref = 'contractId' in command ? command.contractId : 'key' in command ? command.key : 'agentType' in command ? command.agentType : 'agentId' in command ? command.agentId : null;
  const rows = [
    { reason: 'agents', money: byAgents, ref: null, xp: 0 },
    { reason: command.type, money: money - byAgents, ref, xp },
  ].filter((r) => r.money !== 0);
  let balance = before.player.money;
  if (rows.length)
    await tx.economyTransaction.createMany({
      data: rows.map((r) => ({
        playerId: player.id, reason: r.reason, money: BigInt(r.money), tokens: r.reason === command.type ? player.tokens - before.player.tokens : 0,
        xp: r.xp, balance: BigInt((balance += r.money)), ref: r.ref, createdAt,
      })),
    });

  const log: { name: string; props?: object }[] = [];
  const { stats: was } = before.player;
  const { stats: is } = player;
  const crossed = (a: number, b: number) => a === 0 && b > 0;
  if (crossed(was.handFixes, is.handFixes)) log.push({ name: 'first_bug_repaired' });
  if (crossed(was.contracts, is.contracts)) log.push({ name: 'first_contract_completed' });
  if (crossed(was.agentFixes, is.agentFixes)) log.push({ name: 'first_automated_repair' });
  if (crossed(before.agents.length, after.agents.length)) log.push({ name: 'first_agent_hired', props: { type: after.agents[0]!.type } });
  if (command.type === 'buy_equipment' && Object.values(before.equipment).every((t) => t === 0)) log.push({ name: 'first_upgrade_purchased', props: { key: command.key } });
  if (command.type === 'abandon') {
    const c = before.contracts.find((x) => x.id === command.contractId);
    if (c) log.push({ name: 'contract_abandoned', props: { key: c.key, tier: c.tier, health: c.bugs.filter((b) => b.status === 'fixed').length / Math.max(1, c.bugs.length) } });
  }
  if (command.type === 'release') {
    const bug = before.contracts.flatMap((c) => c.bugs).find((b) => b.id === command.bugId);
    if (bug?.claimedAt && bug.status === 'open') log.push({ name: 'minigame_abandoned', props: { type: bug.type, difficulty: bug.difficulty, ms: now - bug.claimedAt } });
  }
  if (command.type === 'tutorial' && command.done && !before.tutorial.done) log.push({ name: 'tutorial_finished', props: { step: after.tutorial.step } });
  if (command.type === 'session') log.push({ name: 'session_ended', props: { seconds: command.seconds } });
  for (const e of events) {
    if (e.type === 'away' && was.awayFixes === 0 && e.report.fixed > 0) log.push({ name: 'first_offline_earnings', props: { fixed: e.report.fixed } });
    if (e.type === 'level_up' && e.level % 5 === 0) log.push({ name: 'career_milestone', props: { level: e.level } });
  }
  if (log.length) await tx.gameplayEvent.createMany({ data: log.map((l) => ({ playerId: player.id, name: l.name, level: player.level, props: l.props, createdAt })) });
}

/** Recent assignments for one agent, newest first. */
export async function agentHistory(userId: string, agentId: string) {
  const rows = await db.agentAssignment.findMany({
    where: { agentId, agent: { player: { userId } }, status: { in: ['done', 'failed'] } },
    orderBy: { resolvedAt: 'desc' },
    take: 25,
    select: { id: true, kind: true, status: true, resolvedAt: true, tokens: true, startedAt: true, endsAt: true, bug: { select: { type: true, difficulty: true } }, contract: { select: { definitionKey: true } } },
  });
  return rows.map((r) => ({
    id: r.id, kind: r.kind, status: r.status, at: r.resolvedAt!.getTime(), ms: r.endsAt.getTime() - r.startedAt.getTime(), tokens: r.tokens,
    bug: r.bug?.type ?? null, difficulty: r.bug?.difficulty ?? null, contract: r.contract.definitionKey,
  }));
}
