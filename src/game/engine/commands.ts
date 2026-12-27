// One function per thing a player can do. Each either changes the world or throws a GameError and
// changes nothing that will be saved. Repeating a command that already succeeded is harmless: every
// purchase names the tier or id it expects, and every reward is tied to a one-way state change.
import { AGENTS, AGENT_REFUND, AGENT_STATS, REHIRE_GROWTH, STAT_UPGRADES, QUIRK_KEYS, type AgentStat, type AgentType } from '../config/agents';
import { BUGS, BUG_TYPES, type BugType, MAX_DIFFICULTY, bugValue } from '../config/bugs';
import { CONTRACTS, CONTRACT_KEYS, fractionalTier } from '../config/contracts';
import { ECONOMY, crittersOn, payRate, xpRate } from '../config/economy';
import { EFFECTS, EQUIPMENT } from '../config/equipment';
import { FEATURES } from '../config/levels';
import { COSMETICS, OFFICE_TIERS } from '../config/office';
import { puzzleFor } from '../puzzles';
import { createRng, hashSeed, int, pick } from '../rng';
import { type Agent, type Contract, type Ctx, type GameEvent, GameError, type World } from '../types';
import { agentPower, canAttempt, dispatch, openReviews, reviewPatch, runTests, settle, startJob } from './agents';
import { specFor } from './project';
import { type Emit, addXp, challengeReward, checkAchievements, comboWindow, count, deliver, earn, fixBug, xpGain } from './rewards';
import type { Command } from './schema';
import { activeContracts, cancelJob, contractSlots, endContract, fillBoard, hotfixEnds, isHeld, offers, openBugs, roll, startContract } from './world';

type Run<T extends Command['type']> = (world: World, ctx: Ctx, command: Extract<Command, { type: T }>, emit: Emit) => void;

const refuse = (code: GameError['code'], message: string, retryMs?: number): never => {
  throw new GameError(code, message, retryMs);
};
const activeContract = (world: World, id: string): Contract =>
  world.contracts.find((c) => c.id === id && c.status === 'active') ?? refuse('not_found', 'That contract is not on your desk.');
const agentById = (world: World, id: string): Agent => world.agents.find((a) => a.id === id) ?? refuse('not_found', 'That agent does not work here.');

function spend(world: World, cost: number): void {
  if (world.player.money < cost) refuse('cannot_afford', 'Not enough money yet.');
  world.player.money -= cost;
}
const needLevel = (world: World, level: number) => {
  if (world.player.level < level) refuse('locked', `Unlocks at level ${level}.`);
};

export const hireCost = (world: Pick<World, 'agents'>, type: AgentType) =>
  Math.round(AGENTS[type].hireCost * Math.pow(REHIRE_GROWTH, world.agents.filter((a) => a.type === type).length));
export const upgradeCost = (agent: Pick<Agent, 'type' | 'tiers'>, stat: AgentStat) =>
  Math.round(AGENTS[agent.type].hireCost * STAT_UPGRADES[stat].costShare * Math.pow(STAT_UPGRADES[stat].growth, agent.tiers[stat]));

/** What comes back when an agent leaves: half of what the last one of their kind cost, and half of their training. */
export function refundFor(world: Pick<World, 'agents'>, agent: Agent): number {
  const others = world.agents.filter((a) => a.id !== agent.id);
  let spent = hireCost({ agents: others }, agent.type);
  for (const stat of AGENT_STATS) for (let tier = 0; tier < agent.tiers[stat]; tier++) spent += upgradeCost({ type: agent.type, tiers: { ...agent.tiers, [stat]: tier } }, stat);
  return Math.floor(spent * AGENT_REFUND);
}

/** Checks an answer against the puzzle and against the clock. */
function checkAnswer(world: World, ctx: Ctx, source: { contract: Pick<Contract, 'key' | 'kind'>; type: BugType; seed: number; difficulty: number }, startedAt: number, solution: unknown): void {
  const puzzle = puzzleFor(source.type);
  const spec = specFor(source.contract, source);
  // Two hands do one thing at a time: having several open at once saves nothing.
  // A time still to come was written before the clock was set back. It says nothing.
  const since = Math.max(...[startedAt, world.player.lastFixAt ?? 0].map((at) => (at > ctx.now ? 0 : at)));
  const wait = puzzle.minMs(spec, world.equipment) - (ctx.now - since);
  if (wait > 0) refuse('too_fast', 'That was faster than humanly possible.', Math.ceil(wait));
  const parsed = puzzle.solution.safeParse(solution);
  if (!parsed.success || !puzzle.validate(spec, parsed.data)) refuse('invalid', 'That repair does not hold.');
}

/** Working by hand helps everyone: jobs jump ahead and some tokens come back. */
function handBonus(world: World, ctx: Ctx, type: BugType): void {
  const { player } = world;
  player.combo = player.lastFixAt !== null && ctx.now - player.lastFixAt <= comboWindow(world, type) ? player.combo + 1 : 1;
  player.lastFixAt = ctx.now;
  player.stats.bestCombo = Math.max(player.stats.bestCombo, player.combo);
  const cap = EFFECTS.tokenCap[world.equipment.server]!;
  player.tokens = Math.min(cap, player.tokens + cap * ECONOMY.tokenPerHandFix);
  for (const job of world.jobs) {
    if (job.status !== 'active') continue;
    const push = Math.min(ECONOMY.pushMs, Math.max(0, job.endsAt - ctx.now - ECONOMY.pushLeavesMs));
    job.startedAt -= push;
    job.endsAt -= push;
  }
}

/** Luck that depends on the moment. Not `roll`: its counter also says which agent is next in line for compute. */
const callLuck = (world: World, ctx: Ctx, tag: string) => createRng(hashSeed(world.player.seed, tag, ctx.now));

function scheduleHotfix(world: World, ctx: Ctx, soon = false): void {
  const [min, max] = ECONOMY.hotfixEveryMs;
  world.player.nextHotfixAt = ctx.now + (soon ? ECONOMY.hotfixFirstMs : int(callLuck(world, ctx, 'hotfix-wait'), min, max));
}

/** Hotfix requests come and go only while somebody is playing. */
function refreshHotfix(world: World, ctx: Ctx, wasAway: boolean, emit: Emit): void {
  const { player } = world;
  if (player.level < FEATURES.hotfix) return;
  if (player.hotfix && ctx.now > hotfixEnds(player.hotfix)) {
    player.hotfix = null;
    scheduleHotfix(world, ctx);
  }
  if (player.hotfix) return;
  if (player.nextHotfixAt === null || wasAway) return scheduleHotfix(world, ctx, true);
  if (ctx.now < player.nextHotfixAt) return;
  const rng = callLuck(world, ctx, 'hotfix');
  const types = BUG_TYPES.filter((t) => BUGS[t].unlockLevel <= player.level);
  const type = pick(rng, types);
  const difficulty = Math.min(MAX_DIFFICULTY, 1 + Math.floor(player.level / ECONOMY.hotfixLevelsPerDifficulty));
  const effort = bugValue(type, difficulty) * ECONOMY.hotfixPay;
  const tier = fractionalTier(player.level);
  player.hotfix = {
    id: ctx.uuid(), type, difficulty, seed: int(rng, 1, 2 ** 31 - 1),
    key: pick(rng, CONTRACT_KEYS.filter((k) => CONTRACTS[k].level <= player.level)),
    pay: Math.round(effort * payRate(tier)), xp: Math.round(effort * ECONOMY.hotfixXpShare * xpRate(tier)),
    expiresAt: ctx.now + ECONOMY.hotfixWindowMs, takenAt: null,
  };
  emit({ type: 'hotfix', id: player.hotfix.id });
}

const COMMANDS: { [T in Command['type']]: Run<T> } = {
  sync() {},
  session() {},

  claim(world, ctx, { contractId, bugId }) {
    const bug = activeContract(world, contractId).bugs.find((b) => b.id === bugId && b.status !== 'hidden');
    if (!bug) return refuse('not_found', 'No such bug here.');
    if (bug.status === 'fixed') return;
    if (bug.claimedAt === null || ctx.now - bug.claimedAt > ECONOMY.claimMs) bug.claimedAt = ctx.now;
    // The player wants this one: whoever was on it steps aside.
    for (const job of world.jobs.filter((j) => j.bugId === bugId)) cancelJob(world, job, ctx.now);
  },

  release(world, _ctx, { contractId, bugId }) {
    const bug = world.contracts.find((c) => c.id === contractId)?.bugs.find((b) => b.id === bugId);
    if (bug) bug.claimedAt = null;
  },

  repair(world, ctx, { contractId, bugId, solution }, emit) {
    const contract = activeContract(world, contractId);
    const bug = contract.bugs.find((b) => b.id === bugId && b.status !== 'hidden');
    if (!bug) return refuse('not_found', 'No such bug here.');
    if (bug.status === 'fixed') return;
    if (bug.claimedAt === null) return refuse('stale', 'Open the bug before repairing it.');
    checkAnswer(world, ctx, { contract, ...bug }, bug.claimedAt, solution);
    // The database keeps it in 32 bits, and a puzzle can lie open for longer than those 24 days.
    const took = Math.min(ctx.now - bug.claimedAt, 2 ** 31 - 1);
    const mastery = world.mastery[bug.type];
    // Below zero when the clock was set back meanwhile. Nobody knows how long that one took.
    if (took >= 0) mastery.bestMs = mastery.bestMs === null ? took : Math.min(mastery.bestMs, took);
    for (const job of world.jobs.filter((j) => j.bugId === bugId)) cancelJob(world, job, ctx.now);
    handBonus(world, ctx, bug.type);
    fixBug(world, ctx, contract, bug, 'player', ctx.now, emit);

    const every = EFFECTS.multiFixEvery[world.equipment.multi_fix]!;
    if (every && ++world.player.multiFixCharge >= every) {
      const spare = activeContracts(world)
        .flatMap((c) => openBugs(c).map((b) => ({ c, b })))
        .filter(({ c, b }) => c.kind !== 'tutorial' && !isHeld(b, ctx.now))
        .sort((x, y) => Number(y.b.type === bug.type) - Number(x.b.type === bug.type) || x.b.difficulty - y.b.difficulty)[0];
      if (spare) {
        world.player.multiFixCharge = 0;
        for (const job of world.jobs.filter((j) => j.bugId === spare.b.id)) cancelJob(world, job, ctx.now);
        fixBug(world, ctx, spare.c, spare.b, 'player', ctx.now, emit, true);
      }
    }
  },

  run_tests(world, _ctx, { contractId }, emit) {
    runTests(activeContract(world, contractId), 'player', emit);
  },

  scan(world, _ctx, { contractId, fileIndex }, emit) {
    if (world.equipment.scanner < 2) return refuse('locked', 'You need a deep scanner for that.');
    const contract = activeContract(world, contractId);
    const found = contract.bugs.filter((b) => b.status === 'hidden' && (world.equipment.scanner >= 3 || b.fileIndex === fileIndex));
    if (!found.length) return;
    for (const bug of found) bug.status = 'open';
    contract.green = false;
    emit({ type: 'revealed', contractId, bugIds: found.map((b) => b.id), by: 'player' });
  },

  deliver(world, ctx, { contractId }, emit) {
    const contract = world.contracts.find((c) => c.id === contractId && c.status === 'active');
    if (!contract) return; // already delivered; never paid twice
    if (!contract.green) return refuse('not_allowed', 'All tests must pass first.');
    deliver(world, ctx, contract, 'player', ctx.now, emit);
  },

  accept(world, ctx, { contractId }, emit) {
    const contract = world.contracts.find((c) => c.id === contractId);
    if (!contract) return refuse('stale', 'That offer is gone.');
    if (contract.status === 'active') return;
    if (activeContracts(world).length >= contractSlots(world)) return refuse('not_allowed', 'Your desk is full. Deliver something first.');
    startContract(contract, ctx, EFFECTS.hiddenBugMult[world.equipment.test_suite]!);
    emit({ type: 'accepted', contractId, by: 'player' });
    fillBoard(world, ctx);
  },

  abandon(world, ctx, { contractId }) {
    const contract = world.contracts.find((c) => c.id === contractId && c.status === 'active');
    if (!contract) return;
    if (contract.kind === 'tutorial') return refuse('not_allowed', 'You cannot walk out on your first client.');
    endContract(world, contract, 'abandoned', ctx.now);
    world.player.reputation = Math.max(0, world.player.reputation - ECONOMY.abandonRepLoss);
  },

  reroll(world, ctx) {
    const wait = (world.player.rerolledAt ?? -Infinity) + ECONOMY.rerollCooldownMs - ctx.now;
    if (wait > 0) return refuse('too_fast', 'The board was just refreshed.', wait);
    world.player.rerolledAt = ctx.now;
    for (const offer of offers(world)) if (offer.kind === 'standard') world.contracts.splice(world.contracts.indexOf(offer), 1);
    fillBoard(world, ctx);
  },

  squash(world, ctx, { contractId }, emit) {
    const contract = activeContract(world, contractId);
    const { earliestMs, max, pay } = crittersOn(contract);
    const wait = (contract.critterAt ?? contract.acceptedAt!) + earliestMs - ctx.now;
    if (wait > 0) return refuse('too_fast', 'It was already gone.', wait);
    if (contract.critters >= max) return refuse('not_allowed', 'That was the last of them.');
    contract.critters++;
    contract.critterAt = ctx.now;
    count(world, 'critters');
    emit({ type: 'money', amount: earn(world, contract.payRate * pay), reason: 'critter' });
  },

  take_hotfix(world, ctx, { id }) {
    const { hotfix } = world.player;
    if (!hotfix || hotfix.id !== id) return refuse('stale', 'Somebody else got that one.');
    hotfix.takenAt ??= ctx.now;
  },

  fix_hotfix(world, ctx, { id, solution }, emit) {
    const { hotfix } = world.player;
    if (!hotfix || hotfix.id !== id) return; // already paid or expired
    if (hotfix.takenAt === null) return refuse('stale', 'Take the request first.');
    checkAnswer(world, ctx, { contract: { key: hotfix.key, kind: 'standard' }, ...hotfix }, hotfix.takenAt, solution);
    world.player.hotfix = null;
    scheduleHotfix(world, ctx);
    handBonus(world, ctx, hotfix.type);
    world.mastery[hotfix.type].fixed++;
    count(world, 'handFixes');
    count(world, 'hotfixes');
    count(world, `bug:${hotfix.type}`);
    emit({ type: 'repaired', bugId: id, contractId: 'hotfix', by: 'player', bug: hotfix.type, money: earn(world, hotfix.pay), xp: xpGain(world, hotfix.xp), combo: world.player.combo });
    addXp(world, ctx, hotfix.xp, emit);
  },

  buy_equipment(world, _ctx, { key, tier }) {
    const owned = world.equipment[key];
    if (tier <= owned) return;
    const next = EQUIPMENT[key].tiers[tier];
    if (!next || tier !== owned + 1) return refuse('invalid', 'Buy the tiers in order.');
    needLevel(world, Math.max(FEATURES.shop, next.level));
    spend(world, next.cost);
    world.equipment[key] = tier;
  },

  buy_office(world, _ctx, { tier }) {
    if (tier <= world.player.officeTier) return;
    const next = OFFICE_TIERS[tier];
    if (!next || tier !== world.player.officeTier + 1) return refuse('invalid', 'One move at a time.');
    needLevel(world, next.level);
    spend(world, next.cost);
    world.player.officeTier = tier;
  },

  buy_cosmetic(world, _ctx, { key }) {
    if (world.cosmetics.includes(key)) return;
    const item = COSMETICS[key];
    if (item.cost === null) return refuse('locked', item.text);
    needLevel(world, item.level);
    spend(world, item.cost);
    world.cosmetics.push(key);
    if (item.kind === 'decor') world.settings.decor.push(key);
  },

  hire(world, ctx, { agentType, agentId }) {
    if (world.agents.some((a) => a.id === agentId)) return;
    const def = AGENTS[agentType];
    needLevel(world, def.unlockLevel);
    if (world.agents.length >= OFFICE_TIERS[world.player.officeTier]!.desks) return refuse('not_allowed', 'No free desk. You need a bigger office.');
    if (agentType === 'orchestrator' && world.agents.some((a) => a.type === 'orchestrator')) return refuse('not_allowed', 'One conductor is enough.');
    spend(world, hireCost(world, agentType));
    const rng = roll(world, 'hire');
    const free = def.names.filter((n) => !world.agents.some((a) => a.name === n));
    world.agents.push({
      id: agentId, type: agentType, name: free.length ? pick(rng, free) : `${pick(rng, def.names)} ${int(rng, 2, 99)}`,
      seed: int(rng, 1, 2 ** 31 - 1), quirk: pick(rng, QUIRK_KEYS), level: 1, xp: 0,
      tiers: { speed: 0, accuracy: 0, context: 0, efficiency: 0, multitask: 0 },
      contractId: null, paused: false, fixed: 0, failed: 0, hiredAt: ctx.now,
    });
  },

  upgrade_agent(world, _ctx, { agentId, stat, tier }) {
    const agent = agentById(world, agentId);
    if (tier <= agent.tiers[stat]) return;
    if (tier !== agent.tiers[stat] + 1 || tier > STAT_UPGRADES[stat].maxTier) return refuse('invalid', 'That upgrade is not available.');
    if (agent.type === 'orchestrator') return refuse('not_allowed', 'There is nothing left to teach.');
    spend(world, upgradeCost(agent, stat));
    agent.tiers[stat] = tier;
  },

  assign_agent(world, ctx, { agentId, contractId }) {
    const agent = agentById(world, agentId);
    if (contractId) activeContract(world, contractId);
    agent.contractId = contractId;
    if (contractId) for (const job of world.jobs.filter((j) => j.agentId === agentId && j.contractId !== contractId && j.status === 'active')) cancelJob(world, job, ctx.now);
  },

  assign_bug(world, ctx, { agentId, contractId, bugId }) {
    const agent = agentById(world, agentId);
    const contract = activeContract(world, contractId);
    const bug = contract.bugs.find((b) => b.id === bugId && b.status === 'open');
    if (!bug) return refuse('not_found', 'That bug is already gone.');
    if (contract.kind === 'tutorial') return refuse('not_allowed', 'This one is yours.');
    const power = agentPower(world, agent);
    if (!canAttempt(agent, power, bug)) return refuse('not_allowed', `${agent.name} cannot handle that one.`);
    if (world.jobs.some((j) => j.bugId === bugId && j.agentId === agentId)) return;
    for (const job of world.jobs.filter((j) => j.bugId === bugId)) cancelJob(world, job, ctx.now);
    const own = world.jobs.filter((j) => j.agentId === agentId && j.status === 'active');
    if (own.length >= power.slots) cancelJob(world, own[0]!, ctx.now);
    agent.paused = false;
    bug.claimedAt = null;
    if (typeof startJob(world, ctx, agent, power, { kind: 'repair', contract, bug }, ctx.now) === 'number') refuse('cannot_afford', 'Not enough compute tokens.');
  },

  cancel_job(world, ctx, { jobId }) {
    const job = world.jobs.find((j) => j.id === jobId);
    if (!job) return;
    cancelJob(world, job, ctx.now);
    // Left alone for a while, or the same agent would start on it again within this very command.
    const bug = world.contracts.flatMap((c) => c.bugs).find((b) => b.id === job.bugId);
    if (bug) bug.claimedAt = ctx.now;
  },

  pause_agent(world, ctx, { agentId, paused }) {
    const agent = agentById(world, agentId);
    agent.paused = paused;
    if (paused) for (const job of world.jobs.filter((j) => j.agentId === agentId && j.status === 'active')) cancelJob(world, job, ctx.now);
  },

  dismiss_agent(world, ctx, { agentId }) {
    const agent = world.agents.find((a) => a.id === agentId);
    if (!agent) return;
    for (const job of world.jobs.filter((j) => j.agentId === agentId)) cancelJob(world, job, ctx.now);
    // Not `earn`: getting money back is not income.
    world.player.money += refundFor(world, agent);
    world.agents.splice(world.agents.indexOf(agent), 1);
  },

  review(world, ctx, { jobId, approve }, emit) {
    const job = world.jobs.find((j) => j.id === jobId && j.status === 'review');
    if (job) reviewPatch(world, ctx, job, approve, emit);
  },

  claim_challenge(world, ctx, { key }, emit) {
    const challenge = world.challenges.find((c) => c.key === key);
    if (!challenge || challenge.claimedAt !== null) return;
    if (challenge.progress < challenge.goal) return refuse('not_allowed', 'Not finished yet.');
    challenge.claimedAt = ctx.now;
    world.player.reputation += ECONOMY.weeklyRep;
    world.player.tokens = EFFECTS.tokenCap[world.equipment.server]!;
    emit({ type: 'money', amount: earn(world, challengeReward(world.player.level)), reason: 'challenge' });
  },

  automation(world, ctx, { autoApprove, autoDeliver, autoAccept }, emit) {
    if (autoApprove) {
      needLevel(world, FEATURES.autoApprove);
      // Also those that are waiting already: nobody will come back to them.
      for (const job of openReviews(world)) reviewPatch(world, ctx, job, true, emit);
    }
    world.player.autoApprove = autoApprove ?? world.player.autoApprove;
    world.player.autoDeliver = autoDeliver ?? world.player.autoDeliver;
    world.player.autoAccept = autoAccept ?? world.player.autoAccept;
  },

  rename(world, _ctx, { company }) {
    world.player.company = company;
  },

  settings(world, _ctx, { settings }) {
    const next = { ...world.settings, ...settings };
    if (![next.theme, next.trail, ...next.decor].every((key) => world.cosmetics.includes(key))) return refuse('locked', 'You do not own that yet.');
    if (COSMETICS[next.theme].kind !== 'theme' || COSMETICS[next.trail].kind !== 'trail') return refuse('invalid', 'That does not go there.');
    next.decor = [...new Set(next.decor)].filter((key) => COSMETICS[key].kind === 'decor');
    world.settings = next;
  },

  tutorial(world, _ctx, { step, done, seen }) {
    const { tutorial } = world;
    // Progress only moves forward, so an older tab cannot replay the introduction.
    tutorial.step = Math.max(tutorial.step, step ?? 0);
    tutorial.done ||= done ?? false;
    if (seen && !tutorial.seen.includes(seen)) tutorial.seen.push(seen);
  },
};

/** Catches the world up, runs one command and lets the agents react. Throws GameError if refused. */
export function execute(world: World, ctx: Ctx, command: Command): GameEvent[] {
  // Sent by a page that is closing. Catching up here would hand the report about the time away to nobody.
  if (command.type === 'session') return [];
  const events: GameEvent[] = [];
  const emit: Emit = (event) => events.push(event);
  const wasAway = ctx.now - world.player.settledAt >= ECONOMY.offlineAfterMs;
  settle(world, ctx, emit);
  refreshHotfix(world, ctx, wasAway, emit);
  (COMMANDS[command.type] as Run<Command['type']>)(world, ctx, command as never, emit);
  dispatch(world, ctx, emit);
  checkAchievements(world, ctx, emit);
  return events;
}
