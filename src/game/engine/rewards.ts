// Everything that changes money, XP, reputation or counters goes through here.
import { ACHIEVEMENTS, ACHIEVEMENT_KEYS, CHALLENGES, CHALLENGE_KEYS, type ChallengeKey } from '../config/achievements';
import { BUGS, type BugType, bugValue } from '../config/bugs';
import { CONTRACTS, CONTRACT_KEYS, fractionalTier } from '../config/contracts';
import { ECONOMY, MASTERY_PAY_PER_STAR, MODIFIERS, masteryStars, payRate } from '../config/economy';
import { EFFECTS } from '../config/equipment';
import { FEATURES, MAX_LEVEL, xpToNext } from '../config/levels';
import { COSMETICS, type CosmeticKey } from '../config/office';
import { createRng, hashSeed, shuffle } from '../rng';
import type { Bug, Challenge, Contract, Ctx, GameEvent, Stats, World } from '../types';
import { daysLeftInWeek, endContract, fillBoard, weekKey } from './world';

export type Emit = (event: GameEvent) => void;

/** Bumps a lifetime counter and any weekly challenge watching it. */
export function count(world: World, metric: keyof Stats | `bug:${BugType}`, n = 1): void {
  if (!metric.startsWith('bug:')) world.player.stats[metric as keyof Stats] += n;
  for (const c of world.challenges) {
    if (CHALLENGES[c.key as ChallengeKey]?.metric === metric) c.progress = Math.min(c.goal, c.progress + n);
  }
}

export function earn(world: World, amount: number): number {
  const money = Math.max(0, Math.round(amount));
  world.player.money += money;
  world.player.stats.moneyEarned += money;
  return money;
}

/** What an amount of XP is worth to this player: nothing once there is nothing left to learn. */
export const xpGain = (world: World, amount: number) => (world.player.level >= MAX_LEVEL ? 0 : Math.max(0, Math.round(amount)));

export function addXp(world: World, ctx: Ctx, amount: number, emit: Emit): number {
  const { player } = world;
  const xp = xpGain(world, amount);
  player.xp += xp;
  while (player.level < MAX_LEVEL && player.xp >= xpToNext(player.level)) {
    player.xp -= xpToNext(player.level);
    player.level++;
    emit({ type: 'level_up', level: player.level });
    const product = CONTRACT_KEYS.find((k) => CONTRACTS[k].level === player.level);
    if (product) fillBoard(world, ctx, product);
  }
  if (player.level >= MAX_LEVEL) player.xp = 0;
  return xp;
}

/** How long a streak waits for a repair of this kind. Slow puzzles get more time; with nothing in hand only the coffee counts. */
export const comboWindow = (world: Pick<World, 'equipment'>, type: BugType | null) =>
  EFFECTS.comboWindowMs[world.equipment.coffee]! + (type ? BUGS[type].parSeconds * ECONOMY.comboMsPerParSecond : 0);

/** What a streak of this length multiplies hand repairs by. */
export const comboPay = (world: Pick<World, 'equipment'>, combo: number) => Math.min(EFFECTS.comboCap[world.equipment.coffee]!, 1 + ECONOMY.comboStep * Math.max(0, combo - 1));

/** Pay for one repaired bug. Hand repairs get the workstation, mastery and combo bonuses. */
function repairPay(world: World, contract: Contract, bug: Bug, byHand: boolean): { money: number; xp: number } {
  const effort = bugValue(bug.type, bug.difficulty) * ECONOMY.repairShare * (bug.regression ? ECONOMY.regressionPay : 1);
  const hand = byHand
    ? EFFECTS.handPay[world.equipment.workstation]! * comboPay(world, world.player.combo) * (1 + masteryStars(world.mastery[bug.type].fixed) * MASTERY_PAY_PER_STAR)
    : 1;
  return {
    money: Math.max(1, effort * contract.payRate * hand),
    xp: Math.max(1, effort * contract.xpRate * (byHand ? 1 : ECONOMY.agentXpShare)),
  };
}

/** Marks a bug fixed and pays for it. The caller has already checked that it may be fixed. */
export function fixBug(world: World, ctx: Ctx, contract: Contract, bug: Bug, by: string, at: number, emit: Emit, bonus = false): void {
  const byHand = by === 'player';
  const pay = repairPay(world, contract, bug, byHand);
  bug.status = 'fixed';
  bug.fixedBy = by;
  bug.fixedAt = at;
  bug.claimedAt = null;
  const money = earn(world, pay.money);
  contract.paid += money;
  contract.green = false;
  if (byHand) {
    contract.handFixes++;
    world.mastery[bug.type].fixed++;
    count(world, 'handFixes');
    count(world, `bug:${bug.type}`);
  } else {
    contract.agentFixes++;
    count(world, 'agentFixes');
  }
  emit({ type: 'repaired', bugId: bug.id, contractId: contract.id, by, bug: bug.type, money, xp: xpGain(world, pay.xp), combo: byHand ? world.player.combo : 0, bonus });
  addXp(world, ctx, pay.xp, emit);
}

/** Pays out a finished contract, clears it off the desk and restocks the board. */
export function deliver(world: World, ctx: Ctx, contract: Contract, by: string, at: number, emit: Emit): void {
  const { player } = world;
  const seconds = Math.max(1, Math.round((at - (contract.acceptedAt ?? at)) / 1000));
  const parBeaten = seconds <= contract.parSeconds;
  const share = contract.effort * (1 - ECONOMY.repairShare);
  const parBonus = parBeaten ? ECONOMY.parBonus * (contract.modifier === 'rush' ? MODIFIERS.rush.parBonus : 1) : 0;
  const auto = by === 'player' ? 1 : EFFECTS.autoDeliverBonus[world.equipment.pipeline]!;
  const money = earn(world, share * contract.payRate * (1 + parBonus) * auto);
  const fixes = Math.max(1, contract.handFixes + contract.agentFixes);
  const handShare = contract.handFixes / fixes;
  const xp = share * contract.xpRate * (handShare + (1 - handShare) * ECONOMY.agentXpShare);
  const best = world.records[contract.key];
  const record = contract.handFixes > 0 && (best === undefined || seconds < best);

  contract.paid += money;
  endContract(world, contract, 'completed', at);
  player.reputation += contract.rep;
  if (record) world.records[contract.key] = seconds;
  count(world, 'contracts');
  if (parBeaten) count(world, 'parBeaten');
  if (contract.kind === 'daily') count(world, 'dailies');
  emit({
    type: 'delivered', contractId: contract.id, key: contract.key, by, money, xp: xpGain(world, xp), rep: contract.rep,
    total: contract.paid, parBeaten, seconds, record: record && best !== undefined,
  });
  addXp(world, ctx, xp, emit);
  fillBoard(world, ctx);
}

/** Decorations go straight into the office, whether bought or earned. */
export function addCosmetic(world: World, key: CosmeticKey): void {
  world.cosmetics.push(key);
  if (COSMETICS[key].kind === 'decor') world.settings.decor.push(key);
}

export function checkAchievements(world: World, ctx: Ctx, emit: Emit): void {
  for (const key of ACHIEVEMENT_KEYS) {
    const def = ACHIEVEMENTS[key];
    if (key in world.achievements || def.value(world) < def.goal) continue;
    world.achievements[key] = ctx.now;
    world.player.reputation += def.rep;
    if ('cosmetic' in def && !world.cosmetics.includes(def.cosmetic)) addCosmetic(world, def.cosmetic);
    emit({ type: 'achievement', key });
  }
}

/** Deals three challenges at the start of each ISO week, after paying what was finished and never collected. */
export function refreshChallenges(world: World, ctx: Ctx, emit: Emit): void {
  if (world.player.level < FEATURES.weekly) return;
  const week = weekKey(ctx.now);
  if ((world.challenges[0]?.periodKey ?? '') >= week) return;
  const forgotten = world.challenges.filter((c) => c.claimedAt === null && c.progress >= c.goal);
  if (forgotten.length) emit({ type: 'money', amount: forgotten.reduce((sum, c) => sum + payChallenge(world, ctx, c), 0), reason: 'last_week' });
  const todayIsDone = !world.contracts.some((c) => c.kind === 'daily');
  const possible = CHALLENGE_KEYS.filter((key) => {
    const { metric, goal } = CHALLENGES[key];
    if (metric === 'agentFixes') return world.agents.length > 0;
    // One a day. Whoever starts late in the week could never finish.
    if (metric === 'dailies') return goal <= daysLeftInWeek(ctx.now) - Number(todayIsDone);
    return !metric.startsWith('bug:') || BUGS[metric.slice(4) as BugType].unlockLevel <= world.player.level;
  });
  world.challenges = shuffle(createRng(hashSeed(world.player.seed, week)), possible)
    .slice(0, ECONOMY.weeklyCount)
    .map((key) => ({ periodKey: week, key, goal: CHALLENGES[key].goal, progress: 0, claimedAt: null }));
}

/** Marks a finished challenge as collected. Returns the money. */
export function payChallenge(world: World, ctx: Ctx, challenge: Challenge): number {
  challenge.claimedAt = ctx.now;
  world.player.reputation += ECONOMY.weeklyRep;
  world.player.tokens = EFFECTS.tokenCap[world.equipment.server]!;
  return earn(world, challengeReward(world.player.level));
}

export const challengeReward = (level: number) => Math.round(payRate(fractionalTier(level)) * ECONOMY.weeklyEffort);
