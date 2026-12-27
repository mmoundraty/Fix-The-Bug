// The agent engine. Jobs have a start, an end and a seed; outcomes are decided when time passes
// the end. Nothing runs in the background: `settle` catches the world up whenever it is loaded.
import { AGENTS, AGENT_LEVEL_ACCURACY, AGENT_LEVEL_SPEED, AGENT_MAX_LEVEL, type AgentType, QUIRKS, STAT_UPGRADES, agentXpToNext } from '../config/agents';
import { type BugType, bugValue } from '../config/bugs';
import { ECONOMY } from '../config/economy';
import { EFFECTS } from '../config/equipment';
import { FEATURES } from '../config/levels';
import { chance, createRng, float, hashSeed, int, weighted } from '../rng';
import type { Agent, AwayReport, Bug, Contract, Ctx, GameEvent, Job, JobKind, World } from '../types';
import { type Emit, addXp, checkAchievements, count, deliver, earn, fixBug, refreshChallenges } from './rewards';
import { activeContracts, contractSlots, endJob, fillBoard, hasHidden, isHeld, offers, openBugs, roll, startContract, tokenCap } from './world';

const working = (type: AgentType) => (w: Pick<World, 'agents'>) => w.agents.some((a) => a.type === type && !a.paused);
const hasOrchestrator = working('orchestrator');
const hasSenior = working('senior');
const hasTester = working('tester');

/** An agent's effective numbers after level, upgrades, quirk and equipment. */
export function agentPower(world: Pick<World, 'agents' | 'equipment'>, agent: Agent, away = false) {
  const def = AGENTS[agent.type];
  const quirk = QUIRKS[agent.quirk];
  const trained = (stat: 'speed' | 'accuracy' | 'context' | 'multitask') => STAT_UPGRADES[stat].step * agent.tiers[stat];
  return {
    speed:
      def.speed * (1 + trained('speed')) * (1 + AGENT_LEVEL_SPEED * (agent.level - 1)) *
      EFFECTS.agentSpeed[world.equipment.gpu]! * (hasOrchestrator(world) ? ECONOMY.orchestratorSpeed : 1) *
      (quirk.speed ?? 1) * ((away && quirk.awaySpeed) || 1),
    accuracy: Math.min(ECONOMY.maxOdds, def.accuracy + trained('accuracy') + AGENT_LEVEL_ACCURACY * (agent.level - 1) + (quirk.accuracy ?? 0)),
    context: def.context + trained('context'),
    tokens: def.efficiency * Math.pow(STAT_UPGRADES.efficiency.step, agent.tiers.efficiency) * (quirk.tokens ?? 1),
    slots: def.multitask + trained('multitask'),
  };
}
export type AgentPower = ReturnType<typeof agentPower>;

/** How well a bug suits an agent: 2 = specialty, 1 = can do it, 0 = cannot. */
export function fit(type: AgentType, bug: BugType): 0 | 1 | 2 {
  const def = AGENTS[type];
  return def.specialties.includes(bug) ? 2 : def.canFix.includes(bug) ? 1 : 0;
}

/** An agent will stretch one difficulty beyond its context, with worse odds. */
export const canAttempt = (agent: Agent, power: AgentPower, bug: Pick<Bug, 'type' | 'difficulty'>) =>
  bug.difficulty <= power.context + 1 && fit(agent.type, bug.type) > 0;

function successChance(agent: Agent, power: AgentPower, bug: Pick<Bug, 'type' | 'difficulty' | 'attempts'>): number {
  const p =
    power.accuracy + (fit(agent.type, bug.type) === 2 ? ECONOMY.specialtyAccuracy : 0) -
    Math.max(0, bug.difficulty - power.context) * ECONOMY.stretchPenalty + bug.attempts * ECONOMY.retryBonus;
  return Math.min(ECONOMY.maxOdds, Math.max(ECONOMY.minOdds, p));
}

type Task = { kind: JobKind; contract: Contract; bug?: Bug };

const effortOf = ({ kind, contract, bug }: Task) =>
  Math.pow(ECONOMY.workGrowth, contract.tier - 1) *
  (kind === 'repair' ? bugValue(bug!.type, bug!.difficulty)
  : kind === 'test' ? ECONOMY.testEffort * (1 + contract.bugs.length * ECONOMY.testPerBug)
  : ECONOMY.searchEffort);

function planJob(agent: Agent, power: AgentPower, task: Task) {
  const effort = effortOf(task);
  const boost = task.bug && fit(agent.type, task.bug.type) === 2 ? ECONOMY.specialtySpeed : 1;
  return {
    ms: (effort / (power.speed * boost)) * 60_000,
    tokens: Math.max(1, Math.round(effort * ECONOMY.tokensPerEffort * power.tokens)),
  };
}

export const openReviews = (w: World) => w.jobs.filter((j) => j.status === 'review');

/** What is waiting on one contract. Listed once per step, because a big team on a long night asks thousands of times. */
interface Work {
  contract: Contract;
  /** All open bugs, including those somebody is on. */
  left: number;
  free: Bug[];
}
const openWork = (world: World, busy: Set<string>, at: number, away: boolean): Work[] =>
  world.contracts
    .filter((c) => c.status === 'active' && c.kind !== 'tutorial')
    .map((contract) => {
      const open = openBugs(contract);
      return { contract, left: open.length, free: open.filter((b) => !busy.has(b.id) && (away || !isHeld(b, at))) };
    });

/** Testing agents run the tests. An orchestrator without one does it, slowly, or nothing would ever be delivered. */
export const runsTests = (world: Pick<World, 'agents'>, agent: Agent) => agent.type === 'tester' || (agent.type === 'orchestrator' && !hasTester(world));

function nextTask(world: World, agent: Agent, power: AgentPower, work: Work[], busy: Set<string>): Task | null {
  const mine = agent.contractId ? work.filter((w) => w.contract.id === agent.contractId) : work;

  if (runsTests(world, agent)) {
    const ready = mine.find((w) => !w.contract.green && w.left === 0 && !busy.has(w.contract.id));
    if (ready) return { kind: 'test', contract: ready.contract };
  }

  const smart = hasOrchestrator(world);
  let found: Task | null = null;
  let best = -Infinity;
  mine.forEach(({ contract, left, free }, order) => {
    for (const bug of free) {
      if (busy.has(bug.id) || !canAttempt(agent, power, bug)) continue;
      // Left to themselves, agents take their own specialty first and otherwise whatever comes next. An orchestrator
      // saves work for whoever does it best and pushes the contract that is closest to finished.
      const suits = fit(agent.type, bug.type);
      let score = suits * 10 - order * 4 - bug.index * 0.05;
      if (smart) {
        const specialist = suits === 1 && world.agents.some((a) => a.id !== agent.id && !a.paused && fit(a.type, bug.type) === 2);
        score += (specialist ? -8 : 0) + bug.difficulty - left * 0.3 + order * 4;
      }
      if (score > best) (best = score), (found = { kind: 'repair', contract, bug });
    }
  });

  if (agent.type === 'tester' && best < 20) {
    const hiding = mine.find((w) => hasHidden(w.contract) && !busy.has(w.contract.id));
    if (hiding) return { kind: 'search', contract: hiding.contract };
  }
  return found;
}

/** Starts a job if there are tokens for it. Returns the job, or how many tokens it is waiting for. */
export function startJob(world: World, ctx: Ctx, agent: Agent, power: AgentPower, task: Task, at: number): Job | number {
  const plan = planJob(agent, power, task);
  // A job that costs more than the tank holds may run on a full tank.
  const need = Math.min(plan.tokens, tokenCap(world));
  if (world.player.tokens < need) return need - world.player.tokens;
  world.player.tokens -= need;
  world.player.stats.tokensSpent += need;
  const rng = roll(world, 'job');
  const job: Job = {
    id: ctx.uuid(), agentId: agent.id, contractId: task.contract.id, bugId: task.bug?.id ?? null, kind: task.kind, status: 'active',
    startedAt: at, endsAt: at + plan.ms * float(rng, ...ECONOMY.jobJitter), tokens: need, seed: int(rng, 1, 2 ** 31 - 1), flawed: false, resolvedAt: null,
  };
  world.jobs.push(job);
  return job;
}

const gainAgentXp = (agent: Agent, effort: number, emit: Emit) => train(agent, effort * (QUIRKS[agent.quirk].learning ?? 1), emit);
function train(agent: Agent, xp: number, emit: Emit): void {
  if (agent.level >= AGENT_MAX_LEVEL) return;
  agent.xp += xp;
  while (agent.level < AGENT_MAX_LEVEL && agent.xp >= agentXpToNext(agent.level)) {
    agent.xp -= agentXpToNext(agent.level);
    agent.level++;
    emit({ type: 'agent_level', agentId: agent.id, level: agent.level });
  }
}

/** Everything an agent has learned so far, in XP. */
function training(agent: Agent): number {
  let xp = agent.xp;
  for (let level = 1; level < agent.level; level++) xp += agentXpToNext(level);
  return xp;
}

const mayRegress = (agent: Agent, contract: Contract, bug: Bug) =>
  !bug.regression && agent.quirk !== 'lucky' && contract.bugs.filter((b) => b.regression).length < ECONOMY.maxRegressionsPerContract;

/** An agent's patch went in but broke something else: a small new bug in the same file. */
function addRegression(world: World, ctx: Ctx, contract: Contract, from: Bug, seed: number): Bug {
  const bug: Bug = {
    id: ctx.uuid(), index: Math.max(...contract.bugs.map((b) => b.index)) + 1, fileIndex: from.fileIndex, type: 'syntax', difficulty: 1,
    seed: hashSeed(seed, 'regression'), status: 'open', claimedAt: null, attempts: 0, regression: true, fixedBy: null, fixedAt: null,
  };
  contract.bugs.push(bug);
  contract.green = false;
  count(world, 'regressions');
  return bug;
}

/** Runs the test suite. Hidden bugs only surface once every known bug is fixed. */
export function runTests(contract: Contract, by: string, emit: Emit): void {
  if (openBugs(contract).length === 0) {
    const hidden = contract.bugs.filter((b) => b.status === 'hidden');
    for (const bug of hidden) bug.status = 'open';
    if (hidden.length) emit({ type: 'revealed', contractId: contract.id, bugIds: hidden.map((b) => b.id), by });
    else contract.green = true;
  }
  emit({ type: 'tests', contractId: contract.id, green: contract.green, by });
}

function resolveRepair(world: World, ctx: Ctx, agent: Agent, contract: Contract, bug: Bug, job: Job, at: number, emit: Emit): void {
  const rng = createRng(job.seed);
  const effort = bugValue(bug.type, bug.difficulty);
  const fixed = () => {
    endJob(world, job, 'done', at);
    agent.fixed++;
    gainAgentXp(agent, effort, emit);
    fixBug(world, ctx, contract, bug, agent.id, at, emit);
  };
  if (rng() < successChance(agent, agentPower(world, agent), bug)) return fixed();

  let kind = weighted(rng, Object.entries(ECONOMY.trouble) as [keyof typeof ECONOMY.trouble, number][]);
  if (kind === 'regression' && !mayRegress(agent, contract, bug)) kind = 'fail';
  if (kind === 'review' && openReviews(world).length >= ECONOMY.maxOpenReviews) kind = 'slow';
  if (kind === 'review') {
    const flawed = chance(rng, ECONOMY.flawedShare);
    if (hasOrchestrator(world) || (agent.type !== 'senior' && hasSenior(world))) {
      // The orchestrator or a senior colleague looks at it: good patches go in, bad ones go back for another try.
      if (!flawed) return fixed();
      kind = 'slow';
    } else if (world.player.autoApprove && world.player.level >= FEATURES.autoApprove) {
      if (!flawed) return fixed();
      kind = mayRegress(agent, contract, bug) ? 'regression' : 'fail';
    } else {
      job.flawed = flawed;
      job.status = 'review';
      return emit({ type: 'agent_trouble', agentId: agent.id, bugId: bug.id, kind: 'review' });
    }
  }
  bug.attempts++;
  if (kind === 'slow') {
    // Same job, more time and a few more tokens. The next roll is easier.
    const length = job.endsAt - job.startedAt;
    job.startedAt = at - length * (1 - ECONOMY.slowTime);
    job.endsAt = at + length * ECONOMY.slowTime;
    job.seed = hashSeed(job.seed, bug.attempts);
    const more = Math.min(world.player.tokens, Math.round(job.tokens * ECONOMY.slowTokens));
    world.player.tokens -= more;
    count(world, 'tokensSpent', more);
    emit({ type: 'agent_trouble', agentId: agent.id, bugId: bug.id, kind: 'slow' });
  } else if (kind === 'regression') {
    fixed();
    const created = addRegression(world, ctx, contract, bug, job.seed);
    emit({ type: 'agent_trouble', agentId: agent.id, bugId: bug.id, kind: 'regression', newBugId: created.id });
  } else {
    endJob(world, job, 'failed', at);
    agent.failed++;
    gainAgentXp(agent, effort * ECONOMY.learn.failed, emit);
    emit({ type: 'agent_trouble', agentId: agent.id, bugId: bug.id, kind: 'fail' });
  }
}

/** Player's verdict on a patch. Rejecting is always safe; approving a flawed patch causes a regression, where one is allowed. */
export function reviewPatch(world: World, ctx: Ctx, job: Job, approve: boolean, emit: Emit): void {
  const contract = world.contracts.find((c) => c.id === job.contractId);
  const bug = contract?.bugs.find((b) => b.id === job.bugId);
  const agent = world.agents.find((a) => a.id === job.agentId);
  endJob(world, job, approve ? 'done' : 'failed', ctx.now);
  if (!contract || !bug || !agent || bug.status !== 'open') return;
  const effort = bugValue(bug.type, bug.difficulty);
  count(world, 'reviews');
  if (approve) {
    agent.fixed++;
    gainAgentXp(agent, effort, emit);
    fixBug(world, ctx, contract, bug, agent.id, ctx.now, emit);
    if (job.flawed && mayRegress(agent, contract, bug)) {
      const created = addRegression(world, ctx, contract, bug, job.seed);
      emit({ type: 'agent_trouble', agentId: agent.id, bugId: bug.id, kind: 'regression', newBugId: created.id });
    }
  } else {
    bug.attempts++;
    // Only a bad patch is the agent's failure. A good one that was sent back is not.
    if (job.flawed) agent.failed++;
    gainAgentXp(agent, effort * (job.flawed ? ECONOMY.learn.caught : ECONOMY.learn.rejected), emit);
  }
}

function resolve(world: World, ctx: Ctx, job: Job, at: number, emit: Emit): void {
  const contract = world.contracts.find((c) => c.id === job.contractId);
  const agent = world.agents.find((a) => a.id === job.agentId);
  const bug = contract?.bugs.find((b) => b.id === job.bugId);
  if (!contract || !agent || (job.kind === 'repair' && bug?.status !== 'open')) return endJob(world, job, 'cancelled', at);
  if (job.kind === 'repair') return resolveRepair(world, ctx, agent, contract, bug!, job, at, emit);

  endJob(world, job, 'done', at);
  gainAgentXp(agent, job.kind === 'test' ? ECONOMY.testEffort : ECONOMY.searchEffort, emit);
  if (job.kind === 'test') return runTests(contract, agent.id, emit);
  const hidden = contract.bugs.find((b) => b.status === 'hidden');
  if (!hidden) return;
  hidden.status = 'open';
  contract.green = false;
  emit({ type: 'revealed', contractId: contract.id, bugIds: [hidden.id], by: agent.id });
}

/** Deliveries and new contracts handled without the player. */
function automate(world: World, ctx: Ctx, at: number, emit: Emit): void {
  const orchestrator = world.agents.find((a) => a.type === 'orchestrator' && !a.paused);
  // Until there is an orchestrator, a testing agent runs the release pipeline.
  const by = orchestrator ?? (world.equipment.pipeline > 0 ? world.agents.find((a) => a.type === 'tester' && !a.paused) : undefined);
  if (!by) return;
  if (world.player.autoDeliver) {
    for (const contract of activeContracts(world)) {
      if (!contract.green || contract.kind === 'tutorial') continue;
      deliver(world, { ...ctx, now: at }, contract, by.id, at, emit);
      if (orchestrator) gainAgentXp(orchestrator, contract.effort * ECONOMY.orchestratorLearns, emit);
    }
  }
  if (world.player.autoAccept && (orchestrator || world.equipment.pipeline > 1)) {
    while (activeContracts(world).length < contractSlots(world)) {
      const pickable = offers(world).filter((c) => c.kind === 'standard').sort((a, b) => b.payRate * b.effort - a.payRate * a.effort)[0];
      if (!pickable) break;
      startContract(pickable, { ...ctx, now: at }, EFFECTS.hiddenBugMult[world.equipment.test_suite]!);
      emit({ type: 'accepted', contractId: pickable.id, by: by.id });
      fillBoard(world, { ...ctx, now: at });
    }
  }
}

/** Plays the world forward one event at a time. Returns how far it got before the event limit. */
function advance(world: World, ctx: Ctx, from: number, to: number, away: boolean, emit: Emit): number {
  const cap = tokenCap(world);
  const perMs = EFFECTS.tokensPerMinute[world.equipment.server]! / 60_000;
  let at = from;
  const passTime = (until: number) => {
    world.player.tokens = Math.min(cap, world.player.tokens + (until - at) * perMs);
    at = until;
  };
  for (let events = 0; events < ECONOMY.maxCatchUpEvents; events++) {
    automate(world, ctx, at, emit);
    // Bugs already being handled, and contracts already being searched or tested.
    const busy = new Set(world.jobs.map((j) => j.bugId ?? j.contractId));
    const work = openWork(world, busy, at, away);
    let wake = Infinity;
    // Compute is handed out as a queue: if the next in line cannot afford its job, everyone behind it waits too.
    // Who is first in line moves on with every job, so nobody goes without for long.
    const first = world.player.rolls % Math.max(1, world.agents.length);
    queue: for (const agent of [...world.agents.slice(first), ...world.agents.slice(0, first)]) {
      if (agent.paused) continue;
      const power = agentPower(world, agent, away);
      let free = power.slots - world.jobs.filter((j) => j.agentId === agent.id && j.status === 'active').length;
      while (free-- > 0) {
        const task = nextTask(world, agent, power, work, busy);
        if (!task) break;
        const started = startJob(world, ctx, agent, power, task, at);
        if (typeof started === 'number') {
          // Look again once enough has trickled in.
          wake = at + Math.max(1000, started / perMs);
          break queue;
        }
        busy.add(started.bugId ?? started.contractId);
      }
    }
    const next = world.jobs.reduce((min, j) => (j.status === 'active' ? Math.min(min, j.endsAt) : min), wake);
    if (next > to) {
      passTime(to);
      return to;
    }
    passTime(Math.max(at, next));
    for (const job of world.jobs.filter((j) => j.status === 'active' && j.endsAt <= at)) resolve(world, ctx, job, at, emit);
  }
  return at;
}

/** Lets idle agents pick up work right now, without waiting for the next catch-up. */
export const dispatch = (world: World, ctx: Ctx, emit: Emit) => void advance(world, ctx, ctx.now, ctx.now, false, emit);

function comeBack(world: World, ctx: Ctx, gap: number, emit: Emit): void {
  const { player } = world;
  const from = player.settledAt;
  const worked = Math.min(gap, EFFECTS.offlineHours[world.equipment.night_ops]! * 3_600_000);
  const rate = EFFECTS.offlineRate[world.equipment.night_ops]!;
  const until = from + worked * rate;
  const before = { ...player.stats, reputation: player.reputation };
  const report: AwayReport = { awayMs: gap, workedMs: worked, rate, fixed: 0, contracts: 0, money: 0, xp: 0, tokens: 0, levels: 0, troubles: 0, agents: [] };
  const crew = new Map(world.agents.map((agent) => [agent.id, { agent, row: { id: agent.id, fixed: 0, trouble: 0 }, training: training(agent), failed: agent.failed }]));
  const tally = (event: GameEvent) => {
    if (event.type === 'level_up') report.levels++;
    if (event.type === 'repaired') {
      report.fixed++;
      const member = crew.get(event.by);
      if (member) member.row.fixed++;
    }
    if (event.type === 'delivered') report.contracts++;
    if (event.type === 'repaired' || event.type === 'delivered') {
      report.money += event.money;
      report.xp += event.xp;
    }
    if (event.type === 'agent_trouble') {
      report.troubles++;
      const member = crew.get(event.agentId);
      if (member) member.row.trouble++;
    }
  };
  const reached = advance(world, ctx, from, until, true, tally);
  report.tokens = player.stats.tokensSpent - before.tokensSpent;
  if (reached < until) {
    // A huge team on a long night: the rest goes at the average rate instead of simulating every job.
    // Whatever a job or a delivery changes has to be listed here.
    const more = (until - reached) / (reached - from);
    const scale = (n: number) => Math.round(n * more);
    report.money += earn(world, report.money * more);
    report.xp += addXp(world, ctx, report.xp * more, tally);
    player.reputation += scale(player.reputation - before.reputation);
    for (const stat of ['agentFixes', 'contracts', 'parBeaten', 'regressions', 'tokensSpent'] as const) count(world, stat, scale(player.stats[stat] - before[stat]));
    for (const key of ['fixed', 'contracts', 'troubles', 'tokens'] as const) report[key] += scale(report[key]);
    for (const { agent, row, ...was } of crew.values()) {
      train(agent, (training(agent) - was.training) * more, tally);
      agent.failed += scale(agent.failed - was.failed);
      agent.fixed += scale(row.fixed);
      row.fixed += scale(row.fixed);
      row.trouble += scale(row.trouble);
    }
    for (const job of world.jobs) (job.startedAt += until - reached), (job.endsAt += until - reached);
    for (const contract of activeContracts(world)) if (contract.acceptedAt! > from) contract.acceptedAt! += until - reached;
  }
  count(world, 'awayFixes', report.fixed);
  // The company's clock ran for `until - from`; line running jobs up with the real clock again.
  const shift = ctx.now - until;
  for (const job of world.jobs) (job.startedAt += shift), (job.endsAt += shift);
  for (const contract of activeContracts(world)) if (contract.acceptedAt! > from) contract.acceptedAt! += shift;
  player.tokens = Math.min(tokenCap(world), player.tokens + (shift / 60_000) * EFFECTS.tokensPerMinute[world.equipment.server]!);
  player.combo = 0;
  report.agents = [...crew.values()].map((m) => m.row).filter((a) => a.fixed || a.trouble);
  if (world.agents.length) emit({ type: 'away', report });
}

/**
 * Catches the world up to `ctx.now`. Short gaps run at full speed. Longer ones count as time away and
 * are limited by the night shift. Server time only: a clock that runs backwards earns nothing.
 */
export function settle(world: World, ctx: Ctx, emit: Emit): void {
  const gap = ctx.now - world.player.settledAt;
  if (gap >= ECONOMY.offlineAfterMs) comeBack(world, ctx, gap, emit);
  else if (gap > 0) advance(world, ctx, world.player.settledAt, ctx.now, false, emit);
  world.player.settledAt = Math.max(world.player.settledAt, ctx.now);
  fillBoard(world, ctx);
  refreshChallenges(world, ctx, emit);
  checkAchievements(world, ctx, emit);
}
