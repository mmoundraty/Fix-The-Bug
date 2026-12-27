import { describe, expect, it } from 'vitest';
import { BUG_TYPES } from '@/game/config/bugs';
import { CONTRACTS, CONTRACT_KEYS } from '@/game/config/contracts';
import { ECONOMY } from '@/game/config/economy';
import { EFFECTS, EQUIPMENT, EQUIPMENT_KEYS } from '@/game/config/equipment';
import { MAX_LEVEL } from '@/game/config/levels';
import { agentPower, canAttempt, fit, runsTests } from '@/game/engine/agents';
import { composeFile, planProject, specFor } from '@/game/engine/project';
import { challengeReward } from '@/game/engine/rewards';
import { commandSchema } from '@/game/engine/schema';
import { toSnapshot } from '@/game/engine/snapshot';
import { canTakeOffer, contractHealth, weekKey } from '@/game/engine/world';
import { puzzleFor } from '@/game/puzzles';
import { createRng, hashSeed } from '@/game/rng';
import { AGENT_TYPES, type AgentType, agentXpToNext } from '@/game/config/agents';
import { type Agent, type Bug, type Contract, type GameEvent, GameError } from '@/game/types';
import { START, Table } from './helpers';

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof GameError ? e.code : String(e);
  }
  return 'accepted';
};

describe('first contract', () => {
  it('goes from corrupted to paid', () => {
    const t = new Table();
    const first = t.active[0]!;
    expect(first.bugs.map((b) => b.type)).toEqual(['corruption', 'syntax']);
    const events = t.finish(first.id);
    const delivered = events.find((e) => e.type === 'delivered');
    expect(delivered).toMatchObject({ by: 'player', parBeaten: true });
    expect(t.world.player.money).toBeGreaterThanOrEqual(EQUIPMENT.scrubber.tiers[1]!.cost);
    expect(t.world.player.level).toBeGreaterThanOrEqual(2);
    expect(t.active).toHaveLength(0);
  });
  it('raises health with every repair and ends at 100%', () => {
    const t = new Table();
    const { id } = t.active[0]!;
    const seen = [contractHealth(t.contract(id))];
    for (const bug of t.contract(id).bugs) {
      t.fix(t.contract(id), bug);
      seen.push(contractHealth(t.contract(id)));
    }
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(seen.at(-1)).toBeCloseTo(1);
  });
});

describe('cheating and repeated requests', () => {
  it('refuses wrong answers, instant answers and unopened bugs', () => {
    const t = new Table();
    const c = t.active[0]!;
    const bug = c.bugs[1]!;
    const solution = puzzleFor(bug.type).solve(specFor(c, bug));
    const repair = (s: unknown) => () => t.do({ type: 'repair', contractId: c.id, bugId: bug.id, solution: s });
    expect(code(repair(solution))).toBe('stale');
    t.do({ type: 'claim', contractId: c.id, bugId: bug.id });
    expect(code(repair(solution))).toBe('too_fast');
    t.wait(5000);
    for (const bad of [['x'], [], null, { cleared: 1 }, 'x'.repeat(5000)]) expect(code(repair(bad))).toBe('invalid');
    expect(t.world.player.money).toBe(0);
    expect(code(repair(solution))).toBe('accepted');
  });
  it('repairs still count after the clock was set back', () => {
    const t = new Table();
    const [contract] = t.active as [Contract];
    t.fix(contract, contract.bugs[0]!);
    const next = contract.bugs[1]!;
    t.do({ type: 'claim', contractId: contract.id, bugId: next.id });
    t.wait(-3_600_000);
    t.do({ type: 'repair', contractId: contract.id, bugId: next.id, solution: puzzleFor(next.type).solve(specFor(contract, next)) });
    expect(t.world.player.stats.handFixes).toBe(2);
    expect(t.world.mastery[next.type].bestMs ?? 0).toBeGreaterThanOrEqual(0);
  });
  it('takes as long for many bugs held at once as for one after the other', () => {
    const t = new Table(3).promote(40);
    t.do({ type: 'accept', contractId: t.world.contracts.find((c) => c.status === 'offered')!.id });
    const [contract] = t.active as [Contract];
    const bugs = contract.bugs.filter((b) => b.status === 'open');
    const at = (bug: Bug) => ({ contractId: contract.id, bugId: bug.id });
    for (const bug of bugs) t.do({ type: 'claim', ...at(bug) });
    t.wait(60_000);
    let sooner = 0;
    for (const bug of bugs) {
      const repair = { type: 'repair', ...at(bug), solution: puzzleFor(bug.type).solve(specFor(contract, bug)) } as const;
      if (bug !== bugs[0]) expect(code(() => t.do(repair))).toBe('too_fast');
      else sooner = t.now;
      t.wait(bug === bugs[0] ? 0 : puzzleFor(bug.type).minMs(specFor(contract, bug), t.world.equipment)).do(repair);
    }
    expect(t.now - sooner).toBeGreaterThan(bugs.length * 200);
    expect(t.world.player.stats.handFixes).toBe(bugs.length);
  });
  it('pays once for a repair, a delivery and a purchase', () => {
    const t = new Table();
    const c = t.active[0]!;
    t.fix(c, c.bugs[0]!);
    const paid = t.world.player.money;
    t.do({ type: 'repair', contractId: c.id, bugId: c.bugs[0]!.id, solution: { cleared: 1 } });
    expect(t.world.player.money).toBe(paid);
    t.finish(c.id);
    const afterDelivery = t.world.player.money;
    t.do({ type: 'deliver', contractId: c.id });
    expect(t.world.player.money).toBe(afterDelivery);
    t.do({ type: 'buy_equipment', key: 'scrubber', tier: 1 });
    t.do({ type: 'buy_equipment', key: 'scrubber', tier: 1 });
    expect(t.world.player.money).toBe(afterDelivery - EQUIPMENT.scrubber.tiers[1]!.cost);
  });
  it('refuses unaffordable, locked, skipped and unfinished things', () => {
    const t = new Table();
    const c = t.active[0]!;
    expect(code(() => t.do({ type: 'deliver', contractId: c.id }))).toBe('not_allowed');
    expect(code(() => t.do({ type: 'buy_equipment', key: 'scrubber', tier: 1 }))).toBe('locked');
    expect(code(() => t.do({ type: 'hire', agentType: 'intern', agentId: t.uuid() }))).toBe('locked');
    t.promote(4, 10);
    expect(code(() => t.do({ type: 'hire', agentType: 'intern', agentId: t.uuid() }))).toBe('cannot_afford');
    expect(code(() => t.do({ type: 'buy_equipment', key: 'scrubber', tier: 3 }))).toBe('invalid');
    expect(code(() => t.do({ type: 'buy_cosmetic', key: 'decor_cat' }))).toBe('locked');
    expect(t.world.player.money).toBe(10);
  });
  it('a pasted company name loses its tabs, line breaks and zeros', () => {
    expect(commandSchema.parse({ type: 'rename', company: ' Semi\tcolon\u0000& Sons\n' })).toEqual({ type: 'rename', company: 'Semi colon & Sons' });
    expect(commandSchema.safeParse({ type: 'rename', company: '\u0000' }).success).toBe(false);
  });
  it('earns nothing when the clock runs backwards', () => {
    const t = new Table().promote(4);
    t.do({ type: 'hire', agentType: 'intern', agentId: t.uuid() });
    t.wait(60_000).do({ type: 'sync' });
    const before = structuredClone(t.world.player);
    t.wait(-3_600_000).do({ type: 'sync' });
    expect(t.world.player.money).toBe(before.money);
    expect(t.world.player.settledAt).toBe(before.settledAt);
  });
  it('keeps secrets out of the snapshot', () => {
    const t = new Table(3).promote(40);
    t.world.equipment.monitor = 3;
    for (let i = 0; i < 4; i++) t.do({ type: 'accept', contractId: t.world.contracts.find((c) => c.status === 'offered')!.id });
    expect(t.world.contracts.some((c) => c.bugs.some((b) => b.status === 'hidden'))).toBe(true);
    const snap = toSnapshot(t.world, t.now);
    expect(snap.contracts.every((c) => c.bugs.every((b) => b.status !== 'hidden'))).toBe(true);
    expect(snap.player.seed).toBe(0);
    expect(snap.jobs.every((j) => j.seed === 0 && !j.flawed)).toBe(true);
    expect('ended' in snap).toBe(false);
  });
});

describe('contracts', () => {
  it('every generated project is complete, playable and stable', () => {
    for (const key of CONTRACT_KEYS) {
      for (let seed = 1; seed <= 40; seed++) {
        const level = CONTRACTS[key].level + (seed % 9);
        const input = { key, seed: hashSeed(key, seed), level, modifier: null, kind: 'standard' as const };
        const plan = planProject(input);
        expect(planProject(input)).toEqual(plan);
        expect(plan.bugs.length).toBeGreaterThanOrEqual(CONTRACTS[key].bugs[0]);
        expect(plan.bugs.some((b) => !b.hidden)).toBe(true);
        for (const file of plan.files) {
          const inFile = plan.bugs.filter((b) => b.fileIndex === file.index);
          expect(inFile.length).toBeGreaterThan(0);
          expect(inFile.length).toBeLessThanOrEqual(5);
        }
      }
    }
  });
  it('a hidden bug that turns up leaves the blocks around it in place', () => {
    for (const key of CONTRACT_KEYS) {
      for (let seed = 1; seed <= 12; seed++) {
        const plan = planProject({ key, seed, level: 100, modifier: null, kind: 'standard' });
        const bugs = plan.bugs.map(({ hidden: _h, ...b }) => ({ ...b, id: '', status: 'open' as const, claimedAt: null, attempts: 0, regression: false, fixedBy: null, fixedAt: null }));
        for (const late of bugs) {
          const file = plan.files[late.fileIndex]!;
          const keys = (known: typeof bugs) => composeFile({ key, kind: 'standard' }, file, known).map((s) => s.key);
          const [before, after] = [keys(bugs.filter((b) => b !== late)), keys(bugs)];
          // Same order, or React would lift the open puzzle out of the page and put it back, with a piece still in the player's hand.
          expect(after.filter((k) => before.includes(k))).toEqual(before.filter((k) => after.includes(k)));
        }
      }
    }
  });
  it('code fits a phone', () => {
    let longest = '';
    for (const key of CONTRACT_KEYS) {
      for (let seed = 1; seed <= 12; seed++) {
        const plan = planProject({ key, seed, level: 100, modifier: null, kind: 'standard' });
        const bugs = plan.bugs.map(({ hidden: _h, ...b }) => ({ ...b, id: '', status: 'open' as const, claimedAt: null, attempts: 0, regression: false, fixedBy: null, fixedAt: null }));
        for (const file of plan.files)
          for (const s of composeFile({ key, kind: 'standard' }, file, bugs))
            for (const line of s.kind === 'clean' ? s.lines : [...s.code.before, ...s.code.after]) if (line.length > longest.length) longest = line;
      }
    }
    expect(longest.length, longest).toBeLessThanOrEqual(62);
  });
  it('hides some bugs until the tests are run', () => {
    const t = new Table(5).promote(30);
    const offer = t.world.contracts.find((c) => c.status === 'offered' && c.hiddenCount > 0)!;
    t.do({ type: 'accept', contractId: offer.id });
    const { id } = offer;
    expect(t.do({ type: 'run_tests', contractId: id })).toContainEqual({ type: 'tests', contractId: id, green: false, by: 'player' });
    expect(t.contract(id).bugs.some((b) => b.status === 'hidden')).toBe(true); // known bugs come first
    for (const b of t.contract(id).bugs.filter((b) => b.status === 'open')) t.fix(t.contract(id), b);
    expect(t.do({ type: 'run_tests', contractId: id }).some((e) => e.type === 'revealed')).toBe(true);
    t.finish(id);
    expect(t.world.player.stats.contracts).toBe(1);
  });
});

describe('the calendar', () => {
  const friday = START + 4 * 86_400_000;

  it('no challenge asks for more daily contracts than the week has days', () => {
    const asked = (day: number) =>
      Array.from({ length: 60 }, (_, seed) => {
        const t = new Table(seed);
        t.now = day;
        t.world.player.settledAt = day;
        return t.promote(12).world.challenges.map((c) => c.key);
      }).flat();
    expect(asked(START)).toContain('daily_4');
    expect(asked(friday)).not.toContain('daily_4');
  });
  it('nor more than are left once the one of today is delivered', () => {
    const thursday = START + 3 * 86_400_000;
    const asked = (delivered: boolean) =>
      Array.from({ length: 60 }, (_, seed) => {
        const t = new Table(seed);
        t.now = t.world.player.settledAt = thursday;
        t.promote(9);
        const daily = t.world.contracts.find((c) => c.kind === 'daily')!;
        if (delivered) t.do({ type: 'accept', contractId: daily.id }), t.finish(daily.id);
        t.world.player.level = 10;
        t.do({ type: 'sync' });
        return t.world.challenges.map((c) => c.key);
      }).flat();
    expect(asked(false)).toContain('daily_4');
    expect(asked(true)).not.toContain('daily_4');
  });
  it('the daily contract fits on top of a full desk, and only that one', () => {
    const t = new Table(5).promote(40);
    const offer = (kind: string) => t.world.contracts.find((c) => c.status === 'offered' && c.kind === kind)!;
    t.do({ type: 'accept', contractId: offer('standard').id });
    expect(canTakeOffer(t.world)).toBe(true);
    expect(() => t.do({ type: 'accept', contractId: offer('standard').id })).toThrow('full');
    t.do({ type: 'accept', contractId: offer('daily').id });
    expect(t.active).toHaveLength(2);
    // Tomorrow's has to wait until there is room again.
    t.wait(86_400_000).do({ type: 'sync' });
    expect(canTakeOffer(t.world)).toBe(false);
    expect(() => t.do({ type: 'accept', contractId: offer('daily').id })).toThrow('full');
  });
  it('rewards nobody collected are paid once when the week ends', () => {
    const t = new Table(5).promote(30);
    const [done, collected, unfinished] = t.world.challenges;
    done!.progress = done!.goal;
    Object.assign(collected!, { progress: collected!.goal, claimedAt: t.now });
    expect(unfinished!.progress).toBeLessThan(unfinished!.goal);
    const { money, reputation } = t.world.player;
    const paid = t.wait(7 * 86_400_000).do({ type: 'sync' }).filter((e) => e.type === 'money');
    expect(paid).toEqual([{ type: 'money', amount: challengeReward(30), reason: 'last_week' }]);
    expect(t.world.player).toMatchObject({ money: money + challengeReward(30), reputation: reputation + ECONOMY.weeklyRep });
    expect(t.world.challenges.every((c) => c.claimedAt === null && c.periodKey === weekKey(t.now))).toBe(true);
    expect(t.do({ type: 'sync' })).toEqual([]);
  });
  it('a decoration earned with a trophy goes into the office by itself, and stays away once put away', () => {
    const t = new Table(5);
    t.world.player.stats.critters = 50;
    t.do({ type: 'sync' });
    expect(t.world.settings.decor).toEqual(['decor_cat']);
    t.do({ type: 'settings', settings: { decor: [] } });
    t.do({ type: 'sync' });
    expect(t.world.settings.decor).toEqual([]);
  });
  it('no daily contract promises hidden bugs that it does not have', () => {
    for (let day = 0; day < 60; day++) {
      const t = new Table(1);
      t.now = START + day * 86_400_000;
      const daily = t.promote(30).world.contracts.find((c) => c.kind === 'daily')!;
      expect(daily.modifier).not.toBe('undocumented');
    }
  });
  it('a clock that is set back over midnight does not bring yesterday back', () => {
    const t = new Table(3);
    t.now = Date.UTC(2026, 0, 11, 23, 30); // a Sunday
    t.promote(12);
    const daily = () => t.world.contracts.find((c) => c.kind === 'daily');
    const first = daily()!;
    t.do({ type: 'accept', contractId: first.id });
    t.finish(first.id);
    expect(daily()).toBeUndefined();
    t.now = Date.UTC(2026, 0, 12, 0, 0, 0, 400);
    t.do({ type: 'sync' });
    const [today, challenges] = [daily()!, t.world.challenges];
    expect(today.periodKey).toBe('2026-01-12');
    t.now = Date.UTC(2026, 0, 11, 23, 59, 59, 900);
    t.do({ type: 'sync' });
    expect(daily()).toEqual(today);
    expect(t.world.challenges).toEqual(challenges);
  });
});

describe('equipment and experience', () => {
  it('a puzzle that lies open for a month still has a best time the database can hold', () => {
    const t = new Table();
    const [contract] = t.active as [Contract];
    t.fix(contract, contract.bugs[0]!, 30 * 86_400_000);
    expect(t.world.mastery.corruption.bestMs).toBe(2 ** 31 - 1);
  });
  it('the tool that repairs a second bug reaches those the player forgot on the bench', () => {
    const t = new Table(3).promote(60);
    t.world.equipment.multi_fix = 3;
    t.do({ type: 'accept', contractId: t.world.contracts.find((c) => c.status === 'offered' && c.bugCount >= 6)!.id });
    const { id } = t.active[0]!;
    const open = () => t.contract(id).bugs.filter((b) => b.status === 'open');
    const [first, second, ...rest] = open();
    for (const bug of rest) t.do({ type: 'claim', contractId: id, bugId: bug.id });
    const bonus = () => [first!, second!].flatMap((bug) => t.fix(t.contract(id), bug)).filter((e) => e.type === 'repaired' && e.bonus).length;
    const saved = structuredClone(t.world);
    expect(bonus()).toBe(0); // in hand just now
    t.world = saved;
    t.wait(20 * 3_600_000);
    expect(bonus()).toBe(1);
  });
  it('nobody is promised experience once there is nothing left to learn', () => {
    const t = new Table(3).promote(MAX_LEVEL);
    t.do({ type: 'accept', contractId: t.world.contracts.find((c) => c.status === 'offered' && c.kind === 'standard')!.id });
    const { id } = t.active[0]!;
    const promised = (events: GameEvent[]) => events.flatMap((e) => (e.type === 'repaired' || e.type === 'delivered' ? [e.xp] : []));
    expect(promised(t.fix(t.contract(id), t.contract(id).bugs.find((b) => b.status === 'open')!, 60_000))).toEqual([0]);
    expect(promised(t.finish(id, 60_000)).every((xp) => xp === 0)).toBe(true);
  });
});

describe('puzzles', () => {
  const equipment = Object.fromEntries(EQUIPMENT_KEYS.map((k) => [k, 0])) as Record<(typeof EQUIPMENT_KEYS)[number], number>;
  it.each(BUG_TYPES)('%s: every seed is solvable, stable and rejects nonsense', (type) => {
    const puzzle = puzzleFor(type);
    for (let difficulty = 1; difficulty <= 5; difficulty++) {
      for (let seed = 0; seed < 120; seed++) {
        const { words } = CONTRACTS[CONTRACT_KEYS[seed % CONTRACT_KEYS.length]!];
        const spec = puzzle.generate(createRng(hashSeed(type, difficulty, seed)), difficulty, words);
        expect(puzzle.generate(createRng(hashSeed(type, difficulty, seed)), difficulty, words)).toEqual(spec);
        const answer = puzzle.solution.safeParse(JSON.parse(JSON.stringify(puzzle.solve(spec))));
        expect(answer.success, `${type} d${difficulty} s${seed}: solution shape`).toBe(true);
        if (answer.success) expect(puzzle.validate(spec, answer.data), `${type} d${difficulty} s${seed}`).toBe(true);
        const block = puzzle.code(spec, words);
        expect(block.before.length).toBeGreaterThan(0);
        expect(block.after.length).toBeGreaterThan(0);
        expect(puzzle.minMs(spec, equipment)).toBeLessThan(8000);
      }
    }
    for (const junk of [null, undefined, 42, 'x', [], {}, { ok: false }, [[[]]]]) {
      const parsed = puzzle.solution.safeParse(junk);
      const spec = puzzle.generate(createRng(9), 3, CONTRACTS.todo.words);
      expect(parsed.success && puzzle.validate(spec, parsed.data), `${type} accepted ${JSON.stringify(junk)}`).toBe(false);
    }
  });
});

describe('agents', () => {
  const team = (level = 60) => {
    const t = new Table(11).promote(level);
    t.world.player.officeTier = 4;
    t.world.equipment.monitor = 2;
    t.world.equipment.server = 5;
    t.world.player.tokens = EFFECTS.tokenCap[5]!;
    for (let i = 0; i < 2; i++) t.do({ type: 'accept', contractId: t.world.contracts.find((c) => c.status === 'offered')!.id });
    return t;
  };
  const hire = (t: Table, agentType: AgentType) => {
    const agentId = t.uuid();
    t.do({ type: 'hire', agentType, agentId });
    return agentId;
  };

  it('start at once, spend tokens and finish work over time', () => {
    const t = team();
    const id = hire(t, 'senior');
    const jobs = t.world.jobs.filter((j) => j.agentId === id);
    expect(jobs.length).toBe(2); // seniors multitask
    expect(t.world.player.tokens).toBeLessThan(EFFECTS.tokenCap[5]!);
    let fixed = 0;
    for (let i = 0; i < 40; i++) fixed += t.wait(30_000).do({ type: 'sync' }).filter((e) => e.type === 'repaired' && e.by === id).length;
    expect(fixed).toBeGreaterThan(5);
    expect(t.world.agents[0]!.fixed).toBeGreaterThanOrEqual(fixed);
  });
  it('never work on a bug the player is holding, and step aside when the player takes over', () => {
    const t = team();
    hire(t, 'senior');
    const job = t.world.jobs[0]!;
    t.do({ type: 'claim', contractId: job.contractId, bugId: job.bugId! });
    expect(t.world.jobs.some((j) => j.bugId === job.bugId)).toBe(false);
    t.wait(20_000).do({ type: 'sync' });
    expect(t.world.jobs.some((j) => j.bugId === job.bugId)).toBe(false);
    const bug = t.contract(job.contractId).bugs.find((b) => b.id === job.bugId)!;
    const events = t.fix(t.contract(job.contractId), bug);
    expect(events.filter((e) => e.type === 'repaired' && e.bugId === bug.id)).toHaveLength(1);
  });
  it('can be sent to one bug, called off with a refund, and paused', () => {
    const t = team();
    const id = hire(t, 'senior');
    t.do({ type: 'pause_agent', agentId: id, paused: true });
    expect(t.world.jobs).toHaveLength(0);
    const contract = t.active.find((c) => c.kind !== 'tutorial')!;
    const bug = contract.bugs.filter((b) => b.status === 'open').at(-1)!;
    t.do({ type: 'assign_bug', agentId: id, contractId: contract.id, bugId: bug.id });
    const job = t.world.jobs.find((j) => j.bugId === bug.id)!;
    const spent = t.world.player.tokens;
    t.do({ type: 'pause_agent', agentId: id, paused: true });
    expect(t.world.player.tokens).toBeGreaterThan(spent);
    expect(t.world.jobs.some((j) => j.id === job.id)).toBe(false);
  });
  it('give back the tokens of unfinished work when its contract leaves the desk', () => {
    const t = team();
    hire(t, 'senior');
    const { contractId } = t.world.jobs[0]!;
    // Nobody starts anything new, so what comes back can be counted.
    t.world.agents[0]!.paused = true;
    const owed = t.world.jobs.filter((j) => j.contractId === contractId).reduce((sum, j) => sum + j.tokens, 0);
    const before = t.world.player.tokens;
    t.do({ type: 'abandon', contractId });
    expect(t.world.jobs.some((j) => j.contractId === contractId)).toBe(false);
    expect(t.world.player.tokens).toBeCloseTo(before + owed);
  });
  it('the extra tokens of a job that takes longer are in the books', () => {
    for (let seed = 0; seed < 200; seed++) {
      const t = team();
      hire(t, 'debugger');
      const job = t.world.jobs[0]!;
      job.seed = seed;
      const spent = t.world.player.stats.tokensSpent;
      // In steps, or it would count as time away.
      let slow = false;
      while (!slow && t.now < job.endsAt) slow = t.wait(30_000).do({ type: 'sync' }).some((e) => e.type === 'agent_trouble' && e.kind === 'slow');
      if (slow) return expect(t.world.player.stats.tokensSpent - spent).toBe(Math.round(job.tokens * ECONOMY.slowTokens));
    }
    throw new Error('nothing ever took longer');
  });
  it('leave a bug alone for a while once they were told to stop', () => {
    const t = team();
    const id = hire(t, 'senior');
    const { bugId, id: jobId } = t.world.jobs[0]!;
    t.do({ type: 'cancel_job', jobId });
    expect(t.world.jobs.filter((j) => j.agentId === id)).toHaveLength(2); // on to something else
    expect(t.world.jobs.some((j) => j.bugId === bugId)).toBe(false);
  });
  it('take turns when compute is short, and calls do not upset the order', () => {
    for (const seed of [1, 3]) {
      const t = new Table(seed);
      t.world.equipment.monitor = 4;
      t.promote(60, 1e15);
      Object.assign(t.world.player, { officeTier: 6, autoAccept: false, autoApprove: true });
      for (const type of ['senior', 'intern', 'debugger', 'ui', 'refactorer', 'database'] as const) hire(t, type);
      for (const agent of t.world.agents) agent.tiers = { ...agent.tiers, context: 4, multitask: agent.type === 'senior' ? 0 : 2 };
      for (let i = 0; i < 6; i++) t.do({ type: 'accept', contractId: t.world.contracts.find((c) => c.status === 'offered' && c.kind === 'standard')!.id });
      const could = (a: Agent) => {
        const power = agentPower(t.world, a);
        return t.active.some((c) => c.bugs.some((b) => b.status === 'open' && !t.world.jobs.some((j) => j.bugId === b.id) && canAttempt(a, power, b)));
      };
      const since = new Map(t.world.agents.map((a) => [a.id, t.now]));
      let longest = 0;
      for (let i = 0; i < 6 * 60; i++) {
        t.wait(60_000).do({ type: 'sync' });
        for (const a of t.world.agents) {
          if (!could(a) || t.world.jobs.some((j) => j.agentId === a.id)) since.set(a.id, t.now);
          longest = Math.max(longest, t.now - since.get(a.id)!);
        }
      }
      expect(longest / 60_000, `seed ${seed}`).toBeLessThan(150);
    }
  });
  it('stop when tokens run out and resume when they return', () => {
    const t = team();
    t.world.player.tokens = 0;
    t.world.equipment.server = 0;
    hire(t, 'senior');
    expect(t.world.jobs).toHaveLength(0);
    let started = false;
    for (let i = 0; i < 60 && !started; i++) started = (t.wait(20_000).do({ type: 'sync' }), t.world.jobs.length > 0);
    expect(started).toBe(true);
    expect(t.world.player.tokens).toBeGreaterThanOrEqual(0);
  });
  it('can leave, once, for less than they cost and without leaving work behind', () => {
    const t = team();
    const before = t.world.player.money;
    const id = hire(t, 'senior');
    t.do({ type: 'upgrade_agent', agentId: id, stat: 'speed', tier: 1 });
    const spent = before - t.world.player.money;
    const earned = t.world.player.stats.moneyEarned;
    t.do({ type: 'dismiss_agent', agentId: id });
    const back = t.world.player.money - (before - spent);
    expect(back).toBeGreaterThan(spent * 0.4);
    expect(back).toBeLessThanOrEqual(spent * 0.5);
    expect(t.world.player.stats.moneyEarned).toBe(earned);
    expect(t.world.jobs).toHaveLength(0);
    t.do({ type: 'dismiss_agent', agentId: id });
    expect(t.world.player.money).toBe(before - spent + back);
  });
  it('a testing agent takes new contracts only with an open inbox', () => {
    const delivered = (pipeline: number) => {
      const t = team();
      t.world.equipment.night_ops = 4;
      t.world.equipment.pipeline = pipeline;
      for (const type of ['senior', 'senior', 'tester'] as const) hire(t, type);
      t.wait(12 * 3_600_000).do({ type: 'sync' });
      return t.world.player.stats.contracts;
    };
    expect(delivered(0)).toBe(0);
    expect(delivered(2)).toBeGreaterThan(delivered(1));
  });
  it('an orchestrator runs the company alone', () => {
    const t = team();
    t.world.equipment.night_ops = 4;
    for (const type of ['senior', 'senior', 'tester', 'orchestrator'] as const) hire(t, type);
    const [away] = t.wait(8 * 3_600_000).do({ type: 'sync' }).filter((e) => e.type === 'away');
    expect(away?.type === 'away' && away.report.contracts).toBeGreaterThan(1);
    expect(t.world.player.stats.contracts).toBeGreaterThan(1);
  });
  it('an orchestrator checks the patches of seniors, too', () => {
    const waiting = (lead: boolean) => {
      const t = team();
      t.world.equipment.night_ops = 4;
      t.world.equipment.pipeline = 2;
      for (const type of ['senior', 'senior', 'tester', ...(lead ? ['orchestrator' as const] : [])] as const) hire(t, type);
      for (let night = 0; night < 5; night++) t.wait(12 * 3_600_000).do({ type: 'sync' });
      return t.world.jobs.filter((j) => j.status === 'review').length;
    };
    expect(waiting(false)).toBeGreaterThan(0);
    expect(waiting(true)).toBe(0);
  });
  it('an orchestrator runs the tests while there is no tester at work', () => {
    const t = team();
    t.world.equipment.night_ops = 4;
    hire(t, 'senior');
    const lead = hire(t, 'orchestrator');
    t.wait(12 * 3_600_000).do({ type: 'sync' });
    expect(t.world.player.stats.contracts).toBeGreaterThan(1);
    const agents = [t.world.agents.find((a) => a.id === lead)!];
    const tester = { ...agents[0]!, id: 'tester', type: 'tester' as const };
    expect(runsTests({ agents }, agents[0]!)).toBe(true);
    expect(runsTests({ agents: [...agents, tester] }, agents[0]!)).toBe(false);
    expect(runsTests({ agents: [...agents, { ...tester, paused: true }] }, agents[0]!)).toBe(true);
  });
  it('every kind of bug is somebody’s specialty', () => {
    for (const bug of BUG_TYPES) expect(AGENT_TYPES.some((type) => fit(type, bug) === 2), bug).toBe(true);
  });
  it('a bad patch that is sent back counts as a failure, a good one does not', () => {
    for (const flawed of [true, false]) {
      const t = team();
      const agentId = hire(t, 'senior');
      const job = t.world.jobs.find((j) => j.agentId === agentId)!;
      Object.assign(job, { status: 'review', flawed });
      t.do({ type: 'review', jobId: job.id, approve: false });
      expect(t.world.agents[0]!.failed).toBe(Number(flawed));
    }
  });
  it('away time is limited, slowed and only paid once', () => {
    const earned = (hours: number) => {
      const t = team();
      for (const type of ['senior', 'tester', 'orchestrator'] as const) hire(t, type);
      const before = t.world.player.money;
      t.wait(hours * 3_600_000).do({ type: 'sync' });
      const once = t.world.player.money - before;
      t.do({ type: 'sync' });
      expect(t.world.player.money - before).toBe(once);
      return once;
    };
    expect(earned(2)).toBeGreaterThan(0);
    expect(earned(200)).toBe(earned(2)); // default night shift covers two hours
  });
  it('a night too long to play out is paid at the average rate, down to the last counter', () => {
    const limits = ECONOMY as { maxCatchUpEvents: number };
    const usual = limits.maxCatchUpEvents;
    const night = (limit: number) => {
      const t = team();
      t.world.equipment.night_ops = 4;
      t.world.player.autoApprove = true;
      for (const type of ['senior', 'senior', 'performance', 'tester', 'orchestrator'] as const) hire(t, type);
      for (const a of t.world.agents) a.tiers = { speed: 10, accuracy: 0, context: 4, efficiency: 6, multitask: 2 }; // quick enough for the time bonus, careless enough for trouble
      const before = structuredClone(t.world.player);
      const learned = () => t.world.agents.reduce((sum, a) => sum + a.xp + Array.from({ length: a.level - 1 }, (_, i) => agentXpToNext(i + 1)).reduce((x, y) => x + y, 0), 0);
      limits.maxCatchUpEvents = limit;
      const [away] = t.wait(14 * 3_600_000).do({ type: 'sync' }).filter((e) => e.type === 'away');
      limits.maxCatchUpEvents = usual;
      const { player, agents } = t.world;
      const { stats } = player;
      const gained = {
        reputation: player.reputation - before.reputation, training: learned(), money: player.money - before.money,
        contracts: stats.contracts, fixes: stats.agentFixes, tokens: stats.tokensSpent - before.stats.tokensSpent, onTime: stats.parBeaten, regressions: stats.regressions,
        fixed: agents.reduce((sum, a) => sum + a.fixed, 0), failed: agents.reduce((sum, a) => sum + a.failed, 0),
      };
      if (away?.type !== 'away') throw new Error('no report');
      // What was taken shortly before the player came back is still fresh.
      const taken = t.active.filter((c) => c.kind !== 'tutorial' && c.acceptedAt! > START + 60_000);
      expect(taken.length).toBeGreaterThan(0);
      for (const c of taken) expect(t.now - c.acceptedAt!).toBeLessThan(3_600_000);
      expect(away.report).toMatchObject({ contracts: gained.contracts, fixed: gained.fixes });
      // Jobs that start the moment the player is back are not part of the night.
      const now = t.world.jobs.filter((j) => j.startedAt === t.now).reduce((sum, j) => sum + j.tokens, 0);
      expect(away.report.tokens).toBeCloseTo(gained.tokens - now, 5);
      return gained;
    };
    const [short, whole] = [night(1000), night(Infinity)];
    for (const key of Object.keys(whole) as (keyof typeof whole)[]) {
      expect(short[key] / whole[key], key).toBeGreaterThan(0.5);
      expect(short[key] / whole[key], key).toBeLessThan(2);
    }
  });
  it('contracts taken overnight keep their time bonus', () => {
    const t = team();
    t.world.equipment.pipeline = 2;
    t.world.player.autoApprove = true;
    for (const type of ['senior', 'senior', 'performance', 'tester'] as const) hire(t, type);
    const left = t.now;
    t.wait(12 * 3_600_000).do({ type: 'sync' });
    const taken = t.active.filter((c) => c.acceptedAt! > left);
    expect(taken.length).toBeGreaterThan(0);
    // Two hours at half speed are one hour for the company.
    for (const c of taken) expect(t.now - c.acceptedAt!).toBeLessThanOrEqual(3_600_000);
  });
  it('closing the page does not use up the report', () => {
    const t = team();
    for (const type of ['senior', 'tester', 'orchestrator'] as const) hire(t, type);
    t.wait(3 * 3_600_000);
    expect(t.do({ type: 'session', seconds: 60 })).toEqual([]);
    expect(t.wait(60_000).do({ type: 'sync' }).some((e) => e.type === 'away')).toBe(true);
  });
  it('lucky ones, and repairs of a regression, never cause another, whoever approves the patch', () => {
    for (const quirk of ['lucky', 'frugal'] as const) {
      const t = team();
      hire(t, 'debugger');
      const job = t.world.jobs[0]!;
      const contract = t.contract(job.contractId);
      Object.assign(job, { status: 'review', flawed: true });
      t.world.agents[0]!.quirk = quirk;
      if (quirk === 'frugal') contract.bugs.find((b) => b.id === job.bugId)!.regression = true;
      const before = contract.bugs.length;
      t.do({ type: 'review', jobId: job.id, approve: true });
      expect(t.contract(contract.id).bugs).toHaveLength(before);
      expect(t.contract(contract.id).bugs.find((b) => b.id === job.bugId)!.status).toBe('fixed');
    }
  });
  it('automatic approval also takes care of the patches that are waiting', () => {
    const t = team();
    hire(t, 'debugger');
    Object.assign(t.world.jobs[0]!, { status: 'review', flawed: false });
    const { bugId, contractId } = t.world.jobs[0]!;
    t.do({ type: 'automation', autoDeliver: true });
    expect(t.world.jobs.some((j) => j.status === 'review')).toBe(true);
    t.do({ type: 'automation', autoApprove: true });
    expect(t.world.jobs.some((j) => j.status === 'review')).toBe(false);
    expect(t.contract(contractId).bugs.find((b) => b.id === bugId)!.status).toBe('fixed');
  });
  it('trouble is bounded: every contract still gets finished', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const t = new Table(seed).promote(30);
      t.world.player.officeTier = 3;
      t.world.equipment.server = 4;
      t.world.player.tokens = 3000;
      for (const type of ['intern', 'intern', 'debugger'] as const) hire(t, type);
      t.do({ type: 'accept', contractId: t.world.contracts.find((c) => c.status === 'offered')!.id });
      const { id } = t.active.find((c) => c.kind !== 'tutorial')!;
      for (let i = 0; i < 30; i++) {
        t.wait(60_000).do({ type: 'sync' });
        for (const job of t.world.jobs.filter((j) => j.status === 'review')) t.do({ type: 'review', jobId: job.id, approve: true });
      }
      expect(t.contract(id).bugs.filter((b) => b.regression).length).toBeLessThanOrEqual(ECONOMY.maxRegressionsPerContract);
      t.finish(id, 20_000);
    }
  });
});

describe('hotfix calls', () => {
  it('come, can be taken, and pay once', () => {
    const t = new Table(5).promote(30);
    t.world.player.nextHotfixAt = t.now;
    t.do({ type: 'sync' });
    const { id, type, key, seed, difficulty } = t.world.player.hotfix!;
    const answer = { type: 'fix_hotfix', id, solution: puzzleFor(type).solve(specFor({ key, kind: 'standard' }, { type, seed, difficulty })) } as const;
    expect(code(() => t.do(answer))).toBe('stale'); // nobody has picked up yet
    t.do({ type: 'take_hotfix', id });
    t.wait(30_000);
    const before = t.world.player.money;
    t.do(answer);
    const paid = t.world.player.money - before;
    expect(paid).toBeGreaterThan(0);
    t.do(answer);
    expect(t.world.player.money).toBe(before + paid);
    expect(t.world.player.stats.hotfixes).toBe(1);
  });
  it('leave people alone who have only just come back, with or without a team', () => {
    const t = new Table(5).promote(30);
    expect(t.world.agents).toHaveLength(0);
    t.world.player.nextHotfixAt = t.now + 60_000;
    t.wait(3 * 3_600_000).do({ type: 'sync' });
    expect(t.world.player.hotfix).toBeNull();
    expect(t.world.player.nextHotfixAt).toBeGreaterThan(t.now);
  });
});

it('weeks follow ISO rules', () => {
  expect(weekKey(Date.UTC(2026, 11, 25))).toBe('2026-W52');
  expect(weekKey(Date.UTC(2027, 0, 1))).toBe('2026-W53');
  expect(weekKey(Date.UTC(2027, 0, 4))).toBe('2027-W01');
});
