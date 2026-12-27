import { BUG_TYPES, bugValue } from '../config/bugs';
import { CONTRACTS, CONTRACT_KEYS, type ContractKey, contractTier, fractionalTier } from '../config/contracts';
import { ECONOMY, MODIFIERS, MODIFIER_KEYS, type Modifier, payRate, repRank, xpRate } from '../config/economy';
import { EFFECTS, EQUIPMENT_KEYS } from '../config/equipment';
import { FEATURES } from '../config/levels';
import { DEFAULT_COSMETICS } from '../config/office';
import { type Rng, chance, createRng, float, hashSeed, int, pick, weighted } from '../rng';
import type { Bug, Contract, ContractKind, Ctx, Hotfix, Job, Stats, World } from '../types';
import { planProject } from './project';

/** A fresh, reproducible random stream for one decision. */
export const roll = (world: World, tag: string): Rng =>
  createRng(hashSeed(world.player.seed, tag, world.player.rolls++));

const dayKey = (now: number) => new Date(now).toISOString().slice(0, 10);
/** ISO week, e.g. 2026-W52. Weeks start on Monday, UTC. */
export function weekKey(now: number): string {
  const d = new Date(now);
  const thursday = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const year = new Date(thursday).getUTCFullYear();
  return `${year}-W${String(Math.ceil(((thursday - Date.UTC(year, 0, 1)) / 86_400_000 + 1) / 7)).padStart(2, '0')}`;
}

/** Including today. */
export const daysLeftInWeek = (now: number) => 7 - ((new Date(now).getUTCDay() + 6) % 7);

export const activeContracts = (w: Pick<World, 'contracts'>) => w.contracts.filter((c) => c.status === 'active');
export const offers = (w: Pick<World, 'contracts'>) => w.contracts.filter((c) => c.status === 'offered');
export const contractSlots = (w: Pick<World, 'equipment'>) => EFFECTS.contractSlots[w.equipment.monitor]!;
/** How many contracts may be open once this one is taken. Today's contract fits on top of a full desk, or a busy team would never leave room for it. */
export const deskSpace = (w: Pick<World, 'equipment'>, kind: ContractKind) => contractSlots(w) + Number(kind === 'daily');
/** Whether anything on the board can be taken right now. */
export const canTakeOffer = (w: Pick<World, 'equipment' | 'contracts'>) => offers(w).some((c) => activeContracts(w).length < deskSpace(w, c.kind));
export const tokenCap = (w: Pick<World, 'equipment'>) => EFFECTS.tokenCap[w.equipment.server]!;
export const openBugs = (c: Contract) => c.bugs.filter((b) => b.status === 'open');
/** In the player's hands. A tab that was closed never gives its bug back, so this runs out. */
export const isHeld = (b: Pick<Bug, 'claimedAt'>, at: number) => b.claimedAt !== null && at - b.claimedAt < ECONOMY.claimMs;
/** When a call on offer, or one already taken, runs out. */
export const hotfixEnds = (h: Hotfix) => (h.takenAt === null ? h.expiresAt : h.takenAt + ECONOMY.claimMs);
export const hasHidden = (c: Contract) => c.bugs.some((b) => b.status === 'hidden');

/** Works on snapshots too: hidden bugs are missing from the list there but counted in `effort`. */
export function contractHealth(contract: Pick<Contract, 'effort' | 'bugs'>): number {
  let total = contract.effort;
  let fixed = 0;
  for (const b of contract.bugs) {
    const value = bugValue(b.type, b.difficulty);
    if (b.regression) total += value;
    if (b.status === 'fixed') fixed += value;
  }
  return total === 0 ? 1 : Math.min(1, ECONOMY.baseHealth + (1 - ECONOMY.baseHealth) * (fixed / total));
}

/** Someone who does not already have a card on the board or a project on the desk. */
function pickClient(world: World, rng: Rng, key: ContractKey): number {
  const all = CONTRACTS[key].clients.map((_, i) => i);
  const taken = world.contracts.filter((c) => c.key === key).map((c) => c.client);
  const free = all.filter((i) => !taken.includes(i));
  return pick(rng, free.length ? free : all);
}

function buildContract(
  world: World,
  ctx: Ctx,
  rng: Rng,
  options: { key: ContractKey; kind: ContractKind; slot: number; modifier: Modifier | null; periodKey?: string },
): Contract {
  const { level, reputation } = world.player;
  const { key, kind, slot, modifier, periodKey = null } = options;
  const tier = contractTier(key);
  const seed = kind === 'tutorial' ? TUTORIAL_SEED : int(rng, 1, 2 ** 31 - 1);
  const plan = planProject({ key, kind, seed, level, modifier }, EFFECTS.hiddenBugMult[world.equipment.test_suite]!);
  const best = fractionalTier(level);
  const age = Math.pow(ECONOMY.olderTierPay, Math.max(0, Math.floor(best) - tier));
  const twist = modifier ? MODIFIERS[modifier] : { pay: 1, xp: 1 };
  const special = kind === 'daily' ? ECONOMY.dailyPay : 1;
  return {
    id: ctx.uuid(),
    key,
    kind,
    status: 'offered',
    slot,
    seed,
    tier,
    level,
    client: pickClient(world, rng, key),
    modifier,
    fileCount: plan.files.length,
    bugCount: plan.bugs.length,
    hiddenCount: plan.bugs.filter((b) => b.hidden).length,
    effort: plan.effort,
    payRate: payRate(best) * age * twist.pay * special * (1 + repRank(reputation).index * ECONOMY.repRankPay) * float(rng, ...ECONOMY.payJitter),
    xpRate: xpRate(best) * age * twist.xp * special,
    rep: Math.round((ECONOMY.repBase + tier * ECONOMY.repPerTier) * (kind === 'daily' || modifier === 'golden' ? ECONOMY.repSpecial : 1)),
    parSeconds: plan.parSeconds,
    periodKey,
    offeredAt: ctx.now,
    acceptedAt: null,
    completedAt: null,
    green: false,
    handFixes: 0,
    agentFixes: 0,
    critters: 0,
    critterAt: null,
    paid: 0,
    files: [],
    bugs: [],
  };
}

const TUTORIAL_SEED = 20_260_101;

/** Writes the project's files and bugs into the contract and puts it on the player's desk. */
export function startContract(contract: Contract, ctx: Ctx, hiddenMult: number): void {
  const plan = planProject(contract, hiddenMult);
  contract.status = 'active';
  contract.acceptedAt = ctx.now;
  contract.files = plan.files;
  contract.bugs = plan.bugs.map(({ hidden, ...bug }) => ({
    ...bug,
    id: ctx.uuid(),
    status: hidden ? 'hidden' : 'open',
    claimedAt: null,
    attempts: 0,
    regression: false,
    fixedBy: null,
    fixedAt: null,
  }));
  // The test runner may have improved since the offer was written, and then fewer bugs hide.
  contract.hiddenCount = contract.bugs.filter((b) => b.status === 'hidden').length;
}

/** Takes a delivered or abandoned contract off the desk, with any work still running on it. */
export function endContract(world: World, contract: Contract, status: 'completed' | 'abandoned', at: number): void {
  contract.status = status;
  contract.completedAt = at;
  world.contracts.splice(world.contracts.indexOf(contract), 1);
  world.ended.contracts.push(contract);
  for (const agent of world.agents) if (agent.contractId === contract.id) agent.contractId = null;
  for (const job of world.jobs.filter((j) => j.contractId === contract.id)) cancelJob(world, job, at);
}

export function endJob(world: World, job: Job, status: 'done' | 'failed' | 'cancelled', at: number): void {
  job.status = status;
  job.resolvedAt = at;
  world.jobs.splice(world.jobs.indexOf(job), 1);
  world.ended.jobs.push(job);
}

export function cancelJob(world: World, job: Job, at: number): void {
  if (job.status === 'active') {
    // Work already done used its tokens; the rest comes back.
    const left = Math.max(0, Math.min(1, (job.endsAt - at) / Math.max(1, job.endsAt - job.startedAt)));
    world.player.tokens = Math.min(tokenCap(world), world.player.tokens + job.tokens * left);
  }
  endJob(world, job, 'cancelled', at);
}

const DAILY_SLOT = 99;

/** Keeps the board full: ordinary offers in their slots plus today's daily contract. */
export function fillBoard(world: World, ctx: Ctx, prefer?: ContractKey): void {
  const { level, reputation } = world.player;
  const unlocked = CONTRACT_KEYS.filter((k) => CONTRACTS[k].level <= level);
  if (prefer) {
    // A new kind of product just unlocked: swap it in for the oldest kind on the board.
    const oldest = offers(world).filter((c) => c.kind === 'standard').sort((a, b) => a.tier - b.tier)[0];
    if (oldest) world.contracts.splice(world.contracts.indexOf(oldest), 1);
  }
  for (let slot = 0; slot < ECONOMY.boardSize; slot++) {
    if (offers(world).some((c) => c.slot === slot)) continue;
    const rng = roll(world, 'offer');
    const shown = world.contracts.filter((c) => c.status === 'offered' || c.status === 'active').map((c) => c.key);
    const key =
      prefer ??
      weighted(rng, unlocked.slice(-ECONOMY.offerWeights.length).reverse().map((k, i) => [k, ECONOMY.offerWeights[i]! / (1 + ECONOMY.offerCrowding * shown.filter((s) => s === k).length)] as const));
    prefer = undefined;
    const twists = MODIFIER_KEYS.filter((m) => MODIFIERS[m].level <= level);
    const modifier = twists.length && chance(rng, ECONOMY.twistChance + repRank(reputation).index * ECONOMY.twistPerRank) ? weighted(rng, twists.map((m) => [m, MODIFIERS[m].weight] as const)) : null;
    world.contracts.push(buildContract(world, ctx, rng, { key, kind: 'standard', slot, modifier }));
  }
  if (level >= FEATURES.daily) {
    const today = dayKey(ctx.now);
    // "Before", not "other than": a clock that is set back over midnight must not deal yesterday's again.
    for (const stale of offers(world).filter((c) => c.kind === 'daily' && c.periodKey! < today)) world.contracts.splice(world.contracts.indexOf(stale), 1);
    if ((world.player.dailyKey ?? '') < today) {
      world.player.dailyKey = today;
      const rng = createRng(hashSeed(today, 'daily'));
      const key = unlocked[Math.max(0, unlocked.length - int(rng, 1, ECONOMY.dailyNewest))]!;
      // Dailies hide nothing, so they cannot be undocumented.
      const twists = MODIFIER_KEYS.filter((m) => MODIFIERS[m].level <= level && m !== 'golden' && m !== 'undocumented');
      const modifier = twists.length ? twists[int(rng, 0, twists.length - 1)]! : null;
      world.contracts.push(buildContract(world, ctx, rng, { key, kind: 'daily', slot: DAILY_SLOT, modifier, periodKey: today }));
    }
  }
}

const zeroStats = (): Stats => ({
  handFixes: 0, agentFixes: 0, contracts: 0, critters: 0, moneyEarned: 0, bestCombo: 0, reviews: 0,
  hotfixes: 0, dailies: 0, regressions: 0, awayFixes: 0, tokensSpent: 0, parBeaten: 0,
});

/** A brand-new player, already sitting in front of their first broken project. */
export function newWorld(ctx: Ctx, { id, seed, company = 'Untitled Studio' }: { id: string; seed: number; company?: string }): World {
  const world: World = {
    player: {
      id, company, seed, rolls: 0, level: 1, xp: 0, reputation: 0,
      money: ECONOMY.startMoney, tokens: ECONOMY.startTokens, officeTier: 0,
      combo: 0, lastFixAt: null, multiFixCharge: 0, rerolledAt: null, dailyKey: null,
      autoApprove: false, autoDeliver: true, autoAccept: true,
      hotfix: null, nextHotfixAt: null,
      createdAt: ctx.now, settledAt: ctx.now, stats: zeroStats(),
    },
    equipment: Object.fromEntries(EQUIPMENT_KEYS.map((k) => [k, 0])) as World['equipment'],
    cosmetics: [...DEFAULT_COSMETICS],
    contracts: [],
    agents: [],
    jobs: [],
    ended: { contracts: [], jobs: [] },
    mastery: Object.fromEntries(BUG_TYPES.map((t) => [t, { fixed: 0, bestMs: null }])) as World['mastery'],
    achievements: {},
    challenges: [],
    records: {},
    settings: { music: 0.5, sfx: 0.8, ui: 0.6, motion: 'auto', theme: 'theme_midnight', trail: 'trail_foam', decor: [] },
    tutorial: { step: 0, done: false, seen: [] },
  };
  const first = buildContract(world, ctx, createRng(TUTORIAL_SEED), { key: 'calculator', kind: 'tutorial', slot: 0, modifier: null });
  Object.assign(first, { client: 0, payRate: ECONOMY.tutorialPay, xpRate: ECONOMY.tutorialXp });
  startContract(first, ctx, 1);
  world.contracts.push(first);
  fillBoard(world, ctx);
  return world;
}
