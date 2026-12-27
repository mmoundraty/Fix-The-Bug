// Moves a World between memory and PostgreSQL. Loading reads what is live; saving writes only what changed.
import 'server-only';
import { Prisma } from '@/generated/prisma/client';
import type { AgentType, Quirk } from '@/game/config/agents';
import { BUG_TYPES, type BugType } from '@/game/config/bugs';
import type { ContractKey } from '@/game/config/contracts';
import type { Modifier } from '@/game/config/economy';
import { EQUIPMENT_KEYS, type EquipmentKey } from '@/game/config/equipment';
import { type CosmeticKey, DEFAULT_COSMETICS } from '@/game/config/office';
import type { Agent, Bug, Contract, Hotfix, Job, Settings, World } from '@/game/types';
import type { Tx } from './db';

const ms = (d: Date | null) => (d ? d.getTime() : null);
const date = (n: number | null) => (n === null ? null : new Date(n));
/** Finished jobs kept from one save. A long night produces thousands; history only needs the latest. */
const MAX_JOB_HISTORY = 150;

export async function loadWorld(tx: Tx, playerId: string): Promise<World> {
  // One table at a time: a transaction has a single connection, and an `include` with several relations would query it in parallel.
  const mine = { where: { playerId } };
  const p = await tx.playerProfile.findUniqueOrThrow({ where: { id: playerId } });
  const g = await tx.playerProgression.findUniqueOrThrow(mine);
  const w = await tx.playerWallet.findUniqueOrThrow(mine);
  const s = await tx.playerSettings.findUniqueOrThrow(mine);
  const tutorial = await tx.tutorialProgress.findUniqueOrThrow(mine);
  const equipment = await tx.playerEquipment.findMany(mine);
  const upgrades = await tx.officeUpgrade.findMany(mine);
  const achievements = await tx.playerAchievement.findMany(mine);
  const masteries = await tx.bugMastery.findMany(mine);
  const records = await tx.personalRecord.findMany(mine);
  const agents = await tx.playerAgent.findMany({ where: { playerId, leftAt: null }, orderBy: { hiredAt: 'asc' } });
  // The latest week there is, not this week: what was finished and never collected is paid when the new one begins.
  const latest = await tx.weeklyChallenge.findFirst({ where: { playerId }, orderBy: { periodKey: 'desc' } });
  const challenges = latest ? await tx.weeklyChallenge.findMany({ where: { playerId, periodKey: latest.periodKey }, orderBy: { key: 'asc' } }) : [];
  const contracts = await tx.playerContract.findMany({
    where: { playerId, status: { in: ['offered', 'active'] } },
    orderBy: [{ acceptedAt: 'asc' }, { slot: 'asc' }],
    include: { files: { orderBy: { index: 'asc' } } },
  });
  const allBugs = await tx.bugInstance.findMany({ where: { contractId: { in: contracts.map((c) => c.id) } }, orderBy: { index: 'asc' }, include: { repair: true } });
  const jobs = await tx.agentAssignment.findMany({ where: { agent: { playerId }, status: { in: ['active', 'review'] } }, orderBy: { startedAt: 'asc' } });
  const mastery = new Map(masteries.map((m) => [m.type, m]));

  return {
    player: {
      id: p.id, company: p.company, seed: p.seed, rolls: p.rolls, level: g.level, xp: g.xp, reputation: g.reputation,
      money: Number(w.money), tokens: w.tokens, officeTier: p.officeTier, combo: g.combo, lastFixAt: ms(g.lastFixAt),
      multiFixCharge: g.multiFixCharge, rerolledAt: ms(p.rerolledAt), dailyKey: p.dailyKey,
      autoApprove: p.autoApprove, autoDeliver: p.autoDeliver, autoAccept: p.autoAccept,
      hotfix: p.hotfix as unknown as Hotfix | null, nextHotfixAt: ms(p.nextHotfixAt), createdAt: p.createdAt.getTime(), settledAt: p.settledAt.getTime(),
      stats: {
        handFixes: g.handFixes, agentFixes: g.agentFixes, contracts: g.contracts, critters: g.critters, moneyEarned: Number(w.moneyEarned),
        bestCombo: g.bestCombo, reviews: g.reviews, hotfixes: g.hotfixes, dailies: g.dailies, regressions: g.regressions,
        awayFixes: g.awayFixes, tokensSpent: Number(g.tokensSpent), parBeaten: g.parBeaten,
      },
    },
    equipment: { ...(Object.fromEntries(EQUIPMENT_KEYS.map((k) => [k, 0])) as Record<EquipmentKey, number>), ...Object.fromEntries(equipment.map((e) => [e.definitionKey, e.tier])) },
    cosmetics: [...DEFAULT_COSMETICS, ...upgrades.map((u) => u.key as CosmeticKey)],
    contracts: contracts.map((c): Contract => ({
      id: c.id, key: c.definitionKey as ContractKey, kind: c.kind, status: c.status, slot: c.slot, seed: c.seed, tier: c.tier, level: c.level,
      client: c.client, modifier: c.modifier as Modifier | null, fileCount: c.fileCount, bugCount: c.bugCount, hiddenCount: c.hiddenCount,
      effort: c.effort, payRate: c.payRate, xpRate: c.xpRate, rep: c.rep, parSeconds: c.parSeconds, periodKey: c.periodKey,
      offeredAt: c.offeredAt.getTime(), acceptedAt: ms(c.acceptedAt), completedAt: ms(c.completedAt), green: c.green,
      handFixes: c.handFixes, agentFixes: c.agentFixes, critters: c.critters, critterAt: ms(c.critterAt), paid: Number(c.paid),
      files: c.files.map((f) => ({ index: f.index, path: f.path, seed: Number(f.seed) })),
      bugs: allBugs.filter((b) => b.contractId === c.id).map((b): Bug => ({
        id: b.id, index: b.index, fileIndex: b.fileIndex, type: b.type as BugType, difficulty: b.difficulty, seed: Number(b.seed), status: b.status,
        claimedAt: ms(b.claimedAt), attempts: b.attempts, regression: b.regression,
        fixedBy: b.repair ? (b.repair.agentId ?? 'player') : null, fixedAt: ms(b.repair?.createdAt ?? null),
      })),
    })),
    agents: agents.map((a): Agent => ({
      id: a.id, type: a.definitionKey as AgentType, name: a.name, seed: a.seed, quirk: a.quirk as Quirk, level: a.level, xp: a.xp,
      tiers: { speed: a.speedTier, accuracy: a.accuracyTier, context: a.contextTier, efficiency: a.efficiencyTier, multitask: a.multitaskTier },
      contractId: a.contractId, paused: a.paused, fixed: a.fixed, failed: a.failed, hiredAt: a.hiredAt.getTime(),
    })),
    jobs: jobs.map((j): Job => ({
      id: j.id, agentId: j.agentId, contractId: j.contractId, bugId: j.bugId, kind: j.kind, status: j.status, startedAt: j.startedAt.getTime(),
      endsAt: j.endsAt.getTime(), tokens: j.tokens, seed: Number(j.seed), flawed: j.flawed, resolvedAt: ms(j.resolvedAt),
    })),
    ended: { contracts: [], jobs: [] },
    mastery: Object.fromEntries(BUG_TYPES.map((t) => [t, { fixed: mastery.get(t)?.fixed ?? 0, bestMs: mastery.get(t)?.bestMs ?? null }])) as World['mastery'],
    achievements: Object.fromEntries(achievements.map((a) => [a.achievementKey, a.unlockedAt.getTime()])),
    challenges: challenges.map((c) => ({ periodKey: c.periodKey, key: c.key, goal: c.goal, progress: c.progress, claimedAt: ms(c.claimedAt) })),
    records: Object.fromEntries(records.map((r) => [r.definitionKey, r.seconds])),
    settings: { music: s.music, sfx: s.sfx, ui: s.ui, motion: s.motion as Settings['motion'], theme: s.theme as CosmeticKey, trail: s.trail as CosmeticKey, decor: s.decor as CosmeticKey[] },
    tutorial: { step: tutorial.step, done: tutorial.done, seen: tutorial.seen as BugType[] },
  };
}

const profileRow = ({ player: p }: World) => ({
  company: p.company, rolls: p.rolls, officeTier: p.officeTier, autoApprove: p.autoApprove, autoDeliver: p.autoDeliver, autoAccept: p.autoAccept,
  rerolledAt: date(p.rerolledAt), dailyKey: p.dailyKey, nextHotfixAt: date(p.nextHotfixAt), settledAt: new Date(p.settledAt),
  hotfix: p.hotfix as unknown as Prisma.InputJsonValue | null,
});
const progressionRow = ({ player: p }: World) => {
  const { moneyEarned: _money, tokensSpent, ...stats } = p.stats;
  return { level: p.level, xp: p.xp, reputation: p.reputation, combo: p.combo, lastFixAt: date(p.lastFixAt), multiFixCharge: p.multiFixCharge, ...stats, tokensSpent: BigInt(Math.round(tokensSpent)) };
};
const walletRow = ({ player: p }: World) => ({ money: BigInt(p.money), tokens: p.tokens, moneyEarned: BigInt(p.stats.moneyEarned) });
const contractRow = (c: Contract, playerId: string) => ({
  id: c.id, playerId, definitionKey: c.key, kind: c.kind, status: c.status, slot: c.slot, seed: c.seed, tier: c.tier, level: c.level, client: c.client,
  modifier: c.modifier, fileCount: c.fileCount, bugCount: c.bugCount, hiddenCount: c.hiddenCount, effort: c.effort, payRate: c.payRate, xpRate: c.xpRate,
  rep: c.rep, parSeconds: c.parSeconds, periodKey: c.periodKey, green: c.green, handFixes: c.handFixes, agentFixes: c.agentFixes, critters: c.critters,
  critterAt: date(c.critterAt), paid: BigInt(c.paid), offeredAt: new Date(c.offeredAt), acceptedAt: date(c.acceptedAt), completedAt: date(c.completedAt),
});
const bugRow = (b: Bug, contractId: string) => ({
  id: b.id, contractId, index: b.index, fileIndex: b.fileIndex, type: b.type, difficulty: b.difficulty, seed: BigInt(b.seed), status: b.status,
  claimedAt: date(b.claimedAt), attempts: b.attempts, regression: b.regression,
});
const agentRow = (a: Agent, playerId: string) => ({
  id: a.id, playerId, definitionKey: a.type, name: a.name, seed: a.seed, quirk: a.quirk, level: a.level, xp: a.xp, speedTier: a.tiers.speed,
  accuracyTier: a.tiers.accuracy, contextTier: a.tiers.context, efficiencyTier: a.tiers.efficiency, multitaskTier: a.tiers.multitask,
  contractId: a.contractId, paused: a.paused, fixed: a.fixed, failed: a.failed, hiredAt: new Date(a.hiredAt),
});
const jobRow = (j: Job) => ({
  id: j.id, agentId: j.agentId, contractId: j.contractId, bugId: j.bugId, kind: j.kind, status: j.status, startedAt: new Date(j.startedAt),
  endsAt: new Date(j.endsAt), tokens: j.tokens, seed: BigInt(j.seed), flawed: j.flawed, resolvedAt: date(j.resolvedAt),
});

const key = (value: unknown) => JSON.stringify(value, (_k, v) => (typeof v === 'bigint' ? `${v}n` : v));
const differs = (a: unknown, b: unknown) => key(a) !== key(b);

/** Inserts everything a brand-new player owns. */
export async function createWorld(tx: Tx, userId: string, world: World): Promise<void> {
  const { player: p } = world;
  const { hotfix: _none, ...profile } = profileRow(world);
  await tx.playerProfile.create({
    data: {
      id: p.id, userId, seed: p.seed, createdAt: new Date(p.createdAt), ...profile,
      progression: { create: progressionRow(world) }, wallet: { create: walletRow(world) }, settings: { create: world.settings }, tutorial: { create: world.tutorial },
    },
  });
  await writeContracts(tx, p.id, [], world.contracts);
}

/** Writes contracts that are new or changed, along with their files, bugs and repairs. */
async function writeContracts(tx: Tx, playerId: string, before: readonly Contract[], after: readonly Contract[], light: ReadonlySet<string> = new Set()) {
  const old = new Map(before.map((c) => [c.id, c]));
  const fresh = after.filter((c) => !old.has(c.id));
  if (fresh.length) await tx.playerContract.createMany({ data: fresh.map((c) => contractRow(c, playerId)) });
  for (const c of after) {
    const was = old.get(c.id);
    if (!was) continue;
    const row = contractRow(c, playerId);
    if (differs(contractRow(was, playerId), row)) await tx.playerContract.update({ where: { id: c.id }, data: row });
  }
  const files: Prisma.ProjectFileCreateManyInput[] = [];
  const bugs: Prisma.BugInstanceCreateManyInput[] = [];
  const repairs: Prisma.BugRepairCreateManyInput[] = [];
  for (const c of after) {
    if (light.has(c.id)) continue;
    const was = old.get(c.id);
    if (c.files.length && !was?.files.length) files.push(...c.files.map((f) => ({ contractId: c.id, index: f.index, path: f.path, seed: BigInt(f.seed) })));
    const known = new Map(was?.bugs.map((b) => [b.id, b]));
    for (const b of c.bugs) {
      const prior = known.get(b.id);
      if (!prior) bugs.push(bugRow(b, c.id));
      if (b.status === 'fixed' && prior?.status !== 'fixed')
        repairs.push({ bugId: b.id, playerId, agentId: b.fixedBy === 'player' ? null : b.fixedBy, createdAt: new Date(b.fixedAt!) });
    }
  }
  if (files.length) await tx.projectFile.createMany({ data: files });
  if (bugs.length) await tx.bugInstance.createMany({ data: bugs });
  for (const c of after) {
    const known = new Map(old.get(c.id)?.bugs.map((b) => [b.id, b]));
    for (const b of c.bugs) {
      const prior = known.get(b.id);
      if (prior && differs(bugRow(prior, c.id), bugRow(b, c.id)))
        await tx.bugInstance.update({ where: { id: b.id }, data: { status: b.status, claimedAt: date(b.claimedAt), attempts: b.attempts } });
    }
  }
  // Not skipDuplicates: a second repair of the same bug must fail loudly and roll everything back.
  if (repairs.length) await tx.bugRepair.createMany({ data: repairs });
}

export async function saveWorld(tx: Tx, before: World, after: World): Promise<void> {
  const playerId = after.player.id;
  const where = { playerId };
  const { hotfix, ...profile } = profileRow(after);
  await tx.playerProfile.update({
    where: { id: playerId },
    data: { ...profile, ...(differs(before.player.hotfix, after.player.hotfix) ? { hotfix: hotfix ?? Prisma.DbNull } : {}) },
  });
  if (differs(progressionRow(before), progressionRow(after))) await tx.playerProgression.update({ where, data: progressionRow(after) });
  if (differs(walletRow(before), walletRow(after))) await tx.playerWallet.update({ where, data: walletRow(after) });
  if (differs(before.settings, after.settings)) await tx.playerSettings.update({ where, data: after.settings });
  if (differs(before.tutorial, after.tutorial)) await tx.tutorialProgress.update({ where, data: after.tutorial });

  for (const definitionKey of EQUIPMENT_KEYS) {
    const tier = after.equipment[definitionKey];
    if (tier !== before.equipment[definitionKey])
      await tx.playerEquipment.upsert({ where: { playerId_definitionKey: { playerId, definitionKey } }, create: { playerId, definitionKey, tier }, update: { tier } });
  }
  const newCosmetics = after.cosmetics.filter((k) => !before.cosmetics.includes(k));
  if (newCosmetics.length) await tx.officeUpgrade.createMany({ data: newCosmetics.map((k) => ({ playerId, key: k })) });
  const unlocked = Object.entries(after.achievements).filter(([k]) => !(k in before.achievements));
  if (unlocked.length) await tx.playerAchievement.createMany({ data: unlocked.map(([achievementKey, at]) => ({ playerId, achievementKey, unlockedAt: new Date(at) })) });
  for (const type of BUG_TYPES) {
    if (differs(before.mastery[type], after.mastery[type]))
      await tx.bugMastery.upsert({ where: { playerId_type: { playerId, type } }, create: { playerId, type, ...after.mastery[type] }, update: after.mastery[type] });
  }
  for (const [definitionKey, seconds] of Object.entries(after.records)) {
    if (before.records[definitionKey as ContractKey] !== seconds)
      await tx.personalRecord.upsert({ where: { playerId_definitionKey: { playerId, definitionKey } }, create: { playerId, definitionKey, seconds }, update: { seconds } });
  }
  for (const c of after.challenges) {
    const was = before.challenges.find((x) => x.key === c.key && x.periodKey === c.periodKey);
    const row = { goal: c.goal, progress: c.progress, claimedAt: date(c.claimedAt) };
    if (!was) await tx.weeklyChallenge.create({ data: { playerId, periodKey: c.periodKey, key: c.key, ...row } });
    else if (differs(was, c)) await tx.weeklyChallenge.update({ where: { playerId_periodKey_key: { playerId, periodKey: c.periodKey, key: c.key } }, data: row });
  }

  // Agents first: assignments and repairs refer to them.
  const oldAgents = new Map(before.agents.map((a) => [a.id, a]));
  for (const a of after.agents) {
    const was = oldAgents.get(a.id);
    if (!was) await tx.playerAgent.create({ data: agentRow(a, playerId) });
    else if (differs(was, a)) await tx.playerAgent.update({ where: { id: a.id }, data: agentRow(a, playerId) });
    oldAgents.delete(a.id);
  }
  if (oldAgents.size) await tx.playerAgent.updateMany({ where: { id: { in: [...oldAgents.keys()] }, playerId }, data: { leftAt: new Date(after.player.settledAt), contractId: null } });

  const oldIds = new Set(before.contracts.map((c) => c.id));
  // Contracts an orchestrator took and shipped within one catch-up: keep the summary, skip files and bugs nobody will open.
  const light = new Set(after.ended.contracts.filter((c) => !oldIds.has(c.id)).map((c) => c.id));
  const contracts = [...after.contracts, ...after.ended.contracts];
  const kept = new Set(contracts.map((c) => c.id));
  const dropped = before.contracts.filter((c) => !kept.has(c.id)).map((c) => c.id);
  // Old offers go first so a new daily contract never collides with a stale one.
  if (dropped.length) await tx.playerContract.deleteMany({ where: { id: { in: dropped }, playerId } });

  // Finished assignments are closed before new ones open, so "one live assignment per bug" always holds.
  const oldJobs = new Map(before.jobs.map((j) => [j.id, j]));
  for (const j of after.ended.jobs) {
    if (oldJobs.has(j.id)) await tx.agentAssignment.update({ where: { id: j.id }, data: { status: j.status, startedAt: new Date(j.startedAt), endsAt: new Date(j.endsAt), resolvedAt: date(j.resolvedAt), flawed: j.flawed } });
  }
  await writeContracts(tx, playerId, before.contracts, contracts, light);
  const history = after.ended.jobs.filter((j) => !oldJobs.has(j.id) && !light.has(j.contractId)).slice(-MAX_JOB_HISTORY);
  const newJobs = [...history, ...after.jobs.filter((j) => !oldJobs.has(j.id))];
  if (newJobs.length) await tx.agentAssignment.createMany({ data: newJobs.map(jobRow) });
  for (const j of after.jobs) {
    const was = oldJobs.get(j.id);
    if (was && differs(was, j)) await tx.agentAssignment.update({ where: { id: j.id }, data: { status: j.status, startedAt: new Date(j.startedAt), endsAt: new Date(j.endsAt), seed: BigInt(j.seed), flawed: j.flawed } });
  }
}
