// Plays the real game engine with scripted players and prints how their careers go.
//   npm run sim              all three styles, 30 days
//   npm run sim -- active 7  one style, 7 days
// The first table is the career by calendar time, the second one what every fifth level took.
import { AGENTS, AGENT_TYPES, STAT_UPGRADES, type AgentStat, type AgentType } from '../src/game/config/agents';
import { BUGS, BUG_TYPES, type BugType } from '../src/game/config/bugs';
import { EQUIPMENT, EQUIPMENT_KEYS } from '../src/game/config/equipment';
import { careerStage } from '../src/game/config/levels';
import { OFFICE_TIERS } from '../src/game/config/office';
import { fit } from '../src/game/engine/agents';
import { execute, hireCost, upgradeCost } from '../src/game/engine/commands';
import { specFor } from '../src/game/engine/project';
import type { Command } from '../src/game/engine/schema';
import { contractSlots, newWorld } from '../src/game/engine/world';
import { puzzleFor } from '../src/game/puzzles';
import { type Bug, type Contract, GameError, type GameEvent, type World } from '../src/game/types';

const HOUR = 3_600_000;
const MIN = 60_000;

interface Style {
  name: string;
  /** Play sessions as [hour of day, minutes]. */
  sessions: readonly (readonly [number, number])[];
  /** Hand speed relative to the par time of a bug (1 = exactly par). */
  pace: number;
  /** Share of session time spent actually repairing; the rest is watching, browsing and menus. */
  focus: number;
  /** Spends on agents before tools. */
  agentsFirst: boolean;
}
const STYLES: Record<string, Style> = {
  active: { name: 'Active: 3 sessions, 2.5 h a day, repairs everything', sessions: [[9, 40], [15, 40], [20, 70]], pace: 0.95, focus: 0.85, agentsFirst: false },
  automation: { name: 'Automation: 4 short check-ins, 1 h a day, invests in agents', sessions: [[8, 15], [13, 10], [18, 20], [22, 15]], pace: 1.1, focus: 0.45, agentsFirst: true },
  casual: { name: 'Casual: one 20 minute session a day', sessions: [[20, 20]], pace: 1.35, focus: 0.7, agentsFirst: false },
};
const FIRST_SESSION_MIN = 60;
const CHECKPOINTS = [5, 15, 30, 60, 180, 600, 1440, 7 * 1440, 30 * 1440].map((m) => m * MIN);

class Bot {
  world: World;
  now: number;
  readonly start: number;
  played = 0;
  handMoney = 0;
  agentMoney = 0;
  longestWait = { ms: 0, level: 1 };
  private lastBuy: number;
  unlockLog: string[] = [];
  /** The running totals at the moment each level was reached. */
  levels: { level: number; played: number; day: number; hand: number; team: number; xp: number; fixes: number; agents: number; money: number }[] = [];
  xp = 0;
  private n = 0;

  constructor(readonly style: Style, seed: number) {
    this.start = this.now = Date.UTC(2026, 0, 5, 9);
    this.lastBuy = 0;
    this.world = newWorld({ now: this.now, uuid: this.uuid }, { id: this.uuid(), seed });
  }
  uuid = () => `00000000-0000-4000-8000-${String(++this.n).padStart(12, '0')}`;
  send(command: Command): GameEvent[] {
    const events = execute(this.world, { now: this.now, uuid: this.uuid }, command);
    for (const e of events) {
      if (e.type === 'repaired') this[e.by === 'player' ? 'handMoney' : 'agentMoney'] += e.money;
      if (e.type === 'repaired' || e.type === 'delivered') this.xp += e.xp;
      if (e.type === 'delivered') {
        // The final payment belongs to whoever did the work, not to whoever pressed the button.
        const c = this.world.ended.contracts.find((ended) => ended.id === e.contractId)!;
        const hand = c.handFixes / Math.max(1, c.handFixes + c.agentFixes);
        this.handMoney += e.money * hand;
        this.agentMoney += e.money * (1 - hand);
      }
      if (e.type === 'away') (this.agentMoney += e.report.money), (this.xp += e.report.xp);
    }
    this.world.ended = { contracts: [], jobs: [] };
    const { player, agents } = this.world;
    for (let l = (this.levels.at(-1)?.level ?? 1) + 1; l <= player.level; l++)
      this.levels.push({ level: l, played: this.played, day: (this.now - this.start) / (24 * HOUR), hand: this.handMoney, team: this.agentMoney, xp: this.xp, fixes: player.stats.handFixes, agents: agents.length, money: player.money });
    return events;
  }
  act(ms: number) {
    this.now += ms;
    this.played += ms;
  }
  active = () => this.world.contracts.filter((c) => c.status === 'active');

  /** Who the team is missing most, among those it can afford: first somebody for every kind of bug, then specialists, then seniority. */
  wanted(budget: number): AgentType | undefined {
    const { world } = this;
    const bugs = BUG_TYPES.filter((b) => BUGS[b].unlockLevel <= world.player.level);
    const best = (b: BugType) => Math.max(0, ...world.agents.map((a) => fit(a.type, b)));
    const worth = (t: AgentType) =>
      bugs.reduce((sum, b) => sum + Math.max(0, fit(t, b) - best(b)) * 2, 0) + (t === 'orchestrator' ? 20 : 0) + (t === 'tester' && !world.agents.some((a) => a.type === t) ? 5 : 0) +
      AGENTS[t].unlockLevel * 0.1 - world.agents.filter((a) => a.type === t).length * 1.5;
    return AGENT_TYPES.filter((t) => AGENTS[t].unlockLevel <= world.player.level && hireCost(world, t) <= budget && !(t === 'orchestrator' && world.agents.some((a) => a.type === t)))
      .sort((x, y) => worth(y) - worth(x))[0];
  }

  /** Buys whatever a sensible player would, cheapest useful thing first. */
  shop() {
    for (let guard = 0; guard < 40; guard++) {
      const { world } = this;
      const { money, level, officeTier } = world.player;
      const options: { cost: number; weight: number; label: string; command: Command }[] = [];
      for (const key of EQUIPMENT_KEYS) {
        const tier = world.equipment[key] + 1;
        const next = EQUIPMENT[key].tiers[tier];
        if (!next || Math.max(2, next.level) > level) continue;
        const forAgents = EQUIPMENT[key].group === 'automation';
        if (forAgents && !world.agents.length) continue;
        options.push({ cost: next.cost, weight: forAgents === this.style.agentsFirst ? 0.8 : 1.2, label: next.name, command: { type: 'buy_equipment', key, tier } });
      }
      const office = OFFICE_TIERS[officeTier + 1];
      if (office && office.level <= level) options.push({ cost: office.cost, weight: 0.7, label: office.name, command: { type: 'buy_office', tier: officeTier + 1 } });
      // With every desk taken, a junior nobody would miss makes room for someone much better.
      if (world.agents.length >= OFFICE_TIERS[officeTier]!.desks) {
        const better = this.wanted(money * 0.5);
        const spare = better && world.agents.find((x) => x.type !== 'orchestrator' && AGENTS[better].unlockLevel >= AGENTS[x.type].unlockLevel + 10 && !(x.type === 'tester' && world.agents.filter((o) => o.type === 'tester').length === 1) &&
          BUG_TYPES.every((bug) => !fit(x.type, bug) || fit(better, bug) || world.agents.some((o) => o !== x && fit(o.type, bug))));
        if (better && spare) {
          this.send({ type: 'dismiss_agent', agentId: spare.id });
          this.send({ type: 'hire', agentType: better, agentId: this.uuid() });
        }
      }
      if (world.agents.length < OFFICE_TIERS[officeTier]!.desks) {
        const wanted = this.wanted(money * 1.5);
        if (wanted) options.push({ cost: hireCost(world, wanted), weight: this.style.agentsFirst ? 0.4 : 0.9, label: AGENTS[wanted].name, command: { type: 'hire', agentType: wanted, agentId: this.uuid() } });
      }
      for (const agent of world.agents) {
        if (agent.type === 'orchestrator') continue;
        for (const stat of ['speed', 'accuracy', 'efficiency', 'context', 'multitask'] as AgentStat[]) {
          if (agent.tiers[stat] >= STAT_UPGRADES[stat].maxTier) continue;
          options.push({ cost: upgradeCost(agent, stat), weight: this.style.agentsFirst ? 1 : 1.8, label: `${agent.name} ${stat}`, command: { type: 'upgrade_agent', agentId: agent.id, stat, tier: agent.tiers[stat] + 1 } });
        }
      }
      const pick = options.sort((a, b) => a.cost * a.weight - b.cost * b.weight)[0];
      if (!pick || pick.cost > money) return;
      this.send(pick.command);
      const wait = this.played - this.lastBuy;
      if (wait > this.longestWait.ms) this.longestWait = { ms: wait, level };
      this.lastBuy = this.played;
      if (this.unlockLog.length < 14) this.unlockLog.push(`${(this.played / MIN).toFixed(1)}m ${pick.label}`);
    }
  }

  /** For things the team may have finished in the meantime. */
  attempt(command: Command, after = 0) {
    this.act(after);
    try {
      this.send(command);
    } catch (error) {
      if (!(error instanceof GameError)) throw error;
      this.act(1500);
    }
  }
  private fix(contract: Contract, bug: Bug) {
    this.send({ type: 'claim', contractId: contract.id, bugId: bug.id });
    this.act(BUGS[bug.type].parSeconds * 1000 * (1 + (bug.difficulty - 1) * 0.25) * this.style.pace + 2500);
    this.attempt({ type: 'repair', contractId: contract.id, bugId: bug.id, solution: puzzleFor(bug.type).solve(specFor(contract, bug)) });
  }

  session(minutes: number) {
    const end = this.now + minutes * MIN;
    this.send({ type: 'sync' });
    let repairing = 0;
    const began = this.now;
    while (this.now < end) {
      const { world } = this;
      for (const job of world.jobs.filter((j) => j.status === 'review')) {
        this.attempt({ type: 'review', jobId: job.id, approve: !job.flawed || this.n % 5 === 0 }, 4000);
      }
      this.shop();
      const done = this.active().find((c) => c.green);
      if (done) { this.attempt({ type: 'deliver', contractId: done.id }, 5000); continue; }
      if (this.active().length < contractSlots(world)) {
        const offer = world.contracts.filter((c) => c.status === 'offered').sort((a, b) => b.payRate - a.payRate)[0];
        if (offer) { this.attempt({ type: 'accept', contractId: offer.id }, 4000); continue; }
      }
      const untested = this.active().find((c) => c.bugs.every((b) => b.status !== 'open'));
      if (untested) { this.attempt({ type: 'run_tests', contractId: untested.id }, 4000); continue; }
      if (world.player.hotfix && !world.player.hotfix.takenAt) {
        const h = world.player.hotfix;
        this.send({ type: 'take_hotfix', id: h.id });
        this.attempt({ type: 'fix_hotfix', id: h.id, solution: puzzleFor(h.type).solve(specFor({ key: h.key, kind: 'standard' }, h)) }, BUGS[h.type].parSeconds * 1000 * this.style.pace * (1 + (h.difficulty - 1) * 0.25) + 3000);
        continue;
      }
      // Prefer bugs nobody on the team can do, then anything free.
      const busy = new Set(world.jobs.map((j) => j.bugId));
      const target = this.active()
        .flatMap((c) => c.bugs.filter((b) => b.status === 'open' && !busy.has(b.id)).map((b) => ({ c, b })))
        .sort((x, y) => Number(world.agents.some((a) => fit(a.type, x.b.type))) - Number(world.agents.some((a) => fit(a.type, y.b.type))))[0];
      if (target && (!world.agents.length || repairing <= (this.now - began) * this.style.focus)) {
        const before = this.now;
        this.fix(target.c, target.b);
        repairing += this.now - before;
      } else {
        this.act(8000);
        this.send({ type: 'sync' });
      }
    }
  }

  line(label: string): string {
    const { player, agents } = this.world;
    const total = this.handMoney + this.agentMoney;
    return [
      label.padEnd(7), `L${player.level}`.padEnd(5), careerStage(player.level).title.padEnd(27), `$${compact(player.stats.moneyEarned)}`.padEnd(9),
      `${agents.length} agents`.padEnd(10), `office ${player.officeTier}`.padEnd(9), `hand ${player.stats.handFixes}`.padEnd(11), `agent ${player.stats.agentFixes}`.padEnd(14),
      `ships ${player.stats.contracts}`.padEnd(12), `hand income ${total ? Math.round((this.handMoney / total) * 100) : 100}%`.padEnd(17), `played ${(this.played / HOUR).toFixed(1)}h`,
    ].join(' ');
  }
}
/** What every fifth level took: minutes at the keyboard, income per minute, and who earned it. */
function pacing(bot: Bot): string[] {
  const rows = ['level   reached at        min/level  income/min  xp/min   hand share  fixes/min  agents  cash'];
  for (let i = 0; i < bot.levels.length; i++) {
    const b = bot.levels[i]!;
    if (b.level % 5) continue;
    const a = bot.levels[Math.max(0, i - 5)]!;
    const minutes = Math.max(0.1, (b.played - a.played) / MIN);
    const [hand, team] = [b.hand - a.hand, b.team - a.team];
    rows.push([
      `L${b.level}`.padEnd(7), `${(b.played / HOUR).toFixed(1)}h (day ${b.day.toFixed(1)})`.padEnd(17), (minutes / Math.max(1, b.level - a.level)).toFixed(1).padEnd(10),
      `$${compact((hand + team) / minutes)}`.padEnd(11), compact((b.xp - a.xp) / minutes).padEnd(8), `${Math.round((hand / Math.max(1, hand + team)) * 100)}%`.padEnd(11),
      ((b.fixes - a.fixes) / minutes).toFixed(1).padEnd(10), String(b.agents).padEnd(7), `$${compact(b.money)}`,
    ].join(' '));
  }
  return rows;
}

export const compact = (n: number) => {
  const units = ['', 'K', 'M', 'B', 'T', 'Qa'];
  let i = 0;
  while (n >= 1000 && i < units.length - 1) (n /= 1000), i++;
  return i ? n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0) + units[i] : String(Math.round(n));
};

export function simulate(style: Style, days: number, seed = 7, log: (line: string) => void = () => {}) {
  const bot = new Bot(style, seed);
  const marks = CHECKPOINTS.filter((m) => m <= days * 1440 * MIN);
  const label = (ms: number) => (ms < HOUR ? `${ms / MIN}m` : ms < 24 * HOUR ? `${ms / HOUR}h` : `${ms / (24 * HOUR)}d`);
  const passMarks = () => {
    while (marks.length && bot.now - bot.start >= marks[0]!) log(bot.line(label(marks.shift()!)));
  };
  // The first sitting is played in small slices so early checkpoints are exact.
  while (bot.now - bot.start < FIRST_SESSION_MIN * MIN) { bot.session(1); passMarks(); }
  for (let day = 0; day < days; day++) {
    for (const [hour, minutes] of style.sessions) {
      const at = bot.start + day * 24 * HOUR + (hour - 9) * HOUR;
      if (at <= bot.now) continue;
      while (marks.length && at - bot.start > marks[0]!) log(bot.line(label(marks.shift()!)));
      bot.now = at;
      bot.session(minutes);
      passMarks();
    }
  }
  bot.now = Math.max(bot.now, bot.start + days * 24 * HOUR);
  passMarks();
  return bot;
}

const [only, days = '30'] = process.argv.slice(2);
for (const [key, style] of Object.entries(STYLES)) {
  if (only && only !== key) continue;
  const began = Date.now();
  console.log(`\n${style.name}`);
  const bot = simulate(style, Number(days), 7, (l) => console.log('  ' + l));
  for (const row of pacing(bot)) console.log('  ' + row);
  console.log(`  first buys: ${bot.unlockLog.join(' | ')}`);
  console.log(`  longest stretch without buying anything: ${(bot.longestWait.ms / MIN).toFixed(0)} min of play at level ${bot.longestWait.level}   (simulated in ${((Date.now() - began) / 1000).toFixed(1)}s)`);
}
